import { isDeepStrictEqual as same } from 'node:util';
import { digest, ensure, text } from './factory-config.mjs';
import { globalProofs, possibleDiagnostic, reviews } from './factory-proof.mjs';
import { active, last } from './factory-scheduler.mjs';
import { advanceTaskAttempt } from './scheduler.mjs';
import { validAbsence } from './routing-absence.mjs';
import { gateNames } from './validation.mjs';
import { hash } from './routing-schema.mjs';

export function matchesProof(job, proof) {
  const { evidenceDigest, ...detail } = proof;
  return detail.assignmentId===job.assignmentId && detail.revision===job.revision &&
    detail.exitCode===job.diagnostic.exitCode && text(detail.message) &&
    (detail.assertion===null || text(detail.assertion) && detail.assertion.length<=2048) &&
    Array.isArray(detail.tests) && detail.tests.length>0 && detail.tests.every(text) &&
    evidenceDigest===digest(detail);
}

// Os controles externos trazem o vínculo completo. Os achados do próprio
// parecer herdam o vínculo do resultado já validado pelo núcleo.
function boundTo(job, record) {
  return record?.assignmentId===job.assignmentId && record.revision===job.revision &&
    record.phase===job.phase && record.sliceId===job.sliceId;
}

function fileOrigin(job, proof, file) {
  if (!text(file)) return;
  if (proof?.tests.includes(file)) return 'TESTE';
  if (job.phase==='GREEN' && job.writes?.includes(file)) return 'CODIGO';
  if (job.sliceId==='global' && Object.hasOwn(job.base?.files??{},file))
    return file.endsWith('.test.mjs')?'TESTE':'CODIGO';
}

// Somente achados bloqueantes em caminhos declarados podem indicar uma
// única fatia. Uma origem de controle sozinha não escolhe um arquivo.
export function blockingTarget(state,job) {
  const blockers=job.result?.findings?.filter(f=>f?.priority===0 || f?.priority===1)??[];
  if (!blockers.length) return;
  const owners=state.routing.graph.filter(s=>blockers.every(f=>s.sources.includes(f.file_path) ||
    s.tests.includes(f.file_path)));
  if (owners.length!==1) return;
  const [spec]=owners;
  const origin=blockers.every(f=>spec.sources.includes(f.file_path))?'CODIGO':
    blockers.every(f=>spec.tests.includes(f.file_path))?'TESTE':null;
  if (origin) return {sliceId:spec.id,origin};
}

// A mesma decisão é reconstruída da transição na leitura e na gravação.
export function failureClass(state,job) {
  const target=job.sliceId==='global' && blockingTarget(state,job);
  return classifyFailure(job,target?{origin:target.origin}:{});
}

// Só o objeto devolvido pelo classificador leva a prova à primeira gravação.
// O fato privado precisa sobreviver à serialização, a identidade do objeto não.
const controls=new WeakMap();

export function controlFact(fact) {
  const confirmation=controls.get(fact.classification);
  ensure(confirmation && !Object.hasOwn(fact,'confirmation'));
  return {...fact,confirmation:structuredClone(confirmation)};
}

export function matchesControl(job,fact) {
  const {confirmation,classification:c,evidenceDigest}=fact;
  return job.phase==='GREEN' && job.diagnostic?.failureKind==='PROOF_FAILED' && job.proofFailure &&
    fact.source==='local' && fact.id===evidenceDigest && fact.incidentId===evidenceDigest &&
    fact.assignmentId===job.assignmentId && fact.revision===job.revision &&
    confirmation?.control && ['invalid_test','assertion','tool'].includes(c.cause) &&
    c.evidenceDigest===evidenceDigest && same(c,classifyFailure(job,confirmation));
}

// Usar os fatos já conferidos na cadeia. Uma refutação também retira o
// esclarecimento da falha inicial, mesmo quando os digests são distintos.
export function confirmedFailure(job,facts) {
  if (!job || job.refuted || job.executionProof?.invalidated || job.conflictDigest) return;
  const entries=facts.filter(f=>f.type==='failure' && f.assignmentId===job.assignmentId);
  if (entries.some(f=>f.revision!==job.revision || !boundTo(job,f.classification) ||
      !hash(f.evidenceDigest) || f.classification.evidenceDigest!==f.evidenceDigest ||
      facts.some(r=>r.type==='refute' && r.refId===f.id))) return;
  const [initial,decision]=entries;
  if (entries.length===1 && !initial.confirmation) return initial;
  if (entries.length!==2 || initial.classification.cause!=='ambiguous') return;
  // Na retomada somente a própria correção pode ter invalidado a tentativa.
  const {stale,...original}=job;
  if (stale && (stale.assignmentId!==job.assignmentId || stale.incidentId!==decision.incidentId ||
      stale.revision!==job.revision || stale.sliceId!==job.sliceId)) return;
  if (matchesControl(original,decision)) return decision;
}

// O pedido manual anterior continua disponível para resultados legados
// sem localização. Um achado estruturado restringe a fatia e a fase.
export function checkTarget(state,key,id,facts) {
  const conflict='INTEGRATION_CONFLICT';
  const link=state.reopening;
  const revision=link?.revision??state.current.digest;
  const reports=globalProofs.map(k=>last(state,k)).filter(j=>j?.diagnostic?.failureKind==='QUALITY_BLOCKED');
  if (link) ensure(reports.length,conflict);
  for (const report of reports) {
    ensure(report.revision===revision,conflict);
    if (link) ensure(same(report.stale,{origin:'request',sliceId:id,previousAssignmentId:report.assignmentId,
      revision,policyDigest:state.routing.digest,reason:link.reason}),conflict);
    else ensure(!report.stale,conflict);
    const decision=confirmedFailure(report,facts)?.classification;
    ensure(decision && same(decision,failureClass(state,{...report,stale:undefined})),conflict);
    ensure(!['conflict','tool'].includes(decision.cause) &&
      Object.values(report.result.gates??{}).every(g=>g.status!=='FAIL' ||
        g.origin==='CODIGO' || g.origin==='TESTE' && key==='RED'),conflict);
    if (report.result.findings?.some(f=>f?.priority===0 || f?.priority===1)) {
      const target=blockingTarget(state,report);
      ensure(target?.sliceId===id && decision.cause===(key==='GREEN'?'assertion':'invalid_test'),conflict);
    }
  }
}

// O prefixo vincula a tentativa original à onda. A revisão da candidata
// pode ter avançado desde então, mas a autorização continua na origem.
export function checkReopening(ctx) {
  const {state}=ctx;
  if (state.routing.rule!==2 || !state.reopening) return;
  const {sliceId,firstPhase}=state.reopening;
  checkTarget(state,firstPhase,sliceId,ctx.facts());
}

// A ausência preserva a origem local de RED ou GREEN pelo reentryId.
// Reaberturas e retornos a RED têm guardas próprias para origens obsoletas.
export function checkLocalCorrections(ctx,jobs) {
  const {state}=ctx;
  if (state.routing.rule!==2) return;
  let facts;
  for (const job of jobs) {
    if (!job.reentryId || !['RED','GREEN'].includes(job.routingKey)) continue;
    const origin=state.jobs.find(j=>j.assignmentId===job.reentryId);
    ensure(origin?.routingKey===job.routingKey && origin.sliceId===job.sliceId,'INTEGRATION_CONFLICT');
    if (!origin.diagnostic || origin.stale) continue;
    facts??=ctx.facts();
    // A retirada do incidente ou do controle veta até a correção manual.
    ensure(!facts.some(f=>f.type==='failure' && f.assignmentId===origin.assignmentId &&
      facts.some(r=>r.type==='refute' && r.refId===f.id)),'INTEGRATION_CONFLICT');
  }
}

// As provas globais não têm reentryId. Siga as ausências até a tentativa que
// motivou a repetição, sem atravessar a reabertura da candidata.
export function checkReviewRetry(ctx,job,prior) {
  const {state}=ctx;
  if (state.routing.rule!==2 || !globalProofs.includes(job.routingKey)) return;
  let origin=prior;
  while (origin?.state==='absent' && !origin.stale)
    origin=state.jobs.find(j=>j.assignmentId===origin.previousAssignmentId);
  if (!origin || origin.stale) return;
  const conflict='INTEGRATION_CONFLICT';
  ensure(origin.routingKey===job.routingKey && origin.sliceId==='global' &&
    origin.revision===job.revision && origin.diagnostic &&
    job.retryReason?.diagnostic===origin.diagnostic.evidenceDigest,conflict);
  const decision=confirmedFailure(origin,ctx.facts())?.classification;
  ensure(decision && same(decision,failureClass(state,origin)),conflict);
  if (reviews.includes(job.routingKey)) ensure(decision.cause==='transient',conflict);
}

export function testIncident(job,facts) {
  const decision=confirmedFailure(job,facts);
  ensure(decision?.confirmation && decision.classification.cause==='invalid_test','INTEGRATION_CONFLICT');
  return decision.incidentId;
}

function needsNewRed(state,red,facts) {
  const green=last(state,'GREEN',red.sliceId);
  if (green?.diagnostic?.failureKind!=='PROOF_FAILED' || green.stale ||
      state.jobs.indexOf(green)<state.jobs.indexOf(red)) return false;
  const decision=confirmedFailure(green,facts);
  return decision?.confirmation && decision.classification.cause==='invalid_test';
}

// Além das primeiras reservas, proteger as tentativas ainda obrigatórias
// da correção, mesmo depois de um veto que consumiu a intenção.
export function recoveryBudget(state,id,keys,facts) {
  const limit='ROUTING_DISPATCH_LIMIT';
  const projected=new Map(state.progress.map(p=>[p.taskId,p]));
  let needed=0;
  for (const {assignment:key,sliceId} of state.routing.eligibility) {
    const previous=last(state,key,sliceId);
    const consumer=state.reopening && sliceId!==state.reopening.sliceId &&
      state.reopening.sliceIds.includes(sliceId);
    const renew=state.routing.rule===2 && (previous?.state==='absent' ||
      previous?.stale && !consumer || sliceId!=='global' && previous?.diagnostic &&
      (sliceId===id || !consumer && previous.diagnostic.failureKind==='PROOF_FAILED'));
    const repeatRed=state.routing.rule===2 && key==='RED' && sliceId!==id && !consumer &&
      previous?.acceptance && !previous.stale && needsNewRed(state,previous,facts);
    const repeatReview=state.routing.rule===2 && reviews.includes(key) &&
      previous?.diagnostic?.failureKind==='BLOCKED' && !previous.stale &&
      previous.revision===state.current.digest && confirmedFailure(previous,facts)?.classification.cause==='transient';
    if (!previous || renew || repeatRed || repeatReview ||
        keys.includes(key) && (sliceId===id || sliceId==='global')) {
      ensure(!previous || previous.executionAttempt<3,limit);
      // RED e GREEN compartilham o saldo da tarefa. A ausência já foi debitada.
      if (state.routing.rule===2 && sliceId!=='global' && previous && previous.state!=='absent' && !consumer) {
        const reentryId=previous.assignmentId;
        const next=advanceTaskAttempt(projected.get(sliceId),{type:'reenter',reentryId});
        ensure(next.reentryIds.includes(reentryId),limit);
        projected.set(sliceId,next);
      }
      needed++;
    }
  }
  ensure(state.jobs.length+needed<=state.limit,limit);
}

// Sugestões sem efeitos. A onda ainda precisa validar escopo, revisão, decisão e saldo.
export function classifyFailure(job, evidence = {}) {
  const { phase, sliceId, assignmentId, revision, result, diagnostic } = job;
  const binding={phase,sliceId,assignmentId,revision};
  const { control, origin, findings }=evidence;
  const proof=evidence.proofFailure??job.proofFailure;
  const receipt=diagnostic?.evidenceDigest??job.absenceProof??null;
  const evidenceDigest=receipt || proof || control || findings ?
    digest([binding,receipt,proof?.evidenceDigest??null,control??null,findings??null,origin??null]) : null;
  const decision=(source,cause,owner,action,pauseReason=null)=>{
    const value={...binding,origin:source,cause,evidenceDigest,owner,action,pauseReason};
    if (control && phase==='GREEN' && ['invalid_test','assertion','tool'].includes(cause))
      controls.set(value,structuredClone({control,...(origin && {origin})}));
    return value;
  };
  const conflict=()=>decision('evidence','conflict','coordinator','reconcile','CONFLICT');
  const ambiguous=()=>decision('evidence','ambiguous','requirements-reader','clarify','EVIDENCE_REQUIRED');

  if (job.refuted || job.stale || job.conflictDigest || job.executionProof?.invalidated) return conflict();
  if (active(job)) return decision('execution','uncertain','coordinator','reconcile','EXECUTION_PENDING');
  if (job.state==='absent') return validAbsence(job) && !result && !diagnostic && !proof && !control && !findings?.length ?
    decision('execution','absent','coordinator','retry-absent') : conflict();
  if (!diagnostic) return ambiguous();
  if (findings!==undefined && !Array.isArray(findings)) return conflict();
  if (!possibleDiagnostic(job) || result && (result.assignment!==assignmentId || result.revision!==revision))
    return conflict();
  if (job.state!=='completed' || !result) return ambiguous();

  const kind=diagnostic.failureKind;
  if (proof && (kind!=='PROOF_FAILED' || !matchesProof(job,proof) ||
      job.proofFailure && !same(job.proofFailure,proof))) return conflict();
  if (kind==='PROOF_FAILED' && !proof) return ambiguous();
  if (kind==='BLOCKED' && phase==='REVIEW' && sliceId==='global' && reviews.includes(job.routingKey) &&
      result.status==='BLOCKED' && Array.isArray(result.findings) && !result.findings.length &&
      text(result.evidence) && /^ACCESS_UNAVAILABLE:\s*\S/.test(result.evidence)) {
    if (origin || control || findings?.length) return conflict();
    return decision('review','transient','coordinator','retry');
  }
  if (kind==='PROOF_FAILED') {
    if (!['RED','GREEN'].includes(phase) || ![phase,'PROPOSED'].includes(result.status)) return conflict();
  } else if (kind!=='QUALITY_BLOCKED' || !['BLOCKED','FAIL'].includes(result.status)) return ambiguous();

  const origins=new Set();
  for (const gate of Object.values(result.gates??{})) if (gate.status==='FAIL') origins.add(gate.origin);
  if (control) {
    if (!boundTo(job,control) || control.status!=='FAIL' || !gateNames.includes(control.name) ||
        !text(control.evidence)) return conflict();
    if (result.gates && result.gates[control.name]?.origin!==control.origin) return conflict();
    if (control.origin!=='TOOLING' && (!control.origin || fileOrigin(job,proof,control.file)!==control.origin))
      return conflict();
    origins.add(control.origin);
  }

  const blocking=f=>f?.priority===0 || f?.priority===1;
  const recorded=result.findings??[];
  const extra=(findings??[]).filter(f=>!recorded.some(entry=>same(entry,f)));
  if (extra.some(f=>!boundTo(job,f))) return conflict();
  const blockers=[...recorded,...extra].filter(blocking);
  if (phase==='VALIDATE' && blockers.some(f=>!boundTo(job,{...binding,...f}))) return conflict();
  for (const finding of blockers) {
    const source=fileOrigin(job,proof,finding.file_path);
    if (!source) return ambiguous();
    if (finding.origin && finding.origin!==source) return conflict();
    // Na revisão global o inventário contém também documentos. Exigir
    // identificação da implementação pelo consumidor que conferiu o grafo.
    if (sliceId==='global' && source==='CODIGO' && !origin && !finding.origin &&
        !control && !origins.size) return ambiguous();
    origins.add(source);
  }
  if (origins.size>1 || origin && origins.size && !origins.has(origin)) return conflict();
  if (origins.has('TOOLING')) return decision('TOOLING','tool','host-operator','repair','TOOL_REQUIRED');
  if (!control && !blockers.length) return ambiguous();
  if (origins.has('TESTE')) return decision('TESTE','invalid_test','test-author','request');
  if (origins.has('CODIGO') && (!proof || proof.assertion))
    return decision('CODIGO','assertion','implementer','request');
  return ambiguous();
}
