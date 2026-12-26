import { loadAdapter } from '../adapters/registry.mjs';
import { reconcile } from './dispatch.mjs';
import { hasExecutionProof } from './execution-identity.mjs';
import { prepare, planningSteps } from './planning.mjs';
import { confirmedSummary, latestStageJob, projectedJobStatus, routingStageKeys } from './progress-projection.mjs';
import { confirmRouting } from './routing-absence.mjs';
import { routingError, routingErrorCode } from './routing-authority.mjs';
import { routingContext } from './routing-dispatch.mjs';
import { retryAbsent } from './routing-recovery.mjs';
import { id } from './routing-schema.mjs';
import { requestChange } from './slice.mjs';
import { integratedRevision, requestReview, requestValidation } from './wave.mjs';

const publicErrors = new Set([
  'IMPACT_STALE', 'IMPACT_INVALID', 'IMPACT_LIMIT', 'IMPACT_NOT_AVAILABLE',
  'ADAPTER_UNAVAILABLE', 'ROUTING_CHECKPOINT_INVALID', 'ROUTING_COLLECTION_INCONCLUSIVE',
  'ROUTING_CONTEXT_INVALID', 'ROUTING_DISPATCH_BLOCKED', 'ROUTING_DISPATCH_LIMIT',
  'ROUTING_EXECUTION_ATTEMPT_INVALID', 'ROUTING_IDENTITY_UNVERIFIED', 'ROUTING_LIVE_VETO',
  'ROUTING_NO_ELIGIBLE', 'ROUTING_REQUEST_INVALID', 'ROUTING_RESERVATION_CONFLICT',
  'ROUTING_RUN_INELIGIBLE', 'ROUTING_SCOPE_UNRESOLVED', 'ROUTING_STALE', 'ROUTING_STAGE_RESERVED',
  'ROUTING_START_UNCONFIRMED', 'ROUTING_EXACT_UNSATISFIED', 'ROUTING_CATALOG_FAILED',
]);
const axes = ['technical', 'requirements'];
const acceptsBoth = axis => axis === undefined || axis === 'both';
const verbs = ['prepare', 'request', 'collect', 'review', 'validate', 'retry-absent'];
export const routedLocalActions = ['answer', 'accept', 'integrate', 'promote', 'retro'];
export const routedPublicAction = action => verbs.includes(action) || routedLocalActions.includes(action) || action === 'summary';
export function publicRoutingError(error) {
  const code = routingErrorCode(error);
  return publicErrors.has(code) ? code : 'ROUTING_OPERATION_FAILED';
}

const invalid = () => routingError('ROUTING_REQUEST_INVALID');
const reason = value => Boolean(value?.trim()) && !value.startsWith('--');
const exactJob = (state, assignmentId) => state.jobs.find(job => job.assignmentId === assignmentId);

function admit(state, command, [arg, ...extra]) {
  if (!id(process.env.FABRICA_ROUTING_HOST_ID) || !id(process.env.FABRICA_ROUTING_DATA_CLASS))
    throw routingError('ROUTING_DISPATCH_BLOCKED');
  routingContext(state);
  const optionalReason = extra.length === 0 || (extra.length === 1 && reason(extra[0]));
  switch (command) {
    case 'prepare':
      if (!extra.length && planningSteps.includes(arg)) return arg;
      break;
    case 'request':
      if (optionalReason && ['RED', 'GREEN'].includes(arg)) return arg;
      break;
    case 'collect':
    case 'retry-absent': {
      const job = !extra.length && id(arg) && exactJob(state, arg);
      if (job && routingStageKeys.includes(job.routingKey)) return job.routingKey;
      break;
    }
    case 'review':
      if (acceptsBoth(arg) && optionalReason) return null;
      if (axes.includes(arg) && (optionalReason ||
          (extra.length === 2 && extra[0] === '--retry' && reason(extra[1])))) return 'review-' + arg;
      break;
    case 'validate':
      if (!extra.length && (arg === undefined || reason(arg))) return 'validate';
      break;
  }
  throw invalid();
}

function readCurrent(run) {
  try { return run.read(); }
  catch (error) {
    if (routingErrorCode(error) === 'ROUTING_CHECKPOINT_INVALID') throw error;
    throw routingError('ROUTING_RESERVATION_CONFLICT');
  }
}

function sameIntent(first, second) {
  return first && second && first.assignmentId === second.assignmentId && first.correlation === second.correlation;
}

function describe(value, job, { returned, previous, error = null }) {
  const projected = projectedJobStatus(value, job);
  const status = projected === 'active' && sameIntent(job, returned) &&
    returned.state === 'active' && !sameIntent(job, previous) ? 'submitted' : projected;
  if (!error && (status === 'unconfirmed' || status === 'invalid')) error = 'ROUTING_COLLECTION_INCONCLUSIVE';
  return { status, error };
}

async function reviewBoth(run, initial, fallback) {
  const revision = initial.value.integration.revision;
  const attempts = { technical: {}, requirements: {} };
  const lookup = (value, axis) => latestStageJob(value, 'review-' + axis);
  let staleAxis;
  let stop;
  function checkInventory(value, axis) {
    let current;
    try {
      current = integratedRevision(value);
    } catch { /* An unreadable inventory cannot confirm the candidate. */ }
    if (!revision || current !== revision) staleAxis ??= axis;
  }

  function checkCandidate(snapshot, axis) {
    checkInventory(snapshot.value, axis);
    staleAxis ??= axes.find(key => {
      const job = lookup(snapshot.value, key);
      return job && job.revision !== revision;
    });
    confirmRouting(run, snapshot.version);
  }

  for (const [index, axis] of axes.entries()) {
    const attempt = attempts[axis];
    try {
      const snapshot = readCurrent(run);
      attempt.previous = lookup(snapshot.value, axis);
      checkCandidate(snapshot, axis);
    } catch (caught) {
      stop = attempt.error = publicRoutingError(caught);
    }
    if (stop || staleAxis) break;
    if (!attempt.previous) {
      try {
        const adapter = await loadAdapter(initial.value);
        attempt.returned = await requestReview(run, adapter, axis, fallback, undefined, revision);
      } catch (caught) {
        attempt.error = publicRoutingError(caught);
        if (attempt.error === 'ROUTING_STALE') staleAxis ??= axis;
        if (attempt.error === 'ROUTING_RESERVATION_CONFLICT') stop = attempt.error;
      }
    }
    try {
      checkCandidate(readCurrent(run), axes[index + 1] ?? axis);
    } catch (caught) {
      stop = publicRoutingError(caught);
      attempt.error ??= stop;
    }
    if (stop || staleAxis) {
      if (stop && axes[index + 1]) attempts[axes[index + 1]].error = stop;
      break;
    }
  }

  const results = {};
  let finalError;
  try {
    const snapshot = readCurrent(run);
    for (const axis of axes) {
      const job = lookup(snapshot.value, axis);
      const result = describe(snapshot.value, job, attempts[axis]);
      if (result.status === 'completed' && (job.valid !== true || !hasExecutionProof(snapshot.value, job)))
        result.error ??= 'ROUTING_COLLECTION_INCONCLUSIVE';
      results[axis] = result;
    }
    checkCandidate(snapshot, axes.at(-1));
    // Recheck the same candidate around the store's confirmed observation point.
    checkInventory(snapshot.value, axes.at(-1));
  } catch (caught) {
    finalError = publicRoutingError(caught);
    for (const axis of axes) {
      results[axis] = {
        status: 'unconfirmed', error: attempts[axis].error ?? finalError,
      };
    }
  }
  const diagnostics = [];
  const entries = Object.values(results);
  if (staleAxis && !entries.some(result => result.error === 'ROUTING_STALE')) {
    const available = results[staleAxis].error ? entries.find(result => !result.error) : results[staleAxis];
    if (available) available.error = 'ROUTING_STALE';
    else diagnostics.push('ROUTING_STALE');
  }
  if (finalError === 'ROUTING_CHECKPOINT_INVALID' && !entries.some(result => result.error === finalError))
    diagnostics.push(finalError);
  const ok = !stop && !staleAxis && entries.every(({ status, error }) =>
    !error && ['submitted', 'active', 'completed'].includes(status));
  const output = { body: { version: 1, operation: 'review', axes: results }, exitCode: ok ? 0 : 1 };
  if (diagnostics.length) output.diagnostic = diagnostics.join('\n');
  return output;
}

export async function routingOperation(run, initial, command, args) {
  if (command === 'summary') {
    if (args.length) throw invalid();
    return { body: confirmedSummary(run, initial), exitCode: 0 };
  }
  const stage = admit(initial.value, command, args);
  const [arg, extra, retry] = args;
  if (command === 'review' && stage === null) return reviewBoth(run, initial, extra);
  const collecting = command === 'collect';
  const lookup = state => collecting ? exactJob(state, arg) : latestStageJob(state, stage);
  const previous = lookup(initial.value);
  let returned, error = null;
  try {
    const adapter = await loadAdapter(initial.value, collecting ? previous.cwd : undefined);
    switch (command) {
      case 'prepare': returned = await prepare(run, adapter, arg); break;
      case 'request': returned = await requestChange(run, adapter, arg, extra); break;
      case 'collect': returned = await reconcile(run, adapter, arg); break;
      case 'retry-absent': returned = await retryAbsent(run, adapter, arg); break;
      case 'review':
        returned = await requestReview(run, adapter, arg, retry ? undefined : extra, retry);
        break;
      case 'validate': returned = await requestValidation(run, adapter, arg); break;
    }
  } catch (caught) { error = publicRoutingError(caught); }
  let result, diagnostic;
  try {
    const snapshot = readCurrent(run);
    result = describe(snapshot.value, lookup(snapshot.value), { returned, previous, error });
    confirmRouting(run, snapshot.version);
  } catch (caught) {
    const finalError = publicRoutingError(caught);
    result = { status: 'unconfirmed', error: error ?? finalError };
    if (finalError === 'ROUTING_CHECKPOINT_INVALID' && result.error !== finalError) diagnostic = finalError;
  }
  const output = {
    body: { version: 1, operation: command, stage, ...result },
    exitCode: result.error || result.status === 'uncertain' ? 1 : 0,
  };
  if (diagnostic) output.diagnostic = diagnostic;
  return output;
}
