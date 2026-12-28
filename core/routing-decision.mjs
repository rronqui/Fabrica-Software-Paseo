import { isDeepStrictEqual } from 'node:util';
import { assignments, chainFor, matches, preferenceChain } from './routing-policy.mjs';
import { id } from './routing-schema.mjs';

export function routingInput(state, key, dataClass) {
  return {
    snapshot: state.routing, request: { version: 1, assignment: key, dataClass },
    risk: state.alignment.risk, scope: { documents: state.documents, tests: state.tests, sources: state.sources },
  };
}

// A coleta e a decisão usam o mesmo conjunto estático.
export function routingCandidates({ snapshot, request, risk, scope, boundTarget }) {
  const { targets, effective, floors, exact } = snapshot.policy;
  const factory = snapshot.version === 3 || snapshot.version === 4;
  const rule = assignments[request.assignment];
  const files = rule.write !== 'none' && Array.isArray(scope[rule.write]) ? scope[rule.write] : [];
  const floor = Math.max(effective.minQualityClass, floors[rule.floor], risk === 'high' ? floors.highRisk : 0);
  const staticRejection = target => {
    if (!effective.allowedData.includes(request.dataClass) || !target.allowedData.includes(request.dataClass)) return 'DATA_DENIED';
    if (target.qualityClass < floor || target.qualityClass > effective.maxQualityClass) return 'QUALITY_OUTSIDE';
    if (exact && !matches(target, exact)) return 'EXACT_MISMATCH';
    if (factory && boundTarget && target.id !== boundTarget) return 'EXACT_MISMATCH';
    if (factory && snapshot.fixed[request.assignment] &&
        snapshot.fixed[request.assignment] !== target.id) return 'EXACT_MISMATCH';
    return null;
  };
  const considered = targets.map(target => ({ id: target.id, reason: staticRejection(target) }));
  return {
    rule, files, considered,
    error: rule.write !== 'none' && !files.length ? 'ROUTING_SCOPE_UNRESOLVED' : null,
    candidates: targets.filter((_, index) => considered[index].reason === null),
  };
}

function catalogRejection(target, provider, extended) {
  switch (provider?.status) {
    case 'absent': return 'PROVIDER_ABSENT';
    case 'unavailable': return 'PROVIDER_UNAVAILABLE';
    case 'ambiguous': return 'CATALOG_AMBIGUOUS';
    case 'ok': break;
    default: return 'CATALOG_ERROR';
  }
  if (!provider.models) return 'CATALOG_ERROR';
  const model = Object.hasOwn(provider.models, target.model) ? provider.models[target.model] : null;
  if (!model || model.status === 'unavailable') return 'MODEL_ABSENT';
  if (model.status === 'ambiguous') return 'CATALOG_AMBIGUOUS';
  if (target.effort === null)
    return extended && model.effortVerified === true && !model.efforts.length ? null : 'EFFORT_UNANNOUNCED';
  if (!model.efforts.includes(target.effort)) return 'EFFORT_UNANNOUNCED';
  return null;
}

export function verifyMode(mode, { defaultMode, modeIds }, extended) {
  const hasDefault = id(defaultMode);
  if (extended && defaultMode != null && !hasDefault) return 'incompatible';
  if (hasDefault && defaultMode === mode && (!extended || modeIds === undefined)) return 'confirmed';
  // Only modeIds advertises a complete list. Paseo's modes field contains titles.
  const missing = extended ? 'incompatible' : 'unverified';
  if (!Array.isArray(modeIds)) return missing;
  const modes = new Set(modeIds);
  if (modes.size !== modeIds.length || ![...modes].every(id) ||
      (hasDefault && !modes.has(defaultMode))) return missing;
  return modes.has(mode) ? 'confirmed' : 'incompatible';
}

const sameBasis = (price, basis) => price && basis && price.unit === basis.unit && price.currency === basis.currency;

function costRejection(target, { maxCost, costBasis }) {
  if (maxCost === undefined) return null;
  if (!sameBasis(target.cost, costBasis) || !Number.isFinite(target.cost.amount) || target.cost.amount < 0) return 'COST_UNPROVEN';
  return target.cost.amount > maxCost ? 'COST_EXCEEDED' : null;
}

const providerFailures = new Set(['PROVIDER_ABSENT', 'PROVIDER_UNAVAILABLE', 'CATALOG_ERROR']);
const unavailable = new Set([
  ...providerFailures, 'CATALOG_AMBIGUOUS', 'MODEL_ABSENT', 'EFFORT_UNANNOUNCED', 'MODE_INCOMPATIBLE',
]);
const rankedReasons = new Set(['SELECTED', 'RANKED_LOWER', 'PREFERENCE_FILTERED']);

function ownFields(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function recordFact(facts, key, value) {
  if (facts.has(key)) return facts.get(key) === value;
  facts.set(key, value);
  return true;
}

function recordMode(modes, target, row) {
  const verification = row.reason === 'MODE_INCOMPATIBLE' ? 'incompatible' :
    Object.hasOwn(row, 'modeVerification') ? 'unverified' : 'confirmed';
  const provider = modes.get(target.provider) ?? new Map();
  modes.set(target.provider, provider);
  return recordFact(provider, target.mode, verification);
}

function consistentModes(modes) {
  for (const provider of modes.values()) {
    const results = [...provider.values()];
    // An incomplete list can confirm only the provider's default mode.
    if (results.includes('unverified') &&
        (results.includes('incompatible') || results.filter(result => result === 'confirmed').length > 1)) return false;
  }
  return true;
}

function consistentCatalog(candidates, considered) {
  const rows = new Map(considered.map(row => [row.id, row]));
  const providers = new Map();
  const models = new Map();
  const efforts = new Map();
  const managed = new Map();
  const modes = new Map();
  for (const target of candidates) {
    const row = rows.get(target.id);
    const { reason } = row;
    const providerFailed = providerFailures.has(reason);
    // If every row is ambiguous, provider-wide ambiguity is also possible.
    // Otherwise ambiguity must belong to the individual model.
    if (!recordFact(providers, target.provider, providerFailed ? reason : 'ok')) return false;
    if (providerFailed) continue;
    const modelStatus = ['CATALOG_AMBIGUOUS', 'MODEL_ABSENT'].includes(reason) ? reason : 'ok';
    if (!recordFact(models, JSON.stringify([target.provider, target.model]), modelStatus)) return false;
    if (modelStatus !== 'ok') continue;
    const announced = reason !== 'EFFORT_UNANNOUNCED';
    if (!recordFact(efforts, JSON.stringify([target.provider, target.model, target.effort]), announced)) return false;
    if (announced && !recordFact(managed, JSON.stringify([target.provider, target.model]), target.effort === null)) return false;
    if (announced && !recordMode(modes, target, row)) return false;
  }
  return consistentModes(modes);
}

// Recheck the frozen policy against the distribution's archived D decision.
export function archivedTarget(input, decision) {
  const { snapshot, request, risk } = input;
  const { considered, candidates, error, rule } = routingCandidates(input);
  if (!ownFields(decision, ['request', 'considered', 'preferences', 'selected', 'reason', 'observed', 'error'])) return;
  const target = candidates.find(item => item.id === decision.selected);
  if (!target || error || decision.error !== null || decision.observed !== null ||
      !ownFields(decision.request, ['assignment', 'dataClass', 'risk', 'origin']) ||
      !isDeepStrictEqual(decision.request, {
        assignment: request.assignment, dataClass: request.dataClass, risk, origin: 'snapshot-c',
      }) ||
      !Array.isArray(decision.considered) || decision.considered.length !== considered.length) return;
  const consistent = considered.every(({ id, reason }, index) => {
    const row = decision.considered[index];
    const hasMode = row != null && Object.hasOwn(row, 'modeVerification');
    if (!ownFields(row, hasMode ? ['id', 'reason', 'modeVerification'] : ['id', 'reason']) || row.id !== id) return false;
    if (hasMode && (snapshot.version === 4 || row.modeVerification !== 'unverified' ||
        !(rankedReasons.has(row.reason) || row.reason === 'COST_UNPROVEN' || row.reason === 'COST_EXCEEDED'))) return false;
    if (reason) return row.reason === reason;
    if (id === target.id) return row.reason === 'SELECTED' && !costRejection(target, snapshot.policy.effective);
    if (unavailable.has(row.reason)) return true;
    const cost = costRejection(snapshot.policy.targets[index], snapshot.policy.effective);
    return cost ? row.reason === cost : ['RANKED_LOWER', 'PREFERENCE_FILTERED'].includes(row.reason);
  });
  if (!consistent || !consistentCatalog(candidates, decision.considered)) return;
  const eligible = snapshot.policy.targets.filter((_, index) => rankedReasons.has(decision.considered[index].reason));
  const { origins, selectors } = chainFor(snapshot, request.assignment);
  const preferred = preferenceChain(eligible, selectors, origins);
  if (!Array.isArray(decision.preferences) || !decision.preferences.every(item => ownFields(item, ['origin', 'outcome'])) ||
      !isDeepStrictEqual(decision.preferences,
    preferred.preferences.map(({ origin, outcome }) => ({ origin, outcome })))) return;
  const ranked = rankCandidates(preferred.candidates, risk === 'high' ? 'quality' : rule.rank);
  if (ranked.selected !== target.id || ranked.reason !== decision.reason) return;
  const remaining = new Set(preferred.candidates.map(item => item.id));
  if (eligible.every(({ id }) => decision.considered.find(row => row.id === id).reason ===
      (id === target.id ? 'SELECTED' : remaining.has(id) ? 'RANKED_LOWER' : 'PREFERENCE_FILTERED'))) return target;
}

export function modeReceipt(target, hostId, workspace, test, writes) {
  const { id, provider, model, effort, mode, adapter, authority } = target;
  return { workspace: { id: workspace.id, root: workspace.root }, hostId,
    target: { id, provider, model, effort, mode, adapter, authority }, test, writes: [...writes] };
}

// Receipt format is independent of the attempt sequence and operational origin.
export function validArchivedReceipt(state, entry) {
  const key = entry.routingKey;
  if (typeof key !== 'string' || !Object.hasOwn(assignments, key) ||
      !['routingKey', 'routingDecision', 'modeReceipt'].every(field => Object.hasOwn(entry, field)) ||
      !id(entry.hostId) || !id(entry.workspaceId) || !id(entry.dataClass) ||
      typeof entry.cwd !== 'string' || !entry.cwd) return false;
  const input = routingInput(state, key, entry.dataClass);
  if ([3, 4].includes(state.routing.version) && entry.previousAssignmentId) {
    const prior=state.jobs.find(j=>j.assignmentId===entry.previousAssignmentId);
    if (!prior || prior.sliceId!==entry.sliceId || prior.routingKey!==key) return false;
    input.boundTarget=prior.routingDecision.selected;
  }
  const target = archivedTarget(input, entry.routingDecision);
  if (!target) return false;
  const { provider, model, effort, mode, adapter, authority } = target;
  if (!isDeepStrictEqual(entry.choice, { provider, model, effort, mode }) ||
      entry.adapter !== adapter || entry.authority !== authority) return false;
  const { write, test } = assignments[key];
  const writes = write === 'none' ? [] : input.scope[write];
  if (!Array.isArray(writes) || new Set(writes).size !== writes.length || !Array.isArray(entry.writes) ||
      !isDeepStrictEqual([...entry.writes].sort(), [...writes].sort())) return false;
  const receipt = entry.modeReceipt;
  const expected = modeReceipt(target, entry.hostId, { id: entry.workspaceId, root: entry.cwd }, test, writes);
  return ownFields(receipt, Object.keys(expected)) && ownFields(receipt.workspace, Object.keys(expected.workspace)) &&
    ownFields(receipt.target, Object.keys(expected.target)) && Array.isArray(receipt.writes) && isDeepStrictEqual(
    { ...receipt, writes: [...receipt.writes].sort() },
    { ...expected, writes: expected.writes.sort() },
  );
}

export function rankCandidates(candidates, rank) {
  let group = candidates;
  let reason = 'APPROVED_ORDER';
  if (rank !== 'economy') {
    const score = rank === 'quality' ? item => -item.qualityClass : item => Math.abs(item.qualityClass - 2);
    const highest = Math.min(...group.map(score));
    group = group.filter(item => score(item) === highest);
    if (group.length < candidates.length) reason = rank === 'quality' ? 'HIGH_QUALITY' : 'CLASS_FIT';
  }
  if (group.length > 1 && group.every(item => sameBasis(item.cost, group[0].cost))) {
    const cheapest = Math.min(...group.map(item => item.cost.amount));
    const lowest = group.filter(item => item.cost.amount === cheapest);
    if (reason === 'APPROVED_ORDER' && lowest.length < group.length) reason = 'LOW_COST';
    group = lowest;
  }
  // Cada posição no snapshot validado é única. Os filtros preservam essa ordem.
  return { selected: group[0].id, reason };
}

export function decideRouting(input) {
  const { snapshot, request, risk, catalog } = input;
  const extended = snapshot.version === 4;
  const { effective, exact } = snapshot.policy;
  const result = {
    request: {
      assignment: request.assignment, dataClass: effective.allowedData.includes(request.dataClass) ? request.dataClass : null,
      risk, origin: 'snapshot-c',
    },
    considered: [], preferences: [], selected: null, reason: null, observed: null, error: null,
  };
  const { rule, candidates, considered, error } = routingCandidates(input);
  if (error) return { ...result, error };
  if (candidates.length && catalog.global === 'failed') return { ...result, error: 'ROUTING_CATALOG_FAILED' };
  const eligible = [];
  const reasons = new Map(considered.map(item => [item.id, item]));
  for (const target of candidates) {
    const provider = Object.hasOwn(catalog.providers, target.provider) ? catalog.providers[target.provider] : null;
    const row = reasons.get(target.id);
    row.reason = catalogRejection(target, provider, extended);
    if (row.reason) continue;
    const mode = verifyMode(target.mode, provider, extended);
    if (mode === 'unverified') row.modeVerification = mode;
    row.reason = mode === 'incompatible' ? 'MODE_INCOMPATIBLE' : costRejection(target, effective);
    if (!row.reason) eligible.push(target);
  }
  result.considered = considered;
  if (!eligible.length) return { ...result, error: exact ? 'ROUTING_EXACT_UNSATISFIED' : 'ROUTING_NO_ELIGIBLE' };
  const { origins, selectors } = chainFor(snapshot, request.assignment);
  const preferred = preferenceChain(eligible, selectors, origins);
  const { selected, reason } = rankCandidates(preferred.candidates, risk === 'high' ? 'quality' : rule.rank);
  const ranked = new Set(preferred.candidates.map(item => item.id));
  for (const { id } of eligible) {
    reasons.get(id).reason = id === selected ? 'SELECTED' : ranked.has(id) ? 'RANKED_LOWER' : 'PREFERENCE_FILTERED';
  }
  return { ...result, selected, reason, preferences: preferred.preferences.map(({ origin, outcome }) => ({ origin, outcome })) };
}
