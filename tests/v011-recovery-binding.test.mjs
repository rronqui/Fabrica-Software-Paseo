import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { inventory, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { hash, project, put, read } from './v011-config.test.mjs';
import { worktreeBatch } from './v011-compat.test.mjs';
import { accept, collect, green, phase, product, reviewAndValidate } from './v011-integration.test.mjs';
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
  // Variar apenas a resposta do adaptador offline, conservando seu rastro.
  let execute = cp.execFile;
  Object.defineProperty(cp, 'execFile', {
    configurable: true, get: () => execute,
    set(mock) {
      execute = (file, args, opts, callback) => mock(file, args, opts, (error, stdout, stderr) => {
        if (options.offline && args.includes('workspace')) return callback(Error('offline'), '', '');
        if (options.foreign && args.includes('status')) {
          const status = JSON.parse(stdout);
          stdout = JSON.stringify({ ...status, serverId: 'outra-autoridade' });
        }
        callback(error, stdout, stderr);
      });
    },
  });
  if (!options.crash) return;
  const rename = fs.renameSync;
  fs.renameSync = (from, to) => {
    rename(from, to);
    if (path.basename(path.dirname(to)) !== 'checkpoints') return;
    const { value } = JSON.parse(fs.readFileSync(path.join(to, 'checkpoint.json')));
    const rows = value.journal.filter(r => r.root === options.tree);
    if (!rows.length || !value.pending.some(p => p.id === rows[0].batch)) return;
    const status = options.crash === 'undo' ? 'RESTORED' : 'COMMITTED';
    if (rows.filter(r => r.status === status).length === (options.crash === 'before' ? 0 : 1)) process.exit(86);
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

function start(f, single) {
  const ids = single ? ['filtro'] : ['filtro', 'ordem'];
  if (single) {
    f.plan.slices.length = f.plan.demand.criteria.length = 1;
    fs.unlinkSync(product(f, 'ordem.mjs'));
  } else Object.assign(f.plan.slices[2], { sources: ['filtro.mjs'], reads: ['ordem.mjs'] });
  fs.unlinkSync(product(f, 'resumo.mjs'));
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, f.config);
  fs.mkdirSync(product(f, '.git'));
  Object.assign(f.mock, { git: true, gitExe: join(f.dir, 'git-offline'), sources: ids.map(id => id + '.mjs') });
  f.begin();
  worktreeBatch(f, 'RED', ids, () => single ?
    "\ntest('destino', () => assert.notEqual(process.cwd(), process.env.FAIL_DESTINATION));\n" : '');
  worktreeBatch(f, 'GREEN', ids);
}

function snapshot(f, roots, material) {
  const { pending, journal, delivery, jobs, limit, reopening } = f.state();
  const file = path => fs.existsSync(path) ? [identity(path), hash(read(path))] : null;
  return { pending, journal, delivery, reopening, jobs: jobs.map(j => j.assignmentId),
    balance: limit - jobs.length, taps: taps(f), starts: f.starts().length,
    files: roots.map(root => {
      const inv = inventory(root);
      return [identity(root), inv, Object.keys(inv.files).map(name => file(join(root, name)))];
    }),
    copies: material.flatMap(row => ['.data', '.backup', '.rejected'].map(ext => file(product(f, row.name + ext)))) };
}

function correction(f, point) {
  start(f, false);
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
  const initial = f.state();
  const sync = () => f.state().journal.filter(r => r.root === a.cwd);
  assert.equal(sync().length, 0);
  assert.equal(reopen(f, request, { tree: a.cwd, crash: point }).code, 86);
  const staged = sync();
  const count = rows => rows.filter(r => r.status === 'COMMITTED').length;
  assert.ok(staged.length > 1);
  assert.equal(count(staged), point === 'before' ? 0 : 1);
  assert.ok(f.state().pending.some(p => p.kind === 'file' && p.id === staged[0].batch));
  assert.equal(f.state().reopening.previousAssignmentId, a.assignmentId);
  const capture = () => snapshot(f, [f.root, a.cwd, c.cwd, validator.cwd], staged);
  const before = capture();
  const sessions = read(f.mock.sessions);
  const records = sessions.trim().split('\n').map(line => JSON.parse(line));
  const workspace = records.find(r => r.created && r.cwd === a.cwd);
  assert.equal(workspace.workspaceId, a.workspaceId);
  function refuse(change, error, query) {
    const offset = f.calls().length;
    const restore = change();
    const result = resume(f);
    restore();
    const calls = f.calls().slice(offset).map(call => call.op);
    assert.deepEqual({ code: result.code, status: result.body?.status, error: result.body?.error,
      committed: count(sync()), queried: query && calls.includes(query) },
    { code: 1, status: 'blocked', error, committed: count(staged), queried: query && true },
    'vínculo inválido deve preservar o prefixo / ' + point);
    assert.deepEqual(capture(), before);
  }
  const replace = patch => () => {
    put(f.mock.sessions, records.map(r => JSON.stringify(r === workspace ? { ...r, ...patch } : r)).join('\n') + '\n');
    return () => put(f.mock.sessions, sessions);
  };
  const override = (obj, key, value) => () => {
    const old = obj[key];
    obj[key] = value;
    return () => { if (old === undefined) delete obj[key]; else obj[key] = old; };
  };
  const unverified = 'ROUTING_IDENTITY_UNVERIFIED';
  refuse(replace({ workspaceId: 'ws-substituto' }), unverified, 'workspace ls');
  refuse(replace({ cwd: c.cwd }), unverified, 'workspace ls');
  refuse(override(f.mock, 'offline', true), unverified, 'workspace ls');
  refuse(override(f.mock, 'foreign', true), unverified, 'status');
  refuse(override(f.env, 'FABRICA_ROUTING_HOST_ID', 'outro'), 'ROUTING_CONTEXT_INVALID');
  refuse(override(f.env, 'FABRICA_ROUTING_DATA_CLASS', 'outra'), 'ROUTING_CONTEXT_INVALID');

  const offset = f.calls().length;
  assert.equal(resume(f).code, 0);
  assert.ok(f.calls().slice(offset).some(call => call.op === 'workspace ls'));
  const done = sync();
  assert.deepEqual(done.map(r => [r.name, r.stagedId]), staged.map(r => [r.name, r.stagedId]));
  assert.ok(done.every(r => r.status === 'COMMITTED' && identity(join(a.cwd, r.file)) === r.output.id));
  assert.deepEqual(done.slice(0, count(staged)), staged.slice(0, count(staged)));
  assert.deepEqual(f.state().pending, []);
  assert.deepEqual(inventory(a.cwd), initial.current);
  const after = capture();
  assert.deepEqual(after.files.filter((_, i) => i !== 1), before.files.filter((_, i) => i !== 1));
  assert.deepEqual([after.jobs, after.starts, after.taps], [before.jobs, before.starts, before.taps]);
  assert.equal(resume(f).code, 0);
  assert.deepEqual(capture(), after);
  assert.equal(request().code, 0);
  const next = phase(f, 'GREEN').at(-1);
  assert.deepEqual([next.previousAssignmentId, next.revision, next.cwd, next.workspaceId],
    [a.assignmentId, validator.revision, a.cwd, a.workspaceId]);
  request();
  f.wave('resume');
  assert.deepEqual([f.wave().remaining, f.starts().length, taps(f)], [before.balance - 1, before.starts + 1, before.taps]);
  assert.equal(f.starts().filter(s => s.labels.assignment === next.assignmentId).length, 1);
  assert.deepEqual(sync(), done);
}

function transfer(f, mode) {
  start(f, true);
  const validator = reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  const initial = f.state();
  const promote = () => f.run('promote');
  const destination = () => f.state().journal.filter(r => r.root === f.root);
  const proofs = taps(f);
  f.env.FAIL_DESTINATION = f.root;
  const interrupted = mode === 'order';
  const failure = interrupted ? reopen(f, promote, { tree: f.root, crash: 'undo' }) : promote();
  delete f.env.FAIL_DESTINATION;
  assert.equal(failure.code, interrupted ? 86 : 1);
  assert.equal(taps(f), proofs + 2);
  if (interrupted) {
    assert.deepEqual(destination().map(r => r.status), ['COMMITTED', 'RESTORED']);
    assert.equal(resume(f).code, 0);
  }
  const restored = destination();
  assert.equal(restored.length, 2);
  assert.ok(restored.every(r => r.status === 'RESTORED' && r.batch === restored[0].batch &&
    identity(product(f, r.name + '.rejected')) === r.output.id));
  assert.deepEqual(inventory(f.root), initial.baseline);
  assert.deepEqual(f.state().pending, []);
  assert.ok(!f.state().delivery);
  if (mode !== 'before') {
    const first = promote();
    assert.equal(first.code, 0);
    const receipt = f.state().delivery;
    assert.equal(receipt.revision, validator.revision);
    assert.deepEqual(inventory(f.root), initial.current);
    const committed = destination().slice(restored.length);
    assert.equal(committed.length, restored.length);
    assert.ok(committed.every(r => r.status === 'COMMITTED' && r.batch !== restored[0].batch));
    const intact = snapshot(f, [f.root], destination());
    assert.deepEqual(promote(), first);
    assert.deepEqual(snapshot(f, [f.root], destination()), intact);
  }
  const run = openRun(f.root, f.runId);
  const { value, version } = run.read();
  const material = destination();
  assert.deepEqual(material.slice(0, restored.length), restored);
  // A posição interna é estrutural. Permutar lotes completos mantém o checkpoint legível.
  value.journal = interrupted ? [...initial.journal, ...material.slice(restored.length), ...restored] :
    value.journal.filter(r => r.batch !== restored[0].batch);
  run.save(value, version);
  run.confirm(version + 1);
  const saved = run.read();
  assert.deepEqual(saved.value.journal, value.journal);
  run.save(saved.value, saved.version);
  assert.deepEqual(f.state().journal, value.journal);
  const capture = () => snapshot(f, [f.root], material);
  const before = capture();
  const retry = promote();
  const resumed = reopen(f, () => resume(f));
  assert.deepEqual([retry.code, resumed.code, resumed.body?.status, taps(f) - before.taps],
    [1, 1, 'blocked', 0], 'transferência RESTORED ausente ou fora de ordem / ' + mode);
  assert.match(retry.stderr, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/);
  assert.match(resumed.body.error, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/);
  assert.deepEqual(capture(), before);
}

await scenario(import.meta.url, 'Q135 A · worktree', {
  'V11-AC16/18/19/20/21 · vínculo antes da escrita': [2, f => correction(f, 'before')],
  'V11-AC16/18/19/20/21 · vínculo durante a aplicação': [2, f => correction(f, 'during')],
  'V11-AC04/19/20/22 · omissão após entrega': [2, f => transfer(f, 'after')],
  'V11-AC04/19/20/22 · omissão antes da entrega': [2, f => transfer(f, 'before')],
  'V11-AC04/19/20/22 · reversão retomada e ordem alterada': [2, f => transfer(f, 'order')],
}, [preload]);
