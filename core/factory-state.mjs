import { isDeepStrictEqual as same } from 'node:util';
import { verifyProductionStep } from './production.mjs';
import { align } from './alignment.mjs';
import { fields, id, hash } from './routing-schema.mjs';
import { baseAssignment, stages } from './routing-stage.mjs';
import { validArchivedReceipt } from './routing-decision.mjs';
import { verifyProjectInventory } from './routing-config.mjs';
import path from 'node:path';
import { hasSettledStart, validAbsence } from './routing-absence.mjs';
import { correlatedProof, executionKey } from './execution-identity.mjs';
import { autonomyModes, decisionHistory, digest, ensure, positive, sha, text } from './factory-config.mjs';
import { isPortableRunId } from './store.mjs';
import { instance, active, last } from './factory-scheduler.mjs';
import { advanceTaskAttempt } from './scheduler.mjs';
import { controlFact, failureClass, matchesControl, matchesProof, testIncident } from './factory-recovery.mjs';
import { negativeResult, possibleDiagnostic, rejectionErrors, verifyResponse } from './factory-proof.mjs';

// The task spans both author phases. A proven absence repeats the same
// correction, even though the dispatch ordinal and reservation are new.
export function taskAttempt(progress,prior,taskId) {
  if (taskId==='global') return {attempt:!prior?0:prior.attempt+Number(prior.state!=='absent')};
  const index=progress.findIndex(p=>p.taskId===taskId);
  const before=progress[index]??{};
  const reentryId=prior?.state==='absent'?prior.reentryId:prior?.assignmentId;
  const next=advanceTaskAttempt(before,reentryId?{type:'reenter',reentryId}:{type:'transition'});
  ensure(!reentryId || next.reentryIds.includes(reentryId),'ROUTING_DISPATCH_LIMIT');
  const entry={taskId,...next};
  if (index<0) progress.push(entry);
  else progress[index]=entry;
  return {attempt:next.attempt,...(reentryId&&{reentryId})};
}

export function assignmentId(key,sliceId,attempt) {
  const prefix = baseAssignment(key);
  return prefix + (sliceId==='global'||sliceId==='slice'?'':'-'+digest([sliceId,key])) + (attempt===1?'':attempt);
}

export function scopeFor(state,key,sliceId) {
  const slice = state.routing.graph.find(s=>s.id===sliceId);
  const [,phase,defaultRole,axis] = stages[key];
  const role = key==='GREEN' ? state.routing.plan.implementer??defaultRole : defaultRole;
  return {phase,role,...(axis&&{axis}),writes:key==='draft'?state.documents:
    key==='RED'?slice.tests:key==='GREEN'?slice.sources:[]};
}

function verifySnapshot(snapshot) {
  const entries=Object.entries(snapshot.files).sort(([a],[b])=>a<b?-1:a>b?1:0);
  ensure(snapshot.digest===sha(JSON.stringify(Object.fromEntries(entries))));
}

export function changes(before,after) {
  return [...new Set([...Object.keys(before.files),...Object.keys(after.files)])]
    .filter(file=>before.files[file]!==after.files[file]).sort();
}

export function derived(source,base,after,writes) {
  return changes(base,after).map(file=>{
    ensure(writes.includes(file) && hash(after.files[file]),'INTEGRATION_CONFLICT');
    return {source,file,path:file,before:base.files[file]??null,after:after.files[file]};
  });
}

function verifyProof(j,slice,state) {
  const p=j.proof;
  const red=j.phase==='RED';
  ensure(p.expected===j.phase && hash(p.revision) && p.exitCode===(red?1:0) &&
    j.proofDigest===digest([j.assignmentId,slice.id,p]) &&
    same(Object.keys(p.tests),slice.tests) && Object.values(p.tests).every(hash));
  const t=p.tap;
  ensure(t.testCount>0 && t.testCount===t.passed+t.failed && !t.cancelled && !t.skipped &&
    !t.todo && !t.otherFailures && !t.fileOnlyResult && t.assertionFailures===t.failures.length);
  if (red) {
    ensure(t.failed>0 && slice.criteria.every(i=>t.failures.includes(
      state.alignment.criteria[i-1].replaceAll('\\','\\\\').replaceAll('#','\\#'))));
    if (j.acceptance) {
      const a=j.acceptance;
      ensure(a.assignmentId===j.assignmentId && a.proofDigest===j.proofDigest && text(a.reason) &&
        text(a.reviewer) && a.reviewer.trim()===a.reviewer && a.reviewer!==j.executionId &&
        j.acceptanceDigest===digest(a));
    }
  } else ensure(!t.failed && !t.assertionFailures);
}

// No journal entry may select its own source directory or expand its scope.
function verifyStorage(state) {
  const trees=new Set(), workspaces=new Set();
  for (const t of state.trees) {
    ensure(state.routing.parallelism.workspace==='worktree' && !trees.has(t.id) &&
      (t.id==='global'||state.slices.some(s=>s.id===t.id)) &&
      /^[a-f0-9-]{36}$/.test(t.token) &&
      t.cwd===path.join(path.dirname(state.root),'.fabrica-'+t.token) && t.cwd!==state.root);
    trees.add(t.id);
    if (t.current) verifySnapshot(t.current);
    if (t.workspaceId) {
      ensure(id(t.workspaceId) && !workspaces.has(t.workspaceId) && t.binding && t.creation &&
        !t.creation.existing.includes(sha(t.workspaceId)));
      workspaces.add(t.workspaceId);
    }
  }
  const batches=new Map();
  for (const r of state.journal) {
    const tree=state.trees.find(t=>t.cwd===r.root);
    const job=state.jobs.find(j=>j.assignmentId===r.assignmentId);
    const shared=state.routing.parallelism.workspace==='shared';
    const slice=state.routing.graph.find(s=>s.id===job?.sliceId);
    const scope=shared ? job?.writes :
      tree?.id==='global' && job?.phase==='GREEN' ? [...slice.tests,...slice.sources] :
      (tree && tree.token===r.assignmentId || !tree && job?.phase==='VALIDATE') ?
        [...state.tests,...state.sources,...state.documents] : [];
    const seen=batches.get(r.batch)??new Set();
    ensure((tree || r.root===state.root) && scope?.includes(r.file) && !seen.has(r.file) &&
      /^[a-f0-9-]{36}$/.test(r.batch) && hash(r.baseDigest) &&
      r.name==='.factory/runs/'+state.runId+'/journal/'+r.batch+'/'+seen.size &&
      (r.before===null ? !r.original : hash(r.before) && r.original.hash===r.before) &&
      (hash(r.after) || r.after===null && r.original && tree?.token===r.assignmentId && !r.output) &&
      r.before!==r.after && ['STAGED','BACKED_UP','COMMITTED','RESTORED'].includes(r.status));
    if (r.status==='COMMITTED' && r.after!==null) ensure(r.output?.hash===r.after);
    if (r.intent || ['STAGED','BACKED_UP'].includes(r.status))
      ensure(state.pending.some(p=>p.kind==='file' && p.id===r.batch));
    seen.add(r.file);
    batches.set(r.batch,seen);
  }
}

// A generation confirms at most one physical step. Match the complete row
// so identities already observed (including a rejected output) cannot change.
function advanceRow(old,row) {
  const next={...old};
  if (old.status==='STAGED') {
    if (old.original && !old.intent) next.intent='backup';
    else if (old.after===null) {
      ensure(old.intent==='backup');
      next.status='COMMITTED';
      delete next.intent;
    }
    else Object.assign(next,{status:'BACKED_UP',intent:'create'});
  } else if (old.status==='BACKED_UP') {
    ensure(row.output?.id && row.output.hash===old.after);
    Object.assign(next,{status:'COMMITTED',output:row.output});
    delete next.intent;
  } else {
    ensure(old.status==='COMMITTED');
    if (!old.intent) next.intent='undo';
    else if (old.original && old.intent==='undo') next.intent='restore';
    else {
      if (old.original) {
        ensure(row.restored?.id && row.restored.hash===old.before && row.restored.mode===old.original.mode);
        next.restored=row.restored;
      }
      next.status='RESTORED';
      delete next.intent;
    }
  }
  ensure(same(next,row));
}

function fileBatch(state) {
  const pending=state.pending.filter(p=>p.kind==='file');
  ensure(!pending.length || pending.length===1 && id(pending[0].id));
  return pending[0]?.id;
}

// Replay the facts retained by terminalFacts, in producer order. Settings
// and rejected responses are not persisted, only their sanitized error.
function verifyRejection(j,kind,unexpected) {
  ensure(!j.result && !j.resultDigest && ['completed','failed'].includes(j.observedState));
  if (unexpected) ensure(kind==='UNEXPECTED_CHANGE');
  else if (j.observedState==='failed') ensure(kind==='EXECUTION_FAILED');
  else ensure(kind==='INVALID_SETTINGS' || kind==='INVALID_RESPONSE' ||
    kind==='PROPOSAL_INVALID' && j.proposalDir);
  ensure(j.conflictDigest || j.error===rejectionErrors[kind]);
}

// This is operational evidence, not a checkpoint schema check. A readable
// generation with an impossible failure must not authorize a later effect.
function verifyFailure(old,j,state,shared) {
  const negative=negativeResult(j);
  if (!Object.hasOwn(j,'diagnostic')) return ensure(j.state!=='failed' && !negative);
  const kind=j.diagnostic.failureKind;
  ensure(old && possibleDiagnostic(j) && j.valid===false && !j.proof && !j.proofDigest &&
    !j.receipt && !j.acceptance && hash(j.responseDigest) && hash(j.output) && Array.isArray(j.delta));
  if (kind==='PROOF_FAILED' && state.routing.rule===2) {
    const spec=state.routing.graph.find(s=>s.id===j.sliceId);
    ensure(j.proofFailure && matchesProof(j,j.proofFailure) && same(j.proofFailure.tests,spec.tests));
  }
  const unexpected=j.delta.some(f=>j.proposalDir || !j.writes.includes(f));
  ensure(!!j.delta.length===(j.output!==j.revision) &&
    (j.processed===undefined || typeof j.processed==='boolean'));
  if (old.diagnostic) ensure(j.state===old.state && same(j.result,old.result) && same(j.manifest,old.manifest));
  else {
    // A refuted prerequisite cannot authorize work. Its already running
    // dependent may still report its own first terminal observation.
    ensure(!old.processed && !j.refuted);
    if (j.stale) ensure(active(old) && !j.processed && same(old.stale,j.stale) &&
      state.refutation && state.jobs.some(source=>same(source.refuted,j.stale)));
  }
  if (j.state==='failed' || negative) {
    ensure(!j.manifest);
    if (!old.diagnostic) ensure(active(old) && !j.processed);
    if (j.state==='failed') verifyRejection(j,kind,unexpected);
    else ensure(j.state==='completed' && j.observedState==='completed' && !unexpected &&
      (j.result.status==='BLOCKED' || j.phase==='VALIDATE') && kind===negative);
  } else {
    ensure(old.state==='completed' && j.state==='completed' && j.observedState==='completed' &&
      same(old.result,j.result) && !unexpected && j.sliceId!=='global' && ['RED','GREEN'].includes(j.phase));
    if (shared) ensure(j.result.status==='PROPOSED' && hash(j.result.manifestHash) &&
      (kind==='PROOF_FAILED' || kind==='PROPOSAL_INVALID') && !j.manifest);
    else {
      ensure(kind==='PROOF_FAILED' && j.result.status===j.phase && j.processed===true && j.delta.length);
      if (!old.diagnostic) {
        const tree=state.trees.find(t=>t.id===j.sliceId);
        const wave=state.waves.find(w=>!w.integrated);
        ensure(!old.manifest && tree.current.digest===j.output && wave?.key===j.phase && wave.ids.includes(j.sliceId) &&
          last(state,j.routingKey,j.sliceId)===j && same(j.delta,changes(j.base,tree.current)) &&
          same(j.manifest,derived(j.cwd,j.base,tree.current,j.writes)));
      }
    }
  }
  if (j.sliceId!=='global' && (j.processed || kind==='PROOF_FAILED') &&
      last(state,j.routingKey,j.sliceId)===j && !j.stale) {
    const row=state.slices.find(s=>s.id===j.sliceId);
    ensure(row.state==='blocked' && row.reason===kind);
  }
}

// Collection and processing are distinct generations. In particular a
// PROPOSED result stays pending until its own ordered effect is proved,
// restored, or rejected by revalidation before the batch opens.
function verifyProcessing(before,state,open,pending) {
  // A later checkpoint cannot redefine the order used to stage or resume.
  for (const [i,wave] of before.waves.entries()) {
    const next=state.waves[i];
    ensure(next?.id===wave.id && same(next.ids,wave.ids));
    if (open || pending) ensure(next.key===wave.key && next.integrated===wave.integrated);
  }
  let applied;
  for (const [i,j] of state.jobs.entries()) {
    if (j.sliceId==='global' && j.routingKey!=='draft') continue;
    const old=before.jobs[i];
    ensure(j.processed===undefined || typeof j.processed==='boolean');
    if (!old) {
      ensure(j.state==='intent' && !j.processed && !j.diagnostic && !j.result && !j.proof && !j.receipt);
      continue;
    }
    if (old.processed) {
      ensure(same(j.receipt,old.receipt) && same(j.proof,old.proof) &&
        (j.valid===old.valid || j.refuted && j.valid===false) && same(j.diagnostic,old.diagnostic));
      continue;
    }
    const proposed=j.result?.status==='PROPOSED';
    const failure=j.diagnostic?.failureKind;
    const row=state.slices.find(s=>s.id===j.sliceId);
    const blocked=row?.state==='blocked' && row.reason===failure;
    if (!j.processed) ensure(!j.proof && !j.receipt && !j.valid);
    if (!old.responseDigest) {
      ensure(!j.processed);
      if (!j.responseDigest) ensure(!j.result && !j.diagnostic);
      else if (j.state==='failed') ensure(!j.result &&
        ['INVALID_RESPONSE','INVALID_SETTINGS','UNEXPECTED_CHANGE','EXECUTION_FAILED','PROPOSAL_INVALID'].includes(failure));
      else ensure(j.state==='completed' && (j.result.status==='BLOCKED' ? failure==='BLOCKED' :
        !j.diagnostic && (proposed || j.routingKey==='draft' && j.result.status==='COMPLETE')));
      continue;
    }
    if (!proposed) {
      ensure(same(old.diagnostic,j.diagnostic));
      if (j.processed) ensure(!open && !pending && (failure ? !j.valid && (!row || blocked) :
        j.routingKey==='draft' && j.valid && j.result.status==='COMPLETE'));
      continue;
    }
    ensure(j.output===j.revision && !j.delta.length && (!j.stale || state.refutation));
    if (!state.refutation) {
      const wave=state.waves.find(w=>!w.integrated);
      ensure(last(state,j.routingKey,j.sliceId)===j && (row ?
        wave?.key===j.routingKey && wave.ids.includes(j.sliceId) : !wave));
    }
    if (!j.processed && !j.diagnostic) continue;
    ensure(!j.refuted && (!failure || blocked && j.valid===false));
    if (failure==='PROPOSAL_INVALID') {
      ensure(!open && !pending && j.processed===true && j.diagnostic.exitCode===null && !j.proof && !j.receipt);
      continue;
    }
    ensure(open && pending===open);
    const batch=before.journal.filter(r=>r.batch===open);
    const own=batch.filter(r=>r.assignmentId===j.assignmentId);
    ensure(own.length && batch.slice(0,batch.indexOf(own[0])).every(r=>
      before.jobs.find(p=>p.assignmentId===r.assignmentId)?.processed));
    if (failure) {
      ensure(failure==='PROOF_FAILED' && !j.proof && !j.receipt);
      if (!old.diagnostic) ensure(!j.processed && own.every(r=>r.status==='COMMITTED' && !r.intent) &&
        state.journal.find(r=>r.name===own.at(-1).name)?.intent==='undo');
      if (j.processed) ensure(old.diagnostic && own.every(r=>r.status==='RESTORED' && !r.intent));
    } else {
      ensure(!applied && j.processed===true && j.valid && own.every(r=>r.status==='COMMITTED' && !r.intent));
      applied=own;
      if (j.routingKey==='draft') ensure(!j.proof && same(j.receipt,{status:'COMPLETE',
        sources:state.documents,manifestHash:j.result.manifestHash,output:state.current.digest}));
      else ensure(!j.receipt && j.proof?.revision===state.current.digest && j.proofDigest &&
        Object.entries(j.proof.tests).every(([file,hash])=>state.current.files[file]===hash));
    }
  }
  const expected=applied ? digest({...before.current.files,...Object.fromEntries(applied.map(r=>[r.file,r.after]))}) :
    before.current.digest;
  ensure(state.current.digest===expected);
}

function verifyParticipants(state,batch) {
  const wave=state.waves.find(w=>!w.integrated);
  const jobs=wave?wave.ids.map(id=>last(state,wave.key,id)):[last(state,'draft')];
  ensure(jobs.every(j=>j && !active(j) && j.state!=='absent' && j.diagnostic?.failureKind!=='PROPOSAL_INVALID' &&
    (j.processed || !j.diagnostic && j.result?.status==='PROPOSED')));
  const writers=jobs.filter(j=>!j.processed);
  ensure(writers.every(j=>!j.stale && j.state==='completed'));
  const groups=batch.filter((r,i)=>r.assignmentId!==batch[i-1]?.assignmentId);
  ensure(same(groups.map(r=>r.assignmentId),writers.map(j=>j.assignmentId)));
  ensure(writers.every(j=>j.revision===batch[0].baseDigest));
}

function verifyAdvance(before,state,batch,i,undo,shared,transfer) {
  const row=batch[i];
  const own=r=>!shared || r.assignmentId===row.assignmentId;
  if (undo) {
    ensure(transfer || shared && state.jobs.find(j=>j.assignmentId===row.assignmentId)?.diagnostic?.failureKind==='PROOF_FAILED');
    ensure(batch.slice(i+1).every(r=>own(r)?r.status==='RESTORED':r.status==='STAGED' && !r.intent));
    ensure(batch.slice(0,i).every(r=>!own(r) || r.status==='COMMITTED' && !r.intent));
  } else {
    ensure(batch.slice(0,i).every(r=>!r.intent && (r.status==='COMMITTED' || !own(r) && r.status==='RESTORED')));
    ensure(batch.slice(i+1).every(r=>r.status==='STAGED' && !r.intent));
  }
  if (shared) {
    const processed=new Set(before.jobs.filter(j=>j.processed).map(j=>j.assignmentId));
    ensure(!processed.has(row.assignmentId) && batch.slice(0,i).every(r=>own(r) || processed.has(r.assignmentId)));
  }
}

// A local veto can close only the intact reservation. After invocation
// the marker survives reconciliation, including a definitive absence.
function verifyStart(old,j) {
  if (!old) ensure(j.state==='intent');
  if (j.state==='intent') {
    ensure(!old || old.state==='intent');
    ensure(!j.executionId && !j.executionProof && !j.startSettled && !j.absenceProof && !j.responseDigest);
  }
  if (old?.startSettled) ensure(same(old.startSettled,j.startSettled));
  else if (Object.hasOwn(j,'startSettled')) ensure(old?.state==='intent' && hasSettledStart(j));
  if (old?.state==='absent') {
    ensure(j.state==='absent' && same(old.absenceProof,j.absenceProof));
  } else if (j.state==='absent') {
    ensure(validAbsence(j));
    if (j.absenceProof.kind==='not-invoked')
      ensure(old.state==='intent' && same(j,{...old,state:'absent',absenceProof:j.absenceProof}));
    else ensure(hasSettledStart(old));
  } else ensure(!Object.hasOwn(j,'absenceProof'));
}

// Structural continuity is independent of disk inspection and checkpoint
// readability. Only the open suffix can advance or be reversed.
export function verifyJournalStep(before,state) {
  const rows=state.journal, pending=fileBatch(state);
  if (!before) return ensure(!rows.length && !pending && !state.delivery && !state.jobs.length);
  const prior=before.journal, open=fileBatch(before);
  const shared=state.routing.parallelism.workspace==='shared';
  for (const [i,j] of state.jobs.entries()) {
    const old=before.jobs[i];
    verifyStart(old,j);
    // Check accepted data in its original revision. A later correction
    // can change the set of files under review.
    if (old?.responseDigest) ensure(j.state===old.state && same(old.result,j.result));
    else if (j.result) {
      ensure(active(old) && j.state==='completed' && j.observedState==='completed' &&
        j.delta.every(f=>!j.proposalDir && j.writes.includes(f)));
      if (j.phase==='REVIEW') ensure(same(state.files,changes(state.baseline,j.base)));
      verifyResponse(state,j,j.result);
    }
    verifyFailure(old,j,state,shared);
    if (j.retryReason?.diagnostic!==undefined) {
      const predecessor=state.jobs.find(p=>p.assignmentId===j.previousAssignmentId);
      ensure(j.retryReason.diagnostic===(predecessor?.state==='absent' ?
        predecessor.retryReason?.diagnostic:predecessor?.diagnostic?.evidenceDigest));
    }
  }
  for (const [i,j] of before.jobs.entries()) {
    const next=state.jobs[i];
    ensure((!j.processed || next.processed) && (!j.diagnostic || same(j.diagnostic,next.diagnostic)) &&
      same(j.retryReason,next.retryReason));
    ensure(j.cwd===next.cwd && j.workspaceId===next.workspaceId && j.adapter===next.adapter &&
      j.authority===next.authority && j.hostId===next.hostId && j.dataClass===next.dataClass);
  }
  if (shared) verifyProcessing(before,state,open,pending);
  else {
    if (before.origin) ensure(same(before.origin,state.origin));
    for (const t of before.trees) {
      const next=state.trees.find(tree=>tree.id===t.id);
      ensure(next?.token===t.token && (!t.binding || same(t.binding,next.binding)) &&
        (!t.creation || same(t.creation,next.creation)) && (!t.workspaceId || t.workspaceId===next.workspaceId));
    }
  }
  const start=open ? prior.findIndex(r=>r.batch===open) : prior.length;
  ensure(start>=0 && rows.length>=prior.length);
  for (let i=0;i<start;i++) ensure(same(prior[i],rows[i]));
  if (before.delivery) ensure(same(state.delivery,before.delivery));
  if (!open && !pending) return ensure(rows.length===prior.length && (shared || before.delivery || !state.delivery));
  ensure(!before.delivery && state.jobs.length===before.jobs.length);
  const batch=rows.slice(start);
  const transfer=!shared && batch[0]?.root===state.root;
  if (!open) {
    ensure(batch.length && !prior.some(r=>r.batch===pending) && !state.delivery);
    for (const [i,r] of batch.entries()) {
      ensure(r.batch===pending && r.root===batch[0].root && r.baseDigest===batch[0].baseDigest &&
        r.status==='STAGED' && !r.output && !r.restored && r.stagedId &&
        (!r.intent || i===0 && r.original && r.intent==='backup'));
    }
    if (shared) verifyParticipants(before,batch);
    else if (transfer) {
      const validator=last(before,'validate');
      ensure(before.phase==='promotion' && before.waves.at(-1)?.integrated && validator?.valid &&
        !validator.stale && validator.revision===before.current.digest &&
        batch.every(r=>r.assignmentId===validator.assignmentId && r.baseDigest===before.baseline.digest));
    } else ensure(!prior.some(r=>r.root===state.root));
    return;
  }
  ensure(rows.length===prior.length && (!pending || pending===open) && same(before.reopening,state.reopening));
  let changed=false;
  for (const [i,row] of batch.entries()) {
    const old=prior[start+i];
    if (same(old,row)) continue;
    ensure(pending && !changed);
    changed=true;
    advanceRow(old,row);
    verifyAdvance(before,state,batch,i,old.status==='COMMITTED',shared,transfer);
  }
  if (pending) return ensure(!state.delivery);
  for (const r of batch) {
    ensure(!r.intent);
    if (shared) {
      const j=state.jobs.find(j=>j.assignmentId===r.assignmentId);
      ensure(j.processed && (j.valid ? r.status==='COMMITTED' :
        j.diagnostic?.failureKind==='PROOF_FAILED' && r.status==='RESTORED'));
    } else ensure(r.status===(transfer && !state.delivery?'RESTORED':'COMMITTED'));
  }
}

const utc=value=>text(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString()===value;
const integrated=s=>s.slices.filter(row=>row.state==='integrated').length;
const bound=({assignmentId,revision})=>({assignmentId,revision});
const factKey=f=>JSON.stringify([f.type,f.id]);

function humanWait(s) {
  return !!s && !s.finished && !s.refutation && !s.pending.length && !s.jobs.some(active) &&
    (s.alignment.status==='BLOCKED' || s.phase==='promotion' || s.slices.some(row=>row.state==='redReview'));
}

// O núcleo produz os marcos a partir do estado efetivo, inclusive na operação manual.
// Na releitura, o mesmo cálculo confere o incremento contra a geração anterior.
function milestones(before,s,at,seen) {
  const facts=[];
  const add=(type,id,data={})=>facts.push({type,id,at,source:'local',...data});
  if (!before) add('open','open');
  if (!before || before.phase!==s.phase || integrated(before)!==integrated(s))
    add('phase','phase-'+s.generation,{phase:s.phase,integrated:integrated(s)});
  const decisions=s.alignment.decisions;
  const prior=before?.alignment.decisions??[];
  ensure(same(prior,decisions.slice(0,prior.length)));
  for (const answer of decisions.slice(prior.length)) add('decision',digest(answer));
  for (const [i,j] of s.jobs.entries()) {
    const old=before?.jobs[i];
    if (j.diagnostic && !old?.diagnostic || j.state==='absent' && old?.state!=='absent') {
      const classification=failureClass(s,j);
      const {evidenceDigest}=classification;
      const incidentId=evidenceDigest??digest(['failure',j.assignmentId,j.revision]);
      add('failure',incidentId,{...bound(j),incidentId,evidenceDigest,classification});
    }
    if (j.valid && !old?.valid && j.previousAssignmentId) {
      const prior=new Set();
      for (let n=i-1;n>=0;n--) {
        const p=s.jobs[n];
        if (p.routingKey!==j.routingKey || p.sliceId!==j.sliceId) continue;
        if (p.valid) break;
        prior.add(p.assignmentId);
      }
      const closed=new Set();
      for (const f of seen.values()) {
        if (f.type==='restore') closed.add(f.incidentId);
        if (f.type==='refute') closed.add(f.refId);
      }
      for (const f of seen.values()) {
        if (f.type==='failure' && prior.has(f.assignmentId) && !closed.has(f.incidentId) && !closed.has(f.id))
          add('restore','restore-'+f.incidentId,{...bound(j),incidentId:f.incidentId});
      }
    }
    if (j.acceptance && !old?.acceptance) add('decision',j.acceptanceDigest,bound(j));
    if (j.retryReason && !old && j.previousAssignmentId &&
        s.jobs.find(p=>p.assignmentId===j.previousAssignmentId)?.state!=='absent')
      add('decision',digest([j.assignmentId,j.retryReason]),bound(j));
  }
  if (s.delivery && !before?.delivery) add('decision',digest(s.delivery),bound(last(s,'validate')));
  const from=humanWait(before), to=humanWait(s);
  if (from!==to) {
    const waitId=to ? 'human-'+s.generation :
      [...seen.values()].findLast(f=>f.type==='wait' && f.kind==='human').waitId;
    add(to?'wait':'resume',(to?'wait-':'resume-')+waitId,{waitId,kind:'human'});
  }
  if (s.finished && !before?.finished) add('finish','finish',{at:s.finished});
  return facts;
}

// Um handle de início não comprova atividade. Os horários adicionais da coleta
// prevalecem sobre a amostra local derivada de uma observação correlacionada.
export function checkpointTransition(before,s,extra,seen,continuous) {
  const at=new Date().toISOString();
  const facts=milestones(before,s,at,seen);
  ensure(Array.isArray(extra));
  extra=extra.filter(f=>!same(seen.get(factKey(f)),f))
    .map(f=>f.type==='failure'?controlFact(f):f);
  for (const [i,j] of s.jobs.entries()) {
    const old=before?.jobs[i];
    if (!j.executionProof) continue;
    const supplied=type=>extra.some(f=>f.type===type && f.assignmentId===j.assignmentId);
    const sample=type=>{
      if (!supplied(type)) facts.push({type,id:digest([type,j.assignmentId,at]),at,source:'local',...bound(j)});
    };
    if (j.state==='active' && (j.running?.last===s.generation || old?.state!=='active' ||
        !old.executionProof || supplied('active'))) {
      if (!continuous?.has(j.assignmentId) && old?.executionProof && old.state==='active') sample('gap');
      sample('active');
    }
    if (j.state==='unknown' && old?.state==='active' && old.executionProof) sample('gap');
    if (j.responseDigest && !old?.responseDigest) sample('end');
    if (j.executionProof.invalidated && !old?.executionProof?.invalidated) {
      for (const f of seen.values()) {
        if (f.assignmentId===j.assignmentId && f.type==='active' &&
            !seen.has(factKey({type:'refute',id:'refute-'+f.id})))
          facts.push({type:'refute',id:'refute-'+f.id,at,source:'local',refId:f.id,...bound(j)});
      }
    }
  }
  const unique=new Map();
  for (const f of [...facts,...extra]) {
    const key=factKey(f);
    const previous=unique.get(key)??seen.get(key);
    if (previous) ensure(same(previous,f));
    else unique.set(key,f);
  }
  return {generation:s.generation,at,facts:[...unique.values()]};
}

function validateTransition(s) {
  const row=s.transition;
  ensure(s.routing.kind===s.routing.plan.routing.kind && (!s.finished || utc(s.finished)) &&
    s.jobs.every(j=>utc(j.started) && (!Object.hasOwn(j,'ended') || utc(j.ended))));
  fields(row,{generation:n=>Number.isSafeInteger(n) && n>0 && n===s.generation,at:utc,facts:Array.isArray});
  const wait={waitId:text,kind:k=>['human','operational'].includes(k)};
  const attempt={assignmentId:id,revision:hash};
  const types={
    open:{},phase:{phase:v=>v===s.phase,integrated:n=>n===integrated(s)},
    finish:{},interrupt:{},decision:{},active:attempt,gap:attempt,end:attempt,
    wait,resume:wait,refute:{refId:text},restore:{...attempt,incidentId:text},
    failure:{...attempt,incidentId:text,evidenceDigest:v=>v===null || hash(v),classification:Boolean}
  };
  for (const f of row.facts) {
    ensure(Object.hasOwn(types,f.type));
    const optional=f.type==='failure'?{confirmation:Boolean}:attempt;
    fields(f,{type:text,id:text,at:utc,source:v=>['local','executor'].includes(v),...types[f.type]},optional);
    if (!f.assignmentId) {
      ensure(!f.revision && f.source==='local');
      continue;
    }
    const j=s.jobs.find(j=>j.assignmentId===f.assignmentId);
    ensure(j && j.revision===f.revision);
    if (['active','gap','end'].includes(f.type)) ensure(j.executionProof && j.executionId);
    if (f.type==='failure') {
      if (f.confirmation) {
        fields(f.confirmation,{control:Boolean},{origin:text});
        fields(f.confirmation.control,{...attempt,phase:text,sliceId:id,name:text,status:text,
          origin:text,file:text,evidence:text});
      }
      const c=f.classification;
      fields(c,{...attempt,phase:text,sliceId:id,origin:text,cause:text,owner:text,action:text,
        pauseReason:v=>v===null || text(v),evidenceDigest:v=>hash(v) || v===null && text(c.pauseReason)});
      ensure((j.diagnostic || j.proofFailure || j.refuted || ['absent','unknown','failed'].includes(j.state)) &&
        c.assignmentId===j.assignmentId && c.revision===j.revision && c.phase===j.phase &&
        c.sliceId===j.sliceId && c.evidenceDigest===f.evidenceDigest &&
        ['uncertain','absent','transient','assertion','invalid_test','tool','ambiguous','conflict'].includes(c.cause));
    }
  }
}

export function verifyFactStep(before,s,seen) {
  if (!same(s.liveVeto,before?.liveVeto))
    ensure(before && s.liveVeto?.generation===s.generation);
  if (Object.hasOwn(s, 'production') || before && Object.hasOwn(before, 'production'))
    verifyProductionStep(before, s);
  const {at,facts}=s.transition;
  const expected=milestones(before,s,at,seen);
  const links = before?.coordinationLinks ?? [];
  const current = s.coordinationLinks ?? [];
  ensure(same(current.slice(0,links.length),links) && current.length <= links.length + 1);
  if (!same(s.coordination,before?.coordination)) {
    ensure(before && s.coordination?.generation === s.generation &&
      !(before.coordination?.stage === 'closure' && before.coordination.status === 'passed'));
  }
  ensure(same(facts.slice(0,expected.length),expected));
  if (before) {
    const reintegrated=before.reopening && !s.reopening && s.waves.at(-1)?.integrated;
    ensure(s.parentRunId===before.parentRunId && s.maxReviewRounds===before.maxReviewRounds &&
      (s.reviewRound??1)===(before.reviewRound??1)+Number(!!reintegrated));
    for (const [i,wave] of s.waves.entries()) {
      const prior=before.waves[i]?.repairs??[], repairs=wave.repairs??[];
      ensure(same(prior,repairs.slice(0,prior.length)) && repairs.length<=prior.length+1);
      if (repairs.length>prior.length) {
        const repair=repairs.at(-1);
        const failed=last(before,'GREEN',repair.sliceId);
        ensure(!before.pending.length && !before.jobs.some(active) && before.waves[i]?.key==='GREEN' &&
          !before.waves[i].integrated && wave.key==='RED' && failed?.assignmentId===repair.assignmentId &&
          !failed.stale && failed.processed && failed.diagnostic?.failureKind==='PROOF_FAILED' &&
          repair.incidentId===testIncident(failed,[...seen.values()]));
      }
    }
    ensure((!before.finished || s.finished===before.finished) && same(before.rootId,s.rootId));
    for (const [i,j] of before.jobs.entries()) {
      const next=s.jobs[i];
      ensure(j.started===next.started && (!j.ended || j.ended===next.ended) &&
        j.authority===next.authority && j.hostId===next.hostId && j.workspaceId===next.workspaceId &&
        (!j.proofFailure || same(j.proofFailure,next.proofFailure)) &&
        (!j.diagnostic || same(j.diagnostic,next.diagnostic)) && same(j.retryReason,next.retryReason) &&
        (!j.acceptance || same(j.acceptance,next.acceptance)));
    }
  }
  const added=new Map();
  const priorFacts=()=>[...seen.values(),...added.values()];
  let references;
  for (const [i,f] of facts.entries()) {
    const key=factKey(f);
    const previous=added.get(key)??seen.get(key);
    if (previous) {
      ensure(same(previous,f));
      continue;
    }
    if (i>=expected.length) ensure(!['open','phase','decision','finish'].includes(f.type));
    if (f.type==='wait' || f.type==='resume') {
      ensure(f.kind!=='human' || i<expected.length);
      const pair=priorFacts().filter(p=>p.waitId===f.waitId);
      if (f.type==='wait') ensure(!pair.length);
      else ensure(pair.length===1 && pair[0].type==='wait' && pair[0].kind===f.kind);
    }
    if (f.type==='refute') {
      if (!references) {
        references=new Map();
        for (const p of seen.values()) references.set(p.id,references.has(p.id)?null:p);
      }
      const original=references.get(f.refId);
      ensure(original && original.type!=='refute' && (!f.assignmentId || original.assignmentId===f.assignmentId));
    }
    if (f.type==='failure' || f.type==='restore') {
      const incident=priorFacts().filter(p=>p.incidentId===f.incidentId);
      if (f.type==='failure') {
        if (i>=expected.length) {
          const job=s.jobs.find(j=>j.assignmentId===f.assignmentId);
          ensure(job.processed && !job.stale && last(s,'GREEN',job.sliceId)===job &&
            matchesControl(job,f) && [...seen.values()].some(p=>p.type==='failure' &&
              p.assignmentId===job.assignmentId && p.classification.cause==='ambiguous'));
        }
        ensure(!incident.length && !priorFacts().some(p=>p.type==='failure' &&
          p.assignmentId===f.assignmentId && p.evidenceDigest===f.evidenceDigest));
      } else {
        const j=s.jobs.find(j=>j.assignmentId===f.assignmentId);
        const failed=s.jobs.find(j=>j.assignmentId===incident[0]?.assignmentId);
        ensure(incident.length===1 && incident[0].type==='failure' && j.valid &&
          j.routingKey===failed.routingKey && j.sliceId===failed.sliceId);
      }
    }
    if (f.type==='active' || f.type==='end') {
      const j=s.jobs.find(j=>j.assignmentId===f.assignmentId);
      ensure(!j.executionProof.invalidated && (f.type==='end' ? j.responseDigest :
        j.state==='active' || f.source==='executor' && j.responseDigest));
    }
    added.set(key,f);
  }
  return added;
}

export function validateCoordination(event, generation) {
  fields(event, {
    key: v => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v),
    generation: v => Number.isSafeInteger(v) && v > 1 && v <= generation,
    stage: v => ['planning','implementation','review','validation','delivery','release','deployment','closure'].includes(v),
    role: v => ['coordinator','developer','reviewer','validator','operator'].includes(v),
    status: v => ['running','waiting','passed','failed'].includes(v)
  });
}

const vetoReason = reason => ['limit','capacity','workspace','targets','policy'].includes(reason);

// O registro pode permanecer na cadeia após a retomada. Só o corte que
// recebeu o veto comprova a restrição, inclusive durante o replay.
export function liveVetoReason(state) {
  const veto = state.liveVeto;
  return state.routing?.rule === 2 && veto && veto.generation === state.generation &&
    vetoReason(veto.reason) ? veto.reason : null;
}

export function validateReplacement(link, runId) {
  return fields(link, {
    runId: v => id(v) && isPortableRunId(v) && v !== runId,
    reference: v => typeof v === 'string' && /^[A-Za-z0-9_-]{43}$/.test(v),
    generation: positive, authorization: hash, reason: text
  });
}

export function validateState(state) {
  if (Object.hasOwn(state,'liveVeto')) {
    ensure(state.routing.rule===2);
    fields(state.liveVeto,{
      generation: n=>Number.isSafeInteger(n) && n>1 && n<=state.generation,
      reason: vetoReason
    });
  }
  if (Object.hasOwn(state,'production')) ensure(state.routing.rule === 2 && state.production?.version === 1);
  if (Object.hasOwn(state,'coordination')) validateCoordination(state.coordination, state.generation);
  if (Object.hasOwn(state,'coordinationLinks')) {
    const links = state.coordinationLinks;
    ensure(Array.isArray(links) && links.every(hash) && new Set(links).size === links.length);
  }
  const {routing:r,jobs} = state;
  if (Object.hasOwn(r.plan,'replaces') || Object.hasOwn(r,'replacedTip'))
    ensure(r.rule===2 && hash(r.replacedTip) && validateReplacement(r.plan.replaces,state.runId));
  const {digest:expected,...body} = r;
  ensure(decisionHistory(state.alignment.decisions) &&
    same(state.alignment,align({...r.plan.demand,decisions:state.alignment.decisions},align(r.plan.demand))) &&
    (!jobs.length || state.alignment.status==='READY'));
  ensure(expected===digest(body) && state.root===r.root && state.runId===r.plan.runId &&
    state.limit===r.limit && state.capacity===r.ceiling && r.plan.routing.version===2 &&
    r.dataClass===r.plan.routing.dataClass && state.alignment.risk===r.risk && state.alignment.route===r.route &&
    state.alignment.delivery==='local' && same(state.alignment.criteria,r.plan.demand.criteria));
  ensure(same(state.tests,r.graph.flatMap(s=>s.tests)) &&
    same(state.sources,[...new Set(r.graph.flatMap(s=>s.sources))]) && same(state.documents,r.plan.documents??[]) &&
    same(state.slices.map(s=>s.id),r.graph.map(s=>s.id)) && same(state.scheduler.parallelism,r.parallelism) &&
    state.scheduler.ceiling===r.ceiling && state.scheduler.capacity>=1 && state.scheduler.capacity<=r.ceiling);
  for (const snapshot of [state.baseline,state.current]) {
    verifySnapshot(snapshot);
    verifyProjectInventory(r,snapshot);
  }
  verifyStorage(state);
  ensure(!Object.hasOwn(r.plan,'autonomy') && !Object.hasOwn(r.plan.routing,'autonomy'));
  if (r.rule===1) ensure(!Object.hasOwn(r,'autonomy') && !Object.hasOwn(state,'transition'));
  else {
    ensure(r.rule===2 && autonomyModes.includes(r.autonomy));
    validateTransition(state);
  }
  ensure(r.minimum===2*r.graph.length+(r.route==='short'?3:6) &&
    same(r.graph,r.plan.slices??[{id:'slice',tests:r.plan.tests,sources:r.plan.sources,
      criteria:r.plan.demand.criteria.map((_,i)=>i+1),dependsOn:[],resources:[],reads:[]}]) &&
    r.limit===r.policy.effective.limit && r.ceiling===r.policy.effective.capacity);
  for (const wave of state.waves) if (wave.integrated) {
    ensure(wave.proof?.expected==='GREEN' && wave.proof.exitCode===0 &&
      wave.proofDigest===digest(wave.proof) && !wave.conflict);
  }
  const attempts = new Map(), correlations = new Set(), executions = new Set(), workspaces = new Map();
  const progress=[];
  for (const j of jobs) {
    const {routingKey:key,sliceId,executionAttempt:n} = j;
    const prior = attempts.get(instance(key,sliceId));
    ensure(r.eligibility.some(e=>e.assignment===key && e.sliceId===sliceId && e.targets.includes(j.routingDecision.selected)));
    const scope = scopeFor(state,key,sliceId);
    ensure(j.runId===state.runId && j.dataClass===r.dataClass && j.hostId===jobs[0].hostId &&
      j.authority===jobs[0].authority && id(j.correlation) && !correlations.has(j.correlation) && hash(j.revision) &&
      n===(prior?.executionAttempt??0)+1 && n<=3 && j.assignmentId===assignmentId(key,sliceId,n) &&
      j.previousAssignmentId===prior?.assignmentId && (!prior || !active(prior) &&
      prior.routingDecision.selected===j.routingDecision.selected));
    correlations.add(j.correlation);
    if (j.executionId!==undefined) {
      const identity = executionKey(j);
      ensure(identity && !executions.has(identity));
      executions.add(identity);
    }
    ensure(active(j) || ['absent','failed','completed'].includes(j.state));
    if (j.state==='absent') ensure(validAbsence(j) && !j.result && !j.proof && !j.diagnostic &&
      !j.output && !j.manifest && !j.delta && !j.responseDigest);
    verifySnapshot(j.base);
    const task=taskAttempt(progress,prior,sliceId);
    ensure(j.base.digest===j.revision && j.taskId===sliceId && j.attempt===task.attempt &&
      j.reentryId===task.reentryId);
    // Invalidation changes usability, never the proof covered by the first result digest.
    const terminal=j.state==='completed'||j.state==='failed';
    const proof=(terminal || Object.hasOwn(j,'executionProof')) && correlatedProof({...state,root:j.cwd},j);
    if (terminal || Object.hasOwn(j,'executionProof')) {
      const invalidated=j.executionProof?.invalidated===true;
      ensure(proof && (terminal ? !invalidated || j.refuted : j.state==='unknown' || j.state==='active' && !invalidated) &&
        same(j.executionProof,invalidated?{...proof,invalidated:true}:proof));
    }
    if (terminal) ensure(hash(j.responseDigest) && (j.result || j.diagnostic));
    if (j.error==='Conflicting terminal results' || Object.hasOwn(j,'conflictDigest'))
      ensure(j.refuted && j.valid===false && j.executionProof?.invalidated===true &&
        j.error==='Conflicting terminal results' && hash(j.conflictDigest));
    if (['active','completed'].includes(j.state)) ensure(j.executionId);
    if (j.refuted) ensure(terminal && j.stale && state.refutation && j.refuted.assignmentId===j.assignmentId &&
      ['ROUTING_IDENTITY_UNVERIFIED','ROUTING_COLLECTION_INCONCLUSIVE'].includes(j.refuted.reason));
    if (j.running) {
      const {first,last,wave}=j.running;
      ensure(j.executionId && Number.isSafeInteger(first) && Number.isSafeInteger(last) &&
        first>0 && first<=last && last<=state.generation &&
        state.waves.some(w=>w.id===wave && w.ids.includes(sliceId)));
    }
    const tree = state.trees.find(t=>t.id===sliceId);
    ensure(r.parallelism.workspace==='shared' ? j.cwd===state.root :
      tree && j.cwd===tree.cwd && j.workspaceId===tree.workspaceId);
    ensure(!workspaces.has(j.cwd)||workspaces.get(j.cwd)===j.workspaceId);
    workspaces.set(j.cwd,j.workspaceId);
    const {sliceId:decisionId,...decision} = j.routingDecision;
    const slice = r.graph.find(s=>s.id===sliceId);
    ensure(decisionId===sliceId && Object.entries(scope).every(([k,v])=>same(j[k],v)) &&
      validArchivedReceipt(slice?{...state,tests:slice.tests,sources:slice.sources}:state,{...j,routingDecision:decision}));
    ensure(j.proposalDir===(r.parallelism.workspace==='shared' && j.writes.length ? proposalPath(j) : undefined));
    if (j.result) ensure(j.result.assignment===j.assignmentId && j.result.revision===j.revision &&
      j.resultDigest===digest([proof,j.responseDigest,j.result]));
    if (j.diagnostic) {
      const d=j.diagnostic;
      ensure(d.phase===j.phase && d.sliceId===sliceId && d.evidenceDigest===
        digest([j.assignmentId,j.revision,d.failureKind,d.exitCode,j.result??null]));
    }
    const proved=j.valid || j.refuted && j.proof;
    if (proved) ensure(j.state==='completed' && j.processed && !j.diagnostic && j.result &&
      (j.proposalDir && j.result.status==='PROPOSED' ? hash(j.result.manifestHash) :
        j.result.status===(slice ? j.phase : j.phase==='SDD'?'COMPLETE':'PASS')));
    if (slice && proved) verifyProof(j,slice,state);
    if (slice && key==='GREEN') {
      const red=attempts.get(instance('RED',sliceId));
      ensure((red?.valid || red?.refuted && red.proof && j.stale) && red.acceptance &&
        (!proved || same(red.proof.tests,j.proof.tests)));
    }
    if (prior && prior.state!=='absent') ensure(text(j.retryReason?.reason) &&
      (prior.diagnostic && j.retryReason.diagnostic===prior.diagnostic.evidenceDigest || prior.stale));
    // A retry of a proven absence changes the dispatch ordinal only.
    if (prior?.state==='absent' && !prior.stale) ensure(j.revision===prior.revision &&
      same(j.retryReason,prior.retryReason) && same(j.choice,prior.choice) &&
      j.attempt===prior.attempt && j.reentryId===prior.reentryId);
    attempts.set(instance(key,sliceId),j);
  }
  if (state.refutation) ensure(jobs.some(j=>same(j.refuted,state.refutation)));
  ensure(same(progress,state.progress) && jobs.length+r.minimum-attempts.size<=r.limit);
}

export function proposalPath(job) {
  return '.factory/runs/'+job.runId+'/proposals/'+job.assignmentId;
}
