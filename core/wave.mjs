import {inventory,sliceBase} from './store.mjs';
import {change,dispatch,dispatchSuccessor,delta} from './dispatch.mjs';
import {context,verifyProof} from './slice.mjs';
import {checkReview} from './review.mjs';
import {checkGates,gateNames,readGates} from './validation.mjs';
import {nextIntegrationAttempt} from './scheduler.mjs';
import {executionKey,hasExecutionProof,routedJob} from './execution-identity.mjs';
import {isRouted,validateRoutingHistory} from './routing-config.mjs';
import {routingError} from './routing-authority.mjs';
import {correctionFields,routedReentry} from './routing-reentry.mjs';
import {liveStageRevision} from './routing-origin.mjs';
import {hash} from './routing-schema.mjs';
import {approval} from './factory-wave.mjs';
import {checkLegacyProject} from './project-config.mjs';

const axes=['technical','requirements'];
const reviewId=axis=>'Review-'+axis;
const validatorId='Validate';
const expected=[...axes.map(reviewId),validatorId];

function checkSlice(state) {
  if (state.progress.some(p=>p.blocked)) throw Error('Blocked task');
  context(state);
  verifyProof(state,'RED');
  verifyProof(state,'GREEN');
  const current=inventory(state.root);
  if (state.green.revision!==current.digest ||
      JSON.stringify(delta(state.baseline,current))!==JSON.stringify(state.files) ||
      state.files.some(file=>![...state.sources,...state.tests,...(state.documents ?? [])].includes(file)))
    throw Error('Stale revision or unexpected delta');
  return current.digest;
}

// One local slice is already in the target tree. Freeze that exact inventory for both axes.
export function integrate(run) {
  return change(run,state=>{
    const revision=checkSlice(state);
    if (state.integration.revision) throw Error('Wave already integrated');
    const attempt=nextIntegrationAttempt(state.integration.attempt);
    if (!attempt || state.jobs.some(job=>!['completed','absent','failed'].includes(job.state)))
      throw Error('Cannot integrate pending work');
    state.integration={attempt,revision,status:'PENDING',expected};
    for (const taskId of expected) state.tasks.push({taskId,cwd:state.root,writes:[],dependencies:[],resources:[]});
    return state.integration;
  });
}

export function integratedRevision(state) {
  const revision=checkSlice(state);
  if (state.integration.revision!==revision) throw Error('Integration required');
  return revision;
}

function describe(state) {
  return context(state)+'\nRevisão local integrada '+state.green.revision+
    ', base '+state.baseline.digest+'. Arquivos alterados: '+state.files.join(', ')+
    '. Teste na base com o novo caso: '+state.red.evidence+' No conjunto integrado: '+state.green.evidence+
    ' Leia pessoalmente os arquivos de código e teste do alvo. As ferramentas de leitura local estão autorizadas.'+
    ' Confira o escopo e os recursos locais. Nenhuma publicação está autorizada.';
}

function blockedReaderResult(job,revision) {
  return job?.state==='completed' && job.executionId && job.revision===revision &&
    job.output===revision && job.delta.length===0 && job.result?.assignment===job.assignmentId &&
    job.result?.revision===revision && job.result.status==='BLOCKED' &&
    Array.isArray(job.result.findings) && job.result.findings.length===0;
}

function accessUnavailableResult(job,revision) {
  const prefix='ACCESS_UNAVAILABLE:';
  const evidence=job?.result?.evidence;
  return blockedReaderResult(job,revision) && typeof evidence==='string' &&
    evidence.startsWith(prefix) && Boolean(evidence.slice(prefix.length).trim());
}

function blockedReader(job,revision) {
  return job?.valid && blockedReaderResult(job,revision);
}

export function accessUnavailable(job,revision) {
  return job?.valid && accessUnavailableResult(job,revision);
}

function terminalReviewConflict(job) {
  // AC13 retains the first result and records the competing terminal digest.
  return routedJob(job) && job.valid===false && hash(job.responseDigest) &&
    hash(job.conflictDigest) && job.responseDigest!==job.conflictDigest;
}

export async function requestReview(run,adapter,axis,fallbackReason,retryReason,expectedRevision=undefined) {
  return reviewStage(run,adapter,axis,fallbackReason,retryReason,run.read(),undefined,expectedRevision);
}

export function reviewStage(run,adapter,axis,fallbackReason,retryReason,snapshot,resume,expectedRevision=undefined) {
  if (!axes.includes(axis)) throw Error('Unknown review axis');
  const state=snapshot.value;
  const taskId=reviewId(axis);
  const routed=isRouted(state);
  const predecessor=routed ? routedReentry(state,taskId,'review-'+axis,retryReason,resume) : undefined;
  const revision=routed ? liveStageRevision(state,'review-'+axis,predecessor) : integratedRevision(state);
  if (expectedRevision!==undefined && revision!==expectedRevision) throw routingError('ROUTING_STALE');
  const history=state.jobs.filter(j=>j.taskId===taskId);
  const last=history.findLast(j=>j.state!=='absent');
  const retry=routed ? correctionFields(predecessor,retryReason) :
    last ? {retryReason,reentryId:last.assignmentId} : {};
  function checkRequest(current) {
    const jobs=current.jobs.filter(j=>j.taskId===taskId && j.state!=='absent');
    if (routed) {
      if (current.jobs.some(j=>j.phase==='VALIDATE') || (retry.reentryId ?
          jobs.length!==1 || jobs[0].assignmentId!==retry.reentryId || !accessUnavailable(jobs[0],revision) ||
          !hasExecutionProof(current,jobs[0]) : jobs.length))
        throw routingError('ROUTING_REQUEST_INVALID');
    } else if (current.jobs.some(j=>j.phase==='VALIDATE') || (retryReason===undefined ? jobs.length :
        !retryReason.trim() || jobs.length!==1 || jobs[0].assignmentId!==last?.assignmentId ||
        !blockedReader(jobs[0],revision))) throw Error('Review retry requires a blocked reader without findings');
  }
  checkRequest(state);
  const prior=state.jobs.find(j=>j.phase==='REVIEW');
  const reason=prior?.fallbackReason ?? fallbackReason?.trim() ?? null;
  const role=prior?.role ?? (reason?'peer-reviewer':'deep-reviewer');
  if (fallbackReason && role!=='peer-reviewer') throw Error('Cannot switch reviewer mid-round');
  if (routed && prior && fallbackReason != null && fallbackReason.trim()!==reason)
    throw routingError('ROUTING_REQUEST_INVALID');
  const base=sliceBase(state);
  const copies=base.filter(({hash})=>hash!==undefined).map(({copy})=>copy);
  const absent=base.filter(({hash})=>hash===undefined).map(({file})=>file);
  const instruction=describe(state)+'\nAtue exclusivamente no eixo '+axis+
    '. A execução do teste já está comprovada acima pelo coordenador. Faça a revisão em leitura, sem executar comandos de teste.'+
    '\nBase preservada para leitura: '+JSON.stringify(copies)+'. Ausências iniciais: '+JSON.stringify(absent)+'.'+
    ' Leia pessoalmente a base e a candidata. Registre em evidence o arquivo, um detalhe verificável exclusivo da base e a diferença observada na candidata.'+
    ' Para arquivo novo, registre a ausência inicial e o que foi acrescentado. Se faltar acesso à base, informe BLOCKED com findings vazio.'+
    (routed ? ' Somente nesse caso, inicie evidence com ACCESS_UNAVAILABLE: e descreva o impedimento.' : '')+
    ' Retorne status PASS quando não houver achados ou quando restarem apenas P2/P3 (preservando P2/P3 em findings para acompanhamento).'+
    ' Reserve status BLOCKED estritamente para defeitos P0/P1 demonstráveis ou falta de acesso à base.'+
    ' Inclua no JSON findings como lista, vazia quando não houver achados.'+
    ' Cada achado deve ter title,body,priority (0-3),confidence (0-1),file_path,line_start,line_end.'+
    (last ? '\nEvidência adicional para a nova leitura: '+retry.retryReason : '');
  const assignmentId=history.length ? taskId+(predecessor ? predecessor.executionAttempt+1 : history.length+1) : taskId;
  const request={assignmentId,taskId,axis,phase:'REVIEW',...retry,
    role,fallbackReason:reason,profile:'review',files:state.files,revision,writes:[],instruction,outputFields:{findings:[]}};
  const guard=current=>{
    const currentRevision=integratedRevision(current);
    if (expectedRevision!==undefined && currentRevision!==expectedRevision) throw routingError('ROUTING_STALE');
    checkRequest(current);
    if (current.jobs.some(job=>job.phase==='REVIEW' && job.role!==role)) throw Error('Inconsistent reviewer round');
  };
  return predecessor ? dispatchSuccessor(run,adapter,request,guard,snapshot,predecessor) :
    dispatch(run,adapter,request,guard);
}

function observed(state,id,routedValidation=false) {
  const jobs=state.jobs.filter(job=>job.taskId===id && job.state!=='absent');
  const job=jobs.at(-1);
  const progress=state.progress.filter(entry=>entry.taskId===id);
  const reader=jobs[0];
  if (job?.phase==='REVIEW' && (jobs.length>2 || (jobs.length===2 &&
      (!(routedValidation ? accessUnavailableResult(reader,state.integration.revision) &&
        (terminalReviewConflict(reader) || reader.valid) :
        routedJob(job) ? accessUnavailable(reader,state.integration.revision) && hasExecutionProof(state,reader) :
        blockedReader(reader,state.integration.revision)) || reader.role!==job.role || reader.axis!==job.axis))))
    throw Error('Invalid review history: '+id);
  if ((!routedValidation && !job?.valid) || job?.state!=='completed' || !job.executionId ||
      (!routedValidation && !hasExecutionProof(state,job)) ||
      job.revision!==state.integration.revision || job.output!==job.revision || job.delta.length ||
      job.result?.assignment!==job.assignmentId || job.result?.revision!==job.revision ||
      jobs.some((entry,index)=>index>0 && (entry.reentryId!==jobs[index-1].assignmentId || !entry.retryReason)) ||
      (routedJob(job) && (progress.length!==1 || !Number.isSafeInteger(job.attempt) || job.attempt<0)) ||
      job.attempt!==progress[0]?.attempt) throw Error('Missing or stale result: '+id);
  if (routedValidation) {
    if (terminalReviewConflict(job)) throw routingError('ROUTING_STALE');
    if (!job.valid) throw Error('Missing or stale result: '+id);
    if (!hasExecutionProof(state,job) ||
        (job.phase==='REVIEW' && jobs.length===2 &&
          (terminalReviewConflict(reader) || !hasExecutionProof(state,reader)))) throw routingError('ROUTING_STALE');
  }
  return job;
}

function blockedOnlyMinor(reports) {
  return reports.some(({ result }) => result.status === 'BLOCKED' &&
    Array.isArray(result.findings) && result.findings.length > 0 &&
    result.findings.every(finding => finding.priority > 1));
}

export function reviewed(state) {
  return reviewDecision(state,integratedRevision(state),false);
}

export function reviewedForValidation(state,revision) {
  return reviewDecision(state,revision,true);
}

function reviewDecision(state,revision,routedValidation) {
  const reports=axes.map(axis=>observed(state,reviewId(axis),routedValidation));
  const identity=job=>routedJob(job) ? executionKey(job) : job.executionId;
  const review=checkReview({revision,files:state.files,
    authors:state.jobs.filter(job=>job.writes.length && job.executionId).map(identity),
    assignments:reports.map(({assignmentId,axis,role,files})=>({assignmentId,axis,role,files})),
    returns:reports.map(job=>({...job.result,assignmentId:job.assignmentId,executionId:identity(job)}))});
  if (!review.ok) {
    const round=state.reviewRound ?? 1;
    const max=state.maxReviewRounds ?? 2;
    if (review.findings.some(finding=>finding.priority<=1) && round>=max && !state.roundOverrideReason) {
      throw Error('BLOCKED: review round limit reached');
    }
    if (blockedOnlyMinor(reports)) throw Error('Review protocol violation: BLOCKED with only P2/P3 findings');
    throw Error('Review blocked');
  }
  return review;
}

export async function requestValidation(run,adapter,retryReason) {
  return validationStage(run,adapter,retryReason,run.read());
}

export function validationPassed(job) {
  if (job?.valid && job.result?.status==='PASS') {
    try { return checkGates(readGates(job.result)); }
    catch { /* Malformed responses require a separate, justified validation. */ }
  }
  return false;
}

export function validationStage(run,adapter,retryReason,snapshot,resume) {
  const state=snapshot.value;
  const routed=isRouted(state);
  const predecessor=routed ? routedReentry(state,validatorId,'validate',retryReason,resume) : undefined;
  if (routed) {
    liveStageRevision(state,'validate',predecessor);
    reviewedForValidation(state,state.integration.revision);
  } else {
    reviewed(state);
  }
  const history=state.jobs.filter(job=>job.taskId===validatorId);
  const last=routed ? history.findLast(job=>job.state!=='absent') : history.at(-1);
  const passed=validationPassed(last);
  if (routed && passed) throw routingError('ROUTING_REQUEST_INVALID');
  if (!routed && last && (!retryReason?.trim() || !['completed','failed'].includes(last.state) || passed))
    throw Error('Validation retry requires a terminal failure and a reason');
  const retry=routed ? correctionFields(predecessor,retryReason) : last ? {retryReason,reentryId:last.assignmentId} : {};
  const assignmentId=history.length ? validatorId+(predecessor ? predecessor.executionAttempt+1 : history.length+1) : validatorId;
  const instruction=describe(state)+'\nAmbos os pareceres independentes foram aprovados nesta revisão.'+
    ' Autoriza-se o shell local para leitura e execução dos testes indicados. Execute-os pessoalmente.'+
    ' Registre em gates um objeto com as dez chaves '+gateNames.join(', ')+
    '. Cada valor é um objeto com status PASS, NA ou FAIL e evidence string concreta, com motivo de eventual NA.'+
    ' Apenas em FAIL inclua também origin. tests, traceability, spec_kit, security e contract são obrigatórios.'+
    ' Na raiz do JSON informe status PASS ou BLOCKED e evidence string. Sem emitir texto fora do JSON.'+
    (last ? '\nMotivo da repetição: '+retry.retryReason : '');
  const request={assignmentId,taskId:validatorId,phase:'VALIDATE',role:'validator',...retry,
    revision:state.green.revision,writes:[],required:['test'],instruction,
    outputFields:{gates:Object.fromEntries(gateNames.map(name=>[name,{status:'...',evidence:'...'}]))}};
  return predecessor ? dispatchSuccessor(run,adapter,request,undefined,snapshot,predecessor) :
    dispatch(run,adapter,request,routed ? undefined : reviewed);
}

function approved(state) {
  const review=reviewed(state);
  const validator=observed(state,validatorId);
  const gates=readGates(validator.result);
  const executions=state.jobs.filter(j=>j.executionId)
    .map(j=>routedJob(j) ? executionKey(j) : j.executionId.toLowerCase());
  const jobs=state.jobs.filter(job=>!['RED','GREEN','SDD'].includes(job.phase));
  if (new Set(jobs.map(j=>j.taskId)).size!==expected.length || jobs.some(j=>!expected.includes(j.taskId)) ||
      new Set(executions).size!==executions.length || validator.role!=='validator' ||
      validator.result.status!=='PASS' || !checkGates(gates))
    throw Error('Integrated validation blocked');
  return {status:'APPROVED',revision:state.green.revision,findings:review.findings,validator:validator.executionId,
    sourceDigest:validator.responseDigest,format:validator.result.gates?'object':'ordered-record',gates};
}

export function promote(run) {
  return change(run,state=>{
    try { checkLegacyProject(run.projectRoot??state.root,state.routing?'v1/v2':'options'); }
    catch (error) {
      if (state.routing) throw routingError('ROUTING_LIVE_VETO');
      throw error;
    }
    const decision=approved(state);
    if (state.delivery) throw Error('Already delivered');
    state.integration.status='PASS';
    state.completed=state.tasks.map(task=>task.taskId);
    state.finished=new Date().toISOString();
    state.delivery=decision;
    return decision;
  });
}

export function status(run) {
  const {value:state}=run.read();
  if (isRouted(state)) validateRoutingHistory(state);
  if ([3,4].includes(state.routing?.version)) {
    if (!state.delivery) return {status:state.finished?'BLOCKED':'PENDING'};
    if (inventory(state.root).digest!==state.delivery.revision) return {status:'STALE'};
    return approval(state);
  }
  if (state.progress.some(p=>p.blocked)) return {status:'BLOCKED',reason:'Task reentry limit'};
  if (state.green) {
    try {
      checkSlice(state);
      if (state.delivery) return approved(state);
      const validation=state.jobs.findLast(j=>j.taskId===validatorId);
      if (validation && ['failed','completed'].includes(validation.state)) {
        try { approved(state); }
        catch (error) { return {status:'BLOCKED',reason:error.message}; }
      }
      if (state.integration.revision && axes.every(axis=>{
        const job=state.jobs.filter(j=>j.taskId===reviewId(axis) && j.state!=='absent').at(-1);
        return job?.state==='completed' && job.valid && !blockedReader(job,state.integration.revision);
      })) {
        try { reviewed(state); }
        catch (error) {
          const round=state.reviewRound ?? 1;
          const max=state.maxReviewRounds ?? 2;
          return error.message==='BLOCKED: review round limit reached'
            ? {status:'BLOCKED',reason:error.message,reviewRound:round,maxReviewRounds:max}
            : {status:'BLOCKED',reason:error.message};
        }
      }
    } catch (error) { return {status:'STALE',reason:error.message}; }
  }
  return {status:state.alignment.status==='BLOCKED'?'BLOCKED':'PENDING'};
}
