import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as equal } from 'node:util';
import { verifyTarget } from '../../core/handoff.mjs';
import { requireShipRegistration } from '../bin/lib.mjs';
import { readBinding } from '../../release-bootstrap/scripts/lib/f6-binding.mjs';
import { consistentProtectionControls, readableProtectionSources } from '../../release-bootstrap/scripts/lib/f6-policy.mjs';
import { decideF6, lostF6Controls } from './f6-decision.mjs';
import { generatedVersion, versionIdentity } from './f6-version.mjs';

export const contexts = ['fabrica/review', 'fabrica/validation'];
export const withdrawalResponseLost = Symbol('withdrawalResponseLost');
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export class Refusal extends Error {}
export function requireF6(ok, reason) {
  if (!ok) throw new Refusal(reason);
}
const positive = n => Number.isSafeInteger(n) && n > 0;
const sha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
// Match f6-decision's v1 text rule before folding case, including for stored receipts.
const validExecutionId = id => typeof id === 'string' && id.length > 0 && id.trim() === id;
const checkNames = ['quality', ...contexts];
const regular = file => lstatSync(file, { throwIfNoEntry: false });
const readJSON = file => JSON.parse(readFileSync(file, 'utf8'));
const releaseBranch = ref => /release[-_ ]?please/i.test(ref) || /^release(?:[\/-]|$)/i.test(ref);

// Metadata can rule out a route, but cannot grant the generated-file exemption.
function classify(pr, reconcile) {
  const { user, labels, head, base } = pr;
  const reason = 'classe de PR incerta ou versão';
  requireF6(typeof head.ref === 'string' && head.ref && typeof user?.login === 'string' && user.login &&
    Array.isArray(labels) && labels.every(label => typeof label?.name === 'string'), reason);
  if (user.type === 'Bot' && user.login === 'github-actions[bot]') {
    requireF6(reconcile && head.ref.startsWith('release-please--branches--' + base.ref + '--components--') &&
      !labels.some(l => /^autorelease:/i.test(l.name) && l.name !== 'autorelease: pending' && !pr.merged), reason);
    // Preserve the target and auto-merge state even when the title is unreadable.
    return 'version';
  }
  requireF6(user.type === 'User' && !releaseBranch(head.ref) && !/release[-_ ]?please|^github-actions\[bot\]$/i.test(user.login) &&
    !/^(?:release\b|chore(?:\([^)]*\))?!?:\s*release\b)/i.test(pr.title ?? '') &&
    !labels.some(l => /^autorelease:|^release[- ]please/i.test(l.name)), reason);
  return 'product';
}

// Compare JSON values independently of object key order. Only the coordinator's
// evaluation record can authorize a replacement decision.
function fingerprint(input) {
  return digest(JSON.stringify(input, (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]))
      : value));
}

function outside(root, file) {
  const rel = path.relative(root, file);
  return path.isAbsolute(rel) || rel === '..' || rel.startsWith('..' + path.sep);
}

// Resolve the parent even when only the bootstrap recovery reservation exists.
function external(root, file) {
  requireF6(file && path.isAbsolute(file) && outside(root, file), 'configuração externa obrigatória');
  const actual = path.join(realpathSync(path.dirname(file)), path.basename(file));
  const stat = regular(actual);
  requireF6(outside(root, actual) && (!stat || (stat.isFile() && stat.nlink === 1)),
    'arquivo privado inválido');
  return actual;
}

// Only a complete context name signals adoption. Inspect both representations
// before checking consistency so a real indication takes precedence.
const reservedContext = name => typeof name === 'string' && contexts.includes(name.toLowerCase());
const reservedCheck = item => reservedContext(item?.context);

function rulesIndication(rules) {
  return Array.isArray(rules) && rules.some(rule => rule?.type === 'required_status_checks' &&
    Array.isArray(rule.parameters?.required_status_checks) && rule.parameters.required_status_checks.some(reservedCheck));
}

function protectionIndication(source) {
  const status = source?.required_status_checks;
  return (Array.isArray(status?.contexts) && status.contexts.some(reservedContext)) ||
    (Array.isArray(status?.checks) && status.checks.some(reservedCheck));
}

function localRules(root) {
  const file = path.join(root, '.github', 'ruleset.json');
  if (!regular(file)) return [];
  requireF6(regular(file).isFile() && !outside(root, realpathSync(file)), 'ruleset local inválido');
  return readJSON(file)?.rules;
}

function readableRule(rule) {
  return typeof rule?.type === 'string' && rule.type.trim() && (rule.type !== 'required_status_checks' ||
    Array.isArray(rule.parameters?.required_status_checks));
}

function readableRules(rules) {
  return Array.isArray(rules) && rules.every(rule => readableRule(rule) && (rule.type !== 'required_status_checks' ||
    rule.parameters.required_status_checks.every(item => typeof item?.context === 'string' && item.context.trim())));
}

// Validate each v1 snapshot independently. Never borrow missing app IDs from
// another response or discard URLs nested in the actual controls.
function normalizeProtection(protection, { legacy = false } = {}) {
  const { summary, full } = protection ?? {};
  const check = ok => requireF6(ok, 'proteção clássica inconsistente');
  check(typeof summary?.enabled === 'boolean');
  function controls(source) {
    const status = source?.required_status_checks;
    const names = status?.contexts;
    check(Array.isArray(names) && names.every(name => typeof name === 'string' && name.trim()) &&
      new Set(names).size === names.length);
    const normalized = { ...status, contexts: [...names].sort() };
    if (status.checks !== undefined) {
      check(Array.isArray(status.checks) && status.checks.length === names.length);
      const pairs = new Map();
      for (const item of status.checks) {
        check(item && !pairs.has(item.context) && (item.app_id === null || positive(item.app_id)));
        pairs.set(item.context, item);
      }
      check(names.every(name => pairs.has(name)));
      normalized.checks = normalized.contexts.map(name => pairs.get(name));
      if (!summary.enabled && !names.length) delete normalized.checks;
    }
    const reviews = source.required_pull_request_reviews;
    if (reviews != null) {
      const count = reviews.required_approving_review_count;
      check(Number.isSafeInteger(count) && count >= 0);
      // Independent approvals are valid in legacy repositories. Only F6 forbids them.
      if (!legacy) check(count === 0 && !reviews.require_code_owner_reviews && !reviews.require_last_push_approval);
    }
    const { url, ...rest } = source;
    return { ...rest, required_status_checks: normalized };
  }
  const brief = controls(summary);
  const { enabled, required_status_checks: status } = brief;
  const detail = enabled ? controls(full) : null;
  check(consistentProtectionControls(brief, detail));
  if (!enabled) {
    check(full === null && !status.contexts.length && !brief.required_pull_request_reviews &&
      !Object.values(brief).some(control => control?.enabled === true));
    return { ...protection, summary: brief };
  }
  const complete = detail.required_status_checks;
  const { contexts: names, checks } = status;
  check(typeof detail.enforce_admins?.enabled === 'boolean' &&
    (detail.enabled === undefined || detail.enabled === true) && typeof complete.strict === 'boolean' &&
    equal(names, complete.contexts) && (!checks || !complete.checks || equal(checks, complete.checks)));
  return { ...protection, summary: brief, full: detail };
}

// The ruleset and effective-rules endpoints may order the same requirements
// differently and represent an unrestricted integration as null or absent.
function normalizeRules(rules) {
  const compare = key => (a, b) => a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0;
  requireF6(Array.isArray(rules), 'ruleset incompleto');
  const result = structuredClone(rules);
  for (const rule of result) {
    if (rule.type !== 'required_status_checks') continue;
    const checks = rule.parameters?.required_status_checks;
    requireF6(Array.isArray(checks) && checks.every(c => typeof c?.context === 'string' && c.context.trim() &&
      (c.integration_id == null || positive(c.integration_id))) &&
      new Set(checks.map(c => c.context.toLowerCase())).size === checks.length, 'contextos de regra inválidos');
    for (const item of checks) if (item.integration_id === null) delete item.integration_id;
    checks.sort(compare('context'));
  }
  return result.sort(compare('type'));
}

function validatePolicy(policy, repo, host, rules, protection, api) {
  const { previous, requiredChecks, state } = policy;
  const branch = 'refs/heads/' + repo.default_branch;
  requireF6(policy.policyVersion === 1 && ['active', 'preparing'].includes(state) &&
    policy.host === host && policy.repositoryId === String(repo.id) && policy.branch === branch &&
    policy.strict === true && policy.requirePullRequest === true && policy.allowAutoMerge === true &&
    repo.allow_auto_merge === true && repo.permissions?.push === true && repo.fork === false &&
    repo.allow_squash_merge !== false, 'política v1 ou autorização divergente');
  const observed = normalizeProtection(protection);
  const additional = observed.summary.required_status_checks.contexts;
  requireF6(equal(observed, normalizeProtection(policy.protection)) && equal(policy.additional, additional) &&
    positive(previous?.id) && previous.enforcement === 'active' && previous.target === 'branch' &&
    previous.conditions?.ref_name?.include?.some(ref => [branch, '~DEFAULT_BRANCH', '~ALL'].includes(ref)) &&
    equal(previous.bypass_actors, []), 'proteção original divergente');
  const current = api('/rulesets/' + previous.id);
  const own = [];
  for (const { ruleset_id, ruleset_source, ruleset_source_type, ...rule } of rules) {
    requireF6(ruleset_id === previous.id && ruleset_source === repo.full_name && ruleset_source_type === 'Repository',
      'origem de regra incompatível');
    own.push(rule);
  }
  const effective = normalizeRules(own);
  requireF6(current.source === repo.full_name && current.source_type === 'Repository' &&
    equal(normalizeRules(current.rules), effective), 'regras efetivas divergentes');
  for (const key of ['id', 'name', 'target', 'enforcement', 'conditions', 'bypass_actors']) {
    requireF6(equal(current[key], previous[key]), 'ruleset divergente');
  }
  // The sole permitted delta on activation is the pair of unrestricted contexts.
  const expected = structuredClone(previous.rules);
  if (state === 'active') {
    for (const rule of expected.filter(r => r.type === 'required_status_checks')) {
      rule.parameters.required_status_checks.push(...contexts.map(context => ({ context })));
    }
  }
  requireF6(equal(normalizeRules(expected), effective), 'regra original alterada');
  const pulls = rules.filter(r => r.type === 'pull_request');
  const checks = own.filter(r => r.type === 'required_status_checks');
  requireF6(pulls.length === 1 && !rules.some(r => r.type === 'merge_queue') &&
    pulls.every(r => r.parameters.required_approving_review_count === 0 &&
      !r.parameters.require_code_owner_review && !r.parameters.require_last_push_approval &&
      (!r.parameters.allowed_merge_methods || r.parameters.allowed_merge_methods.includes('squash'))) &&
    checks.length === 1 && checks[0].parameters.strict_required_status_checks_policy === true,
    'proteção estrita de PR incompatível');
  const names = checks[0].parameters.required_status_checks;
  requireF6(!additional.some(name => contexts.includes(name.toLowerCase())),
    'origem ambígua nas proteções adicionais');
  requireF6(Array.isArray(requiredChecks) && new Set(requiredChecks.map(c => c.name)).size === requiredChecks.length &&
    checkNames.every(name => requiredChecks.some(c => c.name === name)), 'requiredChecks incompleto');
  const origins = Object.fromEntries(requiredChecks.map(c => [c.name, c.origin]));
  const app = Number(origins.quality?.split(':')[1]);
  const user = Number(origins[contexts[0]]?.split(':')[1]);
  requireF6(positive(app) && positive(user) && origins.quality === 'app:' + app &&
    contexts.every(name => origins[name] === 'user:' + user), 'origens de requiredChecks inválidas');
  for (const { name, origin } of requiredChecks) {
    const found = names.filter(c => c.context === name);
    const status = contexts.includes(name);
    const count = status && state === 'preparing' ? 0 : 1;
    requireF6(found.length === count && found.every(c => status ? c.integration_id == null :
      positive(c.integration_id) && origin === 'app:' + c.integration_id), 'requiredChecks divergente');
  }
  return { app, user };
}

// Read raw objects only. No checkout, smudge filters, diff drivers or replace refs.
function readTree(git, commit, paths) {
  const listing = git(['ls-tree', '-r', '-z', '--full-tree', commit, ...(paths ? ['--', ...paths] : [])]);
  const entries = new TextDecoder('utf-8', { fatal: true }).decode(listing).split('\0');
  requireF6(entries.pop() === '', 'árvore incompleta');
  const files = entries.map(row => {
    const match = /^(100644|100755) blob ([0-9a-f]{40})\t(.+)$/.exec(row);
    requireF6(match && !match[3].includes('\\') && !match[3].includes(':') &&
      !match[3].split('/').some(p => ['', '.', '..'].includes(p)), 'objeto Git incompatível');
    return match.slice(1);
  });
  const tree = new Map();
  if (!files.length) return tree;
  const data = git(['cat-file', '--batch'], files.map(([, oid]) => oid + '\n').join(''));
  let offset = 0;
  for (const [mode, oid, name] of files) {
    const end = data.indexOf(10, offset);
    const header = data.toString('ascii', offset, end).split(' ');
    const size = Number(header[2]);
    requireF6(end > offset && header[0] === oid && header[1] === 'blob' &&
      Number.isSafeInteger(size) && size >= 0 && !tree.has(name), 'blob Git ausente');
    const bytes = data.subarray(end + 1, end + 1 + size);
    offset = end + 2 + size;
    requireF6(data[offset - 1] === 10 && createHash('sha1').update('blob ' + size + '\0')
      .update(bytes).digest('hex') === oid, 'blob Git divergente');
    tree.set(name, { bytes, mode, digest: digest(bytes) });
  }
  requireF6(offset === data.length, 'lote Git divergente');
  return tree;
}

function localBytes(root, name) {
  const file = path.resolve(root, name);
  requireF6(!outside(root, file) && regular(file)?.isFile() && !path.relative(file, realpathSync(file)),
    'arquivo de origem inválido');
  return readFileSync(file);
}

// Support the documented text profile only. A more specific or ambiguous rule
// needs a separate proof, never an inferred digest from the evaluated inventory.
function equivalent(tree, name, bytes, original, expected) {
  const attrs = tree.get('.gitattributes')?.bytes.toString('utf8').split(/\r?\n/)
    .map(line => line.trim()).filter(line => line && !line.startsWith('#'));
  const dirs = name.split('/').slice(0, -1);
  requireF6(attrs?.length === 1 && /^\*\s+text(?:=auto)?\s+eol=lf$/.test(attrs[0]) &&
    !dirs.some((_, i) => tree.has(dirs.slice(0, i + 1).join('/') + '/.gitattributes')) &&
    digest(original) === expected && !original.includes(0) && !bytes.includes(13) &&
    Buffer.from(original.toString('latin1').replace(/\r\n/g, '\n'), 'latin1').equals(bytes),
    'normalização não comprovada');
}

function generatedRelease(base, head, target) {
  let version;
  try { version = generatedVersion(base, head, target); }
  catch { throw new Refusal('rejected:generated'); }
  requireF6(version, 'mismatch:generated');
  return { version, releaseTitle: 'chore(' + target.baseRef + '): release ' + version };
}

function inventory(git, root, target, material, title, observation, generation) {
  const { evaluated, baseBytes = {} } = material;
  const delivered = { base: {}, head: {} };
  const evidence = [];
  const base = readTree(git, target.baseSha);
  const head = readTree(git, target.headSha);
  let generated;
  if (target.prClass === 'version') {
    const { version, releaseTitle } = generatedRelease(base, head, target);
    observation.releaseTitle = releaseTitle;
    // An unreadable title blocks progress in publish, but proves no loss here.
    requireF6([title, observation.initialTitle].every(value => typeof value !== 'string' || value === releaseTitle),
      'mismatch:generated');
    // Keep only the Git-confirmed version if reconstruction stops below.
    generation.version = version;
    generated = { version, target, delivered, releaseTitle };
  } else {
    const manifest = '.release-please-manifest.json';
    const version = tree => tree.has('package.json') ? JSON.parse(tree.get('package.json').bytes).version : null;
    requireF6(base.get(manifest)?.digest === head.get(manifest)?.digest && version(base) === version(head),
      'PR de versão incompatível');
  }
  for (const [side, tree] of [['base', base], ['head', head]]) {
    for (const [name, blob] of tree) {
      const expected = evaluated[side][name]?.digest;
      let hash = blob.digest;
      if (expected && hash !== expected) {
        const raw = side === 'base' ? Buffer.from(baseBytes[name], 'base64') : localBytes(root, name);
        requireF6(side !== 'base' || raw.toString('base64') === baseBytes[name], 'base64 de origem inválido');
        equivalent(tree, name, blob.bytes, raw, expected);
        hash = digest(raw);
        evidence.push({ side, name, git: blob.digest, original: hash });
      }
      Object.defineProperty(delivered[side], name, { enumerable: true, value: { digest: hash, mode: blob.mode } });
    }
  }
  for (const name of Object.keys(evaluated.base)) {
    if (base.has(name) || head.has(name)) continue;
    const blob = evaluated.base[name];
    requireF6(equal(blob, evaluated.head[name]) && digest(localBytes(root, name)) === blob.digest &&
      git(['check-ignore', '--no-index', '-z', '--stdin'], name + '\0').equals(Buffer.from(name + '\0')),
      'arquivo privado sem comprovação');
    evidence.push({ name, ignored: true, digest: blob.digest });
    for (const side of ['base', 'head']) {
      Object.defineProperty(delivered[side], name, { enumerable: true, value: { ...blob } });
    }
  }
  return { delivered, evidence, generated };
}

// Windows can preserve mixed-case names even though lookups ignore case.
const privateGitKeys = new Set(['GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN',
  'FABRICA_PROOF', 'FABRICA_POLICY', 'FABRICA_RUN_ID', 'FABRICA_RUN_ROOT']);

export function gitEnvironment() {
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => !privateGitKeys.has(key.toUpperCase())));
}

export function github({ root, repository, host, now = Date.now, reconcile = false, branch, url, runId }) {
  root = realpathSync(root);
  requireF6(/^[\w.-]+\/[\w.-]+$/.test(repository) && /^[\w.-]+$/.test(host), 'destino inválido');
  const gitEnv = { ...gitEnvironment(), GIT_NO_REPLACE_OBJECTS: '1', GIT_NO_LAZY_FETCH: '1' };
  let deadline = Infinity;
  function run(command, args, input) {
    const timeout = Math.min(30000, deadline - now());
    requireF6(timeout > 0, 'prazo expirado, confirmação pendente');
    return execFileSync(command, args, { cwd: root, input, timeout, maxBuffer: 256 * 1024 * 1024,
      env: command === 'git' ? gitEnv : process.env, stdio: 'pipe', windowsHide: true });
  }
  const git = (args, input) => run('git', args, input);
  function api(route, options = [], withdrawal = false) {
    const resource = route === 'user' ? route : 'repos/' + repository + route;
    const response = run('gh', ['api', resource, '--hostname', host, ...options]);
    // Only a successful withdrawal command with no bytes can bypass JSON parsing.
    if (withdrawal && Buffer.byteLength(response) === 0) return withdrawalResponseLost;
    return JSON.parse(response);
  }
  function list(route, field) {
    const pages = api(route + (route.includes('?') ? '&' : '?') + 'per_page=100', ['--paginate', '--slurp']);
    requireF6(Array.isArray(pages) && pages.length > 0, 'paginação inconclusiva');
    const items = pages.flatMap(page => {
      const rows = field ? page[field] : page;
      requireF6(Array.isArray(rows), 'resposta de lista inválida');
      return rows;
    });
    if (field) requireF6(pages.every(p => p.total_count === items.length), 'paginação incompleta');
    return items;
  }

  function protection() {
    const repo = api('');
    requireF6(repo.full_name === repository && positive(repo.id) && repo.default_branch, 'repositório divergente');
    const branch = encodeURIComponent(repo.default_branch);
    const rules = list('/rules/branches/' + branch);
    const record = api('/branches/' + branch);
    const summary = record.protection;
    const hasContexts = Array.isArray(summary?.required_status_checks?.contexts);
    requireF6(record.name === repo.default_branch && sha(record.commit?.sha) &&
      typeof summary?.enabled === 'boolean' && (summary.enabled || hasContexts), 'proteção inconclusiva');
    // An incomplete summary cannot be repaired by detail. Check recovery and adoption first.
    const full = summary.enabled && hasContexts ? api('/branches/' + branch + '/protection') : null;
    const configured = process.env.FABRICA_POLICY === undefined ? null : external(root, process.env.FABRICA_POLICY);
    const target = { host, repositoryId: String(repo.id), branch: 'refs/heads/' + repo.default_branch };
    const discover = () => readBinding(root, target, configured).value;
    const binding = discover();
    const file = binding ? external(root, binding.path) : configured;
    requireF6(!binding?.acquisition && !binding?.cleanup && (!file || !regular(file + '.lock')),
      'reserva de recuperação da política');
    if (!file || !regular(file)) {
      const reconcilePolicy = 'indício de adesão sem política, reconciliar';
      requireF6(!binding && !process.env.FABRICA_PROOF, reconcilePolicy);
      const project = localRules(root);
      requireF6(!rulesIndication(project) && !discover() && (!file || (!regular(file) && !regular(file + '.lock'))) &&
        !rulesIndication(rules) && ![summary, full].some(protectionIndication), reconcilePolicy);
      // Legacy needs readable sources even when both agree on the same malformed data.
      requireF6(readableRules(rules) && readableRules(project), 'proteção inconclusiva');
      requireF6(!summary.enabled || readableProtectionSources({ summary, full }), 'proteção clássica inconsistente');
      normalizeProtection({ summary, full }, { legacy: true });
      return { legacy: true, repo };
    }
    requireF6(hasContexts && rules.every(readableRule), 'proteção inconclusiva');
    requireF6(outside(root, realpathSync(fileURLToPath(import.meta.url))), 'use a distribuição externa');
    requireF6(record.protected === true, 'branch sem proteção efetiva');
    const policy = readJSON(file);
    const { app, user } = validatePolicy(policy, repo, host, rules, { summary, full }, api);
    requireF6(api('user').id === user && equal(discover(), binding) && !regular(file + '.lock') && equal(readJSON(file), policy),
      'emissor ou política divergente');
    return { policy, file, repo, app, user, baseSha: record.commit.sha };
  }

  function proof(expected, renewal, approval, pr, observation = {}) {
    // The primary file and the renewal record can fail with the same diagnostic.
    let stage = 'proof';
    let input, candidate, rejected;
    const generation = {};
    let rootVerified = false;
    const suspended = renewal?.suspended === true;
    const onRejected = !approval && !suspended ? controls => { rejected = controls; } : undefined;

    // Only a refusal bound to the original proof can become a first failure
    // or be compared on retry, including when reconstruction stopped early.
    function bindRejection(refusal, releaseTitle) {
      if (!rejected?.review && !rejected?.validation) return refusal;
      try {
        verifyTarget({ expected, proven: input.proven });
        refusal.fingerprint = observation.fingerprint ?? fingerprint(input);
        refusal.stage = 'decision';
        if (releaseTitle) {
          refusal.releaseTitle = releaseTitle;
          // Retain the original executions for renewal after suspension.
          if (Array.isArray(input.review?.returns)) {
            const ids = [...input.review.returns, input.validation].map(row => row?.executionId);
            if (ids.every(validExecutionId)) {
              observation.executions = ids.map(id => id.toLowerCase());
            } else if (observation.compareLegacy && ids.every(id => typeof id === 'string' && id.trim())) {
              // Pre-Q110 folded case without trimming. Never use these IDs for renewal.
              observation.legacyExecutions = ids.map(id => id.toLowerCase());
            }
          }
        }
        observation.rejected = rejected;
      } catch { /* An unbound refusal cannot authorize a first failure. */ }
      return refusal;
    }

    try {
      const file = external(root, process.env.FABRICA_PROOF);
      input = readJSON(file);
      // A missing ID is already ineligible. Preserve the loss checks for broken proofs.
      if (input?.material?.report?.context?.run_id) checkRegistration(input.material);
      // Compare the original JSON before reconstruction. An unreadable file
      // proves no substitution, and eligible versions split off the trial.
      if (observation.compareInput) observation.fingerprint = fingerprint(input);
      stage = 'material';
      candidate = { ...input, expected };
      requireF6(!path.relative(realpathSync(input.material.root), root), 'raiz da prova divergente');
      rootVerified = true;
      const { delivered, evidence, generated } = inventory(git, root, expected, input.material, pr?.title, observation, generation);
      candidate.material = { ...input.material, delivered };
      const result = decideF6(candidate, { generated, withdrawal: { suspended, approval, onRejected } });
      if (!result.eligible) {
        return bindRejection({ ...result, stage: 'decision' }, generated?.releaseTitle);
      }
      const { review, validation } = input;
      const executions = [...review.returns, validation].map(row => row.executionId.toLowerCase());
      const decision = { ...result, evidence, executions };
      if (generated) {
        // Bind the whole trial separately so a substitution within one
        // validation cannot invalidate an otherwise unchanged review.
        const { release, ...material } = input.material;
        decision.fingerprint = fingerprint({ ...input, material });
        decision.releaseDigest = fingerprint(release);
      } else decision.fingerprint = fingerprint(input);
      if (renewal) {
        stage = 'renewal';
        // The coordinator's independent record lives beside the trusted proof.
        // Never resolve a path supplied by the candidate or accept a digest as a new evaluation.
        const { previous, events } = renewal;
        const binding = { target: expected, events, replaces: previous.ref, suspendedAt: previous.suspendedAt };
        const source = readJSON(external(root, file + '.renewal.json'));
        const { completedAt } = source;
        requireF6(equal(input.renewal, binding) && equal(source, { ...binding, completedAt, review, validation }) &&
          Number.isSafeInteger(binding.suspendedAt) && Number.isSafeInteger(completedAt) &&
          completedAt > binding.suspendedAt && completedAt <= now(), 'reavaliação sem vínculo vigente');
        const uncertain = 'execução anterior ou incerta';
        requireF6(executions.length >= 3, uncertain);
        for (let old = previous; old; old = old.previous) {
          const { eligible, stage, fingerprint, releaseTitle, executions: prior } = old.proof;
          // bindRejection records the validator even for an explicit empty return list.
          const bound = eligible === false && stage === 'decision' && fingerprint && releaseTitle;
          if (!eligible && prior === undefined && !(bound && old.suspendedAt)) continue;
          requireF6((eligible || bound) && Array.isArray(prior) && prior.length >= (eligible ? 3 : 1) &&
            prior.every(id => validExecutionId(id) && !executions.includes(id.toLowerCase())), uncertain);
        }
        decision.renewal = { ...binding, completedAt };
      }
      return decision;
    } catch (error) {
      // A fallback title read below cannot establish a generated release for
      // publication. Only inventory's own confirmed title can do that.
      const releaseTitle = observation.releaseTitle;
      // The pinned trees can still establish the release title if the early
      // proof read failed. This observation cannot make the proof eligible.
      if (observation.checkTitle && !observation.releaseTitle) {
        try {
          const base = readTree(git, expected.baseSha);
          const head = readTree(git, expected.headSha);
          observation.releaseTitle = generatedRelease(base, head, expected).releaseTitle;
        } catch { /* Keep the original refusal and compare on the next inventory. */ }
      }
      // A failed reconstruction provides no delivered inventory. The original
      // inputs can still independently prove loss before the first Git read.
      const refusal = { eligible: false, stage, missing: error.code === 'ENOENT', reason: 'E_QUALITY:' +
        (error instanceof Refusal ? error.message : 'inconclusive:material') };
      if (stage === 'material') {
        const collect = onRejected && rootVerified && expected.prClass === 'version' && generation.version &&
          candidate.route === 'direct' && releaseTitle && pr?.title === releaseTitle;
        const bothLost = error instanceof Refusal && (!suspended || error.message.endsWith(':generated'));
        const losses = (!bothLost || collect) && lostF6Controls(candidate, {
          suspended, approval, reconstructed: false, rootVerified, onRejected: collect ? onRejected : undefined,
          generated: collect ? generation : undefined,
        });
        refusal.lost = bothLost ? { review: true, validation: true } : losses;
        if (collect) return bindRejection(refusal, releaseTitle);
      }
      return refusal;
    }
  }

  function pull(number, observeDestination) {
    const pr = api('/pulls/' + number);
    // A rejected response can disprove the intended destination, never authorize it.
    observeDestination?.(pr);
    requireF6(pr.number === number && pr.html_url === 'https://' + host + '/' + repository + '/pull/' + number &&
      sha(pr.head?.sha) && sha(pr.base?.sha) && typeof pr.draft === 'boolean' &&
      typeof pr.merged === 'boolean' && (pr.auto_merge === null || positive(pr.auto_merge?.enabled_by?.id)),
      'leitura do PR inconclusiva');
    return { ...pr, prClass: classify(pr, reconcile) };
  }

  function versionRef({ repo, baseSha }) {
    const base = readTree(git, baseSha, ['release-please-config.json', 'package.json']);
    return versionIdentity(base, repo.default_branch)?.sourceRef;
  }

  function validateDestination(pr, config, branch) {
    const { repo, baseSha } = config;
    const { head, base } = pr;
    requireF6(base.repo?.id === repo.id && base.repo.full_name === repository && base.ref === repo.default_branch &&
      head.repo?.id === repo.id && head.repo.full_name === repository && head.ref &&
      (!branch || head.ref === branch), 'destino ou origem do PR divergente');
    requireF6(pr.merged ? pr.state === 'closed' : pr.state === 'open' && base.sha === baseSha,
      'PR fechado ou base divergente');
    requireF6(pr.prClass === 'product' || (pr.prClass === 'version' && reconcile &&
      config.policy.state === 'active'), 'classe de PR ou política incompatível');
  }

  function pullHistory(pr) {
    const events = list('/issues/' + pr.number + '/events');
    const merge = events.findIndex(e => e.event === 'merged');
    requireF6(pr.merged ? merge >= 0 && sha(pr.merge_commit_sha) && events[merge].commit_id === pr.merge_commit_sha
      : merge < 0, 'evento de merge ausente ou divergente');
    const generation = [];
    const eventTypes = [];
    const seen = new Set();
    for (const [index, event] of events.entries()) {
      requireF6(typeof event.event === 'string' && event.event && positive(event.id) && !seen.has(event.id),
        'histórico do PR inconclusivo');
      seen.add(event.id);
      if (!['closed', 'reopened', 'base_ref_changed', 'head_ref_force_pushed', 'merged'].includes(event.event)) continue;
      // GitHub can append a closed event without a commit immediately after
      // the verified merge. Check adjacency in the original paginated stream.
      if (index === merge || (pr.merged && index === merge + 1 && event.event === 'closed' &&
        (event.commit_id === null || event.commit_id === pr.merge_commit_sha))) continue;
      requireF6(!pr.merged || index < merge, 'histórico após merge divergente');
      generation.push(event.id);
      eventTypes.push(event.event);
    }
    return { generation, eventTypes };
  }

  // Verify only the past merge. This read yields no target for an active decision.
  function verifyHistoricalMerge(pr, config, branch) {
    requireF6(pr.merged, 'evento de merge ausente ou divergente');
    validateDestination(pr, config, branch);
    pullHistory(pr);
  }

  function target(pr, config, branch, onShared) {
    validateDestination(pr, config, branch);
    const { head, base, number } = pr;
    const open = list('/pulls?state=open');
    if (open.some(p => p?.head?.sha === head.sha && p.number !== number)) {
      onShared?.();
      throw new Refusal('ponta compartilhada, reavaliar');
    }
    requireF6(open.every(p => sha(p?.head?.sha) && positive(p.number)) &&
      open.filter(p => p.head.sha === head.sha).length === (pr.merged ? 0 : 1), 'lista de PRs divergente');
    return {
      expected: { host, repositoryId: config.repo.id, repository, prNumber: number, prClass: pr.prClass,
        baseRef: base.ref, baseSha: base.sha, sourceRepository: head.repo.full_name, sourceRef: head.ref, headSha: head.sha },
      ...pullHistory(pr),
    };
  }

  const statuses = commit => list('/commits/' + commit + '/statuses');
  const checks = commit => list('/commits/' + commit + '/check-runs?filter=latest', 'check_runs');

  function validateCheckShas(runs, commit) {
    // Every page must describe this commit, even when another SHA supplies CI.
    for (const job of runs) {
      requireF6(job?.head_sha === commit, job?.name === 'quality'
        ? 'quality ausente ou de outra origem (SHA divergente)' : 'SHA do check divergente');
    }
  }

  function qualityCandidate(runs) {
    const jobs = runs.filter(job => job.name.toLowerCase() === 'quality');
    requireF6(jobs.length === 0 || (jobs.length === 1 && jobs[0].name === 'quality'),
      'quality ausente ou de outra origem');
    return jobs[0];
  }

  function quality(job, commit, app, pr) {
    requireF6(job && positive(job.id) && job.app?.id === app &&
      job.app.slug === 'github-actions' && job.head_sha === commit, 'quality ausente ou de outra origem');
    if (pr) {
      const links = job.pull_requests;
      requireF6(Array.isArray(links) && links.length === 1 && links[0]?.number === pr.number &&
        links[0].head?.sha === pr.head.sha && links[0].base?.sha === pr.base.sha, 'quality sem vínculo único ao PR');
    }
    if (job.status === 'completed' && job.conclusion === 'success') return { id: job.id, commit, state: 'success' };
    requireF6(['queued', 'in_progress', 'pending'].includes(job.status) && job.conclusion === null,
      'quality sem sucesso explícito');
    return { id: job.id, commit, state: 'pending' };
  }

  function validatedStatuses(commit) {
    const history = statuses(commit);
    for (const status of history) {
      requireF6(typeof status?.context === 'string' && status.context.trim() &&
        (!checkNames.includes(status.context.toLowerCase()) || contexts.includes(status.context)),
        'contexto de status ambíguo');
    }
    return history;
  }

  // Inspect reserved names even on SHAs where no CI result is required.
  function inspectChecks(commit) {
    const runs = checks(commit);
    requireF6(runs.every(job => typeof job?.name === 'string' && job.name.trim() &&
      !contexts.includes(job.name.toLowerCase())), 'check inválido ou homônimo de status');
    // Report name collisions across all pages before a mismatched SHA.
    const candidate = qualityCandidate(runs);
    validateCheckShas(runs, commit);
    return candidate;
  }

  function statusHistory(head, user) {
    const history = validatedStatuses(head);
    const latest = {};
    for (const status of history) {
      if (!contexts.includes(status.context) || latest[status.context]) continue;
      requireF6(status.creator?.id === user && positive(status.id), 'emissor de status divergente');
      latest[status.context] = status;
    }
    return { latest, history };
  }

  function results(pr, { user, app }, latest = statusHistory(pr.head.sha, user).latest) {
    const head = pr.head.sha;
    const runs = checks(head);
    validateCheckShas(runs, head);
    requireF6(!runs.some(job => contexts.includes(job.name.toLowerCase())), 'check homônimo de status');
    let temporary = [];
    const merge = pr.merge_commit_sha;
    if (merge !== null) {
      requireF6(sha(merge), 'merge temporário incerto');
      const obj = api('/git/commits/' + merge);
      requireF6(obj.sha === merge && equal(obj.parents.map(p => p.sha), [pr.base.sha, head]),
        'base ou ponta do merge temporário divergente');
      temporary = checks(merge);
      validateCheckShas(temporary, merge);
      requireF6(!temporary.some(job => contexts.includes(job.name.toLowerCase())) &&
        !statuses(merge).some(s => checkNames.includes(s.context.toLowerCase())), 'contexto ambíguo no merge temporário');
    }
    function ci() {
      // Check both SHAs for collisions before selecting the result to evaluate.
      const headJob = qualityCandidate(runs);
      const mergeJob = qualityCandidate(temporary);
      return mergeJob ? quality(mergeJob, merge, app, pr) : quality(headJob, head, app, pr);
    }
    return { latest, ci };
  }

  function integrated(pr, config, receipt) {
    const commit = pr.merge_commit_sha;
    const target = receipt?.target;
    requireF6(pr.merged && pr.state === 'closed' && sha(commit) && target?.prNumber === pr.number &&
      pr.head.sha === target.headSha && pr.head.ref === target.sourceRef && pr.base.ref === target.baseRef &&
      pr.base.repo?.id === target.repositoryId && target.repositoryId === config.repo.id &&
      !receipt.revoked && (target.prClass === 'version' ? !receipt.merge && pr.auto_merge === null :
        receipt.merge && receipt.actions.some(a => a.operation === 'merge')),
      'sem prova íntegra, suspender entrega');
    const final = api('/git/commits/' + commit);
    const head = api('/git/commits/' + pr.head.sha);
    requireF6(final.sha === commit && config.baseSha === commit && head.sha === pr.head.sha &&
      sha(head.tree?.sha) && final.tree?.sha === head.tree.sha && equal(final.parents.map(p => p.sha), [target.baseSha]),
      'commit integrado divergente, suspender entrega');
    validatedStatuses(commit);
    return quality(inspectChecks(commit), commit, config.app);
  }

  function checkRegistration(material) {
    try { requireShipRegistration(root, material, { mandatory: true }); }
    catch { throw new Refusal('registro da demanda ausente, inválido ou divergente'); }
    runId ??= material.report.context.run_id;
    requireF6(material.report.context.run_id === runId, 'registro divergente');
  }

  function prepare(readExisting = (_, number) => pull(number)) {
    requireF6(!releaseBranch(branch), 'classe de PR incerta ou versão');
    const config = protection();
    if (url) requireF6(readExisting(config, Number(url.split('/').at(-1))).prClass === 'product', 'PR de versão incompatível');
    if (!config.legacy) {
      requireF6(config.policy.state === 'active', 'preparação permite apenas reconcile em rascunho');
      const file = external(root, process.env.FABRICA_PROOF);
      requireF6(regular(file) && file !== config.file, 'E_QUALITY:prova privada ausente');
      checkRegistration(readJSON(file).material);
      config.runId = runId;
    }
    return config;
  }

  return {
    prepare,
    protection, proof, pull, versionRef, target, verifyHistoricalMerge, results, statuses, statusHistory, integrated,
    validatedStatuses, inspectChecks,
    limit: until => { deadline = until; },
    post: (head, context, state, description, withdrawal = false) => api('/statuses/' + head,
      ['-X', 'POST', '-f', 'context=' + context, '-f', 'state=' + state, '-f', 'description=' + description],
      withdrawal && state === 'failure'),
    disable: url => run('gh', ['pr', 'merge', url, '--disable-auto']),
    merge: (url, head) => run('gh', ['pr', 'merge', url, '--auto', '--squash', '--match-head-commit', head]),
  };
}
