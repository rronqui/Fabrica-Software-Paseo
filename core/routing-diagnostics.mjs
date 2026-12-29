import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { loadAdapter } from '../adapters/registry.mjs';
import { routingErrorCode } from './routing-authority.mjs';
import { collectCatalog } from './routing-catalog.mjs';
import { isRouted } from './routing-config.mjs';
import { decideRouting, routingCandidates } from './routing-decision.mjs';
import { routingActions } from './routing-policy.mjs';
import { readRoutingQuery } from './routing-query.mjs';
import { id } from './routing-schema.mjs';
import { inventory, isPortableRunId, openRun } from './store.mjs';

export async function routingDiagnostic(args) {
  const [verb, target, runId] = args;
  const action = routingActions.includes(verb) ? verb : null;
  const queries = { providers: 0, models: 0 };
  // v1 until the store has validated a v2 snapshot, including on error.
  let version = 1;
  const envelope = (error, decision = null) => ({
    version, action, status: error ? 'blocked' : 'ok', decision, queries, error,
  });
  let request;
  try { request = readRoutingQuery(args); }
  catch { return envelope('ROUTING_QUERY_INVALID'); }
  if (!id(runId) || !isPortableRunId(runId) || !target || /^[\\/]{2}/.test(target)) {
    return envelope('ROUTING_RUN_INELIGIBLE');
  }
  let root;
  let identity;
  try {
    root = fs.realpathSync(target);
    identity = fs.lstatSync(root, { bigint: true });
    if (!identity.isDirectory()) return envelope('ROUTING_RUN_INELIGIBLE');
  } catch {
    return envelope('ROUTING_RUN_INELIGIBLE');
  }
  let run;
  let initial;
  try {
    run = openRun(root, runId);
    initial = run.read();
    if (!initial.version) {
      const located = fs.lstatSync(path.join(root, '.factory', 'runs', runId), { throwIfNoEntry: false });
      return envelope(located ? 'ROUTING_CHECKPOINT_INVALID' : 'ROUTING_RUN_INELIGIBLE');
    }
  } catch {
    return envelope('ROUTING_CHECKPOINT_INVALID');
  }
  const { value: state } = initial;
  if ([3,4].includes(state?.routing?.version)) {
    version = state.routing.version;
    const sliceId = request.sliceId ?? 'global';
    if (request.version !== 2 || request.dataClass !== state.routing.dataClass ||
        !state.routing.eligibility.some(e=>e.assignment===request.assignment && e.sliceId===sliceId))
      return envelope('ROUTING_QUERY_INVALID');
  } else if (request.version !== 1) return envelope('ROUTING_QUERY_INVALID');
  if (isRouted(state) && state.routing.version === 2) version = 2;
  if (!isRouted(state) || state.kind === 'legacy-handoff' || state.alignment?.status !== 'READY' ||
      state.alignment.delivery !== 'local' || !['low', 'high'].includes(state.alignment.risk)) {
    return envelope('ROUTING_RUN_INELIGIBLE');
  }
  let before;
  try {
    before = inventory(root).digest;
    if (before !== ([3,4].includes(version) && (state.delivery || state.routing.parallelism.workspace==='shared') ? state.current : state.baseline).digest)
      return envelope('ROUTING_STALE');
  } catch {
    return envelope('ROUTING_STALE');
  }
  const input = {
    snapshot: state.routing, request, risk: state.alignment.risk,
    scope: { documents: state.documents, tests: state.tests, sources: state.sources },
  };
  if ([3,4].includes(version)) {
    const sliceId=request.sliceId??'global';
    input.boundTarget=state.jobs.find(j=>j.routingKey===request.assignment &&
      j.sliceId===sliceId)?.routingDecision.selected;
  }
  let decision;
  let error;
  try {
    const { candidates, error: scopeError } = routingCandidates(input);
    let catalog = { global: 'skipped', providers: {} };
    if (!scopeError && candidates.length) {
      const adapter = await loadAdapter(state).catch(() => null);
      catalog = adapter ? await collectCatalog(adapter, candidates, queries, version, state.root) : { global: 'failed', providers: {} };
    }
    decision = decideRouting({ ...input, catalog });
    if ([3,4].includes(version)) decision.sliceId=request.sliceId??'global';
    error = decision.error;
  } catch {
    error = 'ROUTING_DIAGNOSTIC_FAILED';
  }
  try {
    if (inventory(root).digest !== before) return envelope('ROUTING_STALE');
    const current = run.read();
    const currentIdentity = fs.lstatSync(root, { bigint: true });
    if (fs.realpathSync(target) !== root || !currentIdentity.isDirectory() ||
        identity.dev !== currentIdentity.dev || identity.ino !== currentIdentity.ino ||
        current.version !== initial.version || !isDeepStrictEqual(current.value, state)) {
      return envelope('ROUTING_STALE');
    }
  } catch (caught) {
    if (routingErrorCode(caught) === 'ROUTING_CHECKPOINT_INVALID') return envelope('ROUTING_CHECKPOINT_INVALID');
    return envelope('ROUTING_STALE');
  }
  return envelope(error, decision);
}
