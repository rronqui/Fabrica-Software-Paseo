import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { setImmediate as turn } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { digest, sha } from '../core/factory-config.mjs';
import { checkpointTransition, verifyFactStep } from '../core/factory-state.mjs';
import { correlatedProof } from '../core/execution-identity.mjs';
import { projectMonitor, projectProduction, monitorImpact } from '../core/monitor.mjs';
import * as history from '../core/monitor-history.mjs';

const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version;
const all = { version: 1, filter: 'all' };
const at = minute => new Date(Date.UTC(2026, 11, 1, 14) + minute * 60000).toISOString();
const key = n => Buffer.alloc(32, n).toString('base64url');
const runId = 'privado-H';
const names = ['catalog', 'read', 'detail', 'events', 'replay', 'navigate', 'watch', 'portfolio', 'resolve', 'portfolio.watch'];
const expired = { version: 1, ok: false, code: 'EXPIRED' };

// Mesma instância de SDK e Zod para a contribuição, o serviço e os contratos.
// O pacote disponibilizará o leitor e alinhará a versão depois desta fatia.
async function load() {
  const require = createRequire(new URL('../plugins/fabrica-monitor/package.json', import.meta.url));
  const { build } = require('esbuild');
  const mocks = {
    name: 'servidor-local',
    setup(b) {
      b.onResolve({ filter: /^entrada$/ }, () => ({ path: 'entrada', namespace: 'teste' }));
      b.onLoad({ filter: /.*/, namespace: 'teste' }, () => ({
        resolveDir: fileURLToPath(plugin),
        contents: [
          "export { default as start } from './index.server.ts'",
          "export { createMonitorService } from './server/service.ts'",
          "export * from './shared/contract.ts'",
        ].join('\n'),
      }));
      b.onResolve({ filter: /\/reader\.js$/ }, ({ importer }) =>
        importer.includes('node_modules') ? undefined : { path: 'leitor', external: true });
      b.onResolve({ filter: /^\.\/(paseo-plugin|package)\.json$/ }, ({ importer, path }) =>
        importer.includes('node_modules') ? undefined : { path, namespace: 'versao' });
      b.onLoad({ filter: /.*/, namespace: 'versao' }, () => ({
        loader: 'json', contents: JSON.stringify({ id: 'fabrica-monitor', name: 'fabrica-monitor', version }),
      }));
      b.onResolve({ filter: /^react(?:-native)?(\/|$)/ }, () => assert.fail('UI no servidor'));
    },
  };
  const { outputFiles } = await build({ entryPoints: ['entrada'], bundle: true, write: false,
    format: 'cjs', platform: 'node', jsx: 'automatic', plugins: [mocks] });
  const evaluate = new Function('module', 'exports', 'require', outputFiles[0].text);
  return reader => {
    const mod = { exports: {} };
    evaluate(mod, mod.exports, name => {
      if (name === 'leitor') return reader;
      assert.ok(isBuiltin(name));
      return require(name);
    });
    return mod.exports;
  };
}

// H com o DAG A → B,C → D. Usar fatos do motor e vínculos privados reais.
// Concentrar 500 eventos em uma geração para distinguir offset de geração.
function chain(ws, long) {
  const root = ws.workspaceDirectory;
  const { dev, ino } = statSync(root, { bigint: true });
  const id = i => 'privado-' + i;
  const graph = [[], [0], [0], [1, 2]].map((parents, i) => ({
    id: id(i), dependsOn: parents.map(id), resources: [],
    tests: [id(i) + '.test.mjs'], sources: [id(i) + '.mjs'],
  }));
  const eligibility = graph.flatMap(s => ['RED', 'GREEN'].map(assignment => ({ assignment, sliceId: s.id })))
    .concat(['review-technical', 'review-requirements', 'validate'].map(assignment => ({ assignment, sliceId: 'global' })));
  const tests = graph.flatMap(s => s.tests), sources = graph.flatMap(s => s.sources);
  const files = [...tests, ...sources].sort();
  const hashes = Object.fromEntries(files.map(f => [f, digest(f)])), revision = digest(hashes);
  const state = {
    runId, root, rootId: [String(dev), String(ino)], phase: 'implementation',
    routing: { version: 3, rule: 2, kind: 'real', risk: 'high', route: 'short', dataClass: 'internal',
      graph, eligibility, parallelism: { workspace: 'shared' } },
    alignment: { status: 'READY', decisions: [] }, scheduler: { capacity: 2 }, limit: 100,
    baseline: { files: {}, digest: digest({}) }, current: { files: hashes, digest: revision },
    files, tests, sources, documents: [], jobs: [], pending: [], waves: [],
    slices: graph.map(({ id }, i) => ({ id, state: i ? 'waiting' : 'ready', reason: null, wait: 0 })),
    progress: graph.map(({ id }) => ({ taskId: id, attempt: 0, reentryIds: [] })),
  };
  state.routing.digest = digest(state.routing);
  const frames = [], seen = new Map();
  function save(minute, extra = []) {
    const prior = frames.at(-1)?.value;
    state.generation = frames.length + 1;
    const row = checkpointTransition(prior, state, extra, seen);
    for (const f of row.facts) if (f.source === 'local') f.at = at(minute);
    row.at = at(minute);
    state.transition = row;
    for (const [k, f] of verifyFactStep(prior, state, seen)) seen.set(k, f);
    const value = structuredClone(state);
    value.integrity = sha(JSON.stringify(value));
    frames.push({ version: row.generation, value });
    return row.generation;
  }
  function select(ids, minute) {
    state.waves.push({ id: 'wave-' + state.waves.length, ids: ids.map(id), key: 'RED', capacity: 2,
      queued: [], peaks: { RED: 0, GREEN: 0 }, reentries: 0, conflict: false, saturation: false });
    return save(minute);
  }
  function attempt(i, stage, start, end) {
    const n = state.jobs.length + 1;
    const assignmentId = 'privado-job-' + n;
    const j = { assignmentId, runId, revision, sliceId: id(i), taskId: id(i), routingKey: stage,
      phase: stage, role: stage === 'RED' ? 'test-author' : 'backend-developer',
      adapter: 'paseo', authority: 'privado-host', hostId: 'privado-host', cwd: root, workspaceId: ws.id,
      correlation: 'privado-corr-' + n, executionId: 'privado-exec-' + n, started: at(start),
      attempt: 0, executionAttempt: 1, state: 'active', writes: stage === 'RED' ? graph[i].tests : graph[i].sources };
    state.jobs.push(j);
    j.executionProof = correlatedProof(state, j);
    assert.ok(j.executionProof);
    if (end !== undefined) {
      Object.assign(j, { ended: at(end), output: revision, processed: true, valid: true,
        state: 'completed', responseDigest: digest(assignmentId),
        result: { assignment: assignmentId, revision, status: 'PROPOSED', evidence: 'privado-evidencia' },
        proof: { expected: stage, tests: { [tests[i]]: hashes[tests[i]] } } });
      j.proofDigest = digest(j.proof);
    }
    return j;
  }
  function batch(ids, stage, start, end) {
    const jobs = ids.map(i => attempt(i, stage, start, end));
    for (const i of ids) state.slices[i].state = stage === 'RED' ? 'redReview' : 'proved';
    save(end, jobs.flatMap(j => ['active', 'end'].map(type => ({
      assignmentId: j.assignmentId, revision, type, id: type + '-' + j.assignmentId,
      source: 'executor', at: type === 'active' ? j.started : j.ended,
    }))));
    if (stage === 'RED') {
      for (const j of jobs) {
        j.acceptance = { proofDigest: j.proofDigest };
        j.acceptanceDigest = digest([j.assignmentId, j.acceptance]);
      }
      for (const i of ids) state.slices[i].state = 'green';
      state.waves.at(-1).key = 'GREEN';
      save(end + 0.25);
    }
  }
  function integrate(minute) {
    const w = state.waves.at(-1);
    w.integrated = true;
    w.proof = { revision, tests: Object.fromEntries(tests.map(f => [f, hashes[f]])) };
    for (const s of state.slices) if (w.ids.includes(s.id)) s.state = 'integrated';
    for (const [i, s] of state.slices.entries()) {
      if (s.state === 'waiting' && graph[i].dependsOn.every(parent =>
        state.slices.some(p => p.id === parent && p.state === 'integrated'))) s.state = 'ready';
    }
    return save(minute);
  }
  save(0);
  if (long) {
    select([0], 1);
    batch([0], 'RED', 2, 2.25);
    batch([0], 'GREEN', 3, 5);
    integrate(6);
    select([1, 2], 9);
    batch([1, 2], 'RED', 9.5, 9.75);
    batch([1, 2], 'GREEN', 11, 21);
    save(22);
    integrate(24);
    select([3], 29);
    state.slices[3].state = 'red';
    attempt(3, 'RED', 30);
    save(30);
    save(31, Array.from({ length: 250 }, (_, i) => ['wait', 'resume'].map(type => ({
      type, id: type + '-fila-' + i, waitId: 'fila-' + i, source: 'local', kind: 'operational', at: at(31),
    }))).flat());
    while (frames.length < 104) save(31 + frames.length);
  }
  const edition = digest([state.rootId, runId, state.routing.digest, state.baseline.digest, frames[0].value.transition]);
  return generation => {
    const part = frames.slice(0, generation);
    return { frames: part, snapshot: part.at(-1), transitions: part.map(f => f.value.transition), edition, coverage: 'full' };
  };
}

function fixture(t) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'privado-monitor-')));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const records = new Map(), trace = [];
  function workspace(n, mode = 'short') {
    const root = join(base, 'privado-' + n);
    const directory = join(root, '.factory', 'runs', runId, 'checkpoints');
    mkdirSync(directory, { recursive: true });
    const ws = { id: 'privado-ws-' + n, name: 'Projeto', projectDisplayName: 'Projeto',
      projectId: 'privado-projeto-' + n, workspaceDirectory: root, projectRootPath: root,
      workspaceKind: 'directory', projectKind: 'directory', activityAt: null, status: 'running' };
    const rec = { ws, directory, mode, identity: digest(root), generation: mode === 'long' ? 101 : 1 };
    const cut = chain(ws, mode === 'long');
    rec.current = () => {
      if (rec.mode !== 'legacy') return cut(rec.generation);
      const snapshot = { version: 7, value: { runId, root } };
      return { snapshot, frames: [snapshot], edition: null, transitions: [], coverage: 'legacy' };
    };
    records.set(root, rec);
    return rec;
  }
  const a = workspace(1, 'long'), b = workspace(2);
  const controls = { checks: 0, stable: true };
  const invalid = () => Object.assign(Error('privado-erro'), { code: 'INVALID' });
  function lookup(root, id) {
    const record = records.get(root);
    if (!record || id !== runId) throw invalid();
    return record;
  }
  const reader = {
    version, selfCheck() { controls.checks++; return true; },
    listRunIds(root) {
      trace.push(['ids', root]);
      return records.has(root) ? [runId] : [];
    },
    listMonitorRuns(root) {
      trace.push(['scan', root]);
      const mode = records.get(root)?.mode;
      return mode ? [{ runId, status: ['legacy', 'invalid'].includes(mode) ? mode : 'ok' }] : [];
    },
    monitorStamp(root, id) {
      trace.push(['stamp', root]);
      const { directory, identity, generation, mode } = lookup(root, id);
      return { directory, identity, generation: mode === 'legacy' ? 7 : generation, tip: digest([identity, generation, mode]) };
    },
    readMonitorRun(root, id) {
      trace.push(['read', root]);
      const r = lookup(root, id);
      if (r.mode === 'invalid') throw invalid();
      const cut = structuredClone(r.current());
      controls.afterRead?.();
      return cut;
    },
    confirmMonitorRun(root, id, cut) {
      trace.push(['confirm', root]);
      const current = lookup(root, id).current();
      return controls.stable && current.snapshot.version === cut.snapshot.version && current.edition === cut.edition;
    },
    projectMonitor(cut, options) {
      trace.push(['frame', options.generation ?? cut.snapshot.version]);
      return projectMonitor(cut, options);
    },
    monitorImpact, ...history,
  };
  return { a, b, reader, workspace, trace, controls };
}

function caller(...rows) {
  const c = { rows, lists: 0, pages: [], refreshed: [], agents: [] };
  c.context = () => ({ paseo: {
    workspaces: {
      async list(options) {
        const next = options?.page?.cursor;
        if (!next) c.lists++;
        else c.pages.push(options);
        if (c.onList) return c.onList(options);
        const entries = c.rows.map(r => r.ws);
        const hasMore = !next && entries.length > 20;
        return { requestId: 'privado-pedido', entries: structuredClone(next ? entries.slice(20) : entries.slice(0, 20)),
          pageInfo: { hasMore, prevCursor: null, nextCursor: hasMore ? 'privado-cursor' : null } };
      },
      ref(id) {
        return { async refresh() {
          c.refreshed.push(id);
          const ws = c.rows.find(r => r.ws.id === id)?.ws;
          return c.refresh ? c.refresh(ws) : structuredClone(ws ?? null);
        } };
      },
    },
    agents: { ref: id => ({ async refresh() {
      c.agents.push(id);
      return c.agent ? { agent: structuredClone(c.agent), project: null } : null;
    } }) },
  } });
  return c;
}

function clock(reader) {
  const watchers = new Set(), timers = new Set(), order = [];
  let now = Date.parse(at(180)), tokens = 0;
  const deps = {
    reader, now: () => now, token: () => { tokens++; return key(1); },
    watch(directory, notify) {
      const w = { directory, notify };
      order.push('watch');
      watchers.add(w);
      return () => watchers.delete(w);
    },
    schedule(ms, task) {
      const timer = { at: now + ms, task };
      timers.add(timer);
      return () => timers.delete(timer);
    },
  };
  async function advance(ms) {
    const until = now + ms;
    for (let n = 0; n < 200; n++) {
      await turn();
      const next = [...timers].sort((a, b) => a.at - b.at)[0];
      if (!next || next.at > until) { now = until; return; }
      now = next.at;
      timers.delete(next);
      next.task();
    }
    assert.fail('Agenda sem progresso');
  }
  return { deps, order, advance, watchers, timers, tokens: () => tokens,
    notify() { for (const w of [...watchers]) w.notify(); },
    empty() { assert.deepEqual([watchers.size, timers.size], [0, 0]); } };
}

function protect(reply) {
  assert.ok(!/privado-|\.factory|checkpoint\.json|executionProof|integrity|responseDigest/.test(JSON.stringify(reply)),
    'Dado privado no transporte');
}
function data(reply) {
  assert.equal(reply.ok, true, 'Resposta inesperada ' + reply.code);
  assert.equal(reply.version, 1);
  return reply.data;
}
function refused(reply, codes) {
  assert.equal(reply.ok, false, 'Resposta continha dados sem autorização');
  assert.deepEqual(reply, { version: 1, ok: false, code: reply.code });
  assert.ok(codes.includes(reply.code), 'Erro inesperado ' + reply.code);
}
const denied = ['DENIED', 'INCOMPATIBLE', 'MISSING', 'EXPIRED', 'UNLINKED'];

async function registration(evaluate, f) {
  for (const change of [{ selfCheck: () => false }, { version: '999.0.0' }]) {
    const seen = [];
    let start;
    try {
      start = evaluate({ ...f.reader, ...change }).start;
      const cleanup = start({ handle: (...args) => seen.push(args) });
      if (typeof cleanup === 'function') cleanup();
    } catch (error) {
      if (!start || error.code === 'ERR_ASSERTION') throw error;
    }
    assert.equal(seen.length, 0, 'Registro sem versão ou autoteste válido');
  }
  const api = evaluate(f.reader), methods = new Map();
  const cleanup = api.start({ handle(...args) {
    assert.equal(args.length, 2);
    assert.ok(f.controls.checks > 0);
    const [contract, handler] = args;
    const name = names[methods.size];
    assert.equal(contract.name, 'monitor.' + name);
    assert.deepEqual(contract.permissions, ['workspace.read']);
    assert.equal(typeof handler, 'function');
    methods.set(name, { contract, handler });
  } });
  assert.equal(typeof cleanup, 'function');
  try {
    assert.deepEqual([...methods.keys()], names);
    const c = caller(f.a);
    async function call(name, input, context = c.context()) {
      const { contract, handler } = methods.get(name);
      const result = await handler(contract.input.parse(input), context);
      contract.output.parse(result);
      if (name !== 'navigate' || !result.ok) protect(result);
      return result;
    }
    const empty = data(await call('catalog', all, caller().context()));
    assert.deepEqual(empty, { rows: [], cursor: null, partial: false, unavailable: 0, checkedAt: empty.checkedAt });
    const catalog = data(await call('catalog', all));
    assert.equal(catalog.rows.length, 1);
    const { target, generation, summary } = catalog.rows[0], query = { version: 1, target };
    const live = data(await call('read', query));
    assert.deepEqual(live.target, target);
    assert.deepEqual(live.frame.summary, summary);
    assert.equal(catalog.initial, undefined);
    const local = data(await call('catalog', { ...all, workspaceId: f.a.ws.id }));
    assert.deepEqual(local.initial?.target, target);
    assert.deepEqual(local.initial?.frame, live.frame);
    assert.equal(local.initial.checkedAt, local.checkedAt);
    const detail = data(await call('detail', { ...query, generation: 12, slice: 'D', window: { wave: 'W2' } }));
    const cut = f.a.current(), window = { wave: 'W2' };
    assert.deepEqual(detail.live.frame, projectMonitor(cut, { alias: summary.alias, generation: 12 }));
    assert.equal(detail.live.estimate, null);
    assert.deepEqual(detail.impact, monitorImpact(detail.live.frame, 'D'));
    assert.deepEqual(detail.timing, history.monitorTiming(cut, 12, window));
    assert.deepEqual(detail.balance, history.monitorBalance(cut, 12, window));
    const d = detail.timing.longest.find(s => s.kind === 'dependency' && s.slice === 'D');
    assert.deepEqual([d.ms, d.leftClipped, d.rightClipped, d.coverage], [900000, true, false, 'partial']);
    const { selected, integrated } = history.monitorWaveWindow(cut, 12, 'W2');
    const events = data(await call('events', { ...query, after: 0, through: 12 }));
    assert.deepEqual(events.events.filter(e => e.wave === 'W2').map(e => e.point), [selected, integrated]);
    const before = data(await call('detail', { ...query, generation: 11, window }));
    assert.ok(before.timing.open.some(s => s.kind === 'dependency' && s.slice === 'D'));
    assert.ok(!before.timing.longest.some(s => s.kind === 'dependency' && s.slice === 'D'));
    assert.deepEqual(data(await call('replay', { ...query, first: 101, through: 101 })).frames, [live.frame]);
    const gesture = { ...query, generation, gesture: true };
    assert.equal(methods.get('navigate').contract.input.safeParse({ ...gesture, gesture: false }).success, false);
    assert.deepEqual(data(await call('navigate', gesture)), { kind: 'workspace', workspaceId: f.a.ws.id });
    const controller = new AbortController(), pushes = [];
    const { contract, handler } = methods.get('watch');
    const close = await handler(contract.input.parse(query), { ...c.context(), signal: controller.signal,
      async push(reply) { pushes.push(reply); } });
    try {
      assert.equal(typeof close, 'function');
      await turn();
      assert.equal(pushes.length, 1);
      protect(pushes[0]);
      assert.deepEqual(data(contract.event.parse(pushes[0])).frame, live.frame);
    } finally {
      controller.abort();
      close?.();
    }
  } finally { cleanup(); }
  return api;
}

async function access(api, svc, f, time) {
  const { a, b, trace, controls } = f;
  const catalog = async (c, input = all) => {
    const reply = await svc.catalog(input, c.context());
    protect(reply);
    return data(api.CatalogReplySchema.parse(reply));
  };
  const ca = caller(a), cb = caller(b);
  const [ra] = (await catalog(ca)).rows, [rb] = (await catalog(cb)).rows;
  const query = { version: 1, target: ra.target };
  assert.notEqual(ra.target.project, rb.target.project);
  assert.equal(ra.target.run, createHmac('sha256', key(1))
    .update(JSON.stringify([1, 'run', null, null, ra.target.project, runId])).digest('base64url'));
  const second = api.createMonitorService({ ...time.deps, token: () => key(2) });
  try {
    assert.notEqual(data(await second.catalog(all, ca.context())).rows[0].target.project, ra.target.project);
    refused(await second.read(query, ca.context()), denied);
  } finally { second.dispose(); }

  for (const extra of [{ account: { id: 'privado-conta' } }, { origin: { sessionId: 'privado-sessao' } }]) {
    const ctx = { ...ca.context(), ...extra };
    const own = data(await svc.catalog(all, ctx)).rows[0];
    assert.notEqual(own.target.project, ra.target.project);
    refused(await svc.read(query, ctx), denied);
    assert.deepEqual(data(await svc.read({ ...query, target: own.target }, { ...ca.context(), ...extra })).target, own.target);
  }
  refused(await svc.catalog(all, { paseo: {} }), ['DENIED', 'INCOMPATIBLE']);
  refused(await svc.read(query, { paseo: {} }), ['DENIED', 'INCOMPATIBLE']);
  const duplicate = { ws: { ...a.ws, id: 'privado-alias' } };
  assert.equal((await catalog(caller(a, duplicate))).rows.length, 1);
  const broken = f.workspace(3, 'invalid'), old = f.workspace(4, 'legacy');
  const mixed = await catalog(caller(b, broken, old));
  assert.equal(mixed.unavailable, 1);
  assert.equal(mixed.rows.length, 2);
  const legacy = mixed.rows.find(r => r.summary.coverage === 'legacy');
  assert.equal(legacy.generation, 7);
  const legacyQuery = { version: 1, target: legacy.target };
  for (const [operation, input] of [
    ['read', legacyQuery], ['navigate', { ...legacyQuery, gesture: true, generation: 7 }],
    ['replay', { ...legacyQuery, first: 1, through: 7 }],
  ]) refused(await svc[operation](input, caller(old).context()), [...denied, 'INVALID']);

  const many = caller(...Array.from({ length: 20 }, (_, i) => f.workspace(10 + i)), a);
  const first = await catalog(many);
  assert.equal(first.rows.length, 20);
  assert.ok(first.cursor);
  const rest = await catalog(many, { ...all, cursor: first.cursor });
  assert.equal(rest.cursor, null);
  assert.equal(new Set([...first.rows, ...rest.rows].map(r => r.target.project)).size, 21);
  const exact = await catalog(many, { ...all, workspaceId: a.ws.id });
  assert.deepEqual(exact.rows.map(r => r.target), [ra.target]);
  assert.ok(many.pages.length >= 4);
  for (const opt of many.pages) assert.deepEqual(opt, { page: { limit: 20, cursor: 'privado-cursor' } });
  for (const [c, change] of [[cb, {}], [many, { filter: 'attention' }], [many, { workspaceId: a.ws.id }]]) {
    assert.deepEqual(await svc.catalog({ ...all, ...change, cursor: first.cursor }, c.context()), expired);
  }
  const masked = caller({ ws: { ...a.ws, projectDisplayName: a.ws.workspaceDirectory, name: a.ws.workspaceDirectory } });
  const fallback = await catalog(masked);
  assert.equal(fallback.rows.length, 1);
  assert.ok(fallback.rows[0].projectName.length > 0);
  const malformed = caller(a);
  for (const nextCursor of [null, 'privado-ciclo']) {
    let calls = 0;
    malformed.onList = () => {
      if (++calls > 3) throw Error('privado-ciclo');
      return { requestId: 'privado-pedido', entries: [a.ws], pageInfo: { hasMore: true, nextCursor, prevCursor: null } };
    };
    refused(await svc.catalog(all, malformed.context()), ['INCOMPATIBLE', 'DENIED', 'UNAVAILABLE', 'INVALID']);
    assert.ok(calls <= 2);
  }

  const gesture = { ...query, generation: 101, gesture: true };
  const agentGesture = { ...gesture, job: 'J7' };
  const j = a.current().snapshot.value.jobs.at(-1);
  const agent = { id: j.executionId, cwd: j.cwd, workspaceId: j.workspaceId, provider: 'codex',
    createdAt: j.started, updatedAt: j.started, status: 'running', archivedAt: null,
    labels: { assignment: j.assignmentId, run: j.runId, correlation: j.correlation } };
  ca.agent = agent;
  assert.deepEqual(data(await svc.navigate(agentGesture, ca.context())), { kind: 'agent', agentId: agent.id });
  assert.ok(ca.agents.includes(agent.id));
  for (const replacement of [null, { ...agent, id: 'privado-outro' }, { ...agent, workspaceId: b.ws.id },
    { ...agent, status: 'closed' }, { ...agent, cwd: b.ws.workspaceDirectory },
    ...Object.keys(agent.labels).map(k => ({ ...agent, labels: { ...agent.labels, [k]: 'privado-trocado' } }))]) {
    ca.agent = replacement;
    refused(await svc.navigate(agentGesture, ca.context()), ['EXPIRED', 'UNLINKED']);
  }
  ca.agent = agent;
  refused(await svc.navigate({ ...agentGesture, generation: 100 }, ca.context()), ['EXPIRED', 'UNLINKED']);
  refused(await svc.navigate({ ...gesture, job: 'J99' }, ca.context()), ['EXPIRED', 'UNLINKED']);

  const calls = [
    ['read', query], ['detail', { ...query, generation: 11 }], ['events', { ...query, after: 0, through: 11 }],
    ['replay', { ...query, first: 1, through: 11 }], ['navigate', gesture], ['navigate', agentGesture],
  ];
  for (const part of ['project', 'run', 'edition']) {
    refused(await svc.read({ ...query, target: { ...query.target, [part]: rb.target[part] } }, ca.context()), denied);
  }
  for (const [method, input] of calls) {
    trace.length = 0;
    refused(await svc[method](input, cb.context()), denied);
    assert.ok(!trace.some(([, root]) => root === a.ws.workspaceDirectory));
    assert.equal(cb.agents.length, 0);
    const revoked = caller(a);
    revoked.agent = agent;
    controls.afterRead = () => { revoked.rows = []; };
    try {
      refused(await svc[method](input, revoked.context()), denied);
      assert.ok(trace.some(([op, root]) => op === 'read' && root === a.ws.workspaceDirectory));
      assert.ok(revoked.lists >= 2);
    } finally { delete controls.afterRead; }
  }
  const changing = caller(a);
  controls.afterRead = () => { changing.rows = [a, b]; };
  try {
    assert.deepEqual(data(await svc.read(query, changing.context())).target, query.target);
    assert.ok(changing.lists >= 2 && changing.refreshed.filter(id => id === a.ws.id).length >= 2);
    controls.afterRead = () => { changing.rows = [b]; };
    const remaining = await catalog(changing);
    assert.deepEqual(remaining.rows.map(r => r.target), [rb.target]);
    assert.deepEqual([remaining.unavailable, remaining.cursor], [0, null]);
    changing.rows = [a];
    controls.afterRead = () => { changing.onList = () => { throw Error('privado-falha'); }; };
    refused(await svc.read(query, changing.context()), [...denied, 'UNAVAILABLE']);
  } finally { delete controls.afterRead; }

  for (const replacement of [null, b.ws, { ...a.ws, workspaceDirectory: b.ws.workspaceDirectory }]) {
    const stale = caller(a);
    stale.refresh = () => replacement;
    trace.length = 0;
    refused(await svc.read(query, stale.context()), [...denied, 'UNAVAILABLE', 'INVALID']);
    assert.ok(!trace.some(([op]) => op === 'read'));
  }
  time.empty();
  return query;
}

async function pages(api, svc, f, time, query) {
  const { a, b, trace, controls } = f;
  const c = caller(a);
  const replay = { ...query, through: 101, first: 1 };
  const events = { ...query, through: 101, after: 14 };
  const page = async input => {
    const result = await svc.replay(input, c.context());
    protect(result);
    return data(api.ReplayPageReplySchema.parse(result));
  };
  trace.length = 0;
  const p1 = await page(replay);
  assert.ok(p1.cursor);
  const next = { ...replay, first: 51, cursor: p1.cursor };
  const p2 = await page(next);
  assert.ok(p2.cursor);
  const p3 = await page({ ...replay, first: 101, cursor: p2.cursor });
  const count = op => trace.filter(([k]) => k === op).length;
  assert.deepEqual(['read', 'confirm', 'scan'].map(count), [3, 3, 0]);
  assert.ok(count('ids') >= 3);
  assert.deepEqual(trace.filter(([op]) => op === 'frame').map(([, g]) => g),
    Array.from({ length: 101 }, (_, i) => i + 1));
  const cut = a.current(), { target } = query;
  const prefix = createHmac('sha256', key(1)).update(JSON.stringify([1, 'prefix', null, null,
    target.project, target.run, target.edition, 101, cut.snapshot.value.integrity])).digest('base64url');
  for (const [i, p] of [p1, p2, p3].entries()) {
    assert.deepEqual([p.first, p.through, p.prefix, p.reused, p.target], [1 + i * 50, 101, prefix, false, target]);
    for (const frame of p.frames) assert.deepEqual(frame,
      projectMonitor(cut, { alias: p1.frames[0].summary.alias, generation: frame.generation }));
  }
  assert.equal(p3.cursor, null);
  const other = { ...c.context(), origin: { sessionId: 'privado-sessao' } };
  const otherTarget = data(await svc.catalog(all, other)).rows[0].target;
  assert.deepEqual(await svc.replay({ ...next, target: otherTarget }, other), expired);
  const readEvents = async input => {
    const result = await svc.events(input, c.context());
    protect(result);
    return data(api.PageReplySchema.parse(result));
  };
  const e1 = await readEvents(events);
  assert.equal(e1.events.length, 50);
  assert.ok(e1.cursor);
  const e2 = await readEvents({ ...events, cursor: e1.cursor });
  for (const [i, p] of [e1, e2].entries()) {
    assert.deepEqual(p.events, history.monitorHistory(cut, { ...events, offset: 50 * i, limit: 50 }).events);
    assert.ok(p.events.every(e => e.point.generation === 15));
  }
  for (const change of [{ after: 0 }, { through: 100 }, { filters: { slice: 'A' } }, { cursor: p1.cursor }]) {
    assert.deepEqual(await svc.events({ ...events, cursor: e1.cursor, ...change }, c.context()), expired);
  }
  for (const change of [{ cursor: key(33) }, { cursor: e1.cursor }, { first: 101 }, { through: 100 }]) {
    assert.deepEqual(await svc.replay({ ...next, ...change }, c.context()), expired);
  }
  assert.deepEqual(await svc.replay({ ...replay, prefix: key(33) }, c.context()), expired);
  refused(await svc.replay(next, caller(b).context()), denied);
  refused(await svc.events({ ...events, cursor: e1.cursor }, caller(b).context()), denied);
  a.generation = 102;
  trace.length = 0;
  const reused = await page({ ...replay, prefix });
  assert.deepEqual([reused.reused, reused.frames, reused.prefix], [true, [], prefix]);
  assert.ok(reused.cursor);
  assert.deepEqual(['read', 'confirm', 'frame'].map(count), [1, 1, 0]);
  assert.deepEqual((await page({ ...replay, first: 101 })).frames, p3.frames);
  await time.advance(60000);
  assert.deepEqual((await page(next)).frames, p2.frames);
  await time.advance(60000);
  assert.deepEqual(await svc.replay(next, c.context()), expired);
  assert.deepEqual(await svc.events({ ...events, cursor: e1.cursor }, c.context()), expired);
  controls.stable = false;
  trace.length = 0;
  try {
    refused(await svc.replay({ ...replay, first: 101 }, c.context()), ['UNSTABLE']);
    assert.ok(count('read') >= 1 && count('read') <= 3 && count('confirm') <= 3);
  } finally { controls.stable = true; }
  a.mode = 'invalid';
  try { refused(await svc.replay({ ...replay, prefix }, c.context()), ['INVALID']); }
  finally { a.mode = 'long'; }
}

async function subscriptions(api, svc, f, time, query) {
  const { a, trace, controls } = f;
  function listener() {
    const host = caller(a), controller = new AbortController(), pushes = [];
    const state = { host, controller, pushes, sending: 0, peak: 0 };
    state.open = async () => {
      const close = await svc.subscribe(query, {
        ...host.context(), signal: controller.signal,
        async push(event) {
          state.peak = Math.max(state.peak, ++state.sending);
          pushes.push(structuredClone(event));
          try { await state.pause; } finally { state.sending--; }
        },
      });
      assert.equal(typeof close, 'function');
      state.close = close;
      await turn();
    };
    state.frames = () => pushes.map(event => {
      protect(event);
      api.LiveReplySchema.parse(event);
      if (!event.ok) return null;
      assert.deepEqual(event.data.target, query.target);
      return event.data.frame.generation;
    });
    return state;
  }

  const cancelled = listener();
  let resume;
  const pending = new Promise(resolve => { resume = resolve; });
  cancelled.host.onList = async () => {
    await pending;
    return { requestId: 'privado-id', entries: [a.ws], pageInfo: { hasMore: false, nextCursor: null, prevCursor: null } };
  };
  const opening = cancelled.open();
  await turn();
  assert.ok(cancelled.host.lists > 0);
  cancelled.controller.abort();
  resume();
  await opening;
  await time.advance(5000);
  assert.equal(cancelled.pushes.length, 0);
  time.empty();
  cancelled.close();

  const revoked = listener();
  controls.afterRead = () => { revoked.host.rows = []; };
  try {
    await revoked.open();
    await time.advance(5000);
    assert.equal(revoked.pushes.length, 1);
    refused(revoked.pushes[0], denied);
    time.empty();
    revoked.close();
  } finally { delete controls.afterRead; }

  const one = listener(), two = listener();
  time.order.length = 0;
  await one.open();
  assert.equal(time.order[0], 'watch');
  assert.ok(time.order.includes('project'));
  assert.ok(time.watchers.size > 0);
  for (const w of time.watchers) assert.equal(w.directory, a.directory);
  await two.open();
  assert.deepEqual(one.frames(), [102]);
  assert.deepEqual(two.frames(), [102]);
  const first = two.pushes[0].data;
  assert.equal(Date.parse(first.checkedAt), time.deps.now());
  trace.length = 0;
  const lists = two.host.lists, refreshed = two.host.refreshed.length;
  one.host.rows = [];
  await time.advance(5000);
  assert.equal(one.pushes.length, 2);
  refused(one.pushes[1], denied);
  assert.deepEqual(two.frames(), [102, 102]);
  assert.ok(two.host.lists >= lists + 2 && two.host.refreshed.length >= refreshed + 2);
  assert.deepEqual(two.pushes[1].data.frame, first.frame);
  assert.equal(Date.parse(two.pushes[1].data.checkedAt) - Date.parse(first.checkedAt), 5000);
  assert.ok(trace.some(([op]) => op === 'stamp'));
  assert.ok(!trace.some(([op]) => ['read', 'scan', 'frame'].includes(op)));

  // Sem aviso, a próxima batida encontra a publicação. Uma rajada posterior
  // deve produzir um único quadro, mesmo com um push ainda pendente.
  let release;
  two.pause = new Promise(resolve => { release = resolve; });
  a.generation = 103;
  try {
    await time.advance(5000);
    assert.deepEqual(two.frames(), [102, 102, 103]);
    assert.ok(trace.some(([op]) => op === 'read'));
    a.generation = 104;
    time.notify();
    time.notify();
    time.notify();
    await time.advance(99);
    assert.equal(two.pushes.length, 3);
    await time.advance(1);
    assert.equal(two.pushes.length, 3);
  } finally { release(); }
  await time.advance(100);
  assert.deepEqual(two.frames(), [102, 102, 103, 104]);
  assert.equal(two.peak, 1);
  assert.equal(one.pushes.length, 2);
  trace.length = 0;
  time.notify();
  time.notify();
  await time.advance(100);
  assert.equal(trace.filter(([op]) => op === 'read').length, 0);
  assert.equal(two.pushes.length, 4);
  two.controller.abort();
  await time.advance(5000);
  time.empty();
  one.close();
  two.close();
  two.close();

  const replaced = listener();
  await replaced.open();
  a.identity = digest('privado-nova-abertura');
  time.notify();
  await time.advance(5100);
  assert.deepEqual(replaced.frames().filter(Boolean), [104]);
  assert.equal(replaced.pushes.length, 2);
  refused(replaced.pushes.at(-1), [...denied, 'INVALID', 'UNSTABLE']);
  time.empty();
  replaced.close();

  const current = data(await svc.catalog(all, caller(a).context())).rows[0].target;
  assert.notEqual(current.edition, query.target.edition);
  refused(await svc.read(query, caller(a).context()), denied);
  const abandoned = new AbortController(), events = [];
  const close = await svc.subscribe({ ...query, target: current }, { ...caller(a).context(),
    signal: abandoned.signal, async push(event) { events.push(event); } });
  await turn();
  assert.ok(time.watchers.size);
  const before = events.length;
  svc.dispose();
  time.notify();
  await time.advance(5000);
  time.empty();
  assert.equal(events.length, before);
  close();
  abandoned.abort();
}

test('Isola catálogo, assinaturas e navegação por chamador e libera observadores após reconciliação', async t => {
  for (const path of ['index.server.ts', 'server/service.ts', 'server/reader.d.ts']) {
    if (!existsSync(new URL(path, plugin))) assert.fail('Falta plugins/fabrica-monitor/' + path);
  }
  const evaluate = await load();
  const f = fixture(t);
  const api = await registration(evaluate, f);
  const time = clock(f.reader);
  const project = f.reader.projectMonitor;
  f.reader.projectMonitor = (...args) => {
    time.order.push('project');
    return project(...args);
  };
  const svc = api.createMonitorService(time.deps);
  try {
    assert.equal(time.tokens(), 1);
    const query = await access(api, svc, f, time);
    await pages(api, svc, f, time, query);
    time.empty();
    await subscriptions(api, svc, f, time, query);
    assert.equal(time.tokens(), 1);
  } finally { svc.dispose(); }
  time.empty();
});

test('Catálogo progressivo divide o mesmo projeto, revalida o prefixo e lê cada cadeia uma vez', async t => {
  const { b, reader, trace, controls } = fixture(t);
  const time = clock(reader);
  let now = time.deps.now();
  time.deps.now = () => now;
  controls.afterRead = () => { now += 2400; };
  const ids = ['privado-1', 'privado-2', 'privado-3'];
  reader.listRunIds = () => ids;
  for (const method of ['monitorStamp', 'readMonitorRun', 'confirmMonitorRun']) {
    const original = reader[method];
    reader[method] = (root, id, ...args) => original(root, runId, ...args);
  }
  const api = (await load())(reader);
  const svc = api.createMonitorService(time.deps);
  t.after(() => svc.dispose());
  const host = caller(b);
  const fetch = cursor => svc.catalog({ ...all, cursor }, host.context());
  const original = reader.readMonitorRun;
  let pending = 2;
  reader.readMonitorRun = (...args) => {
    if (pending-- > 0) throw Object.assign(Error(), { code: 'YIELD' });
    return original(...args);
  };
  const start = data(await fetch());
  assert.equal(start.progressive, true);
  assert.deepEqual([start.rows, start.unavailable], [[], 0]);
  const next = data(await fetch(start.cursor));
  assert.ok(next.cursor && next.cursor !== start.cursor);
  assert.equal(next.verifiedPrefix, start.cursor);
  const pages = [];
  do {
    const prior = pages.at(-1)?.cursor ?? next.cursor;
    const page = data(api.CatalogReplySchema.parse(await fetch(prior)));
    assert.equal(page.rows.length, 1);
    assert.equal(page.verifiedPrefix, prior);
    assert.equal(!!page.progressive, pages.length < 2);
    protect(page);
    pages.push(page);
    assert.ok(pages.length <= 3);
  } while (pages.at(-1).cursor);
  assert.equal(new Set(pages.map(p => p.rows[0].target.run)).size, 3);
  for (const event of ['read', 'confirm']) assert.equal(trace.filter(([e]) => e === event).length, 3);
  const cursor = pages[0].cursor;
  controls.afterRead = () => { b.identity += '-changed'; };
  assert.deepEqual(await fetch(cursor), expired);
  assert.deepEqual(await fetch(cursor), expired);
});

test('C30 · assinatura percorre lotes vazios e 24 projetos, reconfirma acesso e compartilha observadores', async t => {
  const { reader, workspace, trace } = fixture(t);
  const records = Array.from({ length: 24 }, (_, i) => workspace(i + 10));
  const host = caller(...records);
  const time = clock(reader);
  let projected = 0, yieldOnce = true;
  const original = reader.readMonitorRun;
  reader.readMonitorRun = (...args) => {
    if (yieldOnce) { yieldOnce = false; throw Object.assign(Error(), { code: 'YIELD' }); }
    return original(...args);
  };
  reader.projectProduction = (...args) => { projected++; return projectProduction(...args); };
  const api = (await load())(reader);
  const svc = api.createMonitorService(time.deps);
  t.after(() => svc.dispose());
  const pushes = [];
  const controller = new AbortController();
  const context = { ...host.context(), signal: controller.signal,
    async push(reply) { protect(reply); pushes.push(api.PortfolioReplySchema.parse(reply)); } };
  await svc.subscribePortfolio(all, context);
  await time.advance(25);
  const pages = pushes.map(data);
  assert.deepEqual(pages.map(p => [p.rows.length, !!p.cursor, p.partial]),
    [[0, true, true], [20, true, true], [4, false, false]]);
  assert.equal(new Set(pages.flatMap(p => p.rows.map(r => r.target.project))).size, 24);
  assert.equal(time.watchers.size, 24);
  assert.equal(projected, 24);
  const last = trace.filter(([kind]) => kind === 'read').at(-1)[1];
  const other = new AbortController();
  const close = await svc.subscribePortfolio(all, { ...context, signal: other.signal, async push() {} });
  await time.advance(25);
  assert.equal(time.watchers.size, 24);
  assert.equal(projected, 24, 'Reutilizar somente resumos com marca reconfirmada');
  close();
  assert.equal(time.watchers.size, 24);
  records.find(r => r.ws.workspaceDirectory === last).identity += '-nova';
  const prior = pages.at(-1).rows.at(-1);
  await time.advance(2050);
  const next = data(pushes.at(-1)).rows.at(-1);
  assert.equal(next.target.run, prior.target.run);
  assert.notEqual(next.target.edition, prior.target.edition);
  assert.equal(projected, 25);
  host.rows.length = 0;
  time.notify();
  await time.advance(150);
  refused(pushes.at(-1), ['DENIED']);
  controller.abort();
  time.empty();
  const cursor = pages[1].cursor;
  const fresh = caller(...records);
  refused(await svc.catalog({ ...all, cursor }, fresh.context()), ['EXPIRED']);
  refused(await svc.portfolio({ ...all, cursor }, { ...fresh.context(), account: { id: 'outra' } }), ['EXPIRED']);
  await time.advance(15000);
  refused(await svc.portfolio({ ...all, cursor }, fresh.context()), ['EXPIRED']);
});

async function withSubscription(t, scenario) {
  const { a, reader, controls, trace } = fixture(t);
  const api = (await load())(reader);
  const time = clock(reader);
  const svc = api.createMonitorService(time.deps);
  const count = name => trace.filter(([op]) => op === name).length;
  try {
    const { target } = data(await svc.catalog(all, caller(a).context())).rows[0];
    const query = { version: 1, target };
    async function observe() {
      const host = caller(a), controller = new AbortController(), pushes = [];
      const close = await svc.subscribe(query, {
        ...host.context(), signal: controller.signal,
        async push(reply) { pushes.push(structuredClone(reply)); },
      });
      assert.equal(typeof close, 'function');
      return { host, controller, pushes, close };
    }
    function live(reply, generation) {
      protect(reply);
      const result = data(api.LiveReplySchema.parse(reply));
      assert.deepEqual(result.target, target);
      assert.equal(result.frame.generation, generation);
      assert.equal(Date.parse(result.checkedAt), time.deps.now());
      return result.frame;
    }

    await scenario({ a, controls, trace, time, svc, count, query, observe, live });
  } finally { svc.dispose(); }
  time.empty();
}

test('Mantém a observação e o teto global de quatro leitores mesmo durante uma disputa de publicação', async t => {
  await withSubscription(t, async ({ a, controls, trace, time, svc, count, query, observe, live }) => {
    const channel = await observe();
    const { host, pushes } = channel;
    assert.equal(pushes.length, 1);
    live(pushes[0], 101);

    // Reter o corte de cada operação na segunda autorização, antes de qualquer push.
    let releaseFirst, releaseRest;
    const first = new Promise(resolve => { releaseFirst = resolve; });
    const rest = new Promise(resolve => { releaseRest = resolve; });
    let held = 0;
    function hold(c, gate) {
      const initial = c.refreshed.length;
      c.refresh = async ws => {
        if (c.refreshed.length === initial + 2) {
          held++;
          try { await gate; } finally { held--; }
        }
        return structuredClone(ws);
      };
      return c.context();
    }
    trace.length = 0;
    hold(host, first);
    a.generation = 102;
    time.notify();
    await time.advance(100);
    const fifth = caller(a);
    const operations = [
      svc.read(query, hold(caller(a), rest)),
      svc.detail({ ...query, generation: 12, window: { wave: 'W2' } }, hold(caller(a), rest)),
      svc.replay({ ...query, first: 101, through: 101 }, hold(caller(a), rest)),
      svc.read(query, hold(fifth, rest)),
    ];
    try {
      await turn();
      assert.deepEqual([held, count('read')], [4, 4]);
      assert.ok(fifth.refreshed.length < 2);
      assert.equal(pushes.length, 1);
      // A confirmação da assinatura falha e libera exatamente uma vaga.
      controls.stable = false;
      releaseFirst();
      await turn();
      assert.equal(pushes.length, 2);
      refused(pushes[1], ['UNSTABLE']);
      assert.deepEqual([held, count('read'), count('confirm')], [4, 5, 1]);
      assert.ok(fifth.refreshed.length >= 2);
    } finally {
      controls.stable = true;
      releaseFirst();
      releaseRest();
      delete host.refresh;
    }
    for (const reply of await Promise.all(operations)) {
      protect(reply);
      data(reply);
    }
    assert.deepEqual([held, count('confirm')], [0, 5]);

    controls.stable = false;
    try { refused(await svc.read(query, caller(a).context()), ['UNSTABLE']); }
    finally { controls.stable = true; }

    // Sem novo aviso nem nova assinatura, a batida deve recuperar a ponta.
    const lists = host.lists, refreshed = host.refreshed.length;
    trace.length = 0;
    a.generation = 103;
    await time.advance(4900);
    assert.deepEqual(pushes.map(r => r.ok ? r.data.frame.generation : r.code), [101, 'UNSTABLE', 103]);
    const recovered = live(pushes[2], 103);
    assert.ok(host.lists >= lists + 2 && host.refreshed.length >= refreshed + 2);
    assert.ok(count('read') > 0 && count('confirm') > 0);
    const direct = caller(a);
    trace.length = 0;
    assert.deepEqual(live(await svc.read(query, direct.context()), 103), recovered);
    assert.ok(direct.lists >= 2 && direct.refreshed.length >= 2);
    assert.ok(count('read') > 0 && count('confirm') > 0);
    assert.ok(time.watchers.size > 0);
    channel.controller.abort();
    time.notify();
    await time.advance(5000);
    time.empty();
    assert.equal(pushes.length, 3);
    channel.close();

    // Outra assinatura perde o acesso entre a leitura de recuperação e a entrega.
    const revoked = await observe();
    live(revoked.pushes[0], 103);
    a.generation = 104;
    controls.stable = false;
    time.notify();
    await time.advance(100);
    assert.equal(revoked.pushes.length, 2);
    refused(revoked.pushes[1], ['UNSTABLE']);
    controls.stable = true;
    controls.afterRead = () => { revoked.host.rows = []; };
    time.notify();
    await time.advance(100);
    assert.equal(revoked.pushes.length, 3);
    refused(revoked.pushes[2], denied);
    await time.advance(5000);
    time.empty();
    assert.equal(revoked.pushes.length, 3);
    revoked.close();
  });
});

test('Conserva novidades e o limite de replay durante a retomada e recupera o canal após erro transitório', async t => {
  await withSubscription(t, async ({ a, trace, time, svc, count, query, observe, live }) => {
    // C14. O primeiro RPC bem-sucedido encerra o polling do cliente live.
    // Só o canal original pode entregar o próximo quadro.
    for (const end of ['cancelar', 'revogar']) {
      a.generation = 103;
      const stream = await observe();
      const { host, pushes } = stream;
      live(pushes[0], 103);
      const before = host.lists;
      host.onList = async () => {
        delete host.onList;
        throw Object.assign(Error('privado-temporario'), { code: 'UNAVAILABLE' });
      };
      time.notify();
      await time.advance(100);
      assert.equal(pushes.length, 2);
      refused(pushes[1], ['UNAVAILABLE']);
      await time.advance(2000);
      assert.deepEqual([host.lists - before, pushes.length], [1, 2], 'Sem repetição imediata');
      live(await svc.read(query, host.context()), 103);
      assert.equal(pushes.length, 2);

      const lists = host.lists;
      trace.length = 0;
      if (end === 'cancelar') a.generation = 104;
      time.notify();
      await time.advance(100);
      assert.equal(pushes.length, 3, 'A mesma assinatura volta a entregar após o sucesso por RPC');
      live(pushes[2], a.generation);
      assert.ok(host.lists >= lists + 2 && count('read') > 0 && count('confirm') > 0,
        'Reautorizar e reconfirmar inclusive com o mesmo selo');
      if (end === 'cancelar') stream.controller.abort();
      else {
        host.rows = [];
        time.notify();
        await time.advance(100);
        assert.equal(pushes.length, 4);
        refused(pushes[3], denied);
      }
      time.notify();
      await time.advance(5000);
      time.empty();
      assert.equal(pushes.length, end === 'cancelar' ? 3 : 4);
      stream.close();
    }
  });
});
