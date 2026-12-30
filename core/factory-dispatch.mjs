import path from 'node:path';
import { hasSettledStart, validAbsence } from './routing-absence.mjs';
import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual as same } from 'node:util';
import { inventory, sliceBase, scopedFile, verifySliceBase } from './store.mjs';
import { roleContext } from './dispatch.mjs';
import { compareObservedRoot, paseoHome, resolveRoutingWorkspace, routingErrorCode, verifyRoutingIdentity } from './routing-authority.mjs';
import { routingTransition, settled, terminal } from './routing-transition.mjs';
import { routingContext } from './routing-dispatch.mjs';
import { collectCatalog } from './routing-catalog.mjs';
import { decideRouting, modeReceipt, routingCandidates, routingInput } from './routing-decision.mjs';
import { observeRouting, matchesExecutionSettings } from './routing-observation.mjs';
import { executionKey, keyAvailable, correlatedProof } from './execution-identity.mjs';
import { parseRoutingJson } from './routing-schema.mjs';
import { gateNames } from './validation.mjs';
import { digest, ensure, sha, text } from './factory-config.mjs';
import { livePolicy } from './factory-plan.mjs';
import { compareImpact, verifyImpactDecisions } from './impact-coverage.mjs';
import { active, fits, last, advanceCapacity } from './factory-scheduler.mjs';
import { assignmentId, proposalPath, scopeFor, taskAttempt } from './factory-state.mjs';
import { negativeResult, recordFailure, rejectionErrors, verifyResponse, discardInterval, refute } from './factory-proof.mjs';
import { checkLocalCorrections, checkReopening, checkReviewRetry, confirmedFailure, recoveryBudget } from './factory-recovery.mjs';
import { observedPeak, recordTerminal } from './factory-optimization.mjs';
import { separate, checkBase, verifyBinding, verifyTree, verifyGlobalRegistration, prepareTree } from './factory-worktree.mjs';
import { candidate, changes, verifyPrefix, verifyProposal, verifySuccession } from './factory-journal.mjs';

export function context(state) {
  ensure(state.alignment.status==='READY','ROUTING_RUN_INELIGIBLE');
  const {hostId,dataClass}=routingContext(state);
  ensure(dataClass===state.routing.dataClass,'ROUTING_CONTEXT_INVALID');
  return {hostId,dataClass};
}

export function stable(state,tree) {
  ensure(!state.pending.length,'RECOVERY_REQUIRED');
  verifySliceBase(state);
  const origin=separate(state) && checkBase(state);
  const cwd=candidate(state);
  // One capture per physical root in this guard. A later guard always starts fresh.
  const current=tree?.cwd===cwd ? verifyTree(tree) :
    cwd===state.root && origin ? origin : inventory(cwd);
  ensure(current.digest===state.current.digest,'INTEGRATION_CONFLICT');
  return tree && tree.cwd!==cwd ? verifyTree(tree) : current;
}

export function stableImpact(state,tree) {
  if (separate(state) && !state.delivery) verifyGlobalRegistration(state,tree);
  return stable(state,tree);
}

const usesImpact=(state,j)=>(j.phase==='REVIEW' || j.phase==='VALIDATE') && Object.hasOwn(state.routing.plan,'impact');

// Only send the comparison's identifiers and line locations. Leave source text,
// reasons and the full set of proofs with the local coordinator.
function impactSummary(state,j,tree,remaining) {
  const {routing}=state;
  ensure(j.cwd===candidate(state),'WORKTREE_BASE_MISMATCH');
  const current=stableImpact(state,tree);
  ensure(current.digest===j.revision,'IMPACT_STALE');
  const {revision,items}=compareImpact({...state,mode:routing.parallelism.workspace,slices:routing.graph},current);
  ensure(revision===j.revision,'IMPACT_STALE');
  const counts={covered:0,justified:0,uncovered:0,unknown:0};
  const pending=[];
  for (const item of items) {
    counts[item.status]++;
    if (item.status==='uncovered' || item.status==='unknown') pending.push(item);
  }
  const lines=[
    'Cobertura de impacto da revisão '+revision+' '+JSON.stringify(counts),
    'A prova integral é o resultado de impact compare para esta demanda e revisão, disponível com o coordenador.',
    j.axis ?
      'Julgue seu eixo. Em quebra comprovada, aponte file_path e linhas causais do delta e cite consumidor e prova no corpo. '+
      'Se faltar apenas prova de cobertura, registre a pendência e a revisão em evidence. Sem outro impedimento cabe PASS. Não invente achado nem use ACCESS_UNAVAILABLE para dúvida.' :
      'Reconfira impacto em traceability e contract. Obrigação material sem prova exige BLOCKED com os dez controles, '+
      'traceability em FAIL, origin SPEC-CONTRATO e evidence. Em defeito demonstrado use controle e origem comprovados. Não atribua culpa sem prova.'
  ];
  // Include escaped newlines and keep space for an explicit omission count.
  const cost=line=>JSON.stringify(line).length;
  let budget=Math.min(4096,remaining)-lines.reduce((n,line)=>n+cost(line),0);
  const omitted=n=>'Pendências omitidas do resumo '+n+'.';
  ensure(budget>=(pending.length?cost(omitted(pending.length)):0),'IMPACT_LIMIT');
  let skipped=0;
  for (const {component,status,ref,origin} of pending) {
    const source=ref??origin;
    const line=JSON.stringify({component,status,...(source && {
      [ref?'ref':'origin']:[source.path,source.startLine,source.endLine]
    })});
    const size=cost(line);
    if (size+cost(omitted(pending.length))>budget) { skipped++; continue; }
    lines.push(line);
    budget-=size;
  }
  if (skipped) lines.push(omitted(skipped));
  return lines;
}

function instruction(state,j,tree) {
  const s=state.routing.graph.find(s=>s.id===j.sliceId);
  const proposal=j.proposalDir;
  const base={assignment:j.assignmentId,revision:j.revision,status:'BLOCKED',evidence:'...'};
  const formats=[base];
  const details=[
    j.role+' / '+j.routingKey+' / '+j.sliceId,JSON.stringify(state.alignment),
    'Documentos '+JSON.stringify(state.documents),
    'Entrega local. Sem rede, instalação, Git, publicação, progresso ou delegação. Oculte dados sensíveis.',
    'Só JSON puro. Preserve assignment e revision. Em evidence descreva provas e limites em uma string.'];
  if (!proposal) details.push(roleContext({...state.routing.plan,alignment:state.alignment},j,false));
  if (s) {
    details.push(JSON.stringify(s),'Critérios numerados a partir de 1. Implemente apenas o escopo da fatia.',
      'Cada critério deve ter um teste com o título literal e falha de asserção prevista em RED. Não ignore verificações.');
    if (j.phase==='GREEN') details.push('Preserve os testes aprovados. RED do núcleo '+last(state,'RED',j.sliceId).proof.evidence);
  }
  if (proposal) {
    details.push('Prepare uma proposta sem editar o produto nem executar testes. O núcleo aplica e testa.',
      'Escreva somente em '+proposal+' para os caminhos '+JSON.stringify(j.writes)+'.',
      'Grave manifest.json em UTF-8 sem BOM com version 1, assignment, revision e files em ordem lexical.',
      'Cada entrada contém path, before (SHA-256 ou null na criação), after (SHA-256), size em bytes. Grave os bytes integrais em payload/0, payload/1 etc.',
      'manifestHash é o SHA-256 hexadecimal minúsculo dos bytes do manifesto. BLOCKED não permite escrita.');
    formats.unshift({...base,status:'PROPOSED',manifestHash:'...'});
  } else {
    details.push('Escrita exclusiva em '+JSON.stringify(j.writes));
    if (s) {
      details.push('Execute node --test -- com estes argumentos '+JSON.stringify(s.tests)+'. Informe '+j.phase+' somente com prova.');
      formats.unshift({...base,status:j.phase});
    }
  }
  if (j.phase==='SDD') {
    details.push('Confira os cinco documentos, critérios, contrato, riscos e consumidores. Para risco alto confira a fronteira de ameaças.',
      proposal?'Se já adequados, COMPLETE sem escrita ou manifesto. Se precisar corrigir, use PROPOSED.':
      'Retorne COMPLETE apenas com os cinco caminhos em ordem, após conferência.');
    formats.unshift({...base,status:'COMPLETE',sources:state.documents});
  }
  if (j.phase==='REVIEW'||j.phase==='VALIDATE') {
    details.push('Delta integrado '+JSON.stringify(state.files),'Testes '+JSON.stringify(state.tests),
      'Prova integrada '+state.waves.at(-1).proof.evidence);
    if (j.axis) {
      details.push('Revise em leitura apenas o eixo '+j.axis+'. Compare o produto com as cópias de base autorizadas para leitura. null significa criação.',
        JSON.stringify(sliceBase(state).filter(b=>state.files.includes(b.file)).map(b=>[b.file,b.hash?
          path.relative(j.cwd,path.join(state.root,b.copy)):null])),
        'PASS preserva P2/P3. BLOCKED exige P0/P1 ou falta de acesso com findings vazio e evidence iniciado por ACCESS_UNAVAILABLE:.',
        'Cada achado contém title,body,priority (0 a 3),confidence (0 a 1),file_path,line_start,line_end.');
      formats[0]={...base,status:'PASS',findings:[]};
      formats.push({...base,findings:[]});
    } else {
      details.push('Valide a suíte e os dez controles. Para cada controle informe status PASS, NA justificado ou FAIL com origin TESTE, CODIGO, TOOLING, REFACTOR ou SPEC-CONTRATO.',
        'Use BLOCKED com os controles em caso de falha.');
      const gates=Object.fromEntries(gateNames.map(k=>[k,{status:'...',evidence:'...'}]));
      formats[0]={...base,status:'PASS',findings:[],gates};
      formats.push({...base,findings:[],gates});
    }
  }
  if (j.retryReason) {
    details.push(JSON.stringify(j.retryReason));
    const incident=state.waves.at(-1)?.repairs?.find(r=>r.sliceId===j.sliceId);
    const source=state.jobs.find(p=>p.assignmentId===(incident?.assignmentId??j.reentryId));
    const failure=source?.proofFailure;
    if (failure?.assertion && source.sliceId===j.sliceId && source.phase===j.phase && !incident)
      details.push('Asserção da tentativa anterior '+failure.revision,JSON.stringify(failure.assertion));
    if (incident && j.phase==='RED') details.push('Teste inválido confirmado na revisão '+incident.revision+
      '. Preserve o mapa de critérios e demonstre novamente a falha.');
  }
  const ending=['Escolha um dos formatos exatos.',...formats.map(f=>JSON.stringify(f))];
  if (usesImpact(state,j)) {
    const remaining=29999-JSON.stringify([...details,...ending].join('\n')).length;
    details.push(...impactSummary(state,j,tree,remaining));
  }
  return [...details,...ending].join('\n');
}

// Only preparation and the first entry require the integrated input.
// Subsequent attempts use the current tree, including any accepted RED.
function correctionOrigin(state,tree,job) {
  const correction=state.reopening;
  const key=job?.routingKey??correction.firstPhase;
  const conflict='INTEGRATION_CONFLICT';
  const origin=state.jobs.find(j=>j.assignmentId===correction.previousAssignmentId);
  const wave=state.waves.find(w=>!w.integrated);
  const latest=last(state,key,tree.id);
  const reserved=job && latest===job;
  const previous=j=>state.jobs.find(p=>p.assignmentId===j.previousAssignmentId);
  const prior=reserved?previous(job):latest;
  const row=state.slices.find(s=>s.id===tree.id);
  ensure(origin?.valid && origin.sliceId===tree.id && origin.routingKey===correction.firstPhase &&
    origin.stale?.previousAssignmentId===origin.assignmentId && correction.sliceId===tree.id &&
    correction.revision===state.current.digest && correction.policyDigest===state.routing.digest &&
    state.phase==='implementation' && wave?.key===key && same(wave.ids,[tree.id]) &&
    !wave.conflict && !wave.applied && !state.refutation && !state.finished,conflict);
  if (!job) ensure(prior===origin && row.state==='stale',conflict);
  else {
    const spec=state.routing.graph.find(s=>s.id===tree.id);
    // Check capacity against the same pre-debit set at both barriers.
    if (reserved) ensure(state.jobs.at(-1)===job,conflict);
    const available=reserved?{...state,jobs:state.jobs.slice(0,-1)}:state;
    ensure(fits(available,key,tree.id) && job.executionAttempt<=3,'ROUTING_DISPATCH_LIMIT');
    ensure(job.state==='intent' && prior && job.previousAssignmentId===prior.assignmentId &&
      job.executionAttempt===prior.executionAttempt+1 &&
      job.routingDecision.selected===prior.routingDecision.selected && job.revision===tree.current.digest &&
      spec.dependsOn.every(id=>state.slices.find(s=>s.id===id).state==='integrated'),conflict);
    let author=prior;
    while (author?.state==='absent') {
      ensure(validAbsence(author) && !author.stale && author.revision===job.revision &&
        same(author.retryReason,job.retryReason),conflict);
      author=previous(author);
    }
    ensure(author && job.reentryId===author.assignmentId,conflict);
    const first=author===origin;
    if (first) ensure(job.revision===correction.revision && job.retryReason?.reason===correction.reason,conflict);
    else if (author.stale) ensure(key==='GREEN' && correction.firstPhase==='RED' && author.valid &&
      author.stale.previousAssignmentId===author.assignmentId,conflict);
    else ensure(author.processed && author.diagnostic && job.retryReason?.diagnostic===author.diagnostic.evidenceDigest,conflict);
    const entry=first?'stale':author.stale?'green':'blocked';
    ensure(row.state===(reserved || prior.state==='absent'?key.toLowerCase():entry),conflict);
    if (key==='GREEN') {
      const red=last(state,'RED',tree.id);
      ensure(red?.valid && !red.stale && red.acceptance?.proofDigest===red.proofDigest &&
        spec.tests.every(f=>red.proof.tests[f]===job.base.files[f]),conflict);
    }
  }
  return origin;
}

// The original author anchors the workspace throughout the correction.
export async function authorizeCorrection(ctx,adapter,tree,job,home=paseoHome()) {
  const {state}=ctx;
  function check() {
    const origin=correctionOrigin(state,tree,job);
    const target=state.routing.policy.targets.find(t=>t.id===origin.routingDecision.selected);
    const {hostId,dataClass}=context(state);
    ensure(hostId===origin.hostId && dataClass===origin.dataClass,'ROUTING_CONTEXT_INVALID');
    ensure(!tree.archived && !tree.removed && tree.creation?.hostId===hostId &&
      tree.creation.authority===origin.authority && target?.authority===origin.authority &&
      target.adapter===origin.adapter && origin.adapter==='paseo' &&
      origin.cwd===tree.cwd && origin.workspaceId===tree.workspaceId,'ROUTING_IDENTITY_UNVERIFIED');
    if (job) ensure(job.authority===origin.authority && job.adapter===origin.adapter &&
      job.workspaceId===origin.workspaceId && job.cwd===origin.cwd,'ROUTING_IDENTITY_UNVERIFIED');
    if (ctx.beforeEffect) ctx.beforeEffect('recovery');
    else livePolicy(state);
    return origin;
  }
  const origin=check();
  await verifyRoutingIdentity(adapter,origin,origin.cwd,origin.workspaceId,home,false,{uniqueRoot:true});
  // reserve confirms after both guards. Preparation has no job yet.
  if (!job) ctx.durable();
  ensure(check()===origin,'INTEGRATION_CONFLICT');
}

export async function reserve(ctx,adapter,key,sliceId='global',reason,checkRetry) {
  const {state}=ctx;
  const checkImpact=()=>verifyImpactDecisions(state.routing.plan,state.alignment);
  checkImpact();
  const {hostId,dataClass}=context(state);
  const prior=last(state,key,sliceId);
  const n=(prior?.executionAttempt??0)+1;
  ensure(!prior || !active(prior) && (prior.state==='absent'||text(reason)),'ROUTING_STAGE_RESERVED');
  ensure(!state.refutation && !state.finished && n<=3 && fits(state,key,sliceId),'ROUTING_DISPATCH_LIMIT');
  const progress=[...state.progress];
  const task=taskAttempt(progress,prior,sliceId);
  if (prior?.state==='absent' && !prior.stale) ensure(checkRetry,'ROUTING_STAGE_RESERVED');
  checkRetry?.();
  if (prior?.state==='absent') ctx.durable();
  stable(state);
  if (prior) verifyPrefix(state);
  if (prior && state.routing.rule===2) {
    const facts=ctx.facts();
    if (checkRetry) ensure(confirmedFailure(prior,facts)?.classification.cause==='absent','INTEGRATION_CONFLICT');
    recoveryBudget(state,sliceId,[key],facts);
  }
  const effect=prior?'recovery':'ordinary';
  if (ctx.beforeEffect) ctx.beforeEffect(effect);
  else livePolicy(state);
  const home=paseoHome();
  const tree=separate(state)?await prepareTree(ctx,adapter,sliceId):null;
  const cwd=tree?.cwd??state.root;
  const input=routingInput(state,key,dataClass);
  if (prior) input.boundTarget=prior.routingDecision.selected;
  const {candidates,rule}=routingCandidates(input);
  const catalog=await collectCatalog(adapter,candidates,{providers:0,models:0},state.routing.version,cwd);
  ctx.beforeEffect?.(effect);
  const decision=decideRouting({...input,catalog});
  ensure(decision.selected,decision.error);
  ensure(!prior||prior.routingDecision.selected===decision.selected,'ROUTING_STALE');
  const target=candidates.find(t=>t.id===decision.selected);
  const {provider,model,effort,mode,authority}=target;
  const workspaceId=tree?.workspaceId??state.jobs[0]?.workspaceId??await resolveRoutingWorkspace(adapter,target,cwd,home);
  // Build the prompt against the expected revision. Both guards below
  // capture the live inventory independently before their respective effect.
  const base=tree?.current??state.current;
  const j={runId:state.runId,assignmentId:assignmentId(key,sliceId,n),sliceId,taskId:sliceId,routingKey:key,
    ...scopeFor(state,key,sliceId),...task,executionAttempt:n,correlation:randomUUID(),adapter:target.adapter,
    authority,cwd,workspaceId,hostId,dataClass,choice:{provider,model,effort,mode},base,revision:base.digest,
    routingDecision:{...decision,sliceId},state:'intent',started:new Date().toISOString()};
  if (prior) {
    j.previousAssignmentId=prior.assignmentId;
    if (reason) j.retryReason={reason,...(prior.diagnostic&&{diagnostic:prior.diagnostic.evidenceDigest})};
    else if (prior.retryReason) j.retryReason=prior.retryReason;
  }
  if (!tree && j.writes.length) j.proposalDir=proposalPath(j);
  j.modeReceipt=modeReceipt(target,hostId,{id:workspaceId,root:cwd},rule.test,j.writes);
  const prompt=instruction(state,j,tree);
  ensure(process.platform!=='win32' || JSON.stringify(prompt).length<30000,'ROUTING_REQUEST_INVALID');
  const repair=state.waves.at(-1)?.repairs?.find(r=>r.sliceId===sliceId);
  const correcting=tree && state.reopening?.sliceId===sliceId && !repair;
  async function guard() {
    // A coleta pode terminar numa chamada que já inicia outra onda. A árvore
    // de trabalho do agente não comprova a visibilidade do projeto original.
    if (state.routing.kind === 'real' && state.routing.rule === 2) {
      const { visibleWorkspace } = await import('../adapters/paseo.mjs');
      const { requireRegistration } = await import('./registration.mjs');
      try {
        await visibleWorkspace(state.root);
        const { snapshot } = requireRegistration(state.root, state.runId, state.root);
        ensure(snapshot.version === ctx.version && snapshot.value.integrity === state.integrity);
      } catch { throw Error('ROUTING_IDENTITY_UNVERIFIED'); }
    }
    if (correcting) await authorizeCorrection(ctx,adapter,tree,j,home);
    else {
      if (prior && state.routing.rule===2) ensure(prior.workspaceId===workspaceId && prior.cwd===cwd &&
        prior.authority===authority && prior.adapter===j.adapter && prior.hostId===hostId,'ROUTING_IDENTITY_UNVERIFIED');
      await verifyRoutingIdentity(adapter,j,cwd,workspaceId,home,false,
        prior && state.routing.rule===2?{uniqueRoot:true}:undefined);
    }
    ensure(context(state).hostId===hostId,'ROUTING_CONTEXT_INVALID');
    const current=usesImpact(state,j) ? stableImpact(state,tree) : stable(state,tree);
    ensure(current.digest===j.revision,'ROUTING_STALE');
    verifyPrefix(state);
    checkReopening(ctx);
    checkRetry?.();
    checkLocalCorrections(ctx,[j]);
    checkReviewRetry(ctx,j,prior);
    if (ctx.beforeEffect) ctx.beforeEffect(effect);
    else livePolicy(state);
  }
  const publish=()=>ctx.save(undefined,{dispatch:true});
  await guard();
  ctx.durable();
  ctx.beforeEffect?.(effect);
  checkImpact();
  state.jobs.push(j);
  if (sliceId!=='global') {
    const row=state.slices.find(s=>s.id===sliceId);
    row.state=key.toLowerCase();
    row.reason=null;
    state.progress=progress;
    if (task.reentryId && prior.state!=='absent') state.waves.at(-1).reentries++;
  }
  publish();
  await ctx.publishReservation?.(j);
  try {
    // A reserva já é durável. Reler a autorização e o inventário depois
    // da tentativa de publicação, ainda antes de iniciar o agente.
    ctx.beforeEffect?.(effect);
    if (j.proposalDir) ensure(!scopedFile(state.root,j.proposalDir+'/manifest.json',true).stat,'PROPOSAL_INVALID');
    await guard();
  } catch (error) {
    return notInvoked(error);
  }
  function notInvoked(error) {
    ctx.durable(j);
    j.state='absent';
    j.absenceProof={kind:'not-invoked',correlation:j.correlation};
    recordTerminal(state);
    publish();
    ctx.durable(j);
    throw error;
  }
  // A failed confirmation is not a veto: leave the intention reserved.
  ctx.durable(j);
  try {
    ctx.beforeEffect?.(effect);
    checkImpact();
  } catch (error) { return notInvoked(error); }
  let handle;
  try { handle=await adapter.start({...j.choice,runId:j.runId,assignmentId:j.assignmentId,correlation:j.correlation,workspaceId,prompt}); }
  catch { /* Missing acknowledgement never proves absence. */ }
  const executionId=handle?.executionId;
  if (compareObservedRoot(handle?.cwd,cwd)!=='match'||!keyAvailable(state,j,executionKey({...j,executionId}))) {
    j.state='unknown';
    j.startSettled={correlation:j.correlation};
    publish();
    throw Error('ROUTING_START_UNCONFIRMED');
  }
  Object.assign(j,{executionId,state:'active'});
  publish();
  return j;
}

const inconclusive='ROUTING_COLLECTION_INCONCLUSIVE';

// A shared author submits data, so its terminal inventory precedes application.
// Only a proved scope may follow later journaled changes. Global opinions and
// validation always refer to the exact revision they observed.
function terminalInventory(state,j,replay) {
  const tree=state.trees.find(t=>t.id===j.sliceId);
  if (tree) verifyBinding(tree);
  const live=inventory(j.cwd);
  if (!replay) return live;
  if (j.processed && j.valid && j.sliceId!=='global') {
    ensure(live.digest===(tree?.current??state.current).digest);
    if (tree) {
      checkBase(state);
      const global=state.trees.find(t=>t.id==='global');
      ensure(verifyTree(global).digest===state.current.digest);
    }
    return verifySuccession(state,j);
  }
  verifySuccession(state);
  const proposal=j.result?.status==='PROPOSED' && verifyProposal(state,j);
  if (j.processed && j.valid) {
    ensure(live.digest===(tree?.current??state.current).digest);
    if (proposal) {
      ensure(proposal.every(e=>live.files[e.path]===e.after &&
        state.journal.some(r=>r.assignmentId===j.assignmentId && r.file===e.path &&
          r.status==='COMMITTED' && r.after===e.after)));
      return j.base;
    }
  }
  return live;
}

// Evaluate both first and repeated terminals without modifying the checkpoint.
// A failed inventory guard cannot be turned into a settings rejection.
function terminalFacts(state,j,o,replay) {
  let facts;
  try {
    const after=terminalInventory(state,j,replay);
    const delta=changes(j.base,after);
    if (replay) ensure(after.digest===j.output && same(delta,j.delta));
    facts={output:after.digest,delta};
  } catch { throw Error(inconclusive); }
  const reject=kind=>({...facts,error:rejectionErrors[kind],kind});
  if (facts.delta.some(f=>j.proposalDir || !j.writes.includes(f)))
    return reject('UNEXPECTED_CHANGE');
  if (o.state==='failed') return reject('EXECUTION_FAILED');
  if (!matchesExecutionSettings(o,j.choice)) return reject('INVALID_SETTINGS');
  let result;
  try {
    result=verifyResponse(state,j,parseRoutingJson(Buffer.from(o.text)));
    if (replay) ensure(same(j.result,result));
  } catch { return reject('INVALID_RESPONSE'); }
  if (!replay && result.status==='PROPOSED') {
    try { verifyProposal(state,{...j,result}); }
    catch { return reject('PROPOSAL_INVALID'); }
  }
  return {...facts,result};
}

// One observation may be applied to several generations. Only mutate the
// current winner, and let the caller publish all effects in one CAS.
function decideCollection(ctx,j,initial,original,stable,evidence,responseDigest) {
  const {state}=ctx;
  const {observation:o,confirmedId,absenceProof}=evidence;
  ensure(j && j.executionAttempt===original.executionAttempt && j.sliceId===original.sliceId,inconclusive);
  const decision=routingTransition(state,j,initial,original,stable,evidence,responseDigest);
  if (settled(j)) return false;
  if (decision.job) {
    if (decision.job.conflictDigest) {
      refute(state,j,inconclusive,{conflictDigest:sha(JSON.stringify([confirmedId,o.state,o.text])),endedAt:evidence.endedAt});
      return true;
    }
    if (!active(j)) {
      if (j.executionProof.invalidated) return false;
      refute(state,j,'ROUTING_IDENTITY_UNVERIFIED',{endedAt:evidence.endedAt});
      return true;
    }
    if (!j.executionId && hasSettledStart(j) && !o && !evidence.contradictory) {
      if (!absenceProof) return false;
      ctx.durable();
      Object.assign(j,{state:'absent',absenceProof});
      delete j.reason;
      recordTerminal(state);
      return true;
    }
    if (same(j,decision.job)) return false;
    Object.assign(j,decision.job);
    if (j.executionProof?.invalidated) discardInterval(state,j);
    return true;
  }

  if (!active(j)) {
    const facts=terminalFacts(state,j,o,true);
    if (!j.refuted && j.valid!==false && facts.error) {
      j.valid=false;
      j.error=facts.error;
      refute(state,j,inconclusive,{invalidateIdentity:false});
      return true;
    }
    return false;
  }
  const facts=responseDigest && terminalFacts(state,j,o,false);
  const before=structuredClone(j);
  if (j.executionProof?.invalidated) discardInterval(state,j);
  j.executionId=confirmedId;
  j.executionProof=correlatedProof({...state,root:j.cwd},j);
  ensure(j.executionProof,'ROUTING_IDENTITY_UNVERIFIED');
  j.state=o.state;
  if (o.state==='unknown') j.reason='Cannot verify execution';
  else delete j.reason;
  if (o.saturation===true && matchesExecutionSettings(o,j.choice) && !j.saturation) {
    j.saturation=true;
    state.scheduler=advanceCapacity(state.scheduler,{kind:'saturation',id:j.correlation});
    const wave=state.waves.find(w=>!w.integrated);
    if (wave && wave.ids.includes(j.sliceId)) wave.saturation=true;
  }
  if (o.state==='active' && j.sliceId!=='global') {
    const wave=state.waves.at(-1);
    const generation=ctx.version+1;
    j.running={wave:wave.id,first:j.running?.first??generation,last:generation};
    wave.peaks[j.phase]=observedPeak(state,wave,j.phase);
  }
  if (!facts) return !same(j,before);
  j.responseDigest=responseDigest;
  j.observedState=o.state;
  j.ended=new Date().toISOString();
  j.output=facts.output;
  j.delta=facts.delta;
  if (facts.error) {
    j.error=facts.error;
    recordFailure(j,facts.kind);
    j.state='failed';
  } else {
    j.result=facts.result;
    j.resultDigest=digest([j.executionProof,j.responseDigest,j.result]);
    const failure=negativeResult(j);
    if (failure) recordFailure(j,failure);
  }
  recordTerminal(state);
  return true;
}

export async function collect(ctx,adapter,job) {
  const {state,version}=ctx;
  context(state);
  ctx.beforeEffect?.('collect');
  const original=structuredClone(job);
  const initial={root:state.root,runId:state.runId};
  const evidence=settled(original)?{}:await observeRouting({...state,root:original.cwd},original,adapter);
  ctx.beforeEffect?.('collect');
  evidence.endedAt=new Date().toISOString();
  const o=evidence.observation;
  // Preserve the reservation for reconciliation. A terminal response with
  // different settings is not proof that a new execution may be started.
  if (state.routing.version===4 && o && !matchesExecutionSettings(o,original.choice))
    delete evidence.observation;
  const responseDigest=o && terminal(o) && typeof o.text==='string'?sha(o.text):null;
  if (o && !responseDigest && !(['active','unknown'].includes(o.state) && matchesExecutionSettings(o,original.choice)))
    delete evidence.observation;
  const conflict='ROUTING_RESERVATION_CONFLICT';
  ctx.refresh();
  for (let attempt=1;attempt<=4;attempt++) {
    const j=state.jobs.find(job=>job.assignmentId===original.assignmentId);
    let changed, rejection;
    try {
      changed=decideCollection(ctx,j,initial,original,ctx.version===version,evidence,responseDigest);
    } catch (error) {
      if (error.message!==inconclusive) throw error;
      rejection=error;
    }
    // Uma sessão global não tem running.last. Conservar a amostra correlacionada
    // também quando os demais campos da tentativa continuam iguais.
    const facts=[];
    if (ctx.beforeEffect && !rejection && !changed && j.sliceId==='global' && j.state==='active' &&
        j.executionProof && !j.executionProof.invalidated && evidence.observation?.state==='active') {
      const {assignmentId,revision}=j, at=evidence.endedAt;
      facts.push({type:'active',id:digest(['active',assignmentId,at]),assignmentId,revision,at,source:'local'});
    }
    if (changed || facts.length) {
      try { ctx.save(j.refuted ? {initial,original,evidence} : undefined,{facts}); }
      catch (error) {
        if (routingErrorCode(error)==='ROUTING_CHECKPOINT_INVALID') throw error;
        // exclusive verified the stale publication. Decide on a fresh read.
        ensure(error.code==='CHECKPOINT_STALE_VERSION' && attempt<4 && ctx.refresh(),conflict);
        continue;
      }
    } else if (ctx.refresh()) continue;
    if (rejection) throw rejection;
    // Draining an unchanged unknown neither consumes the refuted prefix
    // nor releases the slot. Resume still confirms the final generation.
    const draining=ctx.resuming && state.refutation && j.state==='unknown';
    if (!changed && !draining && !j.refuted && (active(j) || settled(j))) {
      try { verifyPrefix(state); } catch { throw Error(inconclusive); }
    }
    return j;
  }
  throw Error(conflict);
}
