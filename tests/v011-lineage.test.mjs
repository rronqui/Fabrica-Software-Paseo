import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import fs from 'node:fs';
import { join } from 'node:path';
import { once } from 'node:events';
import { isMainThread, Worker, workerData } from 'node:worker_threads';
import { inventory, openRun } from '../core/store.mjs';
import { prove } from '../core/proof.mjs';
import { fixture, project, put, read } from './v011-config.test.mjs';
import { worktreeBatch } from './v011-compat.test.mjs';
import { accept, assertion, collect, green, original, phase, product, propose, reviewAndValidate,
  sharedGreen, status, wrong } from './v011-integration.test.mjs';

const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
// O worker da CLI herda o preload. Simular somente os subprocessos Git
// de uma base fixa. As árvores, provas, arquivos e cópias têm identidades reais.
function treeBackend(cp, fs, path, options) {
  if (!options) return;
  const { root } = options;
  const base = path.dirname(root);
  const head = 'a'.repeat(40);
  const trees = new Set();
  const spawn = cp.spawnSync;
  cp.spawnSync = (file, args, opts) => {
    if (file !== options.gitExe) {
      const result = spawn(file, args, opts);
      // Trocar a cópia depois da prova final no destino e antes do registro.
      if (options.changeAfterProof && file === process.execPath && args.includes('--test') &&
          opts.cwd === root && result.status === 0) {
        fs.writeFileSync(options.changeAfterProof, 'alterado');
        delete options.changeAfterProof;
      }
      return result;
    }
    const { cwd } = opts;
    const [, , op, arg] = args;
    const output = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    if (cwd !== root && !trees.has(cwd)) throw Error('árvore desconhecida');
    if (op === 'status' && arg === '--porcelain=v2')
      return output('# branch.oid ' + head + '\0# branch.head ' + (cwd === root ? 'main' : '(detached)') + '\0');
    if (op === 'status' && arg === '--porcelain=v1') return output();
    if (op === 'ls-files' && arg === '--stage') return output('filtro.mjs\0ordem.mjs\0');
    if (op === 'rev-parse' && arg === '--show-toplevel') return output(cwd);
    if (op === 'worktree' && arg === 'add' && cwd === root && args.at(-1) === head) {
      const dir = args.at(-2);
      if (path.dirname(dir) !== base || !/^\.fabrica-[a-f0-9-]{36}$/.test(path.basename(dir)))
        throw Error('destino fora da fixture');
      fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, '.git'), 'fixture');
      for (const name of ['filtro.mjs', 'ordem.mjs'])
        fs.copyFileSync(path.join(root, name), path.join(dir, name));
      trees.add(dir);
      return output();
    }
    if (op === 'worktree' && arg === 'remove' && cwd === root && trees.delete(args.at(-1))) {
      fs.renameSync(args.at(-1), args.at(-1) + '.retirada');
      return output();
    }
    throw Error('operação inesperada na base de teste');
  };
}

const preload = 'import cp from "node:child_process";import fs from "node:fs";import path from "node:path";' +
  'import {workerData} from "node:worker_threads";(' + treeBackend.toString() + ')(cp,fs,path,workerData?.options);';
const identity = file => {
  const stat = fs.statSync(file, { bigint: true });
  return stat.dev + ':' + stat.ino;
};

function correctB(f, b) {
  const [a, rejected] = phase(f, 'GREEN');
  const row = f.state().journal.find(r => r.assignmentId === b.assignmentId);
  assert.deepEqual([a.valid, rejected.diagnostic?.failureKind, row.status, row.intent],
    [true, 'PROOF_FAILED', 'RESTORED', undefined]);
  const file = suffix => product(f, row.name + suffix);
  for (const [suffix, id, bytes] of [['.data', row.stagedId, wrong], ['.rejected', row.output.id, wrong],
    ['.backup', row.original.id, original]]) {
    assert.equal(identity(file(suffix)), id);
    assert.equal(read(file(suffix)), bytes);
  }
  assert.equal(identity(product(f, row.file)), row.restored.id);
  assert.equal(read(product(f, row.file)), original);
  const prefix = inventory(f.root).digest;
  assert.equal(prefix, a.proof.revision);
  assert.equal(f.run('request', 'GREEN', 'ordem', 'corrigir a prova de B').code, 0);
  const retry = phase(f, 'GREEN').at(-1);
  assert.deepEqual([retry.previousAssignmentId, retry.retryReason.diagnostic, retry.revision],
    [b.assignmentId, rejected.diagnostic.evidenceDigest, prefix]);
  propose(f, retry, green);
  f.wave('resume');
  const saved = f.state();
  const next = saved.journal.find(r => r.assignmentId === retry.assignmentId);
  assert.deepEqual([next.status, next.original.id, next.before], ['COMMITTED', row.restored.id, row.before]);
  const [, failed, winner] = phase(f, 'GREEN');
  assert.ok(!failed.valid && winner.valid);
  assert.equal(saved.waves[0].proof.revision, winner.proof.revision);
  return file('.rejected');
}

function integrate(f, tree, correction) {
  Object.assign(f.plan.slices[2], { sources: ['filtro.mjs'], reads: ['ordem.mjs'] });
  fs.unlinkSync(product(f, 'resumo.mjs'));
  const baseline = inventory(f.root);
  let restored, first;
  if (tree) {
    f.config.parallelism.workspace = 'worktree';
    put(f.configFile, f.config);
    fs.mkdirSync(product(f, '.git'));
    f.mock.git = true;
    f.mock.gitExe = join(f.dir, 'git-offline');
    f.begin();
    for (const key of ['RED', 'GREEN']) worktreeBatch(f, key, ['filtro', 'ordem']);
  } else {
    const [a, b] = sharedGreen(f);
    propose(f, a, green);
    propose(f, b, correction ? wrong : green);
    first = collect(f, a);
    assert.equal(collect(f, b).code, 0);
    f.wave('resume');
    if (correction) restored = correctB(f, b);
  }
  const [a] = phase(f, 'GREEN');
  first ??= collect(f, a);
  assert.equal(first.code, 0);
  assert.deepEqual(status(f), ['integrated', 'integrated', 'ready']);
  const title = JSON.stringify(f.plan.demand.criteria[2]);
  const red = "import { test } from 'node:test'; import assert from 'node:assert/strict';\n" +
    "import * as source from './filtro.mjs';\ntest(" + title + ", () => assert.equal(source.resumo, 2));\n";
  const extended = green + 'export const resumo = value + 1;\n';
  for (const [key, file, bytes] of [['RED', 'resumo.test.mjs', red], ['GREEN', 'filtro.mjs', extended]]) {
    f.wave('next');
    const job = phase(f, key).at(-1);
    assert.equal(job.sliceId, 'resumo');
    if (tree) {
      put(join(job.cwd, file), bytes);
      f.reply(job, key, { evidence: prove(job.cwd, ['resumo.test.mjs'], key).evidence });
    } else propose(f, job, bytes);
    const wave = f.wave('resume');
    if (key === 'RED') accept(f, [wave.slices[2]]);
  }
  assert.deepEqual(status(f), ['integrated', 'integrated', 'integrated']);
  const state = f.state();
  const root = tree ? state.trees.find(t => t.id === 'global').cwd : f.root;
  const [left, right] = state.journal.filter(r => r.root === root && r.file === 'filtro.mjs');
  assert.equal(left.assignmentId, a.assignmentId);
  assert.equal(left.output.id, right.original.id);
  assert.equal(left.after, right.before);
  assert.equal(read(join(root, 'filtro.mjs')), extended);
  assert.equal(read(join(root, 'filtro.test.mjs')), assertion(f, 'filtro'));
  if (tree) {
    assert.deepEqual(inventory(f.root), baseline);
    assert.equal(read(join(a.cwd, 'filtro.mjs')), green);
  }
  const data = product(f, left.name + '.data');
  assert.equal(identity(data), left.stagedId);
  assert.equal(read(data), green);
  return { a, first, restored, left, data, root };
}

function history(f, tree, scenario) {
  const correction = scenario === 'restauração';
  const { a, first, restored, left, data, root } = integrate(f, tree, correction);
  const run = openRun(f.root, f.runId);
  function replay() {
    const snapshot = run.read();
    const r = collect(f, a);
    assert.deepEqual(run.read(), snapshot);
    assert.equal(f.starts().length, snapshot.value.jobs.length);
    return r;
  }
  const rejected = { ...first, code: 1, body: { ...first.body, error: inconclusive } };
  if (correction) {
    const valid = replay();
    const preserved = join(f.dir, 'saída-original');
    fs.renameSync(restored, preserved);
    put(restored, wrong);
    assert.notEqual(identity(restored), identity(preserved));
    const swapped = replay();
    fs.unlinkSync(restored);
    fs.renameSync(preserved, restored);
    const again = replay();
    assert.deepEqual([valid, swapped, again], [first, rejected, first]);
    return;
  }
  const validator = reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  assert.equal(validator.revision, inventory(root).digest);
  const before = inventory(f.root);
  if (scenario === 'lacuna') {
    const { value, version } = run.read();
    // Retirar a unidade inteira mantém a numeração interna dos demais lotes.
    value.journal = value.journal.filter(r => r.batch !== left.batch);
    run.save(value, version);
    assert.ok(!run.read().value.journal.some(r => r.name === left.name));
  } else if (scenario === 'confirmação') {
    f.mock.changeAfterProof = data;
  } else {
    put(data, original);
    if (scenario === 'recoleta') assert.deepEqual(replay(), rejected);
  }
  const result = f.run('promote');
  const state = f.state();
  const preserved = inventory(f.root).digest === before.digest;
  const blocked = /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED|PROPOSAL_INVALID)$/;
  if (scenario === 'direta e reconfirmação') {
    // Repor os bytes da própria fixture, mantendo o arquivo de preparação.
    // O mesmo histórico íntegro deve permitir entrega e repetição idempotente.
    put(data, green);
    assert.equal(identity(data), left.stagedId);
    assert.equal(f.run('promote').code, 0);
    const delivery = f.state().delivery;
    assert.equal(delivery.revision, validator.revision);
    assert.equal(f.run('promote').code, 0);
    put(data, original);
    const repeat = f.run('promote');
    const resume = f.cli('wave', 'resume', f.root, f.runId);
    assert.deepEqual(f.state().delivery, delivery);
    assert.deepEqual({ code: result.code, delivered: !!state.delivery, preserved,
      repeat: repeat.code, resume: resume.code },
      { code: 1, delivered: false, preserved: true, repeat: 1, resume: 1 });
    assert.match(repeat.stderr, blocked);
  } else if (scenario === 'confirmação') {
    assert.equal(read(data), 'alterado');
    assert.deepEqual([result.code, !!state.delivery], [1, false]);
    if (tree) assert.ok(state.journal.some(r => r.root === f.root));
  } else {
    assert.deepEqual({ code: result.code, delivered: !!state.delivery, preserved },
      { code: 1, delivered: false, preserved: true });
  }
  assert.match(result.stderr, blocked);
}

function child(f, script, action) {
  f.mock.dist = project;
  f.env.NODE_OPTIONS = '--import=data:text/javascript;base64,' + Buffer.from(script).toString('base64');
  try { return action(); }
  finally { delete f.mock.dist; delete f.env.NODE_OPTIONS; }
}

async function transfer(f, swap) {
  const [job] = sharedGreen(f);
  propose(f, job, green);
  assert.equal(collect(f, job).code, 0);
  const target = product(f, 'filtro.mjs');
  const args = ['wave', 'resume', f.root, f.runId];
  f.mock.fault = { method: 'openSync', target, code: 'ENOSPC' };
  assert.equal(f.cli(...args).code, 1);
  delete f.mock.fault;
  const parent = product(f, '.factory/runs');
  const lock = join(parent, '.integrator');
  const owner = join(lock, 'owner.json');
  const pending = read(join(lock, 'pending.json'));
  const stop = 'import fs from "node:fs"; const write = fs.writeFileSync;' +
    'fs.writeFileSync = (file, data, opts) => {if(file===' + JSON.stringify(owner) + '){' +
    'write(file,Buffer.from(data).subarray(0,7),opts); process.exit(86);}return write(file,data,opts);};';
  assert.equal(child(f, stop, () => f.cli(...args)).code, 86);
  const claim = join(lock, 'takeover');
  const [marker] = fs.readdirSync(claim);
  const { batch, transfer } = JSON.parse(read(join(claim, marker)));
  const area = join(parent, '.takeover-' + batch);
  const slot = join(area, 'slot');
  assert.equal(identity(slot), transfer.slot);
  assert.equal(identity(owner), transfer.slot);
  const foreign = put(join(parent, '.takeover-alheio/slot'), 'preservar');
  const foreignId = identity(foreign);
  let residues = [];
  if (swap) {
    const bytes = read(slot);
    fs.renameSync(slot, join(f.dir, 'preservado'));
    put(slot, bytes);
    const replacement = identity(slot);
    assert.notEqual(replacement, transfer.slot);
    for (let i = 0; i < 2; i++) {
      f.wave('resume', 'RECOVERY_REQUIRED');
      assert.equal(read(join(lock, 'pending.json')), pending);
      assert.equal(identity(slot), replacement);
      assert.equal(read(slot), bytes);
      assert.equal(identity(owner), transfer.slot);
    }
  } else {
    const codes = await f.race(args);
    assert.ok(codes.includes(0) && codes.every(c => c === 0 || c === 1));
    const winner = identity(target);
    assert.equal(f.wave('resume').pending.length, 0);
    assert.equal(identity(target), winner);
    assert.equal(read(target), green);
    assert.equal(f.state().waves[0].integrationAttempt, 1);
    assert.equal(f.starts().length, 2);
    residues = fs.readdirSync(parent).filter(n => n.startsWith('.takeover-' + batch))
      .flatMap(n => fs.readdirSync(join(parent, n))).filter(n => ['slot', 'interrupted'].includes(n));
  }
  assert.equal(identity(foreign), foreignId);
  assert.equal(read(foreign), 'preservar');
  assert.deepEqual(residues, []);
}

function direct(f) {
  const [job] = sharedGreen(f);
  propose(f, job, green);
  f.wave('resume');
  reviewAndValidate(f, 2);
  assert.equal(f.run('promote').code, 0);
  assert.equal(f.run('promote').code, 0);
  assert.equal(f.state().delivery.revision, inventory(f.root).digest);
}

if (isMainThread) {
  // Cada fluxo tem alvo e CLI próprios. Path pode ter caixa mista no Windows.
  describe('Q133 A · histórico e posse', { concurrency: true }, () => {
    const cases = ['direta e reconfirmação', 'recoleta', 'lacuna', 'confirmação'];
    for (const mode of ['shared', 'worktree']) {
      for (const scenario of mode === 'shared' ? [...cases, 'restauração', 'simples', 'resíduos', 'troca'] : cases) {
        const ids = ['resíduos', 'troca'].includes(scenario) ? '19/20' : scenario === 'restauração' ? '15/21/22' : '19/21/22';
        test('V11-AC' + ids + ' · ' + mode + ' / ' + scenario, async () => {
          const env = { ...process.env };
          if (process.platform === 'win32') {
            for (const key of Object.keys(env)) if (key.toUpperCase() === 'PATH') delete env[key];
            env.PATH = process.env.PATH;
          }
          const execArgv = mode === 'worktree' || scenario === 'confirmação' ?
            ['--import=data:text/javascript;base64,' + Buffer.from(preload).toString('base64')] : [];
          const worker = new Worker(new URL(import.meta.url), { env, execArgv, workerData: { mode, scenario } });
          const [exit] = await once(worker, 'exit');
          assert.equal(exit, 0);
        });
      }
    }
  });
} else {
  const { mode, scenario } = workerData;
  const cleanup = [];
  try {
    const single = ['resíduos', 'troca', 'simples'].includes(scenario);
    const f = fixture({ after: fn => cleanup.push(fn) }, single ? 1 : 2);
    if (scenario === 'simples') direct(f);
    else if (single) await transfer(f, scenario === 'troca');
    else history(f, mode === 'worktree', scenario);
  } finally {
    for (const fn of cleanup.reverse()) await fn();
  }
}
