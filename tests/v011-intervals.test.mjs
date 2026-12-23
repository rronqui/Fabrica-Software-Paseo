import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, project, put, read } from './v011-config.test.mjs';
import { accept, assertion, collect, green, phase, propose, reviewAndValidate } from './v011-integration.test.mjs';
import { openRun } from '../core/store.mjs';
import { confirmedPeak, history, metrics, observedPeak, recommendCapacity } from '../core/factory-optimization.mjs';

const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';

for (const refute of [true, false]) test('V11-AC11/12/13/21 · pico e histórico após ' +
  (refute ? 'refutação de A antes de B' : 'sobreposição comprovada de A e B'), t => {
  const f = fixture(t, 2);
  // Só a classificação é real. A janela inteira pertence ao ensaio offline.
  f.plan.slices.length = f.plan.demand.criteria.length = 2;
  Object.assign(f.plan.routing, { kind: 'real', dataClass: 'internal' });
  f.env.FABRICA_ROUTING_DATA_CLASS = 'internal';
  for (const target of f.config.targets) target.allowedData = ['internal'];
  f.config.parallelism.default = 2;
  put(f.configFile, f.config);
  f.begin();
  assert.equal(f.wave('next').occupied, 2);
  const [a, b] = phase(f, 'RED');
  const sessions = read(f.mock.sessions);
  const observe = job => assert.equal(collect(f, job).body.status, 'active');
  observe(a);
  const [initial] = phase(f, 'RED');
  assert.ok(initial.executionProof && initial.running);
  let refutedPeak;
  if (refute) {
    for (const change of [{ labels: {} }, { id: 'outra-sessao' }]) {
      const rows = sessions.trim().split('\n').map(line => JSON.parse(line));
      Object.assign(rows.find(r => r.id === a.executionId), change);
      put(f.mock.sessions, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
      const r = collect(f, a);
      const [saved] = phase(f, 'RED');
      const view = f.wave();
      assert.deepEqual([r.code, r.body.status, r.body.error, view.occupied, view.remaining, saved.correlation],
        [1, 'uncertain', inconclusive, 2, 18, a.correlation]);
      if (change.id) {
        assert.deepEqual(saved.executionProof, { ...initial.executionProof, invalidated: true });
        refutedPeak = f.state().waves[0].peaks.RED;
      } else {
        assert.deepEqual(saved.executionProof, initial.executionProof);
        assert.deepEqual(saved.running, initial.running);
      }
    }
    put(f.mock.sessions, sessions);
  }
  observe(b);
  propose(f, b, assertion(f, 'ordem'));
  assert.equal(collect(f, b).body.status, 'completed');
  observe(a);
  const renewed = openRun(f.root, f.runId).read();
  const [active] = renewed.value.jobs;
  assert.deepEqual(active.executionProof, initial.executionProof);
  assert.equal(f.wave().occupied, 1);
  propose(f, a, assertion(f, 'filtro'));
  accept(f, f.wave('resume').slices);
  f.wave('next');
  // A fase GREEN não deve encobrir o pico da RED.
  for (const job of phase(f, 'GREEN')) {
    observe(job);
    propose(f, job, green);
    assert.equal(collect(f, job).code, 0);
  }
  f.wave('resume');
  reviewAndValidate(f, 2);
  assert.equal(f.run('promote').code, 0);
  assert.equal(f.run('promote').code, 0);
  const state = f.state();
  const [wave] = state.waves;
  assert.equal(f.starts().length, 7);
  assert.equal(wave.peaks.GREEN, 1);
  const records = history(f.root, 'auto');
  assert.equal(records.length, 1);
  assert.deepEqual(records[0], state.metrics);
  assert.ok(records[0].complete && !records[0].saturation && !records[0].terminalFailure);
  const previous = [1, 1, 2, 2].map((peak, i) => ({ ...records[0], peak,
    runId: 'anterior-' + i, endedAt: new Date(1000 * i).toISOString() }));
  const expected = refute ? 1 : 2;
  const decisions = ['observe', 'auto'].map(mode => {
    const d = recommendCapacity({ ...records[0], mode, base: 1, ceiling: 2,
      records: [...previous, ...records, ...history(f.root, mode)] });
    assert.deepEqual([d.sampleCount, d.reason], [5, 'median']);
    return [d.recommended, d.initialCapacity];
  });
  assert.deepEqual({
    phase: renewed.value.waves[0].peaks.RED, closed: wave.peaks.RED, observed: observedPeak(state, wave, 'RED'),
    wave: confirmedPeak(state, wave), aggregate: metrics(state).peak, history: records[0].peak, decisions,
    first: active.running.first, last: active.running.last, refutedCounted: refutedPeak > 0,
  }, {
    phase: expected, closed: expected, observed: expected, wave: expected, aggregate: expected, history: expected,
    decisions: [[expected, 1], [expected, expected]],
    first: refute ? renewed.version : initial.running.first, last: renewed.version, refutedCounted: false,
  });
});

// Executado no filho da CLI. Após uma observação, a primeira releitura ainda
// vê a ausência de ID. Só a segunda (decisão sem escrita) encontra o vencedor.
function instrument(run, mode, api) {
  const { Paseo, correlatedProof, mark } = api;
  const inspect = Paseo.prototype.inspect;
  const { read, save } = run;
  let observed, reads = 0;
  Paseo.prototype.inspect = async function (...args) {
    const result = await inspect.apply(this, args);
    if (mode === 'saturation') return { ...result, state: 'unknown', saturation: true };
    observed = result.executionId;
    return { ...result, executionId: 'contradicao' };
  };
  run.read = () => {
    if (observed && ++reads === 2) {
      const { value, version } = read();
      const [job] = value.jobs;
      job.executionId = mode === 'X' ? observed : 'outro-id';
      job.executionProof = correlatedProof(value, job);
      job.state = 'active';
      delete job.reason;
      job.running = { wave: value.waves[0].id, first: version + 1, last: version + 1 };
      value.waves[0].peaks.RED = 1;
      save(value, version);
      mark('publicacao', version);
    }
    return read();
  };
  run.save = (value, version) => {
    mark('CAS', version);
    return save(value, version);
  };
  return run;
}

function probe(f, mode, action) {
  const url = name => JSON.stringify(new URL('../' + name + '.mjs', import.meta.url).href);
  const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
  const wrapper = [
    'export * from ' + url('core/store') + '; import {openRun as open} from ' + url('core/store') + ';',
    'import {Paseo} from ' + url('adapters/paseo') + ';',
    'import {correlatedProof} from ' + url('core/execution-identity') + ';',
    'import fs from "node:fs"; const mark=(op,version)=>fs.appendFileSync(' +
      JSON.stringify(f.mock.trace) + ',JSON.stringify({op,version})+"\\n");',
    instrument.toString(),
    'export const openRun=(...args)=>instrument(open(...args),' + JSON.stringify(mode) + ',{Paseo,correlatedProof,mark});',
  ].join('\n');
  const hook = 'function resolve(name,ctx,next){if((ctx.parentURL===' + url('bin/factory') +
    '&&name==="../core/store.mjs")||(ctx.parentURL===' + url('core/factory-cli') +
    '&&name==="./store.mjs"))return {shortCircuit:true,url:"' + data(wrapper) + '"};return next(name,ctx);}';
  const setup = 'import * as mod from "node:module";' + hook +
    'if(mod.registerHooks) mod.registerHooks({resolve}); else mod.register("' + data('export ' + hook) + '");';
  f.env.NODE_OPTIONS = '--import=' + data(setup);
  f.mock.dist = project;
  try { return action(); }
  finally { delete f.env.NODE_OPTIONS; delete f.mock.dist; }
}

for (const id of ['X', 'Y']) test('V11-AC21 · refutação de X, releitura final publica ' + id, t => {
  const f = fixture(t);
  f.begin();
  f.mock.lost = true;
  f.wave('next', 'ROUTING_START_UNCONFIRMED');
  const run = openRun(f.root, f.runId);
  const { version, value } = run.read();
  const [job] = value.jobs;
  assert.equal(job.state, 'unknown');
  assert.ok(job.startSettled && !job.executionId);
  const offset = f.calls().length;
  const r = probe(f, id, () => collect(f, job));
  const calls = f.calls().slice(offset);
  const x = id === 'X';
  assert.deepEqual(['ls', 'inspect', 'logs'].map(op => calls.filter(c => c.op === op).length), [1, 1, 1]);
  assert.deepEqual(calls.filter(c => c.version).map(c => [c.op, c.version]),
    x ? [['publicacao', version], ['CAS', version + 1]] : [['publicacao', version]]);
  const saved = run.read();
  const [winner] = saved.value.jobs;
  const view = f.wave();
  assert.deepEqual([r.code, r.body.status, r.body.error, saved.version, winner.executionId, winner.state,
    !!winner.executionProof.invalidated, winner.reason, winner.correlation, view.occupied, view.remaining, f.starts().length],
  [1, x ? 'uncertain' : 'active', inconclusive, version + (x ? 2 : 1), x ? f.starts()[0].id : 'outro-id',
    x ? 'unknown' : 'active', x, x ? 'Cannot verify execution' : undefined, job.correlation, 1, 19, 1]);
});

test('V11-AC11/13/21 · saturação sem atividade não duplica evento após retomada', t => {
  const f = fixture(t);
  f.config.parallelism.default = 4;
  put(f.configFile, f.config);
  f.begin();
  f.wave('next');
  const [job] = phase(f, 'RED');
  assert.equal(probe(f, 'saturation', () => collect(f, job)).body.status, 'uncertain');
  const first = f.wave();
  const again = probe(f, 'saturation', () => f.wave('resume'));
  const state = f.state();
  assert.deepEqual([first.capacity, again.capacity, again.generation, again.occupied, again.remaining,
    state.scheduler.events, state.waves[0].peaks.RED, metrics(state).saturation],
  [2, 2, first.generation, 1, 19, [job.correlation], 0, true]);
});
