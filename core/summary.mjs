import { hasPlanningProof, planningSteps } from './planning.mjs';

const pending = job => ['intent', 'active', 'unknown'].includes(job.state);

function nextAction(state, jobs, blockers) {
  const open = jobs.filter(pending);
  if (open.length) return 'Reconciliar sem reenviar as atribuições ' + open.map(j => j.assignmentId).join(', ');
  if (blockers.length) return 'Resolver os bloqueios antes de avançar.';
  if (state.delivery) return 'Conferir a revisão atual com status antes de usar a entrega registrada.';
  if (state.alignment?.route==='full') {
    const step=planningSteps.find(id=>!jobs.some(job=>job.assignmentId===id && hasPlanningProof(state,job)));
    if (step) return 'Verificar a preparação documental da etapa '+step;
  }
  for (const phase of ['RED', 'GREEN']) {
    if (state[phase.toLowerCase()]) continue;
    const last = jobs.findLast(job => job.phase === phase);
    return last?.state === 'completed' ? 'Conferir a prova e decidir sobre ' + phase : 'Preparar ' + phase;
  }
  if (!state.integration?.revision) return 'Integrar o resultado da fatia.';
  const missing = state.integration.expected?.filter(id => !jobs.some(job => job.assignmentId === id));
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
    if (executionId) observations.set(executionId, {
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
    incidents.set(executionId ?? assignmentId, {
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
