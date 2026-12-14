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

function installDouble({
  branch = 'main', number = 41, updateBase = false, switchAfterCommit = false, labels = ['enhancement', 'bug'],
}) {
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
        case 'api':
          if (!args[1].endsWith('/labels')) return 'main';
          if (labels === null) throw new Error('Falha simulada na consulta de rótulos');
          return labels.join('\n');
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
