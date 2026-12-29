import fs from 'node:fs';
import { loadAdapter } from '../adapters/registry.mjs';
import { inventory, isPortableRunId, openRun } from './store.mjs';
import { parseRoutingJson, readRunPlan } from './routing-schema.mjs';
import { compareImpact, prepareImpact, verifyImpactDecisions } from './impact-coverage.mjs';
import { queryMemory, rebuildMemory, removeMemory } from './memory.mjs';
import { projectId } from './references.mjs';
import { conduct, outcome, progressObserver, rememberBlock, rememberStable } from './factory-run.mjs';
import { publishRun } from './monitor-sync.mjs';
import { factoryReport, exportF9 } from './factory-report.mjs';
import { separate, verifyTree } from './factory-worktree.mjs';
import { align } from './alignment.mjs';
import { triage } from './retro.mjs';
import { routingError, routingErrorCode } from './routing-authority.mjs';
import { confirmedSummary } from './progress-projection.mjs';
import { confirmRouting } from './routing-absence.mjs';
import { decisions, digest, ensure, input, validate } from './factory-config.mjs';
import { beginFactory, preview } from './factory-plan.mjs';
import { candidate, exclusive, openingStatus, verifyPrefix } from './factory-journal.mjs';
import { acceptRed } from './factory-proof.mjs';
import { collect, context, stable, stableImpact } from './factory-dispatch.mjs';
import { last, active } from './factory-scheduler.mjs';
import { next, resume, request, retryGlobal, retryAbsent, view, reportView, promote } from './factory-wave.mjs';

const analysisErrors=new Set([
  'IMPACT_INVALID','IMPACT_LIMIT','IMPACT_STALE','IMPACT_NOT_AVAILABLE',
  'MEMORY_INVALID','MEMORY_LIMIT','MEMORY_BUSY','MEMORY_UNAUTHORIZED','MEMORY_UNAVAILABLE','MEMORY_STALE',
  'REFERENCE_INVALID','REFERENCE_LIMIT','REFERENCE_DENIED','REFERENCE_STALE'
]);
const safe=e=>analysisErrors.has(e?.message) || /^(?:CONFIG|PROJECT|ROUTING|WORKTREE|SLICE|PROPOSAL|INTEGRATION|RECOVERY)_[A-Z_]+$/.test(e?.message)
  ?e.message:'ROUTING_REQUEST_INVALID';

const localErrors=new Set([...analysisErrors,'SLICE_GRAPH_INVALID','WORKTREE_BASE_MISMATCH',
  'RECOVERY_REQUIRED','INTEGRATION_CONFLICT','ROUTING_PLAN_INVALID','ROUTING_CHECKPOINT_INVALID',
  'ROUTING_RESERVATION_CONFLICT','ROUTING_RUN_INELIGIBLE']);
const localActions=['impact map','impact compare','memory rebuild','memory query','memory remove'];

function comparisonInventory(snapshot) {
  const {value:s}=snapshot;
  ensure(!s.pending.length && !s.jobs.some(j=>j.state==='intent' || j.state==='unknown'),'RECOVERY_REQUIRED');
  ensure(!s.refutation && s.waves.at(-1)?.integrated && s.slices.every(row=>row.state==='integrated') &&
    s.waves.at(-1).proof.revision===s.current.digest,'INTEGRATION_CONFLICT');
  if (s.delivery) {
    // reportView verifies the receipt without reopening auxiliary workspaces.
    reportView(snapshot);
    const current=inventory(s.root);
    ensure(current.digest===s.delivery.revision && current.digest===s.current.digest,'INTEGRATION_CONFLICT');
    return current;
  }
  if (!separate(s)) {
    ensure(candidate(s)===s.root,'INTEGRATION_CONFLICT');
    return stable(s);
  }
  try {
    const tree=s.trees.find(t=>t.id==='global');
    // checkBase refreshes origin on its argument. Keep the checkpoint untouched.
    return stableImpact({...s},tree);
  } catch { throw Error('WORKTREE_BASE_MISMATCH'); }
}

function compareRun(dir,runId) {
  ensure(isPortableRunId(runId),'IMPACT_INVALID');
  const project=projectId(dir);
  const run=openRun(dir,runId);
  const snapshot=run.read();
  if (!snapshot.version)
    throw Error(openingStatus(run)==='missing'?'ROUTING_RUN_INELIGIBLE':'RECOVERY_REQUIRED');
  const {value:s,version}=snapshot;
  ensure(s.root===run.projectRoot && s.runId===runId,'ROUTING_RUN_INELIGIBLE');
  ensure([3,4].includes(s.routing?.version) && Object.hasOwn(s.routing.plan,'impact'),'IMPACT_NOT_AVAILABLE');
  ensure(s.generation===version && project===s.routing.plan.impact?.project &&
    project===digest({root:s.root,rootId:s.rootId}),'IMPACT_STALE');
  const current=comparisonInventory(snapshot);
  try {
    return compareImpact({...s,mode:s.routing.parallelism.workspace,slices:s.routing.graph},current);
  } finally {
    // A lost tree binding also invalidates a read that failed partway through.
    ensure(comparisonInventory(snapshot).digest===current.digest && projectId(dir)===project,'IMPACT_STALE');
    const latest=run.read();
    ensure(latest.version===version && latest.value.integrity===s.integrity,'ROUTING_RESERVATION_CONFLICT');
  }
}

function confirmation() {
  const raw=process.env.FABRICA_MEMORY_CONFIRMATION;
  delete process.env.FABRICA_MEMORY_CONFIRMATION;
  try { return parseRoutingJson(Buffer.from(raw)); }
  catch { throw Error('MEMORY_UNAUTHORIZED'); }
}

function localCommand(args) {
  const [family,verb,dir,arg]=args;
  const action=localActions.find(name=>name===family+' '+verb)??null;
  const invalid=family==='memory'?'MEMORY_INVALID':'IMPACT_INVALID';
  try {
    ensure(action && args.length===4 && dir?.trim() && arg?.trim() && !/^[\\/]{2}/.test(dir),invalid);
    let output;
    if (action==='impact compare') output=compareRun(dir,arg);
    else if (action==='memory remove') output=removeMemory(dir,arg);
    else {
      let request;
      try { request=input(arg); } catch { throw Error(invalid); }
      if (action==='impact map') output=prepareImpact(dir,request);
      else if (action==='memory query') output=queryMemory(dir,request,confirmation());
      else output=rebuildMemory(dir,request,confirmation());
    }
    const {warnings=[],...result}=output;
    return {version:1,action,status:'ok',warnings,error:null,result};
  } catch (e) {
    const code=routingErrorCode(e)??e?.message;
    const error=localErrors.has(code)?code:invalid;
    return {version:1,action,status:'blocked',warnings:[],error,result:null};
  }
}

const controlled=['run','resume','report'];

async function followUp({root,runId,retro,delivery}) {
  const ship={status:'authorization_required',nextAction:'Obter autorização própria para o Ship.'};
  const items=[];
  const proposals=retro?.analysis?.proposals??[];
  if (proposals.length) {
    const {retroIssuesStatus}=await import('./retro-issues.mjs');
    const status=await retroIssuesStatus({root,runId});
    for (const {id} of proposals) {
      const item=status.items.find(entry=>entry.proposal===id);
      const state=item?.state??'PENDING';
      items.push({proposal:id,state,nextAction:item?.code==='RETRO_REVIEW_REQUIRED' ?
        'Revisar em privado.' : retroActions[state]});
    }
  }
  return {revision:delivery.revision,ship,retro:{status:retro?.decision?.decision_status??'pending',items}};
}

// Verificar a publicação antes de iniciar uma onda. Coleta e recuperação
// pendentes continuam disponíveis mesmo durante indisponibilidade do host.
async function registrationGate(run, snapshot, warnings) {
  const s = snapshot.value;
  if (s?.coordination) return 'COORDINATED_RUN';
  if (s?.routing?.kind !== 'real' || s.routing.rule !== 2 || s.delivery || s.finished ||
      s.pending.length || s.jobs.some(active)) return null;
  const { track } = await import('./registration.mjs');
  const check = await track(run.projectRoot, run.runId, ['check']);
  warnings.push(...check.warnings);
  return check.error ?? (check.generation !== snapshot.version ? 'REGISTRATION_CHANGED' : null);
}

async function control(args,binding) {
  const [action,dir,arg,flag,file]=args;
  const warnings=[];
  const response=(error,result=null)=>({version:1,action,status:error?'blocked':'ok',warnings,error,result});
  const controller=new AbortController();
  const cancel=()=>controller.abort();
  let run,observer;
  try {
    ensure((args.length===3 || action==='report' && args.length===5 && flag==='--f9' && file) &&
      dir && arg && !/^[\\/]{2}/.test(dir));
    const root=fs.realpathSync(dir);
    if (action==='run') ensure(!/^[\\/]{2}/.test(arg),'ROUTING_PLAN_INVALID');
    const plan=action==='run'?readRunPlan(arg,root):null;
    const runId=plan?plan.runId:arg;
    ensure(isPortableRunId(runId),plan?'ROUTING_PLAN_INVALID':'ROUTING_REQUEST_INVALID');
    run=openRun(root,runId);
    if (action!=='report') process.on('SIGINT',cancel);
    const opening=plan?beginFactory(run,root,plan):undefined;
    const snapshot=run.read();
    if (!snapshot.version) {
      const status=openingStatus(run);
      if (status!=='published') {
        const missing=status==='missing';
        return response(missing?'ROUTING_RUN_INELIGIBLE':'RECOVERY_REQUIRED',{
          runId,status:'blocked',reason:missing?'RUN_NOT_FOUND':status==='opening'?'OPENING':'OPENING_ABANDONED',
          owner:'coordinator',nextAction:status==='opening'?'resume':'run'});
      }
      Object.assign(snapshot,run.read());
    }
    if (![3,4].includes(snapshot.value?.routing?.version) || snapshot.value.routing.rule!==2)
      return response('ROUTING_RUN_INELIGIBLE',{runId,status:'blocked',nextAction:'Usar o fluxo manual da versão compatível.'});
    if (action==='report') {
      const report=factoryReport(snapshot,run.transitions(snapshot),reportView(snapshot));
      const output=flag?exportF9(report,input(file)):response(null,report);
      confirmRouting(run,snapshot.version);
      return output;
    }
    const blocked = await registrationGate(run,snapshot,warnings);
    if (blocked) return response(blocked,{runId,generation:snapshot.version,status:'blocked',
      nextAction: blocked === 'COORDINATED_RUN' ? 'track history' : 'track check'});
    const state=snapshot.value;
    observer=progressObserver(run,binding,{opening,warnings,signal:controller.signal,routing:state.routing});
    if (!state.delivery && !state.pending.length && !state.jobs.some(active))
      verifyImpactDecisions(state.routing.plan,state.alignment);
    const result=await conduct(run,snapshot,controller.signal,observer,observer?.binding ?? binding);
    if (result.status==='delivered') {
      const current=run.read();
      ensure(current.version===result.generation,'ROUTING_RESERVATION_CONFLICT');
      Object.assign(result,await followUp(current.value));
    }
    confirmRouting(run,result.generation);
    const refused=result.status==='blocked' && ['ROUTING_DISPATCH_LIMIT','INTEGRATION_CONFLICT'].includes(result.reason);
    return response(refused?result.reason:null,result);
  } catch (error) {
    const code=routingErrorCode(error)??safe(error);
    if (!run || action==='report') return response(code,error.budget);
    try {
      const snapshot=run.read();
      if (!snapshot.version) {
        if (code==='RECOVERY_REQUIRED' && openingStatus(run)==='opening')
          return response(code,{runId:run.runId,status:'blocked',reason:'OPENING',nextAction:'resume'});
        return response(code,error.budget);
      }
      if (snapshot.value?.routing?.rule===2) {
        const current=view(snapshot);
        const result=outcome(snapshot,current,'blocked',code,'coordinator','resume');
        confirmRouting(run,snapshot.version);
        // A geração vencedora serve à resposta local, sem herdar o bloqueio desta operação.
        if (observer?.automatic && code!==reservationConflict && error.code!=='CHECKPOINT_STALE_VERSION')
          await observer.publish(snapshot,current,{blocked:result});
        return response(code,result);
      }
    } catch { /* Não expor uma revisão que não foi possível confirmar. */ }
    return response(code,{runId:run.runId,status:'blocked',reason:code,nextAction:'Reconciliar a demanda.'});
  } finally {
    if (action!=='report') process.off('SIGINT',cancel);
  }
}

// Vetos confirmados de base ou inventário podem ocorrer antes do primeiro save.
const treeVeto=code=>code==='WORKTREE_BASE_MISMATCH' || code==='INTEGRATION_CONFLICT';

export async function factoryCommand(args,binding) {
  if (args[0]==='impact' || args[0]==='memory') return localCommand(args);
  if (controlled.includes(args[0])) return control(args,binding);
  const [command,verb,dir,arg]=args;
  const action=command+' '+verb;
  let run,observer,initial,decision;
  const sameDecision=snapshot=>snapshot.version===decision?.version && snapshot.value.integrity===decision.integrity;
  const warnings=[];
  const response=(error,result=null)=>({version:1,action,status:error?'blocked':'ok',
    warnings:result?.optimization?.reason==='OPTIMIZATION_BASELINE'?[...warnings,'OPTIMIZATION_BASELINE']:warnings,error,result});
  try {
    if (command==='config' && verb==='validate' && args.length===2) return response(null,validate());
    if (command==='config' && ['grant','grants','revoke','downgrade','recover'].includes(verb)) {
      ensure(args.length===3 && dir && !/^[\\/]{2}/.test(dir));
      const { projectGrantCommand } = await import('./project-grant-cli.mjs');
      return response(null,await projectGrantCommand(verb,dir));
    }
    if (command==='config' && ['read','review','apply','watch','options','history','status','rebind','detach','diagnose'].includes(verb)) {
      ensure((args.length===3 || args.length===4) && dir && !/^[\\/]{2}/.test(dir));
      const request = arg === undefined ? {} : input(arg);
      const { projectCommand } = await import('./project-service.mjs');
      try {
        const result = await projectCommand(verb==='review'?'preview':verb,dir,request);
        return response(null,result);
      } catch (error) {
        return response(/^[A-Z][A-Z_0-9]{2,80}$/.test(error.message) ? error.message : 'CONFIG_INVALID');
      }
    }
    ensure(args.length===4 && dir && !/^[\\/]{2}/.test(dir));
    if (command==='config' && verb==='preview') {
      let plan;
      try { plan=input(arg); } catch { throw Error('ROUTING_PLAN_INVALID'); }
      return response(null,preview(fs.realpathSync(dir),plan));
    }
    ensure(command==='wave' && ['next','resume','status'].includes(verb));
    run=openRun(fs.realpathSync(dir),arg);
    if (verb==='status') {
      const snapshot=run.read();
      ensure([3,4].includes(snapshot.value?.routing?.version),'ROUTING_RUN_INELIGIBLE');
      return response(null,view(snapshot));
    }
    const before = run.read();
    if (before.value?.coordination) return response('COORDINATED_RUN');
    if (verb === 'next') {
      const blocked = await registrationGate(run,before,warnings);
      if (blocked) return response(blocked);
    }
    const durable=before.value.routing.kind==='real' && before.value.routing.rule===2;
    if (durable) await publishRun(run,binding);
    else observer=progressObserver(run,binding);
    const decided=await exclusive(run,async ctx=>{
      ctx.onReservation=()=>publishRun(run,binding);
      if (ctx.state.coordination || (verb === 'next' && ctx.state.routing.kind === 'real' &&
          ctx.state.integrity !== before.value?.integrity)) throw Error('ROUTING_RESERVATION_CONFLICT');
      initial=ctx.version;
      if (durable || observer?.automatic) {
        // Vincular a leitura sob exclusão e cada save próprio, nunca um refresh concorrente.
        ctx.onCheckpoint=durable?({version,value})=>{
          decision={version,integrity:value.integrity};
        }:observer.track;
        ctx.onCheckpoint({version:ctx.version,value:ctx.state});
      }
      const adapter=await loadAdapter(ctx.state);
      if (verb==='next') await next(ctx,adapter);
      else await resume(ctx,adapter);
      return ctx.version;
    },verb==='resume');
    const snapshot=run.read();
    const result=view(snapshot);
    if (verb==='resume') {
      ensure(snapshot.version===decided,'ROUTING_RESERVATION_CONFLICT');
      confirmRouting(run,decided);
    }
    if (snapshot.version===initial && sameDecision(snapshot)) rememberStable(result,snapshot);
    await observer?.publish(snapshot,result);
    return response(null,result);
  } catch (e) {
    let result=e.budget??null;
    try {
      const snapshot=run?.read();
      if ([3,4].includes(snapshot?.value?.routing?.version)) {
        result=view(snapshot);
        if (treeVeto(e.message) && sameDecision(snapshot))
          rememberBlock(result,snapshot,e.message==='INTEGRATION_CONFLICT'?'conflict':'resume');
        if (observer?.automatic) {
          const unchanged=snapshot.version===initial;
          const veto=unchanged ? treeVeto(e.message) : e.message==='WORKTREE_BASE_MISMATCH';
          const blocked=veto
            ?outcome(snapshot,result,'blocked',e.message,'coordinator','resume'):undefined;
          if (snapshot.version>initial || unchanged && blocked)
            await observer.publish(snapshot,result,{blocked});
        }
      }
    } catch {}
    return response(safe(e),result);
  }
}

const checkpointError='ROUTING_CHECKPOINT_INVALID';
const reservationConflict='ROUTING_RESERVATION_CONFLICT';
const diagnostics=new WeakMap();
export const collectDiagnostic=receipt=>diagnostics.get(receipt);

async function collectOperation(run,snapshot,args) {
  const prior=snapshot.value.jobs.find(j=>j.assignmentId===args[0]);
  ensure(args.length===1 && prior);
  context(snapshot.value);
  const receipt={version:1,operation:'collect',stage:prior.routingKey,status:'unconfirmed',error:null};
  let decided=snapshot.version;
  try {
    await exclusive(run,async ctx=>{
      try {
        const current=ctx.state.jobs.find(j=>j.assignmentId===prior.assignmentId);
        const job=await collect(ctx,await loadAdapter(ctx.state),current);
        if (job.refuted || job.stale || active(job) && job.state!=='active')
          receipt.error='ROUTING_COLLECTION_INCONCLUSIVE';
      } finally { decided=ctx.version; }
    },false,snapshot);
  } catch (e) {
    const code=safe(e);
    if (code===checkpointError || code===reservationConflict || e.code==='CHECKPOINT_STALE_VERSION') {
      receipt.error=routingErrorCode(e)===checkpointError?checkpointError:reservationConflict;
      return receipt;
    }
    receipt.error=code;
  }
  // Project the published attempt, including when the operation failed
  // after admission or the in-memory candidate was never committed.
  try {
    const {value,version}=run.read();
    const job=value.jobs.find(j=>j.assignmentId===prior.assignmentId);
    ensure(version===decided && job && job.correlation===prior.correlation && job.routingKey===prior.routingKey);
    confirmRouting(run,version);
    receipt.status=job.refuted||job.stale?'invalid':active(job)&&job.state!=='active'?'uncertain':job.state;
    if (['invalid','uncertain'].includes(receipt.status)) receipt.error??='ROUTING_COLLECTION_INCONCLUSIVE';
  } catch (e) {
    const code=routingErrorCode(e)===checkpointError?checkpointError:reservationConflict;
    receipt.error??=code;
    if (code===checkpointError && receipt.error!==code) diagnostics.set(receipt,code);
  }
  return receipt;
}

const retroActions={
  AWAITING_APPROVAL:'Solicitar decisão individual ao operador no canal protegido.',
  PENDING:'Resolver a pendência e retomar retro-issues prepare.',
  SKIPPED:'Respeitar a recusa registrada.',
  UNKNOWN:'Reconciliar por leitura, sem repetir o envio.',
  PARTIAL:'Reparar a label e reconciliar a mesma issue.',
  CONFIRMED:'Registrar o link confirmado no relatório.'
};

// Keep the decision and private checkpoint separate from the CLI response.
export async function retroOperation(run,request) {
  const decision=triage(run,request);
  const proposals=request.analysis?.proposals;
  if (decision.decision_status!=='COMPLETE' || !decision.required || !proposals?.length) return {decision};

  let prepared;
  try {
    const {prepareRetroIssues}=await import('./retro-issues.mjs');
    prepared=await prepareRetroIssues({root:run.projectRoot,runId:run.runId});
  } catch {
    prepared={status:'blocked',error:'RETRO_ANALYSIS_UNAVAILABLE',items:[]};
  }
  const items=proposals.map(({id,priority})=>{
    const item=prepared.items.find(entry=>entry.proposal===id);
    const {state,code,preview,issue}=item ?? {state:'PENDING',code:prepared.error};
    const nextAction=code==='RETRO_REVIEW_REQUIRED' ? 'Revisar em privado.' : retroActions[state];
    return {proposal:id,priority,state,code,nextAction,
      ...(preview && {title:preview.title}),...(issue && {issue})};
  });
  return {decision,followUp:{status:prepared.status,error:prepared.error,items}};
}

const observedOperations=new Set(['collect','answer','accept','request','review','validate','retry-absent','promote']);

export async function factoryOperation(run,command,args,snapshot=run.read(),binding,operation) {
  if (snapshot.value?.coordination && observedOperations.has(command))
    throw routingError('ROUTING_RUN_INELIGIBLE');
  const routing=snapshot.value?.routing;
  const durable=routing?.kind==='real' && routing.rule===2;
  const observer=observedOperations.has(command) && progressObserver(run,binding,{routing});
  let failure;
  const [arg,second,third]=args;
  const result={version:1,operation:command,status:'ok'};
  try {
    if (command==='collect') return await collectOperation(run,snapshot,args);
    if (command==='summary'&&!args.length) return confirmedSummary(run,snapshot);
    if (command==='status'&&!args.length) {
      view(snapshot);
      confirmRouting(run,snapshot.version);
      return snapshot.value;
    }
    if (command==='retro'&&args.length===1) {
      const {decision,followUp}=await retroOperation(run,input(arg));
      ensure(decision.decision_status!=='INCOMPLETE');
      if (followUp) result.followUp=followUp;
      return result;
    }
    return await exclusive(run,async ctx=>{
      const {state}=ctx;
      ctx.onReservation=()=>publishRun(run,binding);
      // O observador só aceita o corte sob exclusão ou um checkpoint próprio.
      if (observer?.automatic && (durable || command==='promote')) {
        observer.track({version:ctx.version,value:state});
        if (durable) ctx.onCheckpoint=observer.track;
      }
      if (command==='answer'&&args.length===1) {
        ensure(!state.jobs.length);
        let answers;
        try {
          answers=input(arg);
          ensure(decisions(answers));
        } catch { throw Error('ROUTING_PLAN_INVALID'); }
        // Check the union before align can turn a conflicting answer into a generic error.
        const {plan}=state.routing;
        if (Object.hasOwn(plan,'impact'))
          verifyImpactDecisions(plan,{...state.alignment,decisions:[...state.alignment.decisions,...answers]});
        let merged;
        try { merged=align({...state.alignment,decisions:answers},state.alignment); }
        catch { throw Error('ROUTING_PLAN_INVALID'); }
        verifyImpactDecisions(plan,merged);
        state.alignment=merged;
        ctx.save();
      } else if (command==='accept'&&args.length===3&&arg==='RED') {
        const product=stable(state);
        const red=last(state,'RED',second);
        ensure(!state.finished && !state.refutation && red?.valid && !red.stale);
        const current=separate(state) ? verifyTree(state.trees.find(t=>t.id===second)) : product;
        ensure(Object.entries(red.proof.tests).every(([f,h])=>current.files[f]===h),'INTEGRATION_CONFLICT');
        verifyPrefix(state);
        acceptRed(state,second,input(third));
        ctx.save();
      } else {
        const adapter=await loadAdapter(state);
        let job;
        if (command==='promote'&&!args.length) {
          await promote(ctx,adapter);
        } else if (command==='request'&&args.length===3) job=await request(ctx,adapter,arg,second,third);
        else if (command==='review'&&args.length===3&&second==='--retry'&&['technical','requirements'].includes(arg))
          job=await retryGlobal(ctx,adapter,'review-'+arg,third);
        else if (command==='validate'&&args.length===1) job=await retryGlobal(ctx,adapter,'validate',arg);
        else if (args.length===1 && command==='retry-absent') {
          const prior=state.jobs.find(j=>j.assignmentId===arg);
          ensure(prior);
          job=await retryAbsent(ctx,adapter,prior);
        } else ensure(false);
        if (job) {
          result.stage=job.routingKey;
          result.status='submitted';
          result.error=null;
          if (job.refuted || job.stale && state.refutation) {
            result.status='invalid';
            result.error='ROUTING_COLLECTION_INCONCLUSIVE';
          }
          if (active(job)&&job.state!=='active') throw Error('ROUTING_COLLECTION_INCONCLUSIVE');
        }
      }
      return result;
    },false,snapshot);
  } catch (e) {
    failure=safe(e);
    throw routingError(failure);
  } finally {
    // A operação pode ter publicado parte do trabalho antes de falhar.
    // Uma nova leitura após a liberação nunca usa o candidato em memória.
    if (observer) {
      try {
        const saved=run.read();
        if (treeVeto(failure) && (durable || command==='promote' && saved.version===snapshot.version)) {
          const current=view(saved);
          const blocked=outcome(saved,current,'blocked',failure,'coordinator','resume');
          const tracking=await observer.publish(saved,current,{blocked});
          if (operation && tracking) operation.refusalTracking=tracking;
        } else if (!failure || saved.version>snapshot.version) await observer.publish(saved);
      } catch { /* Preservar o recibo ou erro da operação. */ }
    }
  }
}
