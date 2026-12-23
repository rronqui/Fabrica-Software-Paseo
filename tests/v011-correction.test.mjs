import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inventory } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { hash, project, put, read } from './v011-config.test.mjs';
import { worktreeBatch } from './v011-compat.test.mjs';
import { accept, collect, green, phase, product } from './v011-integration.test.mjs';
import { identity, scenario, taps } from './v011-prefix.test.mjs';

// Antes do dublê de v011-config, interceptar o Git fictício e as trocas de vínculo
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
  // Interferências locais no intervalo entre consulta e decisão.
  let execute = cp.execFile, statuses = 0;
  Object.defineProperty(cp, 'execFile', {
    configurable: true, get: () => execute,
    set(mock) {
      execute = (file, args, opts, callback) => mock(file, args, opts, (error, stdout, stderr) => {
        if (options.switchAuthority && args.includes('status') && ++statuses === 2)
          stdout = JSON.stringify({ ...JSON.parse(stdout), serverId: 'outra-autoridade' });
        if (args.includes('workspace') && args.includes('ls')) {
          if (options.switchHost) process.env.FABRICA_ROUTING_HOST_ID = 'outro';
          if (options.advance) {
            return import(options.advance).then(({ openRun }) => {
              const run = openRun(root, options.runId);
              const { value, version } = run.read();
              run.save(value, version);
              callback(error, stdout, stderr);
            });
          }
        }
        callback(error, stdout, stderr);
      });
    },
  });
  if (!options.onIntent) return;
  const rename = fs.renameSync;
  fs.renameSync = (from, to) => {
    rename(from, to);
    if (path.basename(path.dirname(to)) !== 'checkpoints') return;
    const { value } = JSON.parse(fs.readFileSync(path.join(to, 'checkpoint.json')));
    if (options.onIntent && value.jobs.at(-1)?.state === 'intent') {
      fs.appendFileSync(options.sessions, JSON.stringify(options.onIntent) + '\n');
      delete options.onIntent;
    }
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
  const consumerTest = "import { test } from 'node:test'; import assert from 'node:assert/strict';\n" +
    "import * as source from './filtro.mjs';\ntest(" + title + ", () => assert.equal(source.resumo, 2));\n";
  for (const [key, file, bytes] of [['RED', 'resumo.test.mjs', consumerTest], ['GREEN', 'filtro.mjs', extended]]) {
    f.wave('next');
    const job = phase(f, key).at(-1);
    assert.equal(job.sliceId, 'resumo');
    put(join(job.cwd, file), bytes);
    f.reply(job, key);
    const wave = f.wave('resume');
    if (key === 'RED') accept(f, [wave.slices[2]]);
  }
  const [a, b, c] = phase(f, 'GREEN');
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
  assert.equal(f.run('request', 'RED', 'filtro', 'Cobrir a exportação padrão').code, 0);
  const red = phase(f, 'RED').at(-1);
  assert.deepEqual([red.sliceId, red.cwd, red.revision], ['filtro', a.cwd, validator.revision]);
  const test = "import { test } from 'node:test'; import assert from 'node:assert/strict';\n" +
    "import * as src from './filtro.mjs';\ntest(" + JSON.stringify(f.plan.demand.criteria[0]) +
    ", () => assert.equal(src.default, 1));\n";
  put(join(a.cwd, 'filtro.test.mjs'), test);
  f.reply(red, 'RED');
  accept(f, [f.wave('resume').slices[0]]);
  const accepted = phase(f, 'RED').at(-1);
  assert.equal(accepted.acceptance.proofDigest, accepted.proofDigest);
  assert.equal(accepted.proof.tests['filtro.test.mjs'], hash(test));
  const sync = f.state().journal.filter(r => r.root === a.cwd);
  assert.ok(sync.length && sync.every(r => r.status === 'COMMITTED'));
  return { a, b, c, validator, extended, accepted, sync,
    request: () => f.run('request', 'GREEN', 'filtro', reason) };
}

const unverified = 'ROUTING_IDENTITY_UNVERIFIED';

function work(f) {
  const { trees, reopening, current, pending, journal } = f.state();
  const roots = [f.root, ...trees.map(t => t.cwd)];
  return { trees, reopening, current, pending, journal, taps: taps(f), files: roots.map(root => {
    const inv = inventory(root);
    return [identity(root), inv, Object.keys(inv.files).map(file => identity(join(root, file)))];
  }) };
}

function finish(f, prepared, send, predecessor) {
  const { a, b, c, validator, extended, accepted, sync } = prepared;
  const revision = inventory(a.cwd).digest;
  assert.notEqual(revision, validator.revision);
  const remaining = f.wave().remaining, starts = f.starts().length;
  assert.equal(send().code, 0);
  const job = phase(f, 'GREEN').at(-1);
  assert.deepEqual([job.previousAssignmentId, job.revision, job.cwd, job.workspaceId, job.state],
    [predecessor.assignmentId, revision, a.cwd, a.workspaceId, 'active']);
  assert.notEqual(job.correlation, predecessor.correlation);
  assert.equal(read(join(a.cwd, 'filtro.mjs')), extended);
  const corrected = extended + 'export default value;\n';
  put(join(a.cwd, 'filtro.mjs'), corrected);
  f.reply(job, 'GREEN');
  f.wave('resume');
  const state = f.state();
  const wave = state.waves.at(-1);
  assert.ok(wave.integrated && !state.reopening && !state.pending.length);
  assert.deepEqual(state.slices.map(s => s.state), Array(3).fill('integrated'));
  assert.deepEqual(phase(f, 'RED').at(-1), accepted);
  assert.deepEqual(phase(f, 'GREEN').at(-1).proof.tests, accepted.proof.tests);
  assert.deepEqual(state.jobs.find(j => j.assignmentId === b.assignmentId), b);
  assert.equal(state.jobs.find(j => j.assignmentId === c.assignmentId).revalidated.proofDigest, wave.proofDigest);
  assert.equal(wave.proof.revision, inventory(validator.cwd).digest);
  assert.equal(read(join(validator.cwd, 'filtro.mjs')), corrected);
  assert.equal(read(join(validator.cwd, 'filtro.test.mjs')), read(join(a.cwd, 'filtro.test.mjs')));
  assert.deepEqual(state.journal.filter(r => r.root === a.cwd), sync);
  assert.deepEqual(inventory(f.root), state.baseline);
  const done = work(f);
  f.wave('resume');
  assert.deepEqual(work(f), done);
  assert.deepEqual([f.wave().remaining, f.starts().length, f.starts().at(-1).labels.assignment],
    [remaining - 1, starts + 1, job.assignmentId]);
}

function correction(f, mode) {
  const prepared = prepare(f);
  const { a, c, request } = prepared;
  const duplicate = { created: true, workspaceId: 'ws-duplicado', cwd: a.cwd };
  const duplicateId = { ...duplicate, workspaceId: a.workspaceId, cwd: c.cwd };
  const sessions = read(f.mock.sessions);
  const prefix = work(f);
  const initial = f.state();
  const remaining = f.wave().remaining, starts = f.starts().length;
  const sends = () => f.calls().filter(e => e.op === 'run').length;
  const sent = sends();

  function refuse(send, row, options, error = unverified) {
    const before = f.state();
    if (row) put(f.mock.sessions, sessions + JSON.stringify(row) + '\n');
    const expected = read(f.mock.sessions);
    const offset = f.calls().length;
    const result = options ? reopen(f, send, options) : send();
    assert.deepEqual([result.code, result.stderr, before.jobs.length - f.state().jobs.length,
      f.starts().length - starts, sends() - sent], [1, error, 0, 0, 0],
    'saída, erro, variação do saldo, sessões, envios');
    if (options?.switchAuthority)
      assert.deepEqual(f.calls().slice(offset).map(e => e.op).filter(op => ['status', 'workspace ls'].includes(op)),
        ['status', 'workspace ls', 'status']);
    assert.equal(read(f.mock.sessions), expected);
    if (options?.advance) assert.equal(f.state().generation, before.generation + 1);
    assert.deepEqual(f.state().jobs, before.jobs);
    assert.equal(f.wave().remaining, before.limit - before.jobs.length);
    assert.deepEqual(work(f), prefix);
    if (row) put(f.mock.sessions, sessions);
  }

  function late(send, onIntent, prior, cost) {
    const result = reopen(f, send, { onIntent });
    assert.ok(read(f.mock.sessions).includes(JSON.stringify(onIntent)));
    assert.deepEqual([result.code, result.stderr, remaining - f.wave().remaining, f.starts().length - starts,
      sends() - sent], [1, unverified, cost, 0, 0], 'saída, erro, intenções consumidas, sessões, envios');
    assert.equal(read(f.mock.sessions), sessions + JSON.stringify(onIntent) + '\n');
    put(f.mock.sessions, sessions);
    const job = f.state().jobs.at(-1);
    assert.deepEqual([job.routingKey, job.previousAssignmentId, job.state, job.absenceProof, job.executionId,
      job.startSettled], ['GREEN', prior.assignmentId, 'absent',
      { kind: 'not-invoked', correlation: job.correlation }, undefined, undefined]);
    assert.notEqual(job.correlation, prior.correlation);
    assert.equal(job.revision, inventory(a.cwd).digest);
    assert.deepEqual(work(f), prefix);
    return job;
  }

  if (mode === 'late' || mode === 'retry') {
    // A colisão de ID já é detectada e permite alcançar a sucessora na base RED.
    const absent = late(request, mode === 'late' ? duplicate : duplicateId, a, 1);
    const retry = () => f.run('retry-absent', absent.assignmentId);
    if (mode === 'late') {
      refuse(retry, duplicate);
      return finish(f, prepared, retry, absent);
    }
    const next = late(retry, duplicate, absent, 2);
    assert.deepEqual(f.state().jobs.at(-2), absent);
    assert.equal(f.run('retry-absent', next.assignmentId).stderr, 'ROUTING_DISPATCH_LIMIT');
    assert.deepEqual([f.wave().remaining, sends()], [remaining - 2, sent]);
    return;
  }
  if (mode === 'root') refuse(request, duplicate);
  if (mode === 'authority') refuse(request, null, { switchAuthority: true });
  if (mode === 'stable') {
    refuse(request, duplicateId);
    refuse(request, null, { switchHost: true }, 'ROUTING_CONTEXT_INVALID');
    refuse(request, null, { advance: pathToFileURL(join(project, 'core/store.mjs')).href,
      runId: f.runId }, 'ROUTING_RESERVATION_CONFLICT');
  }
  if (mode === 'lost') {
    f.mock.lost = true;
    assert.equal(request().stderr, 'ROUTING_START_UNCONFIRMED');
    delete f.mock.lost;
    const job = f.state().jobs.at(-1);
    assert.deepEqual([job.state, job.startSettled, job.absenceProof],
      ['unknown', { correlation: job.correlation }, undefined]);
    assert.equal(f.run('retry-absent', job.assignmentId).code, 1);
    f.wave('resume');
    assert.deepEqual([f.wave().remaining, sends(), f.starts().length, f.state().jobs.at(-1).correlation],
      [remaining - 1, sent + 1, starts + 1, job.correlation]);
    assert.deepEqual(work(f), prefix);
    return;
  }
  assert.deepEqual(f.state().jobs, initial.jobs);
  finish(f, prepared, request, a);
}

await scenario(import.meta.url, 'Q136 A · V11-AC15/16/18/19/20/21/22 · A→C→RED→GREEN', {
  'P1 · raiz duplicada antes da reserva, depois integração única': [2, f => correction(f, 'root')],
  'raiz duplicada após reserva de GREEN, retorno por retry-absent': [2, f => correction(f, 'late')],
  'P2 · perda da raiz na segunda guarda de retry-absent': [2, f => correction(f, 'retry')],
  'autoridade transitória após workspace ls impede a reserva': [2, f => correction(f, 'authority')],
  'ID, contexto e geração divergentes, vínculo restaurado e C revalidada': [2, f => correction(f, 'stable')],
  'resposta perdida após invocação conserva a reserva sem reenvio': [2, f => correction(f, 'lost')],
}, [preload]);
