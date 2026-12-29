import { isDeepStrictEqual as same } from 'node:util';
import { balanceMetadata } from './summary.mjs';
import { ensure } from './factory-config.mjs';
import { hash } from './routing-schema.mjs';
import { blockingTarget, confirmedFailure, failureClass } from './factory-recovery.mjs';

const measure = (value, unit, source, coverage = value == null ? 'unknown' : 'complete') =>
  ({ value, unit, source, coverage });
const time = (value, coverage) => measure(value, 'ms', 'transitions', coverage);
const causes = new Set(['assertion', 'invalid_test', 'transient', 'tool']);
const usable = job => job?.executionId && !job.refuted && !job.executionProof?.invalidated;

// A cadeia já foi validada pelo armazenamento. A projeção não mistura pontas.
function history({ version, value }, transitions, view) {
  ensure(value.routing.rule === 2, 'ROUTING_RUN_INELIGIBLE');
  ensure(view.runId === value.runId && view.phase === value.phase && view.generation === version &&
    transitions.length === version && same(transitions.at(-1), value.transition), 'RECOVERY_REQUIRED');
  const unique = new Map(), withdrawn = new Set();
  let finishRow;
  let previous = -Infinity, reliable = true;
  for (const [i, row] of transitions.entries()) {
    ensure(row.generation === i + 1, 'RECOVERY_REQUIRED');
    const at = Date.parse(row.at);
    if (!(at >= previous)) reliable = false;
    previous = at;
    for (const fact of row.facts) {
      const key = JSON.stringify([fact.type, fact.id]);
      if (unique.has(key)) ensure(same(unique.get(key), fact), 'RECOVERY_REQUIRED');
      else unique.set(key, fact);
      if (fact.type === 'finish') finishRow ??= row;
      if (fact.type === 'refute') withdrawn.add(fact.refId);
    }
  }
  const facts = [...unique.values()];
  const confirmed = facts.filter(f => !withdrawn.has(f.id));
  const started = confirmed.find(f => f.type === 'open')?.at ?? null;
  const cutoff = value.transition.at;
  const finish = confirmed.find(f => f.type === 'finish')?.at;
  const finished = finish && Date.parse(finish) <= previous && Date.parse(finish) >= Date.parse(started)
    ? finish : null;
  reliable &&= Date.parse(started) <= previous && (!finish || !!finished);
  const window = { started, cutoff, finished: reliable ? finished : null };
  // A promoção pode terminar antes do registro que encerra a espera humana.
  const promotionResume = window.finished && finishRow.facts.find(f =>
    f.type === 'resume' && f.kind === 'human' && f.at === finishRow.at);
  return { facts, confirmed, withdrawn, window, reliable, promotionResume };
}

// Cada execução contribui no máximo uma vez em cada trecho. Um fim local
// confirma a coleta, sem prolongar a última amostra de atividade.
function intervals(history, jobs, start, stop) {
  const events = [], running = new Map(), waiting = new Map(), seen = new Set();
  let partial = false;
  function add(kind, a, b) {
    if (a < start || b > stop || !(a <= b)) { partial = true; return; }
    if (a === b) return;
    events.push({ at: a, kind, delta: 1 }, { at: b, kind, delta: -1 });
  }
  function close(id, end) {
    const span = running.get(id);
    running.delete(id);
    if (span?.executor != null && end >= span.executor) {
      add('active', span.executor, end);
    } else if (span) {
      partial = true;
      add('active', span.first, span.at);
    } else partial = true;
  }
  for (const fact of history.facts) {
    const { type, assignmentId, source, waitId, kind } = fact;
    const at = Date.parse(fact.at);
    const removed = history.withdrawn.has(fact.id);
    if (type === 'wait' || type === 'resume') {
      const prior = waiting.get(waitId);
      if (removed) partial = true;
      else if (type === 'wait') {
        if (!prior) waiting.set(waitId, { at, kind });
        continue;
      } else if (prior && prior.kind === kind) {
        const end = fact === history.promotionResume && at > stop ? stop : at;
        add(kind, prior.at, end);
      } else partial = true;
      waiting.delete(waitId);
      continue;
    }
    if (!['active', 'gap', 'end'].includes(type)) continue;
    const job = jobs.get(assignmentId);
    const prior = running.get(assignmentId);
    if (removed || type === 'gap' || !usable(job) || job.revision !== fact.revision ||
        !(at >= start && at <= stop) || prior && at < prior.at) {
      partial = true;
      close(assignmentId);
      continue;
    }
    if (type === 'end') {
      close(assignmentId, source === 'executor' ? at : undefined);
      continue;
    }
    const span = prior ?? { first: at };
    if (source === 'executor' && span.executor == null) {
      if (prior) {
        add('active', span.first, span.at);
        partial = true;
      }
      span.first = span.executor = at;
    }
    span.at = at;
    running.set(assignmentId, span);
    seen.add(assignmentId);
  }
  for (const id of running.keys()) close(id);
  for (const { at, kind } of waiting.values()) add(kind, at, stop);
  for (const job of jobs.values()) {
    if (job.executionId && !seen.has(job.assignmentId)) partial = true;
  }
  return { events, partial };
}

function durations(history, jobs) {
  const { window: { started, cutoff, finished }, reliable } = history;
  const start = Date.parse(started), stop = Date.parse(finished ?? cutoff);
  const observed = reliable ? stop - start : null;
  const { events, partial } = intervals(history, jobs, start, stop);
  const count = { active: 0, human: 0, operational: 0 };
  const totals = { active: 0, human: 0, operational: 0, unclassified: 0 };
  let last = start, effort = 0, peak = 0;
  function advance(at) {
    const kind = count.active ? 'active' : count.human ? 'human' :
      count.operational ? 'operational' : 'unclassified';
    totals[kind] += at - last;
    effort += count.active * (at - last);
    last = at;
  }
  for (const { at, kind, delta } of events.sort((a, b) => a.at - b.at || a.delta - b.delta)) {
    advance(at);
    count[kind] += delta;
    peak = Math.max(peak, count.active);
  }
  advance(stop);
  const coveredMs = reliable ? observed - totals.unclassified : null;
  const coverage = !reliable ? 'unknown' : partial || totals.unclassified ? 'partial' : 'complete';
  const metric = (value, unit = 'ms') => coveredMs === 0 && (partial || observed > 0)
    ? measure(null, unit, 'transitions') : measure(reliable ? value : null, unit, 'transitions', coverage);
  return {
    observedMs: time(observed),
    localMs: time(finished ? observed : null, !finished && reliable ? 'pending' : undefined),
    activeMs: metric(totals.active), effortMs: metric(effort), peak: metric(peak, 'executions'),
    average: { ...measure(coveredMs > 0 ? effort / coveredMs : null, 'executions',
      'transitions', coveredMs > 0 ? coverage : 'unknown'), coveredMs },
    humanMs: metric(totals.human), operationalMs: metric(totals.operational),
    unclassifiedMs: time(reliable ? totals.unclassified : null),
  };
}

// A cadeia já reproduziu o diagnóstico e a classificação na geração da
// falha. A correção posterior marca as provas anteriores como obsoletas.
function globalReason(state, link, facts) {
  const reasons = new Set();
  for (const job of state.jobs) {
    if (job.sliceId !== 'global' || job.revision !== link.revision ||
        job.diagnostic?.failureKind !== 'QUALITY_BLOCKED' ||
        !same(job.stale, { ...link, previousAssignmentId: job.assignmentId })) continue;
    const target = blockingTarget(state, job);
    const decision = confirmedFailure(job, facts)?.classification;
    if (!decision || target?.sliceId !== link.sliceId ||
        decision.cause !== (target.origin === 'TESTE' ? 'invalid_test' : 'assertion') ||
        !same(decision, failureClass(state, { ...job, stale: undefined }))) return null;
    reasons.add(decision.cause);
  }
  return reasons.size === 1 ? [...reasons][0] : null;
}

function reasonFor(state, jobs, origin, retries, facts) {
  if (!usable(origin) || !retries.length || retries.some(j => j.phase !== origin.phase ||
      j.retryReason?.diagnostic !== origin.diagnostic?.evidenceDigest)) return null;
  const link = origin.stale;
  if (!link) {
    const cause = confirmedFailure(origin, facts)?.classification.cause;
    return causes.has(cause) ? cause : null;
  }
  if (link.sliceId !== origin.sliceId || link.policyDigest !== state.routing.digest) return null;
  if (link.origin === 'request' && origin.valid && link.previousAssignmentId === origin.assignmentId)
    return globalReason(state, link, facts);

  // O RED aceito e o GREEN que falhou referem-se ao mesmo reparo da onda.
  const failed = jobs.get(link.assignmentId);
  if (!failed || !same(failed.stale, link) || failed.revision !== link.revision ||
      !state.waves.some(w => w.repairs?.some(repair => same(repair, link))) ||
      origin.assignmentId !== (origin.phase === 'RED' ? link.previousAssignmentId : link.assignmentId)) return null;
  const fact = confirmedFailure(failed, facts);
  return fact?.incidentId === link.incidentId && fact?.classification.cause === 'invalid_test'
    ? 'invalid_test' : null;
}

function corrections(state, jobs, facts) {
  if (!Array.isArray(state.progress)) return null;
  const tasks = new Map(), rows = [];
  for (const { taskId, reentryIds } of state.progress) {
    if (!Array.isArray(reentryIds)) return null;
    if (!tasks.has(taskId)) tasks.set(taskId, new Set());
    for (const id of reentryIds) tasks.get(taskId).add(id);
  }
  for (const [i, [taskId, ids]] of [...tasks].entries()) {
    for (const [j, id] of [...ids].entries()) {
      const origin = jobs.get(id);
      const retries = state.jobs.filter(job => job.taskId === taskId && job.reentryId === id);
      const reason = origin?.taskId === taskId ? reasonFor(state, jobs, origin, retries, facts) : null;
      rows.push({ taskId: 't' + (i + 1), reentryId: 'r' + (i + 1) + '_' + (j + 1), reason });
    }
  }
  if (!rows.length && state.jobs.some(j => j.taskId !== 'global' && j.reentryId)) return null;
  return rows;
}

function firstPass(state) {
  let numerator = 0, denominator = 0;
  for (const { id } of state.slices) {
    const attempts = state.jobs.filter(j => j.taskId === id && j.state !== 'absent' && !j.refuted);
    const first = attempts.find(j => j.routingKey === 'GREEN');
    if (first?.valid && first.proof && !first.attempt) {
      numerator++;
      denominator++;
    } else if (attempts.some(j => j.reentryId || j.processed && j.diagnostic)) denominator++;
  }
  const pending = state.slices.length - denominator;
  return { ...measure(denominator ? numerator / denominator : null, 'ratio', 'jobs',
    !denominator ? 'pending' : pending ? 'partial' : 'complete'), numerator, denominator, pending };
}

function recovery(history, failures, jobs) {
  const { confirmed, reliable, window } = history;
  const restored = new Map();
  for (const f of confirmed) {
    if (f.type !== 'restore' || !f.incidentId || restored.has(f.incidentId)) continue;
    const job = jobs.get(f.assignmentId);
    if (f.assignmentId && (!job?.valid || job.refuted || job.revision !== f.revision)) continue;
    restored.set(f.incidentId, f.at);
  }
  const incidents = [], seen = new Set();
  for (const { at: failed, incidentId } of failures) {
    if (!incidentId || seen.has(incidentId)) continue;
    seen.add(incidentId);
    const end = restored.get(incidentId);
    const valid = reliable && Date.parse(failed) >= Date.parse(window.started) &&
      Date.parse(failed) <= Date.parse(window.cutoff);
    const closed = valid && Date.parse(end) >= Date.parse(failed) && Date.parse(end) <= Date.parse(window.cutoff);
    incidents.push({ failed, restored: closed ? end : null,
      recoveryMs: time(closed ? Date.parse(end) - Date.parse(failed) : null,
        !valid || end && !closed ? 'unknown' : closed ? 'complete' : 'pending') });
  }
  const none = window.finished && reliable && !failures.length && !history.withdrawn.size &&
    [...jobs.values()].every(j => j.valid && !j.refuted);
  const recoveryMs = incidents.length === 1 ? incidents[0].recoveryMs :
    time(null, none ? 'na' : incidents.length ? 'partial' : 'unknown');
  return { incidents, recoveryMs };
}

function costOf(jobs) {
  const seen = new Set();
  let total = 0, currency;
  for (const job of jobs) {
    if (job.state === 'absent') continue;
    const cost = job.observed?.usage?.cost;
    if (!usable(job) || seen.has(job.executionId) || !Number.isFinite(cost?.amount) ||
        cost.amount < 0 || cost.coverage !== 'complete' || !cost.source ||
        typeof cost.currency !== 'string' || !/^[A-Z]{3}$/.test(cost.currency) || currency && currency !== cost.currency)
      return measure(null, 'currency', 'usage');
    currency = cost.currency;
    total += cost.amount;
    seen.add(job.executionId);
  }
  return measure(currency && Number.isFinite(total) ? total : null, currency ?? 'currency', 'usage');
}

function situation(view, facts) {
  if (view.nextAction === 'done') return 'delivered';
  if (facts.some(f => f.type === 'interrupt')) return 'interrupted';
  if (['blocked', 'request', 'retry-absent'].includes(view.nextAction)) return 'blocked';
  if (view.phase === 'promotion' && view.pending.some(p => p.kind === 'file') &&
      !view.pending.some(p => p.kind === 'attempt')) return 'waiting_decision';
  return view.nextAction === 'wave resume' ? 'waiting_execution' : 'waiting_decision';
}

// A classe de dados restringe a exportação sem entrar no JSON público.
const synthetic = Symbol('synthetic');

export function factoryReport(snapshot, transitions, view) {
  const state = snapshot.value;
  const historyAtTip = history(snapshot, transitions, view);
  const { confirmed, window } = historyAtTip;
  const jobs = new Map(state.jobs.map(job => [job.assignmentId, job]));
  // O esclarecimento nunca inicia outro incidente, mesmo se a falha original for retirada.
  const failures = confirmed.filter(f => f.type === 'failure' && !f.confirmation &&
    !jobs.get(f.assignmentId)?.refuted);
  // A prova conjunta pode falhar mesmo com todos os autores aprovados.
  if (state.finished) {
    for (const wave of state.waves) {
      if (wave.conflict) failures.push({ incidentId: 'integration-' + wave.id, at: state.finished });
    }
  }
  const { incidents, recoveryMs } = recovery(historyAtTip, failures, jobs);
  const rework = corrections(state, jobs, historyAtTip.facts);
  const interventions = confirmed.filter(f => f.type === 'decision' && f.unplanned === true &&
    !['accept', 'promote'].includes(f.action));
  const metrics = {
    ...durations(historyAtTip, jobs), firstPass: firstPass(state),
    rework: measure(rework?.length ?? null, 'pairs', 'progress',
      rework?.some(row => !row.reason) ? 'partial' : undefined),
    interventions: measure(interventions.length || null, 'decisions', 'transitions'),
    deliveryMs: measure(null, 'ms', 'external'), defects: measure(null, 'defects', 'external'),
    recoveryMs, cost: costOf(state.jobs),
  };
  const { runId, generation, phase, nextAction } = view;
  const pending = view.pending.map(({ kind, id, reason }) => ({ kind, id, reason }));
  const report = { version: 1, runId, generation, kind: state.routing.kind ?? null, phase,
    status: situation(view, state.transition.facts), pending, nextAction, window, metrics, rework, incidents };
  return Object.defineProperty(report, synthetic, { value: state.routing.dataClass === 'synthetic' });
}

export function exportF9(report, metadata) {
  const { window, incidents, metrics } = report;
  const { from, to, target, source, observer, runId, kind = report.kind } = balanceMetadata(metadata, window);
  ensure(['real', 'drill'].includes(kind) && (report.kind == null || kind === report.kind) &&
    (kind !== 'real' || report[synthetic] === false));
  const { started, finished } = window;
  const rework = report.rework?.map(({ taskId, reentryId, reason }) =>
    ({ taskId, reentryId, reason: causes.has(reason) ? reason : null })) ?? null;
  const record = { target, source, observer, kind, summary: { runId, started, finished, metrics: { rework } } };
  if (metrics.interventions.value != null) record.interventions = metrics.interventions.value;
  if (incidents.length === 1 && metrics.recoveryMs.coverage !== 'unknown') {
    const { failed, restored } = incidents[0];
    record.incident = { failed, restored };
  } else if (metrics.recoveryMs.coverage === 'na') record.incident = 'none';
  return { from, to, records: [record] };
}

// Apenas para o painel. A duração vem de dois marcos da mesma cadeia,
// independentemente das amostras de execução usadas no cálculo de atividade.
function remainingSample(cycle, phase, integrated) {
  const { value: s, version: generation, transitions } = cycle;
  if (s.phase !== 'closed' || !hash(s.delivery?.revision) || !s.finished || s.refutation ||
      s.pending.length || s.slices.some(row => row.state !== 'integrated') ||
      s.jobs.some(j => j.refuted || j.executionProof?.invalidated ||
        ['active', 'unknown', 'intent'].includes(j.state))) return;
  const { confirmed, withdrawn, window, reliable } = history(cycle, transitions,
    { runId: s.runId, phase: s.phase, generation });
  if (!reliable || withdrawn.size || window.finished !== s.finished) return;
  const entry = confirmed.find(f => f.type === 'phase' && f.phase === phase && f.integrated === integrated);
  const start = Date.parse(entry?.at), end = Date.parse(window.finished);
  if (Date.parse(window.started) <= start && start <= end) return end - start;
}

export function estimateRemaining({ value: current }, cycles) {
  const r = current.routing;
  if (current.finished || current.refutation || !current.root || !r.risk || !r.parallelism?.workspace ||
      ![3,4].includes(r.version) || r.rule !== 2 || r.kind !== 'real' ||
      !r.dataClass || r.dataClass === 'synthetic') return;
  const integrated = current.slices.filter(row => row.state === 'integrated').length;
  const samples = new Map();
  for (const cycle of cycles ?? []) {
    const s = cycle?.value, route = s?.routing;
    if (!s?.runId || s.runId === current.runId || s.root !== current.root ||
        !same(s.rootId, current.rootId) || route?.version !== r.version ||
        route.kind !== 'real' || !route.dataClass || route.dataClass === 'synthetic' ||
        route.rule !== r.rule || route.risk !== r.risk ||
        route.parallelism?.workspace !== r.parallelism.workspace ||
        s.slices?.length !== current.slices.length) continue;
    let ms;
    try {
      ms = remainingSample(cycle, current.phase, integrated);
    } catch {
      // Uma cadeia incompleta não comprova o tempo restante.
      ms = undefined;
    }
    if (samples.has(s.runId) && samples.get(s.runId) !== ms) ms = undefined;
    samples.set(s.runId, ms);
  }
  const times = [...samples.values()].filter(Number.isFinite).sort((a, b) => a - b);
  const count = times.length;
  if (count < 5) return;
  const medianMs = (times[Math.floor((count - 1) / 2)] + times[Math.floor(count / 2)]) / 2;
  return { medianMs, minMs: times[0], maxMs: times.at(-1), count };
}
