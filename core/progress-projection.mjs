import { createHmac } from 'node:crypto';
import { lstatSync, realpathSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { isDeepStrictEqual as same } from 'node:util';
import { digest } from './factory-config.mjs';
import { confirmedFailure } from './factory-recovery.mjs';
import { last } from './factory-scheduler.mjs';
import { view as waveView } from './factory-wave.mjs';
import { hash, id } from './routing-schema.mjs';
import { isPortableRunId } from './store.mjs';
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
  if ([3,4].includes(snapshot.value.routing?.version)) {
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
    summaries.set(result, { run, snapshot, value, version, root: value.root, runId: value.runId,
      integrity: value.integrity, stages: structuredClone(stages) });
    return result;
  }
  const result = projection(snapshot);
  confirmRouting(run, snapshot.version);
  return result;
}

// O vínculo privado acompanha apenas os objetos deste processo. Nem a raiz
// nem o identificador da demanda são parte do detalhe ou do resumo público.
const summaries = new WeakMap();
const confirmations = new WeakMap();
const unavailable = 'PROGRESS_UNAVAILABLE';

// A identidade física é independente do nome da pasta e do número da geração.
export function confirmProgressDirectory(path, identity) {
  if (typeof path !== 'string' || !isAbsolute(path) ||
      (process.platform === 'win32' && !/^[a-z]:\\/i.test(path)) ||
      !Array.isArray(identity) || identity.length !== 2 || realpathSync(path) !== path)
    throw Error(unavailable);
  const stat = lstatSync(path, { bigint: true });
  if (!stat.isDirectory() || !stat.ino ||
      String(stat.dev) !== identity[0] || String(stat.ino) !== identity[1])
    throw Error(unavailable);
}

export function progressEdition(run, snapshot) {
  return checkedEdition(run, snapshot).edition;
}

function checkedEdition(run, snapshot) {
  const { value, version } = snapshot;
  const { root, rootId, runId, routing, baseline, integrity } = value;
  if (![3,4].includes(routing.version) || routing.rule !== 2 || run.projectRoot !== root || run.runId !== runId ||
      !id(runId) || !isPortableRunId(runId) || value.generation !== version ||
      !hash(integrity) || !hash(routing.digest) || !hash(baseline.digest))
    throw Error(unavailable);

  // transitions exige a cadeia válida e a igualdade integral da ponta com snapshot,
  // inclusive se uma abertura posterior reutilizou o ID e o número da geração.
  if (!Number.isSafeInteger(version) || version < 1 || run.confirm(version) !== undefined)
    throw Error(unavailable);
  const chain = run.transitions(snapshot);
  const first = chain[0];
  const opening = first?.facts?.[0];
  if (chain.length !== version || first?.generation !== 1 || opening?.type !== 'open' ||
      opening.id !== 'open' || opening.source !== 'local' || !same(chain.at(-1), value.transition))
    throw Error(unavailable);
  confirmProgressDirectory(root, rootId);
  return { edition: digest([rootId, runId, routing.digest, baseline.digest, first]), chain };
}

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

function validForecast({ minMs, medianMs, maxMs, count }) {
  return Number.isSafeInteger(count) && count >= 5 && [minMs, medianMs, maxMs].every(Number.isFinite) &&
    minMs >= 0 && minMs <= medianMs && medianMs <= maxMs;
}

function forecastText(estimate) {
  if (!validForecast(estimate)) return;
  const { minMs, medianMs, maxMs, count } = estimate;
  const seconds = ms => (ms / 1000).toLocaleString('pt-BR') + ' s';
  return 'Estimativa ao vivo de tempo restante · mediana ' + seconds(medianMs) +
    ' (' + seconds(minMs) + ' a ' + seconds(maxMs) + ', ' + count + ' ciclos)';
}

const instructions = {
  answer: 'Responsável pelo requisito · responder (answer)',
  accept: 'Revisor independente · avaliar RED (accept)',
  promote: 'Operador · autorizar promoção (promote)',
  request: 'Bloqueio · coordenação avalia correção (request)',
  blocked: 'Bloqueio · coordenação reconcilia',
  'retry-absent': 'Ausência · coordenação avalia retry-absent',
  'wave resume': 'Coordenação · acompanhar (wave resume)',
  'wave next': 'Coordenação · avançar (wave next)',
  done: 'Entrega concluída',
};

function nextStep(value, { nextAction }, chain, block) {
  if (block === 'conflict') return 'Conflito · coordenação reconcilia a divergência e retoma (resume)';
  if (block === 'resume') return 'Bloqueio · coordenação reconcilia e retoma (resume)';
  if (value.refutation) return 'Prova refutada · coordenação deve reconciliar';
  if (nextAction === 'request' || nextAction === 'blocked') {
    if (value.waves.some(wave => wave.conflict)) return instructions.blocked;
    // A mesma tentativa vigente usada na pausa, com fatos da edição conferida.
    const job = value.jobs.find(j => !j.stale && (j.diagnostic || j.state === 'absent') &&
      last(value, j.routingKey, j.sliceId) === j);
    const decision = job && confirmedFailure(job, chain.flatMap(row => row.facts))?.classification;
    if (decision?.cause === 'tool' && decision.origin === 'TOOLING' && decision.pauseReason === 'TOOL_REQUIRED' &&
        decision.owner === 'host-operator' && decision.action === 'repair')
      return 'Bloqueio · operador do ambiente deve reparar a ferramenta';
    if (decision?.cause === 'ambiguous' && decision.origin === 'evidence' &&
        decision.pauseReason === 'EVIDENCE_REQUIRED' && decision.owner === 'requirements-reader' &&
        decision.action === 'clarify')
      return 'Bloqueio · leitor de requisitos deve esclarecer a evidência';
    if (decision?.action === 'request' && decision.pauseReason === null) {
      let role;
      if (decision.cause === 'assertion' && decision.origin === 'CODIGO' && decision.owner === 'implementer')
        role = 'GREEN';
      if (decision.cause === 'invalid_test' && decision.origin === 'TESTE' && decision.owner === 'test-author')
        role = 'RED';
      if (role) return nextAction === 'request' && !value.finished
        ? 'Bloqueio · coordenação avalia request para ' + role
        : 'Bloqueio · ' + role + ' · coordenação reconcilia';
    }
  }
  if (value.phase === 'promotion' && value.pending.length)
    return 'Transferência pendente · operador retoma (wave resume)';
  if (nextAction === 'wave resume' && value.pending.some(p => p.kind === 'file'))
    return 'Arquivos pendentes · coordenação reconcilia';
  return instructions[nextAction];
}

function activities(graph, byId, stages, aliases) {
  const items = [], counts = new Map();
  function add(text, group) {
    items.push(text);
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  function job(label, status) {
    if (status === 'active') add(label + ' ativa', 'ativas');
    else if (status === 'uncertain') add(label + ' incerta', 'incertas');
    else if (status === 'absent') add(label + ' ausente', 'ausentes');
    else if (status === 'failed' || status === 'invalid') add(label + ' falhou', 'falhas');
    else add(label + ' em espera', 'em espera');
  }
  for (const key of routingStageKeys) {
    const status = stages[key];
    if (['active', 'uncertain', 'absent', 'failed'].includes(status)) job(key, status);
  }
  for (const { id, dependsOn } of graph) {
    const name = aliases.get(id);
    const { state } = byId.get(id);
    if (state === 'red' || state === 'green') {
      const key = state.toUpperCase();
      job(name + ' ' + key, stages[key][id]);
      continue;
    }
    const waiting = dependsOn.filter(d => byId.get(d).state !== 'integrated');
    if (waiting.length) {
      add(name + ' aguarda ' + waiting.map(d => aliases.get(d)).join('/'), 'espera por dependências');
    } else if (state === 'blocked') add(name + ' bloqueada', 'bloqueadas');
    else if (state === 'integrated') add(name + ' integrada', 'integradas');
    else add(name + ' ' + (Object.hasOwn(rows, state) ? rows[state] : 'em espera'), 'em espera');
  }
  return { items, counts };
}

function shortDetail(value, current, stages, byId, aliases, estimate, step) {
  const { phase, occupied, capacity, remaining } = current;
  const { ceiling } = value.scheduler;
  const { items, counts } = activities(value.routing.graph, byId, stages, aliases);
  const metrics = occupied + '/' + capacity + ' vagas · teto ' + ceiling + ' · saldo ' + remaining;
  const { routing } = value;
  let forecast, compactForecast;
  if (estimate && !value.finished && !value.refutation && routing.kind === 'real' &&
      routing.dataClass && routing.dataClass !== 'synthetic' && routing.risk &&
      routing.parallelism?.workspace && validForecast(estimate) &&
      Number.isSafeInteger(estimate.minMs) && Number.isSafeInteger(estimate.maxMs)) {
    const { medianMs, minMs, maxMs, count } = estimate;
    const seconds = ms => String(ms / 1000).replace('.', ',');
    forecast = 'Estimativa ao vivo · mediana ' + seconds(medianMs) + ' s (' +
      seconds(minMs) + '–' + seconds(maxMs) + ' s, n=' + count + ')';
    const rounded = ms => String(Number((ms / 1000).toPrecision(3))).replace('.', ',');
    compactForecast = 'Estim. ao vivo med. ' + rounded(medianMs) + ' s (' +
      rounded(minMs) + '–' + rounded(maxMs) + ' s, n=' + count + ')';
  }

  // Reservar os campos de decisão antes de escolher a granularidade da lista.
  const line = (list, action = step, time = forecast, stats = metrics) =>
    [phases[phase], stats, list, action, time].filter(Boolean).join(' · ');
  const brief = step.replace(/ \([^)]+\)$/, '').replace('coordenação', 'coord.').replace('Coordenação', 'Coord.');
  const stats = metrics.replace(' vagas', '');
  const groups = [...counts].map(([name, n]) => name + ' ' + n).join(', ');
  for (const list of [items.join(', '), groups]) {
    const full = line(list);
    if (full.length <= 190) return full;
    const shorter = line(list, brief, compactForecast, stats);
    if (shorter.length <= 190) return shorter;
  }

  const n = key => counts.get(key) ?? 0;
  const compact = [n('ativas') + ' ativas', n('incertas') + ' incertas',
    n('em espera') + ' esperam', n('espera por dependências') + ' com dep.',
    (n('bloqueadas') + n('falhas') + n('ausentes')) + ' bloq.']
    .filter(label => !label.startsWith('0 ')).join(', ');
  const reduced = line(compact, brief, compactForecast, stats);
  if (reduced.length <= 190) return reduced;
  const minimum = line(compact, brief, '', stats);
  if (minimum.length > 190) throw Error(unavailable);
  return minimum;
}

export function factoryProjection(snapshot, summary, view, estimate, options) {
  const { value, version } = snapshot;
  const origin = summaries.get(summary);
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
  if (options !== undefined) {
    const { edition } = options;
    if (origin.snapshot !== snapshot || origin.integrity !== value.integrity ||
        !hash(edition) || !same(view, waveView(snapshot))) throw Error(unavailable);
    const checked = checkedEdition(origin.run, snapshot);
    if (checked.edition !== edition) throw Error(unavailable);
    const step = nextStep(value, view, checked.chain, options.block);
    const detail = shortDetail(value, view, origin.stages, byId, aliases, estimate, step);
    const result = Object.freeze({ generation, detail });
    confirmations.set(result, { ...origin, edition });
    return result;
  }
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
export function projectionGuard(view, root, runId, edition) {
  const origin = confirmations.get(view);
  if (!origin || origin.root !== root || origin.runId !== runId || origin.edition !== edition)
    throw Error(unavailable);
  const { run } = origin;
  if (run.projectRoot !== undefined && run.projectRoot !== root || run.runId !== undefined && run.runId !== runId)
    throw Error('PROGRESS_UNAVAILABLE');
  if (edition === undefined) return () => confirmRouting(run, view.generation);
  const { snapshot, integrity } = origin;
  return () => {
    if (snapshot.version !== view.generation || snapshot.value.integrity !== integrity ||
        snapshot.value.root !== root || snapshot.value.runId !== runId ||
        progressEdition(run, snapshot) !== edition) throw Error(unavailable);
  };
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
