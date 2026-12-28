import { isDeepStrictEqual } from 'node:util';
import { correlatedProof, hasExecutionProof } from './execution-identity.mjs';
import { routingError } from './routing-authority.mjs';

export const terminal = job => ['completed', 'failed'].includes(job.state);
const conflict = 'Conflicting terminal results';
export const settled = job => job.state === 'absent' || job.error === conflict;
export const inconclusiveError = () => routingError('ROUTING_COLLECTION_INCONCLUSIVE');

const intentFields = ['adapter', 'authority', 'runId', 'assignmentId', 'correlation', 'hostId',
  'workspaceId', 'cwd', 'routingKey', 'taskId', 'revision', 'choice', 'writes', 'base', 'attempt'];

function invalidate(job) {
  if (job.executionProof) job.executionProof = { ...job.executionProof, invalidated: true };
}

function inconclusive(job, contradictory) {
  if (contradictory) invalidate(job);
  if (!terminal(job)) Object.assign(job, { state: 'unknown', reason: 'Cannot verify execution' });
  return { job, reject: terminal(job) };
}

export function routingTransition(value, current, initial, original, stable, evidence, digest, guarded) {
  const { observation, confirmedId, contradictory } = evidence;
  if (!current || value.root !== initial.root || value.runId !== initial.runId ||
      intentFields.some(field => !isDeepStrictEqual(current[field], original[field])) ||
      (current.executionId !== original.executionId &&
        (original.executionId !== undefined || current.executionId !== confirmedId))) {
    throw inconclusiveError();
  }
  if (settled(original) &&
      (original.state === 'absent' ? current.state !== 'absent' : current.error !== conflict)) {
    throw inconclusiveError();
  }
  if (settled(current)) return { job: current };

  // Recheck an unchanged reservation for a concurrent confirmation of the refuted ID.
  if (contradictory && confirmedId !== undefined && current.executionId === undefined &&
      original.state === 'unknown' && Object.hasOwn(original, 'startSettled')) {
    return { job: current, reject: true, confirm: true };
  }

  const job = structuredClone(current);
  if (contradictory) return inconclusive(job, true);
  if (!observation) {
    if (!stable || terminal(current)) throw inconclusiveError();
    return inconclusive(job, false);
  }
  if (terminal(current) && !digest) throw inconclusiveError();

  job.executionId = confirmedId;
  const candidateState = { ...value, jobs: value.jobs.map(entry => entry === current ? job : entry) };
  const factory = [3,4].includes(value.routing?.version);
  const proof = correlatedProof(factory ? { ...candidateState, root: job.cwd } : candidateState, job);
  const repeat = terminal(current) && Boolean(current.responseDigest);
  // A competing terminal result remains definitive even after invalidation wins the CAS.
  if (proof && repeat && (current.responseDigest !== digest ||
      factory && (current.observedState ?? current.state) !== observation.state)) {
    Object.assign(job, { valid: false, error: conflict, conflictDigest: digest });
    invalidate(job);
    return { job };
  }
  if (!stable) throw inconclusiveError();
  if (!proof) return inconclusive(structuredClone(current), true);

  if (guarded === undefined) return { guardJob: job };
  if (guarded === null || (repeat && (!current.output || current.output !== guarded.output))) {
    return { job: current, reject: true, confirm: true };
  }
  if (!repeat) {
    return { job: { ...guarded, executionProof: proof } };
  }

  if (!current.valid) return { job: current };
  if (!guarded.valid) return { job: { ...current, valid: false, error: guarded.error } };
  if (hasExecutionProof(value, current)) return { job: current };
  return { job: { ...current, executionProof: proof } };
}
