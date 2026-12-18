import { dispatch } from './dispatch.mjs';
import { inventory } from './store.mjs';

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

export function hasPlanningProof(state,job) {
  const sources=job?.result?.sources;
  return job?.valid && job.role===roles[job.assignmentId] && job.result?.status==='COMPLETE' &&
    Array.isArray(sources) && sources.length===state.documents.length &&
    state.documents.every(path=>sources.includes(path));
}

function proof(state,step) {
  const job=state.jobs.find(j=>j.assignmentId===step);
  if (!hasPlanningProof(state,job)) throw Error('Incomplete planning proof: '+step);
  return job;
}

export function preparedRevision(state) {
  if (state.alignment.route==='short') return state.baseline.digest;
  const [draft,...readers]=planningSteps.map(step=>proof(state,step));
  const identities=new Set([draft,...readers].map(j=>j.executionId));
  const current=inventory(state.root);
  if (identities.size!==3 || draft.revision!==state.baseline.digest ||
      readers.some(job=>job.revision!==draft.output || job.output!==draft.output ||
        state.documents.some(file=>!current.files[file] || current.files[file]!==job.base.files[file])))
    throw Error('Stale documentation or dependent review');
  return draft.output;
}

export async function prepare(run,adapter,step) {
  const state=run.read().value;
  const {alignment,documents}=state;
  if (!planningSteps.includes(step) || alignment.route!=='full' || alignment.status!=='READY' || state.red)
    throw Error('No authorized planning step');
  const draft=step==='draft';
  const revision=draft ? state.baseline.digest : proof(state,'draft').output;
  const current=inventory(state.root);
  if (!draft && documents.some(file=>!current.files[file])) throw Error('Missing document');
  const instruction=[
    'Demanda confirmada: '+JSON.stringify(alignment),
    draft ? 'Consolide os cinco documentos em UTF-8 explícito e confira o conteúdo gravado.' : 'Confronte os documentos com as decisões sem receber a conclusão de quem escreveu.',
    'Arquivos autorizados na ordem de especificação, plano, tarefas, contrato e guia: '+JSON.stringify(documents),
    ...(alignment.risk==='high' ? ['Para risco alto, explicite a fronteira de ameaças (threat-model): ativos, fronteiras de confiança, vetores no escopo e exclusões ou riscos aceitos antes de liberar RED.'] : []),
    'Confira consumidores, erros, migração e impacto funcional. Retorne COMPLETE só com os cinco documentos efetivamente cobertos, senão INCOMPLETE.',
    'Em sources liste exclusivamente os documentos da atribuição efetivamente conferidos. Para COMPLETE são os cinco caminhos relativos do formato abaixo. Registre outros insumos, parecer e limitações em evidence.'
  ].join('\n');
  return dispatch(run,adapter,{taskId:step,assignmentId:step,phase:'SDD',role:roles[step],
    profile:'reasoning',revision,writes:draft?documents:[],instruction,outputFields:{sources:documents}});
}
