import assert from 'node:assert/strict';
import { isMainThread, workerData } from 'node:worker_threads';
import { project, put, read } from './v011-config.test.mjs';
import { collect, product } from './v011-integration.test.mjs';
import { reopen } from './v011-authorization.test.mjs';
import { scenario } from './v011-prefix.test.mjs';

const criteria = 'Q137 A · V11-AC04/10/15/20/21 · ';
const conflict = 'ROUTING_RESERVATION_CONFLICT';
const checkpoint = 'ROUTING_CHECKPOINT_INVALID';
const sends = f => f.calls().filter(c => c.op === 'run').length;

// O veto inicial dá uma ausência comprovada. O retry isola a gravação da
// reserva sem misturá-la com a criação da onda na primeira chamada de next.
function prepare(f) {
  f.begin();
  const veto = structuredClone(f.config);
  veto.restrictions.allowedTargets = ['alto'];
  f.mock.revokeOnIntent = veto;
  f.wave('next', 'ROUTING_LIVE_VETO');
  delete f.mock.revokeOnIntent;
  put(f.configFile, f.config);
  const before = f.state();
  const [first] = before.jobs;
  assert.equal(first.state, 'absent');
  assert.deepEqual(first.absenceProof, { kind: 'not-invoked', correlation: first.correlation });
  assert.equal(sends(f), 0);
  return { veto, before, retry: () => f.run('retry-absent', first.assignmentId) };
}

// No processo offline, contar inclusive CAS que não chegam ao rename.
// A perda da resposta ocorre depois de save retornar da sincronização real.
function observe(run, fs, path, routingError, { trace, target, fault }) {
  const { save } = run;
  const log = op => fs.appendFileSync(trace, JSON.stringify({ op }) + '\n');
  function fail() {
    log(fault);
    if (fault === 'autenticado') throw routingError('ROUTING_CHECKPOINT_INVALID');
    const code = fault === 'imitação' ? 'ROUTING_CHECKPOINT_INVALID' : 'EIO';
    throw Object.assign(Error(code), { code });
  }
  run.save = (state, version) => {
    const step = state.jobs.at(-1).state;
    log('CAS ' + step);
    if (step !== target) return save(state, version);
    if (fault === 'autenticado' || fault === 'imitação') fail();
    const rename = fs.renameSync, sync = fs.fsyncSync;
    let visible = false;
    fs.renameSync = (from, to) => {
      if (path.basename(path.dirname(to)) !== 'checkpoints') return rename(from, to);
      if (fault === 'antes') fail();
      rename(from, to);
      visible = true;
      if (fault === 'depois' && process.platform === 'win32') fail();
    };
    fs.fsyncSync = fd => {
      if (visible && fault === 'depois' && fs.fstatSync(fd).isDirectory()) fail();
      return sync(fd);
    };
    try {
      const receipt = save(state, version);
      if (fault === 'resposta perdida') fail();
      return receipt;
    } finally {
      fs.renameSync = rename;
      fs.fsyncSync = sync;
    }
  };
  return run;
}

function inject(f, retry, target, fault) {
  const url = name => JSON.stringify(new URL('../' + name + '.mjs', import.meta.url).href);
  const data = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  const source = `
    import fs from 'node:fs';
    import path from 'node:path';
    export * from ${url('core/store')};
    import {openRun as open} from ${url('core/store')};
    import {routingError} from ${url('core/routing-authority')};
    export function openRun(...args) {
      return (${observe})(open(...args), fs, path, routingError, JSON.parse(fs.readFileSync('offline.json')));
    }`;
  const hook = `export function resolve(name, context, next) {
    if (context.parentURL === ${url('bin/factory')} && name === '../core/store.mjs')
      return {shortCircuit:true, url:'${data(source)}'};
    return next(name, context);
  }`;
  f.env.NODE_OPTIONS = '--import=' + data(`import {register} from 'node:module'; register('${data(hook)}');`);
  Object.assign(f.mock, { dist: project, target, fault });
  try { return retry(); }
  finally {
    delete f.env.NODE_OPTIONS;
    for (const key of ['dist', 'target', 'fault', 'lost', 'revokeOnIntent']) delete f.mock[key];
    put(f.configFile, f.config);
  }
}

function reconcile(f, job) {
  assert.equal(f.run('retry-absent', job.assignmentId).stderr, 'ROUTING_STAGE_RESERVED');
  const status = f.wave('resume');
  const current = f.state().jobs.at(-1);
  assert.deepEqual([current.assignmentId, current.correlation, current.executionId, current.state],
    [job.assignmentId, job.correlation, f.starts()[0].id, 'active']);
  assert.deepEqual([status.occupied, status.remaining, sends(f)], [1, 18, 1]);
}

async function group(title, cases) {
  if (isMainThread || Object.hasOwn(cases, workerData))
    await scenario(import.meta.url, criteria + title, cases);
}

for (const target of ['intent', 'absent', 'active', 'unknown']) {
  const cases = {};
  const invoked = ['active', 'unknown'].includes(target);
  const faults = invoked ? ['antes', 'resposta perdida'] : ['antes', 'depois', 'resposta perdida'];
  if (target === 'intent') faults.push('autenticado', 'imitação');
  for (const fault of faults) cases[target + ' · ' + fault] = [1, f => {
    const { veto, before, retry } = prepare(f);
    if (target === 'absent') f.mock.revokeOnIntent = veto;
    if (target === 'unknown') f.mock.lost = true;
    const result = inject(f, retry, target, fault);
    const ops = f.calls().map(c => c.op);
    assert.deepEqual(ops.filter(op => op.startsWith('CAS ') || op === fault),
      target === 'intent' ? ['CAS intent', fault] : ['CAS intent', 'CAS ' + target, fault]);
    const visible = ['depois', 'resposta perdida'].includes(fault);
    const debit = Number(visible || target !== 'intent');
    const saved = f.state(), wave = f.wave();
    assert.deepEqual([saved.generation - before.generation, saved.jobs.length, wave.remaining, sends(f)],
      [Number(target !== 'intent') + Number(visible), 1 + debit, 19 - debit, Number(invoked)]);
    assert.deepEqual(saved.jobs[0], before.jobs[0]);
    if (!debit) assert.deepEqual(saved, before);
    else {
      const job = saved.jobs.at(-1);
      assert.equal(job.state, visible ? target : 'intent');
      assert.equal(job.previousAssignmentId, before.jobs[0].assignmentId);
      assert.equal(wave.occupied, Number(job.state !== 'absent'));
      assert.deepEqual(job.absenceProof, job.state === 'absent' ?
        { kind: 'not-invoked', correlation: job.correlation } : undefined);
      if (invoked) reconcile(f, job);
      else if (job.state === 'intent') {
        assert.equal(job.startSettled, undefined);
        assert.equal(f.run('retry-absent', job.assignmentId).stderr, 'ROUTING_STAGE_RESERVED');
        assert.deepEqual(f.state(), saved);
        const receipt = collect(f, job);
        assert.deepEqual([receipt.code, receipt.body.status, f.wave('next').occupied, sends(f)],
          [1, 'uncertain', 1, 0]);
        assert.equal(f.state().jobs.at(-1).absenceProof, undefined);
      } else {
        const again = () => f.run('retry-absent', job.assignmentId);
        assert.equal(reopen(f, again, 'geração').stderr, conflict);
        assert.deepEqual(f.state(), saved);
        assert.equal(sends(f), 0);
        assert.equal(again().code, 0);
        const next = f.state().jobs.at(-1);
        assert.deepEqual([next.previousAssignmentId, next.state, sends(f), f.wave().remaining],
          [job.assignmentId, 'active', 1, 17]);
        assert.notEqual(next.correlation, job.correlation);
      }
    }
    assert.deepEqual([result.code, result.stderr], [1, fault === 'autenticado' ? checkpoint : conflict]);
  }];
  await group(target, cases);
}

function race(f) {
  const { before, retry } = prepare(f);
  const [job] = before.jobs;
  for (const point of ['imitação', 'autenticado']) {
    const result = reopen(f, () => collect(f, job), point);
    assert.deepEqual([result.code, result.body.status, result.body.error],
      [1, 'unconfirmed', point === 'autenticado' ? checkpoint : conflict]);
    assert.deepEqual(f.state(), before);
  }
  const result = reopen(f, retry, 'disputa');
  assert.deepEqual([result.code, result.stderr, f.state().generation, f.wave().remaining],
    [1, conflict, before.generation + 1, 19]);
  assert.deepEqual(f.state().jobs, before.jobs);
  const failed = reopen(f, retry, 'intent');
  assert.deepEqual([failed.code, failed.stderr, f.state().jobs.at(-1).state, f.wave().remaining, sends(f)],
    [1, conflict, 'intent', 18, 0]);
}

function controls(f) {
  const { retry, before } = prepare(f);
  assert.equal(f.run('request', 'GREEN', 'slice', '').stderr, 'ROUTING_REQUEST_INVALID');
  const file = product(f, f.plan.sources[0]);
  const original = read(file);
  put(file, original + '// edição\n');
  assert.equal(retry().stderr, 'INTEGRATION_CONFLICT');
  assert.deepEqual(f.state(), before);
  put(file, original);
  f.mock.lost = true;
  const result = retry();
  delete f.mock.lost;
  const job = f.state().jobs.at(-1);
  assert.deepEqual([result.code, result.stderr, job.state, job.startSettled],
    [1, 'ROUTING_START_UNCONFIRMED', 'unknown', { correlation: job.correlation }]);
  reconcile(f, job);
}

await group('controles', {
  'disputa, confirmação e recibo de coleta': [1, race],
  'pedido inválido, conflito externo e início incerto': [1, controls],
});
