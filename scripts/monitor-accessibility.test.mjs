import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, test, vi } from 'vitest';

const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const requireReact = createRequire(new URL('../plugins/fabrica-config/package.json', import.meta.url));
const React = requireReact('react');
const { act, createElement: h } = React;
const { create } = requireReact('react-test-renderer');
let load;
beforeAll(async () => {
  const { build } = createRequire(new URL('package.json', plugin))('esbuild');
  const bundle = await build({
    entryPoints: [fileURLToPath(new URL('client/Monitor.tsx', plugin))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    external: ['react', 'react-native', '@getpaseo/plugin/client'],
  });
  load = new Function('module', 'exports', 'require', bundle.outputFiles[0].text);
});

// Mesmo cenário do inventário Desktop. Uma demanda manual, sem tentativas nem intervalos fechados.
const at = '2026-12-28T22:19:58.000Z';
const target = { project: 'A'.repeat(43), run: 'R'.repeat(43), edition: 'E'.repeat(43) };
const summary = { alias: 'D1', kind: 'drill', phase: 'implementation', group: 'blocked',
  opened: at, outcome: 'open', coverage: 'full', impact: 1, waitingSince: at, reasons: [],
  next: { verb: 'blocked', role: 'coordinator', slice: null, reason: 'requirement', point: null } };
const frame = { generation: 1, at, summary, route: ['implementation', 'review', 'promotion'],
  stages: ['RED', 'GREEN'], waves: [], jobs: [], capacity: 3, occupied: 0, active: 0, remaining: 20,
  integrated: 0, total: 1, gaps: [], slices: [{ key: 'A', dependsOn: [], state: 'ready', reason: null,
    impact: null, stages: ['RED', 'GREEN'], jobs: [], point: null }] };
const live = { target, frame, checkedAt: at, estimate: null };
const tasks = ['blocked', 'running', 'waiting', 'ready'].map((state, i) => ({
  id: 'T' + i, title: ['Conferir extratos', 'Aplicar arredondamento', 'Validar conciliação', 'Conferir duplicatas'][i],
  phase: 'Implementação', role: 'Desenvolvimento', state, dependsOn: [], agent: null,
  reason: state === 'blocked' ? 'Decisão pendente' : null, accepted: null, criteria: null,
}));
const row = { target, projectName: 'Aurora', generation: 1, at, summary, title: 'Conciliação de extratos',
  planVersion: 1, complete: true, started: true, tasks, jobs: [], capacity: 3, remaining: 20, deadline: null };
const portfolio = { rows: [row], projects: [{ project: target.project, projectName: row.projectName }],
  checkedAt: at, partial: false, unavailable: 0, cursor: null };

function FlatList({ data, renderItem, ListHeaderComponent, ListFooterComponent }) {
  return h('View', null, ListHeaderComponent, ...data.map((item, index) => renderItem({ item, index })), ListFooterComponent);
}

async function mount(t, os, width = os === 'web' ? 1440 : 320, events, fontScale = 1, options = {}) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  const ui = { FlatList, ScrollView: 'ScrollView', TextInput: 'TextInput', Icon: 'Icon' };
  const native = { Platform: { OS: os }, Text: 'Text', View: 'View', Pressable: 'Pressable',
    AccessibilityInfo: options.reader,
    useWindowDimensions: () => ({ width, fontScale }),
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    BackHandler: { addEventListener: () => ({ remove() {} }) } };
  const data = {
    'monitor.portfolio': portfolio, 'monitor.read': live,
    'monitor.replay': { target, through: 1, first: 1, prefix: 'P'.repeat(43), checkedAt: at,
      frames: [frame], cursor: null, coverage: 'full', reused: false },
    'monitor.detail': { live, balance: null, impact: null, timing: { spans: [], open: [], longest: [],
      elapsedMs: null, unionMs: null, effortMs: null, coverage: 'partial', gaps: ['gap'] } },
    'monitor.events': { target, through: 1, events: [], coverage: 'full', cursor: null },
  };
  const errors = [];
  const sdk = { useWorkspaceLayout: () => true, useSubscription: () => ({ status: 'live' }),
    useRpc: rpc => React.useCallback(async input => {
      try {
        rpc.input.parse(input);
        const result = rpc.name === 'monitor.events' && events ? events(input) : data[rpc.name];
        return rpc.output.parse({ version: 1, ok: true, data: result });
      } catch (error) { errors.push(String(error)); throw error; }
    }, [rpc]) };
  const mod = { exports: {} };
  load(mod, mod.exports, name => name === 'react-native' ? native : name === '@getpaseo/plugin/client' ? sdk :
    name === '@getpaseo/plugin/client/ui' ? ui : requireReact(name));
  let tree, focused;
  t.onTestFinished(async () => {
    await act(async () => tree?.unmount());
    vi.unstubAllGlobals();
    expect(errors).toEqual([]);
  });
  await act(async () => {
    tree = create(h(mod.exports.Monitor, { host: { id: 'ensaio' }, theme: { colors: {} },
      layout: { compact: false, platform: os }, ...(options.global ? {} : { workspaceId: 'aurora', tab: { id: 'monitor' } }) }),
      { createNodeMock: ({ props }) => ({ accessibilityLabel: props.accessibilityLabel,
        focus() { focused = props.accessibilityLabel; }, scrollToOffset() {} }) });
  });
  const buttons = () => tree.root.findAllByType('Pressable').filter(n => {
    for (let p = n; p; p = p.parent) if (p.props.style?.display === 'none') return false;
    return !n.props.disabled;
  });
  const names = () => buttons().map(n => n.props.accessibilityLabel);
  const get = label => {
    const hits = buttons().filter(n => n.props.accessibilityLabel === label);
    expect(hits.length, label + ' entre ' + names().join(' | ')).toBe(1);
    return hits[0].props;
  };
  const tap = label => act(async () => { focused = null; get(label).onPress(); });
  const announcements = () => tree.root.findAllByType('Text').filter(n => n.props.accessibilityLiveRegion)
    .map(n => n.children.join('')).join(' ');
  return { names, tap, get, announcements, focused: () => focused, root: tree.root };
}

const demand = 'Aurora · D1 · Conciliação de extratos';
describe.each(['web', 'android'])('C23 · controles reais · %s', os => {
  const pressed = props => os === 'web' ? props['aria-pressed'] : props.accessibilityState.selected;
  test('o filtro ativo é anunciado e acompanha a lista depois de voltar', async t => {
    const u = await mount(t, os);
    await u.tap('Tarefas');
    await u.tap('Intervenção');
    expect(pressed(u.get('Intervenção'))).toBe(true);
    expect(pressed(u.get('Todas'))).toBe(false);
    const task = 'Conferir extratos · Intervenção · D1';
    await u.tap(task);
    await u.tap('Voltar');
    expect(u.focused()).toBe(task);
    expect(pressed(u.get('Intervenção'))).toBe(true);
    await u.tap('Limpar filtros');
    expect(pressed(u.get('Todas'))).toBe(true);
    expect(u.focused()).toBe('Filtros');
  });

  test('320 dp mantém acesso ao backlog e revela filtros secundários com a seleção preservada', async t => {
    const u = await mount(t, os, 320);
    expect(u.names()).not.toContain('Sem entrega');
    await u.tap('Backlog');
    await u.tap('Tarefas');
    expect(u.announcements()).toMatch(/4 tarefas.*1 em execução.*1 intervenção.*2 em backlog.*0 concluídas/);
    expect(u.names()).not.toContain('Reservadas');
    await u.tap('Filtros');
    expect(u.get('Filtros').accessibilityState.expanded).toBe(true);
    await u.tap('Prontas');
    await u.tap('Filtros');
    expect(pressed(u.get('Prontas'))).toBe(true);
    expect(u.names()).not.toContain('Reservadas');
    expect(u.names()).toContain('Conferir duplicatas · Pronta · D1');
  });

  test('comparação mantém o acesso às esperas depois da leitura e restaura a origem', async t => {
    const u = await mount(t, os);
    await u.tap(demand);
    await u.tap('Comparar');
    await u.tap('Consultar esperas em Tempo');
    expect(u.names()).toContain('Gantt');
    await u.tap('Voltar');
    expect(u.focused()).toBe('Consultar esperas em Tempo');
    expect(u.names()).toContain('Ver fluxo');
  });

  test('Histórico distingue fase de incidente, anuncia o modo e oferece um retorno ao presente', async t => {
    const u = await mount(t, os);
    await u.tap(demand);
    await u.tap('Histórico');
    await u.tap('Pausar a visualização');
    expect(u.names().filter(s => s === 'Voltar ao agora')).toHaveLength(1);
    await u.tap('Gantt');
    expect(pressed(u.get('Gantt'))).toBe(true);
    await u.tap('Filtros');
    await u.tap('Fase · Revisão');
    await u.tap('Incidente · Revisão');
    expect(pressed(u.get('Fase · Revisão'))).toBe(true);
    expect(pressed(u.get('Incidente · Revisão'))).toBe(true);
    u.get('Fase · Promoção');
    u.get('Incidente · Promoção');
    await u.tap('Voltar ao agora');
    u.get('Pausar a visualização');
    await u.tap('Voltar');
    expect(u.focused()).toBe('Fluxo');
  });

  test('Qualidade abre as quatro tarefas sem tentativas e volta ao controle que abriu o detalhe', async t => {
    const u = await mount(t, os);
    await u.tap(demand);
    await u.tap('Qualidade');
    for (const task of tasks) {
      const name = 'Examinar tarefa · ' + task.title;
      await u.tap(name);
      await u.tap('Voltar');
      expect(u.focused()).toBe(name);
    }
  });
});

test('C23 · reabrir a mesma seleção no painel largo não empilha cópias e restaura o foco no Histórico', async t => {
  const u = await mount(t, 'web');
  await u.tap(demand);
  await u.tap(u.names().find(x => x.startsWith('Fatia A ')));
  await u.tap('Ver no tempo');
  expect(u.focused()).toBe('Histórico');
  const selected = 'Ver seleção · Fatia A';
  await u.tap(selected);
  await u.tap(selected);
  await u.tap('Voltar ao contexto');
  expect(u.names()).not.toContain('Voltar ao contexto');
  expect(u.focused()).toBe(selected);
});

test('C23 · histórico parcial mantém os registros e encerra a paginação ao esgotar o cursor', async t => {
  const fact = position => ({ point: { generation: 1, position }, at, type: 'phase',
    slice: null, job: null, reason: null, related: null });
  const cursor = 'P'.repeat(43);
  const u = await mount(t, 'web', 1440, input => ({
    target, through: 1, coverage: 'partial', cursor: input.cursor === cursor ? null : cursor,
    events: input.cursor === cursor ? [fact(50)] : Array.from({ length: 50 }, (_, i) => fact(i)),
  }));
  await u.tap(demand);
  await u.tap('Histórico');
  await u.tap('Carregar mais');
  expect(u.names().filter(name => name.startsWith('Mudança de fase ·'))).toHaveLength(51);
  expect(u.names()).not.toContain('Carregar mais');
});

test('C23 · consultar tempos do quadro histórico não adiciona uma cópia da tela ao retorno', async t => {
  const u = await mount(t, 'web', 1440, () => ({ target, through: 1, coverage: 'full', cursor: null,
    events: [{ point: { generation: 1, position: 0 }, at, type: 'open', slice: null,
      job: null, reason: null, related: null }] }));
  await u.tap(demand);
  await u.tap('Histórico');
  await u.tap(u.names().find(name => name.startsWith('Abertura ·')));
  await u.tap('Abrir quadro histórico');
  await u.tap('Consultar tempos do corte');
  await u.tap('Voltar');
  expect(u.names()).toContain('Comparar');
  expect(u.focused()).toBe('Fluxo');
});

// O renderer não executa Yoga. Calcular o espaço das células iguais a partir
// dos estilos efetivos, incluindo o padding da lista e as duas lacunas internas.
function totalSize(root, card, width, fontScale) {
  const style = value => Object.assign({}, ...[typeof value === 'function' ? value({ pressed: false }) : value].flat());
  const inset = s => 2 * ((s.paddingHorizontal ?? s.padding ?? 0) + (s.borderWidth ?? 0));
  const list = style(root.findByType(FlatList).props.contentContainerStyle);
  let grid = card.parent;
  while (grid.type !== 'View') grid = grid.parent;
  const outer = style(grid.props.style);
  const inner = style(card.props.style);
  const available = width - inset(list) - inset(outer);
  const gap = outer.columnGap ?? outer.gap ?? 0;
  const base = inner.flexBasis ?? inner.width ?? inner.minWidth;
  const basis = typeof base === 'string' && base.endsWith('%') ? available * parseFloat(base) / 100 : base;
  const columns = outer.flexDirection !== 'row' ? 1 : outer.flexWrap !== 'wrap' ? 4 :
    Math.max(1, Math.min(4, Math.floor((available + gap) / (Math.max(basis, inner.minWidth ?? 0) + gap))));
  const slot = (available - gap * (columns - 1)) / columns;
  const cell = inner.flexGrow ? slot : Math.min(slot, basis);
  const [caption, number] = card.findAllByType('Text');
  const icons = card.findAllByType('Icon');
  // Um algarismo tabular de 24 sp ocupa cerca de 14 dp na escala padrão.
  const count = number.children.join('').length * style(number.props.style).fontSize * fontScale * 14 / 24;
  const siblings = icons.reduce((n, icon) => n + icon.props.size, count) +
    (1 + icons.length) * (inner.columnGap ?? inner.gap ?? 0);
  const usable = cell - inset(inner) - (inner.flexDirection === 'row' ? siblings : 0);
  return { columns, usable, caption, fontSize: style(caption.props.style).fontSize };
}

test.for([[320, 1], [320, 2], [412, 2], [412, 1]])(
  'Largura10 · Android %i dp, escala %i · totais preservam palavras e aproveitam a largura',
  async ([width, fontScale], t) => {
    const u = await mount(t, 'android', width, undefined, fontScale);
    await u.tap('Projetos');
    // Orçamento em dp para a palavra mais larga a 14 sp. Em tela9-320-0
    // os 72 dp de texto deixam o “s” de Pendências isolado. Permitir quebra
    // entre palavras, inclusive em “Demandas abertas”, sem reduzir a fonte.
    const totals = [
      ['Pendências', 1, 74], ['Demandas abertas', 1, 67],
      ['Agentes ativos', 0, 54], ['Tarefas prontas', 1, 51],
    ];
    const fragments = [];
    for (const [label, count, word] of totals) {
      const props = u.get(label + ' · ' + count);
      const card = u.root.findAllByType('Pressable').find(n => n.props === props);
      const { columns, usable, caption, fontSize } = totalSize(u.root, card, width, fontScale);
      expect(caption.children.join('')).toBe(label);
      expect(caption.props.allowFontScaling).not.toBe(false);
      expect(fontSize).toBeGreaterThanOrEqual(14);
      expect(Number.isFinite(usable), label).toBe(true);
      if (width === 412 && fontScale === 1) expect(columns, label).toBe(2);
      const needed = word * fontScale * fontSize / 14;
      if (usable < needed) fragments.push({ label, columns, usable, needed });
    }
    expect(fragments, 'Largura útil insuficiente para uma palavra inteira (dp)').toEqual([]);
  },
);

test('R8 C29 · Android pede foco de leitura na origem entre telas da carteira sem demanda aberta', async t => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  t.onTestFinished(() => vi.useRealTimers());
  const requests = [];
  const reader = {
    isScreenReaderEnabled: async () => true,
    sendAccessibilityEvent(node, type) { requests.push([node.accessibilityLabel, type]); },
  };
  const u = await mount(t, 'android', 412, undefined, 1, { global: true, reader });
  const tasks = 'Tarefas 4 · Aurora';
  const demands = 'Demandas 1 · Aurora';
  const original = 'Conferir extratos · Intervenção · D1';
  const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(600); });
  async function backTo(origin) {
    requests.length = 0;
    await u.tap('Voltar');
    await settle();
    u.get(origin);
    expect(u.focused()).toBe(origin);
    expect.soft(requests, 'Leitor de tela em ' + origin).toEqual([[origin, 'focus']]);
  }
  await u.tap(tasks);
  await u.tap('Intervenção');
  await u.tap(original);
  await backTo(original);
  await backTo(tasks);
  await u.tap(demands);
  await backTo(demands);

  // Uma navegação antes da confirmação cancela o pedido pendente.
  requests.length = 0;
  await u.tap(demands);
  await u.tap('Voltar');
  await u.tap(tasks);
  await settle();
  expect(requests).toEqual([]);
});
