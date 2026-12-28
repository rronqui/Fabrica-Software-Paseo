import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import timers from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { verifyGitHandoff } from '../core/handoff.mjs';
import { openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { promote } from '../core/wave.mjs';
import { registerShipRun } from './ship-registration.mjs';
import { captureInventory, qualityContextDigest, validateQualityReportFile } from '../tdd-orchestrator/lib/quality.mjs';

const ship = fileURLToPath(new URL('../ship/bin/ship.mjs', import.meta.url));
const configFile = 'ship.config.json';
const sourceFile = 'src/answer.mjs';
const testFile = 'tests/answer.test.mjs';
const docsFile = 'README.md';
const bootstrap = '.omp/bootstrap';
const runA = 'demanda-a';
const runB = 'demanda-b';
const branchA = 'feat/41-ajustar';
const branchB = 'feat/42-ajustar';
const runDir = id => `.factory/runs/${id}`;
const reportPath = dir => `${dir}/quality.json`;
const contextPath = dir => `${dir}/quality-context.json`;
const hash = value => createHash('sha256').update(value).digest('hex');

function write(root, name, value) {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const bytes = typeof value === 'string' ? value : JSON.stringify(value);
  fs.writeFileSync(file, bytes);
  return { path: name, sha256: hash(bytes) };
}

function product(root, answer) {
  write(root, sourceFile, `export const answer = ${answer};\n`);
  write(root, docsFile, `# Fixture\nAC-FIXTURE. The answer is ${answer}.\n`);
}

function fixture(t, { legacy = false } = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'ship run fixture ')));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const config = legacy ? {} : {
    qualityPolicyVersion: 1, qualityReport: reportPath(bootstrap), qualityContext: contextPath(bootstrap),
  };
  write(root, configFile, config);
  write(root, 'package.json', { name: 'ship-run-fixture', version: '1.0.0' });
  write(root, testFile, '// Acceptance reference for the synthetic product.\n');
  product(root, 0);
  if (!legacy) writeQuality(root, bootstrap, { id: 'bootstrap', baseline: captureInventory(root) });
  product(root, 1);
  return root;
}

function writeQuality(root, dir, { id, baseline, branch = 'main', stage = 'planning', generated }) {
  const { digest: revision } = captureInventory(root);
  const report = {
    schema_version: 1,
    baseline,
    revision,
    context: {
      run_id: id, environment: { branch }, purpose: 'Synthetic Ship acceptance',
      criteria: [{ id: 'AC-FIXTURE', description: 'Expose the current answer.', type: 'behavioral' }],
      instructions: [], instructions_rationale: 'Synthetic standalone product',
    },
    changes: [],
    documentation: { catalog: docsFile, specification: docsFile, guide: docsFile, history: docsFile },
    security: { risk: 'low', rationale: 'Synthetic local data', checks: [], findings: [] },
  };
  if (stage === 'planning') {
    report.plan = { documentation: 'Update README', security: 'Inspect the fixture', review: 'Independent review' };
  } else {
    if (generated) {
      report.context.criteria[0].description = 'Verify the generated Node release and rollback.';
      report.changes = generated.map(path => ({ path, impact: 'none', reason: 'Release Please Node',
        features: [], acceptance: [], tests: [], docs: [] }));
    } else report.changes = [
      { path: sourceFile, impact: 'functional', reason: 'Update answer', features: ['F-FIXTURE'],
        acceptance: ['AC-FIXTURE'], tests: [testFile], docs: [docsFile] },
      { path: docsFile, impact: 'none', reason: 'Document answer', features: [], acceptance: [], tests: [], docs: [] },
    ];
    report.security.checks = ['secrets', 'dependencies'].map(id => ({ id, status: 'PASS', method: 'Fixture inspection', revision }));
    report.review = {
      author: 'fixture-author', reviewer: 'fixture-reviewer', independent: true,
      revision, documentation_current: true, security_reviewed: true,
    };
  }
  const context_digest = qualityContextDigest(report);
  for (const owner of [...report.security.checks, ...(report.review ? [report.review] : [])]) {
    const name = owner.id ?? 'review';
    const source = write(root, `${dir}/${name}.txt`, `Synthetic original ${name} evidence.\n`);
    owner.context_digest = context_digest;
    owner.evidence = write(root, `${dir}/${name}-receipt.json`, {
      revision, context_digest, source, ...(owner.id ? {} : { author: owner.author, reviewer: owner.reviewer }),
    });
  }
  write(root, reportPath(dir), report);
  write(root, contextPath(dir), { schema_version: 1, context_digest });
  return report;
}

function checkQuality(root, dir, stage, expectedError) {
  const result = validateQualityReportFile(root, reportPath(dir), contextPath(dir), stage);
  if (expectedError) {
    assert.equal(result.ok, false, 'The control proof must be rejected');
    assert.match(result.errors.join('\n'), expectedError);
  } else {
    assert.equal(result.ok, true, result.errors.join('\n'));
  }
}

function approve(root, { context, baseline, revision }) {
  const { run_id: runId } = context;
  const files = [docsFile, sourceFile].sort();
  // Persist the synthetic completed wave used by the real promotion and handoff checks.
  const completed = (assignmentId, phase, output, result = {}) => ({
    taskId: assignmentId, assignmentId, phase, output, executionId: `fixture-${assignmentId}`,
    valid: true, state: 'completed', revision: output, attempt: 1, delta: [], writes: [],
    result: { assignment: assignmentId, revision: output, status: 'PASS', evidence: 'Synthetic wave fixture', ...result },
  });
  const red = completed('SliceRED', 'RED', baseline.digest, { status: 'RED' });
  const green = completed('SliceGREEN', 'GREEN', revision, { status: 'GREEN' });
  green.writes = files;
  const reviews = ['technical', 'requirements'].map(axis => ({
    ...completed(`Review-${axis}`, 'REVIEW', revision, { findings: [] }), axis, role: 'deep-reviewer', files,
  }));
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: 'Synthetic wave fixture' }]));
  const validator = {
    ...completed('Validate', 'VALIDATE', revision, { gates }),
    role: 'validator', responseDigest: hash('Synthetic validator response'),
  };
  const jobs = [red, green, ...reviews, validator];
  const proof = (job, exitCode) => ({ assignmentId: job.assignmentId, author: job.executionId, revision: job.output, exitCode });
  const run = openRun(root, runId);
  run.save({
    root, runId, baseline, files, tests: [testFile], sources: files, jobs,
    alignment: { route: 'short', status: 'READY', delivery: 'git', goal: 'Synthetic Ship fixture', criteria: [], decisions: [] },
    progress: jobs.map(({ taskId, attempt }) => ({ taskId, attempt })),
    tasks: jobs.map(({ taskId }) => ({ taskId })), integration: { revision, status: 'PENDING' },
    red: proof(red, 1), green: proof(green, 0),
  }, 0);
  assert.equal(promote(run).status, 'APPROVED');
}

const callMarker = 'SHIP_FIXTURE_CALL ';
const stateMarker = 'SHIP_FIXTURE_STATE ';

// Synthetic REST responses for §14.4. Classic protection and effective rules
// are independent. The default fixture has no F6 adoption.
function githubDouble(remote, branch, number, url, legacyMerge) {
  const { rules = [], quality = 'success', baseSha = 'b'.repeat(40), headSha = 'a'.repeat(40),
    previous, session = {} } = remote;
  const { defaultBranch = 'main' } = remote;
  const repo = { id: 42, full_name: 'fixture-owner/fixture-repo', default_branch: defaultBranch, fork: false,
    allow_auto_merge: true, permissions: { push: true, admin: true } };
  const { merged = false, draft = false, mergeSha = null, events = [], commits = {} } = remote;
  const pr = { number, html_url: url, state: merged ? 'closed' : 'open', draft, merged,
    user: { login: 'fixture-author', type: 'User' }, labels: [], merge_commit_sha: mergeSha,
    head: { repo, ref: branch, sha: headSha }, base: { repo, ref: defaultBranch, sha: baseSha } };
  if (remote.author) pr.user = remote.author;
  if (remote.sourceRepo) pr.head.repo = { ...repo, ...remote.sourceRepo };
  if (remote.baseRepo) pr.base.repo = { ...repo, ...remote.baseRepo };
  if (remote.baseRef) pr.base.ref = remote.baseRef;
  if (remote.title) pr.title = remote.title;
  if (remote.labels) pr.labels = remote.labels;
  const statuses = session.statuses ??= [];
  // Response counters are local to one invocation.
  let repoReads = 0, pullReads = 0, branchReads = 0, protectionReads = 0, ruleReads = 0, posts = 0;
  let offline = false;
  return (args, input) => {
    if (offline) throw Error('Sem conexão simulada');
    const resource = args.find(arg => /^(\/?repos\/|\/?user$)/.test(arg));
    const endpoint = resource?.split('?')[0].replace(/^\//, '');
    const route = endpoint?.replace('repos/' + repo.full_name, '');
    const query = new URLSearchParams(resource?.split('?')[1]);
    const page = Number(query.get('page') ?? 1);
    pr.auto_merge = session.armed ? { enabled_by: { id: 202 }, merge_method: 'squash' } : null;
    if (route === '') return ++repoReads === 2 && remote.secondRepo ? remote.secondRepo(repo) : repo;
    if (route === 'user') return { id: 202, login: 'fixture-publisher' };
    const main = merged ? mergeSha : pr.base.sha;
    if (route === '/branches/' + defaultBranch) return { name: defaultBranch, protected: true, commit: { sha: main },
      protection: remote.protection?.summary ?? { enabled: false, required_status_checks: { contexts: [] } },
      ...remote.branchOverrides?.[++branchReads] };
    if (route === '/branches/' + defaultBranch + '/protection') {
      if (++protectionReads === 2 && remote.secondFull) return remote.secondFull;
      return remote.protection.full;
    }
    if (route === '/rules/branches/' + defaultBranch) {
      if (page > 1) return [];
      const current = ++ruleReads === 2 && remote.secondRules !== undefined ? remote.secondRules : rules;
      if (current === null) throw Error('Leitura simulada indisponível');
      return current.map(rule => ({ ...rule, ruleset_id: previous.id,
        ruleset_source_type: 'Repository', ruleset_source: repo.full_name }));
    }
    if (previous && route === '/rulesets/' + previous.id) {
      return { ...previous, source_type: 'Repository', source: repo.full_name, rules, bypass_actors: [] };
    }
    if (route === '/git/ref/heads/' + defaultBranch) return { object: { sha: main, type: 'commit' } };
    if (route.startsWith('/git/commits/')) return commits[route.split('/').at(-1)];
    if (route === '/pulls/' + number) {
      if (++pullReads === 2 && remote.secondPull) return remote.secondPull(pr);
      if (remote.failArmedRead && pr.auto_merge) throw Error('Leitura simulada indisponível');
      if (pullReads === 1 && remote.firstBaseRepo) {
        return { ...pr, base: { ...pr.base, repo: { ...pr.base.repo, full_name: remote.firstBaseRepo } } };
      }
      if (legacyMerge) {
        const fields = legacyMerge.requested ? legacyMerge.after : legacyMerge.before;
        if (fields === null) throw Error('Leitura simulada indisponível');
        return { ...pr, ...fields };
      }
      return remote.pullResponse ? remote.pullResponse(pr, pullReads) : pr;
    }
    if (route === '/pulls' || route === '/commits/' + headSha + '/pulls') {
      if (remote.failList && route === '/pulls') throw Error('Lista indisponível');
      if (page > 1) return [];
      if (merged && route === '/pulls' && query.get('state') === 'open') return remote.openPulls ?? [];
      return merged ? [] : [pr];
    }
    if (route === '/issues/' + number + '/events' || route === '/issues/' + number + '/timeline') return events;
    if (route === '/commits/' + headSha + '/check-runs' || (mergeSha && route === '/commits/' + mergeSha + '/check-runs')) {
      if (remote.failChecks) throw Error('CI indisponível');
      if (remote.firstLatency !== undefined && !session.delayed &&
          statuses.filter(s => s.state === 'success').length === 2) {
        session.delayed = true;
        session.elapsed += remote.firstLatency;
      }
      const sha = route.split('/')[2];
      const final = merged && sha === mergeSha;
      const result = sha === mergeSha ? remote.mergeQuality : quality;
      const link = { number, head: { sha: headSha, ref: pr.head.ref }, base: { sha: baseSha, ref: pr.base.ref } };
      const links = remote.links === undefined ? [link] : remote.links;
      if (remote.moveBase && statuses.filter(s => s.state === 'success').length === 2) {
        pr.base.sha = session.changedBase = remote.moveBase;
      }
      const pending = result === 'in_progress';
      return { total_count: 1, check_runs: page > 1 ? [] : [{ id: sha === headSha ? 301 : 302,
        name: remote.checkNames?.[sha] ?? remote.checkName ?? 'quality', head_sha: sha,
        ...(!final && links !== null ? { pull_requests: links } : {}),
        app: { id: 101, slug: 'github-actions' }, status: pending ? result : 'completed', conclusion: pending ? null : result }] };
    }
    if (mergeSha && route === '/commits/' + mergeSha + '/statuses') return [];
    if (route === '/commits/' + headSha + '/statuses') {
      if (remote.failWithdrawal === 'lost' && statuses[0]?.state === 'failure') throw Error('Histórico indisponível');
      return page > 1 ? [] : statuses;
    }
    if (route === '/statuses/' + headSha) {
      const fields = input ? JSON.parse(input) : Object.fromEntries(args.filter((_, i) =>
        ['-f', '-F', '--field', '--raw-field'].includes(args[i - 1])).map(field => field.split(/=(.*)/s, 2)));
      const status = { ...fields, id: 401 + statuses.length, creator: { id: 202 } };
      if (remote.failWithdrawal === 'status' && status.state === 'failure') throw Error('Falha simulada de retirada');
      statuses.unshift(status);
      if (status.state === 'success' && session.armed) session.publishedWhileArmed = true;
      if (remote.rearmAfterReview && status.state === 'success' && status.context === 'fabrica/review') {
        session.armed = true;
      }
      if (remote.failWithdrawal === 'lost' && status.state === 'failure') throw Error('Resposta da retirada perdida');
      if (remote.loseResponse && status.state === 'success') {
        offline = true;
        throw Error('Resposta perdida após a gravação');
      }
      return remote.postResponse ? remote.postResponse(structuredClone(status), ++posts) : status;
    }
    throw Error('Unexpected process in Ship fixture: gh api ' + endpoint);
  };
}

function gitObjects(trees) {
  const blobs = new Map();
  const listing = new Map();
  for (const [sha, files] of Object.entries(trees)) {
    const entries = Object.entries(files).sort().map(([file, bytes]) => {
      const oid = createHash('sha1').update('blob ' + Buffer.byteLength(bytes) + '\0').update(bytes).digest('hex');
      blobs.set(oid, bytes);
      return '100644 blob ' + oid + '\t' + file;
    });
    listing.set(sha, entries.join('\0') + '\0');
  }
  return (args, { encoding, input }) => {
    let data = args[0] === 'ls-tree' ? listing.get(args.find(arg => listing.has(arg))) : blobs.get(args.at(-1));
    if (args[0] === 'cat-file' && args.includes('--batch') && input != null) {
      data = Buffer.concat(String(input).trimEnd().split(/\r?\n/).flatMap(oid => {
        const blob = blobs.get(oid);
        if (blob === undefined) return [Buffer.from(oid + ' missing\n')];
        return [Buffer.from(oid + ' blob ' + Buffer.byteLength(blob) + '\n'), Buffer.from(blob), Buffer.from('\n')];
      }));
    }
    if (data === undefined || args.includes('--filters')) throw Error('Unexpected process in Ship fixture: git ' + args[0]);
    return encoding && encoding !== 'buffer' ? Buffer.from(data).toString(encoding) : Buffer.from(data);
  };
}

// Polls and waits share a virtual clock. Only CLI processes replace async timers.
function installClock(session, synchronous = false) {
  const start = Date.now() + (session.elapsed ?? 0);
  session.elapsed = 0;
  Date.now = () => start + session.elapsed;
  const advance = ms => {
    if (!(ms > 0 && Number.isFinite(ms))) throw Error('Invalid simulated delay');
    session.elapsed += ms;
    if (session.elapsed > 600_000) throw Error('Exceeded simulated deadline');
  };
  Atomics.wait = (_array, _index, _value, ms) => { advance(ms); return 'timed-out'; };
  if (synchronous) return;
  timers.setTimeout = async (ms, value) => { advance(ms); return value; };
  globalThis.setTimeout = (callback, ms, ...args) => {
    advance(ms);
    return setImmediate(callback, ...args);
  };
}

function installDouble({
  branch = 'main', number = 41, updateBase = false, switchAfterCommit = false, labels = ['enhancement', 'bug'],
  existing = false, remote = {}, trees = {}, ignored = [], gitRoot, gitHead = 'a'.repeat(40),
}, root = fs.realpathSync(process.cwd()), calls) {
  const url = `https://${process.env.GH_HOST}/fixture-owner/fixture-repo/pull/${number}`;
  // For legacy CLI cases pass remote.legacyMerge = { before, after, stderr }.
  // before/after override REST fields of this PR around --auto. null fails the read.
  // A nonempty stderr fails the command and is returned verbatim to Ship.
  const legacyMerge = remote.legacyMerge && { ...remote.legacyMerge, requested: false };
  const api = githubDouble(remote, branch, number, url, legacyMerge);
  const objects = gitObjects(trees);
  const { session } = remote;
  if (session && !calls) {
    // Return only simulated server state. Ship must recover its own private receipt.
    process.on('exit', () => fs.writeSync(2, stateMarker + JSON.stringify(session) + '\n'));
    if (remote.clock) installClock(session);
  }
  const record = (command, args) => calls ? calls.push([command, ...args]) :
    process.stderr.write(`${callMarker}${JSON.stringify([command, ...args])}\n`);
  const unexpected = (command, args) => {
    throw new Error(`Unexpected process in Ship fixture: ${command} ${args.join(' ')}`);
  };
  childProcess.execFileSync = (command, args, options = {}) => {
    record(command, options.input ? [...args, String(options.input)] : args);
    if (command === 'git') {
      switch (args[0]) {
        case 'ls-tree': case 'cat-file': return objects(args, options);
        case 'check-ignore': {
          const names = String(options.input).split('\0').filter(name => ignored.includes(name));
          if (!names.length) throw Error('Arquivo não ignorado');
          return Buffer.from(names.join('\0') + '\0');
        }
        case 'rev-parse': return args[1] === '--show-toplevel' ? (gitRoot ?? root) : gitHead;
        case 'branch': return branch;
        case 'switch': branch = args.at(-1); return '';
        case 'pull': if (updateBase) product(root, 99); return '';
        case 'commit': if (switchAfterCommit) branch = branchA; return '';
        case 'status': case 'check-ref-format': case 'remote': case 'ls-files': case 'add': case 'push': return '';
      }
    }
    if (command === 'gh') {
      switch (args[0]) {
        case 'auth': return '';
        case 'repo': return 'fixture-owner/fixture-repo';
        case 'api':
          if (args.includes('.default_branch')) return remote.defaultBranch ?? 'main';
          if (!args[1].endsWith('/labels')) {
            const data = api(args, options.input);
            const pages = [data];
            const check = data?.check_runs?.[0];
            const extra = check && remote.secondCheck?.[check.head_sha];
            if (extra && args.includes('--paginate')) {
              data.total_count = 2;
              pages.push({ total_count: 2, check_runs: [{ ...check, id: 303, name: extra,
                head_sha: remote.secondCheckSha ?? check.head_sha,
                app: { id: 909, slug: 'other-ci' } }] });
            }
            const sha = args[1].match(/\/commits\/([a-f0-9]{40})\/statuses(?:\?|$)/)?.[1];
            if (sha && args.includes('--paginate')) {
              if (remote.unavailableStatuses === sha) throw Error('Segunda página de status indisponível');
              const context = remote.secondStatus?.[sha];
              if (context !== undefined) {
                if (!data.length) pages[0] = [{ id: 400, context: 'lint', state: 'success', creator: { id: 909 } }];
                pages.push([{ id: 399, context, state: 'failure', creator: { id: 909 } }]);
              }
            }
            if (remote.shared && args.includes('--paginate') && args.some(a => /\/pulls\?/.test(a))) {
              const [pr] = data;
              pages.push([{ ...pr, number: number + 1, html_url: url.replace(/\d+$/, String(number + 1)),
                head: { ...pr.head, ref: branchB } }]);
            }
            return args.includes('--slurp') ? JSON.stringify(pages) : pages.map(p => JSON.stringify(p)).join('\n');
          }
          if (labels === null) throw new Error('Falha simulada na consulta de rótulos');
          return labels.join('\n');
        case 'issue': if (args[1] === 'create') return `https://github.com/fixture-owner/fixture-repo/issues/${number}`; break;
        case 'pr':
          if (args[1] === 'list') return existing ? url : '';
          if (args[1] === 'create') return url;
          if (existing && args[1] === 'view' && args.at(-1) === 'body') return JSON.stringify({ body: 'Closes #' + number });
          if (existing && args[1] === 'edit') return url;
          if (args[1] === 'merge') {
            if (args.includes('--disable-auto') && remote.failWithdrawal === 'disable') throw Error('Falha ao desarmar');
            if (args.includes('--disable-auto') && remote.ignoreDisable) return '';
            if (legacyMerge && args.includes('--auto')) {
              if (!args.includes(url)) return unexpected(command, args);
              legacyMerge.requested = true;
              if (legacyMerge.stderr) throw Error(legacyMerge.stderr);
              return '';
            }
            if (session) session.armed = args.includes('--auto');
            return '';
          }
          break;
      }
    }
    return unexpected(command, args);
  };
  childProcess.spawnSync = (command, args, options) => {
    if ((command === 'gh' && (args[0] === 'api' || (args[0] === 'pr' && args[1] === 'merge'))) ||
        (command === 'git' && ['ls-tree', 'cat-file', 'check-ignore'].includes(args[0]))) {
      try { return { status: 0, stdout: childProcess.execFileSync(command, args, options), stderr: '' }; }
      catch (error) { return { status: 1, stderr: error.message, stdout: '' }; }
    }
    record(command, args);
    if (command === 'git' && args.join(' ') === 'diff --cached --quiet') return { status: 1 };
    return unexpected(command, args);
  };
  for (const method of ['execFile', 'execSync', 'exec', 'fork', 'spawn']) {
    childProcess[method] = (command, args) => unexpected(command, Array.isArray(args) ? args : []);
  }
  syncBuiltinESMExports();
}

// Synchronous only. CLI cases own the process exit hooks.
export function withTransport(root, double, env, execute) {
  const originalEnv = process.env;
  const original = { ...childProcess };
  const now = Date.now, wait = Atomics.wait;
  const calls = [];
  try {
    process.env = { ...originalEnv, ...env };
    for (const key of ['FABRICA_POLICY', 'FABRICA_PROOF', 'FABRICA_RUN_ID', 'FABRICA_RUN_ROOT']) {
      if (!(key in env)) delete process.env[key];
    }
    installDouble(double, root, calls);
    if (double.remote?.clock === 'sync') installClock(double.remote.session, true);
    return { calls, ...execute() };
  } finally {
    Date.now = now;
    Atomics.wait = wait;
    process.env = originalEnv;
    Object.assign(childProcess, original);
    syncBuiltinESMExports();
  }
}

function cli(root, argv, double = {}, env = {}) {
  const result = childProcess.spawnSync(process.execPath, ['--import', import.meta.url, ship, ...argv], {
    cwd: root, encoding: 'utf8', timeout: double.remote?.clock ? 10000 : 30000,
    env: { ...process.env, NODE_OPTIONS: '', GH_HOST: 'github.com',
      FABRICA_POLICY: undefined, FABRICA_PROOF: undefined, FABRICA_RUN_ID: undefined, FABRICA_RUN_ROOT: undefined,
      ...env, SHIP_RUN_DOUBLE: JSON.stringify(double) },
  });
  if (result.error) throw result.error;
  const lines = result.stderr.split(/\r?\n/);
  const calls = lines.filter(line => line.startsWith(callMarker)).map(line => JSON.parse(line.slice(callMarker.length)));
  const state = lines.find(line => line.startsWith(stateMarker));
  if (state) Object.assign(double.remote.session, JSON.parse(state.slice(stateMarker.length)));
  const stderr = lines.filter(line => !line.startsWith(callMarker) && !line.startsWith(stateMarker)).join('\n').trim();
  if (stderr.includes('Unexpected process in Ship fixture:')) throw new Error(stderr);
  return { status: result.status, calls, stdout: result.stdout, stderr };
}

function call(result, ...prefix) {
  return result.calls.find(args => prefix.every((arg, i) => args[i] === arg));
}

function argument(args, flag) {
  return args?.[args.indexOf(flag) + 1];
}

function accepted(result, scenario) {
  assert.equal(result.status, 0, `${scenario}: ${result.stderr}`);
}

function rejected(result, scenario, { nextEffect = ['git', 'add'], diagnostic = /\S/ } = {}) {
  assert.equal(call(result, ...nextEffect), undefined, `${scenario}: bloqueia ${nextEffect.join(' ')}`);
  assert.equal(call(result, 'gh', 'issue', 'create'), undefined, scenario);
  assert.equal(call(result, 'git', 'push'), undefined, scenario);
  for (const effect of ['create', 'edit', 'merge']) assert.equal(call(result, 'gh', 'pr', effect), undefined, scenario);
  assert.equal(result.status, 1, scenario);
  assert.match(result.stderr, diagnostic, scenario);
}

function shipped(result, title) {
  accepted(result, title);
  assert.equal(argument(call(result, 'gh', 'pr', 'create'), '--title'), `feat: ${title}`);
  assert.ok(call(result, 'git', 'push'));
  assert.ok(call(result, 'gh', 'pr', 'merge'));
}

function labelLookup(result) {
  return call(result, 'gh', 'api', 'repos/fixture-owner/fixture-repo/labels');
}

function delivered(result, { branch, issue, commit, pr }) {
  accepted(result, `ship entrega a branch ${branch}`);
  assert.equal(argument(call(result, 'git', 'commit'), '-m'), commit);
  assert.ok(call(result, 'git', 'push', '-u', 'origin', branch));
  const create = call(result, 'gh', 'pr', 'create');
  assert.equal(argument(create, '--title'), pr);
  assert.deepEqual(argument(create, '--body').split(/\r?\n/).filter(line => /^Closes #/i.test(line)), [`Closes #${issue}`]);
  assert.ok(call(result, 'gh', 'pr', 'merge'));
}

function snapshot(root, encode = hash) {
  return fs.readdirSync(root, { recursive: true }).sort().map(name => {
    const file = path.join(root, name);
    return [name, fs.statSync(file).isDirectory() ? null : encode(fs.readFileSync(file))];
  });
}

// Share the CLI harness without registering this suite twice.
export { fixture, write, product, writeQuality, cli, call, snapshot, bootstrap, branchA, reportPath, contextPath };

if (process.env.SHIP_RUN_DOUBLE) {
  installDouble(JSON.parse(process.env.SHIP_RUN_DOUBLE));
} else if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  test('0142 · relatórios sem checkpoint não autorizam abertura nem entrega da demanda', t => {
    const root = fixture(t);
    const baseline = captureInventory(root);
    const dir = runDir(runA);
    writeQuality(root, dir, { id: runA, baseline });
    const opened = cli(root, ['new', '--feat', 'Ajustar', '--run', runA]);
    rejected(opened, 'abertura sem registro', { nextEffect: ['git', 'switch'], diagnostic: /REGISTRATION_REQUIRED/ });
    product(root, 2);
    writeQuality(root, dir, { id: runA, baseline, branch: branchA, stage: 'delivery' });
    const shipped = cli(root, ['ship', 'Ajustar', '--quality-report', reportPath(dir),
      '--quality-context', contextPath(dir)], { branch: branchA });
    rejected(shipped, 'entrega sem registro', { diagnostic: /REGISTRATION_REQUIRED/ });
  });

  test('0142 · uma demanda declarada não pode recair no Ship avulso', t => {
    const root = fixture(t, { legacy: true });
    const result = cli(root, ['ship', 'Ajustar'], { branch: branchA }, { FABRICA_RUN_ID: runA });
    rejected(result, 'legado sem registro', { diagnostic: /registro/i });
  });

  test('AC4.1 new abre A e B no mesmo alvo com bootstrap obsoleto', async t => {
    const root = fixture(t);
    const config = fs.readFileSync(path.join(root, configFile));
    checkQuality(root, bootstrap, 'planning', /planning baseline is stale/);
    const baseline = captureInventory(root);
    const text = 'Ajustar --run demanda-a';
    const results = [runA, runB].map((id, index) => {
      registerShipRun(root, id);
      writeQuality(root, runDir(id), { id, baseline });
      checkQuality(root, runDir(id), 'planning');
      return cli(root, ['new', '--feat', 'Ajustar', '--run', id, '--desc', text], {
        number: 41 + index, branch: index ? branchA : 'main',
      });
    });
    assert.deepEqual(fs.readFileSync(path.join(root, configFile)), config);
    for (const [index, result] of results.entries()) {
      const id = [runA, runB][index];
      await t.test(`new --run ${id}`, () => {
        accepted(result, `new --run ${id} seleciona a prova aprovada da demanda`);
        assert.equal(argument(call(result, 'gh', 'issue', 'create'), '--body'), text);
        assert.ok(call(result, 'git', 'switch', '-c', [branchA, branchB][index]));
      });
    }
  });

  test('AC4.1/AC4.3 ship entrega A e B, preserva plan e aceita consolidação explícita e texto literal', async t => {
    const root = fixture(t);
    const config = fs.readFileSync(path.join(root, configFile));
    product(root, 0);
    const bootstrapBase = captureInventory(root);
    product(root, 1);
    const baseA = captureInventory(root);
    writeQuality(root, bootstrap, { id: 'bootstrap', baseline: bootstrapBase, stage: 'delivery' });
    checkQuality(root, bootstrap, 'delivery');
    product(root, 2);
    checkQuality(root, bootstrap, 'delivery', /stale report revision/);
    const proofA = writeQuality(root, runDir(runA), { id: runA, baseline: baseA, branch: branchA, stage: 'delivery' });
    checkQuality(root, runDir(runA), 'delivery');
    approve(root, proofA);
    const beforeA = snapshot(root);
    const plan = cli(root, ['plan', '--target', 'main', '--run', runA]);
    accepted(plan, 'plan com promoção vigente');
    assert.deepEqual(plan.calls, []);
    assert.equal(JSON.parse(plan.stdout).handoff.run_id, runA);
    assert.equal(JSON.parse(plan.stdout).dry_run, true);
    assert.deepEqual(snapshot(root), beforeA, 'plan preserva a árvore');
    const a = cli(root, ['ship', 'Ajustar', '--run', runA], { branch: branchA });
    assert.deepEqual(snapshot(root), beforeA, 'ship preserva as provas de A');
    await t.test('Q49 A · AC6.2/7 · mesma promoção com barras do Git for Windows', () => {
      const gitRoot = root.split(path.sep).join('/');
      assert.equal(fs.realpathSync(gitRoot), root);
      shipped(cli(root, ['ship', 'Ajustar', '--run', runA], { branch: branchA, gitRoot }), 'Ajustar');
      assert.deepEqual(snapshot(root), beforeA);
    });
    await t.test('Q49 A · AC6.2/7 · promoção copiada para outra raiz', () => {
      const other = fs.mkdtempSync(path.join(os.tmpdir(), 'ship copy '));
      t.after(() => fs.rmSync(other, { recursive: true, force: true }));
      fs.cpSync(root, other, { recursive: true });
      const result = cli(other, ['ship', 'Ajustar', '--run', runA], { branch: branchA });
      rejected(result, 'outra raiz', { diagnostic: /outra raiz/ });
      assert.deepEqual(snapshot(other), beforeA);
    });

    const baseB = captureInventory(root);
    product(root, 3);
    const proofB = writeQuality(root, runDir(runB), { id: runB, baseline: baseB, branch: branchB, stage: 'delivery' });
    checkQuality(root, runDir(runB), 'delivery');
    approve(root, proofB);
    const beforeB = snapshot(root);
    const b = cli(root, ['ship', '--run', runB, 'Ajustar'], { branch: branchB, number: 42 });
    assert.deepEqual(snapshot(root), beforeB, 'ship preserva as provas de B');
    const combined = '.omp/consolidado';
    writeQuality(root, combined, { id: 'a-b', baseline: baseA, branch: branchB, stage: 'delivery' });
    const explicit = cli(root, ['ship', 'Ajustar', '--quality-report', reportPath(combined), '--quality-context', contextPath(combined)], { branch: branchB });
    writeQuality(root, bootstrap, { id: 'bootstrap', baseline: baseA, stage: 'delivery' });
    const literal = cli(root, ['ship', 'Ajustar --run demanda-a'], { branch: branchB });

    assert.deepEqual(fs.readFileSync(path.join(root, configFile)), config);
    await t.test('consolidação explícita sem promoção', () => shipped(explicit, 'Ajustar'));
    await t.test('descrição literal em um único argumento', () => shipped(literal, 'Ajustar --run demanda-a'));
    await t.test('seletor após a descrição', () => shipped(a, 'Ajustar'));
    await t.test('seletor antes da descrição', () => shipped(b, 'Ajustar'));
    for (const [flag, file] of [['--quality-report', reportPath(bootstrap)], ['--quality-context', contextPath(bootstrap)]]) {
      await t.test(`recusa misturar --run e ${flag}`, () => {
        const args = ['ship', 'Ajustar', '--run', runB, flag, file];
        rejected(cli(root, args, { branch: branchB }), `mistura com ${flag}`);
      });
    }
  });

  test('AC4.1/AC4.2 new bloqueia seleção inválida e revalida a base após pull', t => {
    const root = fixture(t);
    const baseline = captureInventory(root);
    writeQuality(root, bootstrap, { id: 'bootstrap', baseline });
    registerShipRun(root, runA);
    writeQuality(root, runDir(runA), { id: runA, baseline });
    writeQuality(root, runDir('trocada'), { id: runB, baseline });
    checkQuality(root, runDir('trocada'), 'planning');
    writeQuality(root, runDir('sem-contexto'), { id: 'sem-contexto', baseline });
    fs.unlinkSync(path.join(root, contextPath(runDir('sem-contexto'))));
    const open = (args, double) => cli(root, ['new', '--feat', 'Ajustar', ...args], double);
    const scenarios = [
      ['ID ausente', ['--run']],
      ['ID vazio', ['--run', '']],
      ['ID reservado pela Fábrica', ['--run', 'NUL']],
      ['seletor duplicado', ['--run', runA, '--run', runA]],
      ['prova de outra execução', ['--run', 'trocada']],
      ['contexto ausente com bootstrap válido', ['--run', 'sem-contexto']],
    ];
    const refusals = scenarios.map(([name, args]) => [name, open(args)]);
    const updated = open(['--run', runA], { branch: branchA, updateBase: true });
    for (const [name, result] of refusals) rejected(result, name, { nextEffect: ['git', 'switch'] });
    assert.ok(call(updated, 'git', 'pull'), 'A prova inicial válida permite atualizar a base');
    rejected(updated, 'base envelhece durante pull', { diagnostic: /stale|base|qualidade/i });
    assert.ok(call(updated, 'git', 'switch', '--no-guess', branchA), 'Restaura a branch original');
  });

  const head = 'a'.repeat(40);
  for (const [name, remote] of [
    ['Fabrica/Review', { secondStatus: { [head]: 'Fabrica/Review' } }],
    ['FABRICA/VALIDATION', { secondStatus: { [head]: 'FABRICA/VALIDATION' } }],
    ['status Quality', { secondStatus: { [head]: 'Quality' } }],
    ['contexto inválido', { secondStatus: { [head]: null } }],
    ['check homônimo', { secondCheck: { [head]: 'fabrica/validation' } }],
    ['lint de outro SHA', { secondCheck: { [head]: 'lint' }, secondCheckSha: 'b'.repeat(40) }],
  ]) {
    test('AC6.5/7 legado bloqueia auto-merge na segunda página com ' + name, t => {
      const root = fixture(t, { legacy: true });
      const result = cli(root, ['ship', 'Ajustar'], { branch: branchA, remote: { headSha: head, ...remote } });
      assert.ok(call(result, 'gh', 'pr', 'create'), result.stderr);
      assert.equal(call(result, 'gh', 'pr', 'merge'), undefined, name);
      assert.equal(result.status, 1);
      const route = '/commits/' + head + (remote.secondCheck ? '/check-runs' : '/statuses');
      assert.ok(result.calls.some(args => args[2]?.includes(route) && args.includes('--paginate')));
    });
  }

  const summary = { enabled: true, required_status_checks: { contexts: [], strict: true } };
  const full = { enforce_admins: { enabled: true }, required_status_checks: summary.required_status_checks };
  const inconsistent = /proteção clássica inconsistente/;
  function legacyProtection(t, summary, full, secondFull) {
    const remote = { protection: { summary, full }, secondFull };
    return cli(fixture(t, { legacy: true }), ['ship', 'Ajustar'], { branch: branchA, remote });
  }
  for (const [name, first, secondFull, diagnostic] of [
    ['resposta vazia', {}, undefined, inconsistent],
    ['strict divergente na releitura', full,
      { ...full, required_status_checks: { contexts: [], strict: false } }, inconsistent],
    ['indício prioritário em resposta incompleta', { required_status_checks: { contexts: ['Fabrica/Review'] } },
      undefined, /indício de adesão sem política, reconciliar/],
  ]) {
    test('Q56 AC6.5/7 legado bloqueia auto-merge com ' + name, t => {
      const result = legacyProtection(t, summary, first, secondFull);
      assert.equal(call(result, 'gh', 'pr', 'merge'), undefined, name);
      assert.equal(result.status, 1);
      assert.match(result.stderr, diagnostic);
      assert.equal(result.calls.filter(args => args[2]?.endsWith('/branches/main/protection')).length, secondFull ? 2 : 1);
    });
  }

  const user = { id: 41, login: 'fixture-user' };
  const restrictions = { users: [user] };
  const enriched = { users: [{ ...user, type: 'User' }], teams: [] };
  test('Q57 AC6.5/7 legado recusa divergências aninhadas na leitura inicial e na releitura', t => {
    const brief = { ...summary, restrictions };
    const detail = { ...full, restrictions: enriched };
    const reviews = team => ({ required_approving_review_count: 1, dismissal_restrictions: { teams: [team] } });
    const cases = [
      ['usuário ausente', brief, { ...full, restrictions: { users: [] } }],
      ['identidade trocada', brief, detail, { ...full, restrictions: { users: [{ ...user, id: 42 }] } }],
      ['id e login em entradas distintas', brief, detail,
        { ...full, restrictions: { users: [{ ...user, login: 'other' }, { ...user, id: 42 }] } }],
      ['campo ausente em outro controle',
        { ...summary, required_pull_request_reviews: reviews({ id: 7, slug: 'audit' }) },
        { ...full, required_pull_request_reviews: reviews({ id: 7 }) }],
    ];
    const observed = cases.map(([name, summary, first, second]) => {
      const result = legacyProtection(t, summary, first, second);
      const reads = result.calls.filter(args => args[2]?.endsWith('/branches/main/protection')).length;
      return { name, reads, status: result.status, inconsistent: inconsistent.test(result.stderr),
        merge: Boolean(call(result, 'gh', 'pr', 'merge')) };
    });
    assert.deepEqual(observed, cases.map(([name, , , second]) =>
      ({ name, reads: second ? 2 : 1, status: 1, inconsistent: true, merge: false })));
  });

  const brief = { ...summary, restrictions };
  const detail = { ...full, restrictions: enriched };
  const other = { ...user, login: 'other' };
  const withUsers = (...users) => ({ ...full, restrictions: { users } });
  const nested = (...users) => ({
    required_approving_review_count: 1, dismissal_restrictions: { users },
  });
  for (const [name, first, second, source = brief] of [
    ['correta antes do conflito na leitura inicial', withUsers(user, other)],
    ['correta após o conflito na leitura inicial', withUsers(other, user)],
    ['correta antes do conflito na releitura', detail, withUsers(user, other)],
    ['correta após o conflito na releitura', detail, withUsers(other, user)],
    ['conflito já no resumo e repetido no detalhe', withUsers(user, other), undefined,
      { ...summary, restrictions: { users: [user, other] } }],
    ['conflito em lista adicional aninhada', { ...detail, required_pull_request_reviews: nested(user, other) }],
  ]) {
    test('Q58 AC6.5/7 legado recusa logins divergentes para o mesmo id, ' + name, t => {
      const result = legacyProtection(t, source, first, second);
      const reads = result.calls.filter(args => args[2]?.endsWith('/branches/main/protection')).length;
      const merge = Boolean(call(result, 'gh', 'pr', 'merge'));
      assert.deepEqual(
        { reads, status: result.status, inconsistent: inconsistent.test(result.stderr), merge },
        { reads: second ? 2 : 1, status: 1, inconsistent: true, merge: false },
      );
    });
  }
  for (const [name, first] of [
    ['usuário adicional distinto', withUsers(user, { ...other, id: 42 })],
    ['enriquecimento e controle independente',
      { ...withUsers(...enriched.users, { id: user.id }), required_pull_request_reviews: nested(other) }],
  ]) {
    test('Q58 AC6.5/7 legado aceita ' + name, t => {
      const result = legacyProtection(t, brief, first);
      shipped(result, 'Ajustar');
      assert.ok(call(result, 'gh', 'pr', 'merge').includes('--auto'));
      assert.equal(result.calls.filter(args => args[2]?.endsWith('/branches/main/protection')).length, 2);
    });
  }

  test('Q56 AC6.5/7 legado aceita proteção coerente com revisão independente e origem só na leitura completa', t => {
    const checks = { contexts: ['audit'], strict: true };
    const protection = {
      summary: { enabled: true, restrictions, required_status_checks: checks },
      full: { ...full, restrictions: enriched, required_status_checks: { ...checks, checks: [{ context: 'audit', app_id: 303 }] },
        required_pull_request_reviews: { required_approving_review_count: 1 } },
    };
    const result = legacyProtection(t, protection.summary, protection.full);
    shipped(result, 'Ajustar');
    assert.ok(call(result, 'gh', 'pr', 'merge').includes('--auto'));
  });

  const effective = (...checks) => [{ type: 'required_status_checks', parameters: { required_status_checks: checks } }];
  const audit = { context: 'audit' };
  const indication = /indício de adesão sem política, reconciliar/;
  const partial = { enabled: true, required_status_checks: { contexts: [] } };
  const independent = { ...detail, required_pull_request_reviews: { required_approving_review_count: 1 } };
  test('Q105a AC6.5/7 legado recusa usuário sem id só no resumo mesmo com login correspondente', t => {
    const result = legacyProtection(t, { ...partial, restrictions: { users: [{ login: user.login }] } }, detail);
    assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
    assert.equal(result.status, 1);
    assert.match(result.stderr, inconsistent);
    assert.equal(result.calls.filter(args => args[2]?.endsWith('/branches/main/protection')).length, 1);
  });

  function legacyRules(t, remote, env) {
    return cli(fixture(t, { legacy: true }), ['ship', 'Ajustar'], {
      branch: branchA, remote: { previous: { id: 71 }, rules: effective(audit), ...remote },
    }, env);
  }
  test('Q105a/b AC6.5/7 legado aceita resumo parcial, usuário complementado, revisão independente e audit', t => {
    const result = legacyRules(t, { protection: {
      summary: { ...partial, restrictions: { users: [{ id: 41 }] } }, full: independent,
    } });
    shipped(result, 'Ajustar');
    assert.ok(call(result, 'gh', 'pr', 'merge').includes('--auto'));
    assert.equal(result.calls.filter(args => args[2]?.includes('/rules/branches/main?')).length, 2);
  });

  const incomplete = { enabled: true, required_status_checks: {} };
  const review = { context: 'fabrica/review' };
  const classicSource = { summary: partial, full: independent };
  for (const [stage, reads] of [['leitura inicial', 1], ['releitura', 2]]) {
    const classic = users => reads === 1
      ? { protection: { summary: { ...summary, restrictions: { users } }, full: { ...full, restrictions: { users } } } }
      : { protection: { summary: partial, full: detail }, secondFull: { ...full, restrictions: { users } } };
    const rulesAtStage = (...checks) => ({ [reads === 1 ? 'rules' : 'secondRules']: effective(...checks) });
    for (const [check, diagnostic] of [[review, indication], [audit, inconsistent]]) {
      test('Q99.10a AC6.5/7 resumo incompleto com ' + check.context + ' na ' + stage, t => {
        const result = legacyRules(t, {
          protection: classicSource, branchOverrides: { [reads]: { protection: incomplete } },
          ...rulesAtStage(check),
        });
        assert.equal(result.calls.filter(args => args[2]?.endsWith('/branches/main')).length, reads);
        assert.equal(result.status, 1);
        assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
        assert.match(result.stderr, diagnostic);
        assert.doesNotMatch(result.stderr, check === review ? inconsistent : indication);
      });
    }
    for (const [name, invalid] of [['branch', { name: 'other' }], ['SHA', { commit: { sha: 'invalid' } }]]) {
      test('Q99.10a AC6.5/7 preserva identidade de ' + name + ' na ' + stage, t => {
        const result = legacyRules(t, {
          protection: classicSource, branchOverrides: { [reads]: { protection: incomplete, ...invalid } },
          ...rulesAtStage(review),
        });
        assert.equal(result.calls.filter(args => args[2]?.endsWith('/branches/main')).length, reads);
        assert.equal(result.status, 1);
        assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
        assert.match(result.stderr, /proteção inconclusiva/);
      });
    }
    for (const [name, remote, diagnostic] of [
      ['Q105a users como objeto', classic({}), inconsistent],
      ['Q105a usuário de id nulo', classic([{ id: null }]), inconsistent],
      ['Q105b contexto ausente', rulesAtStage(audit, {}), /proteção inconclusiva/],
      ['Q105b contexto nulo', rulesAtStage(audit, { context: null }), /proteção inconclusiva/],
      ['Q105b contexto numérico', rulesAtStage(audit, { context: 41 }), /proteção inconclusiva/],
      ['Q105b contexto em branco', rulesAtStage(audit, { context: '   ' }), /proteção inconclusiva/],
      ['Q105a/b indício F6 prioritário', {
        ...classic([{ id: null }]), ...rulesAtStage({}, { context: 'fabrica/review' }),
      }, indication],
    ]) {
      test(name + ' AC6.5/7 bloqueia merge legado na ' + stage, t => {
        const result = legacyRules(t, remote);
        assert.deepEqual({
          reads: result.calls.filter(args => args[2]?.includes('/rules/branches/main?')).length,
          status: result.status, diagnostic: diagnostic.test(result.stderr),
          merge: Boolean(call(result, 'gh', 'pr', 'merge')),
        }, { reads, status: 1, diagnostic: true, merge: false });
      });
    }
  }

  for (const [file, diagnostic] of [['policy.json.lock', /reserva de recuperação da política/],
    ['policy.json', /proteção inconclusiva/]]) {
    test('Q99.10a AC6.5/7 resumo incompleto preserva a guarda de ' + file, t => {
      const trusted = fs.mkdtempSync(path.join(os.tmpdir(), 'policy-'));
      t.after(() => fs.rmSync(trusted, { recursive: true, force: true }));
      write(trusted, file, {});
      const result = legacyRules(t, {
        protection: { summary: incomplete, full: independent }, rules: effective(review),
      }, { FABRICA_POLICY: path.join(trusted, 'policy.json') });
      assert.equal(result.status, 1);
      assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
      assert.match(result.stderr, diagnostic);
      assert.ok(fs.existsSync(path.join(trusted, file)));
    });
  }

  test('AC4.2/AC4.3 ship recusa branch, promoção e opções incompatíveis antes de publicar', async t => {
    const root = fixture(t, { legacy: true });
    const baseline = captureInventory(root);
    product(root, 2);
    const proof = writeQuality(root, runDir(runB), { id: runB, baseline, branch: branchB, stage: 'delivery' });
    const pending = 'sem-promocao';
    writeQuality(root, runDir(pending), { id: pending, baseline, branch: branchB, stage: 'delivery' });
    checkQuality(root, runDir(pending), 'delivery');
    openRun(root, pending).save({ root, runId: pending, alignment: { status: 'READY', delivery: 'git' }, progress: [] }, 0);
    approve(root, proof);
    assert.equal(verifyGitHandoff(root, runB, proof).run_id, runB);
    const before = snapshot(root);
    const refusedPlan = cli(root, ['plan', '--target', 'main', '--run', pending]);
    rejected(refusedPlan, 'plan exige promoção Git');
    assert.deepEqual(refusedPlan.calls, []);
    const deliver = (args, double = {}) => cli(root, ['ship', 'Ajustar', ...args], { branch: branchB, ...double });

    await t.test('preserva a entrega legada sem prova e sem seletor', () => {
      const result = deliver([], { remote: { quality: 'in_progress' } });
      shipped(result, 'Ajustar');
      assert.ok(call(result, 'gh', 'pr', 'merge').includes('--auto'));
      assert.match(result.stderr, /E_QUALITY_LEGACY/);
    });
    const refusals = [
      ['branch aprovada diverge mesmo com inventário idêntico', ['--run', runB], { branch: branchA }],
      ['prova válida sem promoção Git', ['--run', pending]],
      ['modo legado não dispensa prova em --run', ['--run', 'sem-prova']],
      ['ID ausente', ['--run']],
      ['ID reservado pela Fábrica', ['--run', 'NUL']],
      ['seletor duplicado', ['--run', runB, '--run', runB]],
    ];
    for (const [name, args, double] of refusals) {
      await t.test(name, () => rejected(deliver(args, double), name));
    }
    await t.test('branch mudou durante o commit', () => {
      const result = deliver(['--run', runB], { switchAfterCommit: true });
      assert.ok(call(result, 'git', 'commit'), 'Branch correta permite chegar ao hook simulado');
      rejected(result, 'branch mudou durante o commit', { nextEffect: ['git', 'push'] });
    });
    assert.deepEqual(snapshot(root), before);
  });

  test('AC7.1 new --type docs preserva o título bruto na issue e no slug', t => {
    const root = fixture(t);
    writeQuality(root, bootstrap, { id: 'bootstrap', baseline: captureInventory(root) });
    const result = cli(root, ['new', '--type', 'docs', 'feat!: Guia'], { number: 42, labels: ['documentation'] });

    accepted(result, 'new aceita --type docs');
    const lookup = labelLookup(result);
    const issue = call(result, 'gh', 'issue', 'create');
    assert.ok(lookup && issue && result.calls.indexOf(lookup) < result.calls.indexOf(issue));
    assert.equal(argument(issue, '--title'), '[docs] feat!: Guia');
    assert.equal(argument(issue, '--label'), 'documentation');
    assert.ok(call(result, 'git', 'switch', '-c', 'docs/42-feat-guia'));
  });

  test('AC7.1/AC7.3 ship entrega uma branch docs existente com tipo, quebra e vínculo', t => {
    const root = fixture(t);
    const branch = 'docs/42-feat-guia';
    const baseline = captureInventory(root);
    product(root, 2);
    writeQuality(root, bootstrap, { id: 'bootstrap', baseline, branch, stage: 'delivery' });
    const args = ['ship', 'feat!: guia'];
    const double = { branch, number: 42, labels: null };
    const result = cli(root, args, double);

    delivered(result, { branch, issue: 42, commit: 'docs!: guia (#42)', pr: 'docs!: guia' });
    assert.equal(call(result, 'gh', 'issue', 'create'), undefined);
    assert.equal(labelLookup(result), undefined);
    product(root, 3);
    rejected(cli(root, args, double), 'prova vencida na branch docs', { diagnostic: /E_QUALITY/ });
  });

  for (const type of ['refactor', 'chore']) {
    test(`AC7.1 new e ship preservam ${type}, com --desc e --run em posições válidas`, t => {
      const root = fixture(t);
      const baseline = captureInventory(root);
      registerShipRun(root, runA);
      writeQuality(root, runDir(runA), { id: runA, baseline });
      const selection = ['--type', type, 'Estrutura'];
      const desc = ['--desc', 'Contexto --type docs'];
      const run = ['--run', runA];
      const options = type === 'refactor' ? [...desc, ...selection, ...run] : [...run, ...selection, ...desc];
      const opened = cli(root, ['new', ...options], { labels: [type] });

      accepted(opened, `new aceita --type ${type}`);
      const issue = call(opened, 'gh', 'issue', 'create');
      assert.equal(argument(issue, '--title'), `[${type}] Estrutura`);
      assert.equal(argument(issue, '--label'), type);
      assert.equal(argument(issue, '--body'), desc[1]);
      const branch = `${type}/41-estrutura`;
      assert.ok(call(opened, 'git', 'switch', '-c', branch));

      product(root, 2);
      writeQuality(root, bootstrap, { id: 'bootstrap', baseline, branch, stage: 'delivery' });
      const title = type === 'chore' ? 'a'.repeat(80) : 'estrutura';
      const result = cli(root, ['ship', `${type}: ${title}`], { branch });
      const prefix = `${type}: `;
      const suffix = ' (#41)';
      delivered(result, {
        branch, issue: 41,
        commit: prefix + title.slice(0, 72 - prefix.length - suffix.length) + suffix,
        pr: prefix + title.slice(0, 72 - prefix.length),
      });
    });
  }

  test('AC7.1 new avisa e omite rótulo opcional ausente', t => {
    const root = fixture(t);
    writeQuality(root, bootstrap, { id: 'bootstrap', baseline: captureInventory(root) });
    const result = cli(root, ['new', '--type', 'docs', 'Guia']);

    accepted(result, 'ausência de documentation permite abrir a issue');
    const lookup = labelLookup(result);
    const issue = call(result, 'gh', 'issue', 'create');
    assert.ok(lookup && issue && result.calls.indexOf(lookup) < result.calls.indexOf(issue));
    assert.match(result.stderr, /documentation/i);
    assert.equal(issue.includes('--label'), false);
    assert.equal(call(result, 'gh', 'label', 'create'), undefined);
  });

  test('AC7.1 new bloqueia a abertura quando a consulta de rótulos falha', t => {
    const root = fixture(t);
    writeQuality(root, bootstrap, { id: 'bootstrap', baseline: captureInventory(root) });
    const result = cli(root, ['new', '--type', 'docs', 'Guia'], { labels: null });

    assert.ok(labelLookup(result), 'a consulta de rótulos falha antes da issue');
    rejected(result, 'erro de consulta de rótulos', { nextEffect: ['git', 'switch'], diagnostic: /r[oó]tulo|label/i });
    assert.equal(call(result, 'gh', 'label', 'create'), undefined);
  });

  test('AC7.1 new recusa seleções inválidas antes de atualizar a base ou criar a issue', t => {
    const root = fixture(t);
    const baseline = captureInventory(root);
    writeQuality(root, bootstrap, { id: 'bootstrap', baseline });
    writeQuality(root, runDir(runA), { id: runA, baseline });
    const invalid = [
      ['tipo ausente', ['--type']],
      ['título ausente', ['--type', 'docs']],
      ['título vazio', ['--type', 'docs', 'docs!:']],
      ['título não adjacente', ['--type', 'docs', '--desc', 'Corpo', 'Guia']],
      ['argumento extra', ['--type', 'docs', 'Guia', 'Extra']],
      ['opção desconhecida', ['--type', 'docs', 'Guia', '--extra', 'Texto']],
      ['seletores conflitantes', ['--feat', 'Busca', '--type', 'docs', 'Guia']],
      ['seletor repetido', ['--type', 'docs', 'Guia', '--type', 'chore', 'Rotina']],
      ['descrição repetida', ['--desc', 'A', '--type', 'docs', 'Guia', '--desc', 'B']],
      ['run repetido', ['--run', runA, '--type', 'docs', 'Guia', '--run', runA]],
      ...['fix', 'feat', 'outro', 'constructor'].map(type => [`tipo ${type}`, ['--type', type, 'Guia']]),
    ];
    for (const [scenario, options] of invalid) {
      const result = cli(root, ['new', ...options], { labels: ['documentation', 'enhancement', 'bug', 'chore'] });
      rejected(result, scenario, { nextEffect: ['git', 'switch'] });
      assert.equal(call(result, 'git', 'pull'), undefined, scenario);
    }
  });

  test('AC7.3 rotas legadas preservam prefixos novos literais e rótulos obrigatórios', t => {
    const root = fixture(t);
    const baseline = captureInventory(root);
    writeQuality(root, bootstrap, { id: 'bootstrap', baseline });
    const scenarios = [
      { flag: '--feat', title: 'docs:', prefix: 'feat', label: 'enhancement', branch: branchB, text: 'docs!: guia' },
      { flag: '--bug', title: 'refactor:', prefix: 'bug', label: 'bug', branch: 'fix/42-ajustar', text: 'chore!: rotina' },
    ];
    for (const { flag, title, prefix, label, branch, text } of scenarios) {
      const args = ['new', flag, title];
      const opened = cli(root, args, { number: 42 });
      accepted(opened, `${flag} preserva ${title} no título`);
      const issue = call(opened, 'gh', 'issue', 'create');
      assert.equal(argument(issue, '--title'), `[${prefix}] ${title}`);
      assert.equal(argument(issue, '--label'), label);
      rejected(cli(root, args, { labels: [] }), `rótulo obrigatório ${label}`, {
        nextEffect: ['git', 'switch'], diagnostic: new RegExp(`label '${label}' não existe`, 'i'),
      });

      product(root, 2);
      writeQuality(root, bootstrap, { id: 'bootstrap', baseline, branch, stage: 'delivery' });
      const pr = `${branch.split('/')[0]}: ${text}`;
      delivered(cli(root, ['ship', text], { branch, number: 42 }), { branch, issue: 42, commit: `${pr} (#42)`, pr });
      product(root, 1);
      writeQuality(root, bootstrap, { id: 'bootstrap', baseline });
    }
  });
}
