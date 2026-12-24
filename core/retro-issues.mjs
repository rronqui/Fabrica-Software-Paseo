// Retrospective recommendations as GitHub issues (contract §18).
// prepare and status are local; publish is interactive, per item, by the protected operator.
// Dependencies are injected only through this internal API; the CLI uses the real ones.
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGitHubIssues } from '../adapters/github-issues.mjs';
import { checkAnalysis, validProposalId } from '../retro/lib/control.mjs';
import { issuePreview, RETRO_LABEL } from '../retro/lib/issues.mjs';
import { currentRetro } from './retro.mjs';
import { resolveProject } from './retro-issues-project.mjs';
import { openRetroIssueStore } from './retro-issues-store.mjs';
import { isPortableRunId, openRun } from './store.mjs';

const OPERATIONS = { prepare: 3, status: 3, publish: 4 };
const FINAL = ['SKIPPED', 'UNKNOWN', 'PARTIAL', 'CONFIRMED'];
const CURRENT_CODES = ['RETRO_ANALYSIS_UNAVAILABLE', 'RETRO_DELIVERY_UNVERIFIED', 'RETRO_SCOPE_INVALID'];
const CALL_LIMIT_MS = 10000;
const TOTAL_LIMIT_MS = 20000;
const CLOCK_SKEW_MS = 5 * 60 * 1000;
const MAX_PAGES = 10;
const FACTS = ['checkpointOwner', 'distribution', 'entryIsFile', 'envNames', 'home', 'homeMode', 'platform',
  'stdinTTY', 'stdoutTTY', 'storeTrusted', 'target', 'uid'];
const distributionRoot = fileURLToPath(new URL('../', import.meta.url));

const sha256 = value => createHash('sha256').update(value).digest('hex');
const coded = code => Object.assign(Error(code), { code });
const text = value => typeof value === 'string' && value.trim() !== '';
const safeLogin = value => text(value) && /^[a-z0-9][a-z0-9._-]*(?:\[bot\])?$/i.test(value);
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const iso = ms => new Date(ms).toISOString();
const markerOf = body => /<!-- factory-retro:([0-9a-f]{32}) -->$/.exec(body ?? '')?.[1];
const canonical = value => Array.isArray(value) ? value.map(canonical) : plain(value)
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const contentDigest = ({ title, body, labels }) => sha256(JSON.stringify(canonical({ title, body, labels })));
const samePreview = (a, b) => a.title === b.title && a.body === b.body && JSON.stringify(a.labels) === JSON.stringify(b.labels);
const sameName = (a, b) => typeof a === 'string' && typeof b === 'string' && a.toLowerCase() === b.toLowerCase();

const envelope = (operation, status, items = [], error = null) => ({ version: 1, operation, status, items, error });
const blocked = (operation, error, items = []) => envelope(operation, 'blocked', items, error);
const item = (proposal, state, code = null, preview = null, issue = null) => ({ proposal, state, code, preview, issue });
function itemOfRecord(record) {
  const known = record.number !== null && record.url !== null;
  return item(record.origin.proposal, record.state, record.code,
    record.state === 'AWAITING_APPROVAL' ? record.preview : null,
    ['CONFIRMED', 'PARTIAL'].includes(record.state) && known ? { number: record.number, url: record.url } : null);
}
const pendingPublish = (proposal, code) => blocked('publish', code, [item(proposal, 'PENDING', code)]);

/** Exact arity and portable IDs, before any disk, registry or network read. */
export function parseRetroIssuesArgs(argv) {
  const operation = Array.isArray(argv) && Object.hasOwn(OPERATIONS, argv[0]) ? argv[0] : null;
  const refused = { ok: false, operation, code: 'RETRO_REQUEST_INVALID' };
  if (!operation || argv.length !== OPERATIONS[operation]) return refused;
  const [, target, runId, proposal = null] = argv;
  if (!text(target) || !isPortableRunId(runId)) return refused;
  if (operation === 'publish' && !validProposalId(proposal)) return refused;
  return { ok: true, operation, target, runId, proposal };
}

function terminalBlock({ platform, stdinTTY, stdoutTTY, envNames }) {
  if (!['win32', 'linux'].includes(platform)) return 'platform';
  if (stdinTTY !== true || stdoutTTY !== true) return 'tty';
  const names = platform === 'win32' ? envNames.map(name => name.toUpperCase()) : envNames;
  return names.some(name => name === 'CI' || name === 'GITHUB_ACTIONS' || name.startsWith('PASEO_')) ? 'automation' : null;
}

/**
 * Pure decision of the operator channel from collected facts. Reads nothing else.
 * @returns {{ interactive: true } | { interactive: false, reason: string }}
 */
export function operatorChannel(facts) {
  const no = reason => ({ interactive: false, reason });
  if (!plain(facts) || Object.keys(facts).sort().join() !== FACTS.join()) return no('facts');
  const windows = facts.platform === 'win32';
  const paths = windows ? path.win32 : path.posix;
  const nullableInteger = value => value === null || Number.isInteger(value);
  if (typeof facts.platform !== 'string' || !['stdinTTY', 'stdoutTTY', 'entryIsFile', 'storeTrusted']
    .every(name => typeof facts[name] === 'boolean') || !Array.isArray(facts.envNames) ||
    !facts.envNames.every(name => typeof name === 'string') ||
    !['home', 'distribution', 'target'].every(name => typeof facts[name] === 'string' && paths.isAbsolute(facts[name])) ||
    !['uid', 'checkpointOwner', 'homeMode'].every(name => nullableInteger(facts[name]))) return no('facts');
  const refusal = terminalBlock(facts);
  if (refusal) return no(refusal);
  const normal = value => {
    const resolved = paths.resolve(value);
    return windows ? resolved.toLowerCase() : resolved;
  };
  const within = (parent, child) => {
    const [p, c] = [normal(parent), normal(child)];
    return c === p || c.startsWith(p.endsWith(paths.sep) ? p : p + paths.sep);
  };
  const { home, distribution, target } = facts;
  if (!within(home, distribution) || normal(home) === normal(distribution) || within(target, distribution) ||
    within(distribution, target) || facts.entryIsFile !== true) return no('distribution');
  if (within(home, target)) return no('account');
  if (facts.platform === 'linux' && (!Number.isInteger(facts.uid) || !Number.isInteger(facts.checkpointOwner) ||
    facts.checkpointOwner === facts.uid || !Number.isInteger(facts.homeMode) || (facts.homeMode & 0o022) !== 0))
    return no('account');
  if (facts.storeTrusted !== true) return no('store');
  return { interactive: true };
}

// ---------------------------------------------------------------------------
// Real dependencies.

function collectFacts(target, runId, terminal) {
  const real = value => realRoot(value) ?? '';
  const linux = process.platform === 'linux';
  const home = real(os.homedir());
  const distribution = real(distributionRoot);
  const root = typeof target === 'string' ? real(target) : '';
  let entryIsFile = false;
  try { entryIsFile = fs.lstatSync(path.join(distribution, 'bin', 'factory.mjs')).isFile(); } catch { entryIsFile = false; }
  let storeTrusted = false;
  try { openRetroIssueStore({ home: home || os.homedir() }).inspect(); storeTrusted = Boolean(home) && isolated(home, root); }
  catch { storeTrusted = false; }
  let checkpointOwner = null;
  let homeMode = null;
  if (linux) {
    try {
      if (root && isPortableRunId(runId)) checkpointOwner = fs.statSync(path.join(root, '.factory', 'runs', runId, 'checkpoints')).uid;
    } catch { checkpointOwner = null; }
    try { homeMode = fs.statSync(home).mode & 0o777; } catch { homeMode = null; }
  }
  return {
    ...terminal, home, distribution, entryIsFile, target: root, storeTrusted,
    uid: linux && typeof process.getuid === 'function' ? process.getuid() : null, checkpointOwner, homeMode,
  };
}

// Reads one line from the operator's terminal. Prompts go to the terminal on stderr; stdout keeps
// one JSON line. Without a terminal on stdin and stderr nothing is shown and the answer is null.
function readTerminal(prompt, { hidden }) {
  return new Promise(resolve => {
    if (process.stdin.isTTY !== true || process.stderr.isTTY !== true) return resolve(null);
    const input = process.stdin;
    let value = '';
    process.stderr.write(prompt);
    const finish = result => {
      input.removeListener('data', onData);
      if (input.isTTY) input.setRawMode(false);
      input.pause();
      process.stderr.write('\n');
      resolve(result);
    };
    const onData = chunk => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\r' || char === '\n') return finish(value);
        if (char === '\u0003' || char === '\u0004') return finish(null);
        if (char === '\u007f' || char === '\b') { value = value.slice(0, -1); continue; }
        if (/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(char)) return finish(null);
        value += char;
        if (!hidden) process.stderr.write(char);
      }
    };
    if (input.isTTY) input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

function realOperator(target, runId) {
  return {
    channel() {
      const terminal = { platform: process.platform, stdinTTY: process.stdin.isTTY === true,
        stdoutTTY: process.stdout.isTTY === true, envNames: Object.keys(process.env) };
      const reason = terminalBlock(terminal);
      if (reason) return { interactive: false, reason };
      if (!text(target) || networkPath(target)) return { interactive: false, reason: 'facts' };
      return operatorChannel(collectFacts(target, runId, terminal));
    },
    async authorizeRead({ host, owner, repo, proposal }) {
      if (process.stderr.isTTY !== true) return null;
      process.stderr.write(`Leitura do destino ${host}/${owner}/${repo} para a proposta ${proposal}.\n`);
      const credential = await readTerminal('Credencial GitHub (sem eco, vazio cancela): ', { hidden: true });
      return credential ? { credential } : null;
    },
    async approve(preview) {
      const { destination: d } = preview;
      // The exact content is shown only on the operator's terminal; otherwise cancel without record.
      if (process.stdin.isTTY !== true || process.stderr.isTTY !== true) return null;
      process.stderr.write([
        `Destino: ${d.host}/${d.fullName} (ID ${d.id}, ${d.visibility}) como ${d.actor}`,
        `Operação: ${preview.operation} · Proposta: ${preview.proposal}`,
        `Título: ${preview.title}`, `Labels: ${preview.labels.join(', ')}`, 'Corpo:', preview.body, '',
      ].join('\n'));
      const answer = await readTerminal(preview.proposal === 'recusar'
        ? 'Esta proposta não pode ser aprovada por digitação: digite recusar para recusar ou outra entrada para cancelar: '
        : `Digite ${preview.proposal} para aprovar, recusar para recusar ou outra entrada para cancelar: `,
        { hidden: false });
      // "recusar" always refuses, even when the proposal ID is literally "recusar".
      if (answer === 'recusar') return false;
      if (answer === preview.proposal) return true;
      return null;
    },
  };
}

// Older Windows runs retain the spelling used at begin. Only the caller can
// supply that alternative, and it must still resolve to the same native root.
const defaultCurrent = requested => ({ root, runId }) => {
  try { return currentRetro(openRun(root, runId)); }
  catch (error) {
    if (process.platform !== 'win32' || !['RETRO_ANALYSIS_UNAVAILABLE', 'ROUTING_CHECKPOINT_INVALID'].includes(error.code))
      throw error;
    const alternate = path.resolve(requested);
    if (alternate === root || pathKey(alternate) !== pathKey(root) || realRoot(alternate) !== root) throw error;
    return currentRetro(openRun(alternate, runId));
  }
};

// ---------------------------------------------------------------------------
// Shared local revalidation (preparation steps 2 to 4).

// Reject UNC and device paths lexically, before invoking the OS resolver.
const networkPath = root => /^[\\/]{2}/.test(root) ||
  (process.platform === 'win32' && /^[\\/]{2}/.test(path.resolve(root)));

// Native real root, exactly as the system returns it, including case on Windows.
function realRoot(root) {
  try { return networkPath(root) ? null : fs.realpathSync.native(root); } catch { return null; }
}

const pathKey = value => process.platform === 'win32' ? value.toLowerCase() : value;
const contains = (parent, child) => {
  const [p, c] = [pathKey(path.resolve(parent)), pathKey(path.resolve(child))];
  return c === p || c.startsWith(p.endsWith(path.sep) ? p : p + path.sep);
};

/**
 * Registry isolation: the registry directory, evaluated even before it exists, is neither equal to,
 * inside nor containing the original root of the target or the running distribution.
 */
function isolated(home, origin) {
  const base = typeof home === 'string' && path.isAbsolute(home) ? realRoot(home) : null;
  const distribution = realRoot(distributionRoot);
  if (!base || !distribution || !origin) return false;
  const registry = path.join(base, '.config', 'fabrica', 'retro-issues');
  return [origin, distribution].every(other => !contains(registry, other) && !contains(other, registry));
}

async function revalidate(origin, runId, current) {
  let value;
  try { value = await current({ root: origin, runId }); } catch (error) {
    throw coded(CURRENT_CODES.includes(error?.code) ? error.code : 'RETRO_ANALYSIS_UNAVAILABLE');
  }
  const decision = value?.decision;
  if (!plain(value) || !['tdd', 'ship'].includes(value.owner) || value.runId !== runId || typeof value.root !== 'string' ||
    realRoot(value.root) !== origin || !plain(decision) || decision.owner !== value.owner || decision.run_id !== runId ||
    decision.decision_status !== 'COMPLETE' || decision.delivery_status !== 'PASS' || typeof decision.required !== 'boolean')
    throw coded('RETRO_ANALYSIS_UNAVAILABLE');
  if (decision.required === false || decision.opt_out === true) return { skipped: true };
  const { analysis } = value;
  if (analysis === undefined) throw coded('RETRO_ANALYSIS_UNAVAILABLE');
  try { checkAnalysis(origin, decision, analysis); } catch (error) {
    throw coded(/product scope/.test(error?.message ?? '') ? 'RETRO_SCOPE_INVALID' : 'RETRO_DELIVERY_UNVERIFIED');
  }
  if (!analysis.proposals.length) return { skipped: true };
  return { owner: value.owner, decision, analysis };
}

function evaluate(origin, view, proposal, marker) {
  const pending = (code, project = null) => ({ state: 'PENDING', code, preview: null, project });
  const project = resolveProject(origin);
  if (project.code) return pending(project.code);
  if (view.owner === 'ship') {
    const target = view.decision.delivery_proof?.target;
    if (!plain(target) || typeof target.repository !== 'string' || typeof target.host !== 'string')
      return pending('RETRO_TARGET_UNRESOLVED');
    if (!sameName(target.host, project.host) || !sameName(target.repository, `${project.owner}/${project.repo}`))
      return pending('RETRO_TARGET_MISMATCH');
  }
  const preview = issuePreview(proposal, marker);
  if (!preview.ok) return pending('RETRO_REVIEW_REQUIRED', project);
  return { state: 'AWAITING_APPROVAL', code: null, preview: { title: preview.title, body: preview.body, labels: preview.labels }, project };
}

const newMarker = () => randomBytes(16).toString('hex');

function draftRecord({ key, origin, runId, proposal, view, marker, result, previous }) {
  const project = result.project && { host: result.project.host, owner: result.project.owner, repo: result.project.repo,
    id: null, fullName: null, visibility: null };
  return {
    version: 1, key, origin: { root: origin, runId, proposal }, revision: view.decision.delivery_revision,
    proof: view.decision.delivery_proof?.proof ?? null, project: project ?? null, actor: null,
    state: result.state, code: result.code, decision: null, decidedAt: null, preview: result.preview,
    contentDigest: null, marker: previous?.marker ?? marker, intentAt: null, number: null, url: null,
  };
}

async function localView(request, deps, operation, write) {
  const { root, runId } = request ?? {};
  if (!text(root) || !isPortableRunId(runId)) return blocked(operation, 'RETRO_REQUEST_INVALID');
  const origin = realRoot(root);
  if (!origin) return blocked(operation, 'RETRO_ANALYSIS_UNAVAILABLE');
  const home = deps?.home ?? os.homedir();
  if (!isolated(home, origin)) return blocked(operation, 'RETRO_STORE_UNTRUSTED');
  let store;
  let recorded;
  try {
    store = openRetroIssueStore({ home });
    recorded = store.list({ root: origin, runId });
  } catch { return blocked(operation, 'RETRO_STORE_UNTRUSTED'); }
  let view;
  try { view = await revalidate(origin, runId, deps?.current ?? defaultCurrent(root)); } catch (error) {
    return blocked(operation, error.code, recorded.filter(record => FINAL.includes(record.state)).map(itemOfRecord));
  }
  if (view.skipped) return envelope(operation, 'skipped');
  const items = [];
  try {
    for (const proposal of view.analysis.proposals) {
      const key = store.keyOf({ root: origin, runId, proposal: proposal.id });
      const previous = recorded.find(record => record.key === key);
      if (previous && FINAL.includes(previous.state)) { items.push(itemOfRecord(previous)); continue; }
      const marker = previous?.marker ?? newMarker();
      const result = evaluate(origin, view, proposal, marker);
      if (write && !store.put(key, draftRecord({ key, origin, runId, proposal: proposal.id, view, marker, result, previous }))) {
        // A decision taken meanwhile prevails over this late preparation.
        const decided = store.read(key);
        if (decided && FINAL.includes(decided.state)) { items.push(itemOfRecord(decided)); continue; }
      }
      items.push(item(proposal.id, result.state, result.code, result.preview));
    }
  } catch { return blocked(operation, 'RETRO_STORE_UNTRUSTED'); }
  return envelope(operation, 'ok', items);
}

/** Build local private previews. Writes only to the private registry, never calls GitHub. */
export function prepareRetroIssues(request, deps) {
  return localView(request, deps, 'prepare', true);
}

/** Read-only local view of each item and its next step. */
export function retroIssuesStatus(request, deps) {
  return localView(request, deps, 'status', false);
}

// ---------------------------------------------------------------------------
// Publication.

// Every network call, before and after the reservation and in reconciliation, counts toward
// 10 s per call and 20 s per publish execution, measured by the injected clock.
function networkBudget(clock) {
  let total = 0;
  const net = async call => {
    if (total >= TOTAL_LIMIT_MS) throw coded('TIMEOUT');
    const start = clock.now();
    let value;
    let failure = null;
    try { value = await call(); } catch (error) { failure = error ?? coded('NETWORK'); }
    const elapsed = Math.max(0, clock.now() - start);
    total += elapsed;
    if (failure) throw failure;
    if (elapsed > CALL_LIMIT_MS || total > TOTAL_LIMIT_MS) throw coded('TIMEOUT');
    return value;
  };
  net.exhausted = () => total >= TOTAL_LIMIT_MS;
  // The adapter already bounds each request. Cap it further near the shared deadline.
  net.fetch = (url, init) => {
    const remaining = TOTAL_LIMIT_MS - total;
    if (remaining >= CALL_LIMIT_MS) return fetch(url, init);
    const signal = AbortSignal.any([init.signal, AbortSignal.timeout(Math.max(0, Math.floor(remaining)))]);
    return fetch(url, { ...init, signal });
  };
  return net;
}

const remoteCode = error => ['FORBIDDEN', 'NOT_FOUND'].includes(error?.code) ? 'RETRO_ACCESS_DENIED' : 'RETRO_NETWORK_FAILED';

// Remote identity, actor and label of the candidate. Returns { code } on any refusal.
async function checkRemote(client, net, project, view) {
  const { owner, repo } = project;
  try {
    const repository = await net(() => client.getRepository({ owner, repo }));
    if (!plain(repository) || !Number.isSafeInteger(repository.id) || repository.id < 1 ||
      !sameName(repository.fullName, `${owner}/${repo}`)) return { code: 'RETRO_TARGET_MISMATCH' };
    if (repository.fork !== false) return { code: 'RETRO_TARGET_AMBIGUOUS' };
    if (repository.archived !== false || repository.hasIssues !== true) return { code: 'RETRO_TARGET_MISMATCH' };
    if (view.owner === 'ship' && repository.id !== view.decision.delivery_proof.target.repositoryId)
      return { code: 'RETRO_TARGET_MISMATCH' };
    const actor = await net(() => client.getActor());
    if (!plain(actor) || !safeLogin(actor.login) || !['public', 'private', 'internal'].includes(repository.visibility))
      return { code: 'RETRO_NETWORK_FAILED' };
    const label = await net(() => client.getLabel({ owner, repo, name: RETRO_LABEL }));
    if (!plain(label) || label.name !== RETRO_LABEL) return { code: 'LABEL_SETUP_REQUIRED' };
    return { repository, actor: actor.login };
  } catch (error) { return { code: remoteCode(error) }; }
}

// Compare only the preview title. The listing never receives proposal content.
// Lowercase first for capital sharp S and dotted I. Uppercase the rest to fold
// sharp S and both sigmas, leaving dotless i distinct from ASCII I.
const normalizedTitle = title => title.normalize('NFC').trim().replace(/\s+/gu, ' ').replace(/ ?\.$/, '')
  .toLowerCase().replace(/[^\u0131]+/gu, part => part.toUpperCase()).normalize('NFC');

async function checkDuplicate(client, net, { owner, repo }, title) {
  const expected = normalizedTitle(title);
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const result = await net(() => client.listIssues({ owner, repo, page }));
      if (!plain(result) || !Array.isArray(result.items) || typeof result.next !== 'boolean' || result.items.length > 100)
        return 'RETRO_NETWORK_FAILED';
      for (const issue of result.items) {
        if (!plain(issue) || typeof issue.isPullRequest !== 'boolean' || !text(issue.title)) return 'RETRO_NETWORK_FAILED';
        if (!issue.isPullRequest && normalizedTitle(issue.title) === expected) return 'RETRO_DUPLICATE_FOUND';
      }
      if (net.exhausted()) return 'RETRO_NETWORK_FAILED';
      if (!result.next) return null;
    }
    return 'RETRO_NETWORK_FAILED';
  } catch (error) { return remoteCode(error); }
}

async function localItem(origin, runId, proposal, current, marker) {
  const view = await revalidate(origin, runId, current);
  if (view.skipped) throw coded('RETRO_PROPOSAL_UNKNOWN');
  const found = view.analysis.proposals.find(entry => entry.id === proposal);
  if (!found) throw coded('RETRO_PROPOSAL_UNKNOWN');
  return { view, result: evaluate(origin, view, found, marker) };
}

// A number locates an issue. Every confirmation must also match the approved content.
function matchesIntent(issue, record) {
  return plain(issue) && issue.isPullRequest === false && issue.author === record.actor &&
    Date.parse(issue.createdAt) >= Date.parse(record.intentAt) - CLOCK_SKEW_MS &&
    markerOf(issue.body) === record.marker &&
    contentDigest({ title: issue.title, body: issue.body, labels: [RETRO_LABEL] }) === record.contentDigest;
}

async function confirmIssue(client, net, record) {
  const { project: { owner, repo }, number, url } = record;
  const issue = await net(() => client.getIssue({ owner, repo, number }));
  if (!matchesIntent(issue, record) || issue.number !== number || !sameName(issue.url, url) ||
    !Array.isArray(issue.labels)) throw coded('INVALID_RESPONSE');
  return issue.labels.includes(RETRO_LABEL);
}

function settle(store, record, labelled, number, url) {
  const next = labelled
    ? { ...record, state: 'CONFIRMED', code: null, number, url }
    : { ...record, state: 'PARTIAL', code: 'LABEL_REPAIR_REQUIRED', number, url };
  if (JSON.stringify(next) !== JSON.stringify(record)) {
    try { store.update(record.key, next); }
    catch {
      // A concurrent reconciliation may already have committed the winning receipt.
      return registeredDecision(store, record.key, record.origin.proposal);
    }
  }
  return registeredDecision(store, record.key, record.origin.proposal);
}

// Read-only reconciliation on the frozen destination. Never calls current, approve or createIssue.
async function reconcile(record, { operator, github, clock, store }) {
  const keep = (error = record.code) => {
    // A concurrent operator can finish even if this lookup failed.
    let current;
    try { current = store.read(record.key); } catch { return blocked('publish', 'RETRO_STORE_UNTRUSTED'); }
    if (current?.state === 'CONFIRMED' || current?.state === 'PARTIAL' && record.state === 'UNKNOWN')
      return presentDecision(current);
    return blocked('publish', error, [itemOfRecord(record)]);
  };
  const { host, owner, repo, id, fullName } = record.project ?? {};
  if (!host || !owner || !repo) return keep();
  const grant = await operator.authorizeRead({ host, owner, repo, proposal: record.origin.proposal });
  if (!plain(grant) || !text(grant.credential)) return keep('RETRO_READ_DECLINED');
  const net = networkBudget(clock);
  try {
    const client = github({ host, credential: grant.credential, fetch: net.fetch });
    const repository = await net(() => client.getRepository({ owner, repo }));
    if (!plain(repository) || repository.id !== id || !sameName(repository.fullName, fullName)) return keep();
    if (record.number !== null) {
      const labelled = await confirmIssue(client, net, record);
      return settle(store, record, labelled, record.number, record.url);
    }
    if (!text(record.intentAt) || Number.isNaN(Date.parse(record.intentAt))) return keep();
    const since = iso(Date.parse(record.intentAt) - CLOCK_SKEW_MS);
    const found = [];
    for (let page = 1; ; page++) {
      if (page > MAX_PAGES) return keep();
      const result = await net(() => client.listIssues({ owner, repo, label: RETRO_LABEL, since, page }));
      if (!plain(result) || !Array.isArray(result.items)) return keep();
      found.push(...result.items);
      if (result.next !== true) break;
    }
    const matches = found.filter(issue => matchesIntent(issue, record));
    if (matches.length !== 1) return keep();
    const [issue] = matches;
    if (!Number.isSafeInteger(issue.number) || issue.number < 1 || !text(issue.url)) return keep();
    return settle(store, record, Array.isArray(issue.labels) && issue.labels.includes(RETRO_LABEL), issue.number, issue.url);
  } catch { return keep(); }
}

// Outcome of a registered decision: CONFIRMED and SKIPPED succeed; UNKNOWN and PARTIAL keep their code.
function presentDecision(record) {
  const shown = itemOfRecord(record);
  return ['CONFIRMED', 'SKIPPED'].includes(record.state)
    ? envelope('publish', 'ok', [shown]) : blocked('publish', record.code, [shown]);
}

function registeredDecision(store, key, proposal) {
  let record;
  try { record = store.read(key); } catch { return blocked('publish', 'RETRO_STORE_UNTRUSTED'); }
  if (!record || !FINAL.includes(record.state))
    return blocked('publish', 'RETRO_RESULT_UNKNOWN', [item(proposal, 'UNKNOWN', 'RETRO_RESULT_UNKNOWN')]);
  return presentDecision(record);
}

/** Interactive publication of one proposal by the protected operator. */
export async function publishRetroIssue(request, deps = {}) {
  const { root, runId, proposal } = request ?? {};
  const operator = deps.operator ?? realOperator(root, runId);
  const channel = operator.channel();
  if (channel?.interactive !== true) return blocked('publish', 'RETRO_OPERATOR_CHANNEL_UNAVAILABLE');
  if (!text(root) || !isPortableRunId(runId) || !validProposalId(proposal)) return blocked('publish', 'RETRO_REQUEST_INVALID');
  const origin = realRoot(root);
  if (!origin) return blocked('publish', 'RETRO_ANALYSIS_UNAVAILABLE');
  const home = deps.home ?? os.homedir();
  if (!isolated(home, origin)) return blocked('publish', 'RETRO_STORE_UNTRUSTED');
  const current = deps.current ?? defaultCurrent(root);
  const github = deps.github ?? createGitHubIssues;
  const clock = deps.clock ?? { now: Date.now };
  let store;
  let record;
  try {
    store = openRetroIssueStore({ home });
    record = store.read(store.keyOf({ root: origin, runId, proposal }));
  } catch { return blocked('publish', 'RETRO_STORE_UNTRUSTED'); }
  const key = store.keyOf({ root: origin, runId, proposal });

  if (record && ['CONFIRMED', 'SKIPPED'].includes(record.state)) {
    try { store.prune(key); } catch { /* a leftover draft never hides the decision */ }
    return presentDecision(record);
  }
  if (record && ['UNKNOWN', 'PARTIAL'].includes(record.state)) return reconcile(record, { operator, github, clock, store });

  // New branch: full revalidation, consent, identity, exact preview, decision, re-read, reservation.
  const marker = record?.marker ?? newMarker();
  let first;
  try { first = await localItem(origin, runId, proposal, current, marker); } catch (error) { return blocked('publish', error.code); }
  if (first.result.state !== 'AWAITING_APPROVAL') return pendingPublish(proposal, first.result.code);
  const project = first.result.project;
  const approved = first.result.preview;
  const base = draftRecord({ key, origin, runId, proposal, view: first.view, marker, result: first.result, previous: record });
  const binding = view => JSON.stringify(canonical([view.owner, view.decision.delivery_revision,
    view.decision.delivery_proof?.proof ?? null, view.decision.delivery_proof?.target ?? null]));
  const approvedBinding = binding(first.view);
  const grant = await operator.authorizeRead({ host: project.host, owner: project.owner, repo: project.repo, proposal });
  if (!plain(grant) || !text(grant.credential)) return blocked('publish', 'RETRO_READ_DECLINED');
  const net = networkBudget(clock);
  let client;
  try { client = github({ host: project.host, credential: grant.credential, fetch: net.fetch }); } catch { return pendingPublish(proposal, 'RETRO_NETWORK_FAILED'); }
  const remote = await checkRemote(client, net, project, first.view);
  if (remote.code) return pendingPublish(proposal, remote.code);
  // A decision committed during an asynchronous check takes precedence.
  const concurrentDecision = () => {
    let latest;
    try { latest = store.read(key); } catch { return blocked('publish', 'RETRO_STORE_UNTRUSTED'); }
    return latest && FINAL.includes(latest.state) ? presentDecision(latest) : null;
  };
  const checkNewIntent = async () => {
    const code = await checkDuplicate(client, net, project, approved.title);
    return concurrentDecision() ?? (code ? pendingPublish(proposal, code) : null);
  };
  const beforeApproval = await checkNewIntent();
  if (beforeApproval) return beforeApproval;
  const destination = { host: project.host, fullName: remote.repository.fullName, id: remote.repository.id,
    visibility: remote.repository.visibility, actor: remote.actor };
  const decision = await operator.approve({ destination, operation: 'create-issue', proposal, ...approved });
  if (decision === false) {
    const refused = { ...base, state: 'SKIPPED', code: 'RETRO_CONSENT_REFUSED', decision: 'refused',
      decidedAt: iso(clock.now()), preview: null, actor: remote.actor };
    let stored;
    try { stored = store.put(key, refused); } catch { return blocked('publish', 'RETRO_STORE_UNTRUSTED'); }
    // Another publisher reserved or confirmed during approve: the registered decision wins.
    return stored ? envelope('publish', 'ok', [itemOfRecord(refused)]) : registeredDecision(store, key, proposal);
  }
  if (decision !== true) return blocked('publish', 'RETRO_APPROVAL_CANCELLED');
  const decidedAt = iso(clock.now());

  // Re-read the destination and check the approved item on both sides of the final search.
  const again = await checkRemote(client, net, project, first.view);
  if (again.code) return pendingPublish(proposal, again.code);
  if (again.repository.id !== destination.id) return pendingPublish(proposal, 'RETRO_TARGET_MISMATCH');
  if (again.repository.fullName !== destination.fullName || again.repository.visibility !== destination.visibility ||
    again.actor !== destination.actor) return blocked('publish', 'RETRO_PREVIEW_CHANGED');
  const recheckApproval = async () => {
    let latest;
    try { latest = await localItem(origin, runId, proposal, current, marker); }
    catch (error) { return blocked('publish', error.code); }
    const { result, view } = latest;
    if (result.state !== 'AWAITING_APPROVAL') return pendingPublish(proposal, result.code);
    if (!sameName(result.project.host, project.host) || !sameName(result.project.owner, project.owner) ||
      !sameName(result.project.repo, project.repo) || !samePreview(result.preview, approved) ||
      binding(view) !== approvedBinding) return blocked('publish', 'RETRO_PREVIEW_CHANGED');
    return null;
  };
  const beforeSearch = await recheckApproval();
  if (beforeSearch) return beforeSearch;
  const duplicate = await checkNewIntent();
  if (duplicate) return duplicate;
  const afterSearch = await recheckApproval();
  const decided = concurrentDecision();
  if (decided) return decided;
  if (afterSearch) return afterSearch;
  // Never reserve without budget left for the single creation request.
  if (net.exhausted()) return pendingPublish(proposal, 'RETRO_NETWORK_FAILED');

  const intent = {
    ...base,
    project: { host: project.host, owner: project.owner, repo: project.repo, id: destination.id,
      fullName: destination.fullName, visibility: destination.visibility },
    actor: destination.actor, state: 'UNKNOWN', code: 'RETRO_RESULT_UNKNOWN', decision: 'approved', decidedAt,
    preview: approved, contentDigest: contentDigest(approved), marker, intentAt: iso(clock.now()),
  };
  let won;
  try { won = store.reserve(key, intent); } catch { return blocked('publish', 'RETRO_STORE_UNTRUSTED'); }
  const uncertain = () => blocked('publish', 'RETRO_RESULT_UNKNOWN', [item(proposal, 'UNKNOWN', 'RETRO_RESULT_UNKNOWN')]);
  if (!won) return registeredDecision(store, key, proposal);

  // One single creation request per key. Failures keep UNKNOWN; never repeat.
  let created;
  try {
    created = await net(() => client.createIssue({ owner: project.owner, repo: project.repo, ...approved }));
  } catch { return uncertain(); }
  if (!plain(created) || !Number.isSafeInteger(created.number) || created.number < 1 || !text(created.url)) return uncertain();
  const known = { ...intent, number: created.number, url: created.url };
  try {
    store.update(key, known);
    const labelled = await confirmIssue(client, net, known);
    return settle(store, known, labelled, created.number, created.url);
  } catch { return uncertain(); }
}
