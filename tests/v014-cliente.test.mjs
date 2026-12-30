import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { setImmediate as turn } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

// O limite observado é ViewProps. As vistas nativas têm prova própria em v014-visual.
async function compile({ sharedLoopBinding = false } = {}) {
  const root = new URL('../plugins/fabrica-monitor/', import.meta.url);
  for (const file of ['index.client.tsx', 'client/Monitor.tsx', 'client/Views.tsx',
    'shared/contract.ts', 'shared/model.ts']) {
    if (!existsSync(new URL(file, root))) assert.fail('Falta plugins/fabrica-monitor/' + file);
  }
  const { build } = createRequire(new URL('package.json', root))('esbuild');
  const { outputFiles } = await build({
    stdin: { resolveDir: fileURLToPath(root), contents: [
      "export { default as start } from './index.client.tsx'",
      "export { Monitor, Badge } from './client/Monitor.tsx'",
      "export * from './shared/contract.ts'",
      "export { freshness } from './shared/model.ts'",
    ].join('\n') },
    bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic',
    plugins: [{ name: 'cliente-local', setup(b) {
      // O runtime Android observado compartilha a variável do laço entre
      // callbacks. Reproduzir só essa condição na entrada, sem mudar o SDK.
      if (sharedLoopBinding) b.onLoad({ filter: /index\.client\.tsx$/ }, ({ path }) => ({
        loader: 'tsx',
        contents: readFileSync(path, 'utf8').replace(/for\s*\(\s*(?:const|let)\s+(\w+)\s+of\b/g, 'for (var $1 of'),
      }));
      b.onResolve({ filter: /^(react(-native)?(\/.*)?|@getpaseo\/plugin\/client(\/.*)?)$/ },
        ({ path }) => ({ path, external: true }));
      b.onResolve({ filter: /\/Views(\.[jt]sx?)?$/ }, () => ({ path: 'views', external: true }));
    } }],
  });
  const load = new Function('module', 'exports', 'require', 'Date', 'setTimeout', 'clearTimeout',
    'setInterval', 'clearInterval', 'fetch', 'performance', outputFiles[0].text);
  return (imports, clock) => {
    const module = { exports: {} };
    load(module, module.exports, key => imports[key] ?? assert.fail('Importação externa ' + key),
      clock.Date, clock.once, clock.cancel, clock.repeat, clock.cancel, () => assert.fail('Rede'),
      { now: () => clock.Date.now() - Date.UTC(2026, 11, 27, 15) });
    for (const key of ['start', 'Monitor', 'Badge']) assert.equal(typeof module.exports[key], 'function', key);
    return module.exports;
  };
}

function clockForTest() {
  let now = Date.UTC(2026, 11, 27, 15), sequence = 0;
  const timers = new Map();
  const add = repeat => (fn, delay, ...args) => {
    const interval = Math.max(1, Number(delay) || 0);
    timers.set(++sequence, { fn: () => fn(...args), due: now + interval, interval, repeat });
    return sequence;
  };
  return {
    Date: class extends Date {
      constructor(...args) { super(...(args.length ? args : [now])); }
      static now() { return now; }
    },
    iso: () => new Date(now).toISOString(), timers,
    once: add(false), repeat: add(true), cancel: id => timers.delete(id),
    async advance(ms, settle) {
      const end = now + ms;
      for (let i = 0; ; i++) {
        assert.ok(i < 5000, 'Ciclo de temporizadores');
        const entry = [...timers].sort((a, b) => a[1].due - b[1].due)[0];
        if (!entry || entry[1].due > end) break;
        const [id, timer] = entry;
        now = timer.due;
        if (timer.repeat) timer.due += timer.interval;
        else timers.delete(id);
        timer.fn();
        await settle();
      }
      now = end;
      await settle();
    },
  };
}

// Memória por montagem, tipo e chave. Uma troca de filho desmonta seus efeitos.
function renderer(observe) {
  let slots, index, dirty, effects, current;
  const mounted = new Map();
  const jsx = (type, props, key) => ({ type, props: props ?? {}, key });
  const slot = init => slots[index++] ??= init();
  const changed = (a, b) => !a || !b || a.length !== b.length || b.some((v, i) => !Object.is(a[i], v));
  function useReducer(reduce, value, init = x => x) {
    const cell = slot(() => {
      const c = { value: init(value), dispatch(action) {
        const next = c.reduce(c.value, action);
        if (!Object.is(next, c.value)) dirty = true;
        c.value = next;
      } };
      return c;
    });
    cell.reduce = reduce;
    return [cell.value, cell.dispatch];
  }
  function useMemo(fn, deps) {
    const c = slot(() => ({}));
    if (changed(c.deps, deps)) Object.assign(c, { deps, value: fn() });
    return c.value;
  }
  function useEffect(fn, deps) {
    const c = slot(() => ({}));
    if (changed(c.deps, deps)) {
      c.deps = deps;
      effects.push(() => { c.cleanup?.(); c.cleanup = fn(); });
    }
  }
  const react = {
    jsx, jsxs: jsx, Fragment: 'Fragment', createElement: (t, p, ...children) => jsx(t, { ...p, children }, p?.key),
    memo: fn => fn, useReducer, useMemo, useCallback: (fn, deps) => useMemo(() => fn, deps),
    useRef: value => slot(() => ({ current: value })), useEffect, useLayoutEffect: useEffect,
    useState: value => useReducer((v, a) => typeof a === 'function' ? a(v) : a, value,
      v => typeof v === 'function' ? v() : v),
    useSyncExternalStore(subscribe, read) {
      useEffect(() => subscribe(() => { dirty = true; observe?.(read()); }), [subscribe]);
      return read();
    },
  };
  function render(Component, props) {
    current = { Component, props, nodes: [] };
    dirty = false;
    effects = [];
    const visited = new Set();
    function walk(el, path) {
      if (Array.isArray(el)) return el.forEach((e, i) => walk(e, path + '/' + i));
      if (!el || typeof el !== 'object') return;
      const { type, props, key } = el;
      assert.ok(type, 'Componente do cliente definido');
      if (typeof type === 'function') {
        const id = path + ':' + type.name + ':' + (key ?? '');
        visited.add(id);
        if (!mounted.has(id)) mounted.set(id, []);
        slots = mounted.get(id);
        index = 0;
        const result = type(props);
        assert.equal(index, slots.length, 'Hooks incondicionais em ' + type.name);
        walk(result, id);
      } else {
        current.nodes.push({ type, props });
        walk(props.children, path + '/' + type);
      }
    }
    if (Component) walk(jsx(Component, props), 'root');
    for (const [key, cells] of mounted) if (!visited.has(key)) {
      for (const cell of cells) cell.cleanup?.();
      mounted.delete(key);
    }
    for (const run of effects) run();
  }
  async function settle() {
    for (let i = 0; i < 60; i++) {
      await turn();
      if (!dirty) return;
      render(current.Component, current.props);
    }
    assert.fail('Renderização não estabilizou');
  }
  return { react, render, settle, get props() { return current.props; },
    node: type => current.nodes.find(n => n.type === type)?.props };
}

const ref = n => Buffer.alloc(32, n).toString('base64url');
const A = { project: ref(1), run: ref(2), edition: ref(3) };
const B = { ...A, run: ref(4) };
const at = n => new Date(Date.UTC(2026, 11, 27, 14) + n * 1000).toISOString();
const point = (generation, position = 0) => ({ generation, position });
function row(target, generation = 101) {
  return { target, generation, at: at(generation), projectName: 'Atlas', summary: {
    alias: target.run === A.run ? 'D1' : 'D2', kind: 'real', opened: at(0),
    phase: 'implementation', outcome: 'open', group: 'normal', impact: 0, waitingSince: null,
    next: { verb: 'next', role: 'coordinator', slice: null, reason: null, point: null },
    reasons: [], coverage: 'full',
  } };
}
function frame(target, generation) {
  const { summary, at: stamp } = row(target, generation);
  return { generation, summary, at: stamp, route: ['implementation'], stages: ['GREEN'],
    capacity: 2, occupied: 1, active: 1, remaining: 2, integrated: 0, total: 1, gaps: [],
    waves: [{ key: 'W2', stage: 'GREEN', slices: ['B'], integrated: false, point: point(1) }],
    slices: [{ key: 'B', dependsOn: [], state: 'active', impact: 0, jobs: ['J1'],
      reason: null, stages: ['GREEN'], point: null }],
    jobs: [{ key: 'J1', slice: 'B', stage: 'GREEN', role: 'developer', provider: 'codex',
      attempt: 1, wave: 'W2', state: 'active', previous: null, reason: null, reserved: at(0),
      started: at(1), ended: null, proof: 'pending', point: point(1) }] };
}
const ok = data => ({ version: 1, ok: true, data });
const failure = code => ({ version: 1, ok: false, code });
const cursor = first => ref(50 + Math.floor(first / 50));
const host = id => ({ id, label: 'Mesma máquina' });
const move = (patch, push = false) => ({ type: 'move', patch, push });
const jump = (generation, position = 0) => ({ type: 'jump', point: point(generation, position) });
const choose = target => ({ type: 'choose', target });
const inspect = { type: 'inspect', job: 'J1', slice: 'B' };

function client(load, rows, observe) {
  const clock = clockForTest(), ui = renderer(observe), { react, settle } = ui;
  const channels = new Set(), listeners = new Set(), observers = new Set();
  const registered = new Map(), headers = new Map(), layouts = new Map();
  const calls = [], routes = [], opens = [], screens = [], problems = [];
  const data = { rows, workspaces: ['w', 'dest'], head: rows[0]?.generation ?? 101, status: 'live' };
  const override = {};
  const requests = name => calls.filter(c => c.name === name).map(c => c.input);
  const live = (target, generation) => ({ target, frame: frame(target, generation),
    checkedAt: clock.iso(), estimate: null });
  const replies = {
    portfolio: () => failure('INCOMPATIBLE'),
    catalog: () => ok({ rows: data.rows, cursor: null, partial: false, unavailable: 0, checkedAt: clock.iso() }),
    read: ({ target }) => ok(live(target, data.head)),
    detail: ({ target, generation }) => ok({ live: live(target, generation), balance: null,
      timing: { spans: [], elapsedMs: null, unionMs: null, effortMs: null, longest: [], open: [],
        coverage: 'full', gaps: [] }, impact: { predecessors: [], successors: [], missing: [], pending: [] } }),
    events: ({ target, through }) => ok({ target, through, events: [], cursor: null, coverage: 'full' }),
    navigate: ({ job }) => ok(job ? { kind: 'agent', agentId: 'sessao-transitoria' }
      : { kind: 'workspace', workspaceId: 'dest' }),
    replay({ target, through, first, prefix }) {
      return ok({ target, through, first, prefix: ref(22), checkedAt: clock.iso(), coverage: 'full',
        reused: prefix !== undefined, cursor: first + 49 < through ? cursor(first) : null,
        frames: prefix ? [] : Array.from({ length: Math.min(50, through - first + 1) },
          (_, i) => frame(target, first + i)) });
    },
  };
  function hold(name) {
    let release;
    const result = new Promise(resolve => { release = resolve; });
    override[name] = () => result;
    return value => { delete override[name]; release(value); };
  }
  // Falhas do adaptador não podem virar um erro de leitura capturado pelo cliente.
  async function rpc(contract, input) {
    const name = contract.name.slice('monitor.'.length);
    calls.push({ name, input: structuredClone(input), time: clock.Date.now() });
    try {
      assert.equal(contract, api['monitor' + name[0].toUpperCase() + name.slice(1)]);
      contract.input.parse(input);
      const reply = await (override[name] ?? replies[name])(input);
      return contract.output.parse(reply);
    } catch (error) { problems.push(error); throw error; }
  }
  function workspaceLayout(workspaceId) {
    if (!layouts.has(workspaceId)) layouts.set(workspaceId, {
      workspaceId, open(target, options) {
        opens.push({ workspaceId, target, options });
        return { tabId: 'tab', paneId: 'main' };
      },
      get: () => ({ focusedTabId: 'tab', focusedPaneId: 'main', panes: [
        { id: 'main', kind: 'main', activeTabId: 'tab', tabIds: ['tab'] }],
        tabs: [{ id: 'tab', paneId: 'main', panelId: 'fabrica-monitor/fabrica', params: {},
          locations: ['main'], title: 'Fábrica', modified: false }], explorer: { visible: false } }),
      subscribe: () => () => {},
    });
    return layouts.get(workspaceId);
  }
  let subscriptions = 0;
  const sdk = {
    useRpc: contract => react.useCallback(input => rpc(contract, input), [contract]),
    useSubscription(contract, input, callback) {
      assert.equal(contract, api.monitorWatch);
      contract.input.parse(input);
      const handler = react.useRef(callback);
      handler.current = callback;
      react.useEffect(() => {
        subscriptions++;
        const channel = { input, push: event => handler.current(contract.event.parse(event)) };
        channels.add(channel);
        return () => channels.delete(channel);
      }, [contract, input.version, input.target]);
      return react.useMemo(() => data.status === 'error'
        ? { status: 'error', error: new Error('falha-sintetica') } : { status: data.status }, [data.status]);
    },
    useWorkspaceLayout(id, selector) {
      const layout = workspaceLayout(id);
      return selector ? selector(layout.get()) : layout;
    },
    useHosts: () => [{ serverId: 'h1', label: host('h1').label, status: 'online' }],
  };
  const AppState = { currentState: 'active', addEventListener(event, fn) {
    const listener = { event, fn };
    listeners.add(listener);
    return { remove: () => listeners.delete(listener) };
  } };
  const api = load({
    react, 'react/jsx-runtime': react, views: { Views: 'Views' },
    'react-native': { AppState, View: 'View', Text: 'Text', Platform: { OS: 'android' } },
    '@getpaseo/plugin/client': sdk, '@getpaseo/plugin/client/ui': { WorkspaceRowBadge: 'WorkspaceRowBadge' },
  }, clock);
  function snapshot() {
    return { requestId: 'lista', entries: data.workspaces.map(id => ({
      id, name: 'Atlas', projectDisplayName: 'Atlas', projectId: 'p-' + id,
      workspaceDirectory: '/exemplo/' + id, projectRootPath: '/exemplo/' + id,
      workspaceKind: 'directory', projectKind: 'directory', activityAt: null, status: 'running',
    })), pageInfo: { hasMore: false, prevCursor: null, nextCursor: null } };
  }
  let owned = 0;
  const context = {
    rpc, workspaceLayout, openScreen: input => screens.push(input),
    paseo: { workspaces: { async list(options) {
      const result = snapshot();
      if (!options?.subscribe) return result;
      const value = { ...result, subscriptionId: 'lista' };
      owned++;
      return { ...value, subscription: { subscriptionId: 'lista', ready: Promise.resolve(value),
        subscribe(o) { observers.add(o); return () => observers.delete(o); },
        async release() { owned--; },
      } };
    } } },
    addHeaderButton(item) {
      const id = item.workspaceId;
      if (headers.has(id)) problems.push(Error('Cabeçalho duplicado'));
      headers.set(id, item);
      return { update(patch) { Object.assign(item.button, patch); }, remove() { headers.delete(id); } };
    },
  };
  for (const key of ['WorkspacePanel', 'Screen', 'WorkspaceRowBadgeItem', 'CommandCenterItem']) {
    context['add' + key] = item => {
      assert.ok(!registered.has(key), 'Uma contribuição de ' + key);
      registered.set(key, item);
      return () => { registered.delete(key); };
    };
  }
  const dispose = api.start(context);
  assert.equal(typeof dispose, 'function');
  const navigation = { openAgent: args => routes.push(args), openWorkspace: args => routes.push(args) };
  function mount(kind = 'WorkspacePanel', patch = {}) {
    const base = { host: host('h1'), theme: { colors: { foreground: '#111111' } },
      layout: { compact: false, platform: 'android' } };
    const surface = { navigation, params: Object.freeze({}), openScreen: context.openScreen };
    const panel = { ...surface, context: 'workspace', workspaceId: 'w', revision: 0,
      tab: { id: 'tab', state: null, setState: () => problems.push(Error('Persistência indevida')), setModified() {} } };
    const props = kind === 'WorkspacePanel' ? panel : kind === 'Screen' ? surface : { workspaceId: 'w' };
    const Component = registered.get(kind)?.Component;
    assert.ok(Component, kind);
    if (data.component) ui.render(null, {});
    ui.render(Component, { ...base, ...props, ...patch });
    data.component = Component;
    return settle();
  }
  const view = () => {
    const p = ui.node('Views');
    assert.ok(p, 'Monitor entrega o estado às vistas');
    assert.doesNotMatch(JSON.stringify(p), /sessao-transitoria|falha-sintetica/);
    return p;
  };
  const state = () => view().state;
  const channel = () => {
    assert.equal(channels.size, 1, 'Uma assinatura visível');
    return [...channels][0];
  };
  return { api, clock, data, registered, headers, requests, replies, override, hold, live, routes,
    opens, screens, calls, context, mount, view, state, channel, channels, settle,
    get subscriptions() { return subscriptions; },
    badge: () => ui.node('WorkspaceRowBadge'),
    async render(patch = {}) { ui.render(data.component, { ...ui.props, ...patch }); await settle(); },
    async send(intent) { view().dispatch(typeof intent === 'string' ? { type: intent } : intent); await settle(); },
    async push(reply) { channel().push(reply); await settle(); },
    async app(value) {
      AppState.currentState = value;
      for (const l of [...listeners]) if (l.event === 'change') l.fn(value);
      await settle();
    },
    async reconcile(ids) {
      data.workspaces = ids;
      for (const o of [...observers]) o.snapshot({ ...snapshot(), subscriptionId: 'lista' });
      await settle();
      if (headers.has('w')) await clock.advance(60000, settle);
    },
    tick: ms => clock.advance(ms, settle),
    async close() {
      ui.render(null, {});
      await settle();
      assert.equal(channels.size, 0);
      assert.equal(listeners.size, 0);
      dispose();
      await settle();
      assert.deepEqual([registered.size, headers.size, observers.size, owned, clock.timers.size], [0, 0, 0, 0, 0]);
      if (problems.length) throw problems[0];
    },
  };
}

async function contributions(load) {
  const c = client(load, []);
  await c.settle();
  const panel = c.registered.get('WorkspacePanel'), screen = c.registered.get('Screen');
  const command = c.registered.get('CommandCenterItem'), badge = c.registered.get('WorkspaceRowBadgeItem');
  assert.equal(c.registered.size, 4);
  assert.deepEqual([panel.id, panel.title, panel.params, panel.identity],
    ['fabrica', 'Fábrica', undefined, undefined]);
  assert.deepEqual([screen.id, screen.title], ['projetos', 'Todos os projetos']);
  assert.deepEqual([command.id, command.context, badge.id], ['abrir-fabrica', 'workspace', 'fabrica-status']);
  assert.ok(panel.icon && command.icon && command.title && badge.icon && badge.title);
  assert.deepEqual([...c.headers.keys()].sort(), ['dest', 'w']);
  const h = c.headers.get('w');
  assert.ok(h.button.icon && h.button.title);
  assert.deepEqual([h.id, h.button.behavior.kind], ['fabrica', 'action']);
  await h.button.behavior.onPress();
  await command.onSelect({ ...c.context, context: 'workspace', workspace: { id: 'w' },
    workspaceLayout: c.context.workspaceLayout('w') });
  assert.deepEqual(c.opens.map(o => [o.workspaceId, o.target]), Array(2).fill(['w', { panelId: 'fabrica' }]));
  assert.ok(c.opens.every(o => o.options?.intent !== 'new'));
  await c.reconcile(['dest', 'novo']);
  assert.deepEqual([...c.headers.keys()].sort(), ['dest', 'novo']);
  await c.close();

  const empty = client(load, []);
  await empty.mount();
  assert.deepEqual(empty.requests('catalog')[0], { version: 1, workspaceId: 'w', filter: 'all' });
  assert.deepEqual([empty.view().error, empty.view().busy, empty.state().target], [null, false, null]);
  assert.deepEqual(empty.view().rows, []);
  assert.equal(empty.subscriptions, 0);
  await empty.send('all');
  assert.deepEqual(empty.screens, [{ screenId: 'projetos' }]);
  await empty.close();

  const many = client(load, [row(A), row(B)]);
  await many.mount();
  assert.equal(many.state().target, null);
  assert.equal(many.view().rows.length, 2);
  assert.equal(many.subscriptions, 0);
  await many.send(choose(B));
  assert.deepEqual(many.channel().input, { version: 1, target: B });
  assert.deepEqual(many.state().shown.target, B);
  const origin = { view: 'agents', search: 'Atlas', filters: { slice: 'B' }, scroll: 84, focus: 'J1' };
  await many.send(move(origin, true));
  const before = structuredClone(many.state().location);
  await many.send(inspect);
  assert.equal(many.state().location.detail, true);
  assert.equal(many.state().location.job, 'J1');
  assert.deepEqual(many.view().detail.live.target, B);
  assert.equal(many.requests('navigate').length, 0);
  await many.send('openAgent');
  assert.deepEqual(many.requests('navigate'), [{ version: 1, target: B, generation: 101, job: 'J1', gesture: true }]);
  assert.deepEqual(many.routes, [{ agentId: 'sessao-transitoria', serverId: 'h1' }]);
  await many.send('back');
  assert.deepEqual(many.state().location, before);
  const theme = { colors: { foreground: '#ffffff' } };
  await many.render({ theme, layout: { compact: true, platform: 'android' }, revision: 1 });
  assert.equal(many.view().compact, true);
  assert.deepEqual(many.view().theme, theme);
  await many.push(ok(many.live(B, 104)));
  await many.push(ok(many.live(B, 104)));
  await many.push(ok(many.live(B, 102)));
  assert.equal(many.state().shown.frame.generation, 104);
  assert.equal(many.state().shown.frame.jobs.length, 1);
  assert.deepEqual(many.state().target, B);
  assert.deepEqual(many.state().location, before);
  assert.equal(many.subscriptions, 1, 'Entradas estáveis após rotação e geração');
  assert.ok(many.requests('events').some(q => q.after <= 101 && q.through === 104), 'Recupera o intervalo perdido');
  await many.send(move({ view: 'time', window: { wave: 'W2' } }, true));
  const detail = many.requests('detail').at(-1);
  assert.deepEqual([detail.generation, detail.window], [104, { wave: 'W2' }]);
  await many.send(move({ view: 'catalog', detail: false, scroll: 0 }, true));
  assert.equal(many.channels.size, 0, 'Catálogo não observa a seleção oculta');
  await many.send('back');
  assert.equal(many.state().location.view, 'time');
  assert.deepEqual(many.state().target, B);
  await many.close();
}

test('Cabeçalho Android abre o projeto do toque mesmo com variável de laço compartilhada', async () => {
  const c = client(await compile({ sharedLoopBinding: true }), []);
  await c.settle();
  const press = id => c.headers.get(id).button.behavior.onPress;
  const first = press('w');
  await first();
  await press('dest')();
  assert.deepEqual(c.opens.map(o => o.workspaceId), ['w', 'dest']);
  await c.reconcile(['dest', 'outro']);
  await c.reconcile(['dest', 'outro', 'w']);
  await first();
  await press('outro')();
  await press('w')();
  assert.deepEqual(c.opens.map(o => o.workspaceId), ['w', 'dest', 'outro', 'w']);
  assert.ok(c.opens.every(o => o.target.panelId === 'fabrica' && o.options?.intent !== 'new'));
  await c.close();
});

async function navigationAndIsolation(load) {
  const global = client(load, [row(A), row(B)]);
  await global.mount('Screen');
  assert.deepEqual(global.requests('catalog')[0], { version: 1, filter: 'all' });
  assert.equal(global.state().target, null);
  assert.equal(global.subscriptions, 0);
  const release = global.hold('navigate');
  await global.send(choose(B));
  assert.deepEqual(global.requests('navigate'), [{ version: 1, target: B, generation: 101, gesture: true }]);
  assert.deepEqual([global.opens, global.routes], [[], []]);
  release(ok({ kind: 'workspace', workspaceId: 'dest' }));
  await global.settle();
  assert.deepEqual(global.opens.map(o => [o.workspaceId, o.target]), [['dest', { panelId: 'fabrica' }]]);
  assert.deepEqual(global.routes, [{ workspaceId: 'dest', serverId: 'h1' }]);
  await global.mount('WorkspacePanel', { workspaceId: 'dest' });
  assert.deepEqual(global.state().shown.target, B, 'Seleção entregue ao painel mesmo com várias ativas');
  await global.close();

  const noNav = client(load, [row(A)]);
  await noNav.mount('WorkspacePanel', { navigation: undefined });
  await noNav.send(inspect);
  await noNav.send('openAgent');
  assert.ok(['UNLINKED', 'UNAVAILABLE', 'INCOMPATIBLE'].includes(noNav.view().error));
  assert.equal(noNav.routes.length, 0);
  await noNav.close();

  const c = client(load, [row(A)]);
  await c.mount('WorkspacePanel', { host: host('') });
  assert.ok(!c.state().host);
  assert.equal(c.calls.length, 0);
  await c.render({ host: host('h1') });
  assert.deepEqual(c.state().shown.target, A);
  await c.send(inspect);
  const agent = c.hold('navigate');
  await c.send('openAgent');
  assert.equal(c.requests('navigate').length, 1);
  const page = c.hold('replay');
  await c.send('back');
  await c.send(jump(19));
  assert.equal(c.requests('replay').length, 1);
  const catalog = c.hold('catalog');
  await c.render({ host: host('h2') });
  assert.equal(c.state().shown, null);
  assert.equal(c.channels.size, 0);
  assert.deepEqual(c.view().rows, []);
  assert.equal(c.view().detail, null);
  catalog(ok({ rows: [row(A, 7)], checkedAt: c.clock.iso(), cursor: null, partial: false, unavailable: 0 }));
  c.data.head = 7;
  await c.settle();
  assert.equal(c.state().host, 'h2');
  assert.equal(c.state().shown.frame.generation, 7);
  agent(ok({ kind: 'agent', agentId: 'sessao-transitoria' }));
  page(c.replies.replay(c.requests('replay')[0]));
  await c.settle();
  assert.deepEqual(c.routes, []);
  assert.equal(c.state().shown.frame.generation, 7);
  assert.equal(c.state().location.job, null);
  assert.equal(c.state().seen, null);
  await c.push(failure('DENIED'));
  assert.equal(c.channels.size, 0);
  assert.equal(c.view().error, 'DENIED');
  assert.deepEqual(c.view().rows, []);
  assert.deepEqual(c.view().events, []);
  assert.deepEqual([c.state().target, c.state().latest, c.state().shown, c.view().detail], [null, null, null, null]);
  await c.close();

  const late = client(load, [row(A)]);
  const answer = late.hold('catalog');
  await late.mount('Screen');
  assert.equal(late.requests('catalog').length, 1);
  delete late.override.catalog;
  late.data.rows = [row(B)];
  await late.render({ host: host('h2') });
  answer(ok({ rows: [row(A)], checkedAt: late.clock.iso(), cursor: null, partial: false, unavailable: 0 }));
  await late.settle();
  assert.deepEqual(late.view().rows.map(r => r.target), [B]);
  assert.equal(late.state().target, null);
  const denied = late.hold('navigate');
  await late.send(choose(B));
  assert.equal(late.requests('navigate').length, 1);
  late.data.rows = [];
  await late.render({ host: host('h1') });
  denied(ok({ kind: 'workspace', workspaceId: 'dest' }));
  await late.settle();
  assert.deepEqual([late.opens, late.routes], [[], []]);
  await late.close();
}

async function visibility(load) {
  const kind = 'WorkspaceRowBadgeItem';
  const badge = client(load, [row(A)]);
  const done = badge.hold('catalog');
  await badge.mount(kind);
  assert.equal(badge.badge(), undefined);
  assert.equal(badge.requests('catalog')[0].workspaceId, 'w');
  done(badge.replies.catalog());
  await badge.settle();
  assert.ok(badge.badge());
  await badge.tick(15000);
  assert.equal(badge.badge(), undefined);
  assert.equal(badge.requests('catalog').length, 1);
  assert.equal(badge.subscriptions, 0);
  await badge.close();

  const ambiguous = client(load, [row(A), row(B)]);
  await ambiguous.mount(kind);
  assert.equal(ambiguous.badge(), undefined);
  ambiguous.data.rows = [row(A)];
  await ambiguous.render({ host: host('h2') });
  assert.ok(ambiguous.badge());
  const wait = ambiguous.hold('catalog');
  await ambiguous.render({ host: host('h1') });
  assert.equal(ambiguous.badge(), undefined);
  wait(failure('DENIED'));
  await ambiguous.settle();
  assert.equal(ambiguous.badge(), undefined);
  assert.equal(ambiguous.subscriptions, 0);
  await ambiguous.close();

  for (const status of ['error', 'closed']) {
    const c = client(load, [row(A)]);
    await c.mount();
    assert.equal(c.state().shown.frame.generation, 101);
    const initial = c.requests('read').length;
    assert.ok(initial > 0);
    const resume = c.hold('read');
    c.data.status = status;
    await c.render();
    assert.equal(c.state().connected, false);
    await c.tick(1999);
    assert.equal(c.requests('read').length, initial);
    await c.tick(1);
    assert.equal(c.requests('read').length, initial + 1);
    await c.tick(6000);
    assert.equal(c.requests('read').length, initial + 1, 'Sem consulta concorrente');
    resume(ok(c.live(A, 102)));
    await c.settle();
    assert.equal(c.state().shown.frame.generation, 102);
    await c.app('background');
    const count = c.calls.length;
    assert.equal(c.channels.size, 0);
    await c.tick(120000);
    assert.equal(c.calls.length, count);
    c.data.status = 'live';
    c.data.head = 105;
    await c.app('active');
    assert.ok(c.requests('read').length > initial + 1);
    assert.equal(c.state().shown.frame.generation, 105);
    assert.deepEqual(c.channel().input.target, A);
    await c.close();
  }
}

async function historyAndWindow(load) {
  const c = client(load, [row(A)]);
  const facts = Array.from({ length: 51 }, (_, i) => ({
    point: point(25, i), at: at(25), type: i === 0 ? 'failure' : i === 50 ? 'resolved' : 'phase',
    slice: 'B', job: null, reason: null, related: i === 50 ? point(25) : null,
  }));
  c.override.events = ({ target, through, cursor }) => ok({ target, through,
    events: cursor ? facts.slice(50) : facts.slice(0, 50), cursor: cursor ? null : ref(40), coverage: 'full' });
  await c.mount();
  await c.send(move({ view: 'changes' }, true));
  assert.equal(c.view().events.length, 50);
  assert.equal(c.view().partial, true);
  await c.send('more');
  assert.equal(c.requests('events').at(-1).cursor, ref(40));
  assert.deepEqual(c.view().events, facts);
  assert.equal(c.state().seen, null);
  await c.send({ type: 'seen', complete: true });
  assert.equal(c.state().seen, 101);
  await c.close();

  const report = client(load, [row(A)]);
  await report.mount();
  const end = report.live(A, 102);
  const f = end.frame;
  const selected = point(9, 3), integrated = point(24, 4);
  const minute = m => at(m * 60);
  Object.assign(f.summary, { phase: 'closed', outcome: 'delivered', group: 'closed' });
  Object.assign(f, { at: minute(41), integrated: 3, total: 3, occupied: 0, active: 0 });
  Object.assign(f.jobs[0], { state: 'completed', ended: minute(24) });
  Object.assign(f.waves[0], { point: selected, integrated: true, slices: ['B', 'C'] });
  f.slices[0].state = 'integrated';
  f.slices.push({ ...f.slices[0], key: 'C', jobs: [] },
    { ...f.slices[0], key: 'D', jobs: [], dependsOn: ['B', 'C'] });
  const window = { wave: 'W2', from: minute(9), to: minute(24), selected, integrated, coverage: 'full', gaps: [] };
  const dependency = { kind: 'dependency', slice: 'D', job: null, start: window.from, end: window.to,
    from: point(3), to: integrated, ms: 900000, leftClipped: true, rightClipped: false, coverage: 'partial' };
  const human = { ...dependency, kind: 'human', slice: null, start: minute(12), end: minute(14),
    from: point(12), to: point(14), ms: 120000, leftClipped: false, coverage: 'full' };
  const longest = [dependency, human];
  report.override.detail = () => ok({ live: end, impact: null,
    timing: { spans: longest, elapsedMs: 900000, unionMs: null, effortMs: null, longest, open: [],
      coverage: 'partial', gaps: [] },
    balance: { waves: [{ window, longest, open: [], coverage: 'partial' }], outcome: 'delivered',
      receipt: point(41), decisions: [], corrections: [], longest, question: 'dependency', coverage: 'partial' } });
  await report.push(ok(end));
  await report.send(move({ view: 'balance', window: { wave: 'W2' } }, true));
  const q = report.requests('detail').at(-1);
  assert.deepEqual([q.target, q.generation, q.window], [A, 102, { wave: 'W2' }]);
  assert.deepEqual(report.view().detail.timing.spans, longest);
  assert.deepEqual(report.view().detail.balance.waves[0].window, window);
  await report.close();
}

async function replay(load) {
  const c = client(load, [row(A)]);
  await c.mount();
  await c.send(jump(49, 3));
  const pages = () => c.requests('replay');
  const generation = () => c.state().shown.frame.generation;
  assert.equal(generation(), 49);
  assert.equal(c.state().mode, 'replay');
  assert.match(c.state().location.focus, /49\.3$/);
  assert.equal(c.state().shown.estimate, null);
  const count = c.calls.length;
  await c.send('next');
  assert.equal(generation(), 50);
  await c.send('previous');
  assert.equal(generation(), 49);
  await c.send({ type: 'rate', rate: 2 });
  assert.equal(c.state().rate, 2);
  await c.send('next');
  assert.equal(c.calls.length, count, 'Sem RPC por quadro na página');
  await c.send('next');
  assert.equal(generation(), 51);
  await c.send(jump(100));
  await c.send('next');
  assert.equal(generation(), 101);
  await c.send(jump(50));
  assert.equal(generation(), 50);
  assert.deepEqual(pages(), [
    { version: 1, target: A, first: 1, through: 101 },
    { version: 1, target: A, first: 51, through: 101, cursor: cursor(1) },
    { version: 1, target: A, first: 101, through: 101, cursor: cursor(51) },
  ]);
  assert.equal(c.requests('detail').length, 0);
  await c.push(ok(c.live(A, 102)));
  assert.equal(generation(), 50);
  assert.equal(c.state().latest.frame.generation, 102);
  await c.send('previous');
  assert.equal(generation(), 49);
  assert.equal(pages().length, 4);
  assert.deepEqual([pages()[3].first, pages()[3].through, pages()[3].prefix], [1, 101, ref(22)]);
  await c.send('next');
  assert.equal(pages().length, 4);
  await c.send('now');
  assert.equal(generation(), 102);
  await c.close();

  // Nove páginas. Revisitar a primeira faz da segunda a menos usada.
  const lru = client(load, [row(A, 451)]);
  await lru.mount();
  for (const first of [1, 51, 101, 151, 201, 251, 301, 351, 1, 401, 1, 51]) {
    await lru.send(jump(first));
    assert.equal(lru.state().shown.frame.generation, first);
  }
  assert.deepEqual(lru.requests('replay').map(q => q.first), [1, 51, 101, 151, 201, 251, 301, 351, 401, 51]);
  assert.equal(lru.requests('replay').at(-1).prefix, undefined);
  await lru.close();

  for (const reason of ['suspend', 'stale']) {
    const suspended = client(load, [row(A)]);
    await suspended.mount();
    await suspended.send(jump(12));
    const reads = suspended.requests('read').length;
    if (reason === 'suspend') {
      await suspended.app('background');
      assert.equal(suspended.channels.size, 0);
      await suspended.tick(120000);
      await suspended.app('active');
    } else {
      await suspended.tick(15000);
      assert.equal(suspended.api.freshness(suspended.state(), suspended.view().now), 'stale');
      await suspended.send('refresh');
    }
    assert.ok(suspended.requests('read').length > reads);
    await suspended.send(jump(13));
    assert.equal(suspended.state().shown.frame.generation, 13);
    assert.equal(suspended.requests('replay').length, 2);
    assert.equal(suspended.requests('replay')[1].prefix, undefined);
    await suspended.close();
  }

  const changed = client(load, [row(A)]);
  await changed.mount();
  await changed.send(move({ focus: 'J1', job: 'J1' }));
  await changed.send(jump(12));
  const replacement = { ...A, edition: ref(31) };
  changed.data.rows = [row(replacement)];
  await changed.push(failure('EXPIRED'));
  assert.equal(changed.state().shown, null);
  assert.equal(changed.state().location.job, null);
  assert.equal(changed.state().seen, null);
  await changed.send('refresh');
  if (!changed.state().target) await changed.send(choose(replacement));
  assert.deepEqual(changed.state().shown.target, replacement);
  await changed.send(jump(13));
  const requests = changed.requests('replay');
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[1].target, replacement);
  assert.equal(requests[1].prefix, undefined);
  await changed.close();

  for (const reason of ['prefix', 'cursor']) {
    const invalid = client(load, [row(A)]);
    await invalid.mount();
    await invalid.send(jump(50));
    invalid.override.replay = q => reason === 'cursor' ? failure('EXPIRED')
      : ok({ ...invalid.replies.replay(q).data, prefix: ref(24) });
    await invalid.send('next');
    assert.equal(invalid.view().error, 'EXPIRED');
    assert.notEqual(invalid.state().shown?.frame.generation, 51);
    assert.equal(invalid.state().playing, false);
    await invalid.close();
  }
}

test('Integra painel, tela global, selo e navegação no Paseo sem misturar hosts ou perder seleção', async () => {
  const load = await compile();
  await contributions(load);
  await navigationAndIsolation(load);
  await visibility(load);
  await historyAndWindow(load);
  await replay(load);
});

async function retryVisibleReads(load) {
  for (const origin of ['UNSTABLE', 'UNAVAILABLE', 'initial']) {
    const c = client(load, [row(A)]);
    if (origin === 'initial') c.override.read = () => failure('UNAVAILABLE');
    await c.mount();
    if (origin === 'initial') assert.equal(c.state().latest, null);
    else await c.push(failure(origin));
    assert.equal(c.data.status, 'live');
    assert.equal(c.state().connected, false);
    const reads = () => c.requests('read').length;
    assert.equal(reads(), 1);
    c.override.read = () => failure('UNSTABLE');
    await c.tick(1999);
    assert.equal(reads(), 1);
    await c.tick(1);
    assert.equal(reads(), 2, origin + ' com hook live exige nova leitura em 2 s');
    const resume = c.hold('read');
    await c.tick(1999);
    assert.equal(reads(), 2);
    await c.tick(1);
    assert.equal(reads(), 3);
    await c.tick(6000);
    assert.equal(reads(), 3, 'Uma única tentativa válida por vez');
    resume(ok(c.live(A, 103)));
    await c.settle();
    assert.equal(c.state().shown?.frame.generation, 103);
    assert.equal(c.api.freshness(c.state(), c.view().now), 'live');
    await c.push(ok(c.live(A, 104)));
    assert.equal(c.state().shown?.frame.generation, 104);
    await c.close();
  }

  // Sem confirmação inicial, o prazo de 15 s pertence à própria tentativa.
  const c = client(load, [row(A)]);
  c.data.status = 'closed';
  c.override.read = () => failure('UNAVAILABLE');
  await c.mount();
  const late = c.hold('read');
  await c.tick(2000);
  assert.equal(c.requests('read').length, 2);
  delete c.override.read;
  c.data.head = 103;
  await c.tick(14999);
  assert.equal(c.requests('read').length, 2);
  await c.tick(2001);
  assert.equal(c.state().shown?.frame.generation, 103, 'Polling retido não ocupa a vaga para sempre');
  const confirmed = c.state().confirmed;
  late(ok(c.live(A, 111)));
  await c.settle();
  assert.deepEqual([c.state().shown?.frame.generation, c.state().confirmed], [103, confirmed]);
  await c.close();
}

async function expirePendingGestures(load) {
  for (const operation of ['read', 'detail', 'navigate']) {
    const c = client(load, [row(A)]);
    await c.mount();
    if (operation === 'navigate') await c.send(inspect);
    await c.tick(14999);
    const late = c.hold(operation);
    const count = c.requests(operation).length;
    await c.send(operation === 'read' ? 'refresh' : operation === 'detail' ? inspect : 'openAgent');
    assert.equal(c.requests(operation).length, count + 1);
    assert.equal(c.view().busy, true);
    await c.tick(1);
    assert.notEqual(c.api.freshness(c.state(), c.view().now), 'live');
    // Uma nova batida da mesma geração não pode revalidar o gesto vencido.
    if (operation !== 'read') await c.push(ok(c.live(A, 101)));
    late(operation === 'read' ? ok(c.live(A, 111)) : c.replies[operation](c.requests(operation).at(-1)));
    await c.settle();
    if (operation === 'read') {
      assert.notEqual(c.api.freshness(c.state(), c.view().now), 'live');
      assert.notEqual(c.state().latest?.frame.generation, 111);
      c.data.head = 103;
      await c.send('refresh');
      assert.equal(c.state().shown?.frame.generation, 103);
    } else if (operation === 'detail') {
      assert.equal(c.view().detail, null);
      assert.equal(c.state().location.detail, false);
    } else assert.deepEqual(c.routes, []);
    await c.close();
  }

  const global = client(load, [row(A)]);
  await global.mount('Screen');
  const answer = global.hold('navigate');
  await global.send(choose(A));
  assert.equal(global.requests('navigate').length, 1);
  await global.tick(15000);
  answer(ok({ kind: 'workspace', workspaceId: 'dest' }));
  await global.settle();
  assert.deepEqual([global.opens, global.routes], [[], []]);
  await global.close();
}

async function restoreReplayByTarget(load) {
  const list = move({ view: 'catalog', detail: false, scroll: 0 }, true);
  for (const path of ['direct', 'hiddenCatalog', 'suspended']) {
    const c = client(load, [row(A), row(B)]);
    await c.mount();
    await c.send(choose(A));
    await c.send(jump(50));
    assert.equal(c.state().shown?.frame.generation, 50);
    assert.equal(c.requests('replay').at(-1)?.through, 101);
    await c.send(list);
    if (path === 'hiddenCatalog') {
      await c.mount('Screen');
      await c.mount('WorkspacePanel');
    }
    await c.send(choose(B));
    assert.deepEqual(c.state().shown?.target, B);
    assert.equal(c.state().mode, 'live', 'B não herda a posição de A');
    assert.equal(c.state().shown?.frame.generation, 101);
    assert.ok(!c.requests('replay').some(q => q.target.run === B.run));
    if (path === 'suspended') await c.app('background');
    c.data.head = 111;
    c.data.rows = [row(A, 111), row(B, 111)];
    if (path === 'suspended') await c.app('active');
    await c.send(list);
    const reads = c.requests('read').length;
    const authorize = c.hold('read');
    await c.send(choose(A));
    assert.equal(c.requests('read').length, reads + 1);
    assert.deepEqual(c.requests('read').at(-1).target, A);
    assert.equal(c.state().shown, null);
    assert.equal(c.requests('replay').length, 1);
    authorize(ok(c.live(A, 111)));
    await c.settle();
    assert.deepEqual([c.state().shown?.target, c.state().shown?.frame.generation,
      c.state().latest?.frame.generation, c.state().mode], [A, 50, 111, 'replay'], path);
    assert.deepEqual(c.requests('replay').at(-1), { version: 1, target: A, through: 101, first: 1 });
    assert.equal(c.requests('replay').length, 2, 'Página reconstruída após autorização');
    await c.send('next');
    assert.equal(c.state().shown?.frame.generation, 51);
    assert.equal(c.requests('replay').at(-1).through, 101);
    await c.send('now');
    assert.equal(c.state().shown?.frame.generation, 111);
    await c.close();
  }

  for (const outcome of ['resume', 'DENIED', 'prefix']) {
    const c = client(load, [row(A)]);
    await c.mount();
    await c.send(jump(50));
    await c.app('background');
    c.data.rows = [row(A, 111)];
    c.data.head = 111;
    const authorize = c.hold('read');
    if (outcome === 'prefix') c.override.replay = q => ok({ ...c.replies.replay(q).data, prefix: ref(23) });
    await c.app('active');
    assert.equal(c.requests('read').length, 2);
    assert.deepEqual([c.state().shown, c.state().latest], [null, null]);
    assert.equal(c.requests('replay').length, 1);
    authorize(outcome === 'DENIED' ? failure('DENIED') : ok(c.live(A, 111)));
    await c.settle();
    if (outcome === 'resume') {
      assert.equal(c.state().shown?.frame.generation, 50);
      assert.equal(c.state().latest?.frame.generation, 111);
      assert.deepEqual(c.requests('replay')[1], { version: 1, target: A, first: 1, through: 101 });
    } else if (outcome === 'DENIED') {
      assert.deepEqual([c.state().target, c.view().rows, c.view().events, c.view().detail], [null, [], [], null]);
      await c.send('refresh');
      if (!c.state().target) await c.send(choose(A));
      assert.equal(c.state().shown?.frame.generation, 111);
      assert.equal(c.requests('replay').length, 1, 'Revogar apaga também a posição');
    } else {
      assert.equal(c.requests('replay').length, 2);
      assert.equal(c.view().error, 'EXPIRED');
      assert.notEqual(c.state().shown?.frame.generation, 50, 'Prefixo divergente invalida o corte');
    }
    await c.close();
  }

  const changed = client(load, [row(A), row(B)]);
  await changed.mount();
  await changed.send(choose(A));
  await changed.send(jump(50));
  await changed.send(list);
  await changed.send(choose(B));
  const edition = { ...A, edition: ref(32) };
  changed.data.rows = [row(edition, 111), row(B)];
  changed.data.head = 111;
  await changed.send(list);
  await changed.send(choose(edition));
  assert.deepEqual(changed.state().shown?.target, edition);
  assert.equal(changed.state().shown?.frame.generation, 111);
  assert.equal(changed.requests('replay').length, 1);
  await changed.close();
}

async function historyAfterJump(load) {
  const c = client(load, [row(A)]);
  const facts = Array.from({ length: 51 }, (_, i) => ({
    point: point(50, i), at: at(50), type: 'phase', slice: 'B', job: null, reason: null, related: null,
  }));
  c.override.events = ({ target, through, cursor }) => ok({ target, through, coverage: 'full',
    events: cursor ? facts.slice(50) : facts.slice(0, 50), cursor: cursor ? null : ref(41) });
  await c.mount();
  await c.send(move({ view: 'time', filters: { slice: 'B' } }, true));
  assert.equal(c.requests('events').at(-1)?.through, 101);
  await c.send(jump(50));
  const calls = c.calls.length;
  await c.send('previous');
  await c.send('next');
  assert.equal(c.calls.length, calls, 'Tempo não consulta por quadro');
  assert.equal(c.state().shown?.frame.generation, 50);
  assert.equal(c.view().partial, true);
  const start = c.requests('events').length;
  await c.send('more');
  const first = { version: 1, target: A, through: 50, after: 0, filters: { slice: 'B' } };
  assert.deepEqual(c.requests('events').slice(start), [first]);
  assert.deepEqual(c.view().events, facts.slice(0, 50));
  assert.equal(c.view().partial, true);
  await c.send('more');
  assert.deepEqual(c.requests('events').slice(start), [first, { ...first, cursor: ref(41) }]);
  assert.deepEqual(c.view().events, facts);
  assert.equal(c.view().partial, false);
  await c.close();
}

async function catalogValidity(load) {
  for (const kind of ['WorkspacePanel', 'Screen']) {
    const c = client(load, [row(A), row(B)]);
    const stamp = c.clock.iso();
    c.override.catalog = () => ok({ ...c.replies.catalog().data, partial: true, unavailable: 3 });
    await c.mount(kind);
    assert.equal(c.state().target, null);
    assert.equal(c.view().catalogCheckedAt, stamp);
    assert.equal(c.view().catalogUnavailable, 3);
    await c.tick(14999);
    assert.equal(c.view().catalogStale, false);
    await c.tick(1);
    assert.equal(c.view().catalogStale, true, kind + ' expira mesmo sem seleção');
    assert.equal(c.view().catalogCheckedAt, stamp);
    delete c.override.catalog;
    await c.send('refresh');
    assert.equal(c.view().catalogCheckedAt, c.clock.iso());
    assert.equal(c.view().catalogStale, false);
    assert.equal(c.view().catalogUnavailable, 0);
    await c.close();
  }

  const other = { ...B, project: ref(5) };
  const first = c => ok({ rows: [row(A)], cursor: ref(42), checkedAt: c.clock.iso(), partial: true, unavailable: 2 });
  const second = c => ok({ rows: [row(other)], cursor: null, checkedAt: c.clock.iso(), partial: true, unavailable: 3 });
  const stable = client(load, []);
  stable.override.catalog = q => q.cursor ? second(stable) : first(stable);
  await stable.mount('Screen');
  await stable.send('more');
  assert.ok(stable.requests('catalog').some(q => q.cursor === ref(42)));
  assert.ok(stable.requests('catalog').filter(q => !q.cursor).length >= 2);
  assert.deepEqual(stable.view().rows.map(r => r.target.run).sort(), [A.run, other.run].sort());
  assert.equal(stable.view().catalogUnavailable, 5, 'Contar cada página conferida uma só vez');
  await stable.close();

  const revoked = client(load, []);
  revoked.override.catalog = () => first(revoked);
  await revoked.mount('Screen');
  assert.deepEqual(revoked.view().rows.map(r => r.target), [A]);
  const finish = revoked.hold('catalog');
  const waitPage = revoked.override.catalog;
  revoked.override.catalog = q => q.cursor ? waitPage() : first(revoked);
  await revoked.send('more');
  assert.ok(revoked.requests('catalog').some(q => q.cursor === ref(42)));
  const before = revoked.requests('catalog').length;
  // Ao liberar a segunda página, a primeira consulta já não autoriza A.
  finish(second(revoked));
  await revoked.settle();
  assert.ok(revoked.requests('catalog').slice(before).some(q => !q.cursor),
    'Reconferir o prefixo depois da espera pela segunda página');
  assert.deepEqual(revoked.view().rows, []);
  assert.equal(revoked.view().catalogUnavailable ?? 0, 0);
  await revoked.close();
}

async function lostWorkspace(load) {
  for (const kind of ['WorkspacePanel', 'Screen']) {
    const c = client(load, []);
    const answer = c.hold('catalog');
    await c.mount(kind);
    assert.equal(c.requests('catalog').length, 1);
    delete c.override.catalog;
    await c.reconcile(['dest']);
    answer(ok({ rows: [row(A)], cursor: ref(43), partial: true, unavailable: 4, checkedAt: c.clock.iso() }));
    await c.settle();
    assert.deepEqual(c.view().rows, [], 'Descartar lista anterior à perda do workspace');
    assert.equal(c.view().catalogUnavailable ?? 0, 0);
    await c.send('more');
    assert.ok(!c.requests('catalog').some(q => q.cursor === ref(43)));
    await c.close();
  }

  const c = client(load, [row(A)]);
  await c.mount();
  const late = c.hold('read');
  await c.send('refresh');
  assert.equal(c.requests('read').length, 2);
  c.data.rows = [];
  await c.reconcile(['dest']);
  assert.equal(c.channels.size, 0);
  late(ok(c.live(A, 111)));
  await c.settle();
  assert.deepEqual([c.state().target, c.state().latest, c.state().shown, c.view().rows], [null, null, null, []]);
  await c.close();
}

test('Recupera leituras e catálogo com autorização atual e preserva o replay certo por demanda e edição', async () => {
  const load = await compile();
  await retryVisibleReads(load);
  await expirePendingGestures(load);
  await restoreReplayByTarget(load);
  await historyAfterJump(load);
  await catalogValidity(load);
  await lostWorkspace(load);
});

test('O painel usa o primeiro quadro conferido da mesma demanda e mantém a assinatura', async () => {
  const load = await compile();
  for (const target of [A, B]) {
    const c = client(load, [row(A)]);
    c.override.catalog = () => ok({ ...c.replies.catalog().data, initial: c.live(target, 101) });
    await c.mount();
    assert.deepEqual(c.state().shown.target, A);
    assert.equal(c.requests('read').length, target === A ? 0 : 1);
    assert.equal(c.channels.size, 1);
    await c.push(ok(c.live(A, 102)));
    assert.equal(c.state().shown.frame.generation, 102);
    await c.close();
  }
});

const demands = move({ view: 'catalog', detail: false, scroll: 0 }, true);

async function markCurrent(c) {
  await c.send(move({ view: 'changes' }, true));
  await c.send({ type: 'seen', complete: true });
  assert.equal(c.state().seen, c.state().shown?.frame.generation);
  await c.send('back');
}

async function preserveCatalogSeen(load) {
  const c = client(load, [row(A)]);
  await c.mount();
  await markCurrent(c);
  const channel = c.channel();
  await c.push(failure('UNAVAILABLE'));
  c.data.head = 102;
  await c.tick(2000);
  assert.equal(c.state().shown?.frame.generation, 102);
  await c.tick(2000);
  assert.equal(c.requests('read').length, 2, 'O primeiro sucesso com hook live encerra a consulta periódica');
  assert.equal(c.channel(), channel);
  c.data.head = 111;
  c.data.rows = [row(A, 111)];
  await c.push(ok(c.live(A, 111)));
  assert.deepEqual([c.state().seen, c.state().shown?.frame.generation], [101, 111]);

  await c.send(demands);
  assert.equal(c.state().location.view, 'catalog');
  const origin = c.state().origins?.find(o => o.target.run === A.run);
  assert.equal(origin ? origin.seen : c.state().seen, 101, 'Demandas conserva a referência de A');
  await c.send('back');
  assert.deepEqual([c.state().seen, c.state().shown?.frame.generation], [101, 111]);
  const fact = { point: point(105), at: at(105), type: 'phase', slice: null, job: null, reason: null, related: null };
  c.override.events = q => ok({ ...c.replies.events(q).data, events: [fact] });
  await c.send(move({ view: 'changes' }));
  assert.deepEqual(c.requests('events').at(-1), { version: 1, target: A, after: 101, through: 111 });
  assert.deepEqual(c.view().events, [fact]);
  await c.send({ type: 'seen', complete: true });
  assert.equal(c.state().seen, 111);
  delete c.override.events;
  c.data.head = 112;
  c.data.rows = [row(A, 112)];
  await c.push(ok(c.live(A, 112)));
  await c.app('background');
  await c.app('active');
  assert.equal(c.state().seen, 112, 'Suspender o quadro atual completo ainda marca a leitura');
  await c.close();
}

async function resumePendingReplay(load) {
  for (const path of ['B', 'suspensão', 'initial', 'DENIED', 'workspace']) {
    // Capturar inclusive notificações agrupadas antes da próxima renderização.
    const published = [];
    const c = client(load, [row(A)], ({ state, detail }) => {
      published.push([state.shown, detail, state.seen]);
    });
    const waiting = () => published.length > 0 &&
      published.every(([frame, detail, seen]) => !frame && !detail && seen !== 111);
    await c.mount();
    await markCurrent(c);
    await c.send(jump(50));
    assert.equal(c.state().shown?.frame.generation, 50);
    if (path === 'B') {
      c.data.rows = [row(A), row(B)];
      await c.send(demands);
      await c.send(choose(B));
      assert.deepEqual(c.state().shown?.target, B);
    } else await c.app('background');
    c.data.head = 111;
    c.data.rows = path === 'B' ? [row(A, 111), row(B)] : [row(A, 111)];
    if (path === 'B') await c.send(demands);
    if (path === 'initial') c.override.catalog = () => ok({ ...c.replies.catalog().data, initial: c.live(A, 111) });
    const reads = c.requests('read').length;
    let release = c.hold('replay');
    published.length = 0;
    if (path === 'B') await c.send(choose(A));
    else await c.app('active');
    assert.equal(c.requests('read').length - reads, path === 'initial' ? 0 : 1);
    const query = { version: 1, target: A, first: 1, through: 101 };
    assert.deepEqual(c.requests('replay'), [query, query], path);
    assert.equal(c.state().shown, null, path + ' aguarda validação');
    await c.send(move({ view: 'agents' }));
    await c.push(ok(c.live(A, 111)));
    await c.send(move({ view: 'time' }));
    await c.push(ok(c.live(A, 111)));
    assert.equal(c.requests('replay').length, 2, 'Abas e batidas conservam o pedido em curso');
    assert.ok(waiting(), path);
    assert.ok(!c.requests('detail').some(q => q.generation === 111));

    if (path === 'DENIED' || path === 'workspace') {
      if (path === 'DENIED') await c.push(failure('DENIED'));
      else await c.reconcile(['dest']);
      release(c.replies.replay(query));
      await c.settle();
      const { target, latest, shown, seen } = c.state();
      assert.deepEqual([target, latest, shown, seen, c.view().detail, c.view().rows, c.view().events,
        c.view().replayThrough, c.channels.size], [null, null, null, null, null, [], [], undefined, 0]);
      if (path === 'workspace') await c.reconcile(['w', 'dest']);
      await c.send('refresh');
      if (!c.state().target) await c.send(choose(A));
      assert.deepEqual([c.state().shown?.frame.generation, c.state().seen, c.requests('replay').length],
        [111, null, 2], 'A nova autorização não recupera a posição revogada');
      await c.close();
      continue;
    }

    if (path === 'suspensão') {
      await c.app('background');
      const late = release;
      release = c.hold('replay');
      await c.app('active');
      assert.deepEqual(c.requests('replay'), [query, query, query]);
      late(c.replies.replay(query));
      await c.settle();
      assert.equal(c.state().shown, null, 'O pedido da época anterior não libera a espera');
      assert.ok(waiting(), 'Suspender de novo não consome a ponta');
    }
    release(c.replies.replay(query));
    await c.settle();
    const { shown, latest, mode, seen } = c.state();
    assert.deepEqual([shown?.target, shown?.frame.generation, latest?.frame.generation, mode, seen,
      c.view().replayThrough], [A, 50, 111, 'replay', 101, 101], path);
    await c.send(jump(100));
    await c.send('play');
    assert.equal(c.state().playing, true);
    await c.tick(2000);
    assert.deepEqual([c.state().shown?.frame.generation, c.state().playing], [101, false]);
    await c.send('next');
    assert.equal(c.state().shown?.frame.generation, 101);
    assert.ok(c.requests('replay').every(q => q.through === 101 && q.first <= 101));
    await c.send('now');
    assert.deepEqual([c.state().shown?.frame.generation, c.state().mode, c.view().replayThrough],
      [111, 'live', undefined]);
    await c.close();
  }
}

test('Catálogo progressivo mostra o primeiro lote e continua sem reler cadeias confirmadas', async () => {
  const load = await compile();
  const c = client(load, []);
  const cursor = ref(43);
  const seen = [];
  let release;
  c.override.catalog = q => {
    seen.push(q.cursor);
    assert.ok(seen.length <= 2);
    const common = { checkedAt: c.clock.iso(), unavailable: 0 };
    if (!q.cursor) return ok({ ...common, rows: [row(A)], cursor, partial: true, progressive: true });
    return new Promise(resolve => {
      release = () => resolve(ok({ ...common, rows: [row(B)], cursor: null, partial: false, verifiedPrefix: cursor }));
    });
  };
  await c.mount('Screen');
  assert.deepEqual(seen, [undefined, cursor]);
  assert.deepEqual(c.view().rows.map(r => r.target), [A]);
  assert.equal(c.view().catalogMore, true);
  release();
  await c.settle();
  assert.equal(c.view().rows.length, 2);
  assert.equal(c.view().partial, false);
  assert.equal(c.view().catalogMore, false);
  await c.close();
});

test('A escolha global mantém a navegação quando chega outro lote progressivo', async () => {
  const c = client(await compile(), []);
  const cursor = ref(43);
  const page = { checkedAt: c.clock.iso(), unavailable: 0, partial: true, progressive: true };
  let release;
  c.override.catalog = q => {
    if (!q.cursor) return ok({ ...page, rows: [row(A)], cursor });
    return new Promise(resolve => {
      release = () => resolve(ok({ ...page, rows: [row(B)], cursor: ref(44), verifiedPrefix: cursor }));
    });
  };
  await c.mount('Screen');
  const confirm = c.hold('navigate');
  await c.send(choose(A));
  release();
  await c.settle();
  confirm(ok({ kind: 'workspace', workspaceId: 'dest' }));
  await c.settle();
  assert.deepEqual(c.routes, [{ workspaceId: 'dest', serverId: 'h1' }]);
  assert.equal(c.requests('catalog').length, 2);
  await c.close();
});

test('A escolha durante a paginação local preserva a posição de origem', async () => {
  const c = client(await compile(), []);
  c.override.catalog = q => q.cursor ? new Promise(() => {}) : ok({
    rows: [row(A)], cursor: ref(43), checkedAt: c.clock.iso(), unavailable: 0, partial: true, progressive: true,
  });
  await c.mount();
  await c.send(move({ search: 'Atlas', focus: 'A', scroll: 41 }));
  const origin = c.state().location;
  await c.send(choose(A));
  assert.deepEqual(c.state().target, A);
  assert.deepEqual(c.state().stack.at(-1), { ...origin, view: 'catalog' });
  await c.close();
});

async function refreshCatalogCursor(load) {
  const old = ref(42), fresh = ref(43);
  const revoked = { ...B, project: ref(5) }, current = { ...B, project: ref(6) };
  for (const outcome of ['ok', 'revogado', 'nova rotação', 'fim']) {
    const exposed = [];
    const c = client(load, [], ({ rows }) => {
      for (const { target } of rows) {
        if (target.project === revoked.project || (target.project === current.project && outcome !== 'ok')) {
          exposed.push(target);
        }
      }
    });
    await c.tick(59000);
    const page = (rows, cursor, unavailable) => ok({ rows, cursor, unavailable,
      partial: !!cursor || unavailable > 0, checkedAt: c.clock.iso() });
    c.override.catalog = () => page([row(A)], old, 7);
    await c.mount('Screen');
    await c.tick(1000);
    const release = c.hold('catalog');
    const pending = c.override.catalog;
    const next = outcome === 'fim' ? null : fresh;
    c.override.catalog = q => {
      if (c.requests('catalog').length > 5) return failure('EXPIRED');
      if (!q.cursor) return page([row(A)], next, 2);
      return q.cursor === old ? page([row(revoked)], null, 8) : pending();
    };
    await c.send('more');
    const cursors = () => c.requests('catalog').map(q => q.cursor);
    assert.deepEqual(cursors(), next ? [undefined, old, undefined, fresh] : [undefined, old, undefined], outcome);
    assert.deepEqual(c.view().rows.map(r => r.target), [A]);
    if (next) {
      release(page([row(current)], null, 3));
      c.override.catalog = q => {
        if (q.cursor || c.requests('catalog').length > 5) return failure('EXPIRED');
        if (outcome === 'revogado') return page([], null, 0);
        return page([row(A)], outcome === 'ok' ? fresh : ref(44), 1);
      };
      await c.settle();
      assert.deepEqual(cursors(), [undefined, old, undefined, fresh, undefined], outcome);
    }
    const targets = c.view().rows.map(r => r.target);
    assert.deepEqual(exposed, [], 'Nem uma atualização intermediária mistura páginas descartadas');
    assert.equal(c.view().error, null);
    assert.deepEqual(targets, outcome === 'revogado' ? [] : outcome === 'ok' ? [A, current] : [A]);
    assert.equal(c.view().catalogUnavailable, { ok: 4, revogado: 0, 'nova rotação': 1, fim: 2 }[outcome]);
    if (outcome !== 'nova rotação') {
      await c.send('more');
      assert.equal(cursors().length, next ? 5 : 3, 'Sem reuso de cursor encerrado ou revogado');
    }
    await c.close();
  }
}

test('Conserva novidades e o limite de replay durante a retomada e recupera o canal após erro transitório', async () => {
  const load = await compile();
  await preserveCatalogSeen(load);
  await resumePendingReplay(load);
  await refreshCatalogCursor(load);
});

test('A troca de edição descarta a referência mesmo sem selecionar a edição intermediária', async () => {
  const c = client(await compile(), [row(A), row(B)]);
  await c.mount();
  await c.send(choose(A));
  await markCurrent(c);
  await c.send(jump(50));
  await c.send(demands);
  await c.send(choose(B));

  c.data.rows = [row({ ...A, edition: ref(32) }, 111), row(B)];
  c.data.head = 111;
  await c.send(demands);
  assert.equal(c.state().origins.some(o => o.target.run === A.run && o.target.edition === A.edition),
    false, 'A origem antiga deve desaparecer assim que a edição mudar');

  c.data.rows = [row(A, 111), row(B)];
  await c.send('refresh');
  await c.send(choose(A));
  assert.equal(c.state().seen, null);
  assert.equal(c.state().shown.frame.generation, 111);
  await c.send(move({ view: 'changes' }, true));
  assert.ok(!c.requests('events').some(r => r.after === 101));
  await c.close();
});

test('O catálogo global revalidado só apaga a posição oculta quando confirma a perda da demanda', async () => {
  const load = await compile();
  for (const path of ['global completo', 'global parcial', 'outro projeto']) {
    const c = client(load, [row(A)]);
    await c.mount();
    await markCurrent(c);
    await c.send(jump(50));
    assert.equal(c.state().shown.frame.generation, 50);
    c.data.rows = [];
    if (path === 'outro projeto') {
      await c.mount('WorkspacePanel', { workspaceId: 'dest' });
    } else {
      await c.send('all');
      const page = c.replies.catalog().data;
      c.override.catalog = () => ok({ ...page, rows: [row(A)], cursor: ref(42), partial: true });
      await c.mount('Screen');
      const release = c.hold('catalog');
      await c.send('more');
      assert.equal(c.requests('catalog').at(-1).cursor, ref(42));
      const partial = path === 'global parcial';
      release(ok({ ...page, rows: [row(B)] }));
      c.override.catalog = () => ok({ ...page, partial, unavailable: Number(partial) });
      await c.settle();
      assert.deepEqual(c.view().rows, []);
      assert.equal(c.view().partial, partial);
      delete c.override.catalog;
    }
    c.data.head = 111;
    c.data.rows = [row(A, 111)];
    await c.mount();
    const { seen, shown, mode } = c.state();
    assert.deepEqual([seen, shown?.frame.generation, mode, c.requests('replay').length],
      path === 'global completo' ? [null, 111, 'live', 1] : [101, 50, 'replay', 2], path);
    await c.close();
  }
});

test('Visitar Todos os projetos a partir da ponta não consome as novidades da demanda', async () => {
  const load = await compile();
  for (const path of ['volta', 'abertura recusada', 'retorno negado']) {
    const c = client(load, [row(A)]);
    await c.mount();
    await markCurrent(c);
    c.data.head = 111;
    c.data.rows = [row(A, 111)];
    await c.push(ok(c.live(A, 111)));
    if (path === 'abertura recusada') {
      await c.render({ openScreen() { throw Error('falha-sintetica'); } });
      await c.send('all');
      assert.equal(c.view().error, 'UNLINKED');
      assert.equal(c.state().seen, 101);
      await c.app('background');
      await c.app('active');
      assert.equal(c.state().seen, 111, 'A suspensão normal ainda registra a leitura');
    } else {
      await c.send('all');
      assert.deepEqual(c.screens, [{ screenId: 'projetos' }]);
      await c.mount('Screen');
      if (path === 'retorno negado') c.override.read = () => failure('DENIED');
      await c.mount();
      if (path === 'retorno negado') {
        assert.equal(c.view().error, 'DENIED');
        assert.deepEqual([c.state().shown, c.state().seen, c.view().rows], [null, null, []]);
        delete c.override.read;
        await c.send('refresh');
        assert.equal(c.state().seen, null);
      } else {
        assert.deepEqual([c.state().seen, c.state().shown?.frame.generation], [101, 111]);
        const fact = { point: point(105), at: at(105), type: 'phase', slice: null, job: null,
          reason: null, related: null };
        c.override.events = q => ok({ ...c.replies.events(q).data, events: [fact] });
        await c.send(move({ view: 'changes' }));
        assert.equal(c.requests('events').at(-1).after, 101);
        assert.deepEqual(c.view().events, [fact]);
      }
    }
    await c.close();
  }
});

test('Acesso à evidência consulta o ponto exato, mantém a origem e avisa se a relação mudou', async () => {
  const c = client(await compile(), [row(A)]);
  await c.mount();
  await c.send(move({ compare: true }));
  assert.ok(c.view().detail?.timing);
  const loc = c.state().location;
  const fact = { point: point(49, 50), at: at(49), type: 'phase', slice: 'B', job: null, reason: null, related: null };
  c.override.events = q => ok({ ...c.replies.events(q).data, events: q.cursor ? [fact] :
    Array.from({ length: 50 }, (_, i) => ({ ...fact, point: point(49, i) })),
    cursor: q.cursor ? null : ref(41) });
  await c.send({ ...jump(49, 50), record: true });
  assert.deepEqual(c.view().record, fact);
  assert.equal(c.requests('events').at(-1).after, 48);
  assert.equal(c.requests('events').at(-1).through, 49);
  await c.send('back');
  assert.ok(!c.view().record);
  assert.deepEqual(c.state().location, loc);
  const resume = c.hold('detail');
  await c.send({ type: 'inspect', slice: 'B', job: null });
  delete c.override.detail;
  await c.push(ok(c.live(A, 102)));
  resume(c.replies.detail({ target: A, generation: 101 }));
  await c.settle();
  assert.ok(!c.state().location.detail);
  assert.equal(c.view().error, 'UNSTABLE');
  await c.close();
});

test('Suspender uma leitura incompleta conserva o marcador anterior', async () => {
  const c = client(await compile(), [row(A)]);
  await c.mount();
  await markCurrent(c);
  c.data.head = 111;
  await c.push(ok(c.live(A, 111)));
  c.override.events = q => ok({ ...c.replies.events(q).data, coverage: 'partial' });
  await c.send(move({ view: 'changes' }, true));
  assert.equal(c.view().partial, true);
  await c.app('background');
  await c.app('active');
  assert.equal(c.state().seen, 101);
  assert.equal(c.requests('events').at(-1).after, 101);
  await c.close();
});

test('O registro aberto preserva o marco de leitura, interrompe o player e dá acesso ao quadro', async () => {
  const c = client(await compile(), [row(A)]);
  await c.mount();
  await markCurrent(c);
  c.data.head = 111;
  await c.push(ok(c.live(A, 111)));
  const fact = { point: point(104), at: at(104), type: 'phase', slice: 'B', job: null, reason: null, related: null };
  c.override.events = q => ok({ ...c.replies.events(q).data, events: [fact], cursor: null });
  await c.send(move({ view: 'changes' }, true));
  const open = { ...jump(104), record: true };
  await c.send(open);
  assert.ok(c.view().record);
  c.data.head = 112;
  await c.push(ok(c.live(A, 112)));
  await c.app('background');
  await c.app('active');
  assert.equal(c.state().seen, 101);
  assert.equal(c.requests('events').at(-1).after, 101);
  await c.send(open);
  await c.send(jump(104));
  assert.equal(c.state().shown.frame.generation, 104);
  assert.equal(c.state().location.view, 'time');
  assert.equal(c.state().mode, 'replay');
  await c.send('play');
  await c.send(open);
  assert.ok(c.view().record);
  assert.equal(c.state().playing, false);
  await c.send('back');
  await c.send('now');
  assert.equal(c.state().shown.frame.generation, 112);
  await c.close();
});
