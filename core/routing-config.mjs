import fs from 'node:fs';
import { validateState } from './factory-state.mjs';
import path from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';
import { realDirectory, routingError, routingErrorCode } from './routing-authority.mjs';
import { validArchivedReceipt } from './routing-decision.mjs';
import {
  assignmentMap, defaultsFields, fields, hash, id, maxBytes, parseRoutingJson, requireValid,
  restrictions, selector, topFields, topOptional, validateDefaults, validateProject,
  validateRegistry, validateTargets,
} from './routing-schema.mjs';
import { generalOrigins as originsInOrder, matches, preferenceChain } from './routing-policy.mjs';

const projectFile = '.factory/routing.json';
const listFields = ['allowedTargets', 'allowedProviders', 'allowedData'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const has = (value, key) => value != null && Object.hasOwn(value, key);
const versionOne = value => value === 1;
const windows = process.platform === 'win32';
const pathKey = value => windows ? value.toLowerCase() : value;
const fail = code => { throw Error(code); };
export const isRouted = state => has(state, 'routing');
export function guardRoutingDispatch(state) {
  if (isRouted(state)) fail('ROUTING_DISPATCH_BLOCKED');
}

export function canonicalJson(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  const entries = Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonicalJson(value[key]));
  return '{' + entries.join(',') + '}';
}

const same = (a, b) => canonicalJson(a) === canonicalJson(b);
const sameIdentity = (a, b) => a.dev === b.dev && a.ino === b.ino;
const sameFile = (a, b) => sameIdentity(a, b) && a.nlink === 1n && b.nlink === 1n && a.size === b.size &&
  a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;

function inspectPath(file, privateRoot, operational) {
  const root = path.parse(file).root;
  const parts = path.relative(root, file).split(path.sep);
  const identities = [];
  let current = root;
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    current = path.join(current, part);
    const stat = fs.lstatSync(current, { bigint: true, throwIfNoEntry: false });
    if (!stat) {
      if (operational) requireValid(pathKey(fs.realpathSync(path.dirname(current))) === pathKey(path.dirname(current)));
      return;
    }
    const last = index === parts.length - 1;
    requireValid(!stat.isSymbolicLink() && (last ? stat.isFile() && stat.nlink === 1n : stat.isDirectory()));
    // The operational reader checks every component above with lstat, then
    // resolves the complete chain once per pass instead of walking each
    // prefix again. Links are rejected before descending into a directory.
    if (!operational || last) requireValid(pathKey(fs.realpathSync(current)) === pathKey(current));
    if (privateRoot && !windows && (current === privateRoot || current.startsWith(privateRoot + path.sep))) {
      requireValid(stat.uid === BigInt(process.geteuid()) && (stat.mode & 0o022n) === 0n);
    }
    identities.push(stat);
  }
  return identities;
}

// Read a bounded amount from a pinned file, with identity checks on every
// component on both sides of the read.
export function readSource(file, privateRoot) {
  return readPinned(file, privateRoot, false);
}

export function readOperationalSource(file) {
  return readPinned(file, undefined, true);
}

function readPinned(file, privateRoot, operational) {
  const checked = inspectPath(file, privateRoot, operational);
  if (!checked) return;
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
  try {
    const opened = fs.fstatSync(fd, { bigint: true });
    const recheck = () => {
      const current = inspectPath(file, privateRoot, operational);
      requireValid(current && current.slice(0, -1).every((stat, i) => sameIdentity(stat, checked[i])) &&
        sameFile(opened, current.at(-1)) &&
        sameFile(opened, fs.fstatSync(fd, { bigint: true })));
    };
    requireValid(sameFile(checked.at(-1), opened) && opened.isFile());
    recheck();
    const bound = Number(opened.size > BigInt(maxBytes) ? BigInt(maxBytes + 1) : opened.size);
    const bytes = Buffer.alloc(bound);
    let length = 0;
    while (length < bound) {
      const count = fs.readSync(fd, bytes, length, bound - length, null);
      if (!count) break;
      length += count;
    }
    recheck();
    requireValid(length === bound);
    return bytes;
  } finally { fs.closeSync(fd); }
}

export function inside(root, file) {
  const relative = path.relative(root, file);
  return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep);
}

export function readOperatorSource(root, name) {
  const home = homedir();
  requireValid(path.isAbsolute(home) && path.resolve(home) === home && home !== path.parse(home).root);
  const canonicalHome = fs.realpathSync(home);
  const relativeFile = path.join('.config', 'fabrica', name);
  requireValid(!inside(root, home) && !inside(root, canonicalHome) &&
    !inside(root, path.join(home, relativeFile)) && !inside(root, path.join(canonicalHome, relativeFile)));
  // readSource rejects redirection in every component, including the file.
  return readSource(path.join(home, relativeFile), home);
}

function loadRegistry(root) {
  let bytes;
  try {
    bytes = readOperatorSource(root, 'routing.json');
  } catch { fail('ROUTING_REGISTRY_UNTRUSTED'); }
  if (!bytes) fail('ROUTING_REGISTRY_REQUIRED');
  try {
    // The parser rejects repeated keys. Project keys already declare native canonical paths.
    const registry = parseRoutingJson(bytes);
    validateRegistry(registry, value => path.isAbsolute(value) && path.resolve(value) === value);
    return registry;
  } catch { fail('ROUTING_REGISTRY_INVALID'); }
}

export function loadDefaults() {
  try {
    let bytes;
    if (typeof __FABRICA_ROUTING_DEFAULTS__ === 'string') {
      bytes = Buffer.from(__FABRICA_ROUTING_DEFAULTS__);
    } else {
      const file = new URL('../config/routing.defaults.json', import.meta.url);
      requireValid(fs.statSync(file).size <= maxBytes);
      bytes = fs.readFileSync(file);
    }
    const defaults = parseRoutingJson(bytes);
    validateDefaults(defaults);
    return defaults;
  } catch { fail('ROUTING_DEFAULTS_INVALID'); }
}

export function loadProject(root) {
  try {
    const bytes = readSource(path.join(root, projectFile));
    if (!bytes) return;
    const value = parseRoutingJson(bytes);
    validateProject(value);
    return { ...value, hash: sha256(bytes) };
  } catch { fail('ROUTING_PROJECT_INVALID'); }
}

export function normalizer({ targets, aliases = {} }) {
  const ids = new Set(targets.map(target => target.id));
  const resolve = name => {
    const seen = new Set();
    while (has(aliases, name)) {
      if (ids.has(name) || seen.has(name) || seen.size === 32) fail('ROUTING_REFERENCE_INVALID');
      seen.add(name);
      name = aliases[name];
    }
    if (!ids.has(name)) fail('ROUTING_REFERENCE_INVALID');
    return name;
  };
  for (const alias of Object.keys(aliases)) resolve(alias);
  const references = new Map();
  for (const key of Object.keys(targets[0])) {
    references.set(key, new Set(targets.map(target => target[key])));
  }
  const data = new Set(targets.flatMap(target => target.allowedData));
  const checkList = (values, known) => {
    if (new Set(values).size !== values.length || values.some(value => !known.has(value))) fail('ROUTING_REFERENCE_INVALID');
    return values;
  };
  return {
    selector(value) {
      if (!value) return;
      return Object.fromEntries(Object.entries(value).map(([key, entry]) => {
        if (key === 'qualityClass') return [key, entry];
        if (key === 'target') return [key, resolve(entry)];
        return [key, checkList([entry], references.get(key))[0]];
      }));
    },
    restrictions(value) {
      if (!value) return;
      return {
        ...value,
        ...(value.allowedTargets && { allowedTargets: checkList(value.allowedTargets.map(resolve), ids) }),
        ...(value.allowedProviders && { allowedProviders: checkList(value.allowedProviders, references.get('provider')) }),
        ...(value.allowedData && { allowedData: checkList(value.allowedData, data) }),
      };
    },
  };
}

export function materialize(targets, origins, exact) {
  const contributions = [origins.demand.top, origins.demand.restrictions, origins.personalGlobal.restrictions,
    origins.projectRestrictions?.restrictions, origins.profile?.restrictions].filter(Boolean);
  const values = field => contributions.filter(source => has(source, field)).map(source => source[field]);
  const lists = Object.fromEntries(listFields.map(field => [field, values(field).map(list => new Set(list))]));
  const allowed = (field, item) => lists[field].every(list => list.has(item));
  const capacity = Math.min(...values('capacity'));
  const limit = Math.min(...values('limit'));
  const maxCost = Math.min(...values('maxCost'));
  const minQualityClass = Math.max(1, ...values('minQualityClass'));
  const maxQualityClass = Math.min(3, ...values('maxQualityClass'));
  targets = targets.filter(target => allowed('allowedTargets', target.id) && allowed('allowedProviders', target.provider) &&
    target.qualityClass >= minQualityClass && target.qualityClass <= maxQualityClass)
    .map(target => ({ ...target, allowedData: target.allowedData.filter(item => allowed('allowedData', item)) }))
    .filter(target => target.allowedData.length);
  if (!targets.length) fail('ROUTING_POLICY_EMPTY');
  const emptyCode = exact ? 'ROUTING_EXACT_UNSATISFIED' : 'ROUTING_POLICY_EMPTY';
  if (exact) targets = targets.filter(target => matches(target, exact));
  if (!targets.length) fail(emptyCode);
  let basis = {};
  if (Number.isFinite(maxCost)) {
    const prices = targets.flatMap(target => target.cost ? [target.cost] : []);
    const { unit, currency } = prices[0] ?? {};
    if (!prices.length || prices.some(price => price.unit !== unit || price.currency !== currency)) fail('ROUTING_COST_BASIS');
    basis = { maxCost, costBasis: { unit, currency } };
    targets = targets.filter(target => target.cost && target.cost.amount <= maxCost);
    if (!targets.length) fail(emptyCode);
  }
  return {
    targets, effective: {
      capacity, limit, minQualityClass, maxQualityClass,
      allowedTargets: targets.map(target => target.id),
      allowedProviders: [...new Set(targets.map(target => target.provider))],
      allowedData: [...new Set(targets.flatMap(target => target.allowedData))],
      ...basis,
    },
  };
}

export function routingForBegin(root, plan) {
  const { strategy, qualityClasses, floors, prefer } = loadDefaults();
  const registry = loadRegistry(root);
  const projectRestrictions = loadProject(root);
  const normalize = normalizer(registry);
  const canonicalRoot = registry.projects && realDirectory(root);
  if (registry.projects && !canonicalRoot) throw routingError('ROUTING_IDENTITY_UNVERIFIED');
  const forProject = Object.entries(registry.projects ?? {}).find(([key]) => key === canonicalRoot)?.[1];
  // Even inactive project preferences must refer to registered identities.
  for (const project of Object.values(registry.projects ?? {})) normalize.selector(project.prefer);
  const selectors = [plan.routing.prefer, forProject?.prefer, registry.prefer, prefer].map(normalize.selector);
  const exact = normalize.selector(plan.routing.exact);
  const { capacity, limit, allowedProviders, maxCost } = plan;
  const top = normalize.restrictions({ capacity, limit, ...(allowedProviders && { allowedProviders }),
    ...(maxCost !== undefined && { maxCost }) });
  const origins = Object.fromEntries(originsInOrder.map((origin, i) => [origin, { version: 1, hasPreference: Boolean(selectors[i]) }]));
  origins.demand.top = top;
  if (plan.routing.restrictions) origins.demand.restrictions = normalize.restrictions(plan.routing.restrictions);
  if (registry.restrictions) origins.personalGlobal.restrictions = normalize.restrictions(registry.restrictions);
  if (projectRestrictions) origins.projectRestrictions = {
    ...projectRestrictions, restrictions: normalize.restrictions(projectRestrictions.restrictions),
  };
  // Every map entry is resolved with the other references, before the filters, even keys this run will not use.
  const assignment = registry.preferByAssignment && Object.entries(registry.preferByAssignment)
    .map(([key, name]) => [key, normalize.selector({ target: name }).target]);
  const policy = { strategy, qualityClasses, floors, ...materialize(registry.targets, origins, exact), ...(exact && { exact }) };
  const { preferences } = preferenceChain(policy.targets, selectors);
  const body = { version: 1, policy, origins, preferences };
  if (assignment) {
    // Targets excluded by the filters become null only after materialize.
    const allowed = new Set(policy.targets.map(target => target.id));
    body.version = 2;
    body.assignmentPreferences = Object.fromEntries(assignment.map(([key, canonical]) =>
      [key, allowed.has(canonical) ? canonical : null]));
  }
  return { ...body, digest: sha256(canonicalJson(body)) };
}

export function verifyProjectInventory(routing, baseline) {
  const origin = routing.origins.projectRestrictions;
  const names = Object.keys(baseline.files).filter(file => file.toLowerCase() === projectFile);
  requireValid(origin ? names.length === 1 && names[0] === projectFile && origin.hash === baseline.files[projectFile] : !names.length);
}

// Recompute restrictions over the frozen universe, ignoring preference changes.
export function verifyLiveRouting(root, snapshot) {
  const registry = loadRegistry(root);
  const project = loadProject(root);
  const normalize = normalizer(registry);
  normalize.selector(registry.prefer);
  for (const name of Object.values(registry.preferByAssignment ?? {})) normalize.selector({ target: name });
  for (const entry of Object.values(registry.projects ?? {})) normalize.selector(entry.prefer);
  const { policy, origins } = snapshot;
  requireValid(project?.hash === origins.projectRestrictions?.hash);
  const { targets, effective } = materialize(
    registry.targets.filter(target => policy.effective.allowedTargets.includes(target.id)),
    {
      ...origins,
      personalGlobal: { restrictions: normalize.restrictions(registry.restrictions) },
      projectRestrictions: project && { restrictions: normalize.restrictions(project.restrictions) },
    },
    policy.exact,
  );
  const current = new Map(targets.map(target => [target.id, target]));
  for (const { allowedData, ...target } of policy.targets) {
    const live = current.get(target.id);
    requireValid(live && allowedData.every(item => live.allowedData.includes(item)));
    requireValid(same({ ...target, allowedData }, { ...live, allowedData }));
  }
  const frozen = policy.effective;
  requireValid(effective.capacity >= frozen.capacity && effective.limit >= frozen.limit &&
    (effective.maxCost ?? Infinity) >= (frozen.maxCost ?? Infinity) &&
    effective.minQualityClass <= frozen.minQualityClass && effective.maxQualityClass >= frozen.maxQualityClass);
}

const checkpointInvalid = 'ROUTING_CHECKPOINT_INVALID';

// An AC14 identity-only record can carry adapter, authority, correlation or executionId.
const routeMarkers = ['routingKey', 'routingDecision', 'modeReceipt', 'workspaceId', 'hostId', 'dataClass', 'executionAttempt'];

export function validateRoutingHistory(state) {
  try {
    if ([3,4].includes(state.routing?.version)) return validateState(state);
    requireValid(Array.isArray(state.jobs) && state.jobs.every(job =>
      job && typeof job === 'object' &&
        (!routeMarkers.some(field => has(job, field)) || validArchivedReceipt(state, job))));
  } catch { throw routingError(checkpointInvalid); }
}

export function readRoutingCheckpoint(run, fallbackCode) {
  let snapshot;
  try { snapshot = run.read(); }
  catch (error) {
    if (routingErrorCode(error) === checkpointInvalid) throw error;
    throw routingError(fallbackCode);
  }
  if (isRouted(snapshot.value)) validateRoutingHistory(snapshot.value);
  return snapshot;
}

export function validateRoutingCheckpoint(state, root, runId) {
  try {
    requireValid(!has(state, 'options') && state.root === root && state.runId === runId);
    requireValid(!has(state, 'adapter') || state.adapter === 'paseo');
    if ([3,4].includes(state.routing.version)) return validateState(state);
    // v2 differs from v1 only by the frozen per-assignment map.
    const v2 = has(state.routing, 'version') && state.routing.version === 2;
    fields(state.routing, {
      version: value => value === (v2 ? 2 : 1), policy: Boolean, origins: Boolean, preferences: Array.isArray, digest: hash,
      ...(v2 && { assignmentPreferences: Boolean }),
    });
    const { digest, ...body } = state.routing;
    const { policy, origins, preferences } = body;
    const originFields = { version: versionOne, hasPreference: value => typeof value === 'boolean' };
    fields(origins, {
      demand: value => fields(value, { ...originFields, top: value => fields(value, topFields, topOptional) }, { restrictions }),
      personalProject: value => fields(value, originFields),
      personalGlobal: value => fields(value, originFields, { restrictions }),
      defaults: value => fields(value, originFields),
    }, { projectRestrictions: value => fields(value, { version: versionOne, hash, restrictions }) });
    verifyProjectInventory(state.routing, state.baseline);
    fields(policy, { ...defaultsFields, targets: Array.isArray, effective: Boolean }, { exact: selector });
    validateTargets(policy.targets);
    requireValid(policy.targets.length <= 512 && policy.targets.every(target => target.adapter === (state.adapter ?? 'paseo')));
    const { targets, effective } = materialize(policy.targets, origins, policy.exact);
    requireValid(same(targets, policy.targets) && same(effective, policy.effective));
    const known = new Set(targets.map(target => target.id));
    requireValid(!v2 || assignmentMap(body.assignmentPreferences, value => value === null || known.has(value)));
    requireValid(state.capacity === effective.capacity && state.limit === effective.limit &&
      state.maxCost === (effective.maxCost ?? null) && same(state.allowedProviders, effective.allowedProviders));
    requireValid(preferences.length === originsInOrder.length);
    for (const [i, origin] of originsInOrder.entries()) {
      fields(preferences[i], { origin: value => value === origin, outcome: id }, { selector });
      requireValid(has(preferences[i], 'selector') === origins[origin].hasPreference);
    }
    requireValid(same(preferences, preferenceChain(targets, preferences.map(entry => entry.selector)).preferences));
    requireValid(digest === sha256(canonicalJson(body)));
  } catch { throw routingError(checkpointInvalid); }
  validateRoutingHistory(state);
}
