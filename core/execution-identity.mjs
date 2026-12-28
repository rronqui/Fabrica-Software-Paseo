import { isDeepStrictEqual } from 'node:util';
import { id } from './routing-schema.mjs';

export const nativeId = value => typeof value === 'string' && value.length > 0;
export const routedJob = job => job?.routingKey !== undefined;

export function executionKey({ adapter, authority, executionId }) {
  if (adapter !== 'paseo' || !id(authority) || !nativeId(executionId)) return null;
  return Buffer.from(JSON.stringify([adapter, authority, executionId]), 'utf8').toString('hex');
}

export function keyAvailable(state, current, key) {
  // Every recorded tuple occupies the identity, including jobs without a routing key.
  return Boolean(key) && !state.jobs.some(job => job !== current && executionKey(job) === key);
}

export function correlatedProof(state, job, identityJobs = state.jobs) {
  const { runId, assignmentId, correlation, hostId, workspaceId, cwd } = job;
  const key = executionKey(job);
  if (!routedJob(job) || runId !== state.runId || !nativeId(runId) || cwd !== state.root || !nativeId(cwd) ||
      ![assignmentId, correlation, hostId, workspaceId].every(id) ||
      identityJobs.some(other => other !== job &&
        (other.assignmentId === assignmentId || other.correlation === correlation)) ||
      !keyAvailable({ jobs: identityJobs }, job, key)) return null;
  return { kind: 'correlated-v1', key, runId, assignmentId, correlation, hostId, workspaceId, cwd };
}

// Legacy consumers keep their existing ID rules. Routed consumers require a durable observation.
export function hasExecutionProof(state, job, identityJobs = state.jobs) {
  if (!routedJob(job)) return !Object.hasOwn(state, 'routing');
  if ([3,4].includes(state.routing?.version) && (job.refuted || job.stale)) return false;
  // Independent reads of a checkpoint can return distinct objects for the same job.
  const matches = state.jobs.filter(current => current.assignmentId === job.assignmentId);
  if (matches.length !== 1 || !isDeepStrictEqual(matches[0], job)) return false;
  const [canonical] = matches;
  // Historical consumers resolve the binding in the prefix and check identity across the run.
  const expected = correlatedProof(state, canonical, identityJobs);
  const proof = canonical.executionProof;
  return Boolean(expected && proof && !Object.hasOwn(proof, 'invalidated') &&
    Object.entries(expected).every(([field, value]) => Object.hasOwn(proof, field) && proof[field] === value));
}
