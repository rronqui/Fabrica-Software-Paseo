import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { digest } from '../core/factory-config.mjs';
import { projectMonitor, projectProduction } from '../core/monitor.mjs';
import { readMonitorRun } from '../core/monitor-reader.mjs';
import { appendProduction } from '../core/production.mjs';
import { progressEvents, progressPlan } from '../core/progress-projection.mjs';
import { fixture, put } from './v011-config.test.mjs';

// Usar o filtro e o desempate consumidos pela carteira, sem abrir painel ou gravar bundle.
const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const require = createRequire(new URL('package.json', plugin));
const { outputFiles } = require('esbuild').buildSync({
  stdin: { resolveDir: fileURLToPath(plugin), contents: [
    "export { attention, blockingTask, demandMatch } from './client/production.ts'",
    "export { FrameSchema } from './shared/contract.ts'",
  ].join('\n') },
  bundle: true, write: false, platform: 'node', format: 'cjs',
});
const mod = { exports: {} };
new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
const { attention, blockingTask, demandMatch, FrameSchema } = mod.exports;

const read = f => readMonitorRun(f.root, f.runId);
const alias = 'D1';
const impediment = /veto|vetad|bloque|imped/i;
const advance = /wave next|avançar|prosseguir com a execução/i;

function monitor(cut, generation = cut.snapshot.version) {
  const frame = FrameSchema.parse(projectMonitor(cut, { alias, generation }));
  const row = projectProduction(cut, { alias, generation });
  const action = ({ outcome, group, next, impact, reasons }) => ({
    outcome, group, verb: next.verb, reason: next.reason, slice: next.slice, impact,
    reasons: reasons.map(a => a.reason).sort(),
  });
  return {
    frame: action(frame.summary), row: action(row.summary), veto: row.veto,
    attention: attention(row), filtered: demandMatch(row, { section: 'demands', filter: 'attention' }, ''),
  };
}

const blocked = {
  outcome: 'open', group: 'blocked', verb: 'blocked', reason: 'ineligible',
  slice: null, impact: null, reasons: ['ineligible'],
};

test('P02/P04 R03/R22 · um veto de limite antes da reserva, uma retomada e o mesmo histórico', async t => {
  const f = fixture(t);
  f.begin();
  const opening = read(f);
  const limit = opening.snapshot.value.routing.limit - 2;
  put(f.configFile, { ...f.config, restrictions: { ...f.config.restrictions, limit } });
  f.wave('next', 'ROUTING_LIVE_VETO');
  const held = read(f);
  const generation = held.snapshot.version;
  assert.deepEqual(held.snapshot.value.liveVeto, { generation, reason: 'limit' });
  assert.equal(held.snapshot.value.jobs.length, 0);
  assert.equal(f.starts().length, 0);
  const live = monitor(held);
  const plan = progressPlan(held);
  const events = progressEvents(held.frames, opening.snapshot.version);
  put(f.configFile, f.config);
  f.wave('next');
  const resumed = read(f);
  assert.ok(resumed.snapshot.version > generation);
  assert.equal(f.starts().length, 1);

  await t.test('Monitor v1, carteira e atenção concordam no veto e no replay após a retomada', () => {
    const before = monitor(opening);
    assert.equal(before.attention, false);
    assert.equal(before.veto, null);
    assert.deepEqual(monitor(resumed, opening.snapshot.version), before);
    assert.deepEqual(monitor(resumed, generation), live);
    const after = monitor(resumed);
    assert.deepEqual([after.veto, after.attention, after.filtered], [null, false, false]);
    for (const summary of [after.frame, after.row]) assert.ok(!summary.reasons.includes('ineligible'));
    assert.deepEqual(live, { frame: blocked, row: blocked, veto: 'limit', attention: true, filtered: true });
  });

  await t.test('Progress bloqueia somente o corte vetado, informa o motivo e suspende o avanço', () => {
    const after = progressPlan(resumed);
    assert.notEqual(progressPlan(opening).blocked, true);
    assert.notEqual(after.blocked, true);
    assert.doesNotMatch(after.detail, /veto|vetad|bloqueio por limite/i);
    assert.equal(plan.end, undefined);
    assert.deepEqual({
      blocked: plan.blocked, impediment: impediment.test(plan.detail),
      limit: /limite/i.test(plan.detail), advance: advance.test(plan.detail),
    }, { blocked: true, impediment: true, limit: true, advance: false }, plan.detail);
  });

  await t.test('Progress conserva um evento com o motivo na geração exata, sem repetir após o cursor', () => {
    const history = progressEvents(resumed.frames, opening.snapshot.version);
    const later = progressEvents(resumed.frames, generation);
    assert.deepEqual(history, [...events, ...later]);
    assert.ok(later.every(e => e.version > generation && !impediment.test(e.text)));
    assert.deepEqual(events.map(e => e.version), [generation]);
    assert.match(events[0].text, impediment);
    assert.match(events[0].text, /limite/i);
    assert.doesNotMatch(events[0].text, advance);
  });
});

test('C18 · veto após reserva conserva a ausência como motivo adicional, sem recomendar repetição', t => {
  const f = fixture(t);
  f.begin();
  const policy = structuredClone(f.config);
  policy.restrictions.allowedTargets = ['alto'];
  f.mock.revokeOnIntent = policy;
  f.wave('next', 'ROUTING_LIVE_VETO');
  const cut = read(f);
  assert.equal(cut.snapshot.value.jobs[0].absenceProof.kind, 'not-invoked');
  const view = monitor(cut);
  const plan = progressPlan(cut);
  const events = progressEvents(cut.frames, cut.snapshot.version - 1);
  assert.doesNotMatch(JSON.stringify([view, plan, events]), /allowedTargets|alto|modelo-a|provedor-a/);
  const both = { ...blocked, reasons: ['absence', 'ineligible'] };
  assert.deepEqual(view, { frame: both, row: both, veto: 'targets', attention: true, filtered: true });
  assert.equal(plan.blocked, true);
  assert.match(plan.detail, /alvo/i);
  assert.doesNotMatch(plan.detail, /retry-absent|wave next/i);
});

for (const order of ['AB', 'BA']) {
  test('R03/C04 · impacto da ação escolhida entre prova e requisito na ordem ' + order, async t => {
    const f = fixture(t);
    f.begin();
    const append = event => appendProduction(f.root, f.runId, { revision: 1, ...event });
    const tasks = [...order, 'C'].map(id => ({
      id, title: 'Frente ' + id, phase: 'implementation', role: 'developer',
      dependsOn: id === 'C' ? ['A'] : [], criteria: [],
    }));
    await append({ type: 'plan', previous: null, status: 'confirmed', tasks,
      authorization: digest('autorização'), reason: 'plano do ensaio' });
    for (const task of order) await append({ type: 'block', task, reason: task === 'A' ? 'proof' : 'requirement' });
    const mixed = read(f);
    // Com duas decisões, a primeira no plano vence mesmo quando foi registrada por último.
    await append({ type: 'start', task: 'A' });
    await append({ type: 'block', task: 'A', reason: 'requirement' });
    const tied = read(f);
    function action(cut, generation = cut.snapshot.version) {
      const row = projectProduction(cut, { alias, generation });
      const { group, next, reasons, impact } = row.summary;
      assert.deepEqual([group, next.verb, next.reason, reasons.length], ['decision', 'answer', 'requirement', 2]);
      assert.equal(row.summary.waitingSince, cut.transitions[next.point.generation - 1].at,
        'O relógio da decisão acompanha a mesma tarefa que a ação e o impacto.');
      return [blockingTask(row)?.title, impact];
    }
    const decision = action(mixed);
    assert.deepEqual(action(tied, mixed.snapshot.version), decision);
    assert.deepEqual([decision, action(tied)], [
      ['Frente B', 0], order === 'AB' ? ['Frente A', 1] : ['Frente B', 0],
    ], 'Somente resolver A libera C. O impacto pertence à tarefa indicada na carteira.');
  });
}
