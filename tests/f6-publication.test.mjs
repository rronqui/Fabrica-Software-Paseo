import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inventory } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { qualityContextDigest } from '../tdd-orchestrator/lib/quality.mjs';
import { validateShipQuality } from '../ship/bin/lib.mjs';
import { decideF6 } from '../ship/lib/f6-decision.mjs';
import { Refusal } from '../ship/lib/f6-github.mjs';
import { delivery, prepareDelivery } from '../ship/lib/f6-publish.mjs';
import { registerShipRun } from './ship-registration.mjs';
import { branchA, call, cli, contextPath, fixture, product, reportPath, snapshot, withTransport, write, writeQuality }
  from './ship-run.test.mjs';

// Synthetic target and examples from interface-contract §14.4.
const repository = 'fixture-owner/fixture-repo';
const url = 'https://git.example/' + repository + '/pull/41';
const baseSha = 'b'.repeat(40), headSha = 'a'.repeat(40);
const review = 'fabrica/review', validation = 'fabrica/validation';
const protection = { summary: { enabled: false, required_status_checks: { contexts: [] } }, full: null };
function rules(...contexts) {
  return [
    { type: 'pull_request', parameters: { required_approving_review_count: 0 } },
    { type: 'required_status_checks', parameters: { strict_required_status_checks_policy: true,
      required_status_checks: [{ context: 'quality', integration_id: 101 }, ...contexts.map(context => ({ context }))] } },
  ];
}
const policy = {
  host: 'git.example', repositoryId: '42', branch: 'refs/heads/main', policyVersion: 1, state: 'active',
  strict: true, requirePullRequest: true, allowAutoMerge: true,
  requiredChecks: [{ name: 'quality', origin: 'app:101' }, { name: review, origin: 'user:202' },
    { name: validation, origin: 'user:202' }],
  previous: { id: 701, name: 'main', target: 'branch', enforcement: 'active', bypass_actors: [],
    conditions: { ref_name: { include: ['refs/heads/main'], exclude: [] } }, rules: rules() },
  additional: [], protection,
};

const qualityDir = '.omp';
const paths = { reportPath: reportPath(qualityDir), contextPath: contextPath(qualityDir) };
function evaluation(root, baseline, branch, changedAttrs) {
  const report = writeQuality(root, qualityDir, { id: 'direct', baseline, branch, stage: 'delivery' });
  const { revision } = report;
  if (changedAttrs) {
    report.changes.push({ path: '.gitattributes', impact: 'none', reason: 'Configurar finais de linha',
      features: [], acceptance: [], tests: [], docs: [] });
    const context_digest = qualityContextDigest(report);
    const file = report.review.evidence.path;
    const original = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    report.review.context_digest = context_digest;
    report.review.evidence = write(root, file, { ...original, context_digest });
    write(root, paths.contextPath, { schema_version: 1, context_digest });
  }
  // The two synthetic security checks run together. Keep their results
  // distinct and give the batch one source and receipt, separate from review.
  const { checks } = report.security;
  const source = write(root, qualityDir + '/checks.txt', checks.map(c => c.id + ' ' + c.status).join('\n'));
  const evidence = write(root, qualityDir + '/checks-receipt.json', {
    revision, context_digest: report.review.context_digest, source,
  });
  for (const check of checks) {
    check.context_digest = report.review.context_digest;
    check.evidence = { ...evidence };
  }
  write(root, paths.reportPath, report);
  const { proofDigest } = validateShipQuality(root, { ...paths, required: true });
  const tree = ({ files }) => Object.fromEntries(Object.entries(files).map(([file, digest]) =>
    [file, { digest, mode: '100644' }]));
  const files = report.changes.map(change => change.path).sort();
  const assignments = ['technical', 'requirements'].map(axis => ({
    assignmentId: 'review-' + axis, role: 'deep-reviewer', axis, files,
  }));
  const returns = assignments.map(({ assignmentId }) => ({ assignmentId, assignment: assignmentId,
    executionId: 'fixture-' + assignmentId, revision, status: 'PASS', findings: [], evidence: 'Private fixture' }));
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: name }]));
  const result = { assignment: 'Validate', revision, status: 'PASS', evidence: 'Private fixture', gates };
  const sourceDigest = createHash('sha256').update(JSON.stringify(result)).digest('hex');
  const current = { result, assignmentId: result.assignment, executionId: 'fixture-validator', phase: 'VALIDATE',
    role: 'validator', valid: true, state: 'completed', revision, output: revision, delta: [], responseDigest: sourceDigest };
  return {
    route: 'direct', promotions: [],
    proven: { host: 'git.example', repositoryId: 42, repository, prNumber: 41, prClass: 'product',
      baseRef: 'main', baseSha, sourceRepository: repository, sourceRef: branch, headSha },
    material: { root, ...paths, report, proofDigest, contextDigest: report.review.context_digest, revision,
      evaluated: { base: tree(baseline), head: tree(inventory(root)) },
      red: { assignment_id: 'SliceRED', revision: baseline.digest, exit_code: 1 },
      green: { assignment_id: 'SliceGREEN', revision, exit_code: 0 } },
    review: { revision, files, authors: [report.review.author], assignments, returns },
    validation: { current, executionId: current.executionId, revision, sourceDigest, gates },
  };
}

function privateDirectory(t, prefix = 'ship-04b-') {
  const privateDir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(privateDir, { recursive: true, force: true }));
  return privateDir;
}

const cleanup = [];
const suite = { after: dispose => cleanup.push(dispose) };
after(() => { for (const dispose of cleanup) dispose(); });
let standardCheckout, mixedBaseCheckout, diskTemplate, productCheckout;

function scenario(t, options = {}) {
  const { existing, quality = 'success', effective = rules(review, validation),
    branch = branchA, ignored = [], direct } = options;
  let checkout;
  if (ignored.length || options.localRule || branch !== branchA || options.baseAttrs || options.headAttrs) {
    checkout = buildCheckout(t, options);
  } else if (options.mixed === 'base') {
    checkout = structuredClone(mixedBaseCheckout ??= buildCheckout(suite, options));
  } else if (options.mixed) {
    checkout = buildCheckout(t, options);
  } else if (options.productOnly) {
    checkout = structuredClone(productCheckout ??= buildCheckout(suite, options));
  } else {
    const template = options.isolated
      ? (diskTemplate ??= buildCheckout(suite, { mixed: 'none', productOnly: true }))
      : (standardCheckout ??= buildCheckout(suite));
    checkout = structuredClone(template);
    if (existing || options.isolated) {
      // Bind the proof to a physical copy before approving any writable checkout.
      checkout.root = checkout.proof.material.root = fs.realpathSync(privateDirectory(t, 'ship run fixture '));
      copyFixture(template.root, checkout.root);
    }
  }
  if (options.registered !== false) registerShipRun(checkout.root, 'direct');
  const privateDir = privateDirectory(t);
  write(privateDir, 'policy.json', policy);
  write(privateDir, 'proof.json', checkout.proof);
  const remote = { previous: policy.previous, rules: effective, baseSha, headSha, quality, session: {} };
  return simulation({ ...checkout, privateDir, remote, ignored, branch, existing, direct });
}

const lf = '* text=auto eol=lf';
function buildCheckout(t, { branch = branchA, mixed, baseAttrs = lf, headAttrs = lf, ignored = [], localRule, productOnly } = {}) {
  // Reconcile reads the delivery proof directly. Only CLI fixtures need the
  // package and Ship config. Skip the planning report that delivery replaces.
  const root = productOnly ? fs.realpathSync(privateDirectory(t, 'p ')) : fixture(t, { legacy: true });
  if (productOnly) {
    write(root, 'tests/answer.test.mjs', '// Acceptance reference for the synthetic product.\n');
    product(root, 1);
  } else {
    write(root, 'ship.config.json', { qualityPolicyVersion: 1, qualityReport: paths.reportPath, qualityContext: paths.contextPath });
  }
  const bytes = files => Object.fromEntries(Object.keys(files).map(file =>
    [file, fs.readFileSync(path.join(root, file), 'utf8')]));
  if (localRule) write(root, '.github/ruleset.json', { rules: rules(review) });
  if (ignored.length) write(root, '.gitignore', ignored.join('\n') + '\n');
  if (ignored.includes('notes.local')) write(root, 'notes.local', 'Synthetic notes');
  if (mixed) write(root, '.gitattributes', baseAttrs + '\n');
  const original = side => {
    if (mixed !== 'both' && mixed !== side) return;
    const text = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
    write(root, 'README.md', text.replace('\n', '\r\n'));
  };
  original('base');
  const baseline = inventory(root);
  const trees = { [baseSha]: bytes(baseline.files) };
  product(root, 2);
  if (mixed) write(root, '.gitattributes', headAttrs + '\n');
  original('head');
  const proof = evaluation(root, baseline, branch, baseAttrs !== headAttrs);
  trees[headSha] = bytes(proof.material.evaluated.head);
  if (mixed) {
    const raw = trees[baseSha]['README.md'];
    if (raw.includes('\r')) proof.material.baseBytes = { 'README.md': Buffer.from(raw).toString('base64') };
    for (const tree of Object.values(trees)) tree['README.md'] = tree['README.md'].replaceAll('\r\n', '\n');
  }
  for (const tree of Object.values(trees)) for (const file of ignored) delete tree[file];
  return { root, proof, trees };
}

function simulation({ root, privateDir, proof, trees, remote, ignored, branch = branchA, existing = false, direct }) {
  const env = { GH_HOST: 'git.example', FABRICA_POLICY: path.join(privateDir, 'policy.json'),
    FABRICA_PROOF: path.join(privateDir, 'proof.json') };
  const args = ['ship', 'Ajustar'];
  if (existing) {
    write(root, '.omp/body.md', 'Mudança sintética');
    args.push('--body-file', '.omp/body.md');
  }
  function run(argv = args) {
    const double = { branch, existing, remote, trees, ignored, number: remote.number };
    const reconcile = argv[0] === 'reconcile';
    if (remote.clock === true || !(reconcile || (direct && !existing && argv[0] === 'ship'))) return cli(root, argv, double, env);
    return withTransport(root, double, env, () => {
      const options = { root, host: env.GH_HOST, repository };
      try {
        const result = reconcile ? delivery({ ...options, url: argv[1], reconcile }) :
          delivery({ ...options, url, branch, prepared: prepareDelivery({ ...options, branch }) });
        return { status: 0, stdout: result.message ?? '', stderr: '' };
      } catch (error) {
        if (!(error instanceof Refusal)) throw error;
        return { status: 1, stdout: '', stderr: error.message };
      }
    });
  }
  return { run, root, privateDir, env, proof, trees, remote, ignored };
}

const writes = calls => calls.filter(args => args.some(arg => arg.endsWith('/statuses/' + headSha)));
const reads = (calls, route) => calls.filter(args => args.some(arg => arg.split('?')[0].endsWith(route)));
function payload(args) {
  if (args.includes('--input')) return JSON.parse(args.at(-1));
  return Object.fromEntries(args.filter((_, i) => ['-f', '-F', '--field', '--raw-field'].includes(args[i - 1]))
    .map(field => field.split(/=(.*)/s, 2)));
}

// Neither expected nor delivered is in FABRICA_PROOF.
function localInput({ proof, trees }) {
  const tree = sha => Object.fromEntries(Object.entries(trees[sha]).map(([file, bytes]) =>
    [file, { mode: '100644', digest: createHash('sha256').update(bytes).digest('hex') }]));
  return { ...proof, expected: { host: 'git.example', repositoryId: 42, repository,
    prNumber: 41, prClass: 'product', baseRef: 'main', baseSha, sourceRepository: repository,
    sourceRef: branchA, headSha }, material: { ...proof.material, delivered: { base: tree(baseSha), head: tree(headSha) } } };
}

// Each attempt creates a fresh transport and reads the durable receipt.
function resume(run, number = 41) {
  const result = run(['reconcile', url.replace(/\d+$/, String(number))]);
  assert.equal(call(result, 'git', 'push'), undefined);
  for (const action of ['create', 'edit', 'ready']) assert.equal(call(result, 'gh', 'pr', action), undefined);
  assert.ok(reads(result.calls, '/pulls/' + number).length, 'reconciliar com o PR atual');
  assert.doesNotMatch(result.stdout + result.stderr, /Private fixture|fixture-validator|ship-04b-|proof\.json/i);
  return result;
}

const successes = session => session.statuses.filter(s => s.state === 'success').reverse().map(s => s.context);
const latestStates = session => [review, validation].map(c => session.statuses.find(s => s.context === c).state);
const pending = /pendent|aguard|pending|inconclus|sem confirma/i;

function consolidate({ proof, privateDir }) {
  const { material } = proof;
  const revisions = [material.report.baseline.digest, '6'.repeat(64), material.revision];
  const commits = [baseSha, 'c'.repeat(40), headSha];
  const target = i => ({ host: 'git.example', repositoryId: 42, repository, prNumber: 39 + i,
    prClass: 'product', baseRef: 'main', baseSha: commits[i], sourceRepository: repository,
    sourceRef: 'feat/step-' + i, headSha: commits[i + 1] });
  proof.route = 'consolidated';
  proof.promotions = [0, 1].map(i => ({
    expected: target(i), proven: target(i),
    handoff: { run_id: 'step-' + i, validator: 'validator-' + i, validation_source_digest: String(i + 7).repeat(64),
      baseline_digest: revisions[i], revision: revisions[i + 1],
      red: { ...material.red, revision: revisions[i] }, green: { ...material.green, revision: revisions[i + 1] } },
  }));
  write(privateDir, 'proof.json', proof);
}

// Fork only the common prefix. Ship creates the receipt and all four statuses.
// Reconciliations share a read-only checkout, never a writable receipt or server.
const approvals = new Map();
const suspensions = new Map();
function approved(t, route) {
  if (route === 'disk' || route === 'disk-read') {
    const setup = scenario(t, { isolated: true });
    return { ...setup, first: resume(setup.run) };
  }
  if (!approvals.has(route)) {
    const { run, ...state } = scenario(suite, { productOnly: route !== 'ship', mixed: route === 'mixed-base' ? 'base' : undefined });
    if (route === 'consolidated') consolidate(state);
    if (route === 'annotated') {
      state.proof.proven.note = 'informativa';
      write(state.privateDir, 'proof.json', state.proof);
    }
    state.remote.draft = route === 'draft';
    const first = route === 'ship' ? run() : resume(run);
    approvals.set(route, { state, first });
  }
  return forkApproval(t, approvals.get(route));
}

const fixtureFiles = new Map();
function copyFixture(source, destination) {
  // Capture the immutable prefix once. Write independent files, never links.
  if (!fixtureFiles.has(source)) fixtureFiles.set(source, snapshot(source, bytes => bytes));
  for (const [relative, bytes] of fixtureFiles.get(source)) {
    if (relative.split(path.sep)[0] === '.factory') continue; // Reopen for the new physical root.
    const file = path.join(destination, relative);
    if (bytes === null) fs.mkdirSync(file);
    else fs.writeFileSync(file, bytes);
  }
}

function forkApproval(t, prefix) {
  const { state, first } = prefix;
  const copy = structuredClone(state);
  copy.privateDir = privateDirectory(t);
  copyFixture(state.privateDir, copy.privateDir);
  return { ...simulation(copy), first };
}

function receiptPath(privateDir) {
  const dir = path.join(privateDir, 'policy.json.ship');
  const file = fs.readdirSync(dir).find(name => name.endsWith('.json'));
  return path.join(dir, file);
}

function receipt(privateDir) {
  return JSON.parse(fs.readFileSync(receiptPath(privateDir), 'utf8'));
}

function revoke({ proof, privateDir }) {
  proof.review.returns[0].findings.push({ priority: 1, title: 'Resultado incorreto', body: 'Revisão revogada.',
    confidence: 1, file_path: 'src/answer.mjs', line_start: 1, line_end: 1 });
  write(privateDir, 'proof.json', proof);
}

function approvedDraft(t) {
  const setup = approved(t, 'draft');
  const draft = setup.first;
  assert.equal(draft.status, 0, draft.stderr);
  assert.deepEqual(successes(setup.remote.session), [review, validation]);
  setup.remote.draft = false;
  return setup;
}

function refused(result, reason) {
  assert.ok(!result.calls.some(args => args[2] === 'merge' && args.includes('--auto')), reason);
  assert.deepEqual(writes(result.calls), [], reason);
  assert.equal(result.status, 1, reason);
}

function loseValidation({ proof, privateDir }) {
  delete proof.validation;
  write(privateDir, 'proof.json', proof);
}

function loseMaterial({ proof, privateDir }) {
  delete proof.material;
  write(privateDir, 'proof.json', proof);
}

function failReceiptOnce(t, privateDir, matches, onFailure, afterReplace = false) {
  const file = receiptPath(privateDir);
  const rename = fs.renameSync;
  const fault = { count: 0 };
  t.after(() => {
    fs.renameSync = rename;
    syncBuiltinESMExports();
  });
  fs.renameSync = (from, to) => {
    if (!fault.count && to === file) {
      const next = JSON.parse(fs.readFileSync(from, 'utf8'));
      const prior = receipt(privateDir);
      if (matches(next, prior)) {
        fault.count++;
        fault.prior = prior;
        fault.next = next;
        fs.renameSync = rename;
        syncBuiltinESMExports();
        onFailure?.();
        if (afterReplace) rename(from, to);
        throw Object.assign(new Error('Falha pontual ao salvar o recibo'), { code: 'EIO' });
      }
    }
    return rename(from, to);
  };
  syncBuiltinESMExports();
  return fault;
}

const reopened = [{ id: 71, event: 'closed' }, { id: 72, event: 'reopened' }];

// Reuse the fixtures in the suspension suite without registering publication tests twice.
export {
  repository, url, baseSha, headSha, review, validation, suite, scenario, writes, reads, payload, localInput,
  resume, successes, latestStates, pending, consolidate, suspensions, approved, forkApproval, receipt, revoke,
  approvedDraft, refused, loseValidation, loseMaterial, failReceiptOnce, reopened,
};

if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  test('0142 · a prova privada de outra demanda registrada não libera push', t => {
    const { root, proof, privateDir, run } = scenario(t, { mixed: 'none' });
    registerShipRun(root, 'outra');
    proof.material.report.context.run_id = 'outra';
    write(privateDir, 'proof.json', proof);
    const result = run();
    assert.equal(call(result, 'git', 'push'), undefined);
    assert.match(result.stderr, /registro/i);
  });

  test('0142 · F6 de produto exige registro antes do push e na reconciliação direta', t => {
    const { run } = scenario(t, { mixed: 'none', registered: false });
    const initial = run();
    refused(initial, 'sem registro de produto');
    assert.match(initial.stderr, /registro/i);
    assert.equal(call(initial, 'git', 'add'), undefined);
    assert.equal(call(initial, 'git', 'push'), undefined);
    const result = resume(run);
    refused(result, 'reconcile sem registro');
    assert.match(result.stderr, /registro/i);
  });

  for (const existing of [false, true]) {
    const route = existing ? 'existente com --body-file' : 'novo';
    test('AC6.1/2/3 PR ' + route + ' só pede merge após o par, três sucessos e releitura', t => {
      const { run, proof, trees, remote, first } = existing ? scenario(t, { existing }) : approved(t, 'ship');
      if (existing) remote.protection = { summary: { enabled: false, required_status_checks: { contexts: [], checks: [] } } };
      const decision = decideF6(localInput({ proof, trees }));
      assert.equal(decision.eligible, true, decision.reason);
      const result = first ?? run();
      if (existing) {
        assert.ok(call(result, 'gh', 'pr', 'view', url, '--json', 'body'));
        assert.equal(call(result, 'git', 'push'), undefined);
        assert.equal(call(result, 'gh', 'pr', 'create'), undefined);
      } else {
        assert.ok(call(result, 'git', 'push'));
        assert.ok(call(result, 'gh', 'pr', 'create'));
      }
      const merge = call(result, 'gh', 'pr', 'merge');
      assert.ok(merge, 'O produto elegível deve chegar ao pedido de merge: ' + result.stderr);
      const before = result.calls.slice(0, result.calls.indexOf(merge));
      const posts = writes(before);
      assert.equal(posts.length, 4, 'PR ' + route + ': esperados dois pending e dois success antes de gh pr merge');
      const statuses = posts.map(payload);
      assert.deepEqual(statuses.slice(0, 2).map(s => [s.context, s.state]).sort(), [[review, 'pending'], [validation, 'pending']]);
      assert.deepEqual(statuses.slice(2).map(s => [s.context, s.state]), [[review, 'success'], [validation, 'success']]);
      assert.ok(reads(before.slice(before.indexOf(posts[1]) + 1, before.indexOf(posts[2])),
        '/commits/' + headSha + '/statuses').length, 'confirmar ambos os pending antes do primeiro success');
      for (const status of statuses) {
        assert.deepEqual(Object.keys(status).sort(), ['context', 'description', 'state']);
        assert.match(status.description, /\S/);
        assert.doesNotMatch(status.description, /fixture|private|\.omp|quality\.json|https?:/i);
      }
      const afterPair = before.slice(before.indexOf(posts.at(-1)) + 1);
      for (const endpoint of ['/commits/' + headSha + '/statuses', '/commits/' + headSha + '/check-runs']) {
        assert.ok(reads(afterPair, endpoint).length >= 2, 'conferir e reler ' + endpoint);
      }
      for (const endpoint of ['/pulls/41', '/rules/branches/main', '/rulesets/' + policy.previous.id, '/branches/main']) {
        assert.ok(reads(afterPair, endpoint).length, 'reler ' + endpoint);
      }
      assert.deepEqual(merge, ['gh', 'pr', 'merge', url, '--auto', '--squash', '--match-head-commit', headSha]);
      assert.match(result.stdout + result.stderr, /pendent|aguard|pending/i);
    });
  }

  for (const latency of [0, 20_000]) {
    test('AC6.4 quality expira em dez minutos e retoma sem republicar o par · primeira leitura ' + latency + ' ms', t => {
      const { run, remote } = latency ? approvedDraft(t) : scenario(t);
      remote.quality = 'in_progress';
      remote.clock = latency ? 'sync' : true;
      remote.firstLatency = latency;
      const first = latency ? resume(run) : run();
      assert.equal(call(first, 'gh', 'pr', 'merge'), undefined, 'merge prematuro durante a espera pelo CI');
      assert.deepEqual(successes(remote.session), [review, validation]);
      assert.equal(remote.session.delayed, true);
      assert.equal(remote.session.elapsed, 600_000, 'prazo único de dez minutos para toda a tentativa');
      assert.ok(reads(first.calls, '/commits/' + headSha + '/check-runs').length >= 2);
      assert.match(first.stdout + first.stderr, pending);
      remote.quality = 'success';
      const retry = resume(run);
      assert.deepEqual(writes(retry.calls), []);
      assert.ok(call(retry, 'gh', 'pr', 'merge', url, '--auto', '--squash', '--match-head-commit', headSha));
    });
  }

  test('AC6.4 após perder a resposta do primeiro success, a retomada completa só a validação pendente', t => {
    const { run, remote, privateDir } = scenario(t, { existing: true });
    const before = snapshot(privateDir);
    remote.loseResponse = true;
    const first = run();
    assert.equal(call(first, 'gh', 'pr', 'merge'), undefined, 'merge prematuro sem confirmação dos dois status');
    assert.deepEqual(successes(remote.session), [review]);
    assert.equal(writes(first.calls).length, 3, 'não repetir a escrita sem confirmação');
    assert.equal(remote.session.statuses.find(s => s.context === validation).state, 'pending');
    assert.notDeepEqual(snapshot(privateDir), before, 'preservar o recibo fora do checkout');
    remote.loseResponse = false;
    const retry = resume(run);
    const posts = writes(retry.calls);
    assert.deepEqual(posts.map(payload).map(s => [s.context, s.state]), [[validation, 'success']]);
    const beforePost = retry.calls.slice(0, retry.calls.indexOf(posts[0]));
    for (const endpoint of ['/pulls/41', '/commits/' + headSha + '/statuses', '/rules/branches/main']) {
      assert.ok(reads(beforePost, endpoint).length, 'reler antes de completar o par: ' + endpoint);
    }
    assert.deepEqual(successes(remote.session), [review, validation]);
    assert.ok(call(retry, 'gh', 'pr', 'merge', url, '--auto', '--squash', '--match-head-commit', headSha));
    const armed = resume(run);
    assert.deepEqual(writes(armed.calls), []);
    assert.equal(call(armed, 'gh', 'pr', 'merge'), undefined, 'acompanhar o próprio pedido sem reenviar');
    assert.match(armed.stdout + armed.stderr, pending);
  });

  test('AC6.4 base muda após os três sucessos e antes do pedido', t => {
    const { run, remote } = scenario(t, { direct: true });
    remote.moveBase = 'd'.repeat(40);
    const result = run();
    assert.equal(call(result, 'gh', 'pr', 'merge'), undefined, 'merge prematuro sem reconferir a base');
    assert.equal(remote.session.changedBase, remote.moveBase, 'o servidor mudou a base ao devolver quality verde');
    assert.deepEqual(successes(remote.session), [review, validation]);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /base|diverg|mud|reavalia/i);
  });

  function interruptPolicyCheck(t, stage, onLockRead) {
    const setup = approved(t, 'ship');
    const { privateDir, env, run, remote } = setup;
    revoke(setup);
    const beforePost = stage === 'retirada';
    const { lstatSync } = fs;
    let blocked = false, rereads = 0;
    remote.pullResponse = pr => {
      if (blocked) rereads++;
      return pr;
    };
    // Simulate a policy lock for just the selected check. In particular,
    // the independent disarm must still run after a blocked withdrawal.
    fs.lstatSync = (file, ...args) => {
      if (!blocked && file === env.FABRICA_POLICY + '.lock') {
        const { revoked, actions } = receipt(privateDir);
        const last = actions.at(-1);
        if (revoked && (beforePost ? last.operation === 'merge' :
          stage === 'desarme' ? last.state === 'failure' && last.confirmed : last.operation === 'disable')) {
          blocked = true;
          if (onLockRead) return onLockRead();
          return lstatSync(env.FABRICA_POLICY);
        }
      }
      return lstatSync(file, ...args);
    };
    syncBuiltinESMExports();
    let result;
    try { result = resume(run); }
    finally {
      fs.lstatSync = lstatSync;
      syncBuiltinESMExports();
    }
    const current = receipt(privateDir);
    assert.equal(blocked, true, stage);
    return { result, current, remote, rereads, beforePost };
  }

  function policyConflict(t, stage) {
    const { result, current, remote, rereads, beforePost } = interruptPolicyCheck(t, stage);
    assert.equal(rereads, 1, stage);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.ok(!result.stderr.includes(current.ref));
    assert.doesNotMatch(result.stderr, /reserva de publicação|policy\.json|EIO|Error|Escrita sem confirmação/i);
    assert.deepEqual(writes(result.calls).map(payload), beforePost ? [] :
      [{ context: review, state: 'failure', description: current.ref }]);
    assert.deepEqual(latestStates(remote.session), [beforePost ? 'success' : 'failure', 'success']);
    assert.equal(remote.session.armed, !beforePost);
    if (beforePost) assertSingleDisarm(result);
    else {
      assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
      const withdrawn = current.actions.findLast(a => a.context === review);
      assert.equal(withdrawn.confirmed, true);
      assert.equal(withdrawn.id, remote.session.statuses.find(s => s.context === review).id);
    }
    assert.deepEqual(result.stderr.match(/E_QUALITY:rejected:review|reserva ou mudança de política|Retirada pendente\.|Desarme pendente\./g),
      ['E_QUALITY:rejected:review', 'reserva ou mudança de política', beforePost ? 'Retirada pendente.' : 'Desarme pendente.'], stage);
  }

  test('Q75.1 AC6.4/7 · EIO na trava e troca de conta após revogação impedem retirada e desarme', t => {
    const { result, current, remote } = interruptPolicyCheck(t, 'retirada', () => {
      // withTransport restores the simulated transport when reconcile returns.
      const { execFileSync } = childProcess;
      childProcess.execFileSync = (command, args, options) => {
        const response = execFileSync(command, args, options);
        return command === 'gh' && args[0] === 'api' && args[1] === 'user'
          ? JSON.stringify({ ...JSON.parse(response), id: 909 }) : response;
      };
      syncBuiltinESMExports();
      throw Object.assign(new Error('Private fixture'), { code: 'EIO' });
    });
    assert.equal(current.user, 202);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /E_QUALITY:rejected:review.*Retirada pendente\./s);
    assert.doesNotMatch(result.stderr, /EIO|reserva ou mudança de política|policy\.json/i);
    assert.deepEqual(writes(result.calls), []);
    assert.deepEqual(latestStates(remote.session), ['success', 'success']);
    assert.equal(result.calls.filter(args => args.includes('--disable-auto')).length, 0);
    assert.equal(remote.session.armed, true);
  });

  test('Q99.7 AC6.4 · produto de volta a pronto mantém o aviso de desarme em repetição e falha de limpeza', t => {
    const { run, remote, privateDir, first } = approved(t, 'scheduled');
    assert.ok(call(first, 'gh', 'pr', 'merge', url, '--auto'));
    const prior = receipt(privateDir);
    assert.ok(prior.merge && prior.armed && prior.proof.eligible && !prior.suspended);
    remote.draft = true;
    remote.ignoreDisable = true;
    const draft = resume(run);
    refused(draft, 'rascunho');
    assertSingleDisarm(draft);
    assert.match(draft.stderr, /Desarme pendente\./);
    assert.equal(remote.session.armed, true);
    const { actions } = receipt(privateDir);
    assert.deepEqual(actions.filter(a => a.operation === 'disable').map(a => !!a.confirmed), [false]);

    remote.draft = false;
    const warnings = [];
    function check(result, cleanup) {
      const { status, stdout, stderr, calls } = result;
      assert.equal(status, cleanup ? 1 : 0);
      assert.equal(cleanup ? stdout : stderr, '');
      const message = cleanup ? stderr : stdout;
      assert.equal(message.split('Confirmação pendente. Retome com reconcile.').length - 1, 1);
      assert.doesNotMatch(message, /Pedido anterior desarmado|Leitura inconclusiva|Retirada pendente|EIO/i);
      if (cleanup) assert.match(stderr, /Falha ao liberar a reserva de publicação\./);
      assert.deepEqual(calls.filter(args => args.includes('POST') || args[2] === 'merge'), []);
      assert.deepEqual(writes(calls), []);
      assert.equal(remote.session.armed, true);
      assert.deepEqual(latestStates(remote.session), ['success', 'success']);
      const current = receipt(privateDir);
      assert.deepEqual(current.actions, actions);
      assert.deepEqual(current.proof, prior.proof);
      assert.ok(current.merge && current.armed && !current.suspended);
      warnings.push(message.split('Desarme pendente.').length - 1);
    }
    check(resume(run), false);
    check(resume(run), false);
    const lock = receiptPath(privateDir) + '.lock';
    const { unlinkSync } = fs;
    try {
      fs.unlinkSync = (name, ...args) => {
        if (name === lock) throw Object.assign(Error('Private fixture'), { code: 'EIO' });
        return unlinkSync(name, ...args);
      };
      syncBuiltinESMExports();
      check(resume(run), true);
    } finally {
      fs.unlinkSync = unlinkSync;
      syncBuiltinESMExports();
    }
    assert.deepEqual(warnings, [1, 1, 1], 'Desarme pendente. em retorno, repetição e limpeza');
  });

  for (const [name, head, active, confirmed] of [
    ['mesmo destino sem pedido', {}, false, true],
    ['pedido ainda ativo', {}, true, false],
    ['outro SHA de origem', { sha: 'c'.repeat(40) }, false, false],
    ['outra referência de origem', { ref: 'feat/41-outra' }, false, false],
  ]) {
    test('Q99.1 AC6.4 · desarme de produto na releitura com ' + name, t => {
      const { run, remote, privateDir } = scenario(t);
      remote.session.armed = true;
      remote.ignoreDisable = active;
      remote.pullResponse = pr => pr.auto_merge ? pr : { ...pr, head: { ...pr.head, ...head } };
      const result = resume(run);
      refused(result, name);
      assertSingleDisarm(result);
      assert.equal(result.stdout, '');
      assert.equal(remote.session.armed, active);
      assert.deepEqual(remote.session.statuses, []);
      const actions = receipt(privateDir).actions.filter(a => a.operation === 'disable');
      assert.deepEqual({
        confirmed: actions.map(a => a.confirmed === true),
        warnings: result.stderr.match(/Pedido anterior desarmado|Desarme pendente\./g),
      }, { confirmed: [confirmed], warnings: [confirmed ? 'Pedido anterior desarmado' : 'Desarme pendente.'] });
    });
  }

  test('Q99.1 AC6.4 · recuperar desarme pendente em outra chamada exige a mesma referência de origem', t => {
    for (const ref of [branchA, 'feat/41-outra']) {
      const { run, remote, privateDir } = scenario(t);
      remote.session.armed = true;
      remote.pullResponse = pr => {
        if (pr.auto_merge === null) throw Error('Releitura indisponível');
        return pr;
      };
      const first = resume(run);
      refused(first, ref);
      assertSingleDisarm(first);
      assert.match(first.stderr, /Desarme pendente\./);
      assert.equal(remote.session.armed, false);
      const attempt = receipt(privateDir);
      assert.deepEqual(attempt.actions.map(a => [a.operation, a.confirmed === true]), [['disable', false]]);

      remote.pullResponse = pr => ({ ...pr, head: { ...pr.head, ref } });
      const retry = resume(run);
      assert.equal(retry.calls.filter(args => args.includes('--disable-auto')).length, 0);
      const current = receipt(privateDir);
      if (ref === branchA) {
        assert.equal(retry.status, 0, retry.stderr);
        assert.equal(current.previous.ref, attempt.ref);
        assert.equal(current.previous.actions[0].confirmed, true);
        assert.equal(writes(retry.calls).length, 4);
        assert.equal(remote.session.armed, true);
      } else {
        refused(retry, ref);
        assert.equal(remote.session.armed, false);
        assert.deepEqual(remote.session.statuses, []);
        assert.equal(current.ref, attempt.ref);
        assert.deepEqual(current.actions.map(a => [a.operation, a.confirmed === true]), [['disable', false]]);
        assert.match(retry.stderr, /Desarme pendente\./);
        assert.doesNotMatch(retry.stderr, /Pedido anterior desarmado/);
      }
    }
  });

  for (const failure of [null, 'status', 'disable', 'checks', 'lost']) {
    const outcome = failure ? 'com falha em ' + failure : 'com confirmação das duas ações';
    test('AC6.4 P1 posterior exige retirada e desarme ' + outcome, t => {
      const { run, remote, privateDir, proof, first } = approved(t, 'ship');
      assert.ok(call(first, 'gh', 'pr', 'merge', url, '--auto'));
      assert.deepEqual(successes(remote.session), [review, validation], 'pedido armado sem as duas aprovações');
      revoke({ proof, privateDir });
      remote.failChecks = failure === 'checks';
      remote.failWithdrawal = failure;
      const retry = resume(run);
      const posts = writes(retry.calls);
      const withdrawal = posts.find(args => payload(args).context === review && payload(args).state === 'failure');
      assert.ok(withdrawal, 'P1 com histórico atribuível exige POST de failure mesmo sem check-runs');
      assert.equal(payload(withdrawal).description, receipt(privateDir).ref);
      assert.ok(!posts.some(args => payload(args).state === 'success'));
      const merges = retry.calls.filter(args => args[0] === 'gh' && args[1] === 'pr' && args[2] === 'merge');
      const disable = merges.find(args => args.includes('--disable-auto'));
      assert.ok(disable);
      assert.ok(!merges.some(args => args.includes('--auto')));
      const after = effect => retry.calls.slice(retry.calls.indexOf(effect) + 1);
      assert.ok(reads(after(withdrawal), '/commits/' + headSha + '/statuses').length, 'conferir a retirada');
      assert.ok(reads(after(disable), '/pulls/41').length, 'conferir o desarme');
      assert.equal(remote.session.armed, failure === 'disable');
      assert.equal(remote.session.statuses.find(s => s.context === review).state, failure === 'status' ? 'success' : 'failure');
      assert.equal(posts.filter(args => payload(args).state === 'failure').length, 1);
      if (failure === 'disable') {
        assert.equal(retry.status, 1);
        assertSingleDisarm(retry);
        assert.ok(retry.calls.indexOf(withdrawal) < retry.calls.indexOf(disable));
        const confirmed = receipt(privateDir).actions.findLast(a => a.context === review);
        assert.equal(confirmed.confirmed, true);
        assert.equal(confirmed.id, remote.session.statuses.find(s => s.context === review).id);
      } else if (failure && failure !== 'checks') assert.match(retry.stdout + retry.stderr, pending);
      else assert.equal(retry.status, 1, 'a prova revogada continua bloqueando a entrega');
      if (!failure) return policyConflict(t, 'reconferência do desarme');
      remote.failWithdrawal = null;
      remote.failChecks = false;
      const recovered = resume(run);
      const expected = failure === 'status' ? [payload(withdrawal)] : [];
      const retried = writes(recovered.calls);
      assert.deepEqual(retried.map(payload), expected, 'concluir só a retirada comprovadamente ausente');
      const before = retried.length ? recovered.calls.slice(0, recovered.calls.indexOf(retried[0])) : recovered.calls;
      assert.ok(reads(before, '/commits/' + headSha + '/statuses').some(args => args.includes('--paginate')));
      assert.deepEqual(recovered.calls.filter(args => args[1] === 'pr' && args[2] === 'merge'),
        failure === 'disable' ? [disable] : []);
      assert.equal(remote.session.armed, false);
      const failures = remote.session.statuses.filter(s => s.state === 'failure');
      assert.equal(failures.length, 1);
      const action = receipt(privateDir).actions.findLast(a => a.context === review);
      assert.equal(action.confirmed, true);
      assert.equal(action.id, failures[0].id);
      assert.equal(recovered.status, 1);
      if (failure === 'disable') {
        assert.doesNotMatch(retry.stderr, /Retirada pendente\./);
        assert.deepEqual(retry.stderr.match(/E_QUALITY:rejected:review|Desarme pendente\./g),
          ['E_QUALITY:rejected:review', 'Desarme pendente.']);
        policyConflict(t, 'desarme');
      }
      if (failure === 'status') policyConflict(t, 'retirada');
    });
  }

  function interruptedReview(t) {
    if (!suspensions.has('review')) {
      const setup = approved(suite, 'ship');
      const { run, first, ...state } = setup;
      assert.ok(call(first, 'gh', 'pr', 'merge'));
      revoke(setup);
      state.remote.failWithdrawal = 'status';
      assert.equal(payload(writes(resume(run).calls)[0]).state, 'failure');
      state.remote.failWithdrawal = null;
      suspensions.set('review', { state, first });
    }
    return forkApproval(t, suspensions.get('review'));
  }

  for (const change of ['creator', 'description', 'id']) {
    test('AC6.4 retirada interrompida não sobrescreve sucesso com outro ' + change, t => {
      const { run, remote } = interruptedReview(t);
      const latest = remote.session.statuses.find(s => s.context === review);
      latest[change] = { creator: { id: 303 }, description: 'other', id: 900 }[change];
      const retry = resume(run);
      assert.equal(retry.status, 1);
      assert.deepEqual(writes(retry.calls), []);
      assert.equal(call(retry, 'gh', 'pr', 'merge'), undefined);
      assert.match(retry.stderr, /pendent|diverg|reconcili/i);
    });
  }

  function unconfigured({ env }) {
    delete env.FABRICA_POLICY;
    delete env.FABRICA_PROOF;
  }

  function absentPolicy({ privateDir, env }) {
    delete env.FABRICA_PROOF;
    env.FABRICA_POLICY = path.join(privateDir, 'absent');
  }

  const association = { number: 41, base: { sha: baseSha }, head: { sha: headSha } };
  for (const [name, links, check] of [
    ['ausente', null], ['vazio', []], ['ambíguo', [association, { ...association, number: 42 }]],
    ['outro PR', [{ ...association, number: 42 }]], ['outra base', [{ ...association, base: { sha: headSha } }]],
    ['outra ponta', [{ ...association, head: { sha: baseSha } }]],
    ['lista sem quality', undefined, { checkName: 'lint' }],
    ['quality na ponta e Quality de outro emissor', undefined, { secondCheck: { [headSha]: 'Quality' } }],
    ['quality skipped', undefined, { quality: 'skipped' }],
    ['quality com conclusão desconhecida', undefined, { quality: 'unknown' }],
  ]) {
    test('AC6.1 ' + (check ? name : 'quality com vínculo ' + name) + ' não libera merge', t => {
      const { remote, run } = approvedDraft(t);
      if (check) Object.assign(remote, check, { clock: 'sync' });
      else remote.links = links;
      const result = resume(run);
      assert.ok(reads(result.calls, '/commits/' + headSha + '/check-runs').length);
      assert.equal(call(result, 'gh', 'pr', 'merge'), undefined, name);
      assert.equal(result.status, 1);
      if (check) {
        assert.match(result.stderr, /quality/i);
        assert.equal(remote.session.elapsed, 0, 'bloqueio prevalece sobre espera');
      }
    });
  }

  for (const [name, options, adjust] of [
    ['AC6.1 quality neutral', { quality: 'neutral' }],
    ['AC6.2/4 ponta comprovada divergente', { existing: true }, ({ privateDir, proof }) => {
      proof.proven.headSha = 'c'.repeat(40);
      write(privateDir, 'proof.json', proof);
    }],
    ['AC6.2 blob enviado divergente', {}, ({ trees }) => { trees[headSha]['README.md'] += 'Extra'; }],
    ['AC6.5 regra de validação removida', { effective: rules(review) }],
    ['AC6.5 controle clássico inesperado', {}, ({ remote }) => {
      remote.protection = { summary: { enabled: false, required_status_checks: {
        contexts: [], checks: [{ context: 'audit', app_id: 808 }] } } };
    }],
    ['AC6.5 emissor divergente prevalece sobre quality em curso', { quality: 'in_progress' }, ({ remote }) => {
      remote.clock = true;
      remote.session.statuses = [{ id: 400, context: review, state: 'success', creator: { id: 303 }, description: 'opaque' }];
    }],
    ['AC6.5 adesão remota sem registro', {}, unconfigured],
    ['AC6.5 leitura inconclusiva sem registro', { effective: null }, unconfigured],
    ['AC6.5 reserva sem registro', { effective: rules() }, setup => {
      absentPolicy(setup);
      write(setup.privateDir, 'absent.lock', 'reserved');
    }],
    ['AC6.5 indício local isolado', { effective: rules(), localRule: true }, absentPolicy],
  ]) {
    test(name + ' impede o pedido de merge', t => {
      const setup = scenario(t, { ...options, direct: true });
      adjust?.(setup);
      if (options.quality === 'neutral') setup.remote.clock = 'sync';
      const result = setup.run();
      assert.equal(call(result, 'gh', 'pr', 'merge'), undefined, name + ': merge prematuro');
      assert.equal(result.status, 1);
      assert.match(result.stderr, /\S/);
      if (options.quality === 'neutral') {
        assert.ok(reads(result.calls, '/commits/' + headSha + '/check-runs').length);
        assert.match(result.stderr, /quality/i);
      }
      if (name.includes('reserva')) assert.match(result.stderr, /reserva/i);
      if (name.includes('indício')) assert.match(result.stderr, /indício de adesão/i);
      if (name.startsWith('AC6.5')) assert.deepEqual(writes(result.calls), []);
      if (setup.remote.clock) assert.equal(setup.remote.session.elapsed, 0, 'bloqueio prevalece sobre espera');
      if (name.startsWith('AC6.2')) assert.equal(writes(result.calls).some(args => payload(args).state === 'success'), false);
    });
  }

  for (const [name, configure] of [['sem configuração', unconfigured], ['sem registro nem reserva', absentPolicy]]) {
    test('AC6.5/7 ' + name + ' só preserva o legado após consultar a proteção efetiva', t => {
      const setup = scenario(t, { effective: rules() });
      configure(setup);
      const result = setup.run();
      assert.equal(result.status, 0, result.stderr);
      const merge = call(result, 'gh', 'pr', 'merge', url, '--auto', '--squash');
      assert.ok(merge);
      assert.deepEqual(writes(result.calls), []);
      assert.ok(reads(result.calls.slice(0, result.calls.indexOf(merge)), '/rules/branches/main').length,
        'entrega legada sem consultar a proteção efetiva antes de gh pr merge');
      if (configure === unconfigured) refused(resume(setup.run), 'reconcile sem adesão');
    });
  }

  test('AC6.7 plan não consulta o servidor nem altera a prova ou o produto', t => {
    const { root, run, privateDir } = scenario(t);
    const before = [snapshot(root), snapshot(privateDir)];
    const result = run(['plan', '--target', 'main', '--report', paths.reportPath, '--context', paths.contextPath]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).dry_run, true);
    assert.deepEqual(result.calls, []);
    assert.deepEqual([snapshot(root), snapshot(privateDir)], before);
  });

  test('AC6.4 compartilhamento apenas na segunda página continua invalidando o par após fechamento', t => {
    const { run, remote, privateDir } = approvedDraft(t);
    remote.shared = true;
    const shared = resume(run);
    assert.ok(reads(shared.calls, '/pulls').some(args => args.includes('--paginate')));
    refused(shared, 'ponta compartilhada');
    const previous = receipt(privateDir);
    remote.shared = false;
    refused(resume(run), 'fechar o segundo PR não restaura a aprovação');
    assert.equal(previous.suspended, true);
    assert.equal(receipt(privateDir).ref, previous.ref);

    for (const beforePost of [false, true]) {
      const armed = approved(t, 'ship');
      assert.equal(armed.remote.session.armed, true);
      if (beforePost) revoke(armed);
      armed.remote.shared = !beforePost;
      let failures = 0;
      armed.remote.pullResponse = (pr, index) => {
        if (index === 3) armed.remote.shared = true;
        if (pr.auto_merge) return pr;
        failures++;
        throw Error('Private fixture');
      };
      const attempt = resume(armed.run);
      refused(attempt, 'compartilhamento com releitura indisponível');
      assert.equal(failures, 1);
      assertSingleDisarm(attempt);
      const current = receipt(armed.privateDir);
      assert.equal(current.suspension, null);
      assert.ok(!(attempt.stdout + attempt.stderr).includes(current.ref));
      if (beforePost) {
        assert.deepEqual(current.withdrawal, [review]);
        assert.deepEqual(latestStates(armed.remote.session), ['success', 'success']);
        assert.deepEqual(attempt.stderr.match(/E_QUALITY:rejected:review|ponta compartilhada, reavaliar|Retirada pendente\.|Desarme pendente\./g),
          ['E_QUALITY:rejected:review', 'ponta compartilhada, reavaliar', 'Retirada pendente.', 'Desarme pendente.']);
      } else {
        assert.doesNotMatch(attempt.stderr, /Retirada pendente\./);
        assert.match(attempt.stderr, /ponta compartilhada, reavaliar/);
        assert.match(attempt.stderr, /Desarme pendente\./);
      }
    }

    const fresh = scenario(t, { productOnly: true });
    fresh.remote.shared = true;
    const dir = fresh.env.FABRICA_POLICY + '.ship';
    let preserved;
    fresh.remote.pullResponse = (pr, index) => {
      // The second pull follows the initial check and precedes suspension.
      if (index === 2) {
        const lock = fs.readdirSync(dir).find(name => name.endsWith('.json.lock'));
        preserved = foreignDirectory(path.join(dir, lock.slice(0, -5)));
      }
      return pr;
    };
    const conflict = resume(fresh.run);
    refused(conflict, 'diretório após ausência comprovada');
    assert.equal(call(conflict, 'gh', 'pr', 'merge'), undefined);
    assert.ok(preserved);
    preserved();
    assert.deepEqual(fs.readdirSync(dir), [path.basename(receiptPath(fresh.privateDir))]);
    assert.deepEqual(conflict.stderr.match(/ponta compartilhada, reavaliar|recibo divergente|recibo privado inválido/g),
      ['ponta compartilhada, reavaliar', 'recibo divergente']);
  });

  function assertSingleDisarm(result) {
    const disable = call(result, 'gh', 'pr', 'merge', url, '--disable-auto');
    assert.ok(disable);
    assert.deepEqual(result.calls.filter(args => args[1] === 'pr' && args[2] === 'merge'), [disable]);
    assert.equal(reads(result.calls.slice(result.calls.indexOf(disable) + 1), '/pulls/41').length, 1);
  }

  test('Q60 1c AC6.4 e AC6.7 primeira negativa sem bytes interrompe os POSTs mesmo com histórico confirmado', t => {
    const setup = scenario(t);
    const { run, remote, privateDir, proof } = setup;
    // Reprovar ambos para que haja uma segunda publicação a interromper.
    const v = proof.validation;
    v.current.result.status = 'FAIL';
    v.sourceDigest = v.current.responseDigest = createHash('sha256').update(JSON.stringify(v.current.result)).digest('hex');
    revoke(setup);
    remote.postResponse = (status, index) => index === 1 ? undefined : status;
    const result = resume(run);
    const current = receipt(privateDir);
    const action = current.actions.find(a => a.context === review);
    assert.equal(result.status, 1);
    assert.equal(action.confirmed, true);
    assert.equal(action.id, remote.session.statuses.find(s => s.context === review).id);
    assert.match(result.stderr, /Retirada pendente\./);
    assert.deepEqual(writes(result.calls).map(payload), [{ context: review, state: 'failure', description: current.ref }]);
  });

  function foreignDirectory(file) {
    fs.mkdirSync(file);
    const marker = path.join(file, 'outro');
    fs.writeFileSync(marker, 'Private fixture', { flag: 'wx' });
    return () => {
      assert.ok(fs.lstatSync(file).isDirectory());
      assert.deepEqual(fs.readdirSync(file), ['outro']);
      assert.equal(fs.readFileSync(marker, 'utf8'), 'Private fixture');
    };
  }

  function replaceImage(privateDir, lostLock, directory = false) {
    const file = receiptPath(privateDir);
    const target = lostLock ? file + '.lock' : file;
    const original = fs.readFileSync(file, 'utf8');
    const prior = JSON.parse(original);
    if (directory) {
      fs.unlinkSync(file);
      const preserved = foreignDirectory(file);
      return () => {
        preserved();
        return prior;
      };
    }
    const concurrent = JSON.stringify(lostLock ? { pid: process.pid, token: 'Private fixture' } : { ...prior, at: prior.at + 1 });
    fs.writeFileSync(target, concurrent);
    return () => {
      assert.ok(fs.readFileSync(target, 'utf8') === concurrent, 'imagem alheia sobrescrita');
      if (lostLock) assert.ok(fs.readFileSync(file, 'utf8') === original);
      return prior;
    };
  }

  function watchReads(t, trigger, onFirst) {
    const read = fs.readFileSync;
    let count = 0;
    t.after(() => {
      fs.readFileSync = read;
      syncBuiltinESMExports();
    });
    fs.readFileSync = (name, ...args) => {
      const bytes = read(name, ...args);
      if (name === trigger && ++count === 1) onFirst?.();
      return bytes;
    };
    syncBuiltinESMExports();
    return () => count;
  }

  function conflictOnRead(t, privateDir, trigger, lostLock) {
    let preserved;
    const count = watchReads(t, trigger, () => { preserved = replaceImage(privateDir, lostLock); });
    return () => {
      assert.ok(preserved, 'alteração concorrente não injetada');
      if (trigger === path.join(privateDir, 'proof.json')) assert.equal(count(), 1, 'leitura única da prova');
      return preserved();
    };
  }

  function conflictDuringProof(t, lostLock, merged = false, rejection, beforeResume) {
    const setup = approved(t, merged ? 'scheduled' : 'ship');
    const { run, remote, privateDir, env } = setup;
    assert.equal(remote.session.armed, true);
    assert.deepEqual(latestStates(remote.session), ['success', 'success']);
    if (merged) observeSquash(remote);
    if (!merged || rejection === 'prova') revoke(setup);
    if (rejection === 'pais') remote.commits[squash].parents.push({ sha: headSha });
    if (rejection === 'CI') remote.mergeQuality = 'in_progress';
    const prior = receipt(privateDir);
    const preserved = conflictOnRead(t, privateDir, env.FABRICA_PROOF, lostLock);
    beforeResume?.(receiptPath(privateDir) + '.lock');
    const result = resume(run);
    const original = preserved();
    if (!merged) assert.deepEqual(original, prior);
    if (merged) {
      assert.equal(original.integrated, squash);
      assert.equal(receipt(privateDir).suspended, true);
      assert.deepEqual(reads(result.calls, '/statuses/' + squash), []);
      assert.doesNotMatch(result.stdout, integrated);
      assert.doesNotMatch(result.stderr, integrated);
    }
    refused(result, merged ? 'conflito após merge' : 'conflito na retirada');
    assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
    assert.equal(remote.session.armed, !merged);
    assert.deepEqual(latestStates(remote.session), ['success', 'success']);
    const output = result.stdout + result.stderr;
    assert.ok(!output.includes(privateDir) && !output.includes(receipt(privateDir).ref));
    return result;
  }

  test('Q62 1d AC6.4 e AC6.7 alteração durante a leitura da prova impede sobrescrita e desarme', t => {
    conflictDuringProof(t, false);
  });

  for (const lostLock of [false, true]) {
    const reason = lostLock ? /reserva de publicação perdida/i : /recibo divergente/i;
    test('Q63 1f AC6.4 e AC6.7 diagnóstico seguro de ' + reason.source, t => {
      const { stderr } = conflictDuringProof(t, lostLock);
      assert.match(stderr, reason);
      assert.doesNotMatch(stderr, lostLock ? /recibo divergente/i : /reserva de publicação perdida/i);
    });
    test('Q64 1h AC6.4 e AC6.7 merge consumado com ' + reason.source, t => {
      const { stderr } = conflictDuringProof(t, lostLock, true);
      assert.match(stderr, reason);
      assert.doesNotMatch(stderr, lostLock ? /recibo divergente/i : /reserva de publicação perdida/i);
      assert.ok(stderr.startsWith('Merge consumado. Confirmação pendente. '), stderr);
      assert.doesNotMatch(stderr, /CI final pendente/);
    });
    const rejection = lostLock ? 'prova' : 'pais';
    test('Q65 1h AC6.4 e AC6.7 conflito só na recuperação após recusa de ' + rejection, t => {
      const { stderr, calls } = conflictDuringProof(t, lostLock, true, rejection);
      assert.equal(reads(calls, '/git/commits/' + squash).length, rejection === 'pais' ? 1 : 0);
      assert.deepEqual(reads(calls, '/commits/' + squash + '/statuses'), []);
      assert.match(stderr, reason);
      assert.doesNotMatch(stderr, lostLock ? /recibo divergente/i : /reserva de publicação perdida/i);
      assert.match(stderr, /^Merge consumado\. Confirmação pendente\. /);
      assert.match(stderr, rejection === 'pais' ? /commit integrado divergente/i : /sem prova vigente/i);
      if (rejection === 'prova') {
        assert.equal(stderr, 'Merge consumado. Confirmação pendente. E_QUALITY:rejected:review. ' +
          'Sem prova vigente. Suspender entrega. reserva de publicação perdida');
      }
    });
  }

  test('Q65 1h AC6.4 e AC6.7 EIO ao liberar reserva após recusa de pais e conflito de recibo', t => {
    const { unlinkSync } = fs;
    let lock, owner, attempts = 0;
    function failRelease(target) {
      lock = target;
      fs.unlinkSync = (name, ...args) => {
        if (name !== lock) return unlinkSync(name, ...args);
        attempts++;
        owner = fs.readFileSync(lock, 'utf8');
        throw Object.assign(Error('Private fixture'), { code: 'EIO' });
      };
      syncBuiltinESMExports();
    }
    let result;
    try { result = conflictDuringProof(t, false, true, 'pais', failRelease); }
    finally {
      fs.unlinkSync = unlinkSync;
      syncBuiltinESMExports();
    }
    assert.equal(attempts, 1);
    assert.ok(fs.readFileSync(lock, 'utf8') === owner);
    assert.ok(!result.stderr.includes(JSON.parse(owner).token));
    assert.doesNotMatch(result.stdout + result.stderr, /EIO|unlink/i);
    assert.match(result.stderr, /^Merge consumado\. Confirmação pendente\. /);
    assert.match(result.stderr, /commit integrado divergente/i);
    assert.match(result.stderr, /recibo divergente/i);
    assert.match(result.stderr, /Falha ao liberar a reserva de publicação\./);
    assert.doesNotMatch(result.stderr, /reserva (?:de publicação )?(?:perdida|liberada|removida)|falha ao conferir|sucesso/i);
  });

  for (const stage of ['escrita parcial', 'sincronização', 'colisão']) {
    test('Q63 1g AC6.4 e AC6.7 temporário privado em ' + stage, t => {
      const setup = approved(t, 'ship');
      const { privateDir, run } = setup;
      revoke(setup);
      const file = receiptPath(privateDir);
      const foreign = file + '.alheio';
      const otherLock = path.join(path.dirname(file), 'outro.json.lock');
      for (const name of [foreign, otherLock]) fs.writeFileSync(name, 'terceiro', { flag: 'wx' });
      const { openSync, writeFileSync, fsyncSync } = fs;
      let temporary, descriptor, failed = false;
      function fail() {
        failed = true;
        throw Object.assign(new Error('Private fixture'), { code: 'EIO' });
      }
      fs.openSync = (name, flags, ...args) => {
        if (!temporary && flags === 'wx' && typeof name === 'string' &&
            name.startsWith(file + '.') && name !== file + '.lock') {
          temporary = name;
          if (stage === 'colisão') writeFileSync(name, 'terceiro', { flag: 'wx' });
          descriptor = openSync(name, flags, ...args);
          return descriptor;
        }
        return openSync(name, flags, ...args);
      };
      fs.writeFileSync = (fd, bytes, ...args) => {
        if (!failed && fd === descriptor && stage === 'escrita parcial') {
          writeFileSync(fd, bytes.slice(0, 8));
          fail();
        }
        return writeFileSync(fd, bytes, ...args);
      };
      fs.fsyncSync = fd => {
        if (!failed && fd === descriptor && stage === 'sincronização') fail();
        return fsyncSync(fd);
      };
      syncBuiltinESMExports();
      let result;
      try { result = resume(run); }
      finally {
        Object.assign(fs, { openSync, writeFileSync, fsyncSync });
        syncBuiltinESMExports();
      }
      assert.ok(temporary);
      refused(result, stage);
      for (const name of [foreign, otherLock]) assert.equal(fs.readFileSync(name, 'utf8'), 'terceiro');
      if (stage === 'colisão') assert.equal(fs.readFileSync(temporary, 'utf8'), 'terceiro');
      else {
        assert.equal(failed, true);
        assert.equal(fs.existsSync(temporary), false, 'temporário próprio abandonado após ' + stage);
      }
    });
  }

  // All conflict-offline cases start at the same durable, unconfirmed POST.
  // Fork before restoring history or rearming, never after the recovery fault.
  function offlineWithdrawal(t) {
    if (!suspensions.has('offline')) {
      const { run, first, ...state } = approved(suite, 'ship');
      const { remote, privateDir } = state;
      assert.equal(remote.session.armed, true);
      assert.deepEqual(latestStates(remote.session), ['success', 'success']);
      loseMaterial(state);
      let fault;
      remote.postResponse = (status, index) => {
        if (index !== 1) return status;
        fault = failReceiptOnce(t, privateDir, next => {
          const action = next.actions.at(-1);
          return action.context === review && action.state === 'failure' && action.answered === false;
        }, () => { remote.unavailableStatuses = headSha; });
        return { ...status, context: validation };
      };
      const result = resume(run);
      delete remote.postResponse;
      suspensions.set('offline', { state, first, result, fault });
    }
    const prefix = suspensions.get('offline');
    return { ...forkApproval(t, prefix), result: prefix.result, fault: prefix.fault };
  }

  // Arm the read fault only during the mandatory PR reread, after the last write.
  function failFinalRead(t, privateDir, lockFault) {
    const { readFileSync, unlinkSync } = fs;
    const file = receiptPath(privateDir), lock = file + '.lock';
    const original = readFileSync(file, 'utf8'), owner = readFileSync(lock, 'utf8');
    let failed = false, verified = false, unsafeRemoval = false;
    t.after(() => {
      Object.assign(fs, { readFileSync, unlinkSync });
      syncBuiltinESMExports();
    });
    fs.readFileSync = (name, ...args) => {
      if (!failed && name === (lockFault ? lock : file)) {
        failed = true;
        throw Object.assign(Error('Private fixture'), { code: 'EIO' });
      }
      const bytes = readFileSync(name, ...args);
      if (failed && name === lock) verified = String(bytes) === owner;
      return bytes;
    };
    fs.unlinkSync = (name, ...args) => {
      if (name === lock && !verified) unsafeRemoval = true;
      return unlinkSync(name, ...args);
    };
    syncBuiltinESMExports();
    return output => {
      assert.ok(failed, 'EIO na conferência final');
      assert.equal(unsafeRemoval, false);
      assert.ok(readFileSync(file, 'utf8') === original);
      if (fs.existsSync(lock)) assert.ok(readFileSync(lock, 'utf8') === owner);
      assert.ok(!output.includes(JSON.parse(owner).token));
    };
  }

  for (const [name, variant, failConfirmation = false, recovery, control] of [
    ['Q59 AC6.4 perda comum sem interferência', 'normal'],
    ['Q59 AC6.4 perda comum com troca de emissor entre retiradas', 'issuer'],
    ['Q60 1c AC6.4 e AC6.7 Error simples com histórico confirmado deixa só a validação para retomada', 'unknown'],
    ['Q60 1c AC6.4 e AC6.7 POST com zero bytes e histórico confirmado permite retirar ambos', 'lost'],
    ['Q60 1c AC6.4 e AC6.7 EIO ao confirmar revisão sem bytes exige desarme e retomada só da validação', 'lost', true],
    ['Q60 1c AC6.4 e AC6.7 EIO ao confirmar revisão após Error genérico exige desarme e retomada só da validação', 'unknown', true],
    ['Q60 1c AC6.4 e AC6.7 EIO ao confirmar revisão após retorno normal exige desarme e retomada só da validação', 'normal', true],
    ['Q60 1c AC6.4 e AC6.7 perda comum com resposta contraditória e histórico confirmado', 'conflict'],
    ['Q60 1c AC6.4 e AC6.7 falha única ao salvar o recibo após resposta contraditória', 'conflict-save'],
    ['Q61 1c AC6.4 e AC6.7 reprovação explícita com EIO na intenção exige desarme antes de qualquer POST', 'intent-save'],
    ['Q61 1c AC6.4 e AC6.7 perda comum com EIO após contradição e histórico indisponível exige desarme', 'conflict-offline'],
    ['Q62 1d AC6.4 e AC6.7 EIO na primeira gravação da retirada exige desarme sem POST', 'withdrawal-save'],
    ...['antes', 'depois'].map(when =>
      ['Q63 1f AC6.4 e AC6.7 EIO ' + when + ' de substituir a confirmação recuperada', 'conflict-offline', false, when]),
    ...['antes', 'depois'].map(when =>
      ['Q64 1f AC6.4 e AC6.7 desarme sem efeito e EIO ' + when + ' de substituir a confirmação recuperada',
        'conflict-offline', false, when, 'ineffective']),
    ['Q65 1f AC6.4 e AC6.7 releitura indisponível após desarme', 'conflict-offline', false, 'antes', 'offline'],
    ['Q65 1f AC6.4 e AC6.7 recibo divergente no desarme com pedido ativo', 'conflict-offline', false, 'depois', 'receipt'],
    ['Q65 1f AC6.4 e AC6.7 reserva perdida no desarme com retirada externa do pedido', 'conflict-offline', false, 'antes', 'lock'],
    ['Q65 1f AC6.4 e AC6.7 reserva substituída na releitura com pedido ativo', 'conflict-offline', false, 'antes', 'late-lock'],
    ['Q65 1f AC6.4 e AC6.7 recibo alterado na releitura que falha', 'conflict-offline', false, 'depois', 'late-receipt'],
    ['Q65 1f AC6.4 e AC6.7 merge na releitura após conflito ao gravar desarme', 'conflict-offline', false, 'antes', 'merged'],
    ['Q65 1f AC6.4 e AC6.7 reserva ausente ao limpar após releitura falha', 'conflict-offline', false, 'antes', 'missing-lock'],
  ]) {
    test(name, t => {
      checkWithdrawal(t, control);
      if (variant === 'intent-save') checkWithdrawal(t, 'ineffective');
      if (variant === 'conflict') checkWithdrawal(t, 'offline');
      if (control === 'late-lock') checkWithdrawal(t, 'read-lock');
      if (control === 'late-receipt') checkWithdrawal(t, 'read-receipt');
      if (control === 'late-receipt') checkWithdrawal(t, 'late-directory');
    });

    function checkWithdrawal(t, disarmFault) {
      const offline = variant === 'conflict-offline';
      const setup = offline ? offlineWithdrawal(t) : approved(t, 'ship');
      const { run, remote, privateDir } = setup;
      const { statuses } = remote.session;
      const { ref } = receipt(privateDir);
      const initial = variant === 'withdrawal-save';
      const beforePost = initial || variant === 'intent-save';
      if (!offline) {
        assert.equal(remote.session.armed, true);
        assert.deepEqual(latestStates(remote.session), ['success', 'success']);
        if (beforePost) revoke(setup);
        else loseMaterial(setup);
      }
      const changed = variant === 'issuer';
      const failSave = variant === 'conflict-save' || offline;
      const conflict = variant === 'conflict' || failSave;
      const unconfirmed = beforePost || offline;
      const interrupted = unconfirmed || conflict || failConfirmation || variant === 'unknown';
      let fault = setup.fault;
      let reviewAtSecondPost;
      function failOnce(matches) {
        fault = failReceiptOnce(t, privateDir, (next, prior) => matches(next.actions.at(-1), prior.actions.at(-1)));
      }
      if (initial) {
        fault = failReceiptOnce(t, privateDir, (next, prior) =>
          !prior.revoked && next.revoked === true && next.withdrawal?.includes(review) &&
          !next.actions.some(a => a.state === 'failure'));
      } else if (beforePost) {
        failOnce(next => next.context === review && next.state === 'failure' && next.answered === undefined);
      } else if (!offline && (interrupted || variant === 'lost')) {
        remote.postResponse = (status, index) => {
          if (index !== 1) {
            reviewAtSecondPost = receipt(privateDir).actions.findLast(a => a.context === review);
            return status;
          }
          if (failSave) {
            failOnce(next => next.context === review && next.state === 'failure' && next.answered === false);
          } else if (failConfirmation) {
            failOnce((next, intent) => {
              const answered = variant === 'normal';
              return intent.context === review && intent.state === 'failure' && intent.answered === answered &&
                !intent.confirmed && intent.id === (answered ? status.id : undefined) &&
                next.context === review && next.state === 'failure' &&
                next.confirmed === true && next.id === status.id;
            });
          }
          if (conflict) return { ...status, context: validation };
          if (variant === 'normal') return status;
          if (variant === 'lost') return undefined;
          throw Error('Resposta perdida após gravar a retirada');
        };
      }
      // A publicação externa entra no histórico depois do POST, antes da primeira releitura.
      if (changed) {
        const success = statuses.find(s => s.context === validation);
        const insert = statuses.unshift.bind(statuses);
        statuses.unshift = status => status.context === review && status.state === 'failure'
          ? insert({ ...success, id: 900, creator: { id: 303 } }, status)
          : insert(status);
      }
      const initialFault = !recovery && disarmFault;
      let failedPulls = 0;
      if (initialFault === 'ineffective') remote.ignoreDisable = true;
      if (initialFault === 'offline') remote.pullResponse = pr => {
        if (pr.auto_merge) return pr;
        failedPulls++;
        throw Error('Private fixture');
      };
      const result = setup.result ?? resume(run);
      if (beforePost || failSave || failConfirmation) assert.equal(fault?.count, 1);
      const durable = fault?.prior;
      assert.equal(result.status, 1);
      const expected = beforePost ? [] : changed || interrupted ? [review] : [review, validation];
      const posts = writes(result.calls);
      assert.deepEqual(posts.map(payload),
        expected.map(context => ({ context, state: 'failure', description: ref })));
      assert.deepEqual(latestStates(remote.session), [beforePost ? 'success' : 'failure', changed || interrupted ? 'success' : 'failure']);
      const history = '/commits/' + headSha + '/statuses';
      if (offline) {
        assert.ok(reads(result.calls.slice(result.calls.indexOf(posts[0]) + 1), history).some(args => args.includes('--paginate')));
        delete remote.unavailableStatuses;
      }
      if (unconfirmed) {
        const intent = durable.actions.findLast(a => a.context === review);
        assert.equal(intent.state, beforePost ? 'success' : 'failure');
        assert.equal(Boolean(intent.confirmed), beforePost);
        if (offline) assert.equal(intent.id, undefined);
      }
      function confirmedReview(record) {
        const action = record.actions.findLast(a => a.context === review);
        assert.equal(action.confirmed, true);
        assert.equal(action.id, statuses.find(s => s.context === review && s.state === 'failure').id);
        return action;
      }
      const disable = call(result, 'gh', 'pr', 'merge', url, '--disable-auto');
      const cause = variant === 'intent-save' ? /E_QUALITY:rejected:review/ :
        variant === 'conflict' ? /E_QUALITY:inconclusive:material/ : null;
      if (initialFault) {
        assertSingleDisarm(result);
        assert.equal(failedPulls, initialFault === 'offline' ? 1 : 0);
        assert.equal(remote.session.armed, initialFault === 'ineffective');
        const current = receipt(privateDir);
        assert.equal(current.suspended, true);
        assert.ok(current.withdrawal.includes(beforePost ? review : validation));
        if (!beforePost) confirmedReview(current);
        assert.equal(current.actions.at(-1).operation, 'disable');
        assert.notEqual(current.actions.at(-1).confirmed, true);
        assert.doesNotMatch(result.stdout + result.stderr, /EIO|Falha pontual ao salvar o recibo/);
        assert.match(result.stderr, /Retirada pendente\./);
        assert.match(result.stderr, cause);
        assert.match(result.stderr, /Desarme pendente\./);
        return;
      }
      if (cause) assert.match(result.stderr, cause);
      assert.equal(remote.session.armed, false);
      assert.ok(disable);
      if (failConfirmation || unconfirmed) {
        assert.ok(reads(result.calls.slice(result.calls.indexOf(disable) + 1), '/pulls/41').length);
        assert.equal(receipt(privateDir).suspended, true);
      }
      if (changed) {
        assert.ok(statuses.some(s => s.context === validation && s.creator.id === 303));
        assert.match(result.stderr, /Retirada pendente/i);
        assert.ok(receipt(privateDir).withdrawal.includes(validation));
        assert.equal(statuses.find(s => s.context === validation).creator.id, 303);
      }
      if (interrupted || variant === 'lost') {
        const current = receipt(privateDir);
        const action = !failConfirmation && !unconfirmed && confirmedReview(current);
        delete remote.postResponse;
        if (interrupted) {
          assert.match(result.stderr, /Retirada pendente/i);
          if (unconfirmed) {
            if (initial) {
              assert.equal(current.revoked, true);
              assert.ok(Number.isSafeInteger(current.suspendedAt));
              assert.equal(current.suspendedAt, fault.next.suspendedAt);
              assert.deepEqual(current.suspension, { expected: durable.target, generation: durable.generation });
            }
            assert.deepEqual(current.withdrawal, beforePost ? [review] : [review, validation]);
            assert.deepEqual(current.actions.filter(a => a.context), durable.actions.filter(a => a.context));
            assert.equal(current.actions.at(-1).operation, 'disable');
            assert.equal(current.actions.at(-1).confirmed, true);
          }
          if (!beforePost) assert.ok(current.withdrawal.includes(validation));
          if (recovery) {
            remote.session.armed = true;
            const directory = disarmFault === 'late-directory';
            const late = disarmFault === 'late-lock' || disarmFault === 'late-receipt' || directory;
            const missing = disarmFault === 'missing-lock';
            const mergedOnRead = disarmFault === 'merged';
            const ineffective = disarmFault === 'ineffective' || disarmFault === 'late-lock';
            const readFault = disarmFault === 'read-lock' || disarmFault === 'read-receipt';
            const unreadable = disarmFault === 'offline' || disarmFault === 'late-receipt' || directory || missing || readFault;
            const lostLock = disarmFault === 'lock' || disarmFault === 'late-lock' || missing;
            const contested = disarmFault === 'lock' || disarmFault === 'receipt' || mergedOnRead;
            remote.ignoreDisable = ineffective;
            const lastReview = record => record.actions.findLast(a => a.context === review);
            const after = recovery === 'depois';
            let preserved, removedLock, checkRead, rereads = 0;
            function afterFailure() {
              if (!contested && !unreadable && !late) return;
              // The disarm checks the policy after realigning the receipt, before saving its intent.
              if (contested) preserved = conflictOnRead(t, privateDir, setup.env.FABRICA_POLICY, lostLock);
              remote.pullResponse = pr => {
                rereads++;
                if (late && !preserved) preserved = replaceImage(privateDir, lostLock, directory);
                if (readFault) checkRead = failFinalRead(t, privateDir, disarmFault === 'read-lock');
                if (missing) {
                  const lock = receiptPath(privateDir) + '.lock';
                  const owner = JSON.parse(fs.readFileSync(lock, 'utf8'));
                  fs.unlinkSync(lock);
                  removedLock = owner;
                }
                if (unreadable) throw Error('Private fixture');
                if (mergedOnRead) {
                  remote.session.armed = false;
                  return { ...pr, state: 'closed', merged: true, merge_commit_sha: squash, auto_merge: null };
                }
                if (disarmFault !== 'lock') return pr;
                remote.session.armed = false;
                return { ...pr, auto_merge: null };
              };
            }
            const recovered = failReceiptOnce(t, privateDir, (next, prior) =>
              !lastReview(prior).confirmed && lastReview(next).confirmed === true &&
              lastReview(next).id === statuses.find(s => s.context === review).id, afterFailure, after);
            const attempt = resume(run);
            delete remote.pullResponse;
            assert.equal(recovered.count, 1);
            refused(attempt, 'não repetir revisão nem antecipar validação');
            const output = attempt.stdout + attempt.stderr;
            assert.ok(!output.includes(privateDir) && !output.includes(ref));
            assert.doesNotMatch(output, /EIO|Falha pontual ao salvar o recibo/);
            if (contested || unreadable || late) assert.equal(rereads, 1);
            if (contested) {
              assert.deepEqual(preserved(), after ? recovered.next : current);
              assert.equal(call(attempt, 'gh', 'pr', 'merge'), undefined);
              assert.equal(remote.session.armed, !lostLock && !mergedOnRead);
              assert.deepEqual(latestStates(remote.session), ['failure', 'success']);
              assert.match(attempt.stderr, /Retirada pendente\./);
              if (lostLock || mergedOnRead) assert.doesNotMatch(attempt.stderr, /Desarme pendente\./);
              else assert.match(attempt.stderr, /Desarme pendente\./);
              assert.match(attempt.stderr, lostLock ? /reserva de publicação perdida/i : /recibo divergente/i);
              assert.doesNotMatch(attempt.stderr, lostLock ? /recibo divergente/i : /reserva de publicação perdida/i);
              if (mergedOnRead) {
                assert.doesNotMatch(output, integrated);
                assert.match(attempt.stderr, /Merge já consumado\. Suspender entrega e avaliar correção\./);
              }
              return;
            }
            const disarm = call(attempt, 'gh', 'pr', 'merge', url, '--disable-auto');
            assert.ok(disarm);
            assert.ok(reads(attempt.calls.slice(attempt.calls.indexOf(disarm) + 1), '/pulls/41').length);
            assert.equal(remote.session.armed, ineffective);
            assert.deepEqual(attempt.calls.filter(args => args[1] === 'pr' && args[2] === 'merge'), [disarm]);
            const aligned = late ? preserved() : receipt(privateDir);
            assert.deepEqual(lastReview(aligned), lastReview(after ? recovered.next : current));
            assert.deepEqual(aligned.withdrawal, current.withdrawal);
            assert.equal(aligned.suspendedAt, current.suspendedAt);
            assert.equal(aligned.actions.at(-1).operation, 'disable');
            if (ineffective || unreadable) {
              assert.notEqual(aligned.actions.at(-1).confirmed, true);
            } else assert.equal(aligned.actions.at(-1).confirmed, true);
            assert.deepEqual(latestStates(remote.session), ['failure', 'success']);
            if (missing) {
              assert.equal(removedLock?.pid, process.pid);
              assert.ok(!output.includes(removedLock.token));
              assert.equal(fs.existsSync(receiptPath(privateDir) + '.lock'), false);
            }
            assert.match(attempt.stderr, /Retirada pendente\./);
            if (ineffective || unreadable) assert.match(attempt.stderr, /Desarme pendente\./);
            if (readFault) {
              checkRead(output);
              const lock = disarmFault === 'read-lock';
              const lockError = /Falha ao conferir a reserva de publicação\./;
              const receiptError = /falha ao conferir o recibo/i;
              assert.match(attempt.stderr, lock ? lockError : receiptError);
              assert.doesNotMatch(attempt.stderr, lock ? receiptError : lockError);
              assert.doesNotMatch(attempt.stderr, /recibo divergente|reserva de publicação perdida|falha ao liberar/i);
              return;
            }
            if (late || missing) {
              assert.doesNotMatch(output, merged);
              if (directory) {
                // The same object is invalid on first inspection in a fresh call.
                const initial = resume(run);
                refused(initial, 'diretório preexistente');
                assert.equal(call(initial, 'gh', 'pr', 'merge'), undefined);
                assert.match(initial.stderr, /recibo privado inválido/i);
                assert.doesNotMatch(initial.stderr, /recibo divergente/i);
                preserved();
                assert.match(attempt.stderr, /Retirada pendente\..*Desarme pendente\..*recibo divergente/is);
                assert.doesNotMatch(attempt.stderr, /recibo privado inválido|falha ao conferir o recibo/i);
              }
              assert.match(attempt.stderr, lostLock ? /reserva de publicação perdida/i : /recibo divergente/i);
              assert.doesNotMatch(attempt.stderr, lostLock ? /recibo divergente/i : /reserva de publicação perdida/i);
              return;
            }
            // The operator resolves an active request before resuming.
            if (ineffective) remote.session.armed = remote.ignoreDisable = false;
          }
          const retry = resume(run);
          assert.equal(retry.status, 1);
          const remaining = writes(retry.calls);
          assert.deepEqual(remaining.map(payload), [{ context: beforePost ? review : validation, state: 'failure', description: ref }]);
          assert.deepEqual(latestStates(remote.session), ['failure', beforePost ? 'success' : 'failure']);
          if (unconfirmed) {
            const before = retry.calls.slice(0, retry.calls.indexOf(remaining[0]));
            assert.ok(reads(before, history).some(args => args.includes('--paginate')));
          }
          if (failConfirmation || unconfirmed) {
            confirmedReview(receipt(privateDir));
            assert.equal(call(retry, 'gh', 'pr', 'merge'), undefined);
          }
        } else {
          assert.equal(reviewAtSecondPost?.confirmed, true);
          assert.equal(reviewAtSecondPost.id, action.id);
          const between = result.calls.slice(result.calls.indexOf(posts[0]) + 1, result.calls.indexOf(posts[1]));
          assert.ok(reads(between, '/pulls/41').length);
          for (const route of ['/pulls', '/commits/' + headSha + '/statuses']) {
            assert.ok(reads(between, route).some(args => args.includes('--paginate')), route);
          }
          assert.doesNotMatch(result.stderr, /Retirada pendente/i);
        }
      }
      refused(resume(run), 'não repetir retirada nem recobrir outro emissor');
    }
  }

  test('Q60 1b AC6.4 merge na reconferência da retirada persiste sem outra leitura', t => {
    const setup = approvedDraft(t);
    const { run, remote, privateDir } = setup;
    loseMaterial(setup);
    remote.pullResponse = (pr, index) => {
      if (index < 3) return pr;
      if (index > 3) throw Error('PR indisponível após merge');
      return { ...pr, state: 'closed', merged: true, merge_commit_sha: squash, auto_merge: null };
    };
    const result = resume(run);
    refused(result, 'merge consumado durante a retirada');
    assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
    const current = receipt(privateDir);
    assert.equal(current.integrated, squash);
    assert.equal(current.suspended, true);
    assert.match(result.stderr, merged);
    assert.match(result.stderr, /prova revogada/i);
    assert.match(result.stderr, /suspend|suspens/i);
    assert.equal(reads(result.calls, '/pulls/41').length, 3);
  });

  for (const [name, options, alter] of [
    ['originais mistos e privado inalterado', { mixed: 'both', ignored: ['notes.local'] }],
    ['original histórico incorreto', { mixed: 'base' }, ({ proof }) => {
      proof.material.baseBytes['README.md'] = Buffer.from('outro\r\n').toString('base64');
    }],
    ['sem bytes históricos', { mixed: 'base' }, ({ proof }) => { delete proof.material.baseBytes; }],
    ['blob LF da ponta alterado', { mixed: 'head' }, ({ trees }) => { trees[headSha]['README.md'] += 'x'; }],
    ['privado modificado', { ignored: ['README.md'] }],
    ['ausência sem check-ignore', { ignored: ['notes.local'] }, ({ ignored }) => { ignored.length = 0; }],
  ]) {
    test('AC6.2 equivalência de inventário com ' + name, t => {
      const setup = scenario(t, { ...options, productOnly: true });
      alter?.(setup);
      const { run, proof, privateDir } = setup;
      write(privateDir, 'proof.json', proof);
      const result = resume(run);
      assert.ok(call(result, 'git', 'cat-file', '--batch'));
      if (options.mixed === 'both') {
        assert.ok(call(result, 'git', 'check-ignore', '--no-index', '-z', '--stdin', 'notes.local\0'));
        assert.ok(call(result, 'gh', 'pr', 'merge', url, '--auto'), result.stderr);
        assert.deepEqual(receipt(privateDir).proof.evidence.map(item => item.side ?? item.ignored), ['base', 'head', true]);
      } else {
        assert.equal(result.status, 1);
        assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
        assert.ok(!writes(result.calls).some(args => payload(args).state === 'success'));
      }
    });
  }

  for (const mixed of ['base', 'head']) {
    for (const valid of [true, false]) {
      test('AC6.2 bytes mistos só em ' + mixed + ' com regra local ' + (valid ? 'válida' : 'inválida'), t => {
        const baseValid = (mixed === 'base') === valid;
        const baseAttrs = baseValid ? lf : '* -text';
        const headAttrs = baseValid ? '* -text' : lf;
        const { run, proof, trees, privateDir } = scenario(t, { mixed, baseAttrs, headAttrs, productOnly: true });
        assert.ok(proof.review.files.includes('.gitattributes'));
        assert.equal(trees[baseSha]['.gitattributes'], baseAttrs + '\n');
        assert.equal(trees[headSha]['.gitattributes'], headAttrs + '\n');
        const result = resume(run);
        assert.ok(call(result, 'git', 'cat-file', '--batch'));
        if (valid) {
          assert.ok(call(result, 'gh', 'pr', 'merge', url, '--auto'), result.stderr);
          assert.deepEqual(receipt(privateDir).proof.evidence.map(e => [e.side, e.name]), [[mixed, 'README.md']]);
        } else {
          assert.equal(result.status, 1);
          assert.match(result.stderr, /normalização não comprovada/);
          assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
          assert.ok(!writes(result.calls).some(args => payload(args).state === 'success'));
        }
      });
    }
  }

  test('AC6.3/4/5 ativação preserva o par do rascunho e a proteção clássica adicional', t => {
    const { run, remote, privateDir } = scenario(t, { effective: rules(), productOnly: true });
    const full = { enforce_admins: { enabled: true }, required_status_checks: {
      strict: true, contexts: ['audit'], checks: [{ context: 'audit', app_id: 808 }] } };
    remote.protection = { summary: { enabled: true, ...structuredClone(full) }, full };
    const active = { ...policy, protection: remote.protection, additional: ['audit'] };
    remote.draft = true;
    write(privateDir, 'policy.json', { ...active, state: 'preparing' });
    const draft = resume(run);
    assert.equal(draft.status, 0, draft.stderr);
    assert.equal(call(draft, 'gh', 'pr', 'merge'), undefined);
    assert.deepEqual(successes(remote.session), [review, validation]);
    assert.equal(writes(draft.calls).length, 4);
    const ref = receipt(privateDir).ref;
    remote.draft = false;
    remote.rules = rules(review, validation);
    write(privateDir, 'policy.json', active);
    const ready = resume(run);
    assert.deepEqual(writes(ready.calls), []);
    assert.equal(receipt(privateDir).ref, ref);
    assert.ok(call(ready, 'gh', 'pr', 'merge', url, '--auto'), ready.stderr);
    full.required_status_checks.checks[0].app_id = 809;
    const changed = run(['reconcile', url]);
    assert.ok(reads(changed.calls, '/branches/main/protection').length);
    assert.equal(changed.status, 1);
    assert.match(changed.stderr, /proteção/i);
    assert.deepEqual(writes(changed.calls), []);
    assert.equal(call(changed, 'gh', 'pr', 'merge', url, '--auto'), undefined);
  });

  test('AC6.3 origem Release Please não recebe aprovação de produto', t => {
    const { run } = scenario(t, { branch: 'release-please--branches--main', productOnly: true });
    const result = resume(run);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /classe|versão/i);
    assert.deepEqual(writes(result.calls), []);
    assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
  });

  test('AC6.4 nova ponta com árvore idêntica não herda o par', t => {
    const { run, remote, trees } = approvedDraft(t);
    remote.headSha = 'c'.repeat(40);
    trees[remote.headSha] = trees[headSha];
    remote.session.statuses = [];
    const result = resume(run);
    assert.equal(result.status, 1);
    assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
    assert.ok(!result.calls.some(args => args.some(arg => arg.includes('/statuses/')) && args.includes('state=success')));
    assert.deepEqual(successes(remote.session), []);
  });

  const temporary = 'd'.repeat(40), squash = 'e'.repeat(40), tree = 'f'.repeat(40);
  const commit = (sha, ...parents) => ({ sha, tree: { sha: tree }, parents: parents.map(sha => ({ sha })) });
  const integrated = /integração e CI final confirmados/i;
  const merged = /merge (?:já )?(?:consumado|ocorreu|realizado|concluído)/i;

  function observeSquash(remote) {
    remote.session.armed = false;
    remote.merged = true;
    remote.mergeSha = squash;
    remote.mergeQuality = 'success';
    remote.events = [{ id: 73, event: 'merged', commit_id: squash }];
    remote.commits = { [headSha]: commit(headSha, baseSha), [squash]: commit(squash, baseSha) };
  }

  function withTemporaryMerge(t) {
    const setup = approvedDraft(t);
    setup.remote.mergeSha = temporary;
    setup.remote.mergeQuality = 'success';
    setup.remote.commits = { [temporary]: commit(temporary, baseSha, headSha) };
    return setup;
  }

  for (const [name, sha, extra] of [
    ['colisão na ponta', headSha, 'Quality'],
    ['duplicata exata na ponta', headSha, 'quality'],
    ['colisão no temporário', temporary, 'Quality'],
    ['Quality isolado na ponta', headSha],
    ['Quality isolado no temporário', temporary],
  ]) {
    test('AC6.5 ' + name + ' bloqueia mesmo com quality válido na outra árvore', t => {
      const { run, remote } = withTemporaryMerge(t);
      if (extra) remote.secondCheck = { [sha]: extra };
      else remote.checkNames = { [sha]: 'Quality' };
      const result = resume(run);
      assert.ok(reads(result.calls, '/commits/' + sha + '/check-runs').some(args => args.includes('--paginate')));
      assert.equal(call(result, 'gh', 'pr', 'merge'), undefined, name);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /quality/i);
    });
  }

  for (const sha of [headSha, temporary]) {
    test('AC6.1/5 lint de outro SHA na segunda página ' + (sha === headSha ? 'da ponta' : 'do temporário') + ' bloqueia o merge', t => {
      const { run, remote } = withTemporaryMerge(t);
      remote.secondCheck = { [sha]: 'lint' };
      remote.secondCheckSha = sha === headSha ? temporary : headSha;
      const result = resume(run);
      assert.ok(reads(result.calls, '/commits/' + sha + '/check-runs').some(args => args.includes('--paginate')));
      assert.equal(call(result, 'gh', 'pr', 'merge'), undefined);
      assert.deepEqual(writes(result.calls), []);
      assert.equal(result.status, 1);
      assert.doesNotMatch(result.stderr, merged);
    });

    test('AC6.1 quality apenas ' + (sha === headSha ? 'no temporário' : 'na ponta') + ' permite auto-merge', t => {
      const { run, remote } = withTemporaryMerge(t);
      remote.checkNames = { [sha]: 'lint' };
      const result = resume(run);
      assert.ok(reads(result.calls, '/commits/' + temporary + '/check-runs').length);
      assert.ok(call(result, 'gh', 'pr', 'merge', url, '--auto'), result.stderr);
      assert.equal(result.status, 0);
      if (sha === headSha) {
        observeSquash(remote);
        const done = resume(run);
        assert.match(done.stdout, integrated, done.stderr);
        assert.deepEqual(writes(done.calls), []);
        assert.equal(call(done, 'gh', 'pr', 'merge'), undefined);
      }
    });
  }

  for (const valid of [true, false]) {
    test('AC6.3 pais do merge temporário ' + (valid ? 'base e ponta' : 'invertidos'), t => {
      const { run, remote } = scenario(t, { quality: 'neutral', productOnly: true });
      remote.mergeSha = temporary;
      remote.mergeQuality = 'success';
      remote.commits = { [temporary]: valid ? commit(temporary, baseSha, headSha) : commit(temporary, headSha, baseSha) };
      const result = resume(run);
      assert.ok(reads(result.calls, '/git/commits/' + temporary).length);
      assert.equal(Boolean(call(result, 'gh', 'pr', 'merge', url, '--auto')), valid, result.stderr);
      if (valid) assert.ok(reads(result.calls, '/commits/' + temporary + '/check-runs').length);
      else assert.equal(result.status, 1);
    });
  }

  for (const [change, cause] of [
    ['CI pendente e depois aprovado'],
    ['geração', /sem prova vigente/i],
    ['emissor', /emissor de status divergente/i],
    ['referência', /histórico divergente/i],
    ['árvore', /commit integrado divergente/i],
    ['pais', /commit integrado divergente/i],
    ['quality e Quality', /quality ausente ou de outra origem/i],
    ['Quality isolado', /quality ausente ou de outra origem/i],
    ['status Quality no integrado', /contexto de status ambíguo/i],
    ['status F6 não canônico no integrado', /contexto de status ambíguo/i],
    ['check de revisão na ponta', /check inválido ou homônimo de status/i],
    ['check de revisão no integrado e quality de outro SHA na segunda página', /check inválido ou homônimo de status/i],
    ['quality duplicado na ponta', /quality ausente ou de outra origem/i],
    ['página de status indisponível no integrado', /leitura inconclusiva/i],
    ['lint de outro SHA na ponta', /SHA|check.*(?:divergente|inválido|contraditório)/i],
    ['lint de outro SHA no integrado', /SHA|check.*(?:divergente|inválido|contraditório)/i],
  ]) {
    test('AC6.4 squash consumado, conferir ' + change, t => {
      const { run, remote, privateDir, first: scheduled } = approved(t, 'scheduled');
      assert.ok(call(scheduled, 'gh', 'pr', 'merge', url, '--auto'));
      assert.match(scheduled.stdout, pending);
      assert.doesNotMatch(scheduled.stdout, integrated);
      observeSquash(remote);
      const latest = remote.session.statuses.find(s => s.context === validation);
      switch (change) {
        case 'geração': remote.events.unshift(...reopened); break;
        case 'emissor': latest.creator.id = 303; break;
        case 'referência': latest.description = 'other'; break;
        case 'árvore': remote.commits[squash].tree.sha = 'c'.repeat(40); break;
        case 'pais': remote.commits[squash].parents.push({ sha: headSha }); break;
        case 'quality e Quality': remote.secondCheck = { [squash]: 'Quality' }; break;
        case 'Quality isolado': remote.checkNames = { [squash]: 'Quality' }; break;
        case 'status Quality no integrado': remote.secondStatus = { [squash]: 'Quality' }; break;
        case 'status F6 não canônico no integrado': remote.secondStatus = { [squash]: 'Fabrica/Validation' }; break;
        case 'check de revisão na ponta': remote.secondCheck = { [headSha]: review }; break;
        case 'check de revisão no integrado e quality de outro SHA na segunda página':
          remote.checkNames = { [squash]: review };
          remote.secondCheck = { [squash]: 'quality' };
          remote.secondCheckSha = headSha;
          break;
        case 'quality duplicado na ponta': remote.secondCheck = { [headSha]: 'quality' }; break;
        case 'página de status indisponível no integrado': remote.unavailableStatuses = squash; break;
        case 'lint de outro SHA na ponta':
          remote.secondCheck = { [headSha]: 'lint' };
          remote.secondCheckSha = squash;
          break;
        case 'lint de outro SHA no integrado':
          remote.secondCheck = { [squash]: 'lint' };
          remote.secondCheckSha = headSha;
          break;
        default: remote.mergeQuality = 'in_progress';
      }
      const proofReads = change === 'geração' && watchReads(t, path.join(privateDir, 'proof.json'));
      const observed = resume(run);
      if (change === 'geração') assert.equal(proofReads(), 0, 'geração divergente interrompe antes da prova');
      assert.deepEqual(writes(observed.calls), []);
      assert.deepEqual(reads(observed.calls, '/statuses/' + squash), []);
      assert.equal(call(observed, 'gh', 'pr', 'merge'), undefined);
      assert.doesNotMatch(observed.stdout, integrated, 'merge observado não comprova integração válida');
      if (remote.secondCheck || remote.checkNames || remote.secondStatus || remote.unavailableStatuses) {
        const sha = remote.secondCheck?.[headSha] ? headSha : squash;
        const type = remote.secondStatus || remote.unavailableStatuses ? 'statuses' : 'check-runs';
        assert.ok(reads(observed.calls, '/commits/' + sha + '/' + type).some(args => args.includes('--paginate')));
      }
      assert.equal(receipt(privateDir).integrated, squash);
      assert.equal(receipt(privateDir).suspended, true);
      if (remote.mergeQuality === 'success') {
        assert.equal(observed.status, 1);
        assert.match(observed.stderr, cause);
        assert.match(observed.stderr, merged);
        assert.match(observed.stderr, /confirmação (?:está |continua |permanece )?pendente/i);
        return;
      }
      assert.match(observed.stdout, /CI final pendente/i);
      assert.equal(observed.status, 0);
      assert.equal(observed.stderr, '');
      assert.equal(observed.stdout, 'Merge consumado. CI final pendente.');
      remote.mergeQuality = 'success';
      const done = resume(run);
      assert.match(done.stdout, integrated);
      assert.equal(done.status, 0);
      assert.equal(done.stderr, '');
      assert.equal(done.stdout, 'Integração e CI final confirmados.');
      assert.equal(receipt(privateDir).suspended, false);
      assert.equal(call(done, 'gh', 'pr', 'merge'), undefined);
      assert.deepEqual(writes(done.calls), []);
      for (const endpoint of ['/git/commits/' + squash, '/git/commits/' + headSha, '/commits/' + squash + '/check-runs',
        '/issues/41/events', '/commits/' + headSha + '/statuses']) {
        assert.ok(reads(done.calls, endpoint).length, 'reconferir ' + endpoint + ' após merge');
      }
      const pendingCI = conflictDuringProof(t, false, true, 'CI');
      assert.equal(reads(pendingCI.calls, '/commits/' + squash + '/check-runs').length, 1);
      assert.equal(pendingCI.stdout, '');
      assert.equal(pendingCI.stderr, 'Merge consumado. Confirmação pendente. CI final pendente. recibo divergente');
    });
  }
}
