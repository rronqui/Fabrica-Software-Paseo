import fs from 'node:fs';
import { loadAdapter } from '../adapters/registry.mjs';
import { openRun } from './store.mjs';
import { separate, verifyTree } from './factory-worktree.mjs';
import { align } from './alignment.mjs';
import { triage } from './retro.mjs';
import { routingError, routingErrorCode } from './routing-authority.mjs';
import { confirmedSummary } from './progress-projection.mjs';
import { confirmRouting } from './routing-absence.mjs';
import { decisions, ensure, input, validate } from './factory-config.mjs';
import { preview } from './factory-plan.mjs';
import { exclusive, verifyPrefix } from './factory-journal.mjs';
import { acceptRed } from './factory-proof.mjs';
import { collect, context, stable } from './factory-dispatch.mjs';
import { last, active } from './factory-scheduler.mjs';
import { next, resume, request, retryGlobal, retryAbsent, view, promote } from './factory-wave.mjs';

const safe=e=>/^(?:CONFIG|ROUTING|WORKTREE|SLICE|PROPOSAL|INTEGRATION|RECOVERY)_[A-Z_]+$/.test(e?.message)
  ?e.message:'ROUTING_REQUEST_INVALID';

export async function factoryCommand(args) {
  const [command,verb,dir,arg]=args;
  const action=command+' '+verb;
  let run;
  const response=(error,result=null)=>({version:1,action,status:error?'blocked':'ok',
    warnings:result?.optimization?.reason==='OPTIMIZATION_BASELINE'?['OPTIMIZATION_BASELINE']:[],error,result});
  try {
    if (command==='config' && verb==='validate' && args.length===2) return response(null,validate());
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
      ensure(snapshot.value?.routing?.version===3,'ROUTING_RUN_INELIGIBLE');
      return response(null,view(snapshot));
    }
    const decided=await exclusive(run,async ctx=>{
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
    return response(null,result);
  } catch (e) {
    let result=e.budget??null;
    try {
      const snapshot=run?.read();
      if (snapshot?.value?.routing?.version===3) result=view(snapshot);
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

export async function factoryOperation(run,command,args,snapshot=run.read()) {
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
      if (command==='answer'&&args.length===1) {
        ensure(!state.jobs.length);
        try {
          const answers=input(arg);
          ensure(decisions(answers));
          state.alignment=align({...state.alignment,decisions:answers},state.alignment);
        } catch { throw Error('ROUTING_PLAN_INVALID'); }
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
        if (command==='promote'&&!args.length) await promote(ctx,adapter);
        else if (command==='request'&&args.length===3) job=await request(ctx,adapter,arg,second,third);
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
  } catch (e) { throw routingError(safe(e)); }
}
