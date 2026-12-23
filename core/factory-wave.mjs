import fs from 'node:fs';
import { checkReview } from './review.mjs';
import { executionKey } from './execution-identity.mjs';
import { validAbsence } from './routing-absence.mjs';
import { nextIntegrationAttempt } from './scheduler.mjs';
import { confirmedPeak, metrics, recordTerminal } from './factory-optimization.mjs';
import { paseoHome, verifyRoutingIdentity } from './routing-authority.mjs';
import { inventory, verifySliceBase } from './store.mjs';
import { prove } from './proof.mjs';
import { checkGates, readGates } from './validation.mjs';
import { ensure, digest, text } from './factory-config.mjs';
import { active, last, advanceCapacity, selectWave } from './factory-scheduler.mjs';
import { candidate, changes, stage, verifyPrefix, verifySuccession, applyRows, rollback, finishBatch, derived, manifestFor } from './factory-journal.mjs';
import { separate, captureTree, prepareTree, verifyTree, verifyBinding, verifyPendingTrees, synchronize, cleanup, reconcileWorkspaces, checkBase } from './factory-worktree.mjs';
import { reserve, collect, context, stable, authorizeCorrection } from './factory-dispatch.mjs';
import { recordFailure, testSlice, globalProofs, reviews, staleProofs } from './factory-proof.mjs';
import { livePolicy } from './factory-plan.mjs';

const conflict='INTEGRATION_CONFLICT';
const rowFor=(state,id)=>state.slices.find(s=>s.id===id);
const currentWave=state=>state.waves.find(w=>!w.integrated);
const passed=j=>j?.valid && !j.stale && j.state==='completed';
const allWrites=state=>[...state.tests,...state.sources,...state.documents];

export function view({value:s,version}) {
  if (s.delivery) ensure(inventory(s.root).digest===s.delivery.revision &&
    digest(approval(s))===digest(s.delivery),conflict);
  const pending=[...s.pending,...s.jobs.filter(active).map(j=>({kind:'attempt',id:j.assignmentId,reason:j.state}))];
  for (const j of s.jobs) {
    if (last(s,j.routingKey,j.sliceId)!==j || j.stale) continue;
    if (j.state==='absent' || j.sliceId==='global' && j.diagnostic)
      pending.push({kind:'attempt',id:j.assignmentId,reason:j.diagnostic?.failureKind??'absent'});
  }
  return {runId:s.runId,generation:version,phase:s.phase,capacity:s.scheduler.capacity,occupied:s.jobs.filter(active).length,
    remaining:s.limit-s.jobs.length,pending,slices:s.slices.map(({id,state,reason})=>{
      const j=last(s,'RED',id);
      return {id,state,reason,...(state==='redReview'&&{assignmentId:j.assignmentId,proofDigest:j.proofDigest})};
    }),nextAction:s.refutation?'blocked':s.delivery?'done':s.finished?'blocked':s.alignment.status==='BLOCKED'?'answer':
      s.pending.length||s.jobs.some(active)?'wave resume':pending.some(p=>p.reason==='absent')?'retry-absent':
      pending.some(p=>p.reason==='QUALITY_BLOCKED') || s.reopening &&
        last(s,s.reopening.firstPhase,s.reopening.sliceId)?.assignmentId===s.reopening.previousAssignmentId ?
        'request':pending.length?'blocked':
      s.slices.some(r=>r.state==='redReview')?'accept':s.slices.some(r=>r.state==='blocked')?'request':
      s.phase==='promotion'?'promote':'wave next'};
}

function proveApplied(ctx,j,cwd,rows) {
  const {state}=ctx;
  const row=rowFor(state,j.sliceId);
  try {
    testSlice(state,j,cwd);
    row.state=j.phase==='RED'?'redReview':'proved';
    row.reason=null;
  } catch(error) {
    recordFailure(j,'PROOF_FAILED',error.exitCode??null);
    row.state='blocked';
    row.reason='PROOF_FAILED';
    if (rows) {
      // The first undo intent and the failed proof are one journal step.
      rows.at(-1).intent='undo';
      rollback(ctx,rows);
      ensure(inventory(cwd).digest===state.current.digest,conflict);
    }
  }
  j.processed=true;
}

function blockProposal(ctx,j) {
  if (j.sliceId==='global') throw Error('PROPOSAL_INVALID');
  if (!j.diagnostic) recordFailure(j,'PROPOSAL_INVALID');
  Object.assign(rowFor(ctx.state,j.sliceId),{state:'blocked',reason:'PROPOSAL_INVALID'});
  j.processed=true;
  recordTerminal(ctx.state);
  ctx.save();
}

function sharedBatch(ctx,jobs) {
  const {state}=ctx;
  verifyPrefix(state);
  const groups=jobs.map(j=>{
    try {
      const files=manifestFor(state,j);
      ensure(files.length);
      return {assignmentId:j.assignmentId,files};
    } catch {
      blockProposal(ctx,j);
      throw Error('PROPOSAL_INVALID');
    }
  });
  if (jobs[0].phase==='SDD') ensure(state.documents.every(f=>state.current.files[f] ||
    groups[0].files.some(entry=>entry.path===f)),'PROPOSAL_INVALID');
  let rows;
  try {
    rows=stage(ctx,state.root,state.current,groups);
  } catch (error) {
    const rejected=jobs.find(j=>j.assignmentId===error.assignmentId);
    if (rejected && error.message==='PROPOSAL_INVALID') blockProposal(ctx,rejected);
    throw error;
  }
  completeShared(ctx,jobs,rows);
}

function completeShared(ctx,jobs,rows) {
  const {state}=ctx;
  verifyPrefix(state);
  ensure(jobs.length && jobs.every(j=>rows.some(r=>r.assignmentId===j.assignmentId)),conflict);
  for (const j of jobs) {
    if (j.processed) continue;
    const own=rows.filter(r=>r.assignmentId===j.assignmentId);
    if (j.diagnostic) {
      rollback(ctx,own);
      ensure(inventory(state.root).digest===state.current.digest,conflict);
      j.processed=true;
      ctx.save();
      continue;
    }
    const after=applyRows(ctx,own,state.current);
    if (j.phase==='SDD') {
      ensure(state.documents.every(f=>after.files[f]),'PROPOSAL_INVALID');
      j.receipt={status:'COMPLETE',sources:state.documents,manifestHash:j.result.manifestHash,output:after.digest};
      j.valid=j.processed=true;
    } else proveApplied(ctx,j,state.root,own);
    if (j.valid) state.current=after;
    verifyPrefix(state);
    ctx.save();
  }
  finishBatch(ctx,rows);
  closeIfTerminal(ctx);
}

function closeIfTerminal(ctx) {
  const {state}=ctx;
  if (!state.finished) {
    recordTerminal(state);
    if (state.finished) ctx.save();
  }
}

// A pending batch must still describe the intended operation. Matching
// bytes on disk alone cannot establish the author, order or completeness.
function matchBatch(rows,root,base,groups) {
  let index=0;
  for (const {assignmentId,files} of groups) {
    ensure(files.length,conflict);
    for (const file of files) {
      const r=rows[index++];
      ensure(r?.root===root && r.assignmentId===assignmentId && r.baseDigest===base.digest &&
        r.file===file.path && r.before===file.before && r.after===file.after,conflict);
    }
  }
  ensure(index===rows.length,conflict);
}

function integrationGroups(state,wave) {
  return wave.ids.map(id=>{
    const tree=state.trees.find(t=>t.id===id);
    verifyTree(tree);
    const spec=state.routing.graph.find(s=>s.id===id);
    const green=last(state,'GREEN',id);
    ensure(passed(green) && green.output===tree.current.digest,conflict);
    return {assignmentId:green.assignmentId,
      files:derived(tree.cwd,state.current,tree.current,[...spec.tests,...spec.sources])};
  });
}

async function recoverFiles(ctx,adapter) {
  const {state}=ctx;
  const pending=state.pending.find(p=>p.kind==='file');
  if (!pending) return;
  verifyPrefix(state);
  const rows=state.journal.filter(r=>r.batch===pending.id);
  const ids=[...new Set(rows.map(r=>r.assignmentId))];
  ensure(rows.length && !state.jobs.some(active),'RECOVERY_REQUIRED');
  const tree=state.trees.find(t=>t.cwd===rows[0].root);
  if (tree && tree.id!=='global' && state.reopening) await authorizeCorrection(ctx,adapter,tree);
  try {
    ctx.confirm();
    if (!separate(state)) {
      const jobs=ids.map(id=>state.jobs.find(j=>j.assignmentId===id));
      ensure(jobs.every(j=>j?.result?.status==='PROPOSED' && j.revision===jobs[0].revision));
      completeShared(ctx,jobs,rows);
      return;
    }
    if (!tree) {
      // Interrupted publication still needs the approved revision and full
      // destination proof. Resume must never authorize a new promotion.
      ensure(state.phase==='promotion' && rows[0].root===state.root &&
        ids.length===1 && ids[0]===last(state,'validate').assignmentId);
      if (rows.some(r=>r.status==='RESTORED'||['undo','restore'].includes(r.intent))) {
        checkBase(state,true);
        approval(state);
        rollback(ctx,rows);
        checkBase(state);
        finishBatch(ctx,rows);
        return;
      }
      return 'publication';
    }
    checkBase(state);
    verifyBinding(tree);
    if (tree.id!=='global') verifyTree(state.trees.find(t=>t.id==='global'));
    const wave=currentWave(state);
    const groups=tree.id==='global'?integrationGroups(state,wave):[{
      assignmentId:tree.token,files:derived(candidate(state),tree.current,state.current,allWrites(state))
    }];
    matchBatch(rows,tree.cwd,tree.current,groups);
    tree.current=applyRows(ctx,rows,tree.current);
    if (tree.id==='global') {
      state.current=tree.current;
      wave.applied=true;
    } else ensure(tree.current.digest===state.current.digest);
    finishBatch(ctx,rows);
  } catch { throw Error('RECOVERY_REQUIRED'); }
}

function finalizeGlobals(ctx) {
  const {state}=ctx;
  for (const j of state.jobs.filter(j=>j.sliceId==='global'&&!j.processed&&j.state==='completed')) {
    if (j.diagnostic) { j.processed=true; ctx.save(); continue; }
    if (j.routingKey==='draft' && j.result.status==='PROPOSED') {
      sharedBatch(ctx,[j]);
      continue;
    }
    if (j.routingKey==='draft' && separate(state)) {
      j.manifest=captureTree(state,j);
      state.current=inventory(j.cwd);
    } else ensure(state.current.digest===j.revision,conflict);
    if (j.phase==='SDD') ensure(state.documents.every(f=>state.current.files[f]),'PROPOSAL_INVALID');
    j.valid=j.processed=true;
    ensure(j.output===state.current.digest,conflict);
    ctx.save();
  }
  const success=key=>passed(last(state,key));
  if (state.phase==='preparation' && ['draft','architecture','requirements'].every(success)) {
    state.phase='implementation';
    ctx.save();
  }
  if (state.phase==='review' && reviews.every(success)) {
    checkOpinions(state);
    state.phase='validation';
    ctx.save();
  }
  if (state.phase==='validation' && success('validate')) {
    state.phase='promotion';
    ctx.save();
  }
}

function integrate(ctx,wave) {
  const {state}=ctx;
  const cwd=candidate(state);
  if (separate(state) && !wave.applied) {
    verifyTree(state.trees.find(t=>t.id==='global'));
    const groups=integrationGroups(state,wave);
    const rows=stage(ctx,cwd,state.current,groups);
    state.current=applyRows(ctx,rows,state.current);
    state.trees.find(t=>t.id==='global').current=state.current;
    wave.applied=true;
    finishBatch(ctx,rows);
  }
  // Reuse independent work. Prove stale consumers locally in dependency
  // order against the integrated candidate before releasing global readers.
  const refreshed=[];
  if (state.reopening) {
    const ready=new Set([...wave.ids,...state.slices.filter(s=>s.state==='integrated').map(s=>s.id)]);
    const pending=state.routing.graph.filter(s=>rowFor(state,s.id).state==='stale');
    while (pending.length) {
      const index=pending.findIndex(s=>s.dependsOn.every(id=>ready.has(id)));
      ensure(index>=0,conflict);
      const [s]=pending.splice(index,1);
      const green=last(state,'GREEN',s.id);
      ensure(green.stale && green.valid && s.tests.every(f=>state.current.files[f]===green.proof.tests[f]),conflict);
      refreshed.push(s);
      ready.add(s.id);
    }
  }
  const tests=state.routing.graph.filter(s=>rowFor(state,s.id).state==='integrated'||wave.ids.includes(s.id))
    .concat(refreshed).flatMap(s=>s.tests);
  verifyPrefix(state);
  try {
    wave.integrationAttempt=nextIntegrationAttempt(wave.integrationAttempt??0);
    ensure(wave.integrationAttempt,conflict);
    wave.proof=prove(cwd,tests,'GREEN',[]);
    wave.proofDigest=digest(wave.proof);
    ensure(wave.proof.revision===state.current.digest,conflict);
  } catch {
    wave.conflict=true;
    state.phase='integration';
    recordTerminal(state);
    for (const id of wave.ids) Object.assign(rowFor(state,id),{state:'blocked',reason:conflict});
    ctx.save();
    throw Error(conflict);
  }
  for (const s of refreshed) {
    const green=last(state,'GREEN',s.id);
    green.revalidated={wave:wave.id,proofDigest:wave.proofDigest,correction:green.stale};
    delete green.stale;
    rowFor(state,s.id).state='integrated';
  }
  wave.integrated=true;
  for (const id of wave.ids) rowFor(state,id).state='integrated';
  for (const s of state.routing.graph) {
    const row=rowFor(state,s.id);
    if (row.state==='waiting' && s.dependsOn.every(id=>rowFor(state,id).state==='integrated')) row.state='ready';
    if (row.state==='ready') row.wait++;
  }
  const peak=confirmedPeak(state,wave);
  state.scheduler=advanceCapacity(state.scheduler,{id:wave.id,kind:'integrated',waiting:wave.queued.length>0 &&
    !wave.saturation && peak>=wave.capacity,conflict:wave.conflict,reentries:wave.reentries});
  if (state.slices.every(r=>r.state==='integrated')) {
    state.phase='review';
    state.files=changes(state.baseline,state.current);
    ensure(state.files.every(f=>allWrites(state).includes(f)),conflict);
    if (state.reopening) {
      state.reviewRound=(state.reviewRound??1)+1;
      delete state.reopening;
    }
  }
  verifyPrefix(state);
  ctx.save();
}

function settle(ctx,requireStable=false) {
  const {state}=ctx;
  const draft=last(state,'draft');
  const idle=!state.jobs.some(active);
  const check=idle && !(separate(state)&&draft?.state==='completed'&&!draft.processed);
  const generation=ctx.version;
  if (check) stable(state);
  if (idle) settleIdle(ctx);
  // Without a transition the synchronous idle path only inspected state.
  if (requireStable && (!check || ctx.version!==generation)) stable(state);
}

function settleIdle(ctx) {
  const {state}=ctx;
  finalizeGlobals(ctx);
  const wave=currentWave(state);
  if (!wave || wave.conflict) return;
  const jobs=wave.ids.map(id=>last(state,wave.key,id));
  if (jobs.some(j=>!j||j.stale||j.state==='absent')) return;
  const pending=jobs.filter(j=>!j.processed);
  // Only the latest attempt blocks the batch. Keep independent proposals
  // unprocessed until the correction can be staged with them.
  const rejected=jobs.filter(j=>j.diagnostic?.failureKind==='PROPOSAL_INVALID');
  for (const j of rejected) if (!j.processed) blockProposal(ctx,j);
  ensure(!rejected.length,'PROPOSAL_INVALID');
  for (const j of pending.filter(j=>j.diagnostic)) {
    Object.assign(rowFor(state,j.sliceId),{state:'blocked',reason:j.diagnostic.failureKind});
    j.processed=true;
    ctx.save();
  }
  const proposed=pending.filter(j=>!j.diagnostic);
  if (proposed.length && !separate(state)) sharedBatch(ctx,proposed);
  else for (const j of proposed) {
    verifyPrefix(state);
    const files=captureTree(state,j);
    ensure(files.length,'PROPOSAL_INVALID');
    j.manifest=files;
    proveApplied(ctx,j,j.cwd);
    verifyPrefix(state);
    recordTerminal(state);
    ctx.save();
  }
  if (wave.key==='GREEN' && wave.ids.every(id=>rowFor(state,id).state==='proved')) integrate(ctx,wave);
}

export async function resume(ctx,adapter) {
  const {state}=ctx;
  if (state.delivery) {
    ensure(inventory(state.root).digest===state.delivery.revision,conflict);
    ensure(digest(approval(state))===digest(state.delivery),conflict);
    return;
  }
  if (state.pending.some(p=>p.kind==='file')) verifyPendingTrees(state);
  if (await recoverFiles(ctx,adapter)==='publication') return promote(ctx,adapter,true);
  if (state.pending.some(p=>p.kind==='workspace')) {
    verifyPrefix(state);
    context(state);
    if (state.trees.some(t=>!t.creation && state.pending.some(p=>p.id===t.token))) livePolicy(state);
    await reconcileWorkspaces(ctx,adapter);
  }
  for (const {assignmentId} of state.jobs.filter(active)) {
    const current=state.jobs.find(j=>j.assignmentId===assignmentId);
    if (active(current)) await collect(ctx,adapter,current);
  }
  if (state.refutation) return closeIfTerminal(ctx);
  verifyPrefix(state);
  const before=ctx.version;
  settle(ctx);
  if (ctx.version!==before) verifyPrefix(state);
}

function readyPhase(state) {
  if (state.phase==='preparation') return passed(last(state,'draft'))?['requirements','architecture']:['draft'];
  if (state.phase==='review') return reviews;
  if (state.phase==='validation') return ['validate'];
  return [];
}

export async function next(ctx,adapter) {
  const {state}=ctx;
  context(state);
  if (state.delivery) return;
  ensure(!state.finished && !state.refutation,conflict);
  if (state.jobs.some(active)) return;
  verifyPrefix(state);
  settle(ctx,true);
  livePolicy(state);
  if (separate(state) && !state.trees.length) await prepareTree(ctx,adapter,'global');
  if (state.phase!=='implementation') {
    for (const key of readyPhase(state)) {
      const j=last(state,key);
      if (state.jobs.filter(active).length>=state.scheduler.capacity) break;
      if (!j || j.stale) await reserve(ctx,adapter,key,'global',j?.stale?.reason);
    }
    return;
  }
  let wave=currentWave(state);
  if (!wave) {
    const {ids,queued}=selectWave(state.routing.graph,state.slices,state.scheduler.capacity);
    ensure(ids.length,'ROUTING_STAGE_RESERVED');
    wave={id:'wave-'+state.waves.length,ids,queued,key:'RED',capacity:state.scheduler.capacity,
      peaks:{RED:0,GREEN:0},reentries:0,conflict:false,saturation:false};
    state.waves.push(wave);
    ctx.save();
  }
  if (wave.key==='RED' && wave.ids.every(id=>rowFor(state,id).state==='green')) {
    wave.key='GREEN';
    ctx.save();
  }
  for (const id of wave.ids) {
    if (state.jobs.filter(active).length>=state.scheduler.capacity) break;
    if (!last(state,wave.key,id)) await reserve(ctx,adapter,wave.key,id);
  }
}

export async function request(ctx,adapter,key,id,reason) {
  const {state}=ctx;
  ensure(['RED','GREEN'].includes(key) && text(reason) && !state.finished && !state.refutation && !state.jobs.some(active));
  stable(state);
  verifyPrefix(state);
  const prior=last(state,key,id);
  ensure(prior && !active(prior));
  const row=rowFor(state,id);
  const attempts=state.progress.find(p=>p.taskId===id).attempt;
  ensure(attempts+(row.state==='integrated' && key==='RED'?2:1)<=3,'ROUTING_DISPATCH_LIMIT');
  const prepared=state.reopening;
  if (prepared && prior.assignmentId===prepared.previousAssignmentId) {
    ensure(prepared.sliceId===id && prepared.firstPhase===key && prepared.reason===reason &&
      prepared.revision===state.current.digest && prior.stale &&
      currentWave(state)?.key===key && row.state==='stale',conflict);
  } else if (row.state==='integrated') {
    const required=[key,...(key==='RED'?['GREEN']:[]),...globalProofs];
    const retries=required.map(k=>last(state,k,globalProofs.includes(k)?'global':id)).filter(Boolean);
    const remaining=state.routing.eligibility.filter(e=>!last(state,e.assignment,e.sliceId)).length;
    ensure(retries.every(j=>j.executionAttempt<3) &&
      state.jobs.length+remaining+retries.length<=state.limit,'ROUTING_DISPATCH_LIMIT');
    ensure(!currentWave(state) && (state.reviewRound??1)<(state.maxReviewRounds??2) &&
      globalProofs.some(k=>last(state,k)?.diagnostic?.failureKind==='QUALITY_BLOCKED' && last(state,k).revision===state.current.digest) && passed(prior));
    const correction={origin:'request',sliceId:id,previousAssignmentId:prior.assignmentId,
      revision:state.current.digest,policyDigest:state.routing.digest,reason};
    const affected=staleProofs({slices:state.routing.graph,correction,changed:prior.writes});
    // Stage persists the authorization and the pending sync together.
    // A catalog failure after finishBatch leaves the same wave resumable.
    state.reopening={...correction,...affected};
    for (const k of globalProofs) if (last(state,k)) {
      const previous=last(state,k);
      previous.stale={...correction,previousAssignmentId:previous.assignmentId};
    }
    for (const other of affected.sliceIds) {
      rowFor(state,other).state='stale';
      const previous=last(state,'GREEN',other);
      previous.stale={...correction,previousAssignmentId:previous.assignmentId};
    }
    if (key==='RED') prior.stale=correction;
    state.phase='implementation';
    state.waves.push({id:'wave-'+state.waves.length,ids:[id],queued:[],key,capacity:state.scheduler.capacity,
      peaks:{RED:0,GREEN:0},reentries:0,conflict:false,saturation:false});
    if (separate(state)) {
      const tree=state.trees.find(t=>t.id===id);
      await authorizeCorrection(ctx,adapter,tree);
      verifyTree(tree);
      stable(state);
      synchronize(ctx,tree);
    }
  } else {
    const wave=currentWave(state);
    if (key==='GREEN' && wave?.key==='RED' && wave.ids.every(s=>rowFor(state,s).state==='green')) wave.key='GREEN';
    ensure(wave?.ids.includes(id) && currentWave(state).key===key &&
      (row.state==='blocked'&&prior.diagnostic || prior.stale && row.state==='green'));
  }
  return reserve(ctx,adapter,key,id,reason);
}

export function retryAbsent(ctx,adapter,job) {
  const {state}=ctx;
  const {routingKey:key,sliceId}=job;
  ensure(last(state,key,sliceId)===job,'ROUTING_STAGE_RESERVED');
  function check() {
    ensure(validAbsence(job) && !job.stale && !state.delivery && !state.refutation,'ROUTING_STAGE_RESERVED');
    const tree=state.trees.find(t=>t.id===sliceId);
    ensure(job.revision===(tree?.current??state.current).digest,'ROUTING_STALE');
    if (sliceId!=='global') {
      const wave=currentWave(state);
      const spec=state.routing.graph.find(s=>s.id===sliceId);
      ensure(state.phase==='implementation' && wave?.key===key && wave.ids.includes(sliceId) &&
        rowFor(state,sliceId).state===key.toLowerCase() &&
        spec.dependsOn.every(id=>rowFor(state,id).state==='integrated'),conflict);
      if (key==='GREEN') {
        const red=last(state,'RED',sliceId);
        ensure(passed(red) && red.acceptance?.proofDigest===red.proofDigest &&
          spec.tests.every(f=>red.proof.tests[f]===job.base.files[f]),conflict);
      }
      return;
    }
    ensure(readyPhase(state).includes(key),'ROUTING_STAGE_RESERVED');
    if (key==='validate') checkOpinions(state);
    if (globalProofs.includes(key)) checkIntegration(state,true);
  }
  return reserve(ctx,adapter,key,sliceId,undefined,check);
}

export async function retryGlobal(ctx,adapter,key,reason) {
  const {state}=ctx;
  const job=last(state,key);
  ensure(text(reason) && !state.finished && !state.jobs.some(active) && job?.diagnostic &&
    !job.stale && job.revision===state.current.digest && readyPhase(state).includes(key));
  if (key==='validate') checkOpinions(state);
  else ensure(reviews.includes(key) && job.result?.status==='BLOCKED' &&
    job.result.findings.length===0 && job.result.evidence.startsWith('ACCESS_UNAVAILABLE:') &&
    state.jobs.filter(j=>j.routingKey===key && j.revision===job.revision && j.state!=='absent').length===1);
  return reserve(ctx,adapter,key,'global',reason);
}

function checkOpinions(state) {
  const reports=reviews.map(k=>last(state,k));
  ensure(reports.every(j=>passed(j) && j.output===state.current.digest &&
    j.revision===state.current.digest && j.result.status==='PASS'),conflict);
  const result=checkReview({revision:state.current.digest,files:state.files,
    authors:state.jobs.filter(j=>j.executionId && j.writes.length).map(executionKey),
    assignments:reports.map(({assignmentId,axis,role})=>({assignmentId,axis,role,files:state.files})),
    returns:reports.map(j=>({...j.result,assignmentId:j.assignmentId,executionId:executionKey(j)}))});
  ensure(result.ok,conflict);
  return result.findings;
}

function checkIntegration(state,allowReaders=false) {
  const revision=state.current.digest;
  const final=state.waves.at(-1);
  ensure(!state.refutation && state.slices.every(s=>s.state==='integrated') &&
    !state.jobs.some(j=>active(j) && !(allowReaders && globalProofs.includes(j.routingKey))) &&
    final?.integrated && final.proof.revision===revision &&
    state.tests.every(f=>final.proof.tests[f]===state.current.files[f]) &&
    digest(changes(state.baseline,state.current))===digest(state.files) &&
    state.files.every(f=>allWrites(state).includes(f) && state.current.files[f]),conflict);
  if (state.routing.route==='full') {
    const draft=last(state,'draft');
    const prepared=draft?.receipt?.output??draft?.output;
    ensure(passed(draft) && draft.revision===state.baseline.digest &&
      state.documents.every(f=>state.current.files[f]) && ['requirements','architecture'].every(k=>{
        const reader=last(state,k);
        return passed(reader) && reader.revision===prepared && reader.output===prepared &&
          reader.result.status==='COMPLETE' && digest(reader.result.sources)===digest(state.documents) &&
          state.documents.every(f=>reader.base.files[f]===state.current.files[f]);
      }),conflict);
  }
  for (const s of state.slices) {
    const red=last(state,'RED',s.id), green=last(state,'GREEN',s.id);
    ensure(passed(red)&&passed(green)&&red.acceptance?.proofDigest===red.proofDigest &&
      Object.entries(red.proof.tests).every(([f,h])=>state.current.files[f]===h),conflict);
  }
}

export function approval(state) {
  checkIntegration(state);
  const revision=state.current.digest;
  const findings=checkOpinions(state);
  const validator=last(state,'validate');
  ensure(passed(validator) && validator.revision===revision && validator.output===revision &&
    validator.result.status==='PASS' && !validator.result.findings?.length,conflict);
  const gates=readGates(validator.result);
  ensure(checkGates(gates),conflict);
  try {
    if (separate(state)) {
      for (const tree of state.trees) {
        const expected=tree.id==='global'?revision:last(state,'GREEN',tree.id).output;
        ensure(tree.current.digest===expected);
        if (tree.removed) ensure(state.delivery && tree.archived && tree.owned &&
          tree.creation.hostId===validator.hostId && tree.creation.authority===validator.authority &&
          tree.binding.head===state.origin.head && tree.binding.index===state.origin.index &&
          tree.binding.branch==='HEAD' && !state.pending.some(p=>p.id===tree.token) &&
          !fs.lstatSync(tree.cwd,{throwIfNoEntry:false}));
        else verifyTree(tree);
      }
    }
    verifySliceBase(state);
    verifySuccession(state);
  } catch { throw Error(conflict); }
  return {status:'APPROVED',revision,validator:validator.executionId,
    sourceDigest:validator.responseDigest,findings,format:validator.result.gates?'object':'ordered-record',gates};
}

export async function promote(ctx,adapter,recovering=false) {
  const {state}=ctx;
  ensure(!state.refutation,conflict);
  if (state.delivery) {
    ensure(inventory(state.root).digest===state.delivery.revision,conflict);
    ensure(digest(approval(state))===digest(state.delivery),conflict);
    return state.delivery;
  }
  if (!recovering) {
    verifyPrefix(state);
    settle(ctx,true);
  }
  ensure(state.phase==='promotion' && !state.finished);
  const delivery=approval(state);
  const cwd=candidate(state);
  const validator=last(state,'validate');
  ensure(prove(cwd,state.tests,'GREEN').revision===state.current.digest,conflict);
  verifyPrefix(state);
  if (separate(state)) {
    verifyTree(state.trees.find(t=>t.id==='global'));
    context(state);
    await verifyRoutingIdentity(adapter,validator,cwd,validator.workspaceId,paseoHome());
    checkBase(state,recovering);
    const files=derived(cwd,state.baseline,state.current,allWrites(state));
    const rows=recovering ? state.journal.filter(r=>state.pending.some(p=>p.kind==='file' && p.id===r.batch)) :
      stage(ctx,state.root,state.baseline,[{assignmentId:validator.assignmentId,files}]);
    matchBatch(rows,state.root,state.baseline,[{assignmentId:validator.assignmentId,files}]);
    checkBase(state,recovering);
    ensure(digest(approval(state))===digest(delivery),conflict);
    const published=applyRows(ctx,rows,state.baseline);
    try {
      checkBase(state,true);
      ensure(published.digest===state.current.digest &&
        prove(state.root,state.tests,'GREEN').revision===state.current.digest,conflict);
    } catch (error) {
      // The destination proof may have taken time. Recheck the same
      // approval and origin as the interrupted transfer before undoing.
      checkBase(state,true);
      ensure(digest(approval(state))===digest(delivery),conflict);
      rollback(ctx,rows);
      checkBase(state);
      finishBatch(ctx,rows);
      throw error;
    }
    state.pending=state.pending.filter(p=>p.id!==rows[0].batch);
  }
  ensure(inventory(state.root).digest===state.current.digest,conflict);
  state.delivery=delivery;
  ensure(digest(approval(state))===digest(delivery),conflict);
  state.phase='closed';
  state.finished=new Date().toISOString();
  state.metrics=metrics(state);
  ctx.save();
  if (separate(state)) await cleanup(ctx,adapter);
  return state.delivery;
}
