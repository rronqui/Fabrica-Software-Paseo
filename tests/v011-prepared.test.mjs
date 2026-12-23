import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { inventory } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { project, put, read } from './v011-config.test.mjs';
import { worktreeBatch } from './v011-compat.test.mjs';
import { accept, collect, green, phase, product } from './v011-integration.test.mjs';
import { identity, resume, scenario, taps } from './v011-prefix.test.mjs';

// Antes do dublê de v011-config, interceptar o Git fictício e as quedas
// no filho descartável. A CLI, os checkpoints e os testes TAP são reais.
function backend(cp, fs, path, options) {
  if (!options) return;
  const { root } = options;
  const head = 'a'.repeat(40);
  const trees = new Set(options.bound);
  const spawn = cp.spawnSync;
  cp.spawnSync = (file, args, opts) => {
    if (file !== options.gitExe) return spawn(file, args, opts);
    const { cwd } = opts;
    const [, , op, arg] = args;
    const output = (stdout = '') => ({ status: 0, stdout, stderr: '' });
    if (cwd !== root && !trees.has(cwd)) throw Error('árvore desconhecida');
    if (op === 'status' && arg === '--porcelain=v2')
      return output('# branch.oid ' + head + '\0# branch.head ' + (cwd === root ? 'main' : '(detached)') + '\0');
    if (op === 'ls-files' && arg === '--stage') return output(options.sources.join('\0') + '\0');
    if (op === 'rev-parse' && arg === '--show-toplevel') return output(cwd);
    const dir = args.at(-2);
    if (op === 'worktree' && arg === 'add' && cwd === root && args.at(-1) === head &&
        path.dirname(dir) === path.dirname(root) && /^\.fabrica-[a-f0-9-]{36}$/.test(path.basename(dir))) {
      fs.mkdirSync(dir);
      fs.writeFileSync(path.join(dir, '.git'), 'fixture');
      for (const name of options.sources) fs.copyFileSync(path.join(root, name), path.join(dir, name));
      trees.add(dir);
      return output();
    }
    throw Error('operação desconhecida');
  };
  // Alterar somente a segunda leitura da autoridade no comando em foco.
  let execute = cp.execFile, statuses = 0;
  Object.defineProperty(cp, 'execFile', {
    configurable: true, get: () => execute,
    set(mock) {
      execute = (file, args, opts, callback) => mock(file, args, opts, (error, stdout, stderr) => {
        if (options.switchAuthority && args.includes('status') && ++statuses === 2)
          stdout = JSON.stringify({ ...JSON.parse(stdout), serverId: 'outra-autoridade' });
        callback(error, stdout, stderr);
      });
    },
  });
  if (!options.crash && !options.onIntent) return;
  const rename = fs.renameSync;
  fs.renameSync = (from, to) => {
    rename(from, to);
    if (path.basename(path.dirname(to)) !== 'checkpoints') return;
    const { value } = JSON.parse(fs.readFileSync(path.join(to, 'checkpoint.json')));
    if (options.onIntent && value.jobs.at(-1)?.state === 'intent') {
      fs.appendFileSync(options.sessions, JSON.stringify(options.onIntent) + '\n');
      delete options.onIntent;
    }
    if (options.crash && value.pending.some(p => p.kind === 'file') &&
        value.journal.some(r => r.root === options.tree && r.status === 'COMMITTED')) process.exit(86);
  };
}

const preload = '--import=data:text/javascript;base64,' + Buffer.from(
  'import cp from "node:child_process";import fs from "node:fs";import path from "node:path";' +
  'import {workerData,isMainThread} from "node:worker_threads";(' + backend.toString() +
  ')(cp,fs,path,isMainThread?JSON.parse(fs.readFileSync("offline.json")):workerData?.options);'
).toString('base64');

function reopen(f, command, options = {}) {
  Object.assign(f.mock, { dist: project, bound: f.state().trees.map(t => t.cwd), ...options });
  f.env.NODE_OPTIONS = preload;
  try { return command(); } finally {
    delete f.env.NODE_OPTIONS;
    for (const k of ['dist', 'bound', ...Object.keys(options)]) delete f.mock[k];
  }
}

function prepare(f) {
  const ids = ['filtro', 'ordem'];
  Object.assign(f.plan.slices[2], { sources: ['filtro.mjs'], reads: ['ordem.mjs'] });
  fs.unlinkSync(product(f, 'resumo.mjs'));
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, f.config);
  fs.mkdirSync(product(f, '.git'));
  Object.assign(f.mock, { git: true, gitExe: join(f.dir, 'git-offline'), sources: ids.map(id => id + '.mjs') });
  f.begin();
  worktreeBatch(f, 'RED', ids);
  worktreeBatch(f, 'GREEN', ids);
  const extended = green + 'export const resumo = value + 1;\n';
  const title = JSON.stringify(f.plan.demand.criteria[2]);
  const red = "import { test } from 'node:test'; import assert from 'node:assert/strict';\n" +
    "import * as source from './filtro.mjs';\ntest(" + title + ", () => assert.equal(source.resumo, 2));\n";
  for (const [key, file, bytes] of [['RED', 'resumo.test.mjs', red], ['GREEN', 'filtro.mjs', extended]]) {
    f.wave('next');
    const job = phase(f, key).at(-1);
    assert.equal(job.sliceId, 'resumo');
    put(join(job.cwd, file), bytes);
    f.reply(job, key);
    const wave = f.wave('resume');
    if (key === 'RED') accept(f, [wave.slices[2]]);
  }
  const [a, , c] = phase(f, 'GREEN');
  const reason = 'incluir exportação padrão preservando o resumo';
  f.wave('next');
  for (const key of ['review-technical', 'review-requirements'])
    f.reply(phase(f, key).at(-1), 'PASS', { findings: [] });
  f.wave('resume');
  f.wave('next');
  const validator = phase(f, 'validate').at(-1);
  const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'ensaio ' + k }]));
  gates.contract = { status: 'FAIL', origin: 'CODIGO', evidence: reason };
  f.reply(validator, 'FAIL', { findings: [reason], gates });
  collect(f, validator);
  assert.equal(phase(f, 'validate').at(-1).diagnostic.failureKind, 'QUALITY_BLOCKED');
  const request = () => f.run('request', 'GREEN', 'filtro', reason);
  return { a, c, validator, request };
}

const unverified = 'ROUTING_IDENTITY_UNVERIFIED';

function correction(f, mode) {
  const { a, c, validator, request } = prepare(f);
  const sync = () => f.state().journal.filter(row => row.root === a.cwd);
  const duplicate = { created: true, workspaceId: 'ws-duplicado', cwd: a.cwd };
  const duplicateId = { ...duplicate, workspaceId: a.workspaceId, cwd: c.cwd };
  const sessions = read(f.mock.sessions);
  const add = row => put(f.mock.sessions, sessions + JSON.stringify(row) + '\n');
  const restore = () => put(f.mock.sessions, sessions);
  const initial = f.state();
  const starts = f.starts().length, proofs = taps(f);
  const files = root => {
    const inv = inventory(root);
    return [identity(root), inv, Object.keys(inv.files).map(file => identity(join(root, file)))];
  };
  const work = () => {
    const { pending, reopening, journal, current, trees } = f.state();
    return { pending, reopening, journal, current, trees, files: [f.root, a.cwd, c.cwd, validator.cwd].map(files),
      taps: taps(f) };
  };
  const capture = () => ({ ...work(), jobs: f.state().jobs, sessions: read(f.mock.sessions),
    remaining: f.wave().remaining, sends: f.calls().filter(r => r.op === 'run').length });
  const ops = from => f.calls().slice(from).map(r => r.op);
  const query = ['status', 'workspace ls', 'status'];
  const before = initial.limit - initial.jobs.length;
  let predecessor = a, send = request, cost = 1;
  assert.equal(sync().length, 0);

  if (mode === 'direct' || mode === 'retry') {
    // A duplicação do ID permite ensaiar retry-absent mesmo antes da correção da raiz.
    const onIntent = mode === 'direct' ? duplicate : duplicateId;
    const result = reopen(f, request, { onIntent });
    assert.ok(read(f.mock.sessions).includes(JSON.stringify(onIntent)));
    assert.deepEqual([result.code, result.stderr, f.starts().length - starts, f.wave().remaining],
      [1, unverified, 0, before - 1], 'vínculo ambíguo após intenção deve impedir envio / ' + mode);
    assert.equal(read(f.mock.sessions), sessions + JSON.stringify(onIntent) + '\n');
    restore();
    const absent = f.state().jobs.at(-1);
    assert.deepEqual([absent.previousAssignmentId, absent.state, absent.absenceProof, absent.executionId],
      [a.assignmentId, 'absent', { kind: 'not-invoked', correlation: absent.correlation }, undefined]);
    predecessor = absent;
    send = () => f.run('retry-absent', absent.assignmentId);
    cost = 2;
  } else {
    assert.equal(reopen(f, request, { tree: a.cwd, crash: true }).code, 86);
    const staged = sync();
    assert.ok(staged.length > 1 && staged.filter(r => r.status === 'COMMITTED').length === 1);
    assert.ok(f.state().pending.some(p => p.id === staged[0].batch));
    if (mode === 'authority') {
      const prefix = capture();
      const offset = f.calls().length;
      const result = reopen(f, () => resume(f), { switchAuthority: true });
      assert.deepEqual(ops(offset).filter(op => query.includes(op)), query);
      assert.deepEqual([result.code, result.body?.status, result.body?.error], [1, 'blocked', unverified]);
      assert.deepEqual(capture(), prefix);
      add(duplicate);
      const ambiguous = capture();
      f.wave('resume', unverified);
      assert.deepEqual(capture(), ambiguous);
      restore();
    }
    assert.equal(resume(f).code, 0);
    assert.deepEqual(sync().map(r => [r.name, r.stagedId]), staged.map(r => [r.name, r.stagedId]));
    assert.deepEqual(sync()[0], staged[0]);
    assert.equal(f.wave().remaining, before);
  }
  assert.deepEqual(f.state().pending, []);
  assert.equal(f.state().reopening.previousAssignmentId, a.assignmentId);
  assert.ok(sync().length > 1 && sync().every(r => r.status === 'COMMITTED'));
  assert.deepEqual(inventory(a.cwd), initial.current);
  assert.deepEqual([taps(f), read(f.mock.sessions)], [proofs, sessions]);
  const prepared = work();

  if (mode !== 'authority') {
    for (const row of [duplicateId, duplicate]) {
      add(row);
      const prefix = capture();
      const result = send();
      assert.deepEqual([result.code, result.stderr, prefix.remaining - f.wave().remaining, f.starts().length - starts],
        [1, unverified, 0, 0], 'vínculo ambíguo antes da reserva / ' + mode + ' / ' + row.workspaceId);
      assert.deepEqual(capture(), prefix);
      restore();
    }
  }
  const offset = f.calls().length;
  assert.equal(send().code, 0);
  const calls = ops(offset);
  if (mode !== 'authority')
    assert.deepEqual(calls.slice(0, calls.indexOf('run')).filter(op => query.includes(op)), [...query, ...query]);
  const next = f.state().jobs.at(-1);
  assert.deepEqual([next.previousAssignmentId, next.revision, next.cwd, next.workspaceId],
    [predecessor.assignmentId, validator.revision, a.cwd, a.workspaceId]);
  if (cost === 2) {
    assert.deepEqual(f.state().jobs.at(-2), predecessor);
    assert.notEqual(next.correlation, predecessor.correlation);
  }
  send();
  f.wave('resume');
  assert.deepEqual([f.wave().remaining, f.starts().length, f.starts().at(-1).labels.assignment],
    [before - cost, starts + 1, next.assignmentId]);
  assert.deepEqual(work(), prepared);
}

await scenario(import.meta.url, 'Q135 A · V11-AC16/18/19/20/21 · A→C→A', {
  'P1 · raiz duplicada após resume sem reserva': [2, f => correction(f, 'resumed')],
  'P1 · preparo direto, perda de vínculo entre intenção e envio e retry-absent': [2, f => correction(f, 'direct')],
  'P1 · raiz duplicada antes da reserva em retry-absent': [2, f => correction(f, 'retry')],
  'P2 · segunda autoridade diverge, depois vínculo único recuperado': [2, f => correction(f, 'authority')],
}, [preload]);
