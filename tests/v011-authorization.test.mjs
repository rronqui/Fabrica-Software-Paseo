import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join, sep } from 'node:path';
import { digest } from '../core/factory-config.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { hash, project, put, read } from './v011-config.test.mjs';
import { accept, assertion, collect, green, phase, product, sliceId, spec } from './v011-integration.test.mjs';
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
    if (options.destination && args.includes('--test') && opts.cwd === root) {
      const tap = spawn(file, args, opts);
      if (tap.status !== 0) return tap;
      fs.renameSync(options.destination.copy, options.destination.held);
      return { ...tap, status: 1 };
    }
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

export const preload = '--import=data:text/javascript;base64,' + Buffer.from(
  'import cp from "node:child_process";import fs from "node:fs";import path from "node:path";' +
  'import {workerData,isMainThread} from "node:worker_threads";(' + backend.toString() +
  ')(cp,fs,path,isMainThread?JSON.parse(fs.readFileSync("offline.json")):workerData?.options);'
).toString('base64');

export function reopen(f, command, point, options = {}, state = f.state()) {
  Object.assign(f.mock, { dist: project, bound: state.trees.map(t => t.cwd), ...options });
  f.env.NODE_OPTIONS = preload + (point ? ' ' + barrier(point) : '');
  try { return command(); } finally {
    delete f.env.NODE_OPTIONS;
    for (const k of ['dist', 'bound', ...Object.keys(options)]) delete f.mock[k];
  }
}

// A própria retomada coleta o lote e executa o TAP real em cada árvore.
// Conferir os recibos evita repetir a mesma prova no processo de preparação.
function prepareBatch(f, key, ids) {
  f.wave('next');
  const jobs = phase(f, key);
  assert.deepEqual(jobs.map(sliceId), ids);
  assert.equal(new Set(jobs.map(j => j.workspaceId)).size, ids.length);
  for (const job of jobs) {
    const id = sliceId(job);
    assert.ok(job.cwd.startsWith(f.dir + sep) && !job.cwd.startsWith(f.root + sep) && job.cwd !== f.root);
    assert.notEqual(job.workspaceId, 'ws-original');
    const s = spec(f, id);
    for (const file of s.reads) assert.equal(read(join(job.cwd, file)), green);
    if (key === 'RED') put(join(job.cwd, s.tests[0]), assertion(f, id));
    else put(join(job.cwd, s.sources[0]), green);
    f.reply(job, key);
  }
  const wave = f.wave('resume');
  const completed = phase(f, key);
  assert.deepEqual(completed.map(j => j.assignmentId), jobs.map(j => j.assignmentId));
  for (const job of completed) {
    const { expected, exitCode, tap } = job.proof;
    assert.equal(job.valid, true);
    assert.deepEqual([expected, exitCode, tap.testCount, tap.assertionFailures, tap.passed],
      [key, key === 'RED' ? 1 : 0, 1, key === 'RED' ? 1 : 0, key === 'GREEN' ? 1 : 0]);
  }
  if (key === 'RED') accept(f, wave.slices.filter(s => ids.includes(s.id)));
  return completed;
}

export function startWorktree(f, single) {
  if (single) {
    for (const slice of f.plan.slices.splice(1)) fs.unlinkSync(product(f, slice.sources[0]));
    f.plan.demand.criteria.splice(1);
  } else {
    Object.assign(f.plan.slices[2], { sources: ['filtro.mjs'], reads: ['ordem.mjs'] });
    fs.unlinkSync(product(f, 'resumo.mjs'));
  }
  const ids = single ? ['filtro'] : ['filtro', 'ordem'];
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, f.config);
  fs.mkdirSync(product(f, '.git'));
  Object.assign(f.mock, { git: true, gitExe: join(f.dir, 'git-offline'), sources: ids.map(id => id + '.mjs') });
  f.begin();
  prepareBatch(f, 'RED', ids);
  return prepareBatch(f, 'GREEN', ids);
}

// Para as duas janelas de desistência basta uma correção por parecer negativo.
function reviewCorrection(f) {
  const [a] = startWorktree(f, true);
  f.wave('next');
  const { jobs } = f.state();
  const review = jobs.find(j => j.routingKey === 'review-technical');
  f.reply(review, 'BLOCKED', { findings: [{ priority: 1, title: 'Falta filtro', body: 'Rever implementação',
    confidence: 1, file_path: 'filtro.mjs', line_start: 1, line_end: 1 }] });
  f.reply(jobs.find(j => j.routingKey === 'review-requirements'), 'PASS', { findings: [] });
  f.wave('resume');
  const state = f.state();
  assert.equal(state.jobs.find(j => j.routingKey === 'review-technical').diagnostic.failureKind, 'QUALITY_BLOCKED');
  return { a, state, request: () => f.run('request', 'GREEN', 'filtro', 'Corrigir filtro') };
}

function prepare(f, inconsistent = false) {
  const [a] = startWorktree(f, false);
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
  const reason = 'incluir exportação padrão preservando o resumo';
  f.wave('next');
  const reviews = f.state().jobs;
  for (const key of ['review-technical', 'review-requirements'])
    f.reply(reviews.findLast(j => j.routingKey === key), 'PASS', { findings: [] });
  f.wave('resume');
  f.wave('next');
  const validating = f.state();
  const validator = validating.jobs.findLast(j => j.routingKey === 'validate');
  const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'ensaio ' + k }]));
  gates.contract = { status: 'FAIL', origin: 'CODIGO', evidence: reason };
  f.reply(validator, 'FAIL', { findings: [reason], gates });
  if (inconsistent) {
    assert.equal(reopen(f, () => collect(f, validator), 'gates', {}, validating).code, 0);
    const saved = phase(f, 'validate').at(-1);
    assert.equal(saved.result.status, 'FAIL');
    assert.deepEqual(saved.result.findings, [reason]);
    assert.equal(gateNames.length, 10);
    assert.ok(gateNames.every(k => saved.result.gates[k].status === 'PASS'));
    assert.equal(saved.responseDigest, hash(JSON.stringify(saved.result)));
    assert.equal(saved.resultDigest, digest([saved.executionProof, saved.responseDigest, saved.result]));
    assert.equal(saved.diagnostic.failureKind, 'QUALITY_BLOCKED');
    return;
  }
  assert.equal(collect(f, validator).code, 0);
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
  const state = f.state();
  const accepted = state.jobs.findLast(j => j.routingKey === 'RED');
  assert.equal(accepted.acceptance.proofDigest, accepted.proofDigest);
  assert.equal(accepted.proof.tests['filtro.test.mjs'], hash(test));
  const sync = state.journal.filter(r => r.root === a.cwd);
  assert.ok(sync.length && sync.every(r => r.status === 'COMMITTED'));
  return { a, state, request: () => f.run('request', 'GREEN', 'filtro', reason) };
}

const unverified = 'ROUTING_IDENTITY_UNVERIFIED';

function work(f, { trees, reopening, current, pending, journal }) {
  const roots = [f.root, ...trees.map(t => t.cwd)];
  return { trees, reopening, current, pending, journal, taps: taps(f), files: roots.map(root => {
    const inv = inventory(root);
    return [identity(root), inv, Object.keys(inv.files).map(file => identity(join(root, file)))];
  }) };
}

// Como em v011-transitions, trocar só o openRun importado pelo binário.
// A escrita adulterada passa pelo CAS real sem mudar o objeto visto pela coleta.
function intercept(run, point, { digest, recordFailure, createHash, routingError }) {
  const { read, save, confirm } = run;
  const checkpoint = 'ROUTING_CHECKPOINT_INVALID';
  if (point === 'disputa') {
    run.save = (state, version) => {
      if (state.jobs.at(-1).state === 'intent') save(read().value, version);
      return save(state, version);
    };
  } else if (point === 'gates') {
    run.save = (state, version) => {
      const prior = read().value.jobs.at(-1);
      const current = state.jobs.at(-1);
      if (prior.routingKey !== 'validate' || prior.state !== 'active' ||
          current.assignmentId !== prior.assignmentId || current.result?.status !== 'FAIL')
        return save(state, version);
      const copy = structuredClone(state);
      const j = copy.jobs.at(-1);
      j.result.gates.contract = { status: 'PASS', evidence: 'ensaio contract' };
      j.responseDigest = createHash('sha256').update(JSON.stringify(j.result)).digest('hex');
      j.resultDigest = digest([j.executionProof, j.responseDigest, j.result]);
      recordFailure(j, 'QUALITY_BLOCKED');
      return save(copy, version);
    };
  } else {
    run.confirm = version => {
      if (point === 'autenticado') throw routingError(checkpoint);
      if (point === 'imitação') throw Object.assign(Error(checkpoint), { code: checkpoint });
      if (point === 'geração' || read().value.jobs.at(-1).state === point) return confirm(version - 1);
      return confirm(version);
    };
  }
  return run;
}

function barrier(point) {
  const url = name => JSON.stringify(new URL('../' + name + '.mjs', import.meta.url).href);
  const data = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  const source = `
    export * from ${url('core/store')};
    import {openRun as open} from ${url('core/store')};
    import {digest} from ${url('core/factory-config')};
    import {recordFailure} from ${url('core/factory-proof')};
    import {routingError} from ${url('core/routing-authority')};
    import {createHash} from 'node:crypto';
    export function openRun(...args) {
      return (${intercept})(open(...args), ${JSON.stringify(point)}, {digest,recordFailure,routingError,createHash});
    }`;
  const hook = `
    export async function resolve(name, context, next) {
      if (context.parentURL === ${url('bin/factory')} && name === '../core/store.mjs')
        return {shortCircuit:true, url:'${data(source)}'};
      return next(name, context);
    }`;
  return '--import=' + data(`import {register} from 'node:module'; register('${data(hook)}');`);
}

const sends = f => f.calls().filter(c => c.op === 'run').length;
const conflict = 'ROUTING_RESERVATION_CONFLICT';

function refuse(f, command, errors, before = f.state()) {
  const files = work(f, before), sessions = read(f.mock.sessions);
  const count = sends(f), starts = f.starts().length;
  const result = command();
  const after = f.state();
  assert.deepEqual([result.code, after.jobs.length - before.jobs.length, sends(f) - count,
    f.starts().length - starts, after.journal.length - before.journal.length],
  [1, 0, 0, 0, 0], 'saída, débitos, envios, sessões, operações de arquivo');
  assert.ok(errors.includes(result.stderr), result.stderr);
  assert.deepEqual(after, before);
  assert.deepEqual(work(f, after), files);
  assert.equal(read(f.mock.sessions), sessions);
}

function lost(f, forged) {
  const { request, state } = prepare(f);
  const count = sends(f);
  const remaining = state.limit - state.jobs.length;
  f.mock.lost = true;
  assert.equal(request().stderr, 'ROUTING_START_UNCONFIRMED');
  delete f.mock.lost;
  const run = openRun(f.root, f.runId);
  const { value, version } = run.read();
  const job = value.jobs.at(-1);
  const uncertain = f.wave();
  assert.deepEqual([job.state, job.startSettled, job.absenceProof, uncertain.occupied, sends(f) - count,
    uncertain.remaining], ['unknown', { correlation: job.correlation }, undefined, 1, 1, remaining - 1]);
  const retry = () => f.run('retry-absent', job.assignmentId);
  if (!forged) {
    assert.equal(retry().stderr, 'ROUTING_STAGE_RESERVED');
    const resumed = f.wave('resume');
    const current = f.state().jobs.at(-1);
    assert.deepEqual(current.startSettled, { correlation: job.correlation });
    assert.equal(resumed.remaining, uncertain.remaining);
    assert.equal(current.assignmentId, job.assignmentId);
    assert.deepEqual([current.state, current.correlation, current.executionId, sends(f) - count],
      ['active', job.correlation, f.starts().at(-1).id, 1]);
    return;
  }
  job.state = 'absent';
  job.absenceProof = { kind: 'not-invoked', correlation: job.correlation };
  delete job.startSettled;
  run.save(value, version);
  const saved = f.state();
  assert.deepEqual(saved.jobs.at(-1), job);
  refuse(f, retry, ['INTEGRATION_CONFLICT', 'ROUTING_STAGE_RESERVED'], saved);
}

function correction(f, point) {
  const settling = ['intent', 'absent'].includes(point);
  const { a, state, request } = settling || point === 'disputa' ? reviewCorrection(f) : prepare(f);
  const sessions = read(f.mock.sessions), count = sends(f), remaining = f.wave().remaining;
  const onIntent = { created: true, workspaceId: 'ws-duplicado', cwd: a.cwd };
  const result = reopen(f, request, settling ? point : null, { onIntent }, state);
  assert.equal(read(f.mock.sessions), sessions + JSON.stringify(onIntent) + '\n');
  put(f.mock.sessions, sessions);
  const before = f.state();
  const job = before.jobs.at(-1);
  assert.deepEqual([result.code, result.stderr, job.state, remaining - f.wave().remaining, sends(f) - count],
    [1, settling ? conflict : unverified, point === 'intent' ? 'intent' : 'absent', 1, 0],
    'veto, confirmação durável, reserva preservada e nenhum envio');
  if (point === 'intent') return;
  assert.deepEqual(job.absenceProof, { kind: 'not-invoked', correlation: job.correlation });
  assert.equal(job.startSettled, undefined);
  if (settling) return;
  const retry = () => f.run('retry-absent', job.assignmentId);
  if (point === 'disputa') {
    const files = work(f, before);
    const race = reopen(f, retry, point, {}, before);
    const winner = f.state();
    assert.deepEqual([race.code, winner.generation, sends(f)], [1, before.generation + 1, count]);
    assert.deepEqual(winner.jobs, before.jobs);
    assert.deepEqual(work(f, winner), files);
    assert.equal(read(f.mock.sessions), sessions);
    assert.equal(race.stderr, conflict, 'disputa no CAS da sucessora');
    return;
  }
  if (point) {
    for (const mode of ['geração', 'autenticado', 'imitação'])
      refuse(f, () => reopen(f, retry, mode, {}, before),
        [mode === 'autenticado' ? 'ROUTING_CHECKPOINT_INVALID' : conflict], before);
  } else {
    // Mesmo na recoleta idempotente, conferir a barreira no run real.
    for (const mode of ['geração', 'autenticado', 'imitação']) {
      const r = reopen(f, () => collect(f, job), mode, {}, before);
      assert.deepEqual([r.code, r.body?.status, r.body?.error],
        [1, 'unconfirmed', mode === 'autenticado' ? 'ROUTING_CHECKPOINT_INVALID' : conflict]);
      assert.deepEqual(f.state(), before);
    }
  }
  assert.equal(retry().code, 0);
  assert.equal(retry().stderr, 'ROUTING_STAGE_RESERVED');
  const { jobs } = f.state();
  const next = jobs.at(-1);
  assert.deepEqual([next.previousAssignmentId, next.state, remaining - f.wave().remaining, sends(f) - count],
    [job.assignmentId, 'active', 2, 1]);
  assert.notEqual(next.correlation, job.correlation);
  assert.deepEqual(next.retryReason, job.retryReason);
  assert.deepEqual(jobs.at(-2), job);
}

// scenario registra um node:test por worker e normaliza Path no Windows.
await scenario(import.meta.url, 'Q136 A 2/2 · V11-AC04/15/16/18/19/20/21/22', {
  '1 · P1 · perda de GREEN não admite desistência retroativa': [2, f => lost(f, true)],
  '1 · reconciliação do início incerto sem reenvio': [2, f => lost(f, false)],
  '2 · P1 · FAIL com dez PASS não autoriza preparo nem RED': [2, f => {
    prepare(f, true);
    refuse(f, () => f.run('request', 'RED', 'filtro', 'Cobrir a exportação padrão'), ['INTEGRATION_CONFLICT']);
  }],
  '3 · P1 · ausência legível sem confirmação não permite retry-absent': [2, f => correction(f, 'geração')],
  '3 · confirmar a intenção antes da desistência': [2, f => correction(f, 'intent')],
  '3 · confirmar a desistência antes de devolver o veto': [2, f => correction(f, 'absent')],
  '3 · disputa na publicação preserva a geração vencedora e informa conflito': [2, f => correction(f, 'disputa')],
  '3 · veto legítimo e uma única sucessora': [2, f => correction(f)],
}, [preload]);
