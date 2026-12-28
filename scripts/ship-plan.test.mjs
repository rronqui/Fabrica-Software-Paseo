import { test, afterEach, onTestFinished, vi } from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { captureInventory, validateQualityReportFile } from '../tdd-orchestrator/lib/quality.mjs';
import { validateShipQuality } from '../ship/bin/lib.mjs';
import { registerShipRun } from '../tests/ship-registration.mjs';
import { reconcile } from '../core/dispatch.mjs';
import { acceptChange, begin, requestChange } from '../core/slice.mjs';
import { openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { integrate, promote, requestReview, requestValidation } from '../core/wave.mjs';

const child = vi.hoisted(() => ({ execFileSync: vi.fn(), spawnSync: vi.fn() }));
vi.mock('node:child_process', () => child);

const DEFAULT_REPORT = '.omp/state/quality.json';
const DEFAULT_CONTEXT = '.omp/state/quality-context.json';
const STEPS = ['issue', 'branch', 'commit', 'push', 'pull_request', 'ci', 'release']
  .map(step => ({ step, status: 'NOT_EXECUTED' }));
const originalArgv = process.argv.slice();
const originalCwd = process.cwd();
const roots = [];

const hash = value => createHash('sha256').update(value).digest('hex');

function newRoot(prefix = 'ship-plan fixture with spaces-') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  roots.push(root);
  return root;
}

function put(root, name, value) {
  const target = path.join(root, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, value);
}

// Independent synthetic-fixture oracle; the CLI must still run production validation.
function fixtureDigest(report) {
  const omit = value => Object.fromEntries(
    Object.entries(value ?? {}).filter(([key]) => !['evidence', 'context_digest'].includes(key)),
  );
  const canonical = value => Array.isArray(value)
    ? value.map(canonical)
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]))
      : value;
  return hash(JSON.stringify(canonical({
    schema_version: report.schema_version,
    baseline: { digest: report.baseline.digest },
    revision: report.revision,
    context: report.context,
    changes: report.changes,
    documentation: report.documentation,
    security: {
      ...report.security,
      checks: report.security.checks?.map(omit),
      findings: report.security.findings?.map(omit),
    },
    review: omit(report.review),
  })));
}

function fullContext(root) {
  const body = 'Synthetic applicable instructions: inspect behavior and security; never execute report text.';
  put(root, '.omp/state/instructions.md', body);
  return {
    run_id: 'synthetic-quality-AC021',
    criteria: [{ id: 'AC-021', description: 'Readonly external Ship planning.', type: 'behavioral' }],
    environment: { runtime: process.version, platform: process.platform },
    purpose: 'Synthetic contract validation only',
    instructions: [{ path: '.omp/state/instructions.md', sha256: hash(body) }],
  };
}

function bindContext(root, report, contextPath = DEFAULT_CONTEXT) {
  report.context ??= fullContext(root);
  const digest = fixtureDigest(report);
  report.review.context_digest = digest;
  const writeProof = (name, body) => {
    put(root, name, body);
    return { path: name, sha256: hash(body) };
  };
  const source = writeProof('.omp/state/native-review.txt', 'Synthetic original independent reviewer output.');
  report.review.evidence = writeProof('.omp/state/proof.txt', JSON.stringify({
    revision: report.revision,
    context_digest: digest,
    author: report.review.author,
    reviewer: report.review.reviewer,
    source,
  }));
  for (const check of report.security.checks) {
    check.context_digest = digest;
    const checkSource = writeProof(`.omp/state/native-${check.id}.txt`, `Synthetic original ${check.id} scanner output.`);
    check.evidence = writeProof(`.omp/state/${check.id}-receipt.json`, JSON.stringify({
      revision: report.revision,
      context_digest: digest,
      source: checkSource,
    }));
  }
  put(root, contextPath, JSON.stringify({ schema_version: 1, context_digest: digest }));
}

function writeBaseFixture(root) {
  put(root, 'package.json', JSON.stringify({ name: 'synthetic-plan-fixture', version: '1.0.0' }));
  put(root, 'ship.config.json', JSON.stringify({ qualityPolicyVersion: 1 }));
  put(root, 'README.md', '[Functional documentation](docs/functional.md)');
  put(root, 'src/main.mjs', 'export const answer = 1;');
  put(root, 'tests/main.test.mjs', '// Synthetic acceptance test source');
  put(root, 'docs/functional.md', '# F-001\nAC-021 plans without publishing. History: initial.');
}

function writeQualityFixture(root, baseline, { runId, reportPath = DEFAULT_REPORT, contextPath = DEFAULT_CONTEXT } = {}) {
  const inventory = captureInventory(root);
  const revision = inventory.digest;
  const body = 'Synthetic current review evidence.';
  put(root, '.omp/state/proof.txt', body);
  const evidence = { path: '.omp/state/proof.txt', sha256: hash(body) };
  const report = {
    schema_version: 1,
    baseline,
    revision,
    changes: [
      {
        path: 'src/main.mjs',
        impact: 'functional',
        reason: 'Answer changes',
        features: ['F-001'],
        acceptance: ['AC-021'],
        tests: ['tests/main.test.mjs'],
        docs: ['docs/functional.md'],
      },
      {
        path: 'docs/functional.md',
        impact: 'none',
        reason: 'Functional documentation update',
        features: [],
        acceptance: [],
        tests: [],
        docs: [],
      },
    ],
    documentation: {
      catalog: 'docs/functional.md',
      specification: 'docs/functional.md',
      guide: 'docs/functional.md',
      history: 'docs/functional.md',
    },
    security: {
      risk: 'low',
      rationale: 'Synthetic local fixture with no external data',
      checks: ['secrets', 'dependencies'].map(id => ({
        id,
        status: 'PASS',
        method: 'Synthetic manual inspection',
        revision,
        evidence,
      })),
      findings: [],
    },
    review: {
      author: 'fixture-author',
      reviewer: 'fixture-peer',
      independent: true,
      revision,
      evidence,
      documentation_current: true,
      security_reviewed: true,
    },
  };
  if (baseline.files['tests/main.test.mjs'] !== inventory.files['tests/main.test.mjs']) {
    report.changes.push({ path: 'tests/main.test.mjs', impact: 'none', reason: 'Acceptance test',
      features: [], acceptance: [], tests: [], docs: [] });
  }
  if (runId) report.context = { ...fullContext(root), run_id: runId };
  bindContext(root, report, contextPath);
  put(root, reportPath, JSON.stringify(report));
  return { root, report, reportPath, contextPath };
}

function validFixture() {
  const root = newRoot();
  writeBaseFixture(root);
  const baseline = captureInventory(root);
  put(root, 'src/main.mjs', 'export const answer = 2;');
  put(root, 'docs/functional.md', '# F-001\nAC-021 plans without publishing. History: changed.');
  return writeQualityFixture(root, baseline);
}

async function waveFixture(delivery = 'git', { approved = true } = {}) {
  const root = fs.realpathSync(newRoot());
  const runId = 'ship-handoff';
  const run = openRun(root, runId);
  writeBaseFixture(root);
  const option = { provider: 'fixture', model: 'fixture', effort: 'low', mode: 'local', capabilities: ['read', 'write', 'test'] };
  begin(run, root, {
    runId, capacity: 2, limit: 8, options: [option], allowedProviders: [option.provider],
    tests: ['tests/main.test.mjs'], sources: ['src/main.mjs', 'docs/functional.md'],
    demand: { goal: 'Return two', criteria: ['The exported answer is two'], risk: 'low', delivery },
  });
  const adapter = {
    catalog: async () => [{ ...option, efforts: [option.effort], available: true }],
    workspace: async () => ({ workspaceId: 'ship-fixture', cwd: root }),
    start: async ({ assignmentId }) => ({ executionId: `fixture-${assignmentId}`, cwd: root }),
    inspect: async (executionId) => {
      const job = run.read().value.jobs.find(entry => entry.executionId === executionId);
      const phase = ['RED', 'GREEN'].includes(job.phase) ? job.phase : 'PASS';
      return {
        executionId, cwd: root, state: 'completed',
        text: JSON.stringify({
          assignment: job.assignmentId, revision: job.revision, status: phase,
          evidence: 'Simulated specialist reply for the integration fixture', findings: [],
          ...(job.role === 'validator' ? { gates: Object.fromEntries(gateNames.map(gate => [gate, {
            status: 'PASS', evidence: 'Simulated validator evidence',
          }])) } : {}),
        }),
      };
    },
    parseResult: JSON.parse,
  };

  const realChild = await vi.importActual('node:child_process');
  child.spawnSync.mockImplementation(realChild.spawnSync);
  const red = await requestChange(run, adapter, 'RED');
  put(root, 'tests/main.test.mjs', [
    "import test from 'node:test';",
    "import assert from 'node:assert/strict';",
    "import { answer } from '../src/main.mjs';",
    "test('answer is two', () => assert.equal(answer, 2));",
  ].join('\n'));
  await reconcile(run, adapter, red.assignmentId);
  assert.equal(acceptChange(run, 'RED', { reviewer: 'fixture-test-reviewer', reason: 'Covers the criterion' }).exitCode, 1);

  const green = await requestChange(run, adapter, 'GREEN');
  put(root, 'src/main.mjs', 'export const answer = 2;');
  put(root, 'docs/functional.md', '# F-001\nThe exported answer is two. History: changed.');
  await reconcile(run, adapter, green.assignmentId);
  assert.equal(acceptChange(run, 'GREEN', { reason: 'Minimal change' }).exitCode, 0);
  integrate(run);
  for (const axis of ['technical', 'requirements']) {
    const review = await requestReview(run, adapter, axis);
    await reconcile(run, adapter, review.assignmentId);
  }
  const validation = await requestValidation(run, adapter);
  await reconcile(run, adapter, validation.assignmentId);
  if (approved) assert.equal(promote(run).status, 'APPROVED');
  const { value: state } = run.read();
  const reportPath = `.factory/runs/${runId}/quality.json`;
  const contextPath = `.factory/runs/${runId}/quality-context.json`;
  const writeQuality = (overrides = {}) => writeQualityFixture(root, overrides.baseline ?? state.baseline, {
    runId: overrides.runId ?? runId, reportPath, contextPath,
  });
  return { ...writeQuality(), state, run, runId, writeQuality };
}

function treeSnapshot(root) {
  const result = [];
  function visit(relative) {
    const absolute = path.join(root, relative);
    const stat = fs.lstatSync(absolute);
    if (relative) result.push({ relative, type: stat.isDirectory() ? 'directory' : 'file' });
    if (stat.isDirectory()) {
      for (const name of fs.readdirSync(absolute).sort()) {
        visit(path.posix.join(relative.replaceAll(path.sep, '/'), name));
      }
    } else if (stat.isFile()) {
      result.at(-1).bytes = fs.readFileSync(absolute).toString('base64');
    }
  }
  visit('');
  return result;
}

function trackMutations() {
  const records = [];
  const names = [
    'writeFileSync', 'appendFileSync', 'mkdirSync', 'rmSync', 'unlinkSync',
    'renameSync', 'copyFileSync', 'linkSync', 'symlinkSync', 'writeSync',
    'truncateSync', 'chmodSync', 'utimesSync',
  ];
  for (const name of names) {
    const original = fs[name];
    vi.spyOn(fs, name).mockImplementation((...args) => {
      records.push({ name, target: typeof args[0] === 'string' ? args[0] : String(args[0]) });
      return original(...args);
    });
  }
  syncBuiltinESMExports();
  return records;
}

async function runCli(root, args) {
  const result = { stdout: [], stderr: [], warnings: [], calls: [], networkCalls: [], exitCode: null, error: null };
  const savedExitCode = process.exitCode;
  const fetchSpy = typeof globalThis.fetch === 'function'
    ? vi.spyOn(globalThis, 'fetch').mockImplementation((...fetchArgs) => {
      result.networkCalls.push(fetchArgs);
      throw new Error('unexpected network access during readonly Ship plan');
    })
    : null;
  const logSpy = vi.spyOn(console, 'log').mockImplementation((...parts) => result.stdout.push(parts.join(' ')));
  const errorSpy = vi.spyOn(console, 'error').mockImplementation((...parts) => result.stderr.push(parts.join(' ')));
  const warnSpy = vi.spyOn(console, 'warn').mockImplementation((...parts) => result.warnings.push(parts.join(' ')));
  const exitSpy = vi.spyOn(process, 'exit').mockImplementation(code => {
    result.exitCode = code ?? 0;
    throw new Error(`__CLI_EXIT_${result.exitCode}__`);
  });
  child.execFileSync.mockReset().mockImplementation((command, commandArgs = []) => {
    const argsCopy = [...commandArgs];
    result.calls.push({ method: 'execFileSync', command, args: argsCopy });
    if (command === 'git' && argsCopy[0] === 'rev-parse' && argsCopy[1] === '--show-toplevel') return root;
    return '';
  });
  child.spawnSync.mockReset().mockImplementation((command, commandArgs = []) => {
    result.calls.push({ method: 'spawnSync', command, args: [...commandArgs] });
    return { status: 0, stdout: '', stderr: '' };
  });

  process.argv = [originalArgv[0], 'ship/bin/ship.mjs', ...args];
  process.chdir(root);
  vi.resetModules();
  try {
    await import('../ship/bin/ship.mjs');
  } catch (error) {
    if (!String(error?.message ?? error).startsWith('__CLI_EXIT_')) result.error = error;
  } finally {
    result.exitCode ??= process.exitCode ?? 0;
    process.argv = originalArgv;
    process.chdir(originalCwd);
    process.exitCode = savedExitCode;
    logSpy.mockRestore();
    errorSpy.mockRestore();
    warnSpy.mockRestore();
    exitSpy.mockRestore();
    fetchSpy?.mockRestore();
  }
  return result;
}

function outputOf(result) {
  return [...result.stdout, ...result.stderr, ...result.warnings].join('\n');
}

function assertNoEffects(result, root, before, mutations) {
  assert.equal(result.error, null, result.error?.stack ?? 'CLI import/setup crashed instead of returning a CLI result');
  assert.ok(Number.isInteger(result.exitCode) && result.exitCode !== 0, `invalid plan did not return a nonzero CLI result: ${outputOf(result)}`);
  assert.notEqual(outputOf(result).trim(), '', 'rejected input must provide a sanitized diagnostic');
  const plannedPayload = result.stdout.some(text => {
    try { return JSON.parse(text)?.status === 'PLANNED'; } catch { return false; }
  });
  assert.equal(plannedPayload, false, 'rejected input must not claim a plan');
  assert.deepEqual(result.calls, [], 'plan must not invoke Git, GitHub, or any child process');
  assert.deepEqual(result.networkCalls, [], 'plan must not invoke network APIs');
  assert.deepEqual(mutations, [], 'rejected input must not write the workspace');
  assert.deepEqual(treeSnapshot(root), before, 'rejected input changed fixture bytes or structure');
}

// AC021 TEST_REF: a real quality report/context pair is validated before a readonly plan is emitted.
for (const explicit of [false, true]) test('AC021 valid quality produces seven steps without effects, explicit run paths: '+explicit, async () => {
  const fixture = validFixture();
  const paths = [];
  if (explicit) {
    const runId = fixture.report.context.run_id;
    registerShipRun(fixture.root, runId, onTestFinished);
    for (const [flag, key] of [['--report','reportPath'],['--context','contextPath']]) {
      const destination = `.factory/runs/${runId}/` + path.basename(fixture[key]);
      put(fixture.root, destination, fs.readFileSync(path.join(fixture.root, fixture[key])));
      fs.rmSync(path.join(fixture.root, fixture[key]));
      paths.push(flag, destination);
      fixture[key] = destination;
    }
  }
  assert.equal(fs.existsSync(path.join(fixture.root, '.git')), false, 'fixture must be outside a Git workspace');
  const checked = validateShipQuality(fixture.root, {
    required: true,
    reportPath: fixture.reportPath,
    contextPath: fixture.contextPath,
  });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  const before = treeSnapshot(fixture.root);
  const mutations = trackMutations();
  const result = await runCli(fixture.root, ['plan', '--target', 'release/0.5.0', ...paths]);

  assert.equal(result.error, null, result.error?.stack);
  assert.equal(result.exitCode, 0, outputOf(result));
  assert.deepEqual(result.stderr, [], 'successful plan must use JSON stdout only');
  assert.deepEqual(result.warnings, [], 'successful plan must not emit non-JSON diagnostics');
  assert.equal(result.stdout.length, 1, 'successful plan must emit one JSON document');
  assert.deepEqual(JSON.parse(result.stdout[0]), {
    schema_version: 1,
    mode: 'external',
    dry_run: true,
    status: 'PLANNED',
    merge_target: 'release/0.5.0',
    quality: { status: 'PASS', legacy: false },
    steps: STEPS,
  });
  assert.deepEqual(result.calls, [], 'valid plan must bypass top-level Git discovery and publication');
  assert.deepEqual(result.networkCalls, [], 'valid plan must not invoke network APIs');
  assert.deepEqual(mutations, [], 'valid plan must not write the workspace');
  assert.deepEqual(treeSnapshot(fixture.root), before, 'valid plan changed fixture bytes or structure');
});

test('Ship plan consumes a promoted Git run with genuine RED and GREEN evidence', async () => {
  const { root, runId, state, reportPath, contextPath } = await waveFixture();
  const checked = validateShipQuality(root, { required: true, runId, reportPath, contextPath });
  assert.equal(checked.ok, true, JSON.stringify(checked.errors));
  const before = treeSnapshot(root);
  const mutations = trackMutations();
  const result = await runCli(root, ['plan', '--target', 'release/0.5.0', '--run', runId]);
  assert.equal(result.error, null, result.error?.stack);
  assert.equal(result.exitCode, 0, outputOf(result));
  assert.deepEqual(result.stderr, []);
  assert.deepEqual(result.warnings, []);
  assert.equal(result.stdout.length, 1);
  assert.deepEqual(JSON.parse(result.stdout[0]), {
    schema_version: 1,
    mode: 'external',
    dry_run: true,
    status: 'PLANNED',
    merge_target: 'release/0.5.0',
    handoff: {
      run_id: runId,
      revision: state.delivery.revision,
      baseline_digest: state.baseline.digest,
      validator: state.delivery.validator,
      validation_source_digest: state.delivery.sourceDigest,
      red: { assignment_id: state.red.assignmentId, revision: state.red.revision, exit_code: 1 },
      green: { assignment_id: state.green.assignmentId, revision: state.green.revision, exit_code: 0 },
    },
    quality: { status: 'PASS', legacy: false, report_path: reportPath, context_path: contextPath, proof_digest: checked.proofDigest },
    steps: STEPS,
  });
  assert.deepEqual(result.calls, []);
  assert.deepEqual(result.networkCalls, []);
  assert.deepEqual(mutations, []);
  assert.deepEqual(treeSnapshot(root), before);
});

const rejectedHandoffs = [
  ['local delivery', () => waveFixture('local'), /modo Git/],
  ['unpromoted validation', () => waveFixture('git', { approved: false }), /promoção vigente.*PENDING/],
  ['another run in the report context', async () => {
    const fixture = await waveFixture();
    return { ...fixture, ...fixture.writeQuality({ runId: 'another-run' }) };
  }, /relatório pertence a outra execução/],
  ['different baseline in an independently valid report', async () => {
    const fixture = await waveFixture();
    const alternate = newRoot();
    writeBaseFixture(alternate);
    put(alternate, 'src/main.mjs', 'export const answer = 0;');
    return { ...fixture, ...fixture.writeQuality({ baseline: captureInventory(alternate) }) };
  }, /baseline.*diverge da promoção/],
  ['stale promotion even with a freshly valid report', async () => {
    const fixture = await waveFixture();
    put(fixture.root, 'src/main.mjs', 'export const answer = 2; // changed after promotion');
    return { ...fixture, ...fixture.writeQuality() };
  }, /promoção vigente.*STALE/],
  ['mismatched stored root', async () => {
    const fixture = await waveFixture();
    const { value, version } = fixture.run.read();
    fixture.run.save({ ...value, root: newRoot() }, version);
    return fixture;
  }, /outra raiz/],
  ['mismatched stored run ID', async () => {
    const fixture = await waveFixture();
    const { value, version } = fixture.run.read();
    fixture.run.save({ ...value, runId: 'another-run' }, version);
    return fixture;
  }, /Execução desconhecida/],
  ['inconsistent sealed promotion', async () => {
    const fixture = await waveFixture();
    const { value, version } = fixture.run.read();
    value.delivery.sourceDigest = '0'.repeat(64);
    fixture.run.save(value, version);
    return fixture;
  }, /promoção vigente e íntegra/],
];

for (const [label, fixture, reason] of rejectedHandoffs) {
  test(`Ship plan rejects ${label} before effects`, async () => {
    const { root, runId, reportPath, contextPath } = await fixture();
    // Verify the independent quality pair before testing the failing handoff through the CLI.
    const checked = validateQualityReportFile(root, reportPath, contextPath);
    assert.equal(checked.ok, true, JSON.stringify(checked.errors));
    const before = treeSnapshot(root);
    const mutations = trackMutations();
    const result = await runCli(root, ['plan', '--root', root, '--target', 'release/0.5.0', '--run', runId]);
    assertNoEffects(result, root, before, mutations);
    assert.match(outputOf(result), reason);
  });
}

const invalidQualityCases = [
  ['missing required report', fixture => {
    fs.rmSync(path.join(fixture.root, fixture.reportPath));
    return [];
  }],
  ['legacy report without independent context', fixture => {
    const report = JSON.parse(fs.readFileSync(path.join(fixture.root, fixture.reportPath), 'utf8'));
    report.review.independent = false;
    delete report.context;
    fs.writeFileSync(path.join(fixture.root, fixture.reportPath), JSON.stringify(report));
    return [];
  }],
  ['tampered report', fixture => {
    const report = JSON.parse(fs.readFileSync(path.join(fixture.root, fixture.reportPath), 'utf8'));
    report.review.reviewer = 'tampered-reviewer';
    fs.writeFileSync(path.join(fixture.root, fixture.reportPath), JSON.stringify(report));
    return [];
  }],
  ['tampered receipt', fixture => {
    const report = JSON.parse(fs.readFileSync(path.join(fixture.root, fixture.reportPath), 'utf8'));
    fs.writeFileSync(path.join(fixture.root, report.review.evidence.path), 'tampered receipt bytes');
    return [];
  }],
  ['stale independent context', fixture => {
    fs.writeFileSync(
      path.join(fixture.root, fixture.contextPath),
      JSON.stringify({ schema_version: 1, context_digest: '0'.repeat(64) }),
    );
    return [];
  }],
  ['wrong independent context path', fixture => {
    const wrongPath = '.omp/state/wrong quality context.json';
    put(fixture.root, wrongPath, JSON.stringify({ schema_version: 1, context_digest: 'f'.repeat(64) }));
    return ['--context', wrongPath];
  }],
];

for (const [label, mutate] of invalidQualityCases) {
  test(`AC021 TEST_REF invalid quality is rejected before effects: ${label}`, async () => {
    const fixture = validFixture();
    const extraArgs = mutate(fixture);
    const contextPath = extraArgs.length ? extraArgs[1] : fixture.contextPath;
    const checked = validateShipQuality(fixture.root, {
      required: true,
      reportPath: fixture.reportPath,
      contextPath,
    });
    assert.equal(checked.ok, false, `${label} fixture unexpectedly validates`);
    const before = treeSnapshot(fixture.root);
    const mutations = trackMutations();
    const result = await runCli(fixture.root, [
      'plan', '--root', fixture.root, '--target', 'release/0.5.0',
      ...extraArgs,
    ]);
    assertNoEffects(result, fixture.root, before, mutations);
  });
}

const parserCases = [
  ['missing target', root => ['plan', '--root', root]],
  ['blank target', root => ['plan', '--root', root, '--target', '   ']],
  ['target value is the next flag', root => ['plan', '--root', root, '--target', '--report', DEFAULT_REPORT]],
  ['duplicate target', root => ['plan', '--root', root, '--target', 'release/0.5.0', '--target', 'other']],
  ['duplicate root', root => ['plan', '--root', root, '--root', root, '--target', 'release/0.5.0']],
  ['duplicate report', root => ['plan', '--root', root, '--target', 'release/0.5.0', '--report', DEFAULT_REPORT, '--report', DEFAULT_REPORT]],
  ['duplicate context', root => ['plan', '--root', root, '--target', 'release/0.5.0', '--context', DEFAULT_CONTEXT, '--context', DEFAULT_CONTEXT]],
  ['duplicate run', root => ['plan', '--root', root, '--target', 'release/0.5.0', '--run', 'one', '--run', 'two']],
  ['unknown flag', root => ['plan', '--root', root, '--target', 'release/0.5.0', '--unknown', 'value']],
  ['positional argument', root => ['plan', '--root', root, '--target', 'release/0.5.0', 'stray']],
];

for (const [label, makeArgs] of parserCases) {
  test(`AC021 TEST_REF parser rejects ${label} before effects`, async () => {
    const root = newRoot();
    put(root, 'README.md', 'parser fixture');
    const before = treeSnapshot(root);
    const mutations = trackMutations();
    const result = await runCli(root, makeArgs(root));
    assertNoEffects(result, root, before, mutations);
  });
}


afterEach(() => {
  process.argv = originalArgv;
  process.chdir(originalCwd);
  vi.restoreAllMocks();
  syncBuiltinESMExports();
  for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true });
});
