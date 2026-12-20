import { checkRoutingChain } from './routing-chain.mjs';
import { routingAttempts } from './routing-attempt.mjs';
import { routingError, routingErrorCode } from './routing-authority.mjs';
import { id } from './routing-schema.mjs';

const bindingFields = ['adapter', 'authority', 'hostId', 'workspaceId', 'cwd', 'runId', 'assignmentId',
  'correlation', 'revision', 'routingKey', 'attempt', 'executionAttempt'];

export const absenceBinding = job => Object.fromEntries(bindingFields.map(field => [field, job[field]]));

function exactData(value, expected) {
  if (!value || typeof value !== 'object' || ![null, Object.prototype].includes(Object.getPrototypeOf(value)) ||
      Reflect.ownKeys(value).length !== Object.keys(expected).length) return false;
  return Object.entries(expected).every(([field, expectedValue]) => {
    const property = Object.getOwnPropertyDescriptor(value, field);
    return property && Object.hasOwn(property, 'value') && property.value === expectedValue;
  });
}

export function confirmRouting(run, version) {
  try {
    if (!Number.isSafeInteger(version) || version < 1 || run.confirm(version) !== undefined) throw Error();
  } catch (error) {
    if (routingErrorCode(error) === 'ROUTING_CHECKPOINT_INVALID') throw error;
    throw routingError('ROUTING_RESERVATION_CONFLICT');
  }
}

const eligible = job => job.executionId === undefined && job.executionProof === undefined &&
  job.error !== 'Conflicting terminal results' && id(job.correlation);

function settledStartMatches(job) {
  const marker = Object.getOwnPropertyDescriptor(job, 'startSettled');
  return exactData(marker?.value, { correlation: job.correlation });
}

export const hasSettledStart = job => job.state === 'unknown' && eligible(job) && settledStartMatches(job);

export function definitiveAbsence(job, value) {
  const binding = absenceBinding(job);
  if (!bindingFields.slice(0, -2).every(field => typeof binding[field] === 'string' && binding[field]) ||
      !Number.isSafeInteger(binding.attempt) || binding.attempt < 0 ||
      !Number.isSafeInteger(binding.executionAttempt)) return;
  const proof = { kind: 'definitive-absence', submissionEnded: true, executionId: null, ...binding };
  if (exactData(value, proof)) return proof;
}

export function validAbsence(job) {
  if (job.state !== 'absent' || !eligible(job)) return false;
  return Object.hasOwn(job, 'startSettled')
    ? settledStartMatches(job) && Boolean(definitiveAbsence(job, job.absenceProof))
    : exactData(job.absenceProof, { kind: 'not-invoked', correlation: job.correlation });
}

export function checkAbsence(value, job, code, options) {
  const history = routingAttempts(value, job, !options?.current);
  if (job.state !== 'absent' || !eligible(job)) throw routingError(code);
  checkRoutingChain(value, history, job, code, options);
}

export function confirmAbsence(run, { value, version }, job, code, options) {
  checkAbsence(value, job, code, options);
  confirmRouting(run, version);
}
