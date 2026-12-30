import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as monitor from '../core/monitor.mjs';
import * as history from '../core/monitor-history.mjs';
import * as reader from '../core/monitor-reader.mjs';
import { listRunIds, monitorStamp } from '../core/store.mjs';
import { fixture, put } from './v011-config.test.mjs';

const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const require = createRequire(new URL('package.json', plugin));
const { outputFiles } = require('esbuild').buildSync({
  stdin: { resolveDir: fileURLToPath(plugin), contents: [
    "export { createMonitorService } from './server/service.ts'",
    "export { DetailReplySchema, PageReplySchema } from './shared/contract.ts'",
  ].join('\n') },
  bundle: true, write: false, platform: 'node', format: 'cjs',
});
const mod = { exports: {} };
new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
const { createMonitorService, DetailReplySchema, PageReplySchema } = mod.exports;
const v2 = { production: true };
const blocked = { incident: 'ineligible' };

async function server(t, f, overrides = {}) {
  const ws = { id: 'ws-original', projectDisplayName: 'Orla', workspaceDirectory: f.root };
  const context = { paseo: { workspaces: {
    list: async () => ({ entries: [ws], pageInfo: { hasMore: false } }),
    ref: () => ({ refresh: async () => ws }),
  } } };
  const service = createMonitorService({
    token: () => 'ensaio-local', now: () => 1800000000000,
    reader: { ...reader, ...monitor, ...history, listRunIds, monitorStamp, ...overrides },
  });
  t.after(service.dispose);
  const catalog = await service.catalog({ version: 1, filter: 'all' }, context);
  assert.equal(catalog.ok, true);
  const [{ target }] = catalog.data.rows;
  const request = async (method, input) => service[method]({ version: 1, target, ...input }, context);
  async function call(method, input, schema) {
    const reply = schema.parse(await request(method, input));
    assert.equal(reply.ok, true, method + ' devolveu ' + reply.code);
    return reply.data;
  }
  return {
    detail: (generation, opts) => call('detail', { generation, ...opts }, DetailReplySchema),
    events: (after, through, opts) => call('events', { after, through, ...opts }, PageReplySchema),
    request,
  };
}

test('C18 · veto de limite antes da reserva, consultado pelos RPCs depois da retomada', async t => {
  const f = fixture(t);
  f.begin();
  const opening = f.state().generation;
  const limit = f.state().routing.limit - 2;
  put(f.configFile, { ...f.config, restrictions: { ...f.config.restrictions, limit } });
  f.wave('next', 'ROUTING_LIVE_VETO');
  const { generation, liveVeto, transition, jobs } = f.state();
  assert.deepEqual(liveVeto, { generation, reason: 'limit' });
  assert.equal(jobs.length, 0);
  put(f.configFile, f.config);
  f.wave('next');
  const tip = f.state().generation;
  assert.ok(tip > generation);
  assert.equal(f.starts().length, 1);
  // A consulta nasce após a retomada. Não há carteira anterior para emprestar o motivo.
  const api = await server(t, f);

  await t.test('detail V2 recupera a causa só no corte vetado e preserva o detalhe v1 estrito', async () => {
    const original = await api.detail(generation);
    assert.deepEqual(Object.keys(original).sort(), ['balance', 'impact', 'live', 'timing']);
    const held = await api.detail(generation, v2);
    assert.deepEqual(held.live.frame, original.live.frame);
    const { group, next } = held.live.frame.summary;
    assert.deepEqual([group, next.verb, next.reason], ['blocked', 'blocked', 'ineligible']);
    for (const g of [opening, tip]) assert.equal(Object.hasOwn(await api.detail(g, v2), 'veto'), false);
    assert.equal(held.veto, 'limit', 'O motivo da geração selecionada precisa sobreviver à retomada');
    assert.equal(DetailReplySchema.safeParse({ version: 1, ok: true,
      data: { ...held, veto: 'limite-privado' } }).success, false);
  });

  await t.test('events V2 preserva um único ponto filtrável no histórico completo e no prefixo', async () => {
    const v1 = await api.events(opening, generation);
    assert.deepEqual([v1.events, v1.cursor, v1.coverage], [[], null, 'full']);
    const prefix = await api.events(opening, generation, v2);
    const all = await api.events(opening, tip, v2);
    const original = await api.events(opening, tip);
    assert.deepEqual(all.events.filter(e => !Object.hasOwn(e, 'veto')), original.events);
    const filtered = await api.events(opening, tip, { ...v2, filters: blocked });
    assert.deepEqual((await api.events(generation, tip, { ...v2, filters: blocked })).events, []);
    assert.deepEqual([prefix.coverage, prefix.events.length], ['full', 1]);
    const [fact] = prefix.events;
    assert.deepEqual(fact, {
      point: { generation, position: fact.point.position }, at: transition.at, type: 'wait',
      reason: 'ineligible', veto: 'limit', job: null, slice: null, related: null,
    });
    assert.deepEqual(filtered.events, [fact]);
    assert.deepEqual(all.events.filter(e => e.veto), [fact]);
    assert.equal(PageReplySchema.safeParse({ version: 1, ok: true,
      data: { ...prefix, events: [{ ...fact, veto: 'limite-privado' }] } }).success, false);
  });
});

// Exercitar o limite real de 50 eventos sem gravar uma cadeia longa em disco.
// O dublê substitui a leitura da cadeia. Projeção, filtros, cursores e RPCs são os reais.
test('C18 · coordenação sem plano e veto na virada de página do histórico V2', async t => {
  const f = fixture(t);
  f.begin();
  const cut = structuredClone(reader.readMonitorRun(f.root, f.runId));
  const base = cut.snapshot.value;
  const coordination = { stage: 'planning', role: 'coordinator', status: 'running', generation: 2 };
  const reasons = ['capacity', 'workspace', 'targets', 'policy', 'limit'];
  for (let generation = 2; generation <= 53; generation++) {
    const transition = { ...base.transition, generation, facts: [] };
    const value = { ...base, generation, transition, coordination };
    if (generation > 2) value.liveVeto = { generation, reason: reasons[(generation - 3) % reasons.length] };
    cut.frames.push({ version: generation, value });
    cut.transitions.push(transition);
  }
  cut.snapshot = cut.frames.at(-1);
  const stamp = { ...monitorStamp(f.root, f.runId), generation: cut.snapshot.version };
  const api = await server(t, f, {
    readMonitorRun: () => cut, monitorStamp: () => stamp, confirmMonitorRun: () => true,
  });
  await t.test('detail não depende da presença de production.tasks', async () => {
    const detail = await api.detail(3, v2);
    assert.equal(Object.hasOwn(detail, 'production'), false);
    assert.equal(detail.live.frame.summary.next.reason, 'ineligible');
    assert.equal(detail.veto, 'capacity');
  });
  await t.test('o cursor V2 transporta a 51ª ocorrência sem colisão nem repetição e não vale em v1', async () => {
    const opts = { ...v2, filters: blocked };
    const first = await api.events(2, 53, opts);
    assert.equal(first.events.length, 50);
    assert.ok(first.cursor);
    const second = await api.events(2, 53, { ...opts, cursor: first.cursor });
    assert.equal(second.cursor, null);
    const facts = [...first.events, ...second.events];
    assert.deepEqual(facts.map(e => [e.point.generation, e.veto]),
      Array.from({ length: 51 }, (_, i) => [i + 3, reasons[i % reasons.length]]));
    assert.equal(new Set(facts.map(e => e.point.generation + ':' + e.point.position)).size, 51);
    assert.deepEqual(await api.request('events', { after: 2, through: 53, filters: blocked, cursor: first.cursor }),
      { version: 1, ok: false, code: 'EXPIRED' });
  });
});
