import { createRequire } from 'node:module';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, test, vi } from 'vitest';
import { correlatedProof } from '../core/execution-identity.mjs';
import { projectMonitor, projectProduction, monitorImpact } from '../core/monitor.mjs';

// Cliente React real. Consultas e respostas controladas, sem projeto ou serviço externo.
const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const requireReact = createRequire(new URL('../plugins/fabrica-config/package.json', import.meta.url));
const React = requireReact('react');
const { act, createElement: h } = React;
const { create } = requireReact('react-test-renderer');
let load;
beforeAll(async () => {
  const { build } = createRequire(new URL('package.json', plugin))('esbuild');
  const bundle = await build({
    stdin: { resolveDir: fileURLToPath(plugin), contents: [
      "export { Monitor, createSession } from './client/Monitor.tsx'",
      "export { default as start } from './index.client.tsx'",
      "export { createMonitorService } from './server/service.ts'",
    ].join('\n') },
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    external: ['react', 'react-native', '@getpaseo/plugin/client'],
  });
  load = new Function('module', 'exports', 'require', bundle.outputFiles[0].text);
});

const checkedAt = '2026-12-28T23:59:59.999Z';
const opened = '2026-12-24T08:00:00.000Z';
const at = '2026-12-28T16:00:00.000Z';
const ref = n => String(n).padStart(43, 'A');
const next = { verb: 'next', role: 'coordinator', slice: null, reason: null, point: null };

const target = { project: ref('Orla'), run: ref(1), edition: ref('E1') };
const answer = { ...next, verb: 'answer', role: 'owner', reason: 'requirement', point: { generation: 3, position: 1 } };
const summary = { alias: 'D1', kind: 'real', opened, outcome: 'open', phase: 'implementation',
  group: 'normal', coverage: 'full', waitingSince: null, impact: 0, next, reasons: [] };
const wait = { ...summary, next: answer, group: 'decision', reasons: [answer], waitingSince: at };
const decision = /Responsável · Responder ao requisito/;
const demand = /^Orla · D1 · Conciliação$/;
const watch = 'monitor.watch', panorama = 'monitor.portfolio.watch';
const reply = data => ({ version: 1, ok: true, data });
const job = { key: 'J1', slice: null, stage: 'review-technical', role: 'reviewer', provider: 'codex',
  attempt: 1, wave: null, state: 'active', previous: null, reason: null, reserved: opened,
  started: opened, ended: null, proof: 'pending', point: null };

// Mesma edição. O quadro v1 não contém a decisão registrada no plano manual em G3.
function row(generation, legacy = false, allowed = true) {
  // G5 e G6 exercitam a autorização individual de uma tentativa nativa.
  const native = generation >= 5;
  const task = { id: 'a'.repeat(64), title: 'Definir taxa', phase: 'Implementação', role: 'Responsável',
    state: generation === 3 ? 'blocked' : generation >= 4 ? 'running' : 'ready', dependsOn: [],
    reason: generation === 3 ? 'Decisão pendente' : null, agent: null, accepted: null, criteria: null };
  if (native) Object.assign(task, { id: 'R1', title: 'Revisão técnica', phase: 'Revisão', role: 'Revisor',
    agent: allowed ? job.key : null });
  return { target, generation, at, projectName: 'Orla', title: 'Conciliação', planVersion: 1,
    complete: true, started: generation >= 4, tasks: [task], jobs: native && allowed ? [job] : [],
    capacity: native ? 2 : null, remaining: native ? 10 : null,
    deadline: null, summary: generation === 3 ? wait : summary,
    ...(legacy ? {} : { initialRoute: 'full', initialLimit: 3, veto: null, deliveredAt: null }) };
}
function frame(generation) {
  const native = generation >= 5;
  return { generation, at, summary, route: ['implementation', 'review', 'validation'],
    stages: ['RED', 'GREEN', 'integration', 'review-technical', 'review-requirements', 'validate', 'promote'],
    waves: [], jobs: native ? [job] : [], slices: [], capacity: native ? 2 : null,
    occupied: Number(native), active: Number(native), remaining: native ? 10 : null,
    integrated: 0, total: 0, gaps: [] };
}
function live(generation, production, allowed = true) {
  return { target, checkedAt, frame: frame(generation), estimate: null,
    ...(production ? { row: row(generation, false, allowed) } : {}) };
}
const portfolio = (generation, legacy) => ({ rows: [row(generation, legacy)],
  projects: [{ project: target.project, projectName: 'Orla' }], checkedAt, unavailable: 0, partial: false, cursor: null });

function FlatList({ data, renderItem, ListHeaderComponent, ListEmptyComponent, ListFooterComponent, onScroll, ref }) {
  return h('List', { ref, onScroll }, ListHeaderComponent, data.length ? data.map((item, index) =>
    h(React.Fragment, { key: item.id ?? index }, renderItem({ item, index }))) : ListEmptyComponent, ListFooterComponent);
}

// Laços de reconciliação pertencem ao servidor. Aqui cada publicação é explícita
// e o relógio virtual só move os prazos e as tentativas do cliente.
async function mount(t, { catalog = 2, head = catalog, os = 'web', legacy = false, delayRead = false, service, lifecycle } = {}) {
  if (lifecycle?.shared) lifecycle.mounted = (lifecycle.mounted ?? 0) + 1;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  const failures = [], calls = [], subscriptions = [], active = new Map(), offsets = [];
  let focused, releaseRead, stalled = false;
  const readGate = new Promise(resolve => { releaseRead = resolve; });
  function response(name, input) {
    if (name === 'monitor.portfolio') return portfolio(catalog, legacy);
    if (!['project', 'run', 'edition'].every(k => target[k] === input.target?.[k]))
      throw Error('Alvo não autorizado');
    if (name === 'monitor.read') return live(head, input.production);
    if (name === 'monitor.events') return { target, events: [], through: input.through, cursor: null, coverage: 'full' };
    if (name === 'monitor.replay') return { target, through: input.through, first: 1, prefix: ref('P'),
      checkedAt, frames: Array.from({ length: input.through }, (_, i) => frame(i + 1)),
      coverage: 'full', reused: false, cursor: null };
    if (name === 'monitor.detail') return { live: live(input.generation, input.production), impact: null, balance: null,
      timing: { elapsedMs: null, unionMs: null, effortMs: null, longest: [], open: [], coverage: 'partial',
        gaps: ['gap'], spans: [] } };
    throw Error('Consulta inesperada ' + name);
  }
  const sdk = {
    useWorkspaceLayout: () => true,
    useSubscription(channel, input, receive) {
      const [status, setStatus] = React.useState('live');
      const listener = React.useRef(receive);
      listener.current = receive;
      React.useLayoutEffect(() => {
        channel.input.parse(input);
        const entry = { name: channel.name, input, setStatus,
          send: envelope => listener.current(channel.event.parse(envelope)) };
        subscriptions.push(entry);
        active.set(channel.name, entry);
        return () => active.delete(channel.name);
      }, [channel, JSON.stringify(input)]);
      return { status };
    },
    useRpc: rpc => React.useCallback(async input => {
      try {
        rpc.input.parse(input);
        calls.push({ name: rpc.name, input });
        if (rpc.name === 'monitor.portfolio' && lifecycle?.deny)
          return rpc.output.parse({ version: 1, ok: false, code: 'DENIED' });
        if (rpc.name === 'monitor.portfolio' && lifecycle?.expire) {
          if (!input.cursor) return rpc.output.parse(reply({ ...portfolio(catalog, legacy), rows: [], cursor: ref('C'), partial: true }));
          lifecycle.expire = false;
          return rpc.output.parse({ version: 1, ok: false, code: 'EXPIRED' });
        }
        if (server) return rpc.output.parse(await server.call(rpc.name, input));
        if (rpc.name === 'monitor.portfolio' && stalled) return new Promise(() => {});
        if (rpc.name === 'monitor.read' && delayRead) {
          delayRead = false;
          return rpc.output.parse(reply(await readGate));
        }
        return rpc.output.parse(reply(response(rpc.name, input)));
      } catch (e) { failures.push(e.message); throw e; }
    }, [rpc]),
  };
  const native = { Platform: { OS: os }, Text: 'Text', View: 'View', Pressable: 'Pressable',
    useWindowDimensions: () => ({ width: os === 'web' ? 1440 : 412, fontScale: 1 }),
    AppState: lifecycle?.AppState ?? { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    ...(lifecycle && { AccessibilityInfo: lifecycle.AccessibilityInfo }),
    BackHandler: { addEventListener: () => ({ remove() {} }) } };
  const primitives = { FlatList, ScrollView: 'ScrollView', Icon: 'Icon', TextInput: 'TextInput' };
  const mod = { exports: {} };
  load(mod, mod.exports, name => name === 'react-native' ? native : name === '@getpaseo/plugin/client' ? sdk :
    name === '@getpaseo/plugin/client/ui' ? primitives : requireReact(name));
  let Surface = mod.exports.Monitor;
  if (lifecycle?.shared) lifecycle.session ??= mod.exports.createSession();
  if (lifecycle?.headers) {
    const cleanup = () => {};
    lifecycle.workspacePage = ids => ({ entries: ids.map(id => ({ id })), pageInfo: { hasMore: false } });
    const dispose = mod.exports.start({
      paseo: { workspaces: { list: async () => ({
        ...lifecycle.workspacePage(['one','two']),
        subscription: { subscribe(fn) { lifecycle.subscription = fn; return cleanup; }, release: async () => {} },
      }) } },
      addHeaderButton: () => ({ remove: cleanup }), addScreen({ Component }) { if (!lifecycle.workspace) Surface = Component; return cleanup; },
      addCommandCenterItem: () => cleanup, addWorkspacePanel({ Component }) { if (lifecycle.workspace) Surface = Component; return cleanup; }, addWorkspaceRowBadgeItem: () => cleanup,
    });
    t.onTestFinished(async () => { await act(async () => dispose()); });
  }
  const server = service?.(t, mod.exports.createMonitorService);
  let tree;
  t.onTestFinished(async () => {
    await act(async () => tree?.unmount());
    if (!lifecycle?.shared || --lifecycle.mounted === 0) {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
    expect(failures).toEqual([]);
  });
  await act(async () => {
    tree = create(h(Surface, { ...(lifecycle?.workspace && { workspaceId: lifecycle.workspace }), ...(lifecycle?.shared && { session: lifecycle.session }), host: { id: 'local' }, layout: { platform: os, compact: os === 'android' },
      navigation: lifecycle?.navigation, theme: { colors: {} } }), { createNodeMock: ({ props }) => ({
      ...(lifecycle && { accessibilityLabel: props.accessibilityLabel }),
      ...(lifecycle?.measureNow && props.accessibilityLabel === 'Voltar ao agora' && { measureInWindow: lifecycle.measureNow }),
      focus() { focused = props.accessibilityLabel; }, scrollToOffset({ offset }) { offsets.push(offset); },
    }) });
  });
  function visible(n) {
    for (let p = n; p; p = p.parent) if (p.props.style?.display === 'none' ||
      p.props.importantForAccessibility === 'no-hide-descendants') return false;
    return true;
  }
  const controls = () => tree.root.findAllByType('Pressable').filter(n => visible(n) && !n.props.disabled);
  const names = () => controls().map(n => n.props.accessibilityLabel);
  const content = n => typeof n === 'string' ? n : n.children.map(content).join('');
  const text = () => tree.root.findAllByType('Text').filter(visible).map(content).join(' ').replace(/\s+/g, ' ');
  const tap = pattern => act(async () => {
    const hits = controls().filter(n => pattern.test(n.props.accessibilityLabel));
    expect(hits.map(n => n.props.accessibilityLabel), 'Ação única ' + pattern + ' em ' + names().join(' | ')).toHaveLength(1);
    focused = null;
    hits[0].props.onPress();
  });
  const push = (generation, allowed = true) => act(async () => {
    head = generation;
    const channel = active.get(watch);
    channel.send(reply(live(head, channel.input.production, allowed)));
  });
  const page = generation => act(async () => {
    catalog = generation;
    if (lifecycle?.remote) head = generation;
    active.get(panorama)?.send(reply(portfolio(catalog, legacy)));
  });
  const tick = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const select = async () => {
    if (!lifecycle?.workspace) await tap(/^Demandas 1 · Orla$/);
    await act(async () => tree.root.findByType('List').props.onScroll({ nativeEvent: { contentOffset: { y: 216 } } }));
    await tap(demand);
  };
  function listEvent(event, y) {
    return act(async () => tree.root.findByType(FlatList).props[event]({ nativeEvent: { contentOffset: { x: 0, y } } }));
  }
  return { listEvent, tap, select, text, names, calls, active, subscriptions, push, page, tick, offsets, server, focus: () => focused,
    search: () => tree.root.findAllByType('TextInput').find(visible)?.props.value,
    setSearch: value => act(async () => tree.root.findByType('TextInput').props.onChangeText(value)),
    status: value => act(async () => active.get(watch).setStatus(value)),
    deferRead() { delayRead = true; },
    release: generation => act(async () => releaseRead(live(generation, false))),
    stall() { stalled = true; },
  };
}

function expectDecision(ui) {
  expect.soft(ui.text()).toMatch(/Geração 3\b/);
  expect.soft(ui.text()).toMatch(decision);
  expect.soft(ui.text()).not.toMatch(/Verificar a próxima etapa disponível|Plano aguardando confirmação/i);
}
const reads = ui => ui.calls.filter(c => c.name === 'monitor.read');
const scans = ui => ui.calls.filter(c => c.name === 'monitor.portfolio').length;
const links = (ui, name) => ui.subscriptions.filter(c => c.name === name).length;

test('C21 · leitura e assinatura da demanda solicitam produção, sem propagar a opção ao replay', async t => {
  const ui = await mount(t, { catalog: 3 });
  await ui.select();
  const query = { version: 1, target, production: true };
  expect.soft(reads(ui).map(c => c.input)).toEqual([query]);
  expect.soft(ui.active.get(watch)?.input).toEqual(query);
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Anterior$/);
  expect(ui.calls.find(c => c.name === 'monitor.replay')?.input).toEqual({ version: 1, target, first: 1, through: 3 });
});

test('C21 · a primeira leitura mais recente que a carteira já abre o plano e a ação da mesma geração', async t => {
  const ui = await mount(t, { catalog: 2, head: 3 });
  await ui.select();
  expectDecision(ui);
  expect.soft(ui.text()).toContain('Definir taxa');
  expect(ui.text()).toContain('0 de 1 tarefas aceitas');
});

test('C21 · o Watch atualiza ação e plano em um evento, sem pedir outra leitura, detalhe ou carteira', async t => {
  const ui = await mount(t, { os: 'android' });
  await ui.select();
  expect(ui.text()).toContain('Geração 2');
  const before = ui.calls.length;
  await ui.push(3);
  expectDecision(ui);
  expect.soft(ui.text()).toContain('Definir taxa');
  await ui.push(4);
  expect(ui.text()).toContain('Geração 4');
  expect.soft(ui.text()).toContain('Tarefas em execução · Definir taxa');
  expect(ui.text()).not.toMatch(decision);
  expect(ui.calls.slice(before)).toEqual([]);
  expect(links(ui, watch)).toBe(1);
});

test('C21 · resposta simples atrasada da mesma geração não apaga a linha já confirmada pelo Watch', async t => {
  const ui = await mount(t, { delayRead: true });
  await ui.select();
  await ui.push(3);
  expect(ui.text()).toContain('Geração 3');
  await ui.release(3);
  expectDecision(ui);
  await ui.push(2);
  expect(ui.text()).toContain('Geração 3');
  expect.soft(ui.text()).toContain('Definir taxa');
});

test('C21 · com detalhe confirmado, duas batidas de 5 s não disparam varredura oculta ou leitura paralela', async t => {
  const ui = await mount(t);
  await ui.select();
  await ui.push(3);
  const before = ui.calls.length;
  expect.soft(ui.active.has(panorama), 'Canal oculto ainda ativo').toBe(false);
  for (let i = 0; i < 2; i++) {
    await ui.tick(5000);
    await ui.push(3);
  }
  expect.soft(ui.calls.slice(before)).toEqual([]);
  expect(ui.text()).toContain('Ao vivo');
  expect(links(ui, watch)).toBe(1);
});

test('C21 · voltar revalida a carteira, conserva rolagem e restaura o foco sem esperar a próxima varredura', async t => {
  const ui = await mount(t);
  await ui.select();
  await ui.push(3);
  const before = scans(ui) + links(ui, panorama);
  await ui.tap(/^Voltar$/);
  expect.soft(scans(ui) + links(ui, panorama)).toBeGreaterThan(before);
  expect(ui.active.has(watch)).toBe(false);
  expect(ui.focus()).toMatch(demand);
  expect(ui.offsets.at(-1)).toBe(216);
  await ui.page(3);
  expect(ui.text()).toMatch(decision);
  expect(ui.offsets.at(-1)).toBe(216);
});

test('C21 · o prazo da carteira não interrompe o detalhe nem elimina o caminho de volta se a revalidação travar', async t => {
  const ui = await mount(t);
  await ui.select();
  ui.stall();
  for (let i = 0; i < 4; i++) {
    await ui.tick(5000);
    await ui.push(3);
  }
  expect.soft(ui.text()).not.toMatch(/Panorama desatualizado|Leitura indisponível|Plano aguardando confirmação/i);
  expect(ui.text()).toContain('Ao vivo');
  await ui.tap(/^Voltar$/);
  expect(ui.focus()).toMatch(demand);
  await ui.tick(16000);
  expect(ui.names()).toContain('Orla · D1 · Conciliação');
  expect(ui.offsets.at(-1)).toBe(216);
  expect(ui.text()).toMatch(/desatualizad|indisponível|sem confirmação|aguardando confirmação/i);
  await ui.tap(/^Voltar$/);
  expect(ui.names()).toContain('Demandas 1 · Orla');
});

test('P2 · pausa conserva a decisão manual quando a ponta e a carteira já passaram à execução', async t => {
  const ui = await mount(t, { catalog: 3 });
  await ui.select();
  expect(ui.text()).toMatch(decision);
  await ui.tap(/^Pausar a visualização$/);
  await ui.push(4);
  await ui.page(4);
  expect(ui.text()).toContain('Visualização pausada');
  expectDecision(ui);
  expect(ui.text()).not.toContain('Tarefas em execução · Definir taxa');
  await ui.tap(/^Voltar ao agora$/);
  expect(ui.text()).toContain('Geração 4');
  expect(ui.text()).not.toMatch(decision);
});

test('P2 · no Histórico o detalhe da geração selecionada recupera a decisão que o quadro v1 desconhece', async t => {
  const ui = await mount(t, { catalog: 4, os: 'android' });
  await ui.select();
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Anterior$/);
  expect(ui.text()).toContain('3 de 4');
  if (ui.names().includes('Consultar tempos do corte')) await ui.tap(/^Consultar tempos do corte$/);
  expect(ui.calls).toContainEqual({ name: 'monitor.detail', input: { version: 1, target, generation: 3, production: true } });
  expectDecision(ui);
  expect(ui.text()).not.toContain('Tarefas em execução · Definir taxa');
  await ui.tap(/^Voltar ao agora$/);
  expect(ui.text()).toContain('Geração 4');
  expect(ui.text()).not.toMatch(decision);
});

for (const legacy of [true, false]) {
  test('C21 · UNSTABLE com assinatura ativa aguarda confirmação em ' + (legacy ? 'v1' : 'V2'), async t => {
    const ui = await mount(t, { legacy, catalog: 5 });
    await ui.select();
    const channel = ui.active.get(watch);
    expect(channel.input).toEqual({ version: 1, target, ...(legacy ? {} : { production: true }) });
    await ui.tap(/^J1 · Global ·/);
    expect(ui.names()).toContain('Abrir agente');
    const fail = code => act(async () => channel.send({ version: 1, ok: false, code }));
    await fail('UNSTABLE');
    expect(ui.names()).not.toContain('Abrir agente');
    expect.soft(ui.text()).not.toMatch(/Desconectado|Ao vivo/);
    expect.soft(ui.text()).toContain('Aguardando nova confirmação');
    const before = reads(ui).length;
    await ui.tick(1999);
    expect(reads(ui)).toHaveLength(before);
    await ui.tick(1);
    expect(reads(ui)).toHaveLength(before + 1);
    expect(ui.active.get(watch)).toBe(channel);
    expect(ui.text()).toContain('Ao vivo');
    expect(ui.text()).not.toContain('Aguardando nova confirmação');
    await fail('UNAVAILABLE');
    expect(ui.text()).toContain('Leitura indisponível');
    expect(ui.text()).not.toContain('Aguardando nova confirmação');
    await ui.push(6);
    await fail('UNSTABLE');
    await ui.status('closed');
    expect(ui.text()).toContain('Desconectado');
    expect(ui.text()).not.toContain('Aguardando nova confirmação');
    await fail('DENIED');
    expect(ui.active.has(watch)).toBe(false);
    expect(ui.text()).not.toMatch(/Conciliação|Geração 6|Aguardando nova confirmação/);
  });
}

test('C21 · a reconexão recupera a geração confirmada e encerra a consulta periódica de contingência', async t => {
  const ui = await mount(t);
  await ui.select();
  await ui.status('closed');
  await ui.tick(2100);
  expect(reads(ui).length).toBeGreaterThan(1);
  await ui.status('live');
  await ui.push(3);
  const before = reads(ui).length;
  await ui.tick(2500);
  expect(reads(ui)).toHaveLength(before);
  expectDecision(ui);
});

test('C21 · vínculo atual da linha individual prevalece sobre a carteira e não habilita agente em pausa', async t => {
  const ui = await mount(t, { catalog: 5 });
  await ui.select();
  await ui.tap(/^J1 · Global ·/);
  expect(ui.names()).toContain('Abrir agente');
  // O trabalho continua registrado no quadro, mas o vínculo perdeu autorização.
  await ui.push(5, false);
  expect.soft(ui.names()).not.toContain('Abrir agente');
  await ui.push(6);
  expect(ui.text()).toContain('Geração 6');
  expect.soft(ui.names()).toContain('Abrir agente');
  await ui.tap(/^Pausar a visualização$/);
  expect(ui.names()).not.toContain('Abrir agente');
});

test('C21 · revogação remove a demanda e ignora publicação e leitura pendentes da assinatura antiga', async t => {
  const ui = await mount(t, { delayRead: true });
  await ui.select();
  await ui.push(3);
  const old = ui.active.get(watch);
  await act(async () => old.send({ version: 1, ok: false, code: 'DENIED' }));
  await ui.release(3);
  await act(async () => old.send(reply(live(4, old.input.production))));
  expect(ui.text()).toMatch(/Sem autorização de leitura/);
  expect(ui.text()).not.toMatch(/Conciliação|Definir taxa|Geração [34]/);
  expect(ui.active.has(watch)).toBe(false);
});

test('v1 · um servidor sem produção recebe somente versão e alvo e conserva a atualização pela carteira', async t => {
  const ui = await mount(t, { legacy: true });
  await ui.select();
  expect(ui.active.get(watch)?.input).toEqual({ version: 1, target });
  expect(ui.active.has(panorama)).toBe(true);
  await ui.push(3);
  await ui.page(3);
  expect(reads(ui).map(c => c.input)).toEqual([{ version: 1, target }]);
  expect(ui.text()).toContain('Geração 3');
  expect(ui.text()).toContain('Definir taxa');
});

// RPCs reais, leitor sintético. Só o serviço decide se a tentativa existe
// no corte solicitado e se a origem ainda está autorizada.
function replayServer(t, createMonitorService, agents) {
  const workspace = { id: 'orla', workspaceDirectory: fileURLToPath(plugin), projectDisplayName: 'Orla' };
  let authorized = true;
  const context = { paseo: { agents, workspaces: {
    list: async () => ({ entries: authorized ? [workspace] : [], pageInfo: { hasMore: false } }),
    ref: () => ({ refresh: async () => workspace }),
  } } };
  const frames = Array.from({ length: 5 }, (_, i) => ({ version: i + 1, value: { integrity: ref(i + 1) } }));
  const cut = { frames, snapshot: frames.at(-1), edition: 'edicao', coverage: 'full' };
  const service = createMonitorService({
    token: () => 'ensaio', now: () => Date.parse(checkedAt),
    reader: {
      listRunIds: () => ['conciliacao'],
      monitorStamp: () => ({ directory: workspace.workspaceDirectory, identity: 'origem', generation: 5, tip: 'ponta' }),
      readMonitorRun: () => cut, confirmMonitorRun: () => true,
      projectMonitor: (_, { generation = 5 }) => frame(generation),
      projectProduction: (_, { generation = 5 }) => row(generation),
      monitorHistory: () => ({ events: [], coverage: 'full', nextOffset: null }),
      monitorTiming: () => ({ elapsedMs: null, unionMs: null, effortMs: null, longest: [], open: [],
        coverage: 'partial', gaps: ['gap'], spans: [] }),
      monitorBalance: () => null,
    },
  });
  t.onTestFinished(service.dispose);
  return {
    call: (name, input) => service[name.slice('monitor.'.length)](input, context),
    revoke() { authorized = false; },
  };
}

async function fromAttempt(t, os) {
  const ui = await mount(t, { os, service: replayServer });
  await ui.select();
  await ui.tap(/^J1 · Global ·/);
  expect(ui.text()).toContain('Tentativa 1');
  await ui.tap(/^Ver no tempo$/);
  await ui.tap(/^Filtros$/);
  await ui.tap(/^Fase · Implementação$/);
  expect(ui.calls.findLast(c => c.name === 'monitor.events').input.filters).toEqual({ job: 'J1', phase: 'implementation' });
  return ui;
}

test.for(['web', 'android'])('R04/R11/C11 · %s · voltar ao contexto de J1 após visitar G4 anterior à tentativa', async (os, t) => {
  const ui = await fromAttempt(t, os);
  const selected = ui.active.get(watch).input;
  const query = { ...selected, generation: 4, production: true };
  expect(await ui.server.call('monitor.detail', { ...query, job: 'J1' })).toEqual({ version: 1, ok: false, code: 'MISSING' });
  expect(await ui.server.call('monitor.detail', query)).toMatchObject({ ok: true, data: {
    live: { target: selected.target, frame: { generation: 4, jobs: [] }, row: { generation: 4 } },
  } });

  await ui.tap(/^Anterior$/);
  const request = ui.calls.findLast(c => c.name === 'monitor.detail').input;
  expect(ui.text(), 'Consulta automática ' + JSON.stringify({ generation: request.generation, job: request.job }))
    .toContain('Reprodução · 4 de 5');
  expect(request).toEqual(query);
  expect(ui.text()).toContain('Definir taxa');
  expect(ui.text()).toContain('Fase · Implementação · J1');
  expect(ui.names()).not.toContain('Abrir agente');
  expect(ui.active.get(watch)?.input).toEqual(selected);

  await ui.tap(/^Voltar ao agora$/);
  expect(ui.text()).toContain('Geração 5');
  expect(ui.text()).toContain('Fase · Implementação · J1');
  await ui.tap(/^Voltar$/);
  expect(ui.text()).toContain('Tentativa 1');
  expect(ui.text()).toContain('J1 · Global');
  await ui.tap(/^Voltar ao contexto$/);
  await ui.tap(/^Voltar$/);
  expect(ui.focus()).toMatch(demand);
  expect(ui.offsets.at(-1)).toBe(216);
});

test('R04/R11/C11 · a revogação real durante o retorno de J1 descarta o contexto e a assinatura', async t => {
  const ui = await fromAttempt(t, 'android');
  const old = ui.active.get(watch);
  const previous = await ui.server.call('monitor.read', old.input);
  expect(previous.ok).toBe(true);
  ui.server.revoke();
  await ui.tap(/^Voltar$/);
  await act(async () => old.send(previous));
  expect(ui.text()).toContain('Sem autorização de leitura');
  expect(ui.text()).not.toMatch(/J1|Conciliação|Tentativa 1|Geração 5/);
  expect(ui.active.has(watch)).toBe(false);
});

test('C30 · Nome A–Z escolhido no primeiro lote ordena todos os projetos ao concluir o segundo', async t => {
  const page = (projectName, cursor = null) => reply({
    projects: [{ project: ref(projectName), projectName }], rows: [], checkedAt, unavailable: 0,
    partial: cursor !== null, cursor,
  });
  let finish;
  const second = new Promise(resolve => { finish = resolve; });
  const ui = await mount(t, { service: () => ({
    call(name, input) {
      if (name !== 'monitor.portfolio') throw Error('Consulta inesperada ' + name);
      return input.cursor ? second : page('A30-02', ref(2));
    },
  }) });
  const projects = () => ui.names().filter(name => /^A30-\d+$/.test(name));
  await ui.tap(/^Nome A–Z$/);
  expect(projects()).toEqual(['A30-02']);
  await act(async () => finish(page('A30-01')));
  expect(ui.text()).toContain('2 projetos');
  expect(projects()).toEqual(['A30-01', 'A30-02']);
});

import { monitorTiming, monitorBalance, monitorHistory } from '../core/monitor-history.mjs';

const instant = g => new Date(Date.parse(opened) + (g - 1) * 60_000).toISOString();

// A projeção real do motor distingue o vínculo confirmado do rótulo público
// do provedor. O Paseo simulado conhece uma única sessão no workspace.
async function privateProvider(t, missing) {
  const root = realpathSync(fileURLToPath(plugin)), runId = 'conciliacao';
  const attempt = { runId, assignmentId: 'teste', correlation: 'corr', adapter: 'paseo', authority: 'local',
    hostId: 'local', workspaceId: 'orla', cwd: root, executionId: 'sessao', started: instant(2), state: 'active',
    choice: { provider: 'mock', model: 'modelo-privado' }, sliceId: 'base', routingKey: 'RED', role: 'test-author' };
  if (missing !== 'prova') attempt.executionProof = correlatedProof({ root, runId, jobs: [attempt] }, attempt);
  const agent = { id: attempt.executionId, provider: attempt.choice.provider, cwd: root, workspaceId: 'orla',
    labels: { run: runId, assignment: attempt.assignmentId, correlation: attempt.correlation },
    createdAt: instant(2.5), status: 'running', archivedAt: null };
  const eligibility = ['RED', 'GREEN', 'review-technical', 'review-requirements', 'validate']
    .map((assignment, i) => ({ assignment, sliceId: i < 2 ? 'base' : 'global' }));
  const frames = [1, 2, 3].map(generation => {
    const at = instant(generation);
    const facts = generation === 1 ? [{ type: 'open', id: 'inicio', at }] : [];
    if (generation === 3 && missing !== 'início')
      facts.push({ type: 'active', id: 'ativo', at, assignmentId: attempt.assignmentId });
    return { version: generation, value: {
      root, runId, generation, transition: { generation, at, facts }, integrity: ref(generation),
      routing: { version: 3, rule: 2, kind: 'drill', route: 'short', eligibility,
        graph: [{ id: 'base', dependsOn: [], resources: [], criteria: [1] }] },
      phase: 'implementation', alignment: { status: 'READY' }, scheduler: { capacity: 1 }, limit: 10,
      current: { digest: 'r' }, pending: [], progress: [], jobs: generation === 3 ? [attempt] : [],
      waves: generation > 1 ? [{ id: 'onda', key: 'RED', ids: ['base'] }] : [],
      slices: [{ id: 'base', state: generation === 3 ? 'red' : 'ready' }],
    } };
  });
  const cut = { frames, snapshot: frames.at(-1), transitions: frames.map(f => f.value.transition),
    edition: 'edicao', coverage: 'full' };
  const service = (t, createMonitorService) => replayServer(t, options => createMonitorService({ ...options, reader: {
    ...options.reader, projectMonitor, projectProduction, monitorImpact, readMonitorRun: () => cut,
    monitorStamp: () => ({ ...options.reader.monitorStamp(), generation: frames.length }),
  } }), { ref: id => ({ refresh: async () => id === agent.id ? { agent } : null }) });
  const openAgent = vi.fn();
  const ui = await mount(t, { service, lifecycle: { workspace: 'orla', navigation: { openAgent } } });
  await ui.tap(/^Orla · D\d+/);
  const query = ui.active.get(watch).input;
  const input = { version: 1, target: query.target, generation: 3, job: 'J1', gesture: true };
  await ui.tap(/^Agentes$/);
  await ui.tap(/^J1 · /);
  return { ui, agent, openAgent, input, navigate: () => ui.server.call('monitor.navigate', input) };
}

test('C07/C23 · provedor privado confirmado abre a sessão autorizada apenas por gesto na ficha', async t => {
  const { ui, agent, openAgent, input } = await privateProvider(t);
  const { data } = await ui.server.call('monitor.read', ui.active.get(watch).input);
  expect(data.row.jobs).toMatchObject([{ key: 'J1', state: 'active', provider: null, started: instant(3) }]);
  expect(JSON.stringify(data)).not.toMatch(/"mock"|modelo-privado/);
  expect(openAgent).not.toHaveBeenCalled();
  expect.soft(ui.text()).not.toContain('Sem executor confirmado');
  await ui.tap(/^Abrir agente$/);
  expect(ui.calls.filter(c => c.name === 'monitor.navigate').map(c => c.input)).toEqual([input]);
  expect(openAgent.mock.calls).toEqual([[{ agentId: agent.id, serverId: 'local' }]]);
});

test('C07/C23 · provedor privado divergente invalida a sessão mesmo com as mesmas etiquetas', async t => {
  const { agent, navigate } = await privateProvider(t);
  expect(await navigate()).toEqual(reply({ kind: 'agent', agentId: agent.id }));
  agent.provider = 'codex';
  expect(await navigate()).toEqual({ version: 1, ok: false, code: 'UNLINKED' });
});

test.for(['prova', 'início'])('C07/C23 · provedor privado sem %s não permite navegação', async (missing, t) => {
  const { ui, navigate } = await privateProvider(t, missing);
  expect(ui.names()).not.toContain('Abrir agente');
  expect(await navigate()).toEqual({ version: 1, ok: false, code: 'UNLINKED' });
});

// A onda começa em G4 e termina em G5. O relógio avança um minuto por geração.
// O serviço usa o índice e o cálculo de janelas do núcleo para cada prefixo.
function waveServer(t, createMonitorService) {
  const frames = [1, 2, 3, 4, 5].map(generation => {
    const at = instant(generation), closed = generation === 5;
    const type = generation === 1 ? 'open' : closed ? 'finish' : 'phase';
    const transition = { generation, at, facts: [{ type, id: ref(generation), at }] };
    const wave = { id: 'primeira', ids: ['base'], integrated: closed, proof: closed ? { revision: 'r' } : undefined };
    return { version: generation, value: {
      integrity: ref(generation), runId: 'conciliacao', generation, transition,
      routing: { version: 3, rule: 2, graph: [{ id: 'base', dependsOn: [] }] },
      phase: closed ? 'closed' : 'implementation', finished: closed ? at : undefined,
      scheduler: { capacity: 1 }, limit: 10, alignment: { status: 'READY' }, current: { digest: 'r' },
      jobs: [], pending: [], progress: [], waves: generation >= 4 ? [wave] : [],
      slices: [{ id: 'base', state: closed ? 'integrated' : 'ready' }],
    } };
  });
  const cut = { frames, snapshot: frames.at(-1), transitions: frames.map(f => f.value.transition),
    edition: 'edicao', coverage: 'full' };
  function projectMonitor(_, { generation = 5 }) {
    const s = frames[generation - 1].value;
    return { ...frame(2), generation, at: s.transition.at,
      summary: s.finished ? { ...summary, phase: 'closed', group: 'closed', outcome: 'adverse' } : summary,
      waves: s.waves.map(w => ({ key: 'W1', stage: 'RED', slices: ['A'], integrated: w.integrated, point: null })),
      slices: [{ key: 'A', state: s.slices[0].state, dependsOn: [], jobs: [], reason: null,
        impact: 0, stages: ['RED', 'GREEN'], point: null }], total: 1, integrated: Number(!!s.finished) };
  }
  const reader = {
    readMonitorRun: () => cut, monitorTiming, monitorBalance, monitorHistory, projectMonitor,
    projectProduction(source, options) {
      const { generation, at, summary } = projectMonitor(source, options);
      return { ...row(2), generation, at, summary, complete: false, planVersion: null, tasks: [] };
    },
  };
  return replayServer(t, options => createMonitorService({ ...options, reader: { ...options.reader, ...reader } }));
}

test.for(['web', 'android'])('R04/R11/C11 · %s · o Histórico cruza a criação de W1 sem perder o Balanço', async (os, t) => {
  const ui = await mount(t, { os, service: waveServer });
  await ui.select();
  const channel = ui.active.get(watch);
  expect(channel).toBeDefined();
  const scoped = { wave: 'W1' };
  const last = () => ui.calls.findLast(c => c.name === 'monitor.detail').input;
  await ui.tap(/^Balanço$/);
  await ui.tap(/^Onda 1$/);
  expect(last()).toMatchObject({ generation: 5, window: scoped });
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Filtros$/);
  await ui.tap(/^Fase · Implementação$/);
  expect(ui.text()).toContain('Decorrido · 1 min');
  await ui.tap(/^Anterior$/);
  expect(last()).toMatchObject({ generation: 4, window: scoped });
  expect(ui.text()).toContain('Decorrido · indisponível');
  await ui.tap(/^Anterior$/);
  expect(ui.text(), 'G3 · ' + JSON.stringify({ window: last().window, assinatura: ui.active.get(watch) === channel }))
    .toContain('Reprodução · 3 de 5');
  expect(last()).toEqual({ version: 1, target: channel.input.target, generation: 3, production: true });
  expect(ui.text()).toContain('Decorrido · 2 min');
  expect(ui.text()).toContain('Fase · Implementação');
  expect(ui.active.get(watch)).toBe(channel);
  await ui.tap(/^Próximo$/);
  expect(last()).toMatchObject({ generation: 4, window: scoped });
  await ui.tap(/^Voltar ao agora$/);
  expect(ui.calls.findLast(c => c.name === 'monitor.events').input.filters).toEqual({ phase: 'implementation' });
  expect(ui.text()).toContain('Decorrido · 1 min');
  await ui.tap(/^Voltar$/);
  expect(last()).toMatchObject({ generation: 5, window: scoped });
  expect(ui.text()).toContain('Balanço · Término adverso');
  expect(ui.names()).toContain('Ciclo completo');
  expect(ui.active.get(watch)).toBe(channel);
  await ui.tap(/^Ciclo completo$/);
  await ui.tap(/^Histórico$/);
  expect(ui.text()).toContain('Decorrido · 4 min');
});

test('C11 · em G3 o serviço recorta o intervalo civil sem antecipar a seleção de W1', async t => {
  const ui = await mount(t, { service: waveServer });
  await ui.select();
  const input = { ...ui.active.get(watch).input, generation: 3 };
  const detail = window => ui.server.call('monitor.detail', { ...input, window });
  expect(await detail({ wave: 'W1' })).toEqual({ version: 1, ok: false, code: 'MISSING' });
  expect(await detail(undefined)).toMatchObject({ ok: true, data: { timing: { elapsedMs: 120000 } } });
  expect(await detail({ from: instant(2), to: instant(5) })).toMatchObject({ ok: true, data: { timing: { elapsedMs: 60000 } } });
  expect(await detail({ from: instant(4), to: instant(5) })).toMatchObject({ ok: true,
    data: { timing: { elapsedMs: null, coverage: 'unknown', spans: [] } } });
});


test('C20 · a carteira contabiliza apenas a edição vigente e mantém o homônimo independente', async t => {
  const old = row(2);
  const edition = (alias, i) => ({ ...row(2), summary: { ...summary, alias },
    target: { ...target, run: ref(i), edition: ref('E' + i) } });
  const updated = { ...edition('D2', 2), replaces: { target: old.target, generation: 2 } };
  const other = edition('D3', 3);
  const second = ordem9Page([updated, other]);
  second.data.projects = second.data.projects.slice(0, 1);
  const ui = await ordem9List(t, 'Projetos', ordem9Page([old], ref('page2')), second);
  expect(ui.names()).toContain('Demandas 2 · Orla');
  expect(ui.names()).toContain('Tarefas 2 · Orla');
  await ui.tap(/^Demandas 2 · Orla$/);
  expect(ui.names().filter(label => /^Orla · D\d · Conciliação$/.test(label)).sort())
    .toEqual(['Orla · D2 · Conciliação', 'Orla · D3 · Conciliação']);
  expect(ui.names()).toContain('Edição anterior · D1');
});

function ordem9Zenite(generation) {
  const r = row(generation);
  return { ...r, target: { project: ref('Zenite'), run: ref(2), edition: ref('E2') },
    projectName: 'Zênite', title: 'Ajustes', summary: { ...r.summary, alias: 'D2' } };
}

function ordem9Page(rows, cursor = null) {
  return reply({ rows, projects: rows.map(r => ({ project: r.target.project, projectName: r.projectName })),
    checkedAt, unavailable: 0, partial: cursor !== null, cursor });
}

async function filaComCursor(t) {
  const ui = await mount(t);
  const watch = ui.active.get(panorama);
  const publish = page => act(async () => watch.send(page));
  const fail = code => publish({ version: 1, ok: false, code });
  await publish(ordem9Page([{ ...row(2), title: 'Foco inicial' }]));
  await ui.tap(/^Operação$/);
  await ui.tap(/^Backlog$/);
  await ui.setSearch('Foco');
  expect(ui.names()).toContain('Orla · D1 · Foco inicial');
  await publish(ordem9Page([{ ...ordem9Zenite(2), title: 'Foco descartado' }], ref('pendente')));
  return { ui, publish, fail };
}

test('C30 · cursor expirado durante a varredura da watch preserva a fila e a busca após reconfirmação', async t => {
  const { ui, publish, fail } = await filaComCursor(t);
  await fail('EXPIRED');
  await publish(ordem9Page([{ ...row(3), title: 'Foco atualizado' }], ref('novo')));
  await publish(ordem9Page([{ ...ordem9Zenite(4), title: 'Foco em execução' }]));
  expect(ui.search()).toBe('Foco');
  expect(ui.names()).toContain('Orla · D1 · Foco atualizado');
  expect(ui.text()).not.toMatch(/Foco inicial|Foco descartado|Foco em execução/);
  await ui.tap(/^Limpar filtros$/);
  expect(ui.text()).toContain('Foco em execução');
  await ui.tap(/^Voltar$/);
  expect(ui.names()).toContain('Demandas 1 · Orla');
});

test('C30 · DENIED após expiração de cursor apaga a busca e rejeita a publicação tardia', async t => {
  const { ui, publish, fail } = await filaComCursor(t);
  await fail('EXPIRED');
  await fail('DENIED');
  await publish(ordem9Page([row(3)]));
  await ui.tick(5000);
  expect(ui.text()).toMatch(/Sem autorização de leitura/);
  expect(ui.text()).not.toMatch(/Orla|Foco|Conciliação/);
  expect(ui.search()).toBeUndefined();
  expect(ui.active.has(panorama)).toBe(false);
});

test('C30 · troca de edição na reconfirmação do cursor não herda a busca privada da fila', async t => {
  const { ui, publish, fail } = await filaComCursor(t);
  await fail('EXPIRED');
  await publish(ordem9Page([{ ...row(2), target: { ...target, edition: ref('nova') } }]));
  expect(ui.search()).not.toBe('Foco');
  expect(ui.text()).not.toMatch(/Foco inicial|Foco descartado/);
  expect(ui.names()).not.toContain('Limpar filtros');
});

async function ordem9List(t, section, first, second) {
  const ui = await mount(t, { service: () => ({
    call(name, input) {
      if (name !== 'monitor.portfolio') throw Error('Consulta inesperada ' + name);
      return input.cursor ? second : first;
    },
  }) });
  if (section === 'Demandas') {
    await ui.tap(/^Operação$/);
    await ui.tap(/^Filtros$/);
  }
  const labels = section === 'Projetos' ? /^(Orla|Zênite)$/ : /^(Orla · D1 · Conciliação|Zênite · D2 · Ajustes)$/;
  const order = () => ui.names().filter(n => labels.test(n)).map(n => n.split(' · ')[0]);
  return { ...ui, order };
}

test.for([
  { section: 'Projetos', order: 'Prioridade' },
  { section: 'Demandas', order: 'Prioridade' },
  { section: 'Demandas', order: 'Nome A–Z' },
])('C30 · Ordem9 · $section · $order considera o segundo lote ao completar a leitura', async ({ section, order }, t) => {
  // Em A–Z, Ajustes deve preceder Conciliação mesmo com a decisão em Orla.
  const byName = order === 'Nome A–Z';
  let finish;
  const second = new Promise(resolve => { finish = resolve; });
  const ui = await ordem9List(t, section, ordem9Page([row(byName ? 3 : 2)], ref('page2')), second);
  if (byName) await ui.tap(/^Nome A–Z$/);
  expect(ui.text()).toContain('leitura parcial');
  expect(ui.order()).toEqual(['Orla']);
  await act(async () => finish(ordem9Page([ordem9Zenite(byName ? 2 : 3)])));
  expect(ui.text()).not.toContain('leitura parcial');
  expect(ui.text()).toContain('Decisão');
  expect(ui.order()).toEqual(['Zênite', 'Orla']);
});

test.for(['Projetos', 'Demandas'])('C21/C30 · Ordem9 · %s · reaplicar Prioridade fixa a nova ordem nas atualizações seguintes', async (section, t) => {
  // Sem decisão, o prazo vencido põe Orla à frente. A decisão em Zênite prevalece sobre o prazo.
  const orla = { ...row(2), deadline: at };
  const ui = await ordem9List(t, section, ordem9Page([orla, ordem9Zenite(2)]));
  const publish = rows => act(async () => ui.active.get(panorama).send(ordem9Page(rows)));
  expect(ui.order()).toEqual(['Orla', 'Zênite']);
  expect(ui.text()).not.toContain('Decisão');
  const before = [...ui.offsets];
  await publish([ordem9Zenite(3), orla]);
  expect(ui.text()).toContain('Decisão');
  expect(ui.order()).toEqual(['Orla', 'Zênite']);
  expect(ui.offsets).toEqual(before);

  await ui.tap(/^Prioridade$/);
  expect(ui.order()).toEqual(['Zênite', 'Orla']);
  const after = [...ui.offsets];
  await publish([orla, ordem9Zenite(4)]);
  expect(ui.text()).not.toContain('Decisão');
  expect(ui.order()).toEqual(['Zênite', 'Orla']);
  expect(ui.offsets).toEqual(after);
  await ui.tap(/^Prioridade$/);
  expect(ui.order()).toEqual(['Orla', 'Zênite']);
});

// O gesto precisa do Pressable original entre pressIn e pressOut. As duas
// respostas passam pelo contrato e pelo coletor do Monitor, inclusive em Orla.
const perfisGesto10 = ['web', 'android'].flatMap(os =>
  ['Projetos', 'Demandas'].map(section => ({ os, section })));

async function gesto10(t, { os, section }, useSubscription) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  vi.useFakeTimers();
  const projects = section === 'Projetos';
  const cursor = ref('gesto10');
  let finish, tree;
  const pending = new Promise(resolve => { finish = resolve; });
  const calls = [];
  const sdk = {
    useSubscription,
    useRpc: rpc => async input => {
      calls.push({ name: rpc.name, input: rpc.input.parse(input) });
      if (rpc.name === 'monitor.portfolio')
        return rpc.output.parse(input.cursor ? await pending : ordem9Page([row(2)], cursor));
      if (rpc.name === 'monitor.read') return rpc.output.parse(reply(live(2, input.production)));
      throw Error('Consulta inesperada ' + rpc.name);
    },
  };
  const native = { Platform: { OS: os }, Text: 'Text', View: 'View', Pressable: 'Pressable',
    useWindowDimensions: () => ({ width: os === 'web' ? 1440 : 412, fontScale: 1 }),
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    BackHandler: { addEventListener: () => ({ remove() {} }) } };
  const primitives = { FlatList, ScrollView: 'ScrollView', Icon: 'Icon', TextInput: 'TextInput' };
  const mod = { exports: {} };
  load(mod, mod.exports, name => name === 'react-native' ? native : name === '@getpaseo/plugin/client' ? sdk :
    name === '@getpaseo/plugin/client/ui' ? primitives : requireReact(name));
  t.onTestFinished(async () => {
    await act(async () => tree?.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  await act(async () => {
    tree = create(h(mod.exports.Monitor, { host: { id: 'local' }, layout: { platform: os, compact: os === 'android' },
      theme: { colors: {} } }));
  });
  const buttons = () => tree.root.findAllByType('Pressable').filter(n => !n.props.disabled);
  const labels = () => buttons().map(n => n.props.accessibilityLabel);
  const text = () => tree.root.findAllByType('Text').map(n => n.children.join('')).join(' ');
  const reads = () => calls.filter(c => c.name === 'monitor.read').map(c => c.input.target);
  if (!projects) await act(async () => buttons().find(n => n.props.accessibilityLabel === 'Operação').props.onPress());

  const original = projects ? 'Orla' : 'Orla · D1 · Conciliação';
  const priority = projects ? 'Zênite' : 'Orla · D3 · Importação';
  const order = () => labels().filter(n => n === original || n === priority);
  expect(calls.filter(c => c.name === 'monitor.portfolio').map(c => c.input.cursor)).toEqual([undefined, cursor]);
  expect(text()).toContain('leitura parcial');
  expect(order()).toEqual([original]);
  const index = labels().indexOf(original);
  const hit = buttons()[index];
  await act(async () => hit.props.onPressIn());
  const release = hit.props.onPressOut;

  // Outra demanda da mesma Orla. Em Projetos a decisão pertence a Zênite,
  // na fila pertence à própria segunda demanda de Orla.
  const r = row(projects ? 2 : 3);
  const other = { ...r, target: { ...target, run: ref(3), edition: ref('E3') },
    title: 'Importação', summary: { ...r.summary, alias: 'D3' } };
  const continuation = ordem9Page(projects ? [other, ordem9Zenite(3)] : [other]);
  return { projects, text, labels, reads, hit, order, original, priority, continuation,
    complete: () => act(async () => finish(continuation)),
    deny: () => act(async () => finish({ version: 1, ok: false, code: 'DENIED' })),
    release: () => act(async () => release()),
    checkHeld() {
      expect.soft(labels().indexOf(original), 'posição antes de soltar').toBe(index);
      expect.soft(buttons()[labels().indexOf(original)] === hit, 'identidade do controle').toBe(true);
      expect.soft(typeof hit.props.onPressOut, 'soltura ainda disponível').toBe('function');
      expect(reads()).toEqual([]);
    },
  };
}

async function finalizarGesto(ui, end) {
  await ui.release();
  expect(ui.text()).not.toContain('leitura parcial');
  expect(ui.order()).toEqual([ui.priority, ui.original]);
  expect(ui.reads()).toEqual([]);
  if (ui.projects) {
    expect(ui.labels()).toContain('Demandas 2 · Orla');
    expect(ui.hit.props.accessibilityState.expanded).toBe(false);
  }
  if (end === 'cancelar') return;
  await act(async () => ui.hit.props.onPress());
  if (ui.projects) {
    expect(ui.hit.props.accessibilityState.expanded).toBe(true);
    expect(ui.labels()).toContain('Entregues 0 · Orla');
    expect(ui.labels()).not.toContain('Entregues 0 · Zênite');
  } else {
    expect(ui.reads()).toEqual([target]);
    expect(ui.labels()).toContain('Fluxo');
  }
}

for (const end of ['soltar', 'cancelar']) {
  test.for(perfisGesto10)('C30 · Gesto10 · $os · $section · Orla atravessa lotes sem deslocar o alvo até ' + end, async (profile, t) => {
    const ui = await gesto10(t, profile);
    await ui.complete();
    ui.checkHeld();
    await finalizarGesto(ui, end);
  });
}

test.for(perfisGesto10)('C30 · Gesto10 · $os · $section · revogação descarta o alvo antes da soltura tardia', async (profile, t) => {
  const ui = await gesto10(t, profile);
  const revoked = () => {
    expect(ui.text()).toContain('Sem autorização de leitura');
    expect([ui.text(), ...ui.labels()].join(' ')).not.toMatch(/Orla|Conciliação|Importação/);
    expect(ui.reads()).toEqual([]);
  };
  await ui.deny();
  revoked();
  await ui.release();
  revoked();
});

// O canal só abre após a última página do RPC. Publicar pelo canal real do
// componente cria outro coletor e valida novamente os DTOs, sem soltar o dedo.
async function gesto11(t, profile) {
  let publish;
  const ui = await gesto10(t, profile, function useSubscription(channel, input, receive) {
    React.useLayoutEffect(() => {
      if (channel.name !== panorama) return;
      channel.input.parse(input);
      publish = value => act(async () => receive(channel.event.parse(value)));
    }, [channel, input, receive]);
    return { status: 'live' };
  });
  expect(publish).toBeUndefined();
  await ui.complete();
  ui.checkHeld();
  expect(ui.order()).toEqual([ui.original]);
  expect(publish).toBeTypeOf('function');
  const last = ui.continuation.data;
  // A continuação já contém cada projeto uma vez, inclusive Orla.
  const entire = reply({ ...last, rows: [row(2), ...last.rows] });
  if (profile.paged) {
    await publish(ordem9Page([row(2)], ref('gesto11')));
    ui.checkHeld();
    await publish(ui.continuation);
  } else {
    await publish(entire);
  }
  expect(ui.text()).toContain('Ao vivo');
  return { ui, publish, entire };
}

test.for([
  { os: 'web', section: 'Projetos', paged: false, end: 'soltar' },
  { os: 'android', section: 'Projetos', paged: true, end: 'cancelar' },
  { os: 'web', section: 'Demandas', paged: true, end: 'soltar' },
  { os: 'android', section: 'Demandas', paged: false, end: 'cancelar' },
])('C30 · Gesto11 · $os · $section · publicação equivalente preserva o alvo até $end', async (profile, t) => {
  const { ui } = await gesto11(t, profile);
  ui.checkHeld();
  expect.soft(ui.order()[0], 'primeiro alvo durante a publicação').toBe(ui.original);
  await finalizarGesto(ui, profile.end);
});

test('C30 · Gesto11 · revogação após publicação equivalente prevalece sobre o toque e a publicação tardia', async t => {
  const { ui, publish, entire } = await gesto11(t, { os: 'android', section: 'Demandas' });
  const revoked = () => {
    expect(ui.text()).toContain('Sem autorização de leitura');
    expect([ui.text(), ...ui.labels()].join(' ')).not.toMatch(/Orla|Conciliação|Importação/);
    expect(ui.reads()).toEqual([]);
  };
  await publish({ version: 1, ok: false, code: 'DENIED' });
  revoked();
  await ui.release();
  await publish(entire);
  revoked();
});

test.for(['web', 'android'])('C21 · Confirmacao11 · %s · trocar para Agentes após UNSTABLE conserva a espera até reconfirmar', async (os, t) => {
  const ui = await mount(t, { os, catalog: 5 });
  await ui.select();
  const channel = ui.active.get(watch);
  const before = reads(ui).length;
  const status = () => ui.text().match(/Aguardando nova confirmação|Desconectado|Ao vivo/g);
  await act(async () => channel.send({ version: 1, ok: false, code: 'UNSTABLE' }));
  expect(status()).toEqual(['Aguardando nova confirmação']);
  await ui.tap(/^Agentes$/);
  expect(ui.text()).toContain('Agentes e tentativas');
  expect(ui.active.get(watch)).toBe(channel);
  expect.soft(status(), 'ao abrir Agentes').toEqual(['Aguardando nova confirmação']);
  await ui.tick(1999);
  expect(reads(ui)).toHaveLength(before);
  expect.soft(status(), 'antes da releitura').toEqual(['Aguardando nova confirmação']);
  await ui.tick(1);
  expect(reads(ui)).toHaveLength(before + 1);
  expect(ui.active.get(watch)).toBe(channel);
  expect(ui.text()).toContain('Agentes e tentativas');
  expect(status()).toEqual(['Ao vivo']);
});

// C11 manteve A sob o dedo em leituras equivalentes. Aqui só B avança.
// O primeiro lote e a assinatura usam o coletor do Monitor e os DTOs reais.
async function gesto12(t, { os, section, paged }) {
  const projects = section === 'Projetos';
  const a = row(2), c = ordem9Zenite(3);
  const b = { ...row(1), projectName: projects ? 'Atlas' : 'Orla', title: 'Importação',
    target: { project: projects ? ref('Atlas') : target.project, run: ref(3), edition: ref('E3') },
    summary: { ...summary, alias: 'D3' }, deadline: at };
  // O prazo põe B antes de A. Ao iniciar, B sai da fila de pedidos, mas continua autorizada.
  const started = { ...b, generation: 2, started: true, tasks: b.tasks.map(task => ({ ...task, state: 'running' })) };
  const page = (rows, cursor = null) => {
    const result = ordem9Page(rows, cursor);
    result.data.projects = [...new Map(result.data.projects.map(p => [p.project, p])).values()];
    return result;
  };
  const first = page([a, b], paged ? ref('gesto12') : null);
  let finish, publish, tree;
  const second = new Promise(resolve => { finish = resolve; });
  const openedTargets = [];
  const sdk = {
    useRpc: rpc => async input => {
      rpc.input.parse(input);
      if (rpc.name === 'monitor.portfolio') return rpc.output.parse(input.cursor ? await second : first);
      if (rpc.name === 'monitor.read') {
        openedTargets.push(input.target);
        return rpc.output.parse(reply(live(2, input.production)));
      }
      throw Error('Consulta inesperada ' + rpc.name);
    },
    useSubscription(channel, input, receive) {
      React.useLayoutEffect(() => {
        if (channel.name !== panorama) return;
        channel.input.parse(input);
        publish = rows => act(async () => receive(channel.event.parse(page(rows))));
        return () => { publish = undefined; };
      }, [channel, input, receive]);
      return { status: 'live' };
    },
  };
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  vi.useFakeTimers();
  t.onTestFinished(async () => {
    await act(async () => tree?.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const native = { Platform: { OS: os }, Text: 'Text', View: 'View', Pressable: 'Pressable',
    useWindowDimensions: () => ({ width: os === 'web' ? 1440 : 412, fontScale: 1 }),
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    BackHandler: { addEventListener: () => ({ remove() {} }) } };
  const primitives = { FlatList, ScrollView: 'ScrollView', Icon: 'Icon', TextInput: 'TextInput' };
  const mod = { exports: {} };
  load(mod, mod.exports, name => name === 'react-native' ? native : name === '@getpaseo/plugin/client' ? sdk :
    name === '@getpaseo/plugin/client/ui' ? primitives : requireReact(name));
  await act(async () => {
    tree = create(h(mod.exports.Monitor, { host: { id: 'local' }, layout: { platform: os, compact: os === 'android' },
      theme: { colors: {} } }));
  });

  const buttons = () => tree.root.findAllByType('Pressable').filter(n => !n.props.disabled);
  const labels = () => buttons().map(n => n.props.accessibilityLabel);
  const text = () => tree.root.findAllByType('Text').map(n => n.children.join('')).join(' ');
  const tap = name => act(async () => buttons()[labels().indexOf(name)].props.onPress());
  if (!projects) await tap('Operação');
  if (!paged) {
    if (projects && !labels().includes('Pedidos na fila')) await tap('Ordenar e filtrar');
    await tap(projects ? 'Pedidos na fila' : 'Backlog');
  }
  const [A, B, C] = [a, b, c].map(r => projects ? r.projectName : [r.projectName, r.summary.alias, r.title].join(' · '));
  const order = () => labels().filter(n => [A, B, C].includes(n));
  expect(order()).toEqual([B, A]);
  expect(text().includes('leitura parcial')).toBe(paged);
  expect(text()).not.toContain('Em andamento');
  const position = labels().indexOf(A);
  const hit = buttons()[position];
  // Sem cursor, a versão anterior não escuta pressIn. Mesmo assim envie a atualização
  // para que a prova meça o deslocamento visível, inclusive quando faltar o manipulador.
  await act(async () => hit.props.onPressIn?.());
  const release = hit.props.onPressOut;
  if (paged) {
    await act(async () => finish(page([c])));
    expect(labels().indexOf(A), 'após completar o segundo lote').toBe(position);
  }
  await publish(paged ? [c, started, a] : [started, a]);
  expect.soft(order().indexOf(A), 'posição de A entre as linhas enquanto B avança').toBe(1);
  expect.soft(labels().indexOf(A), 'posição do controle antes de soltar').toBe(position);
  expect.soft(buttons()[labels().indexOf(A)] === hit, 'mesmo controle pressionado').toBe(true);
  expect(openedTargets).toEqual([]);
  await act(async () => release?.());
  expect(text()).not.toContain('leitura parcial');
  expect(order()).toEqual(paged ? [C, B, A] : [A]);
  expect(openedTargets).toEqual([]);
  if (paged) {
    expect(text()).toContain('Em andamento');
    expect(text()).toContain('Decisão');
  } else {
    const filter = projects ? 'Pedidos na fila' : 'Backlog';
    expect(buttons()[labels().indexOf(filter)].props.accessibilityState.selected).toBe(true);
  }
  return { projects, hit, openedTargets, labels, text, tap, order, A, B };
}

test.for(perfisGesto10.flatMap(p => [true, false].map(paged => ({ ...p, paged }))))(
  'C30 · Gesto12 · $os · $section · cursor inicial $paged · avanço de B preserva A até o fim do toque',
  async (profile, t) => {
    const ui = await gesto12(t, profile);
    // Alternar os desfechos cobre ativação e cancelamento nas duas seções sem repetir a matriz.
    if (profile.paged === (profile.os === 'web')) {
      await act(async () => ui.hit.props.onPress());
      if (ui.projects) {
        expect(ui.labels()).toContain('Entregues 0 · Orla');
        expect(ui.labels()).not.toContain('Entregues 0 · Atlas');
      } else {
        expect(ui.openedTargets).toEqual([target]);
        expect(ui.labels()).toContain('Fluxo');
      }
    } else {
      if (ui.projects) expect(ui.hit.props.accessibilityState.expanded).toBe(false);
      if (!profile.paged) {
        await ui.tap('Limpar filtros');
        expect(ui.order()).toEqual([ui.B, ui.A]);
        expect(ui.text()).toContain('Em andamento');
      }
      expect(ui.openedTargets).toEqual([]);
    }
  });

test.for([{ os: 'web', section: 'Projetos' }, { os: 'android', section: 'Demandas' }])(
  'C30 · Gesto12 · $section · retirada de A na carteira autorizada é imediata mesmo antes de soltar',
  async (profile, t) => {
    const { ui, publish, entire } = await gesto11(t, profile);
    ui.checkHeld();
    // Em Demandas, Orla segue presente com D3. Em Projetos, resta apenas Zênite.
    const allowed = entire.data.rows.filter(r => ui.projects ? r.target.project !== target.project : r.target.run !== target.run);
    await publish(ordem9Page(allowed));
    const removed = () => {
      expect(ui.order()).toEqual([ui.priority]);
      expect(ui.text()).not.toContain('Conciliação');
      expect(ui.reads()).toEqual([]);
    };
    removed();
    await ui.release();
    removed();
  });

async function pausedAndroid(t) {
  const changes = new Set(), events = [];
  const AppState = { currentState: 'active', addEventListener(type, handler) {
    if (type === 'change') changes.add(handler);
    return { remove: () => changes.delete(handler) };
  } };
  const change = value => act(async () => {
    AppState.currentState = value;
    for (const fn of changes) fn(value);
  });
  let enable;
  const reader = new Promise(resolve => { enable = resolve; });
  const AccessibilityInfo = {
    isScreenReaderEnabled: () => reader,
    sendAccessibilityEvent(node, event) { events.push([node.accessibilityLabel, event]); },
  };
  const ui = await mount(t, { catalog: 4, os: 'android', lifecycle: { AppState, AccessibilityInfo } });
  await ui.select();
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Anterior$/);
  expect(ui.text()).toContain('3 de 4');
  expect(ui.names()).toContain('Voltar ao agora');
  await change('background');
  await ui.tick(22000);
  expect(ui.active.has(watch)).toBe(false);
  ui.deferRead();
  await ui.page(5);
  await change('active');
  await ui.tick(250);
  expect(events).toEqual([]);
  await ui.push(5);
  await ui.tick(250);
  expect(ui.text()).toContain('3 de 4');
  expect(ui.names()).toContain('Voltar ao agora');
  return { ui, events, readerReady: () => act(async () => enable(true)) };
}

test('FocoC22 · Android recupera uma vez o foco acessível do Histórico pausado após reconfirmar o corte', async t => {
  const { ui, events, readerReady } = await pausedAndroid(t);
  await readerReady();
  await ui.tick(250);
  expect(events).toEqual([['Voltar ao agora', 'focus']]);
  await ui.push(6);
  await ui.tick(250);
  expect(events).toHaveLength(1);
  await ui.tap(/^Voltar ao agora$/);
  expect(ui.text()).toContain('Geração 6');
});

test('FocoC22 · Android descarta o foco tardio se o acesso for revogado durante a retomada', async t => {
  const { ui, events, readerReady } = await pausedAndroid(t);
  const old = ui.active.get(watch);
  await act(async () => old.send({ version: 1, ok: false, code: 'DENIED' }));
  await readerReady();
  await ui.release(4);
  await act(async () => old.send(reply(live(6, old.input.production))));
  await ui.tick(250);
  expect(events).toEqual([]);
  expect(ui.names()).not.toContain('Voltar ao agora');
  expect(ui.text()).toContain('Sem autorização de leitura');
  expect(ui.active.has(watch)).toBe(false);
});


function appC22() {
  const changes = new Set(), events = [];
  const AppState = {
    currentState: 'active',
    addEventListener(type, fn) {
      if (type === 'change') changes.add(fn);
      return { remove: () => changes.delete(fn) };
    },
  };
  const step = value => act(async () => {
    AppState.currentState = value;
    for (const fn of changes) fn(value);
  });
  const AccessibilityInfo = {
    isScreenReaderEnabled: async () => true,
    sendAccessibilityEvent: (node, event) => events.push([node.accessibilityLabel, event]),
  };
  return { lifecycle: { AppState, AccessibilityInfo }, events, step };
}

for (const order of ['lista', 'detalhe']) test('Retomada C22 · duas telas globais, primeira em ' + order, async t => {
  const { lifecycle, events, step } = appC22();
  lifecycle.shared = true;
  const make = () => mount(t, { catalog: 4, os: 'android', lifecycle });
  const one = await make();
  const two = await make();
  const [list, detail] = order === 'lista' ? [one, two] : [two, one];
  await detail.select();
  await detail.tap(/^Histórico$/);
  await detail.tap(/^Anterior$/);
  expect(detail.text()).toContain('3 de 4');
  expect(list.names()).toContain('Demandas 1 · Orla');
  await step('background');
  await detail.tick(23000);
  await step('active');
  await detail.tick(350);
  expect.soft(list.active.has(watch), 'A lista continua na origem').toBe(false);
  expect.soft(detail.active.has(watch), 'A tela pausada recupera o histórico').toBe(true);
  expect.soft(detail.text()).toContain('3 de 4');
  expect.soft(events).toEqual([['Voltar ao agora', 'focus']]);
});

for (const cause of ['cabeçalhos', 'lista menor', 'cursor', 'canal fechado', 'negada', 'remoção confirmada']) {
  test('Retomada C22 · Histórico e foco após ' + cause, async t => {
    const { lifecycle, events, step } = appC22();
    lifecycle.headers = cause === 'remoção confirmada' || cause === 'cabeçalhos' || cause === 'lista menor';
    const ui = await mount(t, { catalog: 4, os: 'android', lifecycle });
    await ui.select();
    await ui.tap(/^Histórico$/);
    await ui.tap(/^Pausar a visualização$/);
    expect(ui.names()).toContain('Voltar ao agora');
    if (cause === 'canal fechado') await ui.status('closed');
    await step('background');
    if (cause === 'cabeçalhos') lifecycle.subscription.error();
    if (cause === 'remoção confirmada') {
      lifecycle.subscription.error();
      lifecycle.subscription.snapshot(lifecycle.workspacePage([]));
      lifecycle.subscription.snapshot(lifecycle.workspacePage(['one', 'two']));
    }
    if (cause === 'lista menor') lifecycle.subscription.snapshot(lifecycle.workspacePage(['one']));
    if (cause === 'cursor') lifecycle.expire = true;
    if (cause === 'negada') lifecycle.deny = true;
    await ui.tick(22500);
    lifecycle.remote = true;
    await ui.page(5);
    await step('active');
    // Entregar a resposta da repetição antes do temporizador de foco criado pelo React.
    await ui.tick(2000);
    await ui.tick(600);
    if (cause === 'negada' || cause === 'remoção confirmada') {
      expect(ui.active.has(watch)).toBe(false);
      expect(events).toEqual([]);
      expect(ui.names()).not.toContain('Voltar ao agora');
      return;
    }
    expect(ui.active.has(watch)).toBe(true);
    expect(ui.text()).toContain('4 de 4');
    expect(events).toEqual([['Voltar ao agora', 'focus']]);
    await ui.push(5);
    await ui.tap(/^Voltar ao agora$/);
    expect(ui.text()).toContain('Geração 5');
  });
}

for (const [scope, order] of [
  ['painel', 'durante'], ['painel', 'antes'], ['global', 'antes'], ['painel', 'retirada'], ['painel', 'sem novo aviso'],
]) test('Retomada R8 · interrupção da lista · ' + scope + ' · ' + order, async t => {
  const { lifecycle, events, step } = appC22();
  lifecycle.headers = true;
  if (scope === 'painel') lifecycle.workspace = 'one';
  const ui = await mount(t, { catalog: 4, os: 'android', lifecycle });
  await ui.select();
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Anterior$/);
  expect(ui.text()).toContain('3 de 4');
  if (order !== 'antes') await step('background');
  await act(async () => { lifecycle.subscription.error(); });
  if (order === 'antes') await step('background');
  await ui.tick(22000);
  if (order === 'retirada') lifecycle.subscription.snapshot(lifecycle.workspacePage(['two']));
  if (order !== 'sem novo aviso') lifecycle.subscription.snapshot(lifecycle.workspacePage(['one', 'two']));
  lifecycle.remote = true;
  await ui.page(5);
  await step('active');
  await ui.tick(500);
  if (order === 'retirada') {
    expect(ui.active.has(watch)).toBe(false);
    expect(ui.names()).not.toContain('Voltar ao agora');
    expect(events).toEqual([]);
    return;
  }
  expect.soft(ui.active.has(watch)).toBe(true);
  expect.soft(ui.text()).toContain('3 de 4');
  expect.soft(events).toEqual([['Voltar ao agora', 'focus']]);
});

for (const revoked of [false, true]) test('C22 · aguardar a janela do Android antes de devolver o foco · ' + (revoked ? 'revogada' : 'autorizada'), async t => {
  const { lifecycle, events, step } = appC22();
  const callbacks = { blur: new Set(), focus: new Set() };
  const local = lifecycle.AppState.addEventListener;
  lifecycle.AppState.addEventListener = (name, handler) => {
    if (!callbacks[name]) return local(name, handler);
    callbacks[name].add(handler);
    return { remove: () => callbacks[name].delete(handler) };
  };
  const notify = name => act(async () => { for (const action of callbacks[name]) action(); });
  const ui = await mount(t, { catalog: 4, os: 'android', lifecycle });
  await ui.select();
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Anterior$/);
  await notify('blur');
  await step('background');
  await ui.tick(23000);
  await step('active');
  await ui.tick(450);
  expect(ui.text()).toContain('3 de 4');
  expect.soft(events, 'A janela ainda está sem foco').toEqual([]);
  if (revoked) await act(async () => ui.active.get(watch).send({ version: 1, ok: false, code: 'DENIED' }));
  await notify('focus');
  await ui.tick(400);
  expect(events).toEqual(revoked ? [] : [['Voltar ao agora', 'focus']]);
  await notify('blur');
  await notify('focus');
  await ui.tick(400);
  expect(events).toHaveLength(revoked ? 0 : 1);
});

for (const end of ['estável', 'navegação', 'revogação']) test('R9 C22 · foco do Histórico após montagem da janela · ' + end, async t => {
  const { lifecycle, events, step } = appC22();
  let rect = [0, 0, 0, 0];
  lifecycle.measureNow = callback => callback(...rect);
  const ui = await mount(t, { catalog: 4, os: 'android', lifecycle });
  await ui.select();
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Anterior$/);
  await step('background');
  await ui.tick(23000);
  await step('active');
  await ui.tick(400);
  expect(ui.text()).toContain('3 de 4');
  expect.soft(events, 'A janela ainda não posicionou o controle').toEqual([]);
  rect = [154, 600, 134, 48];
  await ui.tick(100);
  rect = [154, 588, 134, 48];
  expect.soft(events, 'O controle ainda está mudando de posição').toEqual([]);
  if (end === 'navegação') await ui.tap(/^Voltar ao agora$/);
  if (end === 'revogação') await act(async () =>
    ui.active.get(watch).send({ version: 1, ok: false, code: 'DENIED' }));
  await ui.tick(1300);
  expect(events).toEqual(end === 'estável' ? [['Voltar ao agora', 'focus']] : []);
  if (end === 'revogação') expect(ui.names()).not.toContain('Voltar ao agora');
});

for (const exit of ['histórico', 'outra aba', 'revogação']) {
  test('R9b C22 · leitor ainda retomando com geometria válida e ' + exit, async t => {
    const { lifecycle, events, step } = appC22();
    const received = [];
    let ready = false;
    // A árvore nativa já tem coordenadas, mas o leitor ainda está ocupando o foco da janela.
    lifecycle.measureNow = cb => cb(154, 600, 134, 48);
    const send = lifecycle.AccessibilityInfo.sendAccessibilityEvent;
    lifecycle.AccessibilityInfo.sendAccessibilityEvent = (node, kind) => {
      send(node, kind);
      if (ready) received.push(node.accessibilityLabel);
    };
    const ui = await mount(t, { catalog: 4, os: 'android', lifecycle });
    await ui.select();
    await ui.tap(/^Histórico$/);
    await ui.tap(/^Anterior$/);
    await step('background');
    await ui.tick(23000);
    await step('active');
    await ui.tick(750);
    expect(ui.text()).toContain('3 de 4');
    expect.soft(events).toEqual([]);
    if (exit === 'outra aba') await ui.tap(/^Agentes$/);
    if (exit === 'revogação') await act(async () =>
      ui.active.get(watch).send({ version: 1, ok: false, code: 'DENIED' }));
    ready = true;
    await ui.tick(3500);
    const expected = exit === 'histórico' ? ['Voltar ao agora'] : [];
    expect(received).toEqual(expected);
    expect(events.map(([label]) => label)).toEqual(expected);
  });
}

const casesOffset = [
  ['recuo da lista provisória', 298, 285, 'clamp'],
  ['rolagem após soltar', 298, 285, 'late'],
  ['posição no fim do arraste', 298, 285, 'drag'],
  ['posição no fim da inércia', 298, 285, 'inertia'],
  ['inércia após o último deslocamento', 298, 285, 'control'],
];
for (const [name, final, last, mode] of casesOffset) test('W134 · restabelece a última posição informada · ' + name, async t => {
  const { lifecycle, events, step } = appC22();
  const ui = await mount(t, { catalog: 5, os: 'android', lifecycle });
  await ui.select();
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Pausar a visualização$/);
  expect(ui.names()).toContain('Voltar ao agora');
  ui.offsets.length = 0;
  await ui.listEvent('onScrollBeginDrag', 0);
  await ui.listEvent('onScroll', last);
  await ui.listEvent('onScrollEndDrag', mode === 'drag' ? final : last);
  if (mode === 'clamp' || mode === 'late' || mode === 'control') await ui.listEvent('onScroll', final);
  if (mode === 'inertia' || mode === 'control') await ui.listEvent('onMomentumScrollEnd', final);
  await ui.tick(7500);
  ui.offsets.length = 0;
  await step('background');
  await ui.tick(23500);
  lifecycle.remote = true;
  await ui.page(6);
  await step('active');
  await ui.tick(2000);
  if (mode === 'clamp') {
    expect(ui.offsets.at(-1)).toBe(final);
    ui.offsets.length = 0;
    await ui.listEvent('onScroll', last);
  }
  await ui.tick(900);
  expect(ui.text()).toContain('5 de 5');
  expect(ui.names()).toContain('Voltar ao agora');
  expect(events).toEqual([['Voltar ao agora','focus']]);
  expect(ui.offsets.at(-1)).toBe(final);
});

test.for(['web', 'android'])('R21 · filtro de onda preserva a fatia antes e após o envio · %s', async (os, t) => {
  const task = (id, state, waves, agent = null) => ({
    id, title: 'Frente ' + id, phase: 'Implementação', role: 'Desenvolvedor', state,
    dependsOn: [], reason: null, agent, accepted: null, criteria: null, ...(waves && { waves }),
  });
  const active = (slice, wave) => ({ ...job, slice, wave, stage: 'GREEN', role: 'developer' });
  const edition = (n, tasks, jobs = []) => ({
    ...row(5), target: { ...target, run: ref(n), edition: ref('E' + n) },
    summary: { ...summary, alias: 'D' + n }, tasks, jobs,
  });
  const before = { ...edition(1, [task('A', 'ready', ['W1']), task('B', 'reserved', ['W1'])]), started: false };
  const during = edition(2, [
    task('A', 'done', ['W1']), task('B', 'running', ['W1', 'W2'], 'J1'), task('C', 'waiting', ['W2']),
    { ...task('R1', 'waiting'), title: 'Revisão técnica', phase: 'Revisão', role: 'Revisor' },
  ], [active('B', 'W2')]);
  const closed = edition(3, [task('A', 'done', ['W1'])]);
  closed.summary = { ...closed.summary, group: 'closed', outcome: 'delivered', phase: 'closed',
    next: { ...next, verb: 'done', role: 'unknown' } };
  const manual = edition(4, row(2).tasks);
  // Uma versão anterior só informava a onda na tentativa ativa.
  const legacy = edition(5, [task('A', 'running', undefined, 'J1')], [active('A', 'W1')]);
  const ui = await mount(t, { os, lifecycle: { workspace: 'orla' }, service: () => ({
    call(name) {
      if (name !== 'monitor.portfolio') throw Error('Consulta inesperada ' + name);
      return reply({ ...portfolio(5), rows: [before, during, closed, manual, legacy] });
    },
  }) });
  await ui.tap(/^Tarefas$/);
  await ui.tap(/^Filtros$/);
  const cards = () => ui.names().filter(n => /^(Frente |Revisão técnica ·|Definir taxa ·)/.test(n))
    .map(n => n.split(' · ').at(-1) + '/' + n.split(' · ')[0]).sort();
  const waves = ui.names().filter(n => / · Onda \d+$/.test(n));
  expect.soft(waves.sort()).toEqual(['Orla · D1 · Conciliação · Onda 1', 'Orla · D2 · Conciliação · Onda 1',
    'Orla · D2 · Conciliação · Onda 2', 'Orla · D3 · Conciliação · Onda 1', 'Orla · D5 · Conciliação · Onda 1']);
  expect.soft(ui.names()).toContain('Todos · Onda conhecida');
  await ui.tap(/^Orla · D2 · Conciliação · Onda 2$/);
  expect.soft(cards()).toEqual(['D2/Frente B', 'D2/Frente C']);
  await ui.tap(/^Orla · D2 · Conciliação · J1 · Desenvolvedor$/);
  expect(cards()).toEqual(['D2/Frente B']);
  await ui.tap(/^Todos · Agente$/);
  await ui.tap(/^Orla · D5 · Conciliação · Onda 1$/);
  expect(cards()).toEqual(['D5/Frente A']);
  await ui.tap(/^Orla · D1 · Conciliação · Onda 1$/);
  expect(cards()).toEqual(['D1/Frente A', 'D1/Frente B']);
  await ui.tap(/^Orla · D2 · Conciliação · Onda 1$/);
  expect(cards()).toEqual(['D2/Frente A', 'D2/Frente B']);
  await ui.tap(/^Orla · D3 · Conciliação · Onda 1$/);
  expect(cards()).toEqual(['D3/Frente A']);
  await ui.tap(/^Todos · Onda conhecida$/);
  expect(cards()).toContain('D4/Definir taxa');
});

/* S05. Mesmo destino e geração. O catálogo v1 descreve o último marco da
 * coordenação. A produção também conserva a revisão que não teve aprovação. */
test.each([
  ['revisão pendente apesar da validação aprovada', 'blocked', 'Bloqueio'],
  ['decisão manual da tarefa', 'decision', 'Decisão'],
  ['acesso negado sem consulta ao catálogo', 'DENIED', null],
  ['contrato legado somente quando a carteira é incompatível', 'INCOMPATIBLE', 'Em andamento'],
])('S05 · indicador de workspace · %s', async (_case, mode, label) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(checkedAt));
  const workspaceId = 'orla';
  const correction = { ...next, verb: 'blocked', reason: 'correction' };
  const last = { ...summary, coordination: { stage: 'validation', role: 'validator', status: 'passed', generation: 26 } };
  const production = mode === 'decision' ? row(3) : {
    ...row(2), generation: 26, started: true,
    summary: { ...last, group: 'blocked', impact: null, waitingSince: at, next: correction, reasons: [correction] },
    pendingCoordination: [{ generation: 24, stage: 'review', role: 'reviewer', status: 'failed', at }],
  };
  const legacy = { target, projectName: production.projectName, generation: production.generation, at,
    summary: mode === 'decision' ? summary : last };
  const responses = {
    'monitor.portfolio': mode === 'DENIED' || mode === 'INCOMPATIBLE'
      ? { version: 1, ok: false, code: mode }
      : reply({ ...portfolio(2), rows: [production] }),
    'monitor.catalog': reply({ rows: [legacy], checkedAt, partial: false, unavailable: 0, cursor: null }),
  };
  const calls = [], errors = [];
  const sdk = {
    useRpc: rpc => React.useCallback(async input => {
      try {
        calls.push([rpc.name, rpc.input.parse(input)]);
        return rpc.output.parse(responses[rpc.name]);
      } catch (error) { errors.push(error); throw error; }
    }, [rpc]),
  };
  const native = { Platform: { OS: 'web' }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } };
  const mod = { exports: {} };
  const cleanup = () => {};
  let BadgeItem, dispose, tree;
  try {
    load(mod, mod.exports, name => name === 'react-native' ? native : name === '@getpaseo/plugin/client' ? sdk :
      name === '@getpaseo/plugin/client/ui' ? { WorkspaceRowBadge: 'WorkspaceRowBadge' } : requireReact(name));
    dispose = mod.exports.start({
      paseo: { workspaces: { list: async () => ({
        entries: [{ id: workspaceId }], pageInfo: { hasMore: false },
        subscription: { subscribe: () => cleanup, release: async () => {} },
      }) } },
      addWorkspacePanel: () => cleanup, addScreen: () => cleanup, addCommandCenterItem: () => cleanup,
      addHeaderButton: () => ({ remove: cleanup }),
      addWorkspaceRowBadgeItem({ Component }) { BadgeItem = Component; return cleanup; },
    });
    await act(async () => { tree = create(h(BadgeItem, { workspaceId, host: { id: 'h1' } })); });
    expect(errors).toEqual([]);
    expect(tree.root.findAllByType('WorkspaceRowBadge').map(node => node.props.label)).toEqual(label ? [label] : []);
    const expected = [['monitor.portfolio', { version: 1, filter: 'workspace', workspaceId }]];
    if (mode === 'INCOMPATIBLE') expected.push(['monitor.catalog', { version: 1, filter: 'all', workspaceId }]);
    expect(calls).toEqual(expected);
  } finally {
    await act(async () => { tree?.unmount(); dispose?.(); });
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

test('W307 · Agentes Android recupera a posição de J1 ao voltar do inspetor', async t => {
  const ui = await mount(t, { os: 'android', catalog: 5 });
  await ui.select();
  await ui.tap(/^Agentes$/);
  await ui.listEvent('onScrollBeginDrag', 0);
  await ui.listEvent('onScroll', 530);
  await ui.listEvent('onScrollEndDrag', 530);
  await ui.listEvent('onScroll', 548);
  await ui.tap(/^J1 · /);
  ui.offsets.length = 0;
  await ui.tap(/^Voltar ao contexto$/);
  expect(ui.focus()).toMatch(/^J1 · /);
  expect(ui.offsets.at(-1)).toBe(548);
  ui.offsets.length = 0;
  // A lista reconhece o deslocamento e recua durante a montagem, sem gesto novo.
  await ui.listEvent('onScroll', 548);
  await ui.listEvent('onScroll', 0);
  await ui.tick(350);
  expect(ui.offsets.at(-1)).toBe(548);
});

test.for(['web', 'android'])('W308 · voltar de J1 devolve o foco a Tentativa anterior na ficha de J2 · %s', async (os, t) => {
  const ui = await mount(t, { os, catalog: 5 });
  await ui.select();
  const current = live(6, true);
  const first = { ...job, state: 'failed', reason: 'proof', proof: 'failed', ended: at };
  const retry = { ...job, key: 'J2', previous: 'J1', attempt: 2, reserved: at, started: at };
  current.frame.jobs = [first, retry];
  current.row.jobs = [retry];
  current.row.tasks[0].agent = retry.key;
  await act(async () => ui.active.get(watch).send(reply(current)));
  await ui.tap(/^Agentes$/);
  await ui.tap(/^J2 · Global ·/);
  // Na web a lista também exibe o atalho. A ficha começa em Voltar ao contexto.
  const inspector = () => {
    const names = ui.names();
    const start = names.indexOf('Voltar ao contexto');
    expect(start).toBeGreaterThanOrEqual(0);
    return names.slice(start + 1);
  };
  const origin = inspector().find(name => /^↩ Tentativa anterior J1 ·/.test(name));
  expect(origin).toBeDefined();
  expect.soft(origin).toBe('↩ Tentativa anterior J1 · ! Falha · Prova');
  let inDetail = false;
  await ui.tap({ test(name) {
    if (name === 'Voltar ao contexto') inDetail = true;
    return inDetail && name === origin;
  } });
  expect(inspector()).not.toContain(origin);
  await ui.tap(/^Voltar ao contexto$/);
  expect(inspector()).toContain(origin);
  expect(ui.focus()).toBe(origin);
});

test.for(['web', 'android'])('C21 · a carteira não reconfirma geração anterior à do detalhe · %s', async (os, t) => {
  const ui = await mount(t, { os, catalog: 2, head: 3 });
  await ui.select();
  expectDecision(ui);
  await ui.tap(/^Qualidade$/);
  await ui.tap(/^Examinar tarefa · Definir taxa$/);
  expect(ui.text()).toContain('Última leitura desatualizada');
  await ui.page(2);
  expect.soft(ui.text()).not.toContain('Ao vivo');
  expect.soft(ui.text()).toContain('Última leitura desatualizada');
  await ui.page(3);
  expect(ui.text()).toContain('Decisão pendente');
  expect(ui.text()).toContain('Ao vivo');
  expect(ui.text()).not.toContain('Última leitura desatualizada');
});

test('C21 · o detalhe não reconfirma geração anterior à da carteira', async t => {
  const ui = await mount(t, { catalog: 3, head: 2 });
  await ui.select();
  expect.soft(ui.text()).not.toContain('Geração 2');
  await ui.push(3);
  expectDecision(ui);
});
