import { hasExecutionProof } from './execution-identity.mjs';
import { validAbsence } from './routing-absence.mjs';
import { routingError } from './routing-authority.mjs';
import { matchesStageOrigin, stageRevision } from './routing-origin.mjs';
import { hash, id } from './routing-schema.mjs';
import { advanceTaskAttempt } from './scheduler.mjs';
import { accessUnavailable, validationPassed } from './wave.mjs';

function correctableTerminal(state, job, identityJobs) {
  if (!['completed', 'failed'].includes(job.state) || job.error === 'Conflicting terminal results' ||
      !hasExecutionProof(state, job, identityJobs) || !hash(job.output) || !hash(job.responseDigest) ||
      job.base?.digest !== job.revision ||
      !Array.isArray(job.writes) || !Array.isArray(job.delta) ||
      job.delta.some(file => !job.writes.includes(file)) ||
      (job.delta.length === 0) !== (job.output === job.revision) ||
      (job.state === 'completed' && !job.valid)) return false;
  if (job.phase === 'REVIEW') return job.output === job.revision && job.delta.length === 0 &&
    accessUnavailable(job, job.revision);
  if (job.phase === 'VALIDATE') return !validationPassed(job);
  return ['RED', 'GREEN'].includes(job.phase) && job.error !== 'Unexpected change' &&
    state[job.phase.toLowerCase()]?.assignmentId !== job.assignmentId;
}

// A historical read validates the ledger entries consumed by its prefix.
function validCharges(state, jobs, progress, complete, identityJobs) {
  const { reentryIds } = progress;
  if (!Array.isArray(reentryIds)) return false;

  let count = 0;
  const prior = new Map();
  for (const entry of jobs) {
    const previous = prior.get(entry.routingKey);
    if (previous && ['completed', 'failed'].includes(previous.state)) {
      if (entry.reentryId !== previous.assignmentId || reentryIds[count] !== previous.assignmentId ||
          !correctableTerminal(state, previous, identityJobs) || !matchesStageOrigin(state, previous)) return false;
      count++;
    }
    if (entry.attempt !== count) return false;
    prior.set(entry.routingKey, entry);
  }
  if (!complete) {
    const consumed = advanceTaskAttempt({ attempt: count, reentryIds: reentryIds.slice(0, count) }, { type: 'collect' });
    return consumed.reentryIds.length === count;
  }
  if (!Number.isSafeInteger(progress.attempt)) return false;
  const checked = advanceTaskAttempt(progress, { type: 'collect' });
  return checked.attempt === count && checked.reentryIds.length === count &&
    (progress.blocked ?? false) === checked.blocked;
}

export function checkRoutingChain(state, history, job, code, { current = false, reserve = false } = {}) {
  const refuse = () => { throw routingError(code); };
  const first = history[0];
  const original = history.find(entry => entry.assignmentId === job.assignmentId);
  const end = state.jobs.indexOf(original);
  const scope = current ? state.jobs : state.jobs.slice(0, end + 1);
  const scopedState = { ...state, jobs: scope };
  const jobs = scope.filter(entry => entry.taskId === job.taskId);
  const rows = state.progress.filter(entry => entry.taskId === job.taskId);
  const complete = current || end === state.jobs.length - 1;
  try {
    if (end < 0 || rows.length !== 1 || !validCharges(scopedState, jobs, rows[0], complete, state.jobs)) refuse();
  } catch {
    refuse();
  }
  const badRevision = () => { throw routingError(reserve ? 'ROUTING_STALE' : code); };
  let revision;
  try { revision = stageRevision(scopedState, job.routingKey, false, state.jobs); }
  catch { badRevision(); }
  if (!revision) badRevision();

  let terminal, previous;
  for (const entry of [...history.slice(0, job.executionAttempt - 1), job]) {
    if (!matchesStageOrigin(scopedState, entry) ||
        !id(entry.correlation) || state.jobs.filter(other => other.correlation === entry.correlation).length !== 1 ||
        entry.routingDecision.selected !== first.routingDecision?.selected ||
        entry.workspaceId !== first.workspaceId || entry.hostId !== first.hostId ||
        entry.dataClass !== first.dataClass) refuse();
    if (entry.revision !== revision) badRevision();
    if (terminal) {
      if (entry.reentryId !== terminal.assignmentId ||
          typeof entry.retryReason !== 'string' || !entry.retryReason.trim() ||
          entry.attempt !== terminal.attempt + 1 || rows[0].reentryIds[entry.attempt - 1] !== terminal.assignmentId ||
          (previous !== terminal && entry.retryReason !== previous.retryReason)) refuse();
    } else if (Object.hasOwn(entry, 'reentryId') || Object.hasOwn(entry, 'retryReason')) refuse();

    if (!validAbsence(entry)) {
      if ((terminal && entry.phase === 'REVIEW') || !correctableTerminal(scopedState, entry, state.jobs)) refuse();
      terminal = entry;
      revision = entry.output;
    }
    previous = entry;
  }
  if (job.state !== 'absent' && rows[0].reentryIds.includes(job.assignmentId)) refuse();
  return revision;
}
