import { prepareStage, planningSteps } from './planning.mjs';
import { routingAttempts } from './routing-attempt.mjs';
import { confirmAbsence } from './routing-absence.mjs';
import { routingError } from './routing-authority.mjs';
import { isRouted, readRoutingCheckpoint } from './routing-config.mjs';
import { id } from './routing-schema.mjs';
import { changeStage } from './slice.mjs';
import { reviewStage, validationStage } from './wave.mjs';

export async function retryAbsent(run, adapter, assignmentId) {
  const snapshot = readRoutingCheckpoint(run, 'ROUTING_RESERVATION_CONFLICT');
  const state = snapshot.value;
  const matches = state?.jobs?.filter(job => job.assignmentId === assignmentId);
  if (!isRouted(state) || !id(assignmentId) || matches?.length !== 1)
    throw routingError('ROUTING_REQUEST_INVALID');
  const [job] = matches;
  const key = job.routingKey;
  routingAttempts(state, job);
  if (state.jobs.findLast(entry => entry.routingKey === key) !== job)
    throw routingError('ROUTING_STAGE_RESERVED');
  confirmAbsence(run, snapshot, job, 'ROUTING_STAGE_RESERVED', { current: true, reserve: true });
  if (planningSteps.includes(key)) return prepareStage(run, adapter, key, snapshot, job);
  if (key === 'RED' || key === 'GREEN') return changeStage(run, adapter, key, undefined, snapshot, job);
  if (key === 'review-technical' || key === 'review-requirements')
    return reviewStage(run, adapter, key.slice(7), job.fallbackReason, undefined, snapshot, job);
  if (key === 'validate') return validationStage(run, adapter, undefined, snapshot, job);
  throw routingError('ROUTING_REQUEST_INVALID');
}
