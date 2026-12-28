import { realpathSync } from 'node:fs';
import { adapterName, loadAdapter } from '../adapters/registry.mjs';
import { nativeId, routedJob } from './execution-identity.mjs';
import { absenceBinding, definitiveAbsence } from './routing-absence.mjs';
import { compareObservedRoot, paseoHome, verifyRoutingIdentity, workspaceRefuted } from './routing-authority.mjs';
import { id } from './routing-schema.mjs';

const refuted = new Set([
  'Ambiguous execution identity', 'Execution identity mismatch', 'Workspace path mismatch', 'Log identity mismatch',
]);

export function matchesExecutionSettings(observation, choice) {
  if (!['provider', 'mode', 'model'].every(field =>
    nativeId(observation[field]) && observation[field] === choice[field])) return false;
  if (choice.effort === null) return observation.effortVerified === true &&
    Object.hasOwn(observation, 'effort') && observation.effort === null;
  return nativeId(observation.effort) && observation.effort === choice.effort;
}

function checkBinding(observation, executionId, cwd) {
  const observedId = observation?.executionId;
  const observedRoot = observation?.cwd;
  const hasRoot = typeof observedRoot === 'string' && observedRoot.trim().length > 0;
  if ((nativeId(observedId) && executionId !== undefined && observedId !== executionId) ||
      (hasRoot && observedRoot !== cwd)) throw Error('Ambiguous execution identity');
  return nativeId(observedId) && hasRoot;
}

export async function observeRouting(state, job, injected) {
  if (!routedJob(job) || job.adapter !== adapterName(state) || job.runId !== state.runId ||
      job.cwd !== state.root || realpathSync(job.cwd) !== job.cwd ||
      ![job.authority, job.workspaceId, job.correlation, job.hostId].every(id) ||
      process.env.FABRICA_ROUTING_HOST_ID !== job.hostId) return {};

  const home = paseoHome();
  const adapter = injected ?? await loadAdapter({ adapter: job.adapter }, job.cwd);
  const connectionUnchanged = () => process.env.PASEO_HOME === home && process.env.FABRICA_ROUTING_HOST_ID === job.hostId;
  const { runId, assignmentId, correlation, workspaceId, cwd, executionId } = job;
  try {
    await verifyRoutingIdentity(adapter, job, cwd, workspaceId, home, true);
  } catch (error) {
    return { contradictory: connectionUnchanged() && error?.code === workspaceRefuted };
  }
  if (!connectionUnchanged()) return {};

  let confirmedId;
  let result;
  try {
    const handle = await adapter.find({ runId, assignmentId, correlation, workspaceId, cwd, executionId,
      ...absenceBinding(job) });
    if (!connectionUnchanged()) return {};
    const kind = handle && Object.getOwnPropertyDescriptor(handle, 'kind');
    if (kind?.value === 'definitive-absence')
      return { negative: true, absenceProof: definitiveAbsence(job, handle) };
    if (!checkBinding(handle, executionId, cwd)) return {};
    // Only a complete find binds a later refutation to a newly discovered session.
    confirmedId = handle.executionId;
    const observation = await adapter.inspect(confirmedId, cwd);
    if (!connectionUnchanged() || !checkBinding(observation, confirmedId, cwd)) return {};
    result = { confirmedId, adapter, observation };
  } catch (error) {
    if (!refuted.has(error?.message)) return {};
    result = { confirmedId, contradictory: true };
  }

  // Bind the observation to its original connection before the checkpoint transition.
  if (!connectionUnchanged()) return {};
  try {
    const confirmation = await adapter.authority();
    if (confirmation?.authority !== job.authority || !connectionUnchanged()) return {};
  } catch {
    return {};
  }
  if (!result.contradictory && compareObservedRoot(cwd, cwd) !== 'match') return {};
  return result;
}
