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
    return {version:1,revision:version,stages,promotion:value.delivery?'recorded':'pending'};
  }
  const result = projection(snapshot);
  confirmRouting(run, snapshot.version);
  return result;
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
