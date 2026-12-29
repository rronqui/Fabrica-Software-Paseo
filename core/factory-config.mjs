import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { createHash } from 'node:crypto';
import { assignments } from './routing-policy.mjs';
import { assignmentMap, fields, id, list, parseRoutingJson, restrictions, validateRegistry } from './routing-schema.mjs';
import { canonicalJson, inside, loadDefaults, normalizer, readSource } from './routing-config.mjs';

export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
export const digest = value => sha(canonicalJson(value));
export const autonomyModes = Object.freeze(['manual','advance','recover']);
export const positive = n => Number.isSafeInteger(n) && n > 0;
export const text = v => typeof v === 'string' && !!v.trim();
const decision = v=>fields(v,{question:text,answer:text});
const decisionKey = ({question,answer})=>JSON.stringify([question,answer]);
export const decisions = list(decision,true,decisionKey);
// The item limit belongs to each input, before alignment merges the answers.
export const decisionHistory = rows=>Array.isArray(rows) && rows.every(decision) &&
  new Set(rows.map(decisionKey)).size===rows.length;
export function ensure(condition, code = 'ROUTING_REQUEST_INVALID') {
  if (!condition) throw Error(code);
}
export function input(file) {
  ensure(text(file) && !/^[\\/]{2}/.test(file));
  return parseRoutingJson(readSource(path.resolve(file)));
}

function profile(p) {
  const common = { strategy: v => ['balanced', 'fixed'].includes(v),
    restrictions: r => restrictions(r) && !!r.allowedTargets };
  return fields(p, common, p?.strategy === 'balanced' ? { preferByAssignment: v => assignmentMap(v) } :
    { defaultTarget: id, fixedByAssignment: v => assignmentMap(v) });
}

export function validateConfig(config, extended = false) {
  const { profiles, sizing, parallelism, optimization, autonomy, ...registry } = config;
  ensure(!Object.hasOwn(config,'autonomy') || autonomyModes.includes(autonomy),'CONFIG_INVALID');
  validateRegistry(registry, key => path.isAbsolute(key) && path.resolve(key) === key, extended);
  ensure(!registry.preferByAssignment && registry.restrictions?.capacity);
  fields(profiles, { low: profile, high: profile });
  fields(sizing, { tiers: list(t => fields(t, { upTo: positive, limit: positive })) });
  ensure(sizing.tiers.every((t,i,a) => !i || t.upTo > a[i-1].upTo && t.limit >= a[i-1].limit));
  fields(parallelism, { workspace: v => ['shared','worktree'].includes(v),
    mode: v => ['adaptive','static'].includes(v), default: n => positive(n) && n <= registry.restrictions.capacity },
    parallelism.mode === 'adaptive' ? { increaseAfter: positive, decreaseFactor: n => Number.isFinite(n) && n > 0 && n < 1 } : {});
  fields(optimization, { mode: v => v === 'off' || parallelism.mode === 'adaptive' && ['observe','auto'].includes(v) });
  const normalize = normalizer(config);
  normalize.restrictions(config.restrictions);
  normalize.selector(config.prefer);
  for (const entry of Object.values(config.projects ?? {})) normalize.selector(entry.prefer);
  const resolve = target => normalize.selector({target}).target;
  const resolved = {};
  for (const [risk,p] of Object.entries(profiles)) {
    const limits = normalize.restrictions(p.restrictions);
    const fixed = {}, preferences = {};
    for (const [key,value] of Object.entries(p.preferByAssignment ?? {})) preferences[key] = resolve(value);
    if (p.strategy === 'fixed') {
      if (p.defaultTarget) ensure(limits.allowedTargets.includes(resolve(p.defaultTarget)), 'ROUTING_REFERENCE_INVALID');
      for (const key of Object.keys(assignments)) {
        const target = p.fixedByAssignment?.[key] ?? p.defaultTarget;
        ensure(target && limits.allowedTargets.includes(resolve(target)), 'ROUTING_REFERENCE_INVALID');
        fixed[key] = resolve(target);
      }
    }
    resolved[risk] = { restrictions: limits, fixed, preferences };
  }
  return resolved;
}

// Resolve legitimate system aliases above the profile. Below it every component is pinned.
export function loadConfig(root) {
  const defaults = loadDefaults();
  let bytes;
  try {
    const home = homedir(), canonical = fs.realpathSync(home);
    const file = path.join(canonical, '.config','fabrica','factory.json');
    ensure(path.isAbsolute(home) && canonical !== path.parse(canonical).root);
    ensure(!root || ![home,canonical,file,path.join(home,'.config','fabrica','factory.json')].some(p => inside(root,p)));
    const before = fs.statSync(canonical,{bigint:true});
    bytes = readSource(file);
    const after = fs.statSync(home,{bigint:true});
    ensure(fs.realpathSync(home) === canonical && before.dev === after.dev && before.ino === after.ino);
  } catch { throw Error('CONFIG_UNREADABLE'); }
  ensure(bytes,'CONFIG_REQUIRED');
  try {
    const config = parseRoutingJson(bytes);
    return { config, defaults, profiles: validateConfig(config) };
  } catch (e) {
    if (e.message === 'ROUTING_REFERENCE_INVALID') throw e;
    throw Error('CONFIG_INVALID');
  }
}

export function validate() {
  const {config} = loadConfig();
  return {configVersion:config.version,targetCount:config.targets.length};
}
