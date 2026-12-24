import { createHmac } from 'node:crypto';
import { checkAbsence, confirmRouting } from './routing-absence.mjs';
import { routingAttempts } from './routing-attempt.mjs';
import { matchesStageOrigin } from './routing-origin.mjs';
import { assignments } from './routing-policy.mjs';
import { settled, terminal } from './routing-transition.mjs';

export const routingStageKeys = Object.freeze(Object.keys(assignments));
export const latestStageJob = (state, key) => state.jobs.findLast(job => job.routingKey === key);

// The caller confirms the snapshot once after all local proof checks.
export function projectedJobStatus(value, job) {
  if (!job) return 'pending';
  if (!matchesStageOrigin(value, job)) return 'unconfirmed';
  if (job.state === 'intent' || job.state === 'unknown') return 'uncertain';
  if (job.executionProof?.invalidated === true || (terminal(job) && settled(job))) return 'invalid';
  switch (job.state) {
    case 'active':
    case 'completed':
    case 'failed': return job.state;
    case 'absent':
      try {
        checkAbsence(value, job, 'ROUTING_COLLECTION_INCONCLUSIVE');
        return 'absent';
      } catch { return 'unconfirmed'; }
    default: return 'unconfirmed';
  }
}

function projection(snapshot) {
  const { value, version } = snapshot;
  const stages = Object.fromEntries(routingStageKeys.map(key =>
    [key, projectedJobStatus(value, latestStageJob(value, key))]));
  return { version: 1, revision: version, stages, promotion: value.delivery ? 'recorded' : 'pending' };
}

export function confirmedSummary(run, snapshot) {
  if (snapshot.value.routing?.version===3) {
    const {value,version}=snapshot;
    const stages=Object.fromEntries(routingStageKeys.map(key=>
      [key,['RED','GREEN'].includes(key)?Object.create(null):'pending']));
    for (const {assignment,sliceId} of value.routing.eligibility) {
      const job=value.jobs.findLast(j=>j.routingKey===assignment && j.sliceId===sliceId);
      const status=!job?'pending':job.stale||job.refuted?'invalid':
        ['intent','unknown'].includes(job.state)?'uncertain':job.state;
      if (sliceId==='global') stages[assignment]=status;
      else stages[assignment][sliceId]=status;
    }
    confirmRouting(run,version);
    const result = {version:1,revision:version,stages,promotion:value.delivery?'recorded':'pending'};
    confirmations.set(result, { run, value, version, root: value.root, runId: value.runId });
    return result;
  }
  const result = projection(snapshot);
  confirmRouting(run, snapshot.version);
  return result;
}

// O vínculo privado acompanha apenas os objetos deste processo. Nem a raiz
// nem o identificador da demanda são parte do detalhe ou do resumo público.
const confirmations = new WeakMap();

const phases = {
  preparation: 'Preparação', implementation: 'Implementação', integration: 'Integração',
  review: 'Revisão', validation: 'Validação', promotion: 'Promoção', closed: 'Encerrada',
};
const actions = {
  answer: 'Decisão de requisito · responsável pelo requisito deve responder (answer)',
  accept: 'Decisão RED · revisor independente deve avaliar (accept)',
  promote: 'Decisão de promoção · responsável deve autorizar a entrega local (promote)',
  request: 'Bloqueio · coordenação deve avaliar correção (request)',
  blocked: 'Bloqueio · coordenação deve reconciliar',
  'retry-absent': 'Ausência comprovada · coordenação deve avaliar repetição (retry-absent)',
  'wave resume': 'Coordenação deve acompanhar a pendência (wave resume)',
  'wave next': 'Coordenação pode avaliar o avanço (wave next)',
  done: 'Entrega local concluída',
};
const rows = {
  ready: 'pronta', waiting: 'em espera', redReview: 'aguarda decisão RED',
  proved: 'aguarda integração', integrated: 'integrada', stale: 'aguarda revalidação',
  blocked: 'bloqueada',
};
const jobs = {
  active: 'em execução', uncertain: 'em reconciliação', absent: 'com ausência comprovada',
  failed: 'com falha', completed: 'aguarda conferência', invalid: 'com prova inválida', pending: 'em espera',
};
const failures = new Set(['PROOF_FAILED', 'QUALITY_BLOCKED', 'EXECUTION_FAILED', 'PROPOSAL_INVALID',
  'INTEGRATION_CONFLICT', 'BLOCKED', 'ACCESS_UNAVAILABLE']);

function alias(index) {
  let result = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    result = String.fromCharCode(65 + (n - 1) % 26) + result;
  return result;
}

function sliceDetail(row, stages, dependencies, aliases) {
  const { id, state, reason } = row;
  const name = aliases.get(id);
  const key = state === 'red' ? 'RED' : state === 'green' ? 'GREEN' : null;
  if (key) {
    const status = stages[key][id] ?? 'pending';
    return name + ' ' + key + ' ' + (Object.hasOwn(jobs, status) ? jobs[status] : 'em conferência');
  }
  const waiting = dependencies.map(id => aliases.get(id));
  if (waiting.length) return name + ' aguarda ' + waiting.join(', ');
  const detail = Object.hasOwn(rows, state) ? rows[state] : 'em conferência';
  return name + ' ' + detail + (failures.has(reason) ? ' (' + reason + ')' : '');
}

function forecastText({ minMs, medianMs, maxMs, count }) {
  if (!Number.isSafeInteger(count) || count < 5 || ![minMs, medianMs, maxMs].every(Number.isFinite) ||
      minMs < 0 || minMs > medianMs || medianMs > maxMs) return;
  const seconds = ms => (ms / 1000).toLocaleString('pt-BR') + ' s';
  return 'Estimativa ao vivo de tempo restante · mediana ' + seconds(medianMs) +
    ' (' + seconds(minMs) + ' a ' + seconds(maxMs) + ', ' + count + ' ciclos)';
}

export function factoryProjection({ value, version }, summary, view, estimate) {
  const origin = confirmations.get(summary);
  const { generation, phase, nextAction, slices, capacity, occupied, remaining } = view;
  const { ceiling } = value.scheduler;
  if (origin?.value !== value || origin.version !== version || summary.revision !== version ||
      generation !== version || value.transition?.generation !== version ||
      origin.root !== value.root || origin.runId !== value.runId ||
      view.runId !== value.runId || phase !== value.phase || !Object.hasOwn(phases, phase) ||
      !Object.hasOwn(actions, nextAction) || ![capacity, occupied, remaining, ceiling].every(Number.isSafeInteger))
    throw Error('PROGRESS_UNAVAILABLE');

  const { stages } = summary;
  const graph = value.routing.graph;
  const aliases = new Map(graph.map(({ id }, i) => [id, alias(i)]));
  const byId = new Map(slices.map(row => [row.id, row]));
  const parts = [phases[phase]];
  for (const key of routingStageKeys) {
    const status = stages[key];
    if (['active', 'uncertain', 'absent', 'failed'].includes(status)) parts.push(key + ' ' + jobs[status]);
  }
  for (const { id, dependsOn } of graph) {
    const waiting = dependsOn.filter(d => byId.get(d).state !== 'integrated');
    parts.push(sliceDetail(byId.get(id), stages, waiting, aliases));
  }
  parts.push(occupied + '/' + capacity + ' vagas', 'teto ' + ceiling, 'saldo ' + remaining);
  for (const code of new Set(view.pending.map(p => p.reason))) if (failures.has(code)) parts.push(code);
  if (value.refutation) parts.push('Prova refutada');
  if (value.pending.some(p => p.kind === 'file')) parts.push('Lote de arquivos pendente');
  parts.push(actions[nextAction]);
  const forecast = estimate && !value.finished && !value.refutation && value.routing.kind === 'real' &&
    value.routing.dataClass !== 'synthetic' && forecastText(estimate);
  if (forecast) parts.push(forecast);
  const result = Object.freeze({ generation, detail: parts.join(' · ') });
  confirmations.set(result, { run: origin.run, root: origin.root, runId: origin.runId });
  return result;
}

// Reconfirmar depois da leitura assíncrona do destino e antes da substituição.
export function projectionGuard(view, root, runId) {
  const origin = confirmations.get(view);
  if (!origin || origin.root !== root || origin.runId !== runId) throw Error('PROGRESS_UNAVAILABLE');
  const { run } = origin;
  if (run.projectRoot !== undefined && run.projectRoot !== root || run.runId !== undefined && run.runId !== runId)
    throw Error('PROGRESS_UNAVAILABLE');
  return () => confirmRouting(run, view.generation);
}

export function progressPublisher(progress) {
  const { scopeKey, destination } = progress ?? {};
  if (!(scopeKey instanceof Uint8Array) || scopeKey.byteLength !== 32 ||
      typeof destination?.upsert !== 'function') return;
  const secret = Buffer.from(scopeKey);
  const hmac = input => createHmac('sha256', secret).update(input).digest('hex');
  const runKey = hmac('fabrica-progress-run-v1');

  return (run, previous, saved) => {
    try {
      const before = previous.version && projection(previous);
      const result = projection(saved);
      let transition;
      if (!before) transition = 'opened';
      else if (before.promotion === 'pending' && result.promotion === 'recorded') transition = 'promoted';
      else if (routingStageKeys.some(key => {
        const prior = latestStageJob(previous.value, key);
        const next = latestStageJob(saved.value, key);
        if (before.stages[key] !== result.stages[key]) return true;
        if (!next || prior?.assignmentId === next.assignmentId || !matchesStageOrigin(saved.value, next))
          return false;
        const history = routingAttempts(saved.value, next);
        return history.at(-1) === next && history.at(-2)?.assignmentId === prior?.assignmentId;
      })) transition = 'stage-changed';
      if (!transition) return;
      confirmRouting(run, saved.version);
      const key = hmac(JSON.stringify(['fabrica-progress-event-v1', runKey, transition, result.revision]));
      Promise.resolve(destination.upsert({ ...result, runKey, key, transition })).catch(() => {});
    } catch { /* Projection is optional and independent of checkpoint decisions. */ }
  };
}
