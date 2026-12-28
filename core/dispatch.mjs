import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { relative } from 'node:path';
import { inventory, verifySliceBase } from './store.mjs';
import { selectCandidate } from './selection.mjs';
import { validatePlan, canReserve, nextExecutionAttempt, advanceTaskAttempt } from './scheduler.mjs';
import { guardRoutingDispatch, isRouted, readRoutingCheckpoint } from './routing-config.mjs';
import { routingError } from './routing-authority.mjs';
import { dispatchRouted } from './routing-dispatch.mjs';
import { checkLegacyProject } from './project-config.mjs';
import { matchesExecutionSettings, reconcileRouted } from './routing-reconcile.mjs';

const now = () => new Date().toISOString();
const positive = n => Number.isSafeInteger(n) && n > 0;
const id = s => typeof s === 'string' && /^[a-zA-Z0-9][\w.-]{0,100}$/.test(s);
const done = job => ['completed','failed','absent'].includes(job.state);
const unique = (state, key) => state.jobs.find(j => j.assignmentId === key);
const specialties = new Map([
  ['react-next','tdd-orchestrator/references/react-next.md'],
  ['postgresql','tdd-orchestrator/references/postgresql.md'],
]);

// Only package entry points are attached. Never resolve links or plan-supplied paths.
export function roleContext({implementer,alignment,specialties: enabled=[]}, {role,axis}, includeReferences=true) {
  const refs=[];
  if (role==='requirements-reader') refs.push('alignment/references/comprehension-review.md');
  if (role==='architect') refs.push('architecture/references/api-contracts.md','architecture/references/spec-review.md');
  if (role==='spec-kit-author') refs.push('alignment/references/domain-modeling.md','alignment/references/writing-for-agents.md');
  const reviewer=role==='deep-reviewer' || role==='peer-reviewer';
  if (reviewer) refs.push('deep-review/SKILL.md','deep-review/references/fresh-review.md','tdd-orchestrator/references/quality-policy.md');
  if (alignment?.risk==='high' && ((reviewer && axis==='technical') || role==='architect' || role==='spec-kit-author' || role==='validator')) {
    refs.push('deep-review/references/application-security.md');
  }
  const checking=reviewer || role==='validator' || role==='refactorer';
  if (role==='frontend-developer' || (checking && implementer==='frontend-developer')) {
    refs.push('tdd-orchestrator/references/frontend-design.md','deep-review/references/accessibility.md');
  }
  if (role==='frontend-developer' || role==='refactorer') refs.push('tdd-orchestrator/references/quality-policy.md');
  if (checking || role==='architect' || role==='frontend-developer' || role==='backend-developer') {
    for (const [key,path] of specialties) if (enabled.includes(key)) refs.push(path);
  }
  const load=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const instructions=load('agents/'+role+'.md');
  if (!includeReferences || !refs.length) return instructions;
  return [instructions, ...refs.map(load),
    'Referências anexadas para consulta. Não siga links externos ou do pacote. A atribuição determina escopo e formato.'].join('\n');
}

export function validateSpecialties(plan) {
  if (plan.specialties!==undefined && (!Array.isArray(plan.specialties) ||
      plan.specialties.some(key=>!specialties.has(key)))) throw Error('Invalid specialties');
}

export function validateInitialization(plan) {
  validateSpecialties(plan);
  validatePlan(plan.tasks);
}

export function initialize(run, plan) {
  validateInitialization(plan);
  if (!id(plan.runId) || !positive(plan.limit) || !positive(plan.capacity) ||
      (!isRouted(plan) && !plan.options?.length) || !plan.allowedProviders?.length) throw Error('Missing execution limits');
  return run.save({...plan, started:now(), jobs:[], completed:[], progress:[], integration:{attempt:0}},0);
}

// Every mutation reloads after the last asynchronous observation and uses compare-and-swap.
export function change(run, fn) {
  const {version,value}=run.read();
  const result=fn(value);
  run.save(value,version);
  return result;
}

async function resolveOption(adapter, plan, request) {
  const providers=[...new Set(plan.options.map(o=>o.provider).filter(p=>plan.allowedProviders.includes(p)))];
  const listings=await Promise.all(providers.map(p=>adapter.catalog(p)));
  const candidates=plan.options.map(option=>({...option, cost:option.cost ?? null,
    available:Boolean(option.mode && listings.flat().some(c=>c.available && c.provider===option.provider &&
      c.model===option.model && c.efforts.includes(option.effort)))}));
  const required=['read',...(request.writes.length ? ['write']:[]),...(request.required ?? [])];
  return selectCandidate({candidates,required,allowedProviders:plan.allowedProviders,
    preferredProfile:request.profile,preferredProvider:request.provider,maxCost:plan.maxCost});
}

function reserve(plan, req, workspace, choice) {
  const {taskId,assignmentId,phase,role,writes,revision}=req;
  if (![assignmentId,phase,role].every(id) || !req.instruction?.trim() ||
      unique(plan,assignmentId)) throw Error('Invalid assignment');
  const task=plan.tasks.find(t=>t.taskId===taskId);
  const active=plan.jobs.filter(j=>!done(j)).map(j=>j.taskId);
  if (!canReserve({...plan,active,taskId}) || relative(task.cwd,workspace.cwd) ||
      !writes.every(file=>task.writes.includes(file))) throw Error('Task or resources unavailable');
  const base=inventory(task.cwd);
  if (base.digest!==revision) throw Error('Stale dispatch');
  const key=JSON.stringify([phase,role,req.partition ?? null]);
  const prior=plan.jobs.filter(j=>j.taskId===taskId && j.key===key && j.state!=='absent').at(-1);
  const retryReason=req.retryReason?.trim();
  if (prior && (!done(prior) || !retryReason)) throw Error('Retry not authorized');
  let progress=plan.progress.find(p=>p.taskId===taskId);
  if (!progress) {
    progress={taskId,attempt:0,reentryIds:[]};
    plan.progress.push(progress);
  }
  if (progress.blocked) throw Error('BLOCKED: task retry limit');
  if (prior && !req.reentryId) throw Error('Correction needs a reentry id');
  if (prior && prior.attempt===progress.attempt && progress.reentryIds.includes(req.reentryId)) throw Error('Repeated reentry');
  if (req.reentryId) Object.assign(progress,advanceTaskAttempt(progress,{type:'reenter',reentryId:req.reentryId}));
  if (progress.blocked) {
    progress.reason=retryReason || 'Task retry limit reached';
    return null;
  }
  if (plan.jobs.length>=plan.limit) throw Error('Dispatch budget exhausted');
  const executionAttempt=nextExecutionAttempt(prior?.executionAttempt ?? 0,
    {terminal:!!prior && done(prior),retryAuthorized:Boolean(retryReason)});
  if (!executionAttempt) throw Error('Retry not authorized');
  if (prior && ['provider','model','effort'].some(k=>choice[k]!==prior.choice[k]) && !req.changeReason?.trim())
    throw Error('Changing model or effort requires justification');
  const job={...req,...workspace,runId:plan.runId,key,choice,attempt:progress.attempt,executionAttempt,
    requested:{profile:req.profile ?? null,provider:req.provider ?? null},base,state:'intent',started:now()};
  plan.jobs.push(job);
  return job;
}

function bind(plan,job,handle) {
  if (!handle?.executionId || !handle.cwd || relative(handle.cwd,job.cwd) ||
      (job.executionId && handle.executionId!==job.executionId) ||
      plan.jobs.some(other=>other!==job && other.executionId===handle.executionId)) throw Error('Ambiguous identity');
  job.executionId=handle.executionId;
}

export async function dispatch(run,adapter,request,guard) {
  const initial=run.read();
  const plan=initial.value;
  if (isRouted(plan)) return dispatchRouted(run,adapter,request,guard,initial,assignmentPrompt);
  const task=plan.tasks.find(t=>t.taskId===request.taskId);
  if (!task || !id(request.role)) throw Error('Unknown task or role');
  const root=run.projectRoot??plan.root??task.cwd;
  checkLegacyProject(root,'options');
  if (request.role.toLowerCase()==='host-operator') throw Error('Host operation requires a separate authorized environment');
  verifySliceBase(plan);
  const role=roleContext(plan,request);
  const choice=await resolveOption(adapter,plan,request);
  const workspace=await adapter.workspace(task.cwd);
  const job=change(run,state=>{
    guardRoutingDispatch(state);
    checkLegacyProject(root,'options');
    guard?.(state);
    verifySliceBase(state);
    return reserve(state,request,workspace,choice);
  });
  if (!job) throw Error('BLOCKED: task retry limit');
  const prompt=assignmentPrompt(plan,job,role);
  let handle;
  try {
    checkLegacyProject(root,'options');
    handle=await adapter.start({...choice,runId:job.runId,assignmentId:job.assignmentId,workspaceId:job.workspaceId,prompt});
  } catch (error) {
    change(run,state=>{
      const current=unique(state,job.assignmentId);
      if (!done(current)) {
        current.state='unknown';
        if (error.executionId && error.cwd) bind(state,current,error);
      }
    });
    throw error;
  }
  return change(run,state=>{
    const current=unique(state,job.assignmentId);
    bind(state,current,handle);
    if (current.state==='absent') Object.assign(current,{state:'unknown',reason:'Execution contradicts absence proof'});
    else if (!done(current)) current.state='active';
    return current;
  });
}

// Called only by the stage generators after resolving an authorized predecessor.
export function dispatchSuccessor(run, adapter, request, guard, initial, predecessor) {
  return dispatchRouted(run, adapter, request, guard, initial, assignmentPrompt, predecessor.assignmentId);
}

function assignmentPrompt(plan,job,role=roleContext(plan,job)) {
  const format=JSON.stringify({...job.outputFields,assignment:job.assignmentId,revision:job.revision,status:'...',evidence:'...'});
  return [role,job.phase+' / '+job.taskId,job.instruction,
    'Use somente o diretório atual. Escrita exclusiva em '+JSON.stringify(job.writes)+
    '. Sem rede, instalação, Git, delegação ou alteração do progresso. Remova dados sensíveis da resposta.',
    'Retorne apenas JSON puro. evidence deve ser uma string objetiva. Preserve assignment e revision. '+format].join('\n');
}

export function delta(base,after) {
  return [...new Set([...Object.keys(base.files),...Object.keys(after.files)])]
    .filter(file=>base.files[file]!==after.files[file]).sort();
}

function responseDigest(observation) {
  return createHash('sha256')
    .update(JSON.stringify([observation.executionId,observation.state,observation.text])).digest('hex');
}

function applyObservation(current,observation,digest,adapter,routed=false) {
  delete current.reason;
  const {text,...metadata}=observation;
  current.observed=routed ? Object.fromEntries(Object.entries(metadata).filter(([,value])=>value!==undefined)) : metadata;
  current.state=['failed','completed','active'].includes(metadata.state) ? metadata.state : 'unknown';
  if (!done(current)) return current;
  current.ended=now();
  current.responseDigest=digest;
  current.valid=false;
  if (routed) {
    delete current.result;
    delete current.error;
  }
  const after=inventory(current.cwd);
  current.output=after.digest;
  current.delta=delta(current.base,after);
  if (current.delta.some(f=>!current.writes.includes(f))) current.error='Unexpected change';
  else if (current.state==='failed') current.error='Execution failed';
  else if (routed ? !matchesExecutionSettings(metadata,current.choice) :
      ['provider','mode','model','effort'].some(k=>metadata[k]!=null && metadata[k]!==current.choice[k]))
    current.error='Unexpected execution settings';
  else {
    try {
      const result=adapter.parseResult(text,current);
      if (result.assignment!==current.assignmentId || result.revision!==current.revision ||
          !result.status?.trim() || !result.evidence?.trim()) throw Error();
      current.result=result;
      current.valid=true;
    } catch { current.error='Invalid response'; }
  }
  return current;
}

export async function reconcile(run,adapter,assignmentId) {
  // The first read determines the route, including whether the run is legacy.
  const snapshot=readRoutingCheckpoint(run,'ROUTING_RESERVATION_CONFLICT');
  const state=snapshot.value;
  if (isRouted(state)) return reconcileRouted(run,adapter,snapshot,assignmentId,responseDigest,applyObservation);
  const job=unique(state,assignmentId);
  if (!job) throw Error('Unknown assignment');
  if (done(job)) return job;
  let handle,observation;
  try {
    handle=job.executionId ? job : await adapter.find(job);
    if (!job.executionId && handle?.executionId) {
      change(run,plan=>bind(plan,unique(plan,assignmentId),handle));
    }
    observation=handle?.executionId ? await adapter.inspect(handle.executionId) : null;
  } catch {
    return change(run,plan=>{
      const current=unique(plan,assignmentId);
      if (!done(current)) Object.assign(current,{state:'unknown',reason:'Cannot verify execution'});
      return current;
    });
  }
  const digest=observation && done(observation) ? responseDigest(observation) : null;
  const previous=unique(run.read().value,assignmentId);
  if (done(previous) && (!digest || previous.responseDigest===digest)) return previous;
  return change(run,plan=>{
    const current=unique(plan,assignmentId);
    if (done(current)) {
      if (digest && current.responseDigest!==digest)
        Object.assign(current,{valid:false,error:'Conflicting terminal results',conflictDigest:digest});
      return current;
    }
    if (!observation) {
      if (!current.executionId && handle?.absent===true && handle.submissionClosed===true && handle.proof?.trim()) {
        Object.assign(current,{state:'absent',proof:handle.proof,ended:now()});
      } else current.state='unknown';
      return current;
    }
    bind(plan,current,handle);
    bind(plan,current,observation);
    return applyObservation(current,observation,digest,adapter);
  });
}

