import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { openRun } from '../core/store.mjs';
import { readMonitorRun } from '../core/monitor-reader.mjs';
import { projectProduction, projectMonitor } from '../core/monitor.mjs';
import { fixture } from './v011-config.test.mjs';
import { green, propose, reviewAndValidate, sharedGreen } from './v011-integration.test.mjs';

const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const require = createRequire(new URL('package.json', plugin));
const { outputFiles } = require('esbuild').buildSync({
  entryPoints: [fileURLToPath(new URL('shared/contract.ts', plugin))],
  bundle: true, write: false, platform: 'node', format: 'cjs',
});
const mod = { exports: {} };
new Function('exports', 'module', 'require', outputFiles[0].text)(mod.exports, mod, require);
const { ProductionRowSchema, RowSchema } = mod.exports;
const ref = n => String(n).padStart(43, 'A');
const target = { project: ref('P'), run: ref('R'), edition: ref('E') };
const alias = 'D1';
const read = f => readMonitorRun(f.root, f.runId);
const row = (cut, generation) => ({ target, projectName: 'Orla', ...projectProduction(cut, { alias, generation }) });

test('C13–15 · aceitar fontes controladas no próprio contrato e recusar métricas incoerentes', t => {
  const f = fixture(t);
  f.begin();
  const base = row(read(f));
  assert.equal(Object.hasOwn(base, 'metrics'), false);
  const check = metrics => ProductionRowSchema.safeParse({ ...base, metrics }).success;
  const entry = { source: ref('S1'), session: ref('J1'), attempt: 1, currency: 'USD', amount: 0,
    model: 'Modelo A', input: 100, output: 20, reused: 40, eligible: 80, convention: 'entrada' };
  const usage = (entries, coverage = 'full') => ({ usage: { coverage, entries } });
  const start = '2026-12-24T09:00:00.000Z', end = '2026-12-24T09:06:00.000Z';
  const span = { phase: 'review', kind: 'operational', coverage: 'full', start, end };
  const example = { ...base, at: end, summary: { ...base.summary, opened: start } };
  const metrics = { waits: [span, { ...span }], decisions: { coverage: 'full', interventions: 0 },
    humanPauseMs: 60000, humanEffortMs: null, ...usage([entry, { ...entry }]) };
  const dto = { ...example, metrics };
  assert.equal(ProductionRowSchema.safeParse(dto).success, true, 'Preservar duplicatas idênticas e zero medido');
  assert.deepEqual(ProductionRowSchema.parse(dto).metrics, metrics);
  assert.equal(RowSchema.safeParse(dto).success, false);
  assert.ok(check(null) && check(usage([{ ...entry, eligible: null }])) &&
    check(usage([entry], 'partial')) && check({ decisions: { coverage: 'partial', interventions: null } }));
  for (const patch of [{ source: 'privado' }, { session: '../privado' }, { attempt: 0 }, { currency: 'US$' },
    { amount: -1 }, { amount: Infinity }, { reused: 81 }, { eligible: 101 }, { input: 0.5 }, { output: -1 },
    { model: 'C:/privado' }, { convention: '' }, { raw: 'privado' }])
    assert.equal(check(usage([{ ...entry, ...patch }])), false, JSON.stringify(patch));
  assert.equal(check(usage([entry, { ...entry, amount: 99 }])), false);
  assert.equal(check(usage([entry], 'inventada')), false);
  assert.equal(check(usage([])), false);
  for (const patch of [{ start: end }, { end: 'inválido' }, { coverage: 'inventada' }, { kind: 'execution' }])
    assert.equal(ProductionRowSchema.safeParse({ ...example, metrics: { waits: [{ ...span, ...patch }] } }).success, false);
  for (const decisions of [{ coverage: 'full', interventions: null }, { coverage: 'partial', interventions: 0 },
    { coverage: 'full', interventions: -1 }]) assert.equal(check({ decisions }), false);
  assert.equal(check({ humanEffortMs: -1 }), false);
});

test('C13 · espera operacional só conta com o par comprovado no corte e sai após refutação', t => {
  const f = fixture(t);
  f.begin();
  const store = openRun(f.root, f.runId);
  function record(fact) {
    const { value, version } = store.read();
    store.save(value, version, { facts: [{ source: 'local', ...fact }] });
  }
  const start = store.read().value.transition.at;
  const info = { waitId: 'fila-privada', kind: 'operational' };
  record({ type: 'wait', id: 'inicio-privado', at: start, ...info });
  const end = new Date().toISOString();
  assert.ok(end > start);
  record({ type: 'resume', id: 'fim-privado', at: end, ...info });
  record({ type: 'refute', id: 'retirada', refId: 'inicio-privado', at: end });
  const cut = read(f);
  assert.equal(row(cut, 2).metrics?.waits, undefined);
  const sample = row(cut, 3);
  assert.deepEqual(sample.metrics, { waits: [{ phase: 'implementation', kind: 'operational', start, end, coverage: 'full' }] });
  assert.equal(ProductionRowSchema.safeParse(sample).success, true);
  assert.equal(row(cut, 4).metrics?.waits, undefined);
  assert.equal(Object.hasOwn(projectMonitor(cut, { alias, generation: 3 }), 'metrics'), false);
});

test('C14 · o aceite obrigatório e a promoção registram intervenção, sem inventar esforço nem consumo', t => {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  propose(f, job, green);
  f.wave('resume');
  reviewAndValidate(f, 2);
  f.wave('resume');
  assert.equal(f.run('promote').code, 0);
  const cut = read(f);
  const actual = row(cut);
  assert.equal(actual.summary.outcome, 'delivered');
  assert.deepEqual(actual.metrics?.decisions, { coverage: 'full', interventions: 2 });
  const human = actual.metrics.waits.filter(s => s.kind === 'human');
  assert.deepEqual(human.map(s => s.phase), ['implementation', 'promotion']);
  assert.equal(actual.metrics.humanPauseMs, human.reduce((n, w) => n + Date.parse(w.end) - Date.parse(w.start), 0));
  assert.equal(actual.metrics.humanEffortMs, undefined);
  assert.equal(actual.metrics.usage, undefined);
  assert.equal(ProductionRowSchema.safeParse(actual).success, true);
  const { value, version } = openRun(f.root, f.runId).read();
  const decision = cut.transitions.flatMap(t => t.facts).find(f => f.type === 'decision');
  openRun(f.root, f.runId).save(value, version, { facts: [{ type: 'refute', id: 'retirada',
    refId: decision.id, at: value.transition.at, source: 'local' }] });
  assert.notEqual(row(read(f)).metrics?.decisions?.coverage, 'full');
});
