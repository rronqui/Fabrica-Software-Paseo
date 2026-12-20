import { dispatch, dispatchSuccessor } from './dispatch.mjs';
import { lastAssignment } from './routing-history.mjs';
import { inventory } from './store.mjs';
import { executionKey, hasExecutionProof, routedJob } from './execution-identity.mjs';
import { isRouted } from './routing-config.mjs';
import { routingContext } from './routing-dispatch.mjs';
import { liveStageRevision } from './routing-origin.mjs';
import { routedReentry } from './routing-reentry.mjs';

const roles={draft:'spec-kit-author',requirements:'requirements-reader',architecture:'architect'};
export const planningSteps=Object.keys(roles);

export function documentation(plan,alignment) {
  const docs=plan.documents ?? [];
  if (!Array.isArray(docs) || docs.some(f=>typeof f!=='string' || !f.endsWith('.md'))) throw Error('Invalid documents');
  if (alignment.route==='short') {
    if (docs.length) throw Error('Use full route for SDD preparation');
  } else {
    const required=['spec.md','plan.md','tasks.md','contracts/interface-contract.md'];
    if (docs.length!==5 || required.some((name,i)=>!('/'+docs[i]).endsWith('/'+name)))
      throw Error('Expected spec, plan, tasks, contract and guide');
  }
  return docs;
}

export function hasPlanningProof(state,job,identityJobs) {
  const sources=job?.result?.sources;
  return job?.valid && hasExecutionProof(state,job,identityJobs) && job.role===roles[job.routingKey ?? job.assignmentId] &&
    job.result?.status==='COMPLETE' &&
    Array.isArray(sources) && sources.length===state.documents.length &&
    state.documents.every(path=>sources.includes(path));
}

export function planningProof(state,step,identityJobs) {
  const job=lastAssignment(state,step,step);
  if (!hasPlanningProof(state,job,identityJobs)) throw Error('Incomplete planning proof: '+step);
  return job;
}

export function preparedRevision(state, live = true, identityJobs) {
  if (state.alignment.route==='short') return state.baseline.digest;
  const [draft,...readers]=planningSteps.map(step=>planningProof(state,step,identityJobs));
  const identities=new Set([draft,...readers].map(j=>routedJob(j) ? executionKey(j) : j.executionId));
  const current=live ? inventory(state.root) : undefined;
  if (identities.size!==3 || draft.revision!==state.baseline.digest ||
      readers.some(job=>job.revision!==draft.output || job.output!==draft.output ||
        (current && state.documents.some(file=>!current.files[file] || current.files[file]!==job.base.files[file]))))
    throw Error('Stale documentation or dependent review');
  return draft.output;
}

export async function prepare(run,adapter,step) {
  return prepareStage(run, adapter, step, run.read());
}

export function prepareStage(run, adapter, step, snapshot, resume) {
  const state=snapshot.value;
  const {alignment,documents}=state;
  if (!planningSteps.includes(step) || alignment.route!=='full' || alignment.status!=='READY' || state.red)
    throw Error('No authorized planning step');
  const routed=isRouted(state);
  if (routed) routingContext(state);
  const predecessor=routed ? routedReentry(state,step,step,undefined,resume) : resume;
  const draft=step==='draft';
  const revision=routed ? liveStageRevision(state,step,predecessor) :
    draft ? state.baseline.digest : planningProof(state,'draft').output;
  if (!routed) {
    const current=inventory(state.root);
    if (!draft && documents.some(file=>!current.files[file])) throw Error('Missing document');
  }
  const instruction=[
    'Demanda confirmada: '+JSON.stringify(alignment),
    draft ? 'Consolide os cinco documentos em UTF-8 explícito e confira o conteúdo gravado.' : 'Confronte os documentos com as decisões sem receber a conclusão de quem escreveu.',
    'Arquivos autorizados na ordem de especificação, plano, tarefas, contrato e guia: '+JSON.stringify(documents),
    ...(alignment.risk==='high' ? ['Para risco alto, explicite a fronteira de ameaças (threat-model): ativos, fronteiras de confiança, vetores no escopo e exclusões ou riscos aceitos antes de liberar RED.'] : []),
    'Confira consumidores, erros, migração e impacto funcional. Retorne COMPLETE só com os cinco documentos efetivamente cobertos, senão INCOMPLETE.',
    'Em sources liste exclusivamente os documentos da atribuição efetivamente conferidos. Para COMPLETE são os cinco caminhos relativos do formato abaixo. Registre outros insumos, parecer e limitações em evidence.'
  ].join('\n');
  const request={taskId:step,assignmentId:predecessor ? step+(predecessor.executionAttempt+1) : step,
    phase:'SDD',role:roles[step],profile:'reasoning',revision,writes:draft?documents:[],instruction,
    outputFields:{sources:documents}};
  return predecessor ? dispatchSuccessor(run,adapter,request,undefined,snapshot,predecessor) :
    dispatch(run,adapter,request);
}
