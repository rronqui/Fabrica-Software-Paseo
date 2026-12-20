import { isDeepStrictEqual } from 'node:util';
import { routingError, routingErrorCode } from './routing-authority.mjs';
import { confirmAbsence, confirmRouting, hasSettledStart } from './routing-absence.mjs';
import { checkRoutingChain } from './routing-chain.mjs';
import { routingAttempts } from './routing-attempt.mjs';
import { readRoutingCheckpoint } from './routing-config.mjs';
import { id } from './routing-schema.mjs';
import { observeRouting } from './routing-observation.mjs';
import { inconclusiveError, routingTransition, settled, terminal } from './routing-transition.mjs';

export { matchesExecutionSettings } from './routing-observation.mjs';

const reservationConflict = () => routingError('ROUTING_RESERVATION_CONFLICT');

function uniqueJob(state, assignmentId) {
  const jobs = state.jobs.filter(job => job.assignmentId === assignmentId);
  return jobs.length === 1 ? jobs[0] : undefined;
}

function reread(run) {
  return readRoutingCheckpoint(run, 'ROUTING_RESERVATION_CONFLICT');
}

export async function reconcileRouted(run, adapter, { value: state, version: initialVersion }, assignmentId, responseDigest, finish) {
  const original = uniqueJob(state, assignmentId);
  if (!id(assignmentId) || !original) throw routingError('ROUTING_REQUEST_INVALID');
  const evidence = settled(original) ? {} : await observeRouting(state, original, adapter).catch(() => ({}));
  const { observation } = evidence;
  const digest = observation && terminal(observation) ? responseDigest(observation) : null;
  let snapshot = reread(run);
  for (let attempt = 0; attempt < 4; attempt++) {
    const { value, version } = snapshot;
    const current = uniqueJob(value, assignmentId);
    const stable = version === initialVersion;
    const boundRefutation = evidence.contradictory &&
      (original.executionId !== undefined || evidence.confirmedId !== undefined);
    const markedUnknown = original.state === 'unknown' && Object.hasOwn(original, 'startSettled') &&
      original.executionId === undefined && original.executionProof === undefined;
    if (!settled(original) && !observation && !boundRefutation && (markedUnknown || evidence.negative)) {
      if (!stable || !isDeepStrictEqual(current, original) || current.state !== 'unknown')
        throw inconclusiveError();
      const history = routingAttempts(value, current);
      if (history.at(-1) !== current || !hasSettledStart(current) ||
          current.hostId !== process.env.FABRICA_ROUTING_HOST_ID ||
          current.dataClass !== process.env.FABRICA_ROUTING_DATA_CLASS) throw inconclusiveError();
      confirmRouting(run, version);
      if (!evidence.absenceProof) throw inconclusiveError();
      const job = { ...current, state: 'absent', absenceProof: evidence.absenceProof };
      checkRoutingChain(value, history, job, 'ROUTING_COLLECTION_INCONCLUSIVE', { current: true });
      try {
        run.save({ ...value, jobs: value.jobs.map(entry => entry === current ? job : entry) }, version);
      } catch (error) {
        if (routingErrorCode(error) === 'ROUTING_CHECKPOINT_INVALID') throw error;
        if (error?.code === 'CHECKPOINT_STALE_VERSION' && reread(run).version !== version)
          throw inconclusiveError();
        throw reservationConflict();
      }
      return job;
    }
    let decision = routingTransition(value, current, state, original, stable, evidence, digest);
    if (decision.guardJob) {
      let guarded = decision.guardJob;
      try {
        finish(guarded, observation, digest, evidence.adapter, true);
      } catch {
        // Pass guard failure to the transition so it still confirms the generation.
        guarded = null;
      }
      decision = routingTransition(value, current, state, original, stable, evidence, digest, guarded);
    }
    const { job, reject, confirm } = decision;
    if (!isDeepStrictEqual(job, current)) {
      const next = { ...value, jobs: value.jobs.map(entry => entry === current ? job : entry) };
      try {
        run.save(next, version);
      } catch (error) {
        if (routingErrorCode(error) === 'ROUTING_CHECKPOINT_INVALID') throw error;
        // Confirm contention before taking the snapshot for the next decision.
        if (error?.code !== 'CHECKPOINT_STALE_VERSION' ||
            attempt === 3 || reread(run).version === version) throw reservationConflict();
        snapshot = reread(run);
        continue;
      }
    } else if (!reject || confirm) {
      // Confirm the generation after output guards, including a guard failure.
      snapshot = reread(run);
      if (snapshot.version !== version) continue;
    }
    if (job?.state === 'absent')
      confirmAbsence(run, snapshot, uniqueJob(snapshot.value, assignmentId), 'ROUTING_COLLECTION_INCONCLUSIVE');
    if (reject) throw inconclusiveError();
    return job;
  }
  throw reservationConflict();
}
