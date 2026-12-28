import {align} from './alignment.mjs';
import {initialize,dispatch,dispatchSuccessor,change,delta,validateInitialization} from './dispatch.mjs';
import {inventory,checkNewSliceBase,checkSlicePaths,isPortableRunId,preserveSliceBase} from './store.mjs';
import {prove} from './proof.mjs';
import {documentation,planningSteps,preparedRevision} from './planning.mjs';
import {adapterName} from '../adapters/registry.mjs';
import {isRouted,routingForBegin,verifyProjectInventory} from './routing-config.mjs';
import {rejectAssignmentPreferences,validatePlan as validateRoutingPlan} from './routing-schema.mjs';
import {correctionFields,routedReentry} from './routing-reentry.mjs';
import {liveStageRevision} from './routing-origin.mjs';
import {executionKey,hasExecutionProof,nativeId,routedJob} from './execution-identity.mjs';
import {routingError} from './routing-authority.mjs';
import {withOpeningLock} from './project-store.mjs';
import {checkLegacyProject} from './project-config.mjs';

const validRunId = value => typeof value === 'string' && /^[a-zA-Z0-9][\w.-]{0,100}$/.test(value);
const positiveInt = value => Number.isSafeInteger(value) && value > 0;

export function reviewRoundConfig(plan) {
  const { reviewRound, maxReviewRounds, parentRunId, roundOverrideReason } = plan;
  if (reviewRound === undefined && maxReviewRounds === undefined && parentRunId === undefined && roundOverrideReason === undefined) {
    return {};
  }
  const round = reviewRound === undefined ? 1 : reviewRound;
  const max = maxReviewRounds === undefined ? 2 : maxReviewRounds;
  if (!positiveInt(round) || !positiveInt(max)) throw Error('Invalid review round limit');
  if (parentRunId !== undefined && (!validRunId(parentRunId) || parentRunId === plan.runId)) {
    throw Error('Invalid parentRunId');
  }
  if (round > 1 && !validRunId(parentRunId)) throw Error('Follow-up review round requires a valid parentRunId');
  const override = typeof roundOverrideReason === 'string' ? roundOverrideReason.trim() : '';
  if (round > max && !override) throw Error('BLOCKED: review round limit reached');
  return {
    reviewRound: round,
    maxReviewRounds: max,
    ...(parentRunId ? { parentRunId } : {}),
    ...(override ? { roundOverrideReason: override } : {}),
  };
}

function slicePlan(root,plan) {
  const {runId,capacity,limit,tests,sources,demand}=plan;
  const roundConfig=reviewRoundConfig(plan);
  const alignment=align(demand);
  const documents=documentation(plan,alignment);
  const implementer=plan.implementer ?? 'backend-developer';
  if (!['backend-developer','frontend-developer'].includes(implementer)) throw Error('Invalid implementation role');
  const names=[...tests,...sources,...documents];
  if (!tests.length || !sources.length || !tests.every(f=>f.endsWith('.test.mjs')) ||
      sources.some(f=>/\.(test|spec)\./i.test(f)) || new Set(names.map(f=>f.toLowerCase())).size!==names.length ||
      names.some(f=>/(^|\/)(\.factory|\.omp|node_modules)(\/|$)/i.test(f))) throw Error('Invalid scope');
  const tasks=[{taskId:'slice',cwd:root,dependencies:[],resources:[],writes:names}];
  if (documents.length) for (const taskId of planningSteps)
    tasks.push({taskId,cwd:root,dependencies:[],resources:[],writes:taskId==='draft'?documents:[]});
  return {runId,capacity,limit,maxCost:plan.maxCost ?? null,
    tests,sources,alignment,tasks,root,documents,implementer,specialties:plan.specialties ?? [],...roundConfig,
    ...(Object.hasOwn(plan,'adapter') ? {adapter:plan.adapter} : {})};
}

export function begin(run,root,plan) {
  if (plan.routing?.version===2) return beginFactory(run,root,plan);
  adapterName(plan);
  const routed=isRouted(plan);
  let initial;
  try {
    if (routed) {
      validateRoutingPlan(plan,plan.runId);
      if (!isPortableRunId(plan.runId)) throw Error('ROUTING_PLAN_INVALID');
    } else rejectAssignmentPreferences(plan);
    initial=slicePlan(root,plan);
    if (routed) {
      validateInitialization(initial);
      checkSlicePaths(root,initial.tasks[0].writes);
    }
  } catch (error) {
    if (routed) throw Error('ROUTING_PLAN_INVALID');
    throw error;
  }
  const routing=routed ? routingForBegin(root,plan) : null;
  if (run.read().version) throw Error('Slice already initialized');
  checkNewSliceBase(root,initial.runId,initial.tasks[0].writes);
  const baseline=inventory(root);
  if (routed) {
    try { verifyProjectInventory(routing,baseline); }
    catch { throw Error('ROUTING_PROJECT_INVALID'); }
    const {capacity,limit,allowedProviders,maxCost}=routing.policy.effective;
    Object.assign(initial,{capacity,limit,allowedProviders,maxCost:maxCost ?? null,routing});
  } else Object.assign(initial,{options:plan.options,allowedProviders:plan.allowedProviders});
  const {ignored,checkpoint}=withOpeningLock(root,()=>{
    const ignored=checkLegacyProject(root,routed?'v1/v2':'options');
    return {ignored,checkpoint:initialize(run,{...initial,baseline})};
  });
  preserveSliceBase(checkpoint.value);
  return ignored.length ? {...checkpoint,ignored} : checkpoint;
}
import {beginFactory} from './factory-plan.mjs';

export function answer(run,decisions) {
  return change(run,state=>{
    if (state.jobs.length) throw Error('Scope already in execution');
    state.alignment=align({...state.alignment,decisions},state.alignment);
    return state.alignment;
  });
}

export function context(state) {
  const blocked=state.progress.find(entry=>entry.taskId==='slice' && entry.blocked);
  if (blocked) throw Error('BLOCKED: '+(blocked.reason || 'task retry limit'));
  const {goal,criteria,delivery,route,status,decisions}=state.alignment;
  if (status!=='READY') throw Error('Requires an aligned demand');
  preparedRevision(state);
  return [route==='short'?'Contrato local v1. '+goal:goal+' Leia os documentos aprovados: '+state.documents.join(', '),
    'Aceite: '+criteria.join(' / '),
    delivery==='git'?'O responsável pela entrega Git receberá o resultado local.':'Entrega local.',
    ...decisions.map(({question,answer})=>`Decisão registrada para “${question}”\n${answer}`),
    'Plano: RED, revisão do teste, GREEN, revisão por eixos e validação. Código: '+state.sources.join(', '),
    'Execute node --test '+state.tests.join(' ')+' no diretório atual.'].join('\n');
}

export function verifyProof(state,phase,identityJobs) {
  const proof=state[phase.toLowerCase()];
  const job=state.jobs.findLast(j=>j.phase===phase);
  if (!proof || !job?.valid || !hasExecutionProof(state,job,identityJobs) || job.state!=='completed' || job.result?.status!==phase ||
      job.output!==proof.revision || job.executionId!==proof.author || job.assignmentId!==proof.assignmentId)
    throw Error('Invalidated '+phase+' proof');
}

export async function requestChange(run,adapter,phase,retryReason) {
  return changeStage(run,adapter,phase,retryReason,run.read());
}

export function changeStage(run,adapter,phase,retryReason,snapshot,resume) {
  const state=snapshot.value;
  const routed=isRouted(state);
  let predecessor;
  if (routed) {
    predecessor=routedReentry(state,'slice',phase,retryReason,resume);
    if (state.progress.some(entry=>entry.taskId==='slice' && entry.blocked))
      throw routingError('ROUTING_DISPATCH_LIMIT');
  }
  const red=phase==='RED';
  if ((!red && phase!=='GREEN') || state.green || Boolean(state.red)===red) throw Error('Invalid phase');
  const history=state.jobs.filter(j=>j.phase===phase);
  const last=history.at(-1);
  if (!routed && last && last.state!=='absent' && (!retryReason?.trim() || !['completed','failed'].includes(last.state)))
    throw Error('Reconcile or give a reason for correction');
  if (last?.error==='Unexpected change') throw Error('Resolve unexpected changes first');
  const retry=routed ? correctionFields(predecessor,retryReason) : last?.state==='absent' && last.reentryId ?
    {retryReason:last.retryReason,reentryId:last.reentryId} :
    last && last.state!=='absent' ? {retryReason,reentryId:last.assignmentId} : {};
  const revision=routed ? liveStageRevision(state,phase,predecessor) :
    last?.output ?? last?.revision ?? (red ? preparedRevision(state) : state.red.revision);
  const assignmentId='Slice'+phase+(predecessor ? predecessor.executionAttempt+1 : last ? history.length+1 : '');
  const instruction=context(state)+'\n'+(red ?
    'Crie um teste de aceitação funcional mínimo com node:test e asserções de node:assert/strict dentro de test(). Use status RED apenas se falhar pela asserção prevista.' :
    'Teste aprovado. Falha observada: '+state.red.evidence+'. Implemente o mínimo e use status GREEN se passar.')+
    ' Caso contrário use BLOCKED. Inclua o resultado real no campo evidence.'+
    (retry.retryReason ? '\nCorrija a tentativa anterior. '+retry.retryReason : '');
  const request={taskId:'slice',assignmentId,phase,revision,instruction,...retry,
    role:red?'test-author':(state.implementer ?? 'backend-developer'),profile:'development',required:['test'],writes:red?state.tests:state.sources};
  const guard=current=>{
    if (!red) verifyProof(current,'RED');
    if (current.green || (red && current.red)) throw Error('Already accepted');
  };
  return predecessor ? dispatchSuccessor(run,adapter,request,guard,snapshot,predecessor) :
    dispatch(run,adapter,request,guard);
}

export function acceptChange(run,phase,decision={}) {
  const {version,value:state}=run.read();
  context(state);
  const red=phase==='RED';
  if ((!red && phase!=='GREEN') || state.green || Boolean(state.red)===red) throw Error('Invalid phase');
  const job=state.jobs.findLast(j=>j.phase===phase);
  if (!red) verifyProof(state,'RED');
  if (!job?.valid || !hasExecutionProof(state,job) || job.result.status!==phase ||
      !decision.reason?.trim() || !job.delta.length)
    throw Error('Missing result, review or decision');
  const routed=routedJob(job);
  const ownExecution=routed ? executionKey(job) : job.executionId;
  const reviewer=routed ? executionKey({...job,executionId:decision.reviewer}) : decision.reviewer;
  const redJob=state.jobs.findLast(j=>j.phase==='RED');
  const redExecution=routed && redJob ? executionKey(redJob) : state.red?.author;
  if ((red && (!(routed ? nativeId(decision.reviewer) : reviewer?.trim()) || reviewer===ownExecution)) ||
      (!red && (ownExecution===redExecution || state.jobs.find(j=>j.phase==='GREEN').revision!==state.red.revision)))
    throw Error('Missing result, review or decision');
  const current=inventory(state.root);
  if (job.output!==current.digest || (!red && Object.entries(state.red.tests).some(([f,h])=>current.files[f]!==h)))
    throw Error('Product or approved test changed');
  const proof=prove(state.root,state.tests,phase);
  if (proof.revision!==current.digest) throw Error('Stale test evidence');
  const record={...proof,author:job.executionId,assignmentId:job.assignmentId,decision,delta:job.delta};
  if (red) state.red=record;
  else {
    state.green=record;
    state.files=delta(state.baseline,current);
  }
  return run.save(state,version).value[red?'red':'green'];
}
