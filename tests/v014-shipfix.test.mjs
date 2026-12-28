import assert from 'node:assert/strict';
import child from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { registerShipRun } from './ship-registration.mjs';

// Adaptador de v014-ship. A CLI é importada somente após substituir os transportes.
let captureInventory, qualityContextDigest, legacyGitHub;

const current = '.factory/runs/release-bootstrap';
const old = '.omp/state';
const simulated = '.factory/runs/legado';
const paths = dir => ({ reportPath: dir + '/quality.json', contextPath: dir + '/quality-context.json' });
const defaults = {
  qualityPolicyVersion: 1,
  qualityReport: paths(current).reportPath,
  qualityContext: paths(current).contextPath,
};
const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');

function put(root, file, value) {
  const target = path.join(root, file);
  const bytes = typeof value === 'string' ? value : JSON.stringify(value);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);
  return { path: file, sha256: createHash('sha256').update(bytes).digest('hex') };
}

// Provas completas da mesma revisão. O contexto identifica qual par foi consumido.
function proof(root, id, planning = false) {
  const baseline = captureInventory(root);
  const revision = baseline.digest;
  const report = {
    schema_version: 1, baseline, revision, changes: [],
    context: {
      run_id: id, environment: { branch: 'feat/12-quality' }, purpose: 'Ensaio local do Ship',
      criteria: [{ id: 'AC-2', description: 'Selecionar o par inteiro', type: 'behavioral' }],
      instructions: [], instructions_rationale: 'Projeto fictício sem instruções adicionais',
    },
    documentation: { catalog: 'README.md', specification: 'README.md', guide: 'README.md', history: 'README.md' },
    security: { risk: 'low', rationale: 'Dados fictícios locais', checks: [], findings: [] },
  };
  if (planning) {
    report.plan = { documentation: 'Conferir guia', security: 'Conferir fontes', review: 'Revisão independente' };
  } else {
    report.security.checks = ['secrets', 'dependencies'].map(id => ({
      id, revision, status: 'PASS', method: 'Inspeção simulada',
    }));
    report.review = {
      revision, author: 'autor', reviewer: 'par', independent: true,
      documentation_current: true, security_reviewed: true,
    };
  }
  const context_digest = qualityContextDigest(report);
  for (const owner of [...report.security.checks, ...(planning ? [] : [report.review])]) {
    const base = '.factory/runs/' + id + '/' + (owner.id ?? 'review');
    const source = put(root, base + '.txt', 'Fonte sintética ' + base);
    owner.context_digest = context_digest;
    owner.evidence = put(root, base + '.json', {
      revision, context_digest, source, ...(owner.id ? {} : { author: owner.author, reviewer: owner.reviewer }),
    });
  }
  return { report, context: { schema_version: 1, context_digest } };
}

function pair(root, dir, { report, context }) {
  const { reportPath, contextPath } = paths(dir === old ? simulated + '/state' : dir);
  if (report !== undefined) put(root, reportPath, report);
  if (context !== undefined) put(root, contextPath, context);
}

// A árvore legada só existe na visão de leitura do Ship. Nenhuma pasta .omp no disco.
// O descritor, os bytes, a revisão, os recibos e seus hashes passam pelo validador real.
async function withLegacy(root, check) {
  const alias = path.join(root, '.omp');
  const backing = path.join(root, simulated);
  const original = {};
  const report = path.join(root, defaults.qualityReport);
  let opens = 0;
  const mapped = file => typeof file === 'string' && (file === alias || file.startsWith(alias + path.sep));
  for (const name of ['lstatSync', 'statSync', 'readdirSync', 'realpathSync', 'openSync', 'existsSync', 'readFileSync']) {
    const fn = original[name] = fs[name];
    fs[name] = Object.assign((file, ...args) => {
      if (name === 'openSync' && file === report) opens++;
      const virtual = mapped(file);
      const result = fn(virtual ? backing + file.slice(alias.length) : file, ...args);
      if (virtual && name === 'realpathSync') return alias + result.slice(backing.length);
      if (name === 'readdirSync' && !args[0]?.withFileTypes) {
        if (file === root && original.existsSync(backing)) result.push('.omp');
      }
      return result;
    }, fn);
  }
  syncBuiltinESMExports();
  try {
    await check(() => opens);
  } finally {
    Object.assign(fs, original);
    syncBuiltinESMExports();
    assert.equal(fs.existsSync(alias), false);
  }
}

let invocation = 0;
async function cli(root, args, { tracked = '', onCall = () => {} } = {}) {
  const saved = { argv: process.argv, exit: process.exit, env: process.env };
  const home = os.homedir;
  const transport = { execFileSync: child.execFileSync, spawnSync: child.spawnSync };
  const output = { log: console.log, error: console.error, warn: console.warn };
  const calls = [], logs = [], errors = [], warnings = [];
  const stop = Error('Saída simulada');
  let code = 0;
  try {
    process.argv = [process.execPath, 'ship.mjs', ...args];
    process.env = { GH_HOST: 'github.com' };
    os.homedir = () => path.dirname(root);
    process.exit = value => { code = value; throw stop; };
    console.log = (...values) => logs.push(values.join(' '));
    console.error = (...values) => errors.push(values.join(' '));
    console.warn = (...values) => warnings.push(values.join(' '));
    child.execFileSync = (cmd, argv) => {
      calls.push([cmd, ...argv]);
      onCall(cmd, argv);
      const [action, option] = argv;
      if (cmd === 'git') {
        if (action === 'rev-parse' && option === '--show-toplevel') return root;
        if (action === 'branch') return 'feat/12-quality';
        if (action === 'ls-files') return tracked && argv.includes(tracked) ? tracked + '/transactions/install-1/estado' : '';
        return '';
      }
      if (cmd !== 'gh') throw Error('Comando fora do ensaio');
      if (action === 'repo') return 'owner/repository';
      if (action === 'api' && argv.includes('--hostname')) return legacyGitHub(argv);
      if (action === 'api') return option.endsWith('/labels') ? 'enhancement' : 'main';
      return '';
    };
    child.spawnSync = (cmd, argv) => {
      calls.push([cmd, ...argv]);
      return { status: 1 };
    };
    syncBuiltinESMExports();
    await import('../ship/bin/ship.mjs?ensaio=' + ++invocation);
  } catch (error) {
    if (error !== stop) throw error;
  } finally {
    os.homedir = home;
    Object.assign(process, saved);
    Object.assign(console, output);
    Object.assign(child, transport);
    syncBuiltinESMExports();
  }
  return { code, calls, logs, errors: errors.join('\n'), warnings: warnings.join('\n') };
}

function blocked(result) {
  assert.equal(result.ok, false);
  assert.equal(result.legacy, false);
  assert.equal(result.report, null);
  assert.ok(result.errors.length > 0);
}

function approved(result, id) {
  assert.equal(result.ok, true, result.errors.join(' '));
  assert.equal(result.legacy, false);
  assert.equal(result.report.context.run_id, id);
  assert.match(result.proofDigest, /^[a-f0-9]{64}$/);
}

test('Ship rejeita provas misturadas e protege transações de instalação no Git', async t => {
  for (const file of ['../ship/bin/lib.mjs', '../ship/bin/ship.mjs', '../tdd-orchestrator/lib/quality.mjs', './legacy-github.mjs']) {
    if (!fs.existsSync(new URL(file, import.meta.url))) assert.fail('Módulo ausente: ' + file);
  }
  const { validateShipQuality, validateShipPlanning } = await import('../ship/bin/lib.mjs');
  ({ captureInventory, qualityContextDigest } = await import('../tdd-orchestrator/lib/quality.mjs'));
  ({ legacyGitHub } = await import('./legacy-github.mjs'));
  const runs = fileURLToPath(new URL('../.factory/runs/', import.meta.url));
  fs.mkdirSync(runs, { recursive: true });
  const area = fs.mkdtempSync(path.join(fs.realpathSync(runs), 'shipfix-014-'));
  t.after(() => fs.rmSync(area, { recursive: true, force: true }));
  function project(config = defaults) {
    const root = fs.mkdtempSync(path.join(area, 'p-'));
    put(root, 'README.md', '# Projeto fictício');
    put(root, 'package.json', { name: 'ensaio', version: '1.0.0' });
    if (config !== null) put(root, 'ship.config.json', config);
    return root;
  }

  const required = { required: true };
  const custom = { reportPath: '.omp/report.json', contextPath: '.omp/approved.json' };
  const plan = (root, ...flags) => cli(root, ['plan', '--root', root, '--target', 'main', ...flags]);
  function planned(result) {
    assert.equal(result.code, 0);
    assert.deepEqual(result.calls, []);
    const output = JSON.parse(result.logs[0]);
    assert.equal(output.status, 'PLANNED');
    assert.equal(output.dry_run, true);
    assert.equal(output.quality.legacy, false);
    assert.deepEqual(output.steps.map(step => step.status), Array(7).fill('NOT_EXECUTED'));
  }

  // Coletar os dois achados no mesmo diagnóstico, sem expor provas ou diretórios locais.
  const violations = [];
  function expect(condition, message) {
    if (!condition) violations.push(message);
  }

  for (const planning of [false, true]) {
    const root = project();
    registerShipRun(root, 'outra');
    const validate = planning ? validateShipPlanning : validateShipQuality;
    const stage = planning ? 'planejamento' : 'entrega';
    const now = proof(root, 'release-bootstrap', planning);
    pair(root, current, now);
    put(root, simulated + '/approved.json', read(root, paths(current).contextPath));
    await withLegacy(root, async reportOpens => {
      assert.equal(read(root, custom.contextPath), read(root, defaults.qualityContext));
      approved(validate(root, required), 'release-bootstrap');
      approved(validate(root, { contextPath: defaults.qualityContext }), 'release-bootstrap');
      const before = reportOpens();
      const single = { contextPath: custom.contextPath };
      for (const options of [single, { ...single, ...required }]) {
        const result = validate(root, options);
        expect(result.ok === false && result.legacy === false && result.report === null &&
          result.errors?.length > 0, stage + ': contexto isolado aceito ' + JSON.stringify(options));
      }
      if (!planning) {
        const result = await plan(root, '--context', custom.contextPath);
        assert.deepEqual(result.calls, []);
        expect(result.code === 1 && /qualidade/i.test(result.errors) && result.logs.length === 0,
          'plan não recusou o contexto isolado sem emitir plano');
      }

      expect(reportOpens() === before, stage + ': abriu relatório padrão para contexto sem origem');

      // O mesmo contexto é utilizável quando o chamador identifica as duas peças.
      put(root, simulated + '/report.json', now.report);
      approved(validate(root, custom), 'release-bootstrap');
      if (!planning) planned(await plan(root, '--report', custom.reportPath, '--context', custom.contextPath));
      const other = proof(root, 'outra', planning);
      pair(root, '.factory/runs/outra', other);
      const contextPath = paths('.factory/runs/outra').contextPath;
      approved(validate(root, { contextPath }), 'outra');
      blocked(validate(root, { reportPath: defaults.qualityReport, contextPath }));
    });
  }

  const configured = project({ qualityPolicyVersion: 1, qualityContext: custom.contextPath });
  const valid = proof(configured, 'release-bootstrap');
  pair(configured, current, valid);
  put(configured, simulated + '/approved.json', valid.context);
  await withLegacy(configured, async () => {
    const result = await cli(configured, ['ship', 'Conferir provas'], {
      onCall(cmd, [action]) {
        if (cmd === 'git' && action === 'add') put(configured, current + '/review.txt', 'alterado');
      },
    });
    expect(result.code === 1 && /E_QUALITY/.test(result.errors) &&
      !result.calls.some(([cmd, action]) => cmd === 'gh' || ['add', 'commit', 'push'].includes(action)),
      'ship prosseguiu com configuração de contexto isolado');
  });

  const legacy = project();
  const prior = proof(legacy, 'anterior');
  pair(legacy, old, prior);
  await withLegacy(legacy, async () => {
    approved(validateShipQuality(legacy, required), 'anterior');
    planned(await plan(legacy));
    pair(legacy, current, { report: prior.report });
    blocked(validateShipQuality(legacy, required));
    assert.equal((await plan(legacy)).code, 1);
    approved(validateShipQuality(legacy, paths(old)), 'anterior');
    pair(legacy, current, proof(legacy, 'release-bootstrap'));
    approved(validateShipQuality(legacy, required), 'release-bootstrap');
  });

  // Sem setup nem .gitignore. A alteração simulada após add impede avançar até commit.
  const install = '.factory-install';
  const state = install + '/transactions/install-1/estado';
  const dirs = ['.factory/runs', '.omp', install];
  for (const tracked of [...dirs, '']) {
    const root = project(null);
    put(root, state, 'transação local');
    pair(root, current, proof(root, 'release-bootstrap'));
    assert.equal(fs.existsSync(path.join(root, '.gitignore')), false);
    const result = await cli(root, ['ship', 'Conferir provas'], {
      tracked,
      onCall(cmd, [action]) {
        if (cmd === 'git' && action === 'add') put(root, current + '/review.txt', 'alterado');
      },
    });
    assert.equal(read(root, state), 'transação local');
    assert.equal(result.code, 1);
    const git = result.calls.filter(([cmd]) => cmd === 'git');
    assert.ok(!git.some(([, action]) => ['commit', 'push'].includes(action)));
    const added = git.filter(([, action]) => action === 'add');
    if (tracked) {
      expect(git.some(([, action, separator, ...paths]) =>
        action === 'ls-files' && separator === '--' && paths.includes(tracked)),
        'ls-files não consultou ' + tracked);
      expect(added.length === 0 && /estado operacional.*índice/i.test(result.errors),
        'estado rastreado não bloqueou antes de add: ' + tracked);
    } else {
      assert.equal(added.length, 1);
      assert.deepEqual(added[0].slice(0, 5), ['git', 'add', '-A', '--', '.']);
      assert.match(result.errors, /E_QUALITY/);
      for (const dir of dirs) {
        for (const suffix of ['', '/**']) {
          const pattern = ':(exclude,top,glob)' + dir.replace(/^\./, '[.]') + suffix;
          expect(added[0].includes(pattern), 'git add sem exclusão ' + pattern);
        }
      }
    }
  }

  const fresh = project(null);
  put(fresh, '.gitignore', '.env\n*.pem\n');
  assert.equal((await cli(fresh, ['setup'])).code, 0);
  const config = JSON.parse(read(fresh, 'ship.config.json'));
  for (const [key, value] of Object.entries(defaults)) assert.equal(config[key], value);
  const existing = '{ "qualityReport": ".omp/report.json", "qualityContext": ".omp/approved.json" }\r\n';
  put(fresh, 'ship.config.json', existing);
  const ignored = read(fresh, '.gitignore');
  assert.equal((await cli(fresh, ['setup'])).code, 0);
  assert.equal(read(fresh, 'ship.config.json'), existing);
  assert.equal(read(fresh, '.gitignore'), ignored);
  const rules = ignored.split(/\r?\n/);
  for (const rule of ['.env', '*.pem', '.omp/', '/.factory/runs/']) {
    assert.equal(rules.filter(line => line === rule).length, 1);
  }
  expect(rules.filter(line => /^\/?\.factory-install\/$/.test(line)).length === 1,
    'setup deve excluir .factory-install/ uma única vez');
  for (const dir of ['.omp', install]) assert.equal(fs.existsSync(path.join(fresh, dir)), false);
  assert.deepEqual(violations, []);
});
