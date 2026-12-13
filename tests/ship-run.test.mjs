import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { verifyGitHandoff } from '../core/handoff.mjs';
import { openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { promote } from '../core/wave.mjs';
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

function writeQuality(root, dir, { id, baseline, branch = 'main', stage = 'planning' }) {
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
    report.changes = [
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

function installDouble({ branch = 'main', number = 41, updateBase = false, switchAfterCommit = false }) {
  const root = fs.realpathSync(process.cwd());
  const record = (command, args) => process.stderr.write(`${callMarker}${JSON.stringify([command, ...args])}\n`);
  const unexpected = (command, args) => {
    throw new Error(`Unexpected process in Ship fixture: ${command} ${args.join(' ')}`);
  };
  childProcess.execFileSync = (command, args) => {
    record(command, args);
    if (command === 'git') {
      switch (args[0]) {
        case 'rev-parse': return args[1] === '--show-toplevel' ? root : 'a'.repeat(40);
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
        case 'api': return args[1].endsWith('/labels') ? 'enhancement\nbug' : 'main';
        case 'issue': if (args[1] === 'create') return `https://github.com/fixture-owner/fixture-repo/issues/${number}`; break;
        case 'pr':
          if (args[1] === 'list') return '';
          if (args[1] === 'create') return `https://github.com/fixture-owner/fixture-repo/pull/${number}`;
          break;
      }
    }
    return unexpected(command, args);
  };
  childProcess.spawnSync = (command, args) => {
    record(command, args);
    if (command === 'git' && args.join(' ') === 'diff --cached --quiet') return { status: 1 };
    if (command === 'gh' && args[0] === 'pr' && args[1] === 'merge') return { status: 0 };
    return unexpected(command, args);
  };
  for (const method of ['execFile', 'execSync', 'exec', 'fork', 'spawn']) {
    childProcess[method] = (command, args) => unexpected(command, Array.isArray(args) ? args : []);
  }
  syncBuiltinESMExports();
}

function cli(root, argv, double = {}) {
  const result = childProcess.spawnSync(process.execPath, ['--import', import.meta.url, ship, ...argv], {
    cwd: root, encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '', SHIP_RUN_DOUBLE: JSON.stringify(double) },
  });
  if (result.error) throw result.error;
  const lines = result.stderr.split(/\r?\n/);
  const calls = lines.filter(line => line.startsWith(callMarker)).map(line => JSON.parse(line.slice(callMarker.length)));
  const stderr = lines.filter(line => !line.startsWith(callMarker)).join('\n').trim();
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

function snapshot(root) {
  return fs.readdirSync(root, { recursive: true }).sort().map(name => {
    const file = path.join(root, name);
    return [name, fs.statSync(file).isDirectory() ? null : hash(fs.readFileSync(file))];
  });
}

if (process.env.SHIP_RUN_DOUBLE) {
  installDouble(JSON.parse(process.env.SHIP_RUN_DOUBLE));
} else {
  test('AC4.1 new abre A e B no mesmo alvo com bootstrap obsoleto', async t => {
    const root = fixture(t);
    const config = fs.readFileSync(path.join(root, configFile));
    checkQuality(root, bootstrap, 'planning', /planning baseline is stale/);
    const baseline = captureInventory(root);
    const text = 'Ajustar --run demanda-a';
    const results = [runA, runB].map((id, index) => {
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
      const result = deliver([]);
      shipped(result, 'Ajustar');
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
}
