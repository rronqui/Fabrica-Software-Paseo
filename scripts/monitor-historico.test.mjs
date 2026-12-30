import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, test, vi } from 'vitest';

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
    entryPoints: [fileURLToPath(new URL('client/Monitor.tsx', plugin))],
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
const task = (id, state, dependsOn = [], extra = {}) => ({
  id, title: 'Atividade ' + id, phase: 'Implementação', role: 'Desenvolvimento', state, dependsOn,
  reason: null, agent: null, accepted: null, criteria: null, ...extra,
});
function row(n, title, tasks, { summary, ...extra } = {}) {
  return {
    target: { project: ref('Orla'), run: ref(n), edition: ref('E' + n) },
    projectName: 'Orla', title, generation: 2, at, planVersion: tasks.length ? 1 : null, complete: tasks.length > 0,
    started: true, tasks, jobs: [], capacity: 3, remaining: 5, deadline: null,
    summary: { alias: 'D' + n, kind: 'real', opened, outcome: 'open', phase: 'implementation',
      group: 'normal', coverage: 'full', waitingSince: null, impact: 0,
      next, reasons: [], ...summary },
    initialRoute: 'full', initialLimit: 3, veto: null, deliveredAt: null, ...extra,
  };
}
const point = (generation, position) => ({ generation, position });
function frame(r) {
  return { generation: r.generation, at: r.at, summary: r.summary, route: ['implementation', 'review', 'validation'],
    stages: ['RED', 'GREEN', 'integration', 'review-technical', 'review-requirements', 'validate', 'promote'],
    waves: [], jobs: [], slices: [], capacity: r.capacity, occupied: 0, active: 0, remaining: r.remaining,
    integrated: 0, total: 0, gaps: [] };
}
function FlatList({ data, renderItem, ListHeaderComponent, ListEmptyComponent, ListFooterComponent }) {
  return h('View', null, ListHeaderComponent, data.length ? data.map((item, index) =>
    h(React.Fragment, { key: item.id ?? index }, renderItem({ item, index }))) : ListEmptyComponent, ListFooterComponent);
}
async function mount(t, current, { past, os = 'web', facts = [], prepare } = {}) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  const failures = [], calls = [];
  const { target, projectName } = current;
  const portfolio = () => ({ rows: [current], projects: [{ project: target.project, projectName }],
    checkedAt, unavailable: 0, partial: false, cursor: null });
  const reply = data => ({ version: 1, ok: true, data });
  function response(name, input) {
    if (name === 'monitor.portfolio') return portfolio();
    if (!['project', 'run', 'edition'].every(k => target[k] === input.target?.[k]))
      throw Error('Alvo não autorizado no ensaio');
    const cut = past && input.generation === past.generation ? past : current;
    const live = { target, checkedAt, frame: frame(cut), estimate: null };
    if (name === 'monitor.read') return live;
    if (name === 'monitor.events') {
      const events = facts.filter(f => f.point.generation > input.after && f.point.generation <= input.through &&
        (!f.veto || input.production === true));
      return { target, events, through: input.through, cursor: null, coverage: 'full' };
    }
    if (name === 'monitor.replay' && past) return { target, through: current.generation, first: 1, prefix: ref('P'),
      checkedAt, frames: [frame(cutAt(1, null)), frame(past), frame(current)], coverage: 'full', reused: false, cursor: null };
    // O veto pode ocorrer antes de haver plano.
    if (name === 'monitor.detail') return { live, impact: null, balance: null,
      ...(input.production && cut.veto ? { veto: cut.veto } : {}), timing: {
        elapsedMs: null, unionMs: null, effortMs: null, longest: [], open: [], coverage: 'partial', gaps: ['gap'], spans: [],
      } };
    throw Error('Consulta inesperada ' + name);
  }
  let publish;
  const sdk = {
    useWorkspaceLayout: () => true,
    useSubscription(channel, input, receive) {
      if (channel.name === 'monitor.portfolio.watch') {
        channel.input.parse(input);
        publish = () => receive(channel.event.parse(reply(portfolio())));
      }
      return { status: 'live' };
    },
    useRpc: rpc => React.useCallback(async input => {
      try {
        rpc.input.parse(input);
        calls.push({ name: rpc.name, input });
        const data = response(rpc.name, input);
        if (prepare) await prepare(rpc.name, input, data);
        return rpc.output.parse(reply(data));
      } catch (e) { failures.push(e.message); throw e; }
    }, [rpc]),
  };
  const native = { Platform: { OS: os }, Text: 'Text', View: 'View', Pressable: 'Pressable',
    useWindowDimensions: () => ({ width: os === 'web' ? 1440 : 412, fontScale: 1 }),
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    BackHandler: { addEventListener: () => ({ remove() {} }) } };
  const primitives = { FlatList, ScrollView: 'ScrollView', Icon: 'Icon', TextInput: 'TextInput' };
  const mod = { exports: {} };
  load(mod, mod.exports, name => name === 'react-native' ? native : name === '@getpaseo/plugin/client' ? sdk :
    name === '@getpaseo/plugin/client/ui' ? primitives : requireReact(name));
  let tree;
  t.onTestFinished(async () => {
    await act(async () => tree?.unmount());
    vi.unstubAllGlobals();
    expect(failures).toEqual([]);
  });
  await act(async () => {
    tree = create(h(mod.exports.Monitor, { host: { id: 'local' }, layout: { platform: os, compact: os === 'android' },
      theme: { colors: {} } }), { createNodeMock: () => ({
      focus() {}, scrollToOffset() {},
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
    hits[0].props.onPress();
  });
  const advance = fresh => act(async () => {
    current = fresh;
    publish();
  });
  return { tap, text, names, calls, advance };
}


const A = 'a'.repeat(64), B = 'b'.repeat(64), C = 'c'.repeat(64);
const decision = { role: 'Responsável', reason: 'Decisão pendente' };
const answer = { ...next, verb: 'answer', role: 'owner', reason: 'requirement', point: point(3, 1) };
function plan(tasks, impact) {
  return row(1, 'Apuração', [
    task(A, 'blocked', [], { title: 'Definir taxa', ...decision }),
    task(B, 'blocked', [], { title: 'Definir base', ...decision }),
    ...tasks,
  ], { generation: 4, started: false, capacity: null, remaining: null, summary: { group: 'decision', impact, waitingSince: opened,
    next: answer, reasons: [answer, { ...answer, point: point(4, 1) }] } });
}
const one = /\b1 (?:sem outra predecessora|sucessora.{0,28}liberável)/i;
const zero = /\b0 (?:sem outra predecessora|sucessoras.{0,28}liberáveis)/i;

test('C04/C31 · o impacto de A no detalhe confere com a fila quando C só aguarda A', async t => {
  const ui = await mount(t, plan([
    task(C, 'waiting', [A], { title: 'Apurar taxa', reason: 'Aguardando predecessoras' }),
  ], 1));
  await ui.tap(/^Demandas 1 · Orla$/);
  expect(ui.text()).toContain('1 sucessora diretamente liberável');
  await ui.tap(/^Tarefas · 3 · D1$/);
  await ui.tap(/^Definir taxa ·/);
  expect(ui.text()).toContain('Apurar taxa');
  expect(ui.text().split('Tarefas sucessoras').at(-1)).toMatch(one);
});

test('C31 · o detalhe calcula por tarefa, sem comparar a legenda nem copiar o impacto de A para B', async t => {
  // A tem uma junção ainda retida. B libera apenas C, pois a junção ainda depende de A.
  const ui = await mount(t, plan([
    task(C, 'waiting', [B], { title: 'Apurar base', reason: 'Dependência pendente' }),
    task('d'.repeat(64), 'waiting', [A, B], { title: 'Consolidar valores' }),
  ], 0), { os: 'android' });
  await ui.tap(/^Tarefas 4 · Orla$/);
  await ui.tap(/^Definir taxa ·/);
  expect(ui.text()).toContain('Ainda depende de Definir base');
  expect(ui.text()).toMatch(zero);
  await ui.tap(/^Voltar$/);
  await ui.tap(/^Definir base ·/);
  expect(ui.text()).toContain('Ainda depende de Definir taxa');
  expect(ui.text().split('Tarefas sucessoras').at(-1)).toMatch(one);
});

test('C31 · na execução nativa a espera por A não basta quando se esgotaram as tentativas', async t => {
  const ui = await mount(t, row(1, 'Cobrança', [
    task('A', 'blocked', [], { title: 'Ajustar taxa', reason: 'Prova recusada' }),
    task('C', 'waiting', ['A'], { title: 'Verificar taxa', reason: 'Aguardando predecessoras' }),
  ], { remaining: 0, summary: { group: 'blocked', impact: 0,
    next: { ...next, verb: 'blocked', slice: 'A', reason: 'proof' } } }));
  await ui.tap(/^Tarefas 2 · Orla$/);
  await ui.tap(/^Ajustar taxa ·/);
  expect(ui.text()).toContain('Verificar taxa');
  expect(ui.text()).toMatch(zero);
});

const block = { ...next, verb: 'blocked', reason: 'ineligible' };
function cutAt(generation, veto) {
  const time = [opened, '2026-12-26T12:00:00.000Z', at][generation - 1];
  return row(1, 'Conciliação', [], { generation, at: time, veto,
    summary: veto ? { group: 'blocked', next: block, reasons: [block], impact: null, waitingSince: time } : {} });
}
const wait = { point: point(2, 1), at: cutAt(2, 'limit').at, type: 'wait', reason: 'ineligible', veto: 'limit',
  slice: null, job: null, related: null };
const resume = { point: point(3, 0), at, type: 'resume', reason: null, slice: null, job: null, related: null };
const limit = /(?:veto|impedimento|despacho impedido).{0,55}limite de execução/i;
const capacity = /(?:veto|impedimento|despacho impedido).{0,55}capacidade de execução/i;
test('C20 · o histórico não presume confirmação de um plano sem situação', async t => {
  const fact = { point: point(2, 1), at, type: 'phase', reason: null, slice: null, job: null, related: null,
    production: { type: 'plan', revision: 1, total: 1, task: null, criterion: null, proof: null } };
  const ui = await mount(t, cutAt(3, null), { facts: [fact] });
  await open(ui);
  await ui.tap(/^Histórico$/);
  expect(ui.text()).toContain('Plano registrado');
  expect(ui.text()).not.toContain('Plano confirmado');
});

test('C20 · distingue revisão pendente, parcial e confirmada no mesmo histórico', async t => {
  const facts = ['pending', 'partial', 'confirmed'].map((status, i) => ({
    point: point(i + 2, 1), at, type: 'phase', reason: null, slice: null, job: null, related: null,
    production: { type: 'plan', status, revision: i + 1, total: i, task: null, criterion: null, proof: null },
  }));
  const ui = await mount(t, { ...cutAt(3, null), generation: 4 }, { facts });
  await open(ui);
  await ui.tap(/^Histórico$/);
  for (const label of ['Plano pendente', 'Plano parcial', 'Plano confirmado']) expect(ui.text()).toContain(label);
});

async function open(ui) {
  await ui.tap(/^Demandas 1 · Orla$/);
  await ui.tap(/^Orla · D1 · Conciliação$/);
}
function detail(ui, target, generation) {
  expect(ui.calls).toContainEqual({ name: 'monitor.detail', input: { version: 1, target, generation, production: true } });
}

test('C11/C18 · após retomada, o Histórico e o registro de espera explicam o veto no ponto próprio', async t => {
  const ui = await mount(t, cutAt(3, null), { past: cutAt(2, 'limit'), facts: [wait, resume] });
  await open(ui);
  expect(ui.text()).not.toMatch(limit);
  await ui.tap(/^Histórico$/);
  expect(ui.calls.some(c => c.name === 'monitor.events' && c.input.production && c.input.through === 3)).toBe(true);
  expect(ui.text()).toContain('Retomada');
  expect(ui.text()).toContain('Eventos · 2');
  expect.soft(ui.text().split('Eventos · 2').at(-1)).toMatch(limit);
  await ui.tap(/ · 2\.1$/);
  expect(ui.text()).toContain('Registro · 2.1');
  expect.soft(ui.text()).toMatch(limit);
  expect.soft(ui.text()).not.toContain('Sem base comparável');
  await ui.tap(/^Voltar à origem$/);
  await ui.tap(/ · 3\.0$/);
  expect(ui.text()).toContain('Registro · 3.0');
  expect(ui.text()).not.toMatch(limit);
});

test('C18 · replay sem plano identifica o veto do corte anterior e não o leva para a retomada', async t => {
  const past = cutAt(2, 'limit');
  const ui = await mount(t, cutAt(3, null), { past, facts: [wait, resume], os: 'android' });
  await open(ui);
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Anterior$/);
  expect(ui.text()).toContain('2 de 3');
  if (ui.names().includes('Consultar tempos do corte')) await ui.tap(/^Consultar tempos do corte$/);
  detail(ui, past.target, 2);
  expect.soft(ui.text().split('Eventos ·')[0], 'O resumo do corte histórico sem plano deve explicar a restrição').toMatch(limit);
  await ui.tap(/^Qualidade$/);
  detail(ui, past.target, 2);
  expect(ui.text()).toMatch(/Geração 2\b/);
  expect.soft(ui.text()).toMatch(limit);
  await ui.tap(/^Voltar ao agora$/);
  expect(ui.text()).toMatch(/Geração 3\b/);
  expect(ui.text()).not.toMatch(limit);
});

test('C18 · durante a pausa, um novo veto na carteira não substitui o motivo da geração exibida', async t => {
  const past = cutAt(2, 'limit');
  const ui = await mount(t, past, { past });
  await open(ui);
  expect(ui.text()).toMatch(limit);
  await ui.tap(/^Histórico$/);
  detail(ui, past.target, 2);
  await ui.tap(/^Pausar a visualização$/);
  await ui.advance(cutAt(3, 'capacity'));
  expect(ui.text()).toContain('Visualização pausada');
  expect(ui.text()).not.toMatch(capacity);
  expect.soft(ui.text(), 'O corte pausado deve conservar o motivo já consultado').toMatch(limit);
  await ui.tap(/^Qualidade$/);
  detail(ui, past.target, 2);
  expect(ui.text()).toContain('Visualização pausada');
  expect(ui.text()).toMatch(/Geração 2\b/);
  expect(ui.text()).not.toMatch(capacity);
  expect.soft(ui.text()).toMatch(limit);
  await ui.tap(/^Voltar ao agora$/);
  expect(ui.text()).toMatch(/Geração 3\b/);
  expect(ui.text()).toMatch(capacity);
  expect(ui.text()).not.toMatch(limit);
});

test('v1 · Histórico consulta o servidor antigo sem production e não deduz causa de ineligible', async t => {
  const { initialRoute, initialLimit, deliveredAt, veto, ...legacy } = cutAt(3, null);
  const ui = await mount(t, legacy, { past: cutAt(2, 'limit'), facts: [resume] });
  await open(ui);
  await ui.tap(/^Histórico$/);
  expect(ui.text()).toContain('Retomada');
  await ui.tap(/^Anterior$/);
  expect(ui.text()).toContain('2 de 3');
  if (ui.names().includes('Consultar tempos do corte')) await ui.tap(/^Consultar tempos do corte$/);
  const queries = ui.calls.filter(c => ['monitor.detail', 'monitor.events'].includes(c.name));
  expect(queries.some(c => c.name === 'monitor.detail' && c.input.generation === 2)).toBe(true);
  expect(queries.some(c => c.name === 'monitor.events')).toBe(true);
  expect(queries.every(c => !('production' in c.input))).toBe(true);
  expect(ui.text()).not.toMatch(/veto confirmado|limite de execução|capacidade de execução/i);
});

test('P2 · abrir 4.1 no replay não recomenda avançar nem oferece a origem 1.1 enquanto aguarda a ação manual', async t => {
  // Desktop7, corte, árvores 5 e 6. O quadro básico chega antes da linha de produção.
  const action = { ...answer, point: point(4, 1) };
  const blocked = task(A, 'blocked', [], { ...decision, title: 'Conferir extratos' });
  const historical = row(1, 'Conciliação', [blocked], { generation: 4, capacity: null, remaining: null,
    summary: { group: 'decision', next: action, reasons: [action], waitingSince: at } });
  const current = { ...historical, generation: 6 };
  const past = { ...historical, summary: { ...historical.summary, group: 'normal', waitingSince: null,
    next: { ...next, point: point(1, 1) }, reasons: [] } };
  const event = { type: 'wait', point: action.point, at, reason: 'requirement', related: null,
    job: null, slice: null, production: { type: 'block', revision: 1, total: 1, task: A, criterion: null, proof: null } };
  let confirm;
  const pending = new Promise(resolve => { confirm = resolve; });
  const ui = await mount(t, current, { past, facts: [event], async prepare(name, input, data) {
    if (name === 'monitor.replay') {
      data.frames = Array.from({ length: 6 }, (_, i) => frame({ ...past, generation: i + 1 }));
    }
    if (name === 'monitor.read' && input.production) data.row = current;
    if (name === 'monitor.detail' && input.production && input.generation === 4) {
      await pending;
      data.live.row = historical;
    }
  } });
  await open(ui);
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Bloqueio da tarefa .*4\.1$/);
  expect(ui.text()).toContain('Registro · 4.1');
  await ui.tap(/^Abrir quadro histórico$/);
  detail(ui, current.target, 4);
  expect(ui.text()).toContain('Reprodução · 4 de 6');
  expect(ui.text()).toMatch(/Conferindo|Aguardando|Confirmando/i);
  expect.soft(ui.text()).not.toContain('Verificar a próxima etapa disponível');
  expect.soft(ui.names()).not.toContain('Ver registro · 1.1');
  expect.soft(ui.text(), 'A decisão da geração 6 ainda não confirma a da geração 4').not.toContain('Responder ao requisito');
  await act(async () => confirm());
  expect(ui.text()).toContain('Reprodução · 4 de 6');
  expect(ui.text()).toContain('Responsável · Responder ao requisito');
  expect(ui.names()).toContain('Ver registro · 4.1');
  expect(ui.text()).not.toContain('Verificar a próxima etapa disponível');
});
