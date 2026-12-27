import assert from 'node:assert/strict';
import child from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateShipQuality } from '../ship/bin/lib.mjs';
import { captureInventory, qualityContextDigest } from '../tdd-orchestrator/lib/quality.mjs';
import { legacyGitHub } from './legacy-github.mjs';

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
async function withLegacy(root, check, fault) {
  const alias = path.join(root, '.omp');
  const backing = path.join(root, simulated);
  const target = path.join(root, paths(current).contextPath);
  const original = {};
  const mapped = file => typeof file === 'string' && (file === alias || file.startsWith(alias + path.sep));
  for (const name of ['lstatSync', 'statSync', 'readdirSync', 'realpathSync', 'openSync', 'existsSync', 'readFileSync']) {
    const fn = original[name] = fs[name];
    fs[name] = Object.assign((file, ...args) => {
      if (file === target && name === 'lstatSync') {
        if (fault === 'EACCES') throw Object.assign(Error('Leitura recusada'), { code: fault });
        if (fault === 'link') return { isSymbolicLink: () => true, isFile: () => false, isDirectory: () => false };
      }
      const virtual = mapped(file);
      const result = fn(virtual ? backing + file.slice(alias.length) : file, ...args);
      if (virtual && name === 'realpathSync') return alias + result.slice(backing.length);
      if (name === 'readdirSync' && !args[0]?.withFileTypes) {
        if (file === root && original.existsSync(backing)) result.push('.omp');
        if (fault && file === path.dirname(target)) result.push(path.basename(target));
      }
      return result;
    }, fn);
  }
  syncBuiltinESMExports();
  try {
    await check();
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
        if (action === 'ls-files') return argv.includes(tracked) && tracked ? tracked + '/estado' : '';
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

test('Ship sem --run prioriza provas da Fábrica e admite somente legado válido na ausência do par atual', async t => {
  const runs = fileURLToPath(new URL('../.factory/runs/', import.meta.url));
  fs.mkdirSync(runs, { recursive: true });
  const area = fs.mkdtempSync(path.join(fs.realpathSync(runs), 'ship-014-'));
  t.after(() => fs.rmSync(area, { recursive: true, force: true }));
  function project(config = defaults) {
    const root = fs.mkdtempSync(path.join(area, 'p-'));
    put(root, 'README.md', '# Projeto fictício');
    put(root, 'package.json', { name: 'ensaio', version: '1.0.0' });
    if (config !== null) put(root, 'ship.config.json', config);
    return root;
  }

  const fresh = project(null);
  put(fresh, '.gitignore', '.env\n*.pem\n');
  assert.equal((await cli(fresh, ['setup'])).code, 0);
  const generated = JSON.parse(read(fresh, 'ship.config.json'));
  const reference = JSON.parse(fs.readFileSync(new URL('../ship.config.json', import.meta.url), 'utf8'));
  for (const [key, value] of Object.entries(defaults)) {
    assert.equal(reference[key], value);
    assert.equal(generated[key], value, 'setup deve seguir ship.config.json em ' + key);
  }
  const custom = '{ "qualityReport": "outro.json", "qualityContext": "outro-contexto.json" }\r\n';
  put(fresh, 'ship.config.json', custom);
  assert.equal((await cli(fresh, ['setup'])).code, 0);
  assert.equal(read(fresh, 'ship.config.json'), custom);
  const rules = read(fresh, '.gitignore').split(/\r?\n/);
  for (const rule of ['.env', '*.pem', '.omp/', '/.factory/runs/']) {
    assert.equal(rules.filter(line => line === rule).length, 1);
  }
  assert.equal(fs.existsSync(path.join(fresh, '.omp')), false);

  const plan = (root, ...flags) => cli(root, ['plan', '--root', root, '--target', 'main', ...flags]);
  const ship = ['ship', 'Conferir provas'];
  const start = ['new', '--feat', 'Conferir provas'];
  const required = { required: true };
  const empty = project({});
  blocked(validateShipQuality(empty, required));
  assert.deepEqual(validateShipQuality(empty), { ok: true, errors: [], report: null, legacy: true });
  assert.equal((await plan(empty)).code, 1);
  assert.match((await cli(empty, ship, { tracked: '.omp' })).warnings, /E_QUALITY_LEGACY/);
  assert.equal(fs.existsSync(path.join(empty, '.omp')), false);

  const both = project();
  const now = proof(both, 'release-bootstrap');
  const prior = proof(both, 'anterior');
  pair(both, current, now);
  pair(both, old, prior);
  await withLegacy(both, async () => {
    const chosen = validateShipQuality(both, required);
    approved(chosen, 'release-bootstrap');
    assert.equal(chosen.proofDigest, validateShipQuality(both, paths(current)).proofDigest);
    approved(validateShipQuality(both, paths(old)), 'anterior');
    blocked(validateShipQuality(both, paths('.factory/runs/inexistente')));
    blocked(validateShipQuality(both, { ...paths(current), reportPath: '../quality.json' }));
    const result = await plan(both);
    assert.equal(result.code, 0);
    assert.deepEqual(result.calls, []);
    const output = JSON.parse(result.logs[0]);
    assert.equal(output.status, 'PLANNED');
    assert.equal(output.dry_run, true);
    assert.equal(output.quality.legacy, false);
    assert.deepEqual(output.steps.map(step => step.status), Array(7).fill('NOT_EXECUTED'));
    assert.equal((await plan(both, '--report', 'ausente.json')).code, 1);
    assert.equal((await plan(both, '--context', 'ausente.json')).code, 1);
    assert.equal((await plan(both, '--run', 'outra')).code, 1);
    pair(both, '.factory/runs/outra', now);
    const isolated = await cli(both, [...ship, '--run', 'outra']);
    assert.equal(isolated.code, 1);
    assert.match(isolated.errors, /E_QUALITY.*outra execução/);
    assert.ok(!isolated.calls.some(([cmd]) => cmd === 'gh'));
    const explicit = await cli(both, [...ship, '--quality-report', 'ausente.json']);
    assert.equal(explicit.code, 1);
    assert.match(explicit.errors, /E_QUALITY/);
    assert.ok(!explicit.calls.some(([cmd]) => cmd === 'gh'));
  });

  const configured = project({ qualityPolicyVersion: 1, qualityReport: 'outro.json', qualityContext: 'contexto.json' });
  pair(configured, current, proof(configured, 'release-bootstrap'));
  const missing = await cli(configured, ship);
  assert.equal(missing.code, 1);
  assert.match(missing.errors, /E_QUALITY/);
  assert.ok(!missing.calls.some(([cmd]) => cmd === 'gh'));

  const fallback = project(generated);
  const legacy = proof(fallback, 'anterior');
  pair(fallback, old, legacy);
  await withLegacy(fallback, async () => {
    approved(validateShipQuality(fallback, required), 'anterior');
    approved(validateShipQuality(fallback), 'anterior');
    assert.equal((await plan(fallback)).code, 0);
    assert.equal((await plan(fallback, '--report', paths(current).reportPath,
      '--context', paths(current).contextPath)).code, 1);
    for (const tracked of ['.factory/runs', '.omp']) {
      const result = await cli(fallback, ship, { tracked });
      assert.equal(result.code, 1);
      assert.match(result.errors, /estado operacional.*índice/);
      assert.doesNotMatch(result.warnings, /E_QUALITY_LEGACY/);
      assert.ok(!result.calls.some(([, action]) => ['add', 'commit', 'push'].includes(action)));
    }
  });
  assert.equal(read(fallback, simulated + '/state/quality.json'), JSON.stringify(legacy.report));
  assert.equal(read(fallback, simulated + '/state/quality-context.json'), JSON.stringify(legacy.context));

  // As metades válidas têm o MESMO digest. Misturá-las passaria pela validação.
  for (const defect of ['só relatório', 'só contexto', 'JSON', 'digest', 'diretório', 'link', 'EACCES']) {
    const root = project();
    const valid = proof(root, 'release-bootstrap');
    pair(root, old, valid);
    fs.mkdirSync(path.join(root, current), { recursive: true });
    if (defect === 'só relatório') pair(root, current, { report: valid.report });
    if (defect === 'só contexto') pair(root, current, { context: valid.context });
    if (defect === 'JSON') pair(root, current, { ...valid, report: '{' });
    if (defect === 'digest') pair(root, current, {
      ...valid, context: { schema_version: 1, context_digest: '0'.repeat(64) },
    });
    if (defect === 'diretório') fs.mkdirSync(path.join(root, paths(current).reportPath));
    await withLegacy(root, async () => {
      approved(validateShipQuality(root, paths(old)), 'release-bootstrap');
      blocked(validateShipQuality(root, required));
      blocked(validateShipQuality(root));
      const result = await plan(root);
      assert.equal(result.code, 1, defect);
      assert.match(result.errors, /qualidade/i);
    }, ['link', 'EACCES'].includes(defect) ? defect : undefined);
  }

  for (const defect of ['sem contexto', 'sem relatório', 'inválido']) {
    const root = project();
    const valid = proof(root, 'anterior');
    pair(root, old, {
      report: defect === 'sem relatório' ? undefined : valid.report,
      context: defect === 'sem contexto' ? undefined : defect === 'inválido' ? '{}' : valid.context,
    });
    await withLegacy(root, async () => {
      blocked(validateShipQuality(root));
      blocked(validateShipQuality(root, required));
      if (defect === 'inválido') {
        const losses = [];
        const result = validateShipQuality(root, { includeCause: true, onLosses: value => losses.push(value) });
        blocked(result);
        assert.equal(result.cause, 'missing');
        assert.equal(losses.length, 1);
        assert.equal(losses[0].common, true);
      }
    });
  }

  // A reconferência de new precisa observar a mudança após a atualização simulada.
  const planning = project({ qualityPolicyVersion: 1 });
  pair(planning, current, proof(planning, 'release-bootstrap', true));
  pair(planning, old, proof(planning, 'anterior', true));
  await withLegacy(planning, async () => {
    blocked(validateShipQuality(planning, required)); // planejamento não autoriza entrega
    const result = await cli(planning, start, {
      onCall(cmd, [action]) {
        if (cmd === 'git' && action === 'pull') put(planning, paths(current).contextPath, '{}');
      },
    });
    assert.ok(result.calls.some(([cmd, action]) => cmd === 'git' && action === 'pull'));
    assert.equal(result.code, 1);
    assert.match(result.errors, /E_QUALITY/);
    assert.ok(!result.calls.some(([cmd, action]) => cmd === 'gh' && action === 'issue'));
  });

  for (const name of ['review.txt', 'secrets.json']) {
    const root = project({ qualityPolicyVersion: 1 });
    pair(root, current, proof(root, 'release-bootstrap'));
    pair(root, old, proof(root, 'anterior'));
    await withLegacy(root, async () => {
      const result = await cli(root, ship, {
        onCall(cmd, [action]) {
          if (cmd === 'git' && action === 'add') put(root, current + '/' + name, 'alterado');
        },
      });
      const added = result.calls.find(([cmd, action]) => cmd === 'git' && action === 'add');
      assert.ok(added);
      for (const dir of ['[.]factory/runs', '[.]omp']) {
        assert.ok(added.includes(':(exclude,top,glob)' + dir));
        assert.ok(added.includes(':(exclude,top,glob)' + dir + '/**'));
      }
      assert.equal(result.code, 1);
      assert.match(result.errors, /E_QUALITY/);
      assert.ok(!result.calls.some(([, action]) => ['commit', 'push'].includes(action)));
      const changed = validateShipQuality(root, { required: true, includeCause: true });
      blocked(changed);
      assert.equal(changed.cause, 'mismatch');
    });
  }
});
