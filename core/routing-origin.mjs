import { planningProof, preparedRevision } from './planning.mjs';
import { routingError } from './routing-authority.mjs';
import { validArchivedReceipt } from './routing-decision.mjs';
import { checkStage } from './routing-stage.mjs';
import { verifyProof } from './slice.mjs';
import { inventory, verifySliceBase } from './store.mjs';
import { integratedRevision } from './wave.mjs';

export { modeReceipt, routingInput } from './routing-decision.mjs';

export function stageRevision(state, key, live = false, identityJobs) {
  if (key === 'draft') return state.baseline.digest;
  if (key === 'requirements' || key === 'architecture') return planningProof(state, 'draft', identityJobs).output;
  if (key === 'RED') return preparedRevision(state, live, identityJobs);
  if (key === 'GREEN') {
    if (live) preparedRevision(state);
    verifyProof(state, 'RED', identityJobs);
    return state.red.revision;
  }
  if (live) return integratedRevision(state);
  verifyProof(state, 'RED', identityJobs);
  verifyProof(state, 'GREEN', identityJobs);
  if (state.integration.revision === state.green.revision) return state.integration.revision;
}

export function liveStageRevision(state, key, predecessor) {
  try {
    verifySliceBase(state);
    const origin = stageRevision(state, key, true);
    const revision = predecessor?.output ?? predecessor?.revision ?? origin;
    const base = inventory(state.root);
    if (base.digest === revision &&
        (!['requirements', 'architecture'].includes(key) || state.documents.every(file => base.files[file])))
      return revision;
  } catch { /* Inventory and stale stage proofs share the routed diagnostic. */ }
  throw routingError('ROUTING_STALE');
}

export function matchesStageOrigin(state, entry) {
  try {
    const key = entry.routingKey;
    checkStage(state, key, entry);
    if (!validArchivedReceipt(state, entry) || entry.adapter !== (state.adapter ?? 'paseo') ||
        entry.runId !== state.runId || entry.cwd !== state.root) return false;
    const first = state.jobs.find(job => job.routingKey !== undefined);
    return Boolean(first && ['adapter', 'authority', 'cwd', 'workspaceId', 'hostId', 'dataClass']
      .every(field => entry[field] === first[field]));
  } catch {
    return false;
  }
}
