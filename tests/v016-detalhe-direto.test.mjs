import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { setImmediate as turn } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { digest } from '../core/factory-config.mjs';
import * as monitor from '../core/monitor.mjs';
import * as history from '../core/monitor-history.mjs';
import * as reader from '../core/monitor-reader.mjs';
import { appendProduction } from '../core/production.mjs';
import { listRunIds, monitorStamp } from '../core/store.mjs';
import { fixture } from './v011-config.test.mjs';

const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const require = createRequire(new URL('package.json', plugin));
const { outputFiles } = require('esbuild').buildSync({
  stdin: { resolveDir: fileURLToPath(plugin), contents: [
    "export { createMonitorService } from './server/service.ts'",
    "export * from './shared/contract.ts'",
  ].join('\n') },
  bundle: true, write: false, platform: 'node', format: 'cjs',
});
const mod = { exports: {} };
new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, require);
const { createMonitorService, monitorRead, monitorWatch, monitorDetail, monitorReplay, monitorNavigate } = mod.exports;
const v2 = { production: true };
const size = value => Buffer.byteLength(JSON.stringify(value));

function data(reply) {
  assert.equal(reply.ok, true, 'Esperava resposta autorizada, recebeu ' + reply.code);
  assert.doesNotMatch(JSON.stringify(reply), /ws-original|exec-|\.factory|privado-|simples-011/);
  return reply.data;
}

function direct(live) {
  const { row, frame, target } = live;
  assert.ok(row, 'A demanda precisa da própria projeção sem aguardar a carteira');
  assert.deepEqual(row.target, target);
  assert.deepEqual([row.generation, row.summary.alias], [frame.generation, frame.summary.alias]);
  assert.equal(Object.hasOwn(row, 'evidence'), false);
  return row;
}

// Relógio e workspace locais. Nenhuma assinatura da carteira, notificação
// do SO ou espera de relógio real. O leitor e o servidor são os de produção.
async function server(t, f) {
  let now = 1800000000000;
  const timers = new Set(), observers = new Set();
  const original = { id: 'ws-original', workspaceDirectory: f.root, projectDisplayName: 'Orla' };
  const host = { rows: [original], lists: 0, original, other: { ...original, id: 'outra' }, evidence: 0 };
  const context = { paseo: { workspaces: {
    async list() {
      host.lists++;
      await host.beforeList?.();
      return { entries: [...host.rows], pageInfo: { hasMore: false } };
    },
    ref: id => ({ refresh: async () => host.rows.find(ws => ws.id === id) }),
  } } };
  const service = createMonitorService({
    token: () => 'ensaio-direto', now: () => now,
    reader: { ...reader, ...monitor, ...history, listRunIds, monitorStamp,
      projectProduction(cut, opts) {
        if (opts.evidence) host.evidence++;
        const row = monitor.projectProduction(cut, opts);
        host.afterProject?.();
        return row;
      },
    },
    watch(directory, notify) { observers.add(notify); return () => observers.delete(notify); },
    schedule(ms, task) {
      const timer = { at: now + ms, task };
      timers.add(timer);
      return () => timers.delete(timer);
    },
  });
  t.after(service.dispose);
  const [{ target }] = data(await service.catalog({ version: 1, filter: 'all' }, context)).rows;
  const base = { version: 1, target };
  async function advance(ms) {
    const until = now + ms;
    for (let i = 0; i < 100; i++) {
      await turn();
      const next = [...timers].sort((a, b) => a.at - b.at)[0];
      if (!next || next.at > until) { now = until; return; }
      timers.delete(next);
      now = next.at;
      next.task();
    }
    assert.fail('Agenda sem progresso');
  }
  async function watch(ctx, options) {
    const controller = new AbortController();
    ctx.after(() => controller.abort());
    const pushes = [];
    await service.subscribe({ ...base, ...options }, { ...context, signal: controller.signal,
      async push(reply) { pushes.push(structuredClone(reply)); },
    });
    return { pushes, abort: () => controller.abort(), notify: () => { for (const fn of observers) fn(); },
      live: () => data(monitorWatch.event.parse(pushes.at(-1))) };
  }
  return { base, host, watch, advance, idle: () => assert.deepEqual([timers.size, observers.size], [0, 0]),
    read: async options => monitorRead.output.parse(await service.read({ ...base, ...options }, context)),
    detail: async (generation, options) => data(monitorDetail.output.parse(
      await service.detail({ ...base, generation, ...options }, context))),
  };
}

test('C21 e P2 · a ação manual acompanha a demanda selecionada e o corte histórico', async t => {
  const f = fixture(t);
  f.begin();
  const append = event => appendProduction(f.root, f.runId, { revision: 1, ...event });
  await append({ type: 'plan', previous: null, status: 'confirmed', reason: 'privado-plano',
    authorization: digest('autorização'), tasks: [{ id: 'A', title: 'Conferir pedido',
      phase: 'implementation', role: 'developer', dependsOn: [], criteria: ['C1'] }] });
  const { generation } = await append({ type: 'block', task: 'A', reason: 'requirement' });
  const resumeTask = () => append({ type: 'start', task: 'A' });
  const api = await server(t, f);
  const { base, host } = api;
  const original = data(await api.read());
  const cut = reader.readMonitorRun(f.root, f.runId);
  const row = { ...monitor.projectProduction(cut, { alias: original.frame.summary.alias }),
    target: base.target, projectName: host.original.projectDisplayName };
  assert.equal(row.summary.next.verb, 'answer');
  assert.notEqual(original.frame.summary.next.verb, 'answer');

  await t.test('v1 mantém o envelope, a renovação de 5 s e os seletores de replay e navegação', async ctx => {
    const sub = await api.watch(ctx);
    for (const live of [original, sub.live(), (await api.detail(generation)).live])
      assert.deepEqual(Object.keys(live).sort(), ['checkedAt', 'estimate', 'frame', 'target']);
    const count = host.lists;
    await api.advance(4999);
    assert.deepEqual([host.lists, sub.pushes.length], [count, 1]);
    await api.advance(1);
    assert.equal(sub.pushes.length, 2);
    sub.abort();
    api.idle();
    const replay = { ...base, first: 1, through: generation };
    const navigate = { ...base, gesture: true, generation };
    for (const [method, input] of [[monitorReplay, replay], [monitorNavigate, navigate]]) {
      assert.ok(method.input.safeParse(input).success);
      assert.equal(method.input.safeParse({ ...input, ...v2 }).success, false);
    }
  });

  await t.test('Live aceita a ação V2 distinta e rejeita outra identidade, geração, alias e evidência pesada', ctx => {
    const valid = { version: 1, ok: true, data: { ...original, row } };
    ctx.diagnostic('Bytes do envelope sintético com uma tarefa · v1 ' +
      size({ version: 1, ok: true, data: original }) + ' · com linha ' + size(valid));
    for (const schema of [monitorRead.output, monitorWatch.event]) {
      assert.ok(schema.safeParse(valid).success, 'A linha do mesmo corte pode mudar a ação do resumo v1');
      const wrong = [{ generation: generation + 1 }, { summary: { ...row.summary, alias: 'D9999999999' } },
        { evidence: [] }, ...['project', 'run', 'edition'].map(key => ({
          target: { ...base.target, [key]: 'Z'.repeat(43) },
        }))];
      for (const patch of wrong) assert.equal(schema.safeParse({
        ...valid, data: { ...original, row: { ...row, ...patch } },
      }).success, false, JSON.stringify(patch));
    }
  });

  await t.test('read e watch aceitam apenas o opt-in explícito e leem sem produzir evidências', async ctx => {
    for (const method of [monitorRead, monitorWatch]) {
      assert.ok(method.input.safeParse({ ...base, ...v2 }).success, method.name);
      assert.equal(method.input.safeParse({ ...base, production: false }).success, false);
    }
    const before = host.evidence;
    assert.deepEqual(direct(data(await api.read(v2))), row);
    assert.deepEqual(direct((await api.watch(ctx, v2)).live()), row);
    assert.equal(host.evidence, before);
  });

  await t.test('watch sem sinal de diretório acorda em até 750 ms e publica a nova geração com seu plano', async ctx => {
    const sub = await api.watch(ctx, v2);
    const resumed = await resumeTask();
    await api.advance(750);
    assert.deepEqual(sub.pushes.map(p => p.ok ? p.data.frame.generation : p.code),
      [generation, resumed.generation], 'A retomada precisa chegar sem notificação, panorama ou leitura do cliente');
    const latest = direct(sub.live());
    assert.equal(latest.tasks[0].state, 'running');
    assert.ok(!latest.summary.reasons.some(a => a.reason === 'requirement'));
    assert.deepEqual(direct(data(await api.read(v2))), latest);
  });

  await t.test('detail V2 após retomada recupera a decisão que existia no quadro pausado', async () => {
    const resumed = await resumeTask(); // Idempotente, inclusive quando esta prova roda sozinha.
    assert.ok(resumed.generation > generation);
    const detail = await api.detail(generation, v2);
    assert.deepEqual(detail.live.frame, original.frame);
    assert.ok(detail.production.evidence.length);
    assert.deepEqual(direct(detail.live), row);
  });

  await t.test('reconciliações sem mudança não repetem quadro, exceto renovação aos 5 s', async ctx => {
    const sub = await api.watch(ctx, v2);
    const before = host.lists;
    await api.advance(4999);
    assert.ok(host.lists > before, 'A permanência da autorização deve ser reconferida antes da renovação');
    assert.equal(sub.pushes.length, 1);
    await api.advance(1);
    assert.equal(sub.pushes.length, 2);
    assert.deepEqual(direct(sub.live()), direct(data(sub.pushes[0])));
    assert.equal(Date.parse(sub.live().checkedAt) - Date.parse(sub.pushes[0].data.checkedAt), 5000);
    sub.abort();
    api.idle();
  });

  await t.test('consulta lenta não sobrepõe ciclos e reconexão reconfirma a mesma geração', async ctx => {
    const sub = await api.watch(ctx, v2);
    const before = host.lists;
    let resume;
    const gate = new Promise(resolve => { resume = resolve; });
    host.beforeList = () => gate;
    try {
      await api.advance(750);
      sub.notify();
      await api.advance(1500);
      assert.equal(host.lists - before, 1, 'Só uma consulta pode ficar em voo');
    } finally { delete host.beforeList; resume(); }
    await turn();
    assert.equal(sub.pushes.length, 1);
    host.beforeList = () => { throw Error('privado-indisponível'); };
    try { await api.advance(750); } finally { delete host.beforeList; }
    assert.deepEqual(sub.pushes.at(-1), { version: 1, ok: false, code: 'UNAVAILABLE' });
    await api.advance(750);
    assert.deepEqual(direct(sub.live()), direct(data(sub.pushes[0])));
    assert.equal(sub.pushes.length, 3);
  });
});

test('C07/C21 · linha individual respeita workspace, revogação e agentes do passado', async t => {
  const f = fixture(t);
  f.begin();
  f.wave('next');
  f.wave('resume');
  const { generation, jobs: [job] } = f.state();
  const api = await server(t, f);
  const { host } = api;
  assert.equal(data(await api.read()).frame.jobs[0].state, 'active');
  function restricted(reply) {
    if (!reply.ok) {
      assert.ok(['DENIED', 'EXPIRED'].includes(reply.code));
      assert.equal(Object.hasOwn(reply, 'data'), false);
      return;
    }
    const row = direct(data(reply));
    assert.deepEqual(row.jobs, []);
    assert.ok(row.tasks.every(task => task.agent === null));
  }

  await t.test('read conserva somente a sessão autorizada e reconfirma a origem antes de devolver', async () => {
    try {
      const row = direct(data(await api.read(v2)));
      assert.equal(row.jobs.length, 1);
      assert.ok(row.tasks.some(task => task.agent === row.jobs[0].key));
      host.rows = [host.other];
      const other = await api.read(v2);
      assert.equal(other.ok, true);
      restricted(other);
      host.rows = [host.original];
      host.afterProject = () => { host.rows = [host.other]; };
      restricted(await api.read(v2));
      host.afterProject = () => { host.rows = []; };
      assert.deepEqual(await api.read(v2), { version: 1, ok: false, code: 'DENIED' });
    } finally { delete host.afterProject; host.rows = [host.original]; }
  });

  await t.test('watch retira agentes mesmo sem mudar a ponta quando a autorização muda', async ctx => {
    const sub = await api.watch(ctx, v2);
    try {
      assert.equal(direct(sub.live()).jobs.length, 1);
      host.rows = [host.other];
      await api.advance(750);
      restricted(sub.pushes.at(-1));
      if (sub.pushes.at(-1).ok) {
        host.rows = [];
        await api.advance(750);
        assert.deepEqual(sub.pushes.at(-1), { version: 1, ok: false, code: 'DENIED' });
      }
      api.idle();
    } finally { host.rows = [host.original]; }
  });

  await t.test('o replay preserva o quadro da tentativa, sem anunciá-la como atividade atual', async () => {
    f.reply(job, 'BLOCKED');
    f.run('collect', job.assignmentId);
    assert.ok(f.state().generation > generation);
    assert.notEqual(f.state().jobs[0].state, 'active');
    const detail = await api.detail(generation, v2);
    assert.equal(detail.live.frame.jobs[0].state, 'active');
    assert.equal(direct(detail.live).generation, generation);
    assert.deepEqual(detail.live.row.jobs, []);
    assert.ok(detail.live.row.tasks.every(task => task.agent === null));
  });
});
