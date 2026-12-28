import { maxBytes, readPlanBytes } from './plan-capture.mjs';
import { assignments } from './routing-policy.mjs';

export { maxBytes };
const forbidden = new Set(['constructor', 'prototype', '__proto__']);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && Boolean(value.trim());
export const id = value => text(value) && /^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(value) && !forbidden.has(value);
// External model IDs travel as a single CLI argument. Never normalize their spelling.
export const externalModelId = value => typeof value === 'string' && value.length > 0 &&
  value === value.trim() && value.isWellFormed() && !/\p{Cc}/u.test(value) && Buffer.byteLength(value) <= 512;
const positive = value => Number.isSafeInteger(value) && value > 0;
const quality = value => [1, 2, 3].includes(value);
const cost = value => Number.isFinite(value) && value >= 0;
const version = value => value === 1;
const strategy = value => value === 'balanced';
const adapter = value => value === 'paseo';
export const hash = value => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const boolean = value => typeof value === 'boolean';

export function requireValid(condition) {
  if (!condition) throw Error('Invalid routing data');
}

export function fields(value, required, optional = {}) {
  requireValid(record(value) && Object.keys(required).every(key => Object.hasOwn(value, key)));
  for (const [key, item] of Object.entries(value)) {
    const rules = Object.hasOwn(required, key) ? required : optional;
    requireValid(Object.hasOwn(rules, key) && rules[key](item));
  }
  return true;
}

export function list(rule, empty = false, key = JSON.stringify) {
  return value => Array.isArray(value) && value.length <= 512 && (empty || value.length > 0) &&
    value.every(rule) && new Set(value.map(item => key(item))).size === value.length;
}

function map(value, keyRule, valueRule) {
  return record(value) && Object.keys(value).length > 0 &&
    Object.entries(value).every(([key, item]) => keyRule(key) && valueRule(item));
}

function nonempty(value, rules) {
  return fields(value, {}, rules) && Object.keys(value).length > 0;
}

// Scan JSON tokens without materializing objects. Memory used for member
// tracking is capped by the opt-in collection and nesting limits.
function inspectJson(source) {
  const tokens = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|[{}\[\],:]|[^\s"{}\[\],:]+/g;
  const stack = [];
  let depth = 0;
  let invalid = false;
  let previous;
  for (const match of source.matchAll(tokens)) {
    const token = match[0];
    if (depth > 0 && depth <= 32) {
      const parent = stack[depth - 1];
      const first = parent.keys ? '{' : '[';
      if ((previous === first || previous === ',') && token !== '}' && token !== ']') {
        if (++parent.count > 512) invalid = true;
        else if (parent.keys && token.startsWith('"')) {
          const key = JSON.parse(token);
          if (parent.keys.has(key)) invalid = true;
          parent.keys.add(key);
        }
      }
    }
    if (token === '{' || token === '[') {
      depth++;
      if (depth > 32) invalid = true;
      else stack[depth - 1] = { count: 0, keys: token === '{' ? new Set() : null };
    } else if (token === '}' || token === ']') depth--;
    previous = token;
  }
  return invalid;
}

const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export function parseRoutingJson(bytes) {
  requireValid(bytes.length <= maxBytes);
  const source = decoder.decode(bytes);
  requireValid(!inspectJson(source));
  return JSON.parse(source);
}

const assignmentPreferenceKey = 'preferByAssignment';

// Capture already checked the JSON grammar. Inspect every member before JSON.parse
// discards overwritten branches, without imposing the routed depth or collection limits.
function rejectLegacyPreferenceKeys(source) {
  for (let i = 0; i < source.length; i++) {
    if (source[i] !== '"') continue;
    const start = i;
    while (++i < source.length && source[i] !== '"') {
      if (source[i] === '\\') i++;
    }
    const length = i - start - 1;
    // Each letter can occupy one character or a six-character Unicode escape.
    if (length < assignmentPreferenceKey.length || length > 6 * assignmentPreferenceKey.length) continue;
    let next = i + 1;
    while (/\s/.test(source[next])) next++;
    if (source[next] === ':' && JSON.parse(source.slice(start, i + 1)) === assignmentPreferenceKey)
      throw Error('ROUTING_PLAN_INVALID');
  }
}

// Legacy extensions can be deeper than the routed schema and may share objects in memory.
export function rejectAssignmentPreferences(plan) {
  const pending = [plan];
  const seen = new WeakSet();
  while (pending.length) {
    const value = pending.pop();
    if (value === null || typeof value !== 'object' || seen.has(value)) continue;
    if (Object.hasOwn(value, assignmentPreferenceKey)) throw Error('ROUTING_PLAN_INVALID');
    seen.add(value);
    for (const child of Object.values(value)) pending.push(child);
  }
}

export function readRunPlan(file, target) {
  try {
    const input = readPlanBytes(file, target);
    requireValid(input.routing && !input.invalidAdapter && !input.oversizedRouting);
    const plan = parseRoutingJson(input.bytes);
    requireValid(plan.routing?.version === 2 && id(plan.runId) && plan.demand?.delivery === 'local');
    return plan;
  } catch { throw Error('ROUTING_PLAN_INVALID'); }
}

export function readBeginPlan(file, runId, target) {
  let input;
  try { input = readPlanBytes(file, target); }
  catch { throw Error('Plano inválido.'); }
  if (input.invalidAdapter) throw Error('INVALID_ADAPTER');
  if (input.oversizedRouting) throw Error('ROUTING_PLAN_INVALID');
  const source = input.bytes.toString('utf8');
  if (!input.routing) {
    rejectLegacyPreferenceKeys(source);
    try { return JSON.parse(source); }
    catch { throw Error('Plano inválido.'); }
  }
  try {
    requireValid(!inspectJson(source));
    const plan = JSON.parse(source);
    if (plan.routing?.version === 2) {
      requireValid(plan.runId === runId);
      return parseRoutingJson(input.bytes);
    }
    validatePlan(plan, runId);
    return plan;
  } catch { throw Error('ROUTING_PLAN_INVALID'); }
}

export const identityFields = { adapter, authority: id, provider: id, service: id, model: id, effort: id, mode: id };
const extendedIdentity = { ...identityFields, model: externalModelId, effort: value => value === null || id(value) };
const selectorRules = { target: id, ...identityFields, qualityClass: quality };
export const selector = value => nonempty(value, selectorRules);
export const extendedSelector = value => nonempty(value, { ...selectorRules, ...extendedIdentity });
const ids = list(id);
export const topFields = { capacity: positive, limit: positive };
export const topOptional = { allowedProviders: ids, maxCost: cost };
export const restrictionRules = {
  ...topFields, ...topOptional, allowedTargets: ids, allowedData: ids,
  minQualityClass: quality, maxQualityClass: quality,
};
export const restrictions = value => nonempty(value, restrictionRules);
const costBasis = { unit: id, currency: value => typeof value === 'string' && /^[A-Z]{3}$/.test(value) };
const targetWith = identity => value => fields(value, {
  id, ...identity, qualityClass: quality, allowedData: ids,
}, { cost: value => fields(value, { amount: cost, ...costBasis }) });
export const target = targetWith(identityFields);
export const extendedTarget = targetWith(extendedIdentity);

export function validateTargets(targets, extended = false) {
  requireValid(list(extended === true ? extendedTarget : target)(targets));
  const identities = targets.map(entry => JSON.stringify(Object.keys(identityFields).map(key => entry[key])));
  requireValid(new Set(identities).size === targets.length && new Set(targets.map(entry => entry.id)).size === targets.length);
}

export const defaultsFields = {
  strategy,
  qualityClasses: value => Array.isArray(value) && value.length === 3 && value.every((item, index) => item === index + 1),
  floors: value => fields(value, {
    routine: value => value === 1, development: value => value === 2,
    architecture: value => value === 2, review: value => value === 2, highRisk: value => value === 2,
  }),
};
export const assignmentMatrix = value => fields(value, Object.fromEntries(
  Object.entries(assignments).map(([name, spec]) => [name, item => fields(item, Object.fromEntries(
    Object.entries(spec).map(([key, expected]) => [key, observed => observed === expected]),
  ))]),
));
export const validateDefaults = value => fields(value, { version, ...defaultsFields }, {
  prefer: selector, assignments: assignmentMatrix,
});
export const validateProject = value => fields(value, { version, restrictions });

// Only the operator's private registry accepts the closed per-assignment map.
const assignmentKey = value => Object.hasOwn(assignments, value);
export const assignmentMap = (value, entry = id) =>
  map(value, assignmentKey, entry) && Object.keys(value).length <= Object.keys(assignments).length;

export function validateRegistry(value, canonicalRoot, extended = false) {
  const prefer = extended === true ? extendedSelector : selector;
  fields(value, { version, targets: Array.isArray }, {
    aliases: value => map(value, id, id), prefer, restrictions,
    preferByAssignment: value => assignmentMap(value),
    projects: value => map(value, canonicalRoot, item => fields(item, { prefer })),
  });
  validateTargets(value.targets, extended);
}

export function validatePlan(value, runId) {
  fields(value, {
    runId: value => id(value) && value === runId, ...topFields, tests: list(text), sources: list(text),
    demand: value => fields(value, { goal: text, criteria: list(text), risk: text, delivery: text }, {
      requiresAnalysis: boolean, questions: list(text, true),
      decisions: list(value => fields(value, { question: text, answer: text }), true,
        ({ question, answer }) => JSON.stringify([question, answer])),
    }),
    routing: value => fields(value, {}, { version, strategy, exact: selector, prefer: selector, restrictions }),
  }, {
    ...topOptional, adapter, documents: list(text), implementer: text, specialties: list(id),
    reviewRound: positive, maxReviewRounds: positive, parentRunId: id, roundOverrideReason: text,
  });
}
