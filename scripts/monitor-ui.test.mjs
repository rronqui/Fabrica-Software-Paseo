import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, test, vi } from 'vitest';

// Mesmo React 19.1 do Monitor e do renderer já instalado para as provas do editor.
const plugin = new URL('../plugins/fabrica-monitor/', import.meta.url);
const fromEditor = createRequire(new URL('../plugins/fabrica-config/package.json', import.meta.url));
const React = fromEditor('react');
const { act, createElement: h } = React;
const renderer = fromEditor('react-test-renderer');
const { build } = createRequire(new URL('package.json', plugin))('esbuild');
let load;
beforeAll(async () => {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL('client/Monitor.tsx', plugin))],
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    external: ['react', 'react-native', '@getpaseo/plugin/client'],
  });
  load = new Function('module', 'exports', 'require', outputFiles[0].text);
});

const at = '2026-12-28T14:32:00.000Z';
const opened = '2026-12-28T14:14:00.000Z';
const point = { generation: 2, position: 0 };
const ref = char => char.repeat(43);
const orla = { project: ref('O'), projectName: 'Orla' };
const atlas = { project: ref('A'), projectName: 'Atlas' };
const norte = { project: ref('N'), projectName: 'Norte' };
const vila = { project: ref('V'), projectName: 'Vila' };
const next = { verb: 'next', role: 'coordinator', slice: null, reason: null, point: null };
const failure = { ...next, verb: 'blocked', slice: 'B', reason: 'proof', point };
function job(key, slice, stage, role) {
  return { key, slice, stage, role, provider: 'codex', attempt: 1, wave: null, state: 'active',
    previous: null, reason: null, reserved: opened, started: opened, ended: null, proof: 'pending', point: null };
}
function task(id, title, state, dependsOn = [], phase = 'Implementação', role = 'Implementador') {
  return { id, title, phase, role, state, dependsOn, reason: null, agent: null, accepted: null, criteria: null };
}
function demand(project, id, title, tasks, summary = {}, jobs = []) {
  return {
    target: { project: project.project, run: ref(id), edition: ref('E') }, projectName: project.projectName,
    generation: 2, at, title, planVersion: tasks.length ? 1 : null, complete: tasks.length > 0,
    started: true, tasks, jobs, capacity: 3, remaining: 7, deadline: null,
    summary: { alias: 'D' + id, kind: 'real', opened, phase: 'implementation', outcome: 'open',
      group: 'normal', impact: 0, waitingSince: null, next, reasons: [], coverage: 'full', ...summary },
  };
}

// Recorte do roteiro C28/C31. IDs de tarefas e de tentativas podem se repetir entre demandas.
const payments = demand(orla, '1', 'Conciliação de pagamentos', [
  task('R', 'Definir regras de estorno', 'done', [], 'Preparação', 'Produto'),
  task('A', 'Preparar lançamentos', 'done', ['R']),
  { ...task('B', 'Corrigir estorno duplicado', 'blocked', ['A']), reason: 'Falha no teste de estorno' },
  { ...task('C', 'Atualizar extrato', 'running', ['A']), agent: 'J1', accepted: 1, criteria: 2 },
  task('D', 'Integrar pagamentos', 'waiting', ['B', 'C']),
  task('T', 'Revisar implementação', 'waiting', ['D'], 'Revisão', 'Revisor técnico'),
  task('Q', 'Verificar critérios de estorno', 'waiting', ['D'], 'Revisão', 'Revisor de requisitos'),
  task('V', 'Validar conciliação', 'waiting', ['T', 'Q'], 'Validação', 'Validador'),
  task('E', 'Entregar conciliação localmente', 'waiting', ['V'], 'Entrega', 'Coordenação'),
], { group: 'blocked', impact: 5, next: failure, reasons: [failure], waitingSince: at },
[job('J1', 'C', 'GREEN', 'developer')]);
const statement = demand(orla, '2', 'Extrato mensal', [
  { ...task('V', 'Executar regressão do extrato', 'running', [], 'Validação', 'Validador'), agent: 'J1' },
  task('E', 'Entregar extrato localmente', 'waiting', ['V'], 'Entrega', 'Coordenação'),
], { phase: 'validation' }, [job('J1', null, 'validate', 'validator')]);
const agenda = { ...demand(orla, '3', 'Agenda de liquidações', [], { phase: 'preparation' }), started: false };
const rows = [payments, statement, agenda,
  demand(atlas, '4', 'Importação de clientes', [
    task('B', 'Preparar dados de teste', 'ready', [], 'Implementação', 'Autor de testes'),
  ], { phase: 'preparation' }),
  demand(norte, '5', 'Busca de produtos', [
    task('E', 'Confirmar entrega da busca', 'done', [], 'Entrega', 'Coordenação'),
  ], { phase: 'closed', group: 'closed', outcome: 'delivered', next: { ...next, verb: 'done' } }),
];
const page = { rows, projects: [orla, atlas, norte, vila], checkedAt: at, cursor: null, partial: false, unavailable: 0 };
const ok = data => ({ version: 1, ok: true, data });
const error = code => ({ version: 1, ok: false, code });
const catalogRow = ({ target, projectName, generation, at, summary }) => ({ target, projectName, generation, at, summary });

function frame(generation) {
  const failed = generation === 2;
  const jobs = [...payments.jobs];
  if (failed) jobs.push({ ...job('J2', 'B', 'GREEN', 'developer'), state: 'failed',
    ended: at, proof: 'failed', reason: 'proof', point });
  return {
    generation, at: failed ? at : opened,
    summary: failed ? payments.summary : { ...payments.summary, next, reasons: [], group: 'normal', impact: 0, waitingSince: null },
    route: ['preparation', 'implementation', 'review', 'validation', 'promotion'], stages: ['RED', 'GREEN'], waves: [],
    jobs, capacity: 3, occupied: 1, active: 1, remaining: 7, integrated: 1, total: 4, gaps: [],
    slices: payments.tasks.slice(1, 5).map(({ id }, index) => ({
      key: id, dependsOn: [[], ['A'], ['A'], ['B', 'C']][index],
      state: ['integrated', failed ? 'blocked' : 'ready', 'active', 'waiting'][index],
      reason: id === 'B' && failed ? 'proof' : null, impact: null, stages: ['RED', 'GREEN'],
      jobs: jobs.filter(j => j.slice === id).map(j => j.key), point: null,
    })),
  };
}
const live = generation => ({ target: payments.target, frame: frame(generation), checkedAt: at, estimate: null });
const facts = [
  { point: { generation: 1, position: 0 }, at: opened, type: 'open', slice: null, job: null, reason: null, related: null },
  { point, at, type: 'failure', slice: 'B', job: 'J2', reason: 'proof', related: null },
];

function FlatList({ data, renderItem, keyExtractor, ListHeaderComponent, ListEmptyComponent, ListFooterComponent }) {
  const slot = component => typeof component === 'function' ? h(component) : component;
  return h('View', null, slot(ListHeaderComponent), data.length ? data.map((item, index) =>
    h(React.Fragment, { key: keyExtractor?.(item, index) ?? index }, renderItem({ item, index })))
    : slot(ListEmptyComponent), slot(ListFooterComponent));
}

async function mount(t, os, { workspace = false, portfolio, appState, reader, liveAt = (g = 2) => live(g),
  target = () => payments.target } = {}) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  const calls = [], problems = [], backHandlers = new Set();
  const scope = workspace ? { ...page, rows: rows.slice(0, 3), projects: [orla] } : page;
  const responses = {
    'monitor.catalog': () => ok({ rows: scope.rows.map(catalogRow), cursor: null, partial: false, unavailable: 0, checkedAt: at }),
    'monitor.portfolio': portfolio ?? (() => ok(scope)),
    'monitor.read': () => ok(liveAt()),
    'monitor.detail': ({ generation }) => ok({ live: liveAt(generation), balance: null, impact: null,
      timing: { spans: [], elapsedMs: null, unionMs: null, effortMs: null, longest: [], open: [], coverage: 'partial', gaps: ['gap'] } }),
    'monitor.events': ({ target, after, through }) => ok({ target, through, coverage: 'full', cursor: null,
      events: facts.filter(f => f.point.generation > after && f.point.generation <= through) }),
    'monitor.replay': ({ target, through, first }) => ok({ target, through, first, prefix: ref('P'), checkedAt: at,
      frames: [frame(1), frame(2)].slice(first - 1, through), cursor: null, coverage: 'full', reused: false }),
  };
  const sdk = {
    useWorkspaceLayout: () => true,
    useSubscription: () => ({ status: 'live' }),
    useRpc: rpc => React.useCallback(async input => {
      calls.push({ name: rpc.name, input });
      try {
        rpc.input.parse(input);
        if (input.target) expect(input.target).toEqual(target());
        return rpc.output.parse(await responses[rpc.name](input));
      } catch (e) {
        problems.push(e);
        throw e;
      }
    }, [rpc]),
  };
  const primitives = { FlatList, ScrollView: 'ScrollView', TextInput: 'TextInput', Icon: 'Icon',
    View: 'View', Text: 'Text', Pressable: 'Pressable', ActivityIndicator: 'ActivityIndicator' };
  const android = os === 'android';
  const native = { ...primitives, Platform: { OS: os }, AccessibilityInfo: reader,
    useWindowDimensions: () => ({ width: android ? 412 : 1440, height: 840, scale: 1, fontScale: 1 }),
    AppState: appState ?? { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    BackHandler: { addEventListener(event, fn) {
      expect(event).toBe('hardwareBackPress');
      backHandlers.add(fn);
      return { remove: () => backHandlers.delete(fn) };
    } },
  };
  const module = { exports: {} };
  load(module, module.exports, name => {
    if (name === 'react-native') return native;
    if (name === '@getpaseo/plugin/client') return sdk;
    if (name === '@getpaseo/plugin/client/ui') return primitives;
    expect(name).toMatch(/^react(\/|$)/);
    return fromEditor(name);
  });
  const props = { host: { id: 'ensaio' }, theme: { colors: {} }, layout: { compact: android, platform: os },
    ...(workspace ? { workspaceId: 'ws-orla', tab: { id: 'monitor' } } : {}) };
  let tree, focused;
  t.onTestFinished(async () => {
    await act(async () => tree?.unmount());
    vi.unstubAllGlobals();
    expect(problems).toEqual([]);
  });
  await act(async () => {
    tree = renderer.create(h(module.exports.Monitor, props), { createNodeMock: ({ props }) => ({
      accessibilityLabel: props.accessibilityLabel, focus() { focused = props.accessibilityLabel; }, scrollToOffset() {},
    }) });
  });
  function visible(n) {
    for (let p = n; p; p = p.parent) {
      if (p.props.importantForAccessibility === 'no-hide-descendants' || p.props.style?.display === 'none') return false;
    }
    return true;
  }
  const nodes = () => tree.root.findAll(n => typeof n.type === 'string' && visible(n));
  const label = n => n.props.accessibilityLabel ?? n.props['aria-label'] ?? '';
  const buttons = () => nodes().filter(n => n.props.onPress && !n.props.disabled && !n.props.accessibilityState?.disabled);
  function get(pattern, candidates = buttons()) {
    const matches = candidates.filter(n => pattern.test(label(n)));
    expect(matches.map(label), 'Controle acessível ' + pattern + ' entre ' + candidates.map(label).join(' | ')).toHaveLength(1);
    return matches[0];
  }
  const tap = pattern => act(async () => {
    focused = undefined;
    get(pattern).props.onPress({ nativeEvent: {}, preventDefault() {}, stopPropagation() {} });
  });
  const input = () => get(/busca|procur/i, nodes().filter(n => n.type === 'TextInput'));
  const search = value => act(async () => { input().props.onChangeText(value); });
  const back = () => android ? act(async () => {
    expect([...backHandlers].reverse().some(fn => fn()), 'Voltar do Android').toBe(true);
  }) : tap(/^Voltar\b/i);
  // A v1 oferece o mesmo retorno no cabeçalho e no reprodutor.
  const present = () => act(async () => {
    const control = buttons().find(n => /Voltar ao agora|Voltar ao presente/i.test(label(n)));
    expect(control, 'Retorno ao presente').toBeDefined();
    control.props.onPress();
  });
  const content = n => typeof n === 'string' ? n : n.children.map(content).join('');
  return { calls, tap, get, search, searchValue: () => input().props.value, back, present, focused: () => focused,
    text: () => nodes().filter(n => n.type === 'Text').map(content).join(' '),
    labels: () => buttons().map(label),
    announcements: () => nodes().filter(n => n.props.accessibilityLiveRegion || n.props['aria-live'])
      .map(n => label(n) || content(n)).join(' '),
  };
}

const demands = /^(?=.*\bOrla\b)(?=.*\bDemandas\b)(?=.*\b3\b)/i;
const tasks = /^(?=.*\bOrla\b)(?=.*\bTarefas\b)(?=.*\b11\b)/i;
const payment = /Conciliação de pagamentos|Ver bloqueio.*Orla.*D1/i;

describe.each(['web', 'android'])('Monitor React Native · %s', os => {
  test('Navegar por projetos, demandas, tarefas, agentes, histórico e indicadores nas duas plataformas', async t => {
    const ui = await mount(t, os);
    ui.get(demands);
    ui.get(tasks);
    ui.get(/^(?=.*Vila)(?=.*Demandas)(?=.*\b0\b)/i);
    ui.get(/^(?=.*Vila)(?=.*Tarefas)(?=.*\b0\b)/i);
    await ui.tap(tasks);
    expect(ui.announcements()).toMatch(/\b11 tarefas\b/i);
    await ui.tap(/^Intervenção\b/i);
    expect(ui.announcements()).toMatch(/\b1 tarefa\b/i);
    expect(ui.text()).not.toContain('Executar regressão do extrato');
    await ui.tap(/Corrigir estorno duplicado/i);
    expect(ui.text()).toMatch(/(?:depende|aguarda|falta).{0,80}Atualizar extrato/i);
    await ui.tap(/Integrar pagamentos/i);
    ui.get(/Corrigir estorno duplicado/i);
    await ui.tap(/Atualizar extrato/i);
    expect(ui.text()).toMatch(/1\s*(?:de|\/)\s*2 critérios.{0,40}50%/i);
    await ui.tap(/Abrir demanda/i);
    expect(ui.text()).toContain(payments.title);
    expect(ui.text()).toMatch(/2\s*(?:de|\/)\s*9 tarefas.{0,40}22%/i);
    await ui.tap(/Tarefas da demanda/i);
    expect(ui.announcements()).toMatch(/\b9 tarefas\b/i);
    expect(ui.text()).toContain('Validar conciliação');
    expect(ui.text()).not.toContain('Executar regressão do extrato');
  });

  test('C28/C29 · separa os backlogs e restaura a busca e o foco ao voltar ao projeto', async t => {
    const ui = await mount(t, os);
    await ui.search('ORLA');
    await ui.tap(demands);
    await ui.tap(/^Backlog\b/i);
    expect(ui.announcements()).toMatch(/\b1 demanda\b/i);
    expect(ui.text()).toContain(agenda.title);
    expect(ui.text()).not.toContain(statement.title);
    await ui.back();
    expect(ui.focused()).toMatch(demands);
    expect(ui.labels().some(label => /Atlas/.test(label))).toBe(false);
    await ui.tap(tasks);
    await ui.tap(/^Backlog\b/i);
    expect(ui.announcements()).toMatch(/\b6 tarefas\b/i);
    expect(ui.text()).toContain('Entregar extrato localmente');
    expect(ui.text()).not.toContain('Atualizar extrato');
    await ui.search('VALIDAR CONCILIACAO');
    expect(ui.announcements()).toMatch(/\b1 tarefa\b/i);
    await ui.tap(/Validar conciliação/i);
    await ui.back();
    expect(ui.focused()).toMatch(/Validar conciliação/i);
    expect(ui.announcements()).toMatch(/\b1 tarefa\b/i);
  });

  test('C29 · seletor de projeto em Tarefas limpa o recorte de Orla e Voltar restaura agente e onda', async t => {
    // J1 e W1 se repetem em Atlas. As chaves do filtro identificam a execução em Orla.
    const jobs = [{ ...payments.jobs[0], wave: 'W1' }];
    const other = demand(atlas, '6', 'Cadastro de empresas', [
      { ...task('C', 'Conferir cadastro', 'running'), agent: 'J1' },
    ], {}, jobs);
    const data = { ...page, rows: [{ ...payments, jobs }, ...rows.slice(1), other] };
    const ui = await mount(t, os, { portfolio: () => ok(data) });
    await ui.tap(tasks);
    await ui.tap(/^Filtros$/);
    const selected = [/^Em execução$/, /^Orla · D1 · Conciliação de pagamentos$/, /^Implementação$/,
      /^Implementador$/, /^Orla · D1 .* · J1 · Desenvolvedor$/, /^Orla · D1 .* · Onda 1$/, /^Execução real$/];
    for (const option of selected) await ui.tap(option);
    await ui.search('Atualizar extrato');
    expect(ui.announcements()).toMatch(/\b1 tarefa\b/);
    for (const [destination, total] of [[/^Atlas$/, /^2 tarefas\b/], [/^Todos · Projeto$/, /^14 tarefas\b/]]) {
      await ui.tap(destination);
      expect.soft(ui.searchValue()).toBe('');
      expect.soft(ui.labels()).not.toContain('Limpar filtros');
      expect.soft(ui.announcements()).toMatch(total);
      expect.soft(ui.text()).toContain('Conferir cadastro');
      expect.soft(ui.text()).toContain('Preparar dados de teste');
      await ui.back();
      expect(ui.focused()).toMatch(destination);
      expect(ui.searchValue()).toBe('Atualizar extrato');
      expect(ui.announcements()).toMatch(/\b1 tarefa\b/);
      for (const option of [/^Orla$/, ...selected]) expect(ui.get(option).props.accessibilityState.selected).toBe(true);
    }
  });

  test('C29 · seletor de projeto em Etapas mantém a aba e reinicia backlog e ordenação', async t => {
    const ui = await mount(t, os);
    await ui.tap(demands);
    await ui.tap(/^Backlog$/);
    await ui.search('Agenda');
    await ui.tap(/^Etapas$/);
    await ui.tap(/^Filtros$/);
    await ui.tap(/^Nome A–Z$/);
    await ui.tap(/^Atlas$/);
    expect.soft(ui.text()).toContain('Etapas · Atlas');
    expect.soft(ui.text()).toContain('Importação de clientes');
    expect.soft(ui.searchValue()).toBe('');
    await ui.tap(/^Filtros$/);
    expect.soft(ui.get(/^Prioridade$/).props.accessibilityState.selected).toBe(true);
    await ui.back();
    expect(ui.focused()).toBe('Atlas');
    expect(ui.searchValue()).toBe('Agenda');
    expect(ui.get(/^Nome A–Z$/).props.accessibilityState.selected).toBe(true);
    await ui.tap(/^Filtros$/); // Recolha a fase homônima para conferir o filtro da fila.
    expect(ui.get(/^Backlog$/).props.accessibilityState.selected).toBe(true);
    expect(ui.text()).toContain(agenda.title);
  });

  test('C29 · seletor de projeto em Indicadores reinicia período, classe e rota sem perder a origem', async t => {
    const data = { ...page, rows: rows.map(r => ({ ...r, initialRoute: r === payments ? 'full' : 'short' })) };
    const ui = await mount(t, os, { portfolio: () => ok(data) });
    await ui.tap(/^Indicadores$/);
    await ui.tap(/^Filtros$/);
    const selected = [/^7 dias$/, /^Execução real$/, /^Completa$/];
    for (const option of selected) await ui.tap(option);
    await ui.search('Orla');
    await ui.tap(/^Atlas$/);
    expect.soft(ui.searchValue()).toBe('');
    expect.soft(ui.labels()).not.toContain('Limpar filtros');
    expect.soft(ui.get(/^Todo o período$/).props.accessibilityState.selected).toBe(true);
    expect.soft(ui.announcements()).toBe('1 projeto · 1 demanda');
    await ui.back();
    expect(ui.focused()).toBe('Atlas');
    expect(ui.searchValue()).toBe('Orla');
    for (const option of selected) expect(ui.get(option).props.accessibilityState.selected).toBe(true);
  });

  test('C05 · Etapas conserva a busca da fila e não duplica a demanda com trabalho paralelo', async t => {
    const ui = await mount(t, os);
    await ui.tap(/^Operação$/i);
    await ui.search('conciliacao');
    await ui.tap(/^Etapas\b/i);
    expect(ui.labels().filter(name => payment.test(name))).toHaveLength(1);
    expect(ui.text()).not.toContain(statement.title);
    expect(ui.text()).toMatch(/bloque/i);
    await ui.tap(payment);
    expect(ui.text()).toContain(payments.title);
    await ui.back();
    ui.get(payment);
    expect(ui.text()).not.toContain(agenda.title);
  });

  test('C07 · Agentes distingue tentativas homônimas de demandas diferentes e exclui a tarefa pronta', async t => {
    const ui = await mount(t, os);
    await ui.tap(/^Agentes$/i);
    expect(ui.text()).toMatch(/2 agentes ativos/i);
    expect(ui.text()).toContain(payments.title);
    expect(ui.text()).toContain(statement.title);
    expect(ui.text()).not.toContain('Preparar dados de teste');
    expect(ui.text()).toMatch(/codex/i);
    await ui.tap(/^(?=.*Conciliação de pagamentos)(?=.*(?:execução|tentativa|J1|agente))/i);
    expect(ui.text()).toContain(payments.title);
    expect(ui.text()).not.toContain(statement.title);
    await ui.back();
    expect(ui.text()).toContain(statement.title);
  });

  test('C09/C11 · workspace liga prova recusada à demanda e mantém o passado até voltar ao presente', async t => {
    const ui = await mount(t, os, { workspace: true });
    await ui.tap(payment);
    expect(ui.text()).toMatch(/D1|Conciliação de pagamentos/);
    await ui.tap(/^Qualidade\b/i);
    expect(ui.text()).toMatch(/J2/);
    expect(ui.text()).toMatch(/prova.{0,24}(falhou|recusada|reprovada)/i);
    await ui.tap(/^Histórico\b/i);
    expect(ui.text()).toMatch(/Falha.*J2/i);
    await ui.tap(/^Anterior$/i);
    await ui.tap(/^Histórico\b/i);
    expect(ui.text()).toMatch(/1 de 2|geração 1\b/i);
    expect(ui.text()).not.toContain('J2');
    await ui.present();
    expect(ui.text()).toMatch(/Falha.*J2/i);
    expect(ui.calls).toContainEqual({ name: 'monitor.portfolio', input: { version: 1, filter: 'workspace', workspaceId: 'ws-orla' } });
    expect(ui.calls).toContainEqual({ name: 'monitor.read', input: { version: 1, target: payments.target } });
  });

  test('C13/C15 · Indicadores abre a amostra de abertas incluindo backlog e explicita custo desconhecido', async t => {
    const ui = await mount(t, os);
    await ui.tap(/^Indicadores$/i);
    expect(ui.text()).toMatch(/custo.{0,60}(indisponível|sem (dados|registro|fonte)|não (informado|registrado|medido))/i);
    expect(ui.text()).not.toMatch(/(?:R\$|US\$)\s*0\b/);
    const sample = /^(?=.*Orla)(?=.*abertas)(?=.*\b3\b)/i;
    ui.get(/^(?=.*Norte)(?=.*entreg)(?=.*\b1\b)/i);
    await ui.tap(sample);
    for (const row of [payments, statement, agenda]) expect(ui.text()).toContain(row.title);
    expect(ui.text()).not.toContain('Busca de produtos');
    expect(ui.announcements()).toMatch(/\b3 demandas\b/i);
    await ui.back();
    ui.get(sample);
  });

  test('C16/C30 · atravessa lote vazio e encontra a decisão do 24º projeto sem paginação manual', async t => {
    const projects = Array.from({ length: 23 }, (_, i) => ({ project: ref(String.fromCharCode(97 + i)), projectName: 'Equipe ' + i }));
    const zenite = { project: ref('Z'), projectName: 'Zênite' };
    const decision = demand(zenite, '6', 'Fechar calendário', [], { group: 'decision', next: { ...next, verb: 'answer', role: 'owner' } });
    decision.started = false;
    const ui = await mount(t, os, { portfolio: ({ cursor }) => cursor === ref('X')
      ? ok({ ...page, rows: [decision], projects: [...projects.slice(20), zenite] })
      : ok({ ...page, rows: [], projects: projects.slice(0, 20), partial: true, cursor: ref('X') }) });
    expect(ui.text()).toContain('Zênite');
    await ui.tap(/^Atenção\b/i);
    await ui.search('zenite');
    await ui.tap(/^(?=.*Demandas)(?=.*Zênite)(?=.*\b1\b)/i);
    expect(ui.text()).toContain(decision.title);
    expect(ui.calls).toContainEqual({ name: 'monitor.portfolio', input: { version: 1, filter: 'all', cursor: ref('X') } });
  });

  test('C17/C19 · uma negativa do panorama impede expor dados mesmo com catálogo v1 disponível', async t => {
    const ui = await mount(t, os, { portfolio: () => error('DENIED') });
    expect(ui.text()).not.toMatch(/Orla|Atlas|Norte/);
    expect(ui.text()).toMatch(/autorização|acesso/i);
    const denied = ui.calls.findIndex(c => c.name === 'monitor.portfolio');
    expect(denied).toBeGreaterThanOrEqual(0);
    expect(ui.calls.slice(denied + 1).map(c => c.name)).not.toContain('monitor.catalog');
  });

  test('C19 · catálogo v1 continua consultável se o host não oferece o panorama', async t => {
    const ui = await mount(t, os, { portfolio: () => error('INCOMPATIBLE') });
    expect(ui.text()).toMatch(/Orla.*D1/i);
    expect(ui.text()).not.toContain(payments.title);
    await ui.search('ATLAS');
    expect(ui.text()).toContain('Atlas');
    expect(ui.text()).not.toContain('Orla');
  });

  test('C11/C19 · no workspace v1 o evento posterior fica fora do quadro histórico', async t => {
    const ui = await mount(t, os, { workspace: true, portfolio: () => error('INCOMPATIBLE') });
    await ui.tap(payment);
    await ui.tap(/^(Tempo|Histórico)$/i);
    expect(ui.text()).toMatch(/Falha.*J2/i);
    await ui.tap(/^Anterior$/i);
    expect(ui.text()).toMatch(/1 de 2|geração 1\b/i);
    expect(ui.text()).not.toContain('J2');
    await ui.present();
    expect(ui.text()).toMatch(/Falha.*J2/i);
  });
});

describe.each(['web', 'android'])('R22 · avisos da carteira em %s', os => {
  test('descobrir uma demanda no segundo lote não é uma atualização da demanda', async t => {
    const projects = Array.from({ length: 20 }, (_, i) => ({
      project: ref(String.fromCharCode(97 + i)), projectName: 'Equipe ' + i,
    }));
    const second = Promise.withResolvers();
    let current = [{ ...payments, generation: 4 }];
    let loading = true;
    const ui = await mount(t, os, { portfolio: ({ cursor }) => {
      if (cursor) return loading ? second.promise : ok({ ...page, rows: current });
      return ok({ ...page, projects, rows: [], partial: true, cursor: ref('X') });
    } });
    expect(ui.text()).toContain('Cobertura parcial');
    expect(ui.text()).not.toContain('Orla');
    await act(async () => second.resolve(ok({ ...page, rows: current })));
    loading = false;

    async function check(stage, count) {
      expect(ui.text()).toContain('Orla');
      expect.soft(ui.text().match(/\bMudou\b/g) ?? [], stage + ' em Projetos').toHaveLength(count);
      await ui.tap(/^Operação$/);
      expect(ui.text()).toContain(payments.title);
      expect.soft(ui.text().match(/\bAtualizada\b/g) ?? [], stage + ' na fila').toHaveLength(count);
      await ui.back();
    }
    await check('Varredura inicial G4', 0);
    await ui.tap(/^Atualizar$/);
    await check('Reconfirmação G4', 0);
    current = [{ ...payments, generation: 5 }];
    await ui.tap(/^Atualizar$/);
    await check('Avanço G5', 1);
    current = [...current, rows[3]];
    await ui.tap(/^Atualizar$/);
    ui.get(/^Demandas 1 · Atlas$/);
    await check('Inclusão após a varredura', 2);
  });
});

describe.each(['web', 'android'])('R8 R22 · continuidade em %s', os => {
  test('consultar D1 preserva o aviso de D2 na fila e no projeto após reconfirmação', async t => {
    const d2 = demand(orla, '2', 'Extrato mensal', [task('X', 'Definir taxa', 'ready')]);
    d2.target.edition = ref('S');
    let current = d2;
    const ui = await mount(t, os, { portfolio: () =>
      ok({ ...page, projects: [orla], rows: current ? [payments, current] : [payments] }) });
    const list = /^Demandas 2 · Orla$/;
    const notice = 'Orla · D2 · Execução real · Atualizada';
    expect(ui.text()).not.toContain('Mudou');
    const decision = { ...next, role: 'owner', verb: 'answer', reason: 'requirement' };
    current = { ...d2, generation: 3,
      tasks: [{ ...d2.tasks[0], state: 'blocked', reason: 'Decisão pendente' }],
      summary: { ...d2.summary, group: 'decision', next: decision, reasons: [decision], waitingSince: at } };
    await ui.tap(/^Atualizar$/);
    expect(ui.text()).toContain('Mudou');
    await ui.tap(list);
    expect(ui.text()).toContain(notice);
    await ui.tap(/^Orla · D1 · Conciliação de pagamentos$/);
    ui.get(/^Qualidade$/);
    const reads = () => ui.calls.filter(c => c.name === 'monitor.portfolio').length;
    const before = reads();
    await ui.back();
    await ui.tap(/^Atualizar$/);
    expect(reads()).toBeGreaterThan(before);
    expect(ui.calls.filter(c => c.name === 'monitor.read').map(c => c.input.target))
      .toContainEqual(payments.target);
    ui.get(/^Orla · D2 · Extrato mensal$/);
    expect.soft(ui.text()).toContain(notice);
    expect(ui.text()).not.toContain('Orla · D1 · Execução real · Atualizada');
    await ui.back();
    ui.get(list);
    expect.soft(ui.text()).toContain('Mudou');
    current = null;
    await ui.tap(/^Atualizar$/);
    ui.get(/^Demandas 1 · Orla$/);
    expect(ui.text()).not.toContain('Mudou');
  });

  test('R21 e R28 · distribuição inclui reservas, reaberturas e linhas apenas históricas', async t => {
    const open = demand(orla, '1', 'Inventário', [
      task('A', 'Importar', 'reserved'),
      ...['B', 'C', 'D', 'E'].map(id => task(id, 'Conferir ' + id, 'waiting', ['A'])),
    ]);
    const reopened = demand(orla, '2', 'Retificação', [task('F', 'Rever', 'reopened')]);
    const closed = demand(orla, '3', 'Arquivo', [task('G', 'Arquivar', 'reserved'), task('H', 'Registrar', 'done')],
      { phase: 'closed', group: 'closed', outcome: 'adverse' });
    const ui = await mount(t, os, { portfolio: () =>
      ok({ ...page, projects: [orla], rows: [open, reopened, closed] }) });
    await ui.tap(/^Tarefas 8 · Orla$/);
    expect(ui.announcements()).toMatch(/8 tarefas.*0 em execução.*0 intervenções.*4 em backlog.*1 concluída/);
    for (const count of ['1 reservada', '1 reaberta', '1 histórica']) {
      expect.soft(ui.announcements()).toContain(count);
      expect.soft(ui.text()).toContain(count);
    }
    await ui.tap(/^Filtros$/);
    await ui.tap(/^Reservadas$/);
    expect(ui.announcements()).toMatch(/\b1 tarefa\b/);
    expect(ui.text()).toContain('Importar');
    expect(ui.text()).not.toContain('Arquivar');
  });
});

// Mesma superfície montada durante a visita à carteira, a consulta direta e a suspensão.
async function readingDesk(t, os, second = false) {
  const listeners = new Set();
  const appState = {
    currentState: 'active',
    addEventListener(event, fn) {
      if (event === 'change') listeners.add(fn);
      return { remove: () => listeners.delete(fn) };
    },
  };
  const change = value => act(async () => {
    appState.currentState = value;
    for (const fn of listeners) fn(value);
  });
  const d1 = { ...payments, initialRoute: 'short' };
  const d2 = { ...statement, target: { ...statement.target, edition: ref('S') } };
  const desk = { denied: false, d1, d2 };
  const ui = await mount(t, os, {
    appState, target: () => d1.target,
    portfolio: () => desk.denied ? error('DENIED') :
      ok({ ...page, projects: [orla], rows: second ? [d1, d2] : [d1] }),
    liveAt(generation = d1.generation) {
      expect(generation).toBe(d1.generation);
      return { ...live(2), target: d1.target, frame: { ...frame(2), generation }, row: d1 };
    },
  });
  const list = () => ui.tap(second ? /^Demandas 2 · Orla$/ : /^Demandas 1 · Orla$/);
  const openChanges = async () => {
    await ui.tap(/^Orla · D1 · Conciliação de pagamentos$/);
    await ui.tap(/^O que mudou$/);
  };
  const backToList = async () => {
    await ui.back();
    await ui.back();
    ui.get(/^Orla · D1 · Conciliação de pagamentos$/);
  };
  const suspend = async update => {
    await change('background');
    expect(ui.text()).not.toContain(payments.title);
    update();
    const start = ui.calls.length;
    await change('active');
    expect(ui.calls.slice(start).some(c => c.name === 'monitor.portfolio')).toBe(true);
  };
  const interval = after => {
    const through = d1.generation;
    expect.soft(ui.calls.findLast(c => c.name === 'monitor.events')?.input)
      .toMatchObject({ target: d1.target, after, through, production: true });
    expect.soft(ui.text()).toContain((after ? 'Após a geração ' + after : 'Desde a abertura') + ' até ' + through);
    expect.soft(ui.text().includes('Falhas no intervalo · 1')).toBe(after < 2);
  };
  return { ...ui, desk, list, openChanges, backToList, suspend, interval };
}

describe.each(['web', 'android'])('R9 R11 R22 R24 · referência por edição em %s', os => {
  const change1 = 'Orla · D1 · Execução real · Atualizada';
  const change2 = 'Orla · D2 · Execução real · Atualizada';

  test('marcar D1 em G3 conserva a leitura ao reabrir, sem consumir D2 nem G4', async t => {
    const ui = await readingDesk(t, os, true);
    ui.desk.d1.generation = ui.desk.d2.generation = 3;
    await ui.tap(/^Atualizar$/);
    await ui.list();
    expect(ui.text()).toContain(change1);
    expect(ui.text()).toContain(change2);
    await ui.openChanges();
    ui.interval(0);
    await ui.tap(/^Marcar como visto$/);
    expect(ui.text()).toContain('Após a geração 3 até 3');
    await ui.backToList();
    await ui.tap(/^Atualizar$/);
    expect.soft(ui.text()).not.toContain(change1);
    expect(ui.text()).toContain(change2);
    await ui.openChanges();
    ui.interval(3);
    await ui.backToList();
    await ui.back();
    expect(ui.text()).toContain('Mudou');
    ui.desk.d1.generation = 4;
    await ui.tap(/^Atualizar$/);
    await ui.list();
    expect(ui.text()).toContain(change1);
    expect(ui.text()).toContain(change2);
    await ui.openChanges();
    ui.interval(3);
  });

  test('abrir o resumo não consome o aviso e confirmar a única leitura remove Mudou', async t => {
    const ui = await readingDesk(t, os);
    ui.desk.d1.generation = 3;
    await ui.tap(/^Atualizar$/);
    await ui.list();
    await ui.openChanges();
    await ui.backToList();
    expect(ui.text()).toContain(change1);
    await ui.openChanges();
    ui.interval(0);
    await ui.tap(/^Marcar como visto$/);
    await ui.backToList();
    await ui.back();
    await ui.tap(/^Atualizar$/);
    expect(ui.text()).not.toContain('Mudou');
  });

  test('suspender Projetos compara só após reconfirmar e distingue estabilidade de avanço', async t => {
    const ui = await readingDesk(t, os);
    await ui.suspend(() => {});
    ui.get(/^Demandas 1 · Orla$/);
    expect(ui.text()).not.toContain('Mudou');
    await ui.suspend(() => {
      ui.desk.d1.generation++;
      ui.desk.d1.title = 'Operação revisada';
    });
    expect.soft(ui.text()).toContain('Mudou');
    await ui.list();
    ui.get(/^Orla · D1 · Operação revisada$/);
    expect(ui.text()).toContain(change1);
  });

  test('suspender o detalhe confirmado marca G2 e preserva o aviso da G3 até a confirmação', async t => {
    const ui = await readingDesk(t, os);
    await ui.list();
    await ui.openChanges();
    ui.interval(0);
    await ui.suspend(() => { ui.desk.d1.generation++; });
    ui.interval(2);
    await ui.backToList();
    expect.soft(ui.text()).toContain(change1);
    await ui.openChanges();
    ui.interval(2);
    await ui.tap(/^Marcar como visto$/);
    await ui.backToList();
    expect(ui.text()).not.toContain(change1);
  });

  for (const kind of ['revogação', 'outra edição']) test(kind + ' descarta a referência anterior mesmo com o mesmo alias', async t => {
    const ui = await readingDesk(t, os);
    await ui.list();
    await ui.openChanges();
    await ui.tap(/^Marcar como visto$/);
    expect(ui.text()).toContain('Após a geração 2 até 2');
    await ui.backToList();
    await ui.back();
    if (kind === 'revogação') {
      await ui.suspend(() => { ui.desk.denied = true; });
      expect(ui.text()).toContain('Sem autorização de leitura');
      expect(ui.text()).not.toContain('Orla');
      ui.desk.denied = false;
      await ui.tap(/^Tentar novamente$/);
    } else {
      ui.desk.d1.target = { ...payments.target, edition: ref('Z') };
      await ui.tap(/^Atualizar$/);
    }
    await ui.list();
    await ui.openChanges();
    ui.interval(0);
  });
});

test('C20 · Voltar de O que mudou recupera o controle de origem na reabertura da G6 já lida', async t => {
  const ui = await readingDesk(t, 'web');
  const d1 = ui.desk.d1;
  const answer = { ...next, verb: 'answer', role: 'owner', reason: 'requirement', point };
  d1.generation = 6;
  d1.summary = { ...d1.summary, group: 'decision', next: answer, reasons: [answer] };
  await ui.tap(/^Atualizar$/);
  await ui.list();
  await ui.tap(/^Filtros$/);
  await ui.tap(/^Responsável$/);
  const row = /^Orla · D1 · Conciliação de pagamentos$/;
  await ui.tap(row);
  await ui.tap(/^Qualidade$/);
  await ui.back();
  expect(ui.focused()).toBe('Fluxo');
  await ui.tap(/^O que mudou$/);
  ui.interval(0);
  await ui.tap(/^Marcar como visto$/);
  expect(ui.text()).toContain('Após a geração 6 até 6');
  await ui.back();
  expect(ui.get(/^Fluxo$/).props['aria-selected']).toBe(true);
  expect.soft(ui.focused(), 'após visitar Qualidade').toBe('O que mudou');
  await ui.back();
  expect(ui.focused()).toMatch(row);
  expect(ui.get(/^Responsável$/).props['aria-pressed']).toBe(true);
  await ui.tap(/^Atualizar$/);
  await ui.openChanges();
  ui.interval(6);
  await ui.back();
  expect(ui.get(/^Fluxo$/).props['aria-selected']).toBe(true);
  expect.soft(ui.focused(), 'na reabertura direta da G6').toBe('O que mudou');
  await ui.back();
  expect(ui.focused()).toMatch(row);
  expect(ui.get(/^Responsável$/).props['aria-pressed']).toBe(true);
});

test('C20 · Voltar de Balanço restaura o controle que o abriu a partir de Fluxo', async t => {
  const closed = { ...payments, summary: { ...rows[4].summary, alias: payments.summary.alias } };
  const ui = await mount(t, 'web', {
    portfolio: () => ok({ ...page, projects: [orla], rows: [closed] }),
    liveAt: () => ({ ...live(2), frame: { ...frame(2), summary: closed.summary }, row: closed }),
  });
  await ui.tap(/^Demandas 1 · Orla$/);
  await ui.tap(/^Orla · D1 · Conciliação de pagamentos$/);
  await ui.tap(/^Balanço$/);
  expect(ui.get(/^Balanço$/).props['aria-pressed']).toBe(true);
  await ui.back();
  expect(ui.get(/^Fluxo$/).props['aria-selected']).toBe(true);
  expect(ui.focused()).toBe('Balanço');
});

describe.each(['web', 'android'])('Foco18 · C29 · %s', os => {
  test.for([
    ['', 'Atividade B · Em execução · D1'],
    ['Atividade A', 'Filtros'],
  ])('ao sair do filtro com busca "%s", avisa e devolve o foco a %s uma só vez', async ([query, destination], t) => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    t.onTestFinished(() => vi.useRealTimers());
    const requests = [];
    const reader = {
      isScreenReaderEnabled: async () => true,
      sendAccessibilityEvent(node, type) { requests.push([node.accessibilityLabel, type]); },
    };
    let generation = 2;
    const ui = await mount(t, os, { reader, portfolio: () => ok({ ...page, projects: [orla], rows: [
      { ...demand(orla, '1', 'Conciliação', [
        generation === 3 ? { ...task('A', 'Atividade A', 'blocked'), reason: 'Falha de prova' }
          : task('A', 'Atividade A', 'running'),
        task('B', 'Atividade B', 'running'),
      ]), generation },
    ] }) });
    const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(600); });
    await ui.tap(/^Tarefas 2 · Orla$/);
    await ui.tap(/^Em execução$/);
    if (query) await ui.search(query);
    await ui.tap(/^Atividade A ·/);
    generation++;
    await ui.tap(/^Atualizar$/);
    await ui.back();
    await settle();
    expect(ui.searchValue()).toBe(query);
    expect(ui.labels().filter(label => /^Atividade /.test(label))).toEqual(query ? [] : [destination]);
    expect.soft(ui.announcements()).toMatch(/tarefa.*(?:saiu|fora|não está|não faz parte).*(?:recorte|filtro|lista)/i);
    expect.soft(ui.focused()).toBe(destination);
    if (os === 'android') expect.soft(requests).toEqual([[destination, 'focus']]);
    requests.length = 0;
    generation++;
    await ui.tap(/^Atualizar$/);
    await settle();
    ui.get(/^Atividade A · Em execução/);
    expect.soft(ui.focused()).toBeUndefined();
    expect.soft(requests).toEqual([]);
  });
});
