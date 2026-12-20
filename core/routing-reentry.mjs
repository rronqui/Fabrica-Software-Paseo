import { routingError } from './routing-authority.mjs';
import { routingAttempts } from './routing-attempt.mjs';
import { assertRoutingStageOpen } from './routing-dispatch.mjs';

export function routedReentry(state, taskId, key, reason, resume) {
  const last = state.jobs.findLast(job => job.routingKey === key);
  if (resume) return resume;
  if (!last || reason === undefined || last.state === 'absent') {
    assertRoutingStageOpen(state, taskId, key);
    return;
  }
  if (typeof reason !== 'string' || !reason.trim() || !['completed', 'failed'].includes(last.state))
    throw routingError('ROUTING_REQUEST_INVALID');
  routingAttempts(state, last);
  return last;
}

export const correctionFields = (job, reason) => !job ? {} :
  job.state === 'absent' ? (job.reentryId ? { retryReason: job.retryReason, reentryId: job.reentryId } : {}) :
    { retryReason: reason, reentryId: job.assignmentId };
