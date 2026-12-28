import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { inventory } from '../core/store.mjs';
import { track } from '../core/registration.mjs';
import { gateNames } from '../core/validation.mjs';
import { validateShipQuality } from '../ship/bin/lib.mjs';
import { decideF6 } from '../ship/lib/f6-decision.mjs';
import { Refusal } from '../ship/lib/f6-github.mjs';
import { delivery, prepareDelivery } from '../ship/lib/f6-publish.mjs';
import { registerShipRun } from './ship-registration.mjs';
import { bootstrap, branchA, cli, contextPath, fixture, product, reportPath, withTransport, write, writeQuality }
  from './ship-run.test.mjs';

// Dados mínimos da publicação 04b.
const host = 'git.example', repository = 'fixture-owner/fixture-repo', number = 21;
const url = 'https://' + host + '/' + repository + '/pull/' + number;
const baseSha = 'b'.repeat(40), headSha = 'a'.repeat(40);
const review = 'fabrica/review', validation = 'fabrica/validation';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const config = 'release-please-config.json', manifest = '.release-please-manifest.json';
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const component = json('package.json').name;
const prior = '0.6.0', next = '0.6.1';
const source = (base, name) => 'release-please--branches--' + base + '--components--' + name;
const rules = (...contexts) => [
  { type: 'pull_request', parameters: { required_approving_review_count: 0 } },
  { type: 'required_status_checks', parameters: { strict_required_status_checks_policy: true,
    required_status_checks: [{ context: 'quality', integration_id: 101 }, ...contexts.map(context => ({ context }))] } },
];

function policyFor(base) {
  const branch = 'refs/heads/' + base;
  return { host, repositoryId: '42', branch, policyVersion: 1, state: 'active',
    strict: true, requirePullRequest: true, allowAutoMerge: true,
    requiredChecks: [{ name: 'quality', origin: 'app:101' }, { name: review, origin: 'user:202' },
      { name: validation, origin: 'user:202' }],
    previous: { id: 701, name: base, target: 'branch', enforcement: 'active', bypass_actors: [],
      conditions: { ref_name: { include: [branch], exclude: [] } }, rules: rules() },
    additional: [], protection: { summary: { enabled: false, required_status_checks: { contexts: [] } }, full: null } };
}

function trial(version, revision, executionId) {
  const candidate = sha256('tarball-21'), previous = sha256('stable'), isolatedTarget = 'sandbox-21';
  return { version, revision, executionId,
    package: { sha256: candidate, inspection: 'PASS', observedVersion: version },
    installation: { isolatedTarget, observedSha256: candidate, exitCode: 0, observedVersion: version },
    rollback: { isolatedTarget, fromSha256: candidate, previousVersion: prior, previousSha256: previous,
      observedSha256: previous, exitCode: 0, observedVersion: prior } };
}

function evaluation(root, baseline, proven, generated) {
  const report = writeQuality(root, bootstrap, { id: 'direct', baseline, branch: proven.sourceRef, stage: 'delivery', generated });
  const paths = { reportPath: reportPath(bootstrap), contextPath: contextPath(bootstrap) };
  const quality = validateShipQuality(root, { ...paths, required: true });
  if (!quality.ok) throw Error(quality.errors.join(', '));
  const tree = ({ files }) => Object.fromEntries(Object.entries(files).map(([file, digest]) =>
    [file, { digest, mode: '100644' }]));
  const { revision } = report;
  const files = report.changes.map(c => c.path).sort();
  const assignments = ['technical', 'requirements'].map(axis => ({
    assignmentId: 'review-' + axis, role: 'deep-reviewer', axis, files: [...files],
  }));
  const returns = assignments.map(({ assignmentId }) => ({ assignmentId, assignment: assignmentId,
    executionId: 'fixture-' + assignmentId, revision, status: 'PASS', findings: [], evidence: 'Private fixture' }));
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: name }]));
  const result = { assignment: 'Validate', revision, status: 'PASS', evidence: 'Private fixture', gates };
  const sourceDigest = sha256(JSON.stringify(result)), executionId = 'val-21';
  const current = { result, assignmentId: result.assignment, executionId, phase: 'VALIDATE',
    role: 'validator', valid: true, state: 'completed', revision, output: revision, delta: [], responseDigest: sourceDigest };
  return { route: 'direct', promotions: [], proven,
    material: { root, ...paths, report, proofDigest: quality.proofDigest, contextDigest: report.review.context_digest,
      revision, evaluated: { base: tree(baseline), head: tree(inventory(root)) } },
    review: { revision, files, authors: [report.review.author], assignments, returns },
    validation: { current, executionId, revision, sourceDigest, gates } };
}

function scenario(t, { base = 'main', name = component, version = next, common = false, registered = true,
  branch = common ? branchA : source(base, name), change, lock = true } = {}) {
  const root = fixture(t);
  if (registered) registerShipRun(root, 'direct');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-04d-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const env = { GH_HOST: host, FABRICA_POLICY: path.join(dir, 'policy.json'), FABRICA_PROOF: path.join(dir, 'proof.json') };
  const policy = policyFor(base);
  write(dir, 'policy.json', policy);
  const remote = { defaultBranch: base, previous: policy.previous, rules: rules(review, validation), session: {} };
  const bytes = () => Object.fromEntries(Object.keys(inventory(root).files).map(file =>
    [file, fs.readFileSync(path.join(root, file), 'utf8')]));
  const history = '## [' + prior + '] (2026-12-01)\n\n* Original\n';
  const generated = v => ({
    'package.json': { name, version: v, scripts: { test: 'node --test' } },
    [manifest]: { '.': v },
    ...(lock && { 'package-lock.json': { name, version: v, lockfileVersion: 3, packages: { '': { name, version: v } } } }),
    'CHANGELOG.md': '# Changelog\n\n' + (v === prior ? '' : '## [' + v + '](https://' + host + '/' + repository +
      '/compare/v' + prior + '...v' + v + ') (2026-12-14)\n\n### Bug Fixes\n\n* Corrigir cálculo\n\n') + history,
  });
  const save = entries => Object.entries(entries).forEach(([file, data]) => write(root, file, data));
  if (!common) {
    remote.author = { login: 'github-actions[bot]', type: 'Bot' };
    remote.title = 'chore(' + base + '): release ' + version;
    remote.labels = [{ name: 'autorelease: pending' }];
    write(root, config, json(config));
    save(generated(prior));
  }
  const baseline = inventory(root), trees = { [baseSha]: bytes() };
  if (common) product(root, 2);
  else {
    const files = generated(version);
    change?.(files);
    save(files);
  }
  trees[headSha] = bytes();
  const diff = Object.keys(trees[headSha]).filter(file => trees[baseSha][file] !== trees[headSha][file]);
  const proven = { host, repositoryId: 42, repository, prNumber: number, prClass: common ? 'product' : 'version',
    baseRef: base, baseSha, sourceRepository: repository, sourceRef: branch, headSha };
  const proof = evaluation(root, baseline, proven, common ? undefined : diff);
  proof.material.release = trial(version, proof.material.revision, proof.validation.executionId);
  const double = { branch, number, trees, remote };
  function run({ flow = 'reconcile', unreadable = false } = {}) {
    write(dir, 'proof.json', unreadable ? '{' : proof);
    if (flow === 'cli') return cli(root, ['reconcile', url], double, env);
    return withTransport(root, double, env, () => {
      const options = { root, host, repository };
      try {
        const result = flow === 'reconcile' ? delivery({ ...options, url, reconcile: true }) :
          delivery({ ...options, url, branch, prepared: prepareDelivery({ ...options, branch }) });
        return { status: 0, stdout: result.message ?? '', stderr: '', legacy: result.legacy };
      } catch (error) {
        if (!(error instanceof Refusal)) throw error;
        return { status: 1, stderr: error.message, stdout: '' };
      }
    });
  }
  return { dir, env, proof, remote, trees, run };
}

function productProof({ proof: { material } }) {
  delete material.release;
  material.red = { assignment_id: 'SliceRED', revision: material.report.baseline.digest, exit_code: 1 };
  material.green = { assignment_id: 'SliceGREEN', revision: material.revision, exit_code: 0 };
}

const endpoint = suffix => args => args.some(arg => arg.split('?')[0].endsWith(suffix));
const pull = endpoint('/pulls/' + number), post = endpoint('/statuses/' + headSha);
const repo = endpoint('repos/' + repository);
const latest = s => [review, validation].map(c => s.remote.session.statuses.find(row => row.context === c)?.state);
const successes = s => s.remote.session.statuses.filter(row => row.state === 'success').reverse().map(row => row.context);

function reconcile(s, options) {
  const result = s.run(options);
  assert.ok(!result.legacy);
  assert.ok(!result.calls.some(([cmd, op, action, ...args]) =>
    (cmd === 'gh' && op === 'pr' && action === 'merge' && (!args.includes('--disable-auto') || args.includes('--auto'))) ||
    (cmd === 'gh' && op === 'pr' && ['create', 'edit', 'ready'].includes(action)) ||
    (cmd === 'git' && op === 'push')), 'sem merge, edição ou entrega legada');
  assert.ok(!s.remote.session.publishedWhileArmed, 'sucesso com auto-merge armado');
  assert.doesNotMatch(result.stdout + result.stderr + JSON.stringify(s.remote.session.statuses),
    /sandbox-21|val-21|Private fixture|[a-f0-9]{64}/, 'prova privada');
  return result;
}

function approved(s) {
  const result = reconcile(s);
  assert.equal(result.status, 0, 'reconcile de versão elegível: ' + result.stderr);
  assert.deepEqual(latest(s), ['success', 'success']);
  assert.ok(!s.remote.session.armed);
  return result;
}

function receiptFile(s) {
  const dir = path.join(s.dir, 'policy.json.ship');
  return path.join(dir, fs.readdirSync(dir).find(f => f.endsWith('.json')));
}

function renewalRecord(proof, { ref, suspendedAt }, events) {
  proof.renewal = { target: proof.proven, events, replaces: ref, suspendedAt };
  for (const row of proof.review.returns) row.executionId += '-new';
  const v = proof.validation;
  v.executionId = v.current.executionId = 'new-validator';
  v.current.result.evidence = 'Nova validação';
  v.sourceDigest = v.current.responseDigest = sha256(JSON.stringify(v.current.result));
  return { ...proof.renewal, completedAt: suspendedAt + 1, review: proof.review, validation: v };
}

// Compartilhar a fixture sem registrar os testes ao importar este arquivo.
export {
  approved, baseSha, component, config, endpoint, headSha, json, latest, next, number, post, prior,
  productProof, pull, receiptFile, reconcile, renewalRecord, repo, repository, review, scenario,
  sha256, source, successes, validation,
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  test('0142 · a pasta de versão vinculada usa o checkpoint original sem abrir nova demanda', async t => {
    const source = fixture(t);
    registerShipRun(source, 'direct');
    const s = scenario(t, { registered: false });
    const root = s.proof.material.root;
    s.env.FABRICA_RUN_ROOT = source;
    s.env.FABRICA_RUN_ID = 'direct';
    const unlinked = reconcile(s);
    assert.equal(unlinked.status, 1);
    assert.ok(!unlinked.calls.some(post));
    const bound = await track(source, 'direct', ['link', root], async () => ({ workspaceId: 'ws', monitor: true }));
    assert.equal(bound.status, 'ok');
    delete s.env.FABRICA_RUN_ID;
    const anonymous = reconcile(s);
    assert.equal(anonymous.status, 1);
    assert.ok(!anonymous.calls.some(post));
    s.env.FABRICA_RUN_ID = 'direct';
    approved(s);
    assert.equal(fs.existsSync(path.join(root, '.factory/runs/direct/checkpoints')), false);
  });

  test('0142 · a versão gerada não pode avançar sem o registro da mesma demanda', t => {
    for (const registered of [false, true]) {
      const s = scenario(t, { registered });
      if (registered) s.env.FABRICA_RUN_ID = 'outra';
      const result = reconcile(s, { flow: 'cli' });
      assert.equal(result.status, 1);
      assert.match(result.stderr, /registro/i);
      assert.ok(!result.calls.some(post));
    }
  });

  test('AC6.3.1–2 · gerados Node sem TDD, com base, componente e lock do projeto', t => {
    for (const options of [{}, { base: 'stable', name: 'outro-pacote', lock: false, version: '0.10.0' }]) {
      const s = scenario(t, options);
      const { calls } = approved(s);
      assert.deepEqual(s.remote.session.statuses.toReversed().map(row => [row.context, row.state]),
        [[review, 'pending'], [validation, 'pending'], [review, 'success'], [validation, 'success']]);
      for (const sha of [baseSha, headSha]) {
        assert.ok(calls.some(([cmd, op, ...args]) => cmd === 'git' && op === 'ls-tree' && args.includes(sha)));
      }
    }
  });

  test('AC6.3.1 · sinais isolados, classe, origem e diff integral não permitem fallback', t => {
    for (const [label, options, alter, flow] of [
      ['autor', {}, s => { s.remote.author = { login: 'other[bot]', type: 'Bot' }; }],
      ['origem', {}, s => { s.remote.sourceRepo = { id: 91, full_name: 'other/fork' }; }],
      ['base', {}, s => { s.remote.baseRef = 'dev'; }],
      ['componente', { branch: source('main', 'other') }],
      ['produto', {}, s => { s.proof.proven.prClass = 'product'; }],
      ['fluxo comum', {}, null, 'ship'],
      ['classe ambígua', { common: true }, s => { productProof(s); s.remote.labels = [{ name: 'autorelease: pending' }]; }],
      ['árvore Git', {}, s => { s.trees[headSha]['extra.mjs'] = 'export default 1'; }],
      ['código também avaliado', { change: f => { f['extra.mjs'] = 'export default 1'; } }],
      ['mesma precedência', { version: prior + '+build' }, s => {
        const { rollback } = s.proof.material.release;
        rollback.previousVersion = rollback.observedVersion = '0.5.0';
      }],
      ['SemVer', { version: '0.06.2' }],
      ['script', { change: f => { f['package.json'].scripts.test = 'node other.mjs'; } }],
      ['manifesto', { change: f => { f[manifest]['.'] = '0.6.2'; } }],
      ['lock', { change: f => { f['package-lock.json'].packages[''].version = prior; } }],
      ['grafo', { change: f => { f['package-lock.json'].packages['node_modules/extra'] = { version: '1.0.0' }; } }],
      ['histórico', { change: f => { f['CHANGELOG.md'] = f['CHANGELOG.md'].replace('Original', 'Alterado'); } }],
      ['seção', { change: f => { f['CHANGELOG.md'] = f['CHANGELOG.md'].replace(next, '0.6.2'); } }],
    ]) {
      const s = scenario(t, options);
      alter?.(s);
      const result = reconcile(s, { flow });
      assert.equal(result.status, 1, label);
      assert.deepEqual(successes(s), [], label);
    }
  });

  test('AC6.3.1 · classe de versão impede retorno legado mesmo sem adesão', t => {
    for (const common of [true, false]) {
      const s = scenario(t, { common });
      delete s.env.FABRICA_POLICY;
      delete s.env.FABRICA_PROOF;
      s.remote.rules = rules();
      const result = s.run({ flow: 'ship' });
      assert.equal(result.legacy === true, common, 'somente produto pode seguir pelo legado');
      assert.equal(result.status, common ? 0 : 1);
    }
  });

  test('AC6.3.2 · produto continua exigindo TDD e conserva o auto-merge de 04b', t => {
    const s = scenario(t, { common: true });
    const missing = reconcile(s);
    assert.match(missing.stderr, /missing:tdd/);
    assert.deepEqual(successes(s), []);
    const control = scenario(t, { common: true });
    productProof(control);
    const result = control.run();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(successes(control), [review, validation]);
    assert.ok(result.calls.some(args => args.includes('--auto') && args.includes('--match-head-commit') && args.includes(headSha)));
  });

  test('AC6.3.2 · revisão integral, independência e medições do mesmo ensaio', t => {
    for (const [label, mutate, category] of [
      ['eixo incompleto', (_, p) => p.review.assignments[1].files.pop()],
      ['mesma execução nos eixos', (_, p) => { p.review.returns[1].executionId = p.review.returns[0].executionId; }],
      ['validador também revisor', (_, p) => { p.review.returns[0].executionId = p.validation.executionId; }],
      ['revisão herdada', (_, p) => { p.review.returns[0].revision = 'd'.repeat(64); }, 'stale'],
      ['outra execução', r => { r.executionId = 'old'; }, 'mismatch'],
      ['outra revisão', r => { r.revision = 'd'.repeat(64); }, 'stale'],
      ['outra versão', (r, p) => { p.material.release = trial('0.6.2', r.revision, r.executionId); }, 'mismatch'],
      ['inspeção', r => { r.package.inspection = 'FAIL'; }, 'rejected'],
      ['versão inspecionada', r => { r.package.observedVersion = prior; }, 'mismatch'],
      ['instalação', r => { r.installation.exitCode = 1; }, 'rejected'],
      ['hash instalado', r => { r.installation.observedSha256 = 'e'.repeat(64); }, 'mismatch'],
      ['versão instalada', r => { r.installation.observedVersion = prior; }, 'mismatch'],
      ['destino', r => { r.rollback.isolatedTarget = 'other'; }, 'mismatch'],
      ['origem do retorno', r => { r.rollback.fromSha256 = r.rollback.previousSha256; }, 'mismatch'],
      ['retorno incompleto', r => { delete r.rollback.observedSha256; }, 'missing'],
      ['hash restaurado', r => { r.rollback.observedSha256 = r.package.sha256; }, 'mismatch'],
      ['versão restaurada', r => { r.rollback.observedVersion = next; }, 'mismatch'],
      ['processo', r => { r.rollback.exitCode = 1; }, 'rejected'],
    ]) {
      const s = scenario(t);
      mutate(s.proof.material.release, s.proof);
      const result = reconcile(s);
      assert.equal(result.status, 1, label);
      assert.deepEqual(successes(s), [], label);
      assert.match(result.stderr, category ? new RegExp('E_QUALITY:' + category + ':') : /E_QUALITY:/, label);
    }
  });

  function rejectReview(s) {
    s.proof.review.returns[0].findings.push({ priority: 1, title: 'Versão incorreta', body: 'Revisão reprovada.',
      confidence: 1, file_path: 'package.json', line_start: 1, line_end: 1 });
  }

  function rejectValidation(s) {
    const v = s.proof.validation;
    v.current.result.status = 'FAIL';
    v.sourceDigest = v.current.responseDigest = sha256(JSON.stringify(v.current.result));
  }

  function emptyFirstResponse(remote, applied) {
    remote.postResponse = (status, index) => {
      if (index !== 1) return status;
      // O simulador insere o status antes de chamar postResponse.
      if (!applied) remote.session.statuses.shift();
      return undefined;
    };
  }

  test('Q71.1 AC6.4 e AC6.7 primeira negativa de versão e retomada após resposta vazia', t => {
    const attempts = ['normal', 'vazia com efeito', 'vazia sem efeito'].map(mode => {
      const s = scenario(t);
      const { remote } = s;
      rejectValidation(s);
      if (mode !== 'normal') {
        // Dois controles reprovados tornam observável a interrupção após o primeiro POST.
        rejectReview(s);
        emptyFirstResponse(remote, mode === 'vazia com efeito');
      }
      const first = reconcile(s);
      assert.equal(first.status, 1);
      assert.match(first.stderr, mode === 'normal' ? /E_QUALITY:rejected:gates/ : /E_QUALITY:rejected:review/);
      delete remote.postResponse;
      const file = receiptFile(s);
      const initial = json(file);
      const states = latest(s);
      const retry = reconcile(s);
      const again = reconcile(s);
      return { mode, s, first, initial, states, retry, again, final: json(file) };
    });
    assert.deepEqual(attempts.map(({ first }) => first.calls.filter(post).length), [1, 1, 1],
      'um POST inicial em cada caso, inclusive com zero bytes e outro controle devido');
    for (const { mode, s, first, initial, states, retry, again, final } of attempts) {
      const empty = mode !== 'normal', applied = mode !== 'vazia sem efeito';
      const affected = empty ? [review, validation] : [validation];
      if (empty) assert.match(first.stderr, /Retirada pendente\./);
      assert.deepEqual(states, empty ? [applied ? 'failure' : undefined, undefined] : [undefined, 'failure']);
      assert.deepEqual(initial.withdrawal, affected);
      assert.equal(initial.actions[0].context, affected[0]);
      assert.equal(Boolean(initial.actions[0].confirmed), applied);
      assert.deepEqual([retry.status, again.status], [1, 1]);
      assert.deepEqual([retry, again].map(r => r.calls.filter(post).length), [affected.length - Number(applied), 0]);
      assert.equal(final.ref, initial.ref);
      const history = s.remote.session.statuses.toReversed();
      assert.deepEqual(history.map(row => [row.context, row.state, row.description]),
        affected.map(context => [context, 'failure', initial.ref]));
      assert.deepEqual(final.actions.map(a => [a.context, a.confirmed, a.id]),
        history.map(row => [row.context, true, row.id]));
      assert.ok(!s.remote.session.armed);
    }
  });

  test('Q72.1 AC6.4/7 · rota inválida mantém o diagnóstico sem publicar pela prova de outro PR', t => {
    const s = scenario(t);
    s.proof.route = 'invalid';
    s.proof.proven.prNumber = number + 1;
    const result = reconcile(s);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /E_QUALITY:rejected:route/);
    assert.equal(result.calls.filter(post).length, 0, 'prova de outro PR não autoriza POST');
    assert.deepEqual(s.remote.session.statuses, []);
  });

  function pendingValidation(s) {
    rejectValidation(s);
    emptyFirstResponse(s.remote, false);
    const first = reconcile(s);
    delete s.remote.postResponse;
    assert.equal(first.status, 1);
    assert.match(first.stderr, /E_QUALITY:rejected:gates/);
    assert.match(first.stderr, /Retirada pendente/);
    assert.equal(first.calls.filter(post).length, 1);
    assert.deepEqual(s.remote.session.statuses, []);
    const file = receiptFile(s);
    const initial = json(file);
    assert.deepEqual(initial.actions.map(a => [a.context, a.state, Boolean(a.confirmed)]),
      [[validation, 'failure', false]]);
    return { file, initial };
  }

  test('Q72.2 AC6.4/7 · recuperar exclusividade sem eventos não reativa a negativa sem efeito', t => {
    const s = scenario(t);
    const { file, initial } = pendingValidation(s);
    s.remote.shared = true;
    const shared = reconcile(s);
    assert.equal(shared.status, 1);
    assert.match(shared.stderr, /ponta compartilhada, reavaliar/);
    assert.equal(shared.calls.filter(post).length, 0);
    const suspended = json(file);
    assert.equal(suspended.suspended, true);
    assert.deepEqual(suspended.actions, initial.actions);

    s.remote.shared = false;
    for (const attempt of [1, 2]) {
      const retry = reconcile(s);
      assert.equal(retry.status, 1);
      assert.equal(retry.calls.filter(post).length, 0, 'POST pela avaliação suspensa na retomada ' + attempt);
      assert.deepEqual(s.remote.session.statuses, []);
      const current = json(file);
      assert.equal(current.suspended, true);
      assert.equal(current.suspendedAt, suspended.suspendedAt);
      assert.deepEqual(current.generation, []);
      assert.equal(current.ref, initial.ref);
      assert.equal(current.user, initial.user);
      assert.deepEqual(current.withdrawal, [validation]);
      assert.deepEqual(current.actions, initial.actions);
    }
  });

  function changeTitleBeforePost(s) {
    rejectValidation(s);
    s.remote.pullResponse = (pr, read) => read < 3 ? pr : { ...pr, title: 'chore(main): release ' + prior };
  }

  test('Q72.3 AC6.4/7 · título divergente dos gerados na terceira leitura impede a negativa', t => {
    const s = scenario(t);
    changeTitleBeforePost(s);
    const result = reconcile(s);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /E_QUALITY:rejected:gates/);
    assert.ok(result.calls.filter(pull).length >= 3);
    assert.equal(result.calls.filter(post).length, 0, 'título de outra versão não autoriza POST');
    assert.deepEqual(s.remote.session.statuses, []);
  });

  test('Q73.1 AC6.4/7 · primeira negativa só nos controles explicitamente reprovados', t => {
    function attempt(change, reason) {
      const s = scenario(t);
      change(s);
      const result = reconcile(s);
      assert.equal(result.status, 1);
      assert.match(result.stderr, reason);
      const history = s.remote.session.statuses.toReversed();
      assert.equal(result.calls.filter(post).length, history.length);
      assert.ok(history.every(row => row.state === 'failure'));
      return history.map(row => row.context);
    }
    assert.deepEqual({
      review: attempt(s => { rejectReview(s); delete s.proof.validation.current; }, /rejected:review/),
      validation: attempt(s => { rejectValidation(s); delete s.proof.review.returns; }, /missing:review/),
      both: attempt(s => { rejectReview(s); rejectValidation(s); }, /rejected:review/),
      missing: attempt(s => { delete s.proof.validation.current; }, /missing:validation/),
    }, { review: [review], validation: [validation], both: [review, validation], missing: [] });
  });

  for (const change of ['prova', 'título']) {
    test('Q73.2 AC6.4/7 · restaurar ' + change + ' não reativa a negativa sem efeito', t => {
      const s = scenario(t);
      const eligible = structuredClone(s.proof.validation);
      const { title } = s.remote;
      const { file, initial } = pendingValidation(s);
      const rejected = s.proof.validation;
      if (change === 'prova') s.proof.validation = eligible;
      else s.remote.title = 'chore(main): release ' + prior;
      const changed = reconcile(s);
      const invalidated = json(file);
      s.proof.validation = rejected;
      s.remote.title = title;
      const restored = reconcile(s);
      assert.deepEqual([changed.status, restored.status], [1, 1]);
      assert.deepEqual([changed, restored].map(r => r.calls.filter(post).length), [0, 0],
        'nenhum POST ao substituir ou restaurar ' + change);
      assert.deepEqual(s.remote.session.statuses, []);
      for (const current of [invalidated, json(file)]) {
        assert.equal(current.suspended, true);
        assert.ok(current.suspendedAt > 0);
        assert.equal(current.suspendedAt, invalidated.suspendedAt);
        assert.equal(current.ref, initial.ref);
        assert.equal(current.user, initial.user);
        assert.deepEqual(current.actions, initial.actions);
        assert.deepEqual(current.withdrawal, [validation]);
      }
    });
  }

  test('Q73.3 AC6.4/7 · após avanço da base e rearme só desarma o componente confirmado', t => {
    function attempt(name) {
      const s = scenario(t);
      rejectValidation(s);
      const advanced = 'c'.repeat(40);
      const updated = json(config);
      updated.packages['.'].component = name;
      s.trees[advanced] = { ...s.trees[baseSha], [config]: JSON.stringify(updated) };
      s.remote.secondPull = pr => {
        // A avaliação ainda vê a base anterior. A próxima consulta já vê o avanço e o rearme.
        const observed = structuredClone(pr);
        pr.base.sha = advanced;
        s.remote.session.armed = true;
        return observed;
      };
      const { calls, status, stderr } = reconcile(s);
      assert.equal(status, 1);
      assert.match(stderr, /E_QUALITY:rejected:gates/);
      assert.ok(calls.filter(pull).length >= 3);
      assert.equal(calls.filter(post).length, 0);
      const disable = calls.findIndex(args => args.includes('--disable-auto'));
      if (disable >= 0) assert.ok(calls.slice(disable + 1).some(pull));
      return { disables: calls.filter(args => args.includes('--disable-auto')).length, armed: s.remote.session.armed };
    }
    assert.deepEqual({ changed: attempt('other'), same: attempt(component) }, {
      changed: { disables: 0, armed: true }, same: { disables: 1, armed: false },
    });
  });

  for (const [field, reason] of [['route', /E_QUALITY:missing:route\b/], ['review.files', /E_QUALITY:missing:review\b/]]) {
    test('Q74.2 AC6.4/7 · ausência isolada de ' + field + ' recusa sem publicar negativa', t => {
      const s = scenario(t);
      if (field === 'route') delete s.proof.route;
      else delete s.proof.review.files;
      const result = reconcile(s);
      assert.equal(result.status, 1);
      assert.match(result.stderr, reason);
      assert.equal(result.calls.filter(post).length, 0);
      assert.deepEqual(s.remote.session.statuses, []);
    });
  }

  test('Q99.4 AC6.4/7 · retomada com leitura inconclusiva preserva o aviso de desarme pendente', t => {
    const s = scenario(t);
    const { remote } = s;
    remote.rearmAfterReview = true;
    remote.ignoreDisable = true;
    const first = reconcile(s);
    assert.equal(first.status, 1);
    assert.deepEqual(latest(s), ['success', 'pending']);
    assert.match(first.stderr, /Desarme pendente\./);
    assert.doesNotMatch(first.stderr, /Leitura inconclusiva/);
    const file = receiptFile(s);
    const { actions } = json(file);
    const disables = actions.filter(a => a.operation === 'disable');
    assert.deepEqual(disables.map(a => Boolean(a.confirmed)), [false]);
    assert.deepEqual(disables[0].target, s.proof.proven);

    remote.session.armed = false;
    delete remote.rearmAfterReview;
    delete remote.ignoreDisable;
    let failedRead = false;
    remote.secondRepo = () => { failedRead = true; throw Error('Falha de leitura'); };
    const { status, stdout, stderr, calls } = reconcile(s);
    assert.ok(failedRead);
    assert.equal(status, 1);
    assert.equal(stdout, '');
    assert.deepEqual(latest(s), ['success', 'pending']);
    assert.deepEqual(json(file).actions, actions);
    assert.deepEqual(calls.filter(args => post(args) || args.some(arg =>
      ['POST', 'PUT', 'PATCH', 'DELETE', '--disable-auto', '--auto'].includes(arg))), []);
    for (const notice of ['Desarme pendente.', 'Leitura inconclusiva na entrega. Confirmação pendente. Retome com reconcile.']) {
      assert.equal(stderr.split(notice).length - 1, 1, `Esperado uma vez: ${notice} Recebido: ${stderr}`);
    }
  });

  test('Q99.2 AC6.4/7 · sem inventário nem autores, retornos válidos não justificam negativa', t => {
    const s = scenario(t);
    delete s.proof.review.files;
    delete s.proof.review.authors;
    const result = reconcile(s);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /E_QUALITY:missing:review\b/);
    assert.equal(result.calls.filter(post).length, 0);
    assert.deepEqual(s.remote.session.statuses, []);
  });

  for (const authors of [true, false]) {
    const suffix = authors ? '' : ' · Q99.2 sem autores';
    test('Q75.2 AC6.4/7 · retornos inválidos sem inventário reprovam apenas a revisão' + suffix, t => {
      const s = scenario(t);
      delete s.proof.review.files;
      if (!authors) delete s.proof.review.authors;
      s.proof.review.returns = {};
      const result = reconcile(s);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, '');
      assert.match(result.stderr, /E_QUALITY:missing:review\b/);
      assert.equal(result.calls.filter(post).length, 1);
      assert.deepEqual(latest(s), ['failure', undefined]);
    });
  }

  test('Q75.3 AC6.4/7 · hash de segurança inválido em disco reprova ambos mesmo após ausência de evidência de revisão', t => {
    const s = scenario(t);
    const { root, reportPath, report } = s.proof.material;
    const disk = json(path.join(root, reportPath));
    assert.deepEqual(disk, report);
    assert.ok(disk.review.evidence);
    delete disk.review.evidence;
    disk.security.checks[0].evidence.sha256 = 'z'.repeat(64);
    write(root, reportPath, disk);
    const result = reconcile(s);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /E_QUALITY:missing:quality\b/);
    assert.equal(result.calls.filter(post).length, 2);
    assert.deepEqual(latest(s), ['failure', 'failure']);
  });

  const withoutInventory = change => s => {
    delete s.proof.review.files;
    change(s);
  };

  const stalePrivateAuthor = field => withoutInventory(({ proof }) => {
    delete proof.review.authors;
    const { root, reportPath, report, contextDigest } = proof.material;
    const disk = json(path.join(root, reportPath));
    assert.deepEqual(report, disk);
    assert.equal(report.review.revision, proof.review.revision);
    assert.equal(report.review.context_digest, contextDigest);
    const [first, second] = proof.review.returns;
    assert.notEqual(second.executionId.toLowerCase(), first.executionId.toLowerCase());
    assert.notEqual(second.executionId.toLowerCase(), disk.review.author.toLowerCase());
    report.review.author = second.executionId;
    report.review[field] = sha256('outra avaliação');
    assert.notEqual(report.review[field], disk.review[field]);
  });

  const differentPrivateAuthor = ({ collision, stale }) => withoutInventory(({ proof }) => {
    delete proof.review.authors;
    const { root, reportPath, report, contextDigest } = proof.material;
    const disk = json(path.join(root, reportPath));
    assert.deepEqual(report, disk);
    assert.equal(disk.review.revision, proof.review.revision);
    assert.equal(disk.review.context_digest, contextDigest);
    report.review.author = 'fixture-private-author';
    if (stale) {
      report.review[stale] = sha256('outra avaliação');
      assert.notEqual(report.review[stale], disk.review[stale]);
    }
    const [first, second] = proof.review.returns;
    const { author } = disk.review;
    assert.notEqual(author.toUpperCase(), author);
    if (collision) second.executionId = author.toUpperCase();
    const ids = [first.executionId, second.executionId, report.review.author, author];
    assert.equal(new Set(ids.map(id => id.toLowerCase())).size, collision ? 3 : 4);
  });

  const diskOnly = change => s => {
    const { root, reportPath, report } = s.proof.material;
    const disk = json(path.join(root, reportPath));
    assert.deepEqual(disk, report);
    change(disk, disk.security.checks[0], root);
    write(root, reportPath, disk);
  };

  const withoutPath = malformed => diskOnly(({ review }, { evidence }) => {
    delete review.evidence;
    delete evidence.path;
    if (malformed) evidence.sha256 = 'z'.repeat(64);
  });

  for (const [label, change, cause, failures] of [
    ['Q76.1 sem inventário com BLOCKED', withoutInventory(s => {
      s.proof.review.returns[0].status = 'BLOCKED';
    }), 'missing:review', [review]],
    ['Q76.1 sem inventário com P1', withoutInventory(rejectReview), 'missing:review', [review]],
    ['Q76.2 revisão nula com FAIL', diskOnly((disk, check) => {
      disk.review = null;
      check.status = 'FAIL';
    }), 'missing:quality', [review, validation]],
    ['Q76.2 só revisão nula', diskOnly(disk => { disk.review = null; }), 'missing:quality', []],
    ['Q76.2 sem caminho com hash inválido', withoutPath(true), 'missing:quality', [review, validation]],
    ['Q76.2 sem caminho com hash válido', withoutPath(false), 'missing:quality', []],
    ['Q76.3 documentação reprovada sem segurança', diskOnly(({ review }) => {
      delete review.security_reviewed;
      review.documentation_current = false;
    }), 'mismatch:quality', [review]],
    ['Q76.3 segurança reprovada sem documentação', diskOnly(({ review }) => {
      delete review.documentation_current;
      review.security_reviewed = false;
    }), 'mismatch:quality', [review]],
    ['Q76.3 independência negada sem autor', diskOnly(({ review }) => {
      delete review.author;
      review.independent = false;
    }), 'mismatch:quality', [review]],
    ['Q77.1 sem inventário com execução repetida entre eixos', withoutInventory(({ proof }) => {
      const [first, second] = proof.review.returns;
      second.executionId = first.executionId.toUpperCase();
    }), 'missing:review', [review]],
    ['Q77.1 sem inventário com execução do autor', withoutInventory(({ proof }) => {
      proof.review.returns[0].executionId = proof.review.authors[0].toUpperCase();
    }), 'missing:review', [review]],
    ['Q100.2 sem inventário nem autores, segundo retorno do autor do relatório em outra caixa',
      withoutInventory(({ proof }) => {
        delete proof.review.authors;
        const { author } = proof.material.report.review;
        assert.notEqual(author.toUpperCase(), author);
        proof.review.returns[1].executionId = author.toUpperCase();
      }), 'missing:review', [review]],
    ['Q101.2 autor privado de outra revisão', stalePrivateAuthor('revision'), 'missing:review', []],
    ['Q101.2 autor privado de outro contexto', stalePrivateAuthor('context_digest'), 'missing:review', []],
    ['Q102.1 segundo retorno do autor só em disco, autor privado distinto',
      differentPrivateAuthor({ collision: true }), 'missing:review', [review]],
    ['Q102.1 segundo retorno do autor só em disco, revisão privada vencida',
      differentPrivateAuthor({ collision: true, stale: 'revision' }), 'missing:review', [review]],
    ['Q102.1 segundo retorno do autor só em disco, contexto privado vencido',
      differentPrivateAuthor({ collision: true, stale: 'context_digest' }), 'missing:review', [review]],
    ['Q102.2 autores divergentes, retornos independentes',
      differentPrivateAuthor({ collision: false }), 'missing:review', []],
    ['Q77.2 revisão nula e impacto inválido no disco', diskOnly(disk => {
      disk.review = null;
      assert.ok(disk.changes[0].reason.trim());
      disk.changes[0].impact = 'invalid';
    }), 'missing:quality', [review, validation]],
    ['Q77.2 hash inválido só na base privada', ({ proof }) => {
      const { files } = proof.material.report.baseline;
      const [file] = Object.keys(files);
      assert.ok(file);
      files[file] = 'z'.repeat(64);
    }, 'mismatch:proof', [review, validation]],
    ['Q79.2 revisão nula e caminho não textual com impacto inválido no disco', diskOnly(disk => {
      disk.review = null;
      const change = disk.changes[0];
      assert.ok(change.reason.trim());
      change.path = { toString: null };
      change.impact = 'invalid';
    }), 'missing:quality', [review, validation]],
    ['Q79.2 revisão nula e ID não textual de achado aberto no disco', diskOnly((disk, _, root) => {
      disk.review = null;
      disk.security.findings.push({ id: { toString: null }, severity: 'high', status: 'open',
        evidence: write(root, bootstrap + '/finding.txt', 'Fixture') });
    }), 'missing:quality', [review, validation]],
  ]) {
    test(label + ' · AC6.4/7 primeira negativa por controle', t => {
      const s = scenario(t);
      change(s);
      const { status, stdout, stderr, calls } = reconcile(s);
      assert.equal(status, 1);
      assert.equal(stdout, '');
      const publication = { posts: calls.filter(post).length, states: latest(s) };
      assert.match(stderr, new RegExp('^E_QUALITY:' + cause + '\\b'),
        'Esperado E_QUALITY:' + cause + ', recebido ' + stderr + ' ' + JSON.stringify(publication));
      assert.deepEqual(publication, {
        posts: failures.length,
        states: [review, validation].map(context => failures.includes(context) ? 'failure' : undefined),
      });
    });
  }

  function withFixtureReads({ root, reportPath }, file, observe, run) {
    const identity = file => fs.statSync(path.join(root, file), { bigint: true });
    const target = identity(file), report = identity(reportPath);
    const read = fs.readFileSync;
    try {
      fs.readFileSync = (fd, ...args) => {
        const bytes = read(fd, ...args);
        if (typeof fd !== 'number') return bytes;
        const { dev, ino } = fs.fstatSync(fd, { bigint: true });
        if (dev === report.dev && ino === report.ino) return observe('R', bytes);
        if (dev === target.dev && ino === target.ino) return observe('target', bytes);
        return bytes;
      };
      return run();
    } finally {
      fs.readFileSync = read;
      syncBuiltinESMExports();
    }
  }

  // R delimita a leitura do relatório e sua reconferência. Só a instrução
  // exclusiva da fixture muda de bytes, inclusive nas reavaliações de reconcile.
  function withInstructionReads(material, ref, pattern, run, repeated = false) {
    let trace = '', index = 0;
    const result = withFixtureReads(material, ref.path, (file, bytes) => {
      if (file === 'R') trace += 'R';
      else {
        if (pattern[index++ % pattern.length] === 'B') bytes.write('B');
        trace += bytes.toString('utf8');
      }
      return bytes;
    }, run);
    const cycle = 'R' + pattern.slice(0, 2) + 'R' + pattern[2];
    assert.match(trace, new RegExp('^(?:' + cycle + ')' + (repeated ? '+' : '') + '$'));
    return result;
  }

  function inspectDecision(proof, observe, cause, origin = 'quality') {
    const expected = { ...proof.proven }, delivered = structuredClone(proof.material.evaluated);
    const onRejected = [];
    const input = { ...proof, expected, material: { ...proof.material, delivered } };
    const decision = observe(() => decideF6(input, {
      generated: { target: expected, delivered, version: next },
      withdrawal: { suspended: false, onRejected: controls => onRejected.push(controls) },
    }));
    assert.equal(decision.eligible, false);
    assert.equal(decision.reason, 'E_QUALITY:' + cause + ':' + origin);
    return { lost: decision.lost, onRejected };
  }

  for (const [label, change, cause, rejected] of [
    ['PASS vencido', () => {}, 'stale:review', false],
    ['BLOCKED vencido', (_, second) => { second.status = 'BLOCKED'; }, 'stale:review', false],
    ['autor em outra caixa no retorno vencido', (r, second) => {
      second.executionId = r.authors[0].toUpperCase();
    }, 'stale:review', false],
    ['BLOCKED vencido sem inventário', (r, second) => {
      delete r.files;
      second.status = 'BLOCKED';
    }, 'missing:review', false],
    ['revisão vencida com BLOCKED de retorno atual', (r, second) => {
      [r.revision, second.revision] = [second.revision, r.revision];
      second.status = 'BLOCKED';
    }, 'stale:revision', false],
    ['primeiro BLOCKED vigente e segundo vencido', r => {
      r.returns[0].status = 'BLOCKED';
    }, 'stale:review', true],
    ['inventário malformado e segundo vencido', r => { r.files = {}; }, 'rejected:review', true],
  ]) {
    test('Q99.8a AC6.4/7 · primeira negativa de versão · ' + label, t => {
      const s = scenario(t);
      const r = s.proof.review, second = r.returns[1];
      second.revision = sha256('revisão anterior');
      change(r, second);
      const decision = inspectDecision(s.proof, run => run(), ...cause.split(':'));
      const { status, stdout, stderr, calls } = reconcile(s);
      assert.equal(status, 1);
      assert.equal(stdout, '');
      assert.match(stderr, new RegExp('^E_QUALITY:' + cause + '\\b'));
      assert.deepEqual({ ...decision, posts: calls.filter(post).length, states: latest(s) }, {
        lost: { review: true, validation: false },
        onRejected: [{ review: rejected, validation: false }],
        posts: rejected ? 1 : 0, states: [rejected ? 'failure' : undefined, undefined],
      });
    });
  }

  const malformedDigest = 'z'.repeat(64);
  for (const [label, fields, cause, rejected] of [
    ['sem contextDigest', { contextDigest: undefined }, 'missing', false],
    ['proofDigest inválido', { proofDigest: malformedDigest }, 'rejected', true],
    ['sem contextDigest e proofDigest inválido', { contextDigest: undefined, proofDigest: malformedDigest }, 'missing', true],
    ['sem proofDigest', { proofDigest: null }, 'missing', false],
    ['sem proofDigest e contextDigest inválido', { proofDigest: null, contextDigest: malformedDigest }, 'missing', true],
  ]) {
    test('Q99.13a/b AC6.4/7 · primeira negativa de versão · ' + label, t => {
      const s = scenario(t);
      Object.assign(s.proof.material, fields);
      const { onRejected } = inspectDecision(s.proof, run => run(), cause, 'material');
      const { status, stdout, stderr, calls } = reconcile(s);
      assert.equal(status, 1);
      assert.equal(stdout, '');
      assert.match(stderr, new RegExp('^E_QUALITY:' + cause + ':material\\b'));
      assert.ok(!s.remote.session.armed);
      assert.deepEqual({ onRejected, posts: calls.filter(post).length, states: latest(s) }, {
        onRejected: [{ review: rejected, validation: rejected }],
        posts: rejected ? 2 : 0,
        states: rejected ? ['failure', 'failure'] : [undefined, undefined],
      });
    });
  }

  const partialReview = authors => ({ review: r, material }) => {
    delete r.files;
    delete material.report.review.author;
    if (authors !== undefined) r.authors = authors;
  };
  const evaluatedMode = (mode, omitContext = false) => ({ material }) => {
    const blob = material.evaluated.head['package.json'];
    if (mode === undefined) delete blob.mode;
    else blob.mode = mode;
    if (omitContext) delete material.contextDigest;
  };
  for (const [label, change, cause, failures] of [
    ['a · autor numérico', partialReview([42]), 'missing:review', [review]],
    ['a · autor com espaço inicial', partialReview([' autor']), 'missing:review', [review]],
    ['a · lista vazia', partialReview([]), 'missing:review', [review]],
    ['a · lista válida', partialReview(), 'missing:review', []],
    ['b · modo numérico', evaluatedMode(42), 'mismatch:inventory', [review, validation]],
    ['b · modo 100600', evaluatedMode('100600'), 'mismatch:inventory', [review, validation]],
    ['b · modo numérico sem contexto', evaluatedMode(42, true), 'missing:material', [review, validation]],
    ['b · modo 100600 sem contexto', evaluatedMode('100600', true), 'missing:material', [review, validation]],
    ['b · modo 100755 divergente', evaluatedMode('100755'), 'mismatch:inventory', []],
    ['b · modo ausente', evaluatedMode(), 'missing:blob', []],
  ]) {
    test('Q107' + label + ' · AC6.4/7 primeira negativa de versão', t => {
      const s = scenario(t);
      change(s.proof);
      const { status, stdout, stderr, calls } = reconcile(s);
      assert.equal(status, 1);
      assert.equal(stdout, '');
      assert.match(stderr, new RegExp('^E_QUALITY:' + cause + '\\b'));
      assert.ok(!s.remote.session.armed);
      assert.deepEqual({ posts: calls.filter(post).length, states: latest(s) }, {
        posts: failures.length,
        states: [review, validation].map(context => failures.includes(context) ? 'failure' : undefined),
      });
    });
  }

  const withoutRevision = change => ({ material, review: r }, second) => {
    delete material.revision;
    r.revision = r.returns[0].revision = second.revision;
    change(r, second);
  };
  const splitTechnical = lastId => ({ review: r }) => {
    const [technical] = r.assignments, [first] = r.returns;
    const files = technical.files.splice(1);
    assert.ok(files.length);
    r.assignments.push({ ...technical, assignmentId: 'T2', files });
    const id = lastId ?? technical.assignmentId;
    r.returns.push({ ...first, assignmentId: id, assignment: id, executionId: 'fixture-third' });
  };
  const stalePair = role => ({ review: r }, second) => {
    r.returns[0].revision = second.revision;
    for (const row of r.assignments) row.role = role;
  };
  const omit = (change, field) => (proof, second) => {
    change(proof, second);
    if (field === 'evidence') delete second.evidence;
    else delete proof.review[field];
  };

  for (const [label, change, cause, rejected] of [
    ['a · sem revisão do material, PASS antigos', withoutRevision(() => {}), 'missing:material', false],
    ['a · sem revisão do material, BLOCKED antigo', withoutRevision((_, second) => {
      second.status = 'BLOCKED';
    }), 'missing:material', false],
    ['a · sem revisão do material, colisão antiga', withoutRevision((r, second) => {
      second.executionId = r.authors[0].toUpperCase();
    }), 'missing:material', false],
    ['b · T1, R vencido, T2', splitTechnical('T2'), 'stale:review', false],
    ['b · T1, R vencido, T1 duplicado', splitTechnical(), 'stale:review', true],
    ['b · T1, R vencido, ID alheio', splitTechnical('T3'), 'stale:review', true],
    ['b · dois vencidos com deep-reviewer', stalePair('deep-reviewer'), 'stale:review', false],
    ['b · dois vencidos com peer-reviewer', stalePair('peer-reviewer'), 'stale:review', false],
    ['b · dois vencidos com papel inválido', stalePair('invalid'), 'stale:review', true],
    ['b · Q103a/b · dois vencidos sem autores, papel válido',
      omit(stalePair('deep-reviewer'), 'authors'), 'missing:author', false],
    ['b · Q103a/b · dois vencidos sem autores, papel inválido',
      omit(stalePair('invalid'), 'authors'), 'missing:author', true],
    ['b · Q103a/b · dois vencidos sem evidência do segundo, papel válido',
      omit(stalePair('deep-reviewer'), 'evidence'), 'stale:review', false],
    ['b · Q103a/b · dois vencidos sem evidência do segundo, papel inválido',
      omit(stalePair('invalid'), 'evidence'), 'stale:review', true],
    ['b · Q103a/b · T1, R vencido, T2 sem inventário',
      omit(splitTechnical('T2'), 'files'), 'missing:review', false],
    ['b · Q103a/b · T1, R vencido, T1 duplicado sem inventário',
      omit(splitTechnical(), 'files'), 'missing:review', true],
    ['b · Q103a/b · T1, R vencido sem evidência, T2',
      omit(splitTechnical('T2'), 'evidence'), 'missing:review', false],
    ['b · Q103a/b · T1, R vencido sem evidência, T1 duplicado',
      omit(splitTechnical(), 'evidence'), 'missing:review', true],
    ['b · Q104a/b · T1, R vencido sem ID na atribuição, t2 em vez de T2', proof => {
      splitTechnical('t2')(proof);
      delete proof.review.assignments[1].assignmentId;
    }, 'missing:review', true],
  ]) {
    test('Q99.9' + label + ' · AC6.4/7 primeira negativa de versão', t => {
      const s = scenario(t);
      const second = s.proof.review.returns[1];
      second.revision = sha256('revisão anterior');
      change(s.proof, second);
      const decision = inspectDecision(s.proof, run => run(), ...cause.split(':'));
      const { status, stdout, stderr, calls } = reconcile(s);
      assert.equal(status, 1);
      assert.equal(stdout, '');
      assert.match(stderr, new RegExp('^E_QUALITY:' + cause + '\\b'));
      assert.deepEqual({ ...decision, posts: calls.filter(post).length, states: latest(s) }, {
        lost: { review: true, validation: cause === 'missing:material' },
        onRejected: [{ review: rejected, validation: false }],
        posts: rejected ? 1 : 0, states: [rejected ? 'failure' : undefined, undefined],
      });
    });
  }

  for (const [pattern, malformed, cause] of [
    ['ABA', false, 'inconclusive'],
    ['ABA', true, 'rejected'],
    ['ABB', false, 'inconclusive'],
    ['AAA', false, 'mismatch'],
  ]) {
    test('Q77.3 AC6.4/7 · ' + pattern + (malformed ? ' Q78 rejeição anterior' : ''), t => {
      const s = scenario(t);
      const { material } = s.proof;
      const { root, reportPath, contextPath } = material;
      const ref = write(root, bootstrap + '/instruction.txt', 'A');
      diskOnly((disk, check) => {
        disk.context.instructions = [ref, ref];
        if (malformed) disk.context.instructions.unshift({ ...ref, sha256: 'invalid' });
        check.status = 'FAIL';
      })(s);
      const observe = (run, repeated) => withInstructionReads(material, ref, pattern, run, repeated);
      const stable = pattern === 'AAA';
      const onLosses = [];
      const validate = () => validateShipQuality(root, {
        reportPath, contextPath, required: true, includeCause: true,
        onLosses: (lost, rejected) => onLosses.push({ lost: lost.common, rejected: rejected.common }),
      });
      if (stable) {
        assert.equal(withInstructionReads(material, ref, 'ABA', validate).cause, 'inconclusive');
        onLosses.length = 0;
      }
      const quality = observe(validate);
      const decision = inspectDecision(s.proof, observe, cause);
      let independent;
      if (malformed) {
        const proof = structuredClone(s.proof);
        rejectReview({ proof });
        independent = inspectDecision(proof, observe, cause);
      }
      const { status, stdout, stderr, calls } = observe(() => reconcile(s), true);
      assert.equal(quality.ok, false);
      assert.equal(quality.cause ?? 'inconclusive', cause);
      assert.equal(status, 1);
      assert.equal(stdout, '');
      assert.match(stderr, new RegExp('^E_QUALITY:' + cause + ':quality\\b'));
      const controls = { review: stable, validation: stable };
      assert.deepEqual({ onLosses, ...decision, independent,
        posts: calls.filter(post).length, states: latest(s) }, {
        onLosses: stable ? [{ lost: true, rejected: true }] : [],
        lost: controls, onRejected: [{ ...controls }],
        independent: malformed ? {
          lost: { review: true, validation: false }, onRejected: [{ review: true, validation: false }],
        } : undefined,
        posts: stable ? 2 : 0,
        states: stable ? ['failure', 'failure'] : [undefined, undefined],
      });
    });
  }

  for (const [label, cause, cycle] of [
    ['versão 2 estável', 'rejected', 'RCRC'],
    ['versão 2 com bytes alterados', 'rejected', 'RCRB'],
    ['versão 2 com erro de releitura', 'rejected', 'RCR!'],
    ['versão ausente estável', 'missing', 'RCRC'],
  ]) {
    test('Q79.1 AC6.4/7 · contexto independente de ' + label, t => {
      const s = scenario(t);
      const { material } = s.proof;
      const { root, reportPath, contextPath } = material;
      const context = json(path.join(root, contextPath));
      if (cause === 'missing') delete context.schema_version;
      else context.schema_version = 2;
      write(root, contextPath, context);
      const reportBytes = fs.readFileSync(path.join(root, reportPath));
      const contextBytes = fs.readFileSync(path.join(root, contextPath));
      const changed = Buffer.concat([contextBytes, Buffer.from('\n')]);
      const reads = [], events = [];
      let trace;
      function observe(run, repeated = false) {
        trace = '';
        // Em reconcile, dois ciclos RC sem reconferência também formam RCRC.
        // Só interferir ali se a decisão isolada demonstrou a segunda leitura.
        const inject = !repeated || reads[1] === cycle;
        const result = withFixtureReads(material, contextPath, (file, bytes) => {
          if (file === 'R') trace += bytes.equals(reportBytes) ? 'R' : '?';
          else {
            // Apenas a releitura do contexto varia. B mantém o mesmo JSON.
            if (inject && trace.endsWith('RCR')) {
              if (cycle.endsWith('!')) {
                trace += '!';
                throw Error('fixture: falha na releitura do contexto');
              }
              if (cycle.endsWith('B')) bytes = changed;
            }
            trace += bytes.equals(contextBytes) ? 'C' : bytes.equals(changed) ? 'B' : '?';
          }
          return bytes;
        }, run);
        reads.push(trace);
        return result;
      }
      const onLosses = (lost, rejected) => events.push({ trace, lost: lost.common, rejected: rejected.common });
      onLosses.onUnavailable = () => events.push({ trace, unavailable: true });
      const quality = observe(() => validateShipQuality(root, {
        reportPath, contextPath, required: true, includeCause: true, onLosses,
      }));
      const decision = inspectDecision(s.proof, observe, cause);
      const { status, stdout, stderr, calls } = observe(() => reconcile(s), true);
      assert.equal(quality.ok, false);
      assert.equal(quality.cause, cause);
      assert.equal(status, 1);
      assert.equal(stdout, '');
      assert.match(stderr, new RegExp('^E_QUALITY:' + cause + ':quality\\b'));
      const stable = cycle === 'RCRC', rejected = stable && cause === 'rejected';
      assert.deepEqual({ producer: reads[0], inspection: reads[1], events, ...decision,
        posts: calls.filter(post).length, states: latest(s) }, {
        producer: cycle, inspection: cycle,
        events: stable ? [{ trace: cycle, lost: true, rejected }] : [{ trace: cycle, unavailable: true }],
        lost: { review: stable, validation: stable },
        onRejected: [{ review: rejected, validation: rejected }],
        posts: rejected ? 2 : 0,
        states: rejected ? ['failure', 'failure'] : [undefined, undefined],
      });
      assert.match(reads[2], new RegExp('^(?:' + cycle + ')+$'));
    });
  }

  test('Q74.3 AC6.4/7 · schema 2 sem evidência de revisão em disco reprova ambos na primeira decisão', t => {
    const s = scenario(t);
    const { root, reportPath, report } = s.proof.material;
    const disk = json(path.join(root, reportPath));
    assert.deepEqual(disk, report);
    assert.ok(disk.review.evidence);
    disk.schema_version = 2;
    delete disk.review.evidence;
    write(root, reportPath, disk);
    const result = reconcile(s);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /E_QUALITY:rejected:quality\b/);
    assert.equal(result.calls.filter(post).length, 2);
    assert.deepEqual(latest(s), ['failure', 'failure']);
  });

  test('Q74.4 AC6.4/7 · após troca de título antes do envio só a renovação comprovada permite publicar', t => {
    const s = scenario(t);
    changeTitleBeforePost(s);
    const first = reconcile(s);
    assert.equal(first.status, 1);
    assert.equal(first.calls.filter(post).length, 0);
    const file = receiptFile(s);
    const suspended = json(file);
    assert.equal(suspended.suspended, true);
    assert.ok(suspended.suspendedAt > 0);
    assert.deepEqual(suspended.withdrawal, [validation]);
    assert.deepEqual(suspended.actions, []);

    delete s.remote.pullResponse;
    const restored = reconcile(s);
    assert.equal(restored.status, 1);
    assert.equal(restored.calls.filter(post).length, 0);
    s.proof.validation.current.result.status = 'PASS';
    const record = renewalRecord(s.proof, suspended, []);
    s.proof.material.release.executionId = record.validation.executionId;
    const incomplete = reconcile(s);
    assert.equal(incomplete.status, 1);
    assert.equal(incomplete.calls.filter(post).length, 0);
    assert.deepEqual(json(file), suspended);

    write(s.dir, 'proof.json.renewal.json', record);
    const { calls } = approved(s);
    const history = endpoint('/commits/' + headSha + '/statuses');
    assert.ok(calls.slice(0, calls.findIndex(post)).some(args => history(args) && args.includes('--paginate')));
    const current = json(file);
    assert.notEqual(current.ref, suspended.ref);
    assert.deepEqual(current.previous, suspended);
    assert.equal(current.user, suspended.user);
    assert.equal(calls.filter(post).length, 4);
    assert.deepEqual(s.remote.session.statuses.toReversed().map(row => [row.context, row.state, row.description]),
      [[review, 'pending'], [validation, 'pending'], [review, 'success'], [validation, 'success']]
        .map(([context, state]) => [context, state, current.ref]));
  });

  test('Q85.2–4 AC6.4/7 · primeira negativa de versão com prova de validação incompleta', t => {
    // A serialização separa os gates originais da cópia, como na leitura da prova.
    const fixture = JSON.stringify(scenario(t).proof);
    const actual = {}, expected = {};
    function check(label, cause, rejected, change) {
      const input = JSON.parse(fixture);
      const { validation: v, material, proven } = input;
      const { result } = v.current;
      change(result, v, material.release);
      v.sourceDigest = v.current.responseDigest = sha256(JSON.stringify(result));
      input.expected = { ...proven };
      material.delivered = structuredClone(material.evaluated);
      const reports = [];
      const decision = decideF6(input, {
        generated: { target: input.expected, delivered: material.delivered, version: next },
        withdrawal: { suspended: false, onRejected: controls => reports.push(controls) },
      });
      assert.equal(decision.eligible, false, label);
      assert.equal(decision.reason, 'E_QUALITY:' + cause, label);
      assert.deepEqual(decision.lost, { review: false, validation: true }, label);
      assert.equal(reports.length, 1, label);
      assert.equal(reports[0].review, false, label);
      actual[label] = reports[0].validation;
      expected[label] = rejected;
    }
    const fail = gate => Object.assign(gate, { status: 'FAIL', origin: 'CODIGO' });
    check('Q85.2 sem cópia', 'missing:validation', false, (_, v) => { delete v.gates; });
    check('Q85.2 validador FAIL sem cópia', 'missing:validation', true, (r, v) => {
      r.status = 'FAIL';
      delete v.gates;
    });
    check('Q85.2 sem originais', 'missing:validation', false, r => { delete r.gates; });
    check('Q85.2 cópia FAIL sem originais', 'missing:validation', true, (r, v) => {
      delete r.gates;
      fail(v.gates.tests);
    });
    check('Q85.3 status omitido na cópia', 'rejected:gates', false, (_, v) => { delete v.gates.tests.status; });
    check('Q85.3 status nulo na origem', 'rejected:gates', false, r => { r.gates.tests.status = null; });
    check('Q85.3 inválido', 'rejected:gates', true, r => { r.gates.tests.status = 'UNKNOWN'; });
    check('Q85.3 FAIL na cópia', 'mismatch:gates', true, (_, v) => fail(v.gates.tests));
    check('Q85.3 outro gate FAIL', 'rejected:gates', true, r => {
      delete r.gates.tests.status;
      fail(r.gates.build);
    });
    for (const [label, reject] of [
      ['só falta', null], ['inspeção', trial => { trial.package.inspection = 'FAIL'; }],
      ['instalação', trial => { trial.installation.exitCode = 1; }],
      ['retorno', trial => { trial.rollback.exitCode = 1; }],
    ]) {
      check('Q85.4 ' + label, 'missing:release', !!reject, (_, __, trial) => {
        delete trial.rollback.observedVersion;
        reject?.(trial);
      });
    }
    check('Q87.2 original PASS sem texto', 'missing:validation', false, r => { delete r.evidence; });
    check('Q87.2 original FAIL sem texto', 'missing:validation', true, r => {
      delete r.evidence;
      fail(r.gates.tests);
    });
    for (const linked of [true, false]) {
      check('Q87.3 inspeção FAIL ' + (linked ? 'vinculada' : 'alheia'), 'rejected:release', linked, (_, __, trial) => {
        trial.package.inspection = 'FAIL';
        if (!linked) trial.executionId = 'old';
      });
      check('Q88.2 instalação 1 ' + (linked ? 'vinculada' : 'alheia'), 'rejected:release', linked, (_, __, trial) => {
        trial.installation.exitCode = 1;
        if (!linked) trial.installation.observedSha256 = sha256('outro-tarball');
      });
    }
    // A inspeção vinculada já está em Q87.3. Aqui só a versão observada diverge.
    check('Q88.2 inspeção FAIL de outra versão', 'rejected:release', false, (_, __, trial) => {
      trial.package.inspection = 'FAIL';
      trial.package.observedVersion = prior;
    });
    check('Q88.3 versão inválida', 'rejected:release', true, (_, __, trial) => { trial.version = '0.06.1'; });
    check('Q88.3 versão ausente', 'missing:release', false, (_, __, trial) => { delete trial.version; });
    check('Q88.3 versão divergente', 'mismatch:release', false, (_, __, trial) => { trial.version = '0.6.2'; });
    for (const otherFail of [false, true]) {
      check('Q88.4 dupla falta ' + (otherFail ? 'com FAIL' : 'isolada'), 'missing:validation', otherFail, r => {
        delete r.evidence;
        delete r.gates.tests.evidence;
        if (otherFail) fail(r.gates.build);
      });
    }
    for (const original of [true, false]) {
      check('Q88.4 evidência vazia ' + (original ? 'na origem' : 'na cópia'), 'missing:validation', true, (r, v) => {
        delete r.evidence;
        (original ? r : v).gates.tests.evidence = '';
      });
    }
    const withoutStatus = (record, origin = 'CODIGO') => {
      delete record.gates.tests.status;
      record.gates.tests.origin = origin;
    };
    check('Q89.2 CODIGO sem status no original', 'rejected:gates', false, r => withoutStatus(r));
    check('Q89.2 CODIGO com status nulo na cópia', 'rejected:gates', false, (_, v) => {
      Object.assign(v.gates.tests, { status: null, origin: 'CODIGO' });
    });
    check('Q89.2 origem inválida sem status', 'rejected:gates', true, r => withoutStatus(r, 'UNKNOWN'));
    check('Q89.2 evidência vazia sem status', 'rejected:gates', true, r => {
      withoutStatus(r);
      r.gates.tests.evidence = '';
    });
    check('Q89.2 CODIGO sem status e FAIL independente na cópia', 'rejected:gates', true, (r, v) => {
      withoutStatus(r);
      fail(v.gates.build);
    });
    let reads = 0;
    check('Q89.2 origem acessora sem status na cópia', 'rejected:gates', true, (_, v) => {
      delete v.gates.tests.status;
      Object.defineProperty(v.gates.tests, 'origin', { enumerable: true, get() { reads++; return 'CODIGO'; } });
    });
    assert.equal(reads, 0, 'não executar o acessor de origem');
    assert.deepEqual(actual, expected);
  });
}
