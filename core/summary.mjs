import { hasPlanningProof, planningSteps } from './planning.mjs';
import { executionKey, hasExecutionProof, routedJob } from './execution-identity.mjs';
import { lastAssignment } from './routing-history.mjs';

const pending = job => ['intent', 'active', 'unknown'].includes(job.state);

function nextAction(state, jobs, blockers) {
  const open = jobs.filter(pending);
  if (open.length) return 'Reconciliar sem reenviar as atribuições ' + open.map(j => j.assignmentId).join(', ');
  if (blockers.length) return 'Resolver os bloqueios antes de avançar.';
  if (state.delivery) return 'Conferir a revisão atual com status antes de usar a entrega registrada.';
  if (state.alignment?.route==='full') {
    const step=planningSteps.find(id=>!hasPlanningProof(state,lastAssignment(state,id,id)));
    if (step) return 'Verificar a preparação documental da etapa '+step;
  }
  for (const phase of ['RED', 'GREEN']) {
    if (state[phase.toLowerCase()]) continue;
    const last = jobs.findLast(job => job.phase === phase);
    return last?.state === 'completed' ? 'Conferir a prova e decidir sobre ' + phase : 'Preparar ' + phase;
  }
  if (!state.integration?.revision) return 'Integrar o resultado da fatia.';
  const missing = state.integration.expected?.filter(id => !lastAssignment(state,id.toLowerCase(),id));
  if (missing?.length) return 'Conferir pré-condições e preparar a atribuição ' + missing[0];
  if (!jobs.some(job => job.phase === 'VALIDATE')) return 'Conferir ambos os eixos de revisão e solicitar validação.';
  return 'Conferir a validação e a revisão atual antes da promoção.';
}

// Read-only projection of one checkpoint. A recorded delivery can be stale.
export function summary(state, now = new Date()) {
  const { runId, started, finished = null, integration, delivery = null } = state;
  const elapsed = new Date(finished ?? now) - new Date(started);
  const durationMs = Number.isFinite(elapsed) && elapsed >= 0 ? elapsed : null;
  const jobs = [...new Map(state.jobs.map(job => [job.assignmentId, job])).values()];
  const observations = new Map();
  const incidents = new Map();
  const blockers = [...(state.alignment?.questions ?? [])];
  const tasks = state.tasks.map(({ taskId }) => {
    const progress = state.progress.find(p => p.taskId === taskId);
    if (progress?.blocked) blockers.push(taskId + ' atingiu o limite de tentativas');
    return { taskId, attempt: progress?.attempt ?? 0, reentryIds: progress?.reentryIds ?? [] };
  });
  const rework = tasks.flatMap(({ taskId, reentryIds }) => reentryIds.map(reentryId => ({
    taskId, reentryId,
    reason: jobs.find(job => job.taskId === taskId && job.reentryId === reentryId)?.retryReason ?? null,
  })));

  for (const job of jobs) {
    const { executionId, assignmentId, observed, result } = job;
    // Each usage reading belongs to a single execution. Partial readings cannot prove a total cost.
    const identity = routedJob(job) ? executionKey(job) : executionId;
    if (identity && hasExecutionProof(state, job)) observations.set(identity, {
      executionId, assignmentId, provider: observed?.provider ?? null,
      observation: observed?.usage ?? null,
    });
    if (job.state === 'unknown' || job.state === 'intent') {
      blockers.push(assignmentId + ' sem confirmação de execução');
    }
    const missingDocs = job.phase==='SDD' && job.state==='completed' && !hasPlanningProof(state,job);
    const rejected = missingDocs || ['INCOMPLETE','BLOCKED', 'FAIL', 'FAILED'].includes(result?.status) ||
      (Array.isArray(result?.findings) && result.findings.some(finding => [0, 1].includes(finding?.priority))) ||
      Object.values(result?.gates ?? {}).some(gate => gate?.status === 'FAIL');
    if (job.state !== 'failed' && !job.error && job.valid !== false && !rejected) continue;
    const cause = job.error ?? job.reason ?? (missingDocs ? 'Prova documental incompleta' : result?.evidence ?? job.state);
    incidents.set(identity ?? assignmentId, {
      assignmentId, executionId: executionId ?? null, cause, impact: job.phase + ' sem aprovação',
    });
    if (!jobs.some(other => other.taskId === job.taskId && other.reentryId === assignmentId)) {
      blockers.push(assignmentId + ' — ' + cause);
    }
  }
  if (integration?.status === 'FAIL') {
    const cause = integration.reason ?? 'Falha na integração';
    incidents.set('integration:' + integration.attempt, { cause, impact: 'Entrega bloqueada' });
    blockers.push(cause);
  }

  const handoff = {
    tasks, blockers, nextAction: nextAction(state, jobs, blockers),
    jobs: jobs.map(job => ({
      taskId: job.taskId, phase: job.phase, attempt: job.attempt, role: job.role, axis: job.axis,
      assignmentId: job.assignmentId, executionId: job.executionId ?? null,
      executionAttempt: job.executionAttempt, revision: job.revision, output: job.output ?? null,
      state: job.state, valid: job.valid ?? null, result: job.result ?? null,
    })),
  };
  return structuredClone({
    runId, started, finished, integration, delivery, handoff,
    metrics: { durationMs, agents: observations.size, rework,
      failures: [...incidents.values()], usage: [...observations.values()] },
  });
}

function check(condition) {
  if (!condition) throw Error('Entrada inválida para o balanço.');
}

function instant(value) {
  check(typeof value === 'string' &&
    /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value));
  // Validate the local calendar day before applying the supplied offset.
  const day = value.slice(0, 10);
  const ms = Date.parse(value);
  check(Number.isFinite(ms) && new Date(day).toISOString().slice(0, 10) === day);
  return ms;
}

function elapsed(start, end) {
  if (start == null || end == null) return null;
  check(start <= end);
  return end - start;
}

function count(value) {
  if (value == null) return null;
  check(Number.isSafeInteger(value) && value >= 0);
  return value;
}

function reworkCount(metrics) {
  if (metrics == null) return null;
  check(typeof metrics === 'object' && !Array.isArray(metrics));
  if (metrics.rework == null) return null;
  check(Array.isArray(metrics.rework));
  const pairs = new Set();
  let partial = false;
  for (const item of metrics.rework) {
    check(item !== null && typeof item === 'object' && !Array.isArray(item));
    const fields = [item.taskId, item.reentryId, item.reason];
    check(fields.every(value => value == null || typeof value === 'string'));
    if (fields.some(value => !value?.trim())) {
      partial = true;
      continue;
    }
    pairs.add(JSON.stringify([item.taskId, item.reentryId]));
  }
  return partial ? null : pairs.size;
}

function checkAliases(...aliases) {
  for (const alias of aliases) {
    check(typeof alias === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(alias));
  }
}

// A exportação cobre a execução inteira até o corte confirmado, inclusive em andamento.
export function balanceMetadata(metadata, { started, cutoff }) {
  const keys = ['from', 'to', 'target', 'source', 'observer', 'runId'];
  check(metadata && typeof metadata === 'object' && !Array.isArray(metadata) &&
    keys.every(key => Object.hasOwn(metadata, key)) &&
    Object.keys(metadata).every(key => keys.includes(key) || key === 'kind'));
  const { from, to, target, source, observer, runId } = metadata;
  checkAliases(target, runId, source, observer);
  check(!Object.hasOwn(metadata, 'kind') || ['real', 'drill'].includes(metadata.kind));
  const begin = instant(started), end = instant(cutoff);
  check(instant(from) <= begin && begin <= end && end <= instant(to));
  return metadata;
}

function project(record, start, end) {
  const { target, source, observer, kind, summary, incident } = record;
  const runId = summary?.runId;
  checkAliases(target, runId, source, observer);
  check(kind === 'real' || kind === 'drill');
  const periods = [record.opened, record.accepted, summary.started, summary.finished]
    .map(value => value == null ? null : instant(value));
  check(periods.every(ms => ms == null || ms <= end));
  const [opened, accepted, started, finished] = periods;
  check(record.defects == null || accepted != null);

  let recoveryMs = null;
  if (incident === 'none') recoveryMs = 'NA';
  else if (incident != null) {
    const failed = instant(incident.failed);
    const restored = incident.restored == null ? null : instant(incident.restored);
    check(start <= failed && failed <= end);
    recoveryMs = restored == null || restored > end ? 'PENDING' : elapsed(failed, restored);
    periods.push(failed, restored);
  }

  const row = { target, runId, source, observer, deliveryMs: elapsed(opened, accepted),
    localMs: elapsed(started, finished), interventions: count(record.interventions),
    rework: reworkCount(summary.metrics), defects: count(record.defects), recoveryMs };
  // Equal durations can hide conflicting periods. Keep endpoints private.
  return { row, fingerprint: JSON.stringify([kind, periods, row]) };
}

// Pure projection of explicitly supplied observations, in first-seen order.
export function balance({ from, to, records }) {
  const start = instant(from), end = instant(to);
  check(start <= end && Array.isArray(records) && records.length > 0);
  const real = [], drills = [], seen = new Map();
  for (const record of records) {
    const { row, fingerprint } = project(record, start, end);
    const key = JSON.stringify([row.target, row.runId]);
    if (seen.has(key)) {
      check(seen.get(key) === fingerprint);
      continue;
    }
    seen.set(key, fingerprint);
    (record.kind === 'real' ? real : drills).push(row);
  }

  const coverage = {};
  for (const name of ['deliveryMs', 'localMs', 'interventions', 'rework', 'defects', 'recoveryMs']) {
    const totals = { observed: 0, unknown: 0, na: 0, pending: 0 };
    for (const row of real) {
      const value = row[name];
      if (value === null) totals.unknown++;
      else if (value === 'NA') totals.na++;
      else if (value === 'PENDING') totals.pending++;
      else totals.observed++;
    }
    coverage[name] = totals;
  }
  return { from, to, real, drills, coverage };
}
