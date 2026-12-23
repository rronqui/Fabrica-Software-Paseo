import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { openRun } from '../core/store.mjs';
import { correlatedProof } from '../core/execution-identity.mjs';
import { metrics } from '../core/factory-optimization.mjs';
import { routingErrorCode } from '../core/routing-authority.mjs';
import { fixture, hash, project, put } from './v011-config.test.mjs';
import { assertion, collect, phase, propose } from './v011-integration.test.mjs';

const uncertain = 'ROUTING_COLLECTION_INCONCLUSIVE';
const invalid = 'ROUTING_CHECKPOINT_INVALID';
const conflict = 'ROUTING_RESERVATION_CONFLICT';
const receipt = (status, error = null, stderr = '') => ({ code: error ? 1 : 0, stderr,
  body: { version: 1, operation: 'collect', stage: 'RED', status, error } });

function start(t, lost = false) {
  const f = fixture(t);
  f.config.parallelism.default = 4;
  put(f.configFile, f.config);
  f.begin();
  f.mock.lost = lost;
  f.wave('next', lost ? 'ROUTING_START_UNCONFIRMED' : null);
  const [job] = phase(f, 'RED');
  return { f, job, run: openRun(f.root, f.runId), id: f.starts()[0].id };
}

// Executado só no filho offline. O concorrente publica pelo store real, para
// que a gravação da chamada observada perca o CAS com o erro nativo do store.
function instrument(run, options, api) {
  const { fs, join, Paseo, correlatedProof, routingError, sha, digest } = api;
  const { point, trace, losses = 0, result } = options;
  const { read, save, confirm } = run;
  const mark = op => fs.appendFileSync(trace, JSON.stringify({ op }) + '\n');
  let races = 0;
  function publish(id) {
    const { value, version } = read();
    const [job] = value.jobs;
    if (point === 'digest') {
      const reason = 'ROUTING_IDENTITY_UNVERIFIED';
      const cause = { assignmentId: job.assignmentId, reason };
      job.executionProof.invalidated = true;
      job.refuted = job.stale = value.refutation = cause;
      Object.assign(value.slices[0], { state: 'stale', reason });
    } else {
      job.executionId = point === 'Y' ? 'outro-id' : id;
      job.executionProof = correlatedProof(value, job);
      job.state = 'active';
      delete job.reason;
      if (point === 'terminal' || point === 'recibo') {
        const responseDigest = sha(JSON.stringify(result));
        Object.assign(job, { state: 'completed', observedState: 'completed', result, responseDigest,
          resultDigest: digest([job.executionProof, responseDigest, result]), ended: new Date().toISOString(),
          output: job.base.digest, delta: [] });
      } else if (point === 'positivo') {
        job.executionProof.invalidated = true;
        job.state = 'unknown';
        job.reason = 'Cannot verify execution';
      } else {
        job.running = { wave: value.waves[0].id, first: job.running?.first ?? version + 1, last: version + 1 };
        value.waves[0].peaks.RED = 1;
      }
    }
    save(value, version);
    races++;
    mark('concorrente');
  }
  const inspect = Paseo.prototype.inspect;
  let observed;
  Paseo.prototype.inspect = async function (...args) {
    const o = await inspect.apply(this, args);
    observed = o.executionId;
    if (['terminal', 'positivo', 'incerteza', 'Y', 'idempotente'].includes(point)) publish(observed);
    if (point === 'incerteza') throw Error('timeout');
    if (['X', 'Y', 'idempotente', 'vínculo'].includes(point)) return { ...o, executionId: 'divergente', saturation: true };
    if (['unknown', 'configuração'].includes(point))
      return { ...o, state: 'unknown', saturation: true, model: point === 'unknown' ? o.model : 'outro' };
    return o;
  };
  run.save = (value, version) => {
    if (observed && races < losses) publish(observed);
    return save(value, version);
  };
  let injected = false;
  run.read = () => {
    if (point === 'recibo' && observed && !races &&
        !fs.existsSync(join(run.projectRoot, '.factory/runs/.integrator'))) publish(observed);
    if (!injected && ['EIO', 'corrupção'].includes(point) &&
        fs.existsSync(join(run.projectRoot, '.factory/runs/.integrator/owner.json'))) {
      injected = true;
      mark('leitura');
      if (point === 'corrupção') throw routingError('ROUTING_CHECKPOINT_INVALID');
      throw Object.assign(Error('EIO'), { code: 'EIO' });
    }
    return read();
  };
  run.confirm = version => {
    mark('confirmação');
    if (point === 'recibo' && observed && !races) publish(observed);
    if (point === 'geração') {
      const current = read();
      save(current.value, current.version);
    }
    if (point === 'autêntica') throw routingError('ROUTING_CHECKPOINT_INVALID');
    if (point === 'imitação') throw Object.assign(Error('ROUTING_CHECKPOINT_INVALID'), { code: 'ROUTING_CHECKPOINT_INVALID' });
    return confirm(version);
  };
  return run;
}

function probe(f, point, action, extra = {}) {
  const url = path => JSON.stringify(new URL('../' + path + '.mjs', import.meta.url).href);
  const data = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  const options = JSON.stringify({ point, trace: f.mock.trace, ...extra });
  const store = url('core/store');
  const wrapper = [
    'export * from ' + store + '; import {openRun as open} from ' + store + ';',
    'import fs from "node:fs"; import {join} from "node:path";',
    'import {Paseo} from ' + url('adapters/paseo') + ';',
    'import {sha,digest} from ' + url('core/factory-config') + ';',
    'import {routingError} from ' + url('core/routing-authority') + ';',
    'import {correlatedProof} from ' + url('core/execution-identity') + ';',
    instrument.toString(),
    'export const openRun = (...args) => instrument(open(...args),' + options +
      ',{fs,join,Paseo,sha,digest,routingError,correlatedProof});',
  ].join('\n');
  const hook = 'function resolve(name,ctx,next){' +
    'if((ctx.parentURL===' + url('bin/factory') + '&&name==="../core/store.mjs")||' +
    '(ctx.parentURL===' + url('core/factory-cli') + '&&name==="./store.mjs"))' +
    'return {shortCircuit:true,url:"' + data(wrapper) + '"};return next(name,ctx);}';
  const setup = 'import * as mod from "node:module";' + hook +
    'if(mod.registerHooks) mod.registerHooks({resolve}); else mod.register("' + data('export ' + hook) + '");';
  f.env.NODE_OPTIONS = '--import=' + data(setup);
  f.mock.dist = project;
  try { return action(); }
  finally { delete f.env.NODE_OPTIONS; delete f.mock.dist; }
}

for (const lost of [false, true]) test('V11-AC04/21 · prova aberta, incerteza e renovação / ' +
  (lost ? 'resposta perdida' : 'ID inicial'), t => {
  const { f, job, id, run } = start(t, lost);
  const before = run.read().version;
  const expected = correlatedProof(f.state(), { ...job, executionId: id }, []);
  assert.ok(expected && !job.executionProof);
  assert.deepEqual(collect(f, job), receipt('active'));
  const first = run.read();
  const proofs = [first.value.jobs[0].executionProof];
  assert.deepEqual([first.version, first.value.jobs[0].executionId], [before + 1, id]);
  const rows = f.starts();
  for (const row of [{ ...rows[0], labels: {} }, { ...rows[0], id: 'divergente' }, { ...rows[0], labels: {} }]) {
    put(f.mock.sessions, row);
    assert.deepEqual(collect(f, job), receipt('uncertain', uncertain));
    const [saved] = phase(f, 'RED');
    assert.equal(saved.reason, 'Cannot verify execution');
    assert.equal(f.run('summary').body.stages.RED.slice, 'uncertain');
    proofs.push(saved.executionProof);
  }
  put(f.mock.sessions, rows[0]);
  const wave = f.wave('resume');
  const [renewed] = phase(f, 'RED');
  assert.deepEqual([wave.occupied, wave.remaining, renewed.state, renewed.correlation, f.starts().length],
    [1, 19, 'active', job.correlation, 1]);
  const revoked = { ...expected, invalidated: true };
  assert.deepEqual([...proofs, renewed.executionProof], [expected, expected, revoked, revoked, expected]);
});

test('V11-AC04 · prova aberta com correlação alheia não passa pela leitura validada', t => {
  const { run } = start(t);
  const { value, version } = run.read();
  const [job] = value.jobs;
  job.executionProof = { ...correlatedProof(value, job), correlation: 'alheia' };
  assert.throws(() => run.save(value, version), e => routingErrorCode(e) === invalid);
  assert.equal(run.read().version, version);
});

for (const point of ['unknown', 'configuração', 'vínculo']) test('V11-AC11/21 · saturação / ' + point, t => {
  const { f, job, run } = start(t);
  const generation = run.read().version;
  assert.equal(f.wave().capacity, 4);
  assert.deepEqual(probe(f, point, () => collect(f, job)), receipt('uncertain', uncertain));
  const first = run.read();
  const wave = probe(f, point, () => f.wave('resume'));
  const state = f.state();
  const positive = point === 'unknown';
  assert.deepEqual([wave.occupied, wave.remaining, f.starts().length, state.jobs[0].reason,
    state.waves[0].peaks.RED, f.run('summary').body.stages.RED.slice],
    [1, 19, 1, 'Cannot verify execution', 0, 'uncertain']);
  assert.deepEqual([first.version, wave.generation, first.value.scheduler.capacity, wave.capacity,
    state.scheduler.events ?? [], metrics(state).saturation, state.waves[0].saturation, state.jobs[0].executionProof],
    [generation + 1, generation + 1, positive ? 2 : 4, positive ? 2 : 4, positive ? [job.correlation] : [],
      positive, positive, positive ? correlatedProof(state, state.jobs[0]) : undefined]);
});

describe('Coleta admitida', () => {
  const cleanup = [];
  let f, job, run;
  before(() => { ({ f, job, run } = start({ after: fn => cleanup.push(fn) })); });
  after(async () => { for (const fn of cleanup.reverse()) await fn(); });
  for (const point of ['EIO', 'corrupção', 'imitação', 'geração', 'autêntica', 'dupla'])
  test('V11-AC04/21 · barreira de coleta / ' + point, t => {
    const offset = f.calls().length;
    const double = point === 'dupla';
    const reading = ['EIO', 'corrupção'].includes(point);
    if (double) put(f.mock.sessions, { ...f.starts()[0], labels: {} });
    const result = probe(f, double ? 'autêntica' : point, () => collect(f, job));
    const calls = f.calls().slice(offset);
    assert.ok(calls.some(c => c.op === (reading ? 'leitura' : 'confirmação')));
    if (reading) assert.ok(!calls.some(c => c.op === 'ls'));
    assert.equal(run.read().value.jobs[0].correlation, job.correlation);
    assert.equal(f.starts().length, 1);
    const error = ['corrupção', 'autêntica'].includes(point) ? invalid : conflict;
    assert.deepEqual(result, receipt('unconfirmed', double ? uncertain : error, double ? invalid : ''));
  });
});

for (const [point, losses] of [['terminal', 0], ['recibo', 0], ['positivo', 0], ['incerteza', 0], ['Y', 0],
  ['idempotente', 0], ['X', 1], ['X', 3], ['X', 4], ['digest', 1]])
  test('V11-AC04/21 · concorrência / ' + point + ' / CAS perdidos ' + losses, t => {
    const { f, job, run, id } = start(t, point === 'Y');
    const terminal = point === 'terminal' || point === 'recibo';
    if (terminal || point === 'digest') propose(f, job, assertion(f, 'slice'));
    const result = f.mock.replies[job.assignmentId];
    if (terminal) delete f.mock.replies[job.assignmentId];
    if (point === 'digest') {
      assert.deepEqual(collect(f, job), receipt('completed'));
      result.evidence += ' divergente';
    }
    if (['X', 'idempotente'].includes(point)) {
      const { value, version } = run.read();
      const [j] = value.jobs;
      j.executionProof = correlatedProof(value, j);
      if (point === 'idempotente') {
        j.state = 'unknown';
        j.reason = 'Cannot verify execution';
        j.executionProof.invalidated = true;
      }
      run.save(value, version);
    }
    const before = run.read();
    const offset = f.calls().length;
    const response = probe(f, point, () => collect(f, job), { result, losses });
    const calls = f.calls().slice(offset);
    const count = op => calls.filter(c => c.op === op).length;
    assert.deepEqual([count('ls'), count('inspect'), count('logs')], [1, 1, 1]);
    const { version, value } = run.read();
    const [saved] = value.jobs;
    const exhausted = losses === 4;
    const refute = ['X', 'idempotente'].includes(point) && !exhausted;
    const digest = point === 'digest';
    const races = losses || 1;
    assert.deepEqual([count('concorrente'), version - before.version, saved.state, !!saved.executionProof?.invalidated,
      saved.executionId, f.wave().occupied, f.starts().length],
      [races, races + Number(refute || digest || point === 'recibo'), terminal || digest ? 'completed' :
        refute || point === 'positivo' ? 'unknown' : 'active', refute || digest || point === 'positivo',
      point === 'Y' ? 'outro-id' : id, terminal || digest ? 0 : 1, 1]);
    if (saved.running) assert.equal(saved.running.last, before.version + races);
    if (digest) {
      assert.equal(saved.resultDigest, before.value.jobs[0].resultDigest);
      assert.equal(saved.conflictDigest, hash(JSON.stringify([id, 'completed', JSON.stringify(result)])));
      assert.equal(saved.valid, false);
    }
    if (terminal) assert.deepEqual(saved.result, result);
    const unconfirmed = exhausted || point === 'recibo';
    const status = unconfirmed ? 'unconfirmed' : digest ? 'invalid' : terminal ? 'completed' :
      saved.state === 'unknown' ? 'uncertain' : 'active';
    assert.deepEqual(response, receipt(status, unconfirmed ? conflict : uncertain));
  });
