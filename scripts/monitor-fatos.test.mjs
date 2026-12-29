import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, test, vi } from 'vitest';

// Cliente React real. Carteira, assinaturas e leituras controladas, sem projeto ou serviço externo.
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
const block = { ...next, verb: 'blocked', reason: 'ineligible' };
const liveJob = { key: 'J1', stage: 'GREEN', slice: 'B', role: 'developer', provider: 'codex',
  attempt: 1, wave: null, state: 'active', previous: null, reason: null, reserved: opened,
  started: opened, ended: null, proof: 'pending', point: null };

function task(id, title, state, extra = {}) {
  return { id, title, phase: 'Implementação', role: 'Desenvolvimento', state,
    dependsOn: [], reason: null, agent: null, accepted: null, criteria: null, ...extra };
}

// A prontidão técnica de A continua registrada mesmo com o despacho impedido.
// B já foi iniciada antes do veto. C ainda depende de A.
function demand({ generation = 2, held = true, parallel = false, other = false } = {}) {
  const projectName = other ? 'Atlas' : 'Orla';
  const alias = other ? 'D2' : 'D1';
  const tasks = [task('A', other ? 'Emitir nota' : 'Conciliar extrato', 'ready')];
  if (parallel) tasks.push(task('B', 'Conferir saldo', 'running', { agent: 'J1' }),
    task('C', 'Validar extrato', 'waiting', { dependsOn: ['A'], reason: 'Aguardando predecessoras' }));
  return {
    target: { project: ref(projectName), run: ref(alias), edition: ref('E' + alias) },
    projectName, title: other ? 'Notas' : 'Fechamento', generation, at: generation === 2 ? at : checkedAt,
    summary: { alias, kind: 'real', opened, outcome: 'open', phase: 'implementation', coverage: 'full',
      waitingSince: null, impact: held ? null : 0, group: held ? 'blocked' : 'normal',
      next: held ? block : next, reasons: held ? [block] : [] },
    planVersion: 1, complete: true, started: parallel, tasks, jobs: parallel ? [liveJob] : [],
    capacity: 3, remaining: 12, initialRoute: 'short', initialLimit: 20,
    deadline: null, deliveredAt: null, veto: held ? 'limit' : null,
  };
}

function live(row, summary) {
  const { target, generation, at, capacity, remaining, jobs } = row;
  const slices = row.tasks.filter(t => /^[A-Z]+$/.test(t.id)).map(t => ({ key: t.id, dependsOn: t.dependsOn, point: null,
    state: t.state === 'running' ? 'green' : t.state, reason: t.state === 'waiting' ? 'dependency' : null,
    stages: ['RED', 'GREEN'], jobs: t.agent ? [t.agent] : [], impact: null }));
  return { target, checkedAt, estimate: null, frame: {
    generation, at, summary, capacity, remaining, jobs, occupied: jobs.length, active: jobs.length,
    route: ['implementation', 'review'], stages: ['RED', 'GREEN'], waves: [], slices,
    integrated: 0, total: slices.length, gaps: [],
  } };
}

function FlatList({ data, renderItem, ListHeaderComponent, ListEmptyComponent, ListFooterComponent }) {
  return h('View', null, ListHeaderComponent, data.length ? data.map((item, index) =>
    h(React.Fragment, { key: item.id ?? index }, renderItem({ item, index }))) : ListEmptyComponent, ListFooterComponent);
}
async function mount(t, rows, { os = 'web', frameSummary } = {}) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  const errors = [];
  const projects = rows.map(r => ({ project: r.target.project, projectName: r.projectName }));
  const portfolio = () => ({ rows, projects, checkedAt, unavailable: 0, partial: false, cursor: null });
  const reply = data => ({ version: 1, ok: true, data });
  let publish, focused;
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
        if (rpc.name === 'monitor.portfolio') return rpc.output.parse(reply(portfolio()));
        const r = rows.find(x => ['project', 'run', 'edition'].every(k => x.target[k] === input.target?.[k]));
        if (rpc.name === 'monitor.read' && r) {
          return rpc.output.parse(reply(live(r, frameSummary?.(r) ?? r.summary)));
        }
        throw Error('Consulta inesperada ' + rpc.name);
      } catch (e) { errors.push(e.message); throw e; }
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
    expect(errors).toEqual([]);
  });
  await act(async () => {
    tree = create(h(mod.exports.Monitor, { host: { id: 'local' }, layout: { platform: os, compact: os === 'android' },
      theme: { colors: {} } }), { createNodeMock: ({ props }) => ({
      focus() { focused = props.accessibilityLabel; }, scrollToOffset() {},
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
  const advance = fresh => act(async () => {
    rows = [fresh];
    publish();
  });
  return { tap, text, names, advance, focus: () => focused };
}

const open = /^Orla · D1 · Fechamento$/;
const reason = /veto.{0,65}limite|limite.{0,65}(?:bloque|imped)/i;
const advance = /verificar a próxima etapa disponível|wave next|avançar (?:a|o)|iniciar (?:a )?(?:fatia|tarefa)/i;
const eligible = /^Tarefas prontas · /;

test('R03/R22 · o total de prontas e o atalho excluem só o despacho vetado', async t => {
  const ui = await mount(t, [demand(), demand({ other: true, held: false })]);
  expect(ui.names()).toContain('Pendências · 1');
  expect.soft(ui.names().filter(n => eligible.test(n))).toEqual(['Tarefas prontas · 1']);
  await ui.tap(eligible);
  expect(ui.text()).toContain('Emitir nota');
  expect.soft(ui.text(), 'A pronta técnica da Orla não pode ser despachada').not.toContain('Conciliar extrato');
  await ui.tap(/^Voltar$/);
  await ui.tap(/^Com prontas$/);
  expect(ui.names()).toContain('Demandas 1 · Atlas');
  expect(ui.names()).not.toContain('Demandas 1 · Orla');
});

test('R03 · Atenção expõe a causa do veto antes da reserva sem remover o pedido do backlog', async t => {
  const ui = await mount(t, [demand()]);
  await ui.tap(/^Atenção$/);
  expect(ui.names()).toContain('Demandas 1 · Orla');
  expect.soft(ui.text(), 'Motivo no resumo recolhido do projeto').toMatch(reason);
  await ui.tap(/^Orla$/);
  expect(ui.names()).toContain('Backlog de demandas 1 · Orla');
  expect(ui.names()).toContain('Backlog de tarefas 1 · Orla');
  await ui.tap(/^Pendências · 1$/);
  expect(ui.names()).toContain('Orla · D1 · Fechamento');
  expect(ui.text()).toMatch(reason);
  expect(ui.text()).not.toMatch(/\d+ sucessoras? diretamente liberáve|verificar a próxima etapa/i);
  expect(ui.text()).not.toMatch(/sem base comparável/i);
});

test('R03/C18 · Etapas e Fluxo mostram a mesma restrição quando o quadro já confirma o bloqueio', async t => {
  const ui = await mount(t, [demand({ parallel: true })]);
  await ui.tap(/^Demandas 1 · Orla$/);
  await ui.tap(/^Etapas$/);
  await ui.tap(/^Atenção$/);
  expect(ui.text()).toContain('Bloqueios 1');
  expect(ui.text()).toMatch(reason);
  expect(ui.text()).not.toMatch(advance);
  await ui.tap(open);
  expect(ui.text()).toMatch(reason);
  expect(ui.text()).toContain('Tarefas em execução · Conferir saldo');
  expect(ui.text()).not.toMatch(advance);
  expect.soft(ui.text(), 'A inelegibilidade para despacho não é uma lacuna estatística').not.toMatch(/sem base comparável/i);
  const a = ui.names().find(name => /^Fatia A /.test(name));
  expect(a, 'O fluxo precisa preservar a fatia').toBeDefined();
  expect.soft(a, 'A fatia não deve anunciar prontidão irrestrita').not.toMatch(/\bPronta$/i);
  await ui.tap(/^Voltar$/);
  expect(ui.focus()).toMatch(open);
  expect(ui.text()).toContain('Bloqueios 1');
});

test('R22 · Android mantém o backlog técnico e explica o impedimento na tarefa e na faixa', async t => {
  const ui = await mount(t, [demand({ parallel: true })], { os: 'android' });
  await ui.tap(/^Tarefas 3 · Orla$/);
  await ui.tap(/^Backlog$/);
  expect(ui.text()).toContain('Conciliar extrato');
  expect(ui.text()).toContain('Validar extrato');
  expect(ui.text()).not.toContain('Conferir saldo');
  expect.soft(ui.names().find(n => n.startsWith('Conciliar extrato · '))).not.toMatch(/· Pronta ·/);
  expect.soft(ui.text(), 'Fila de tarefas futuras').toMatch(reason);
  await ui.tap(/^Conciliar extrato · /);
  expect(ui.text()).toContain('Validar extrato');
  expect.soft(ui.text(), 'Detalhe da tarefa').toMatch(reason);
  expect.soft(ui.text()).not.toMatch(/\bPronta · Desenvolvimento|sem outra predecessora pendente ou condição registrada/i);
  await ui.tap(/^Voltar$/);
  expect(ui.focus()).toMatch(/^Conciliar extrato · /);
  await ui.tap(/^Filtros$/);
  await ui.tap(/^Prontas$/);
  expect(ui.text()).not.toContain('Conciliar extrato');
});

test('R22 · um veto de novo despacho preserva o agente e a tarefa já em execução', async t => {
  const ui = await mount(t, [demand({ parallel: true })]);
  expect(ui.names()).toContain('Agentes ativos · 1');
  await ui.tap(/^Agentes ativos · 1$/);
  expect(ui.names()).toContain('Ver execução · Orla · D1 · Fechamento · J1');
  expect(ui.text()).toContain('Conferir saldo');
  await ui.tap(/^Voltar$/);
  await ui.tap(/^Tarefas 3 · Orla$/);
  await ui.tap(/^Em execução$/);
  expect(ui.text()).toContain('Conferir saldo');
  expect(ui.text()).not.toMatch(/Conciliar extrato|Validar extrato/);
});

test('C18 · a ação da carteira prevalece no detalhe e a geração seguinte libera o retorno', async t => {
  // O quadro v1 não conhece a restrição agregada pela carteira de produção.
  const ui = await mount(t, [demand()], { frameSummary: r => r.veto ? demand({ held: false }).summary : r.summary });
  await ui.tap(/^Demandas 1 · Orla$/);
  expect(ui.text()).toMatch(reason);
  expect(ui.text()).not.toMatch(advance);
  await ui.tap(open);
  expect(ui.text()).toMatch(/Geração 2\b/);
  expect(ui.text()).toMatch(reason);
  expect.soft(ui.text(), 'Não orientar avanço no corte vetado').not.toMatch(advance);
  expect.soft(ui.text(), 'O detalhe deve orientar a resolução do mesmo impedimento da fila')
    .toMatch(/resolver o bloqueio|rever (?:a restrição|o limite)|regularizar o limite/i);
  await ui.advance(demand({ generation: 3, held: false }));
  expect(ui.text()).toMatch(/Geração 3\b/);
  expect(ui.text()).not.toMatch(/veto confirmado|resolver o bloqueio/i);
  expect(ui.text()).toMatch(advance);
  await ui.tap(/^Voltar$/);
  expect(ui.focus()).toMatch(open);
  expect(ui.text()).toMatch(advance);
  expect(ui.text()).not.toMatch(/veto confirmado/i);
  await ui.tap(/^Voltar$/);
  expect(ui.names()).toContain('Pendências · 0');
  expect(ui.names()).toContain('Tarefas prontas · 1');
});

test('C04 · a decisão de B não herda a sucessora da falha de A nem uma instrução de avanço', async t => {
  const row = demand({ held: false });
  const a = 'a'.repeat(64), b = 'b'.repeat(64), c = 'c'.repeat(64);
  row.started = true;
  row.tasks = [
    task(a, 'Corrigir cálculo', 'blocked', { reason: 'Prova recusada' }),
    task(b, 'Definir taxa', 'blocked', { reason: 'Decisão pendente', role: 'Responsável' }),
    task(c, 'Revalidar cálculo', 'waiting', { dependsOn: [a], reason: 'Aguardando predecessoras' }),
  ];
  const answer = { ...next, verb: 'answer', reason: 'requirement', role: 'owner' };
  const original = row.summary;
  row.summary = { ...original, group: 'decision', next: answer, impact: 0,
    reasons: [{ ...block, reason: 'proof' }, answer] };
  const ui = await mount(t, [row], { frameSummary: () => original });
  await ui.tap(/^Pendências · 1$/);
  const action = /Responsável · Responder ao requisito/;
  expect(ui.text()).toMatch(action);
  expect(ui.text()).toContain('Definir taxa');
  expect(ui.text()).toMatch(/0 sucessoras diretamente liberáveis/);
  await ui.tap(open);
  expect(ui.text()).toMatch(action);
  expect(ui.text()).toContain('Corrigir cálculo');
  expect(ui.text()).toContain('Definir taxa');
  expect.soft(ui.text(), 'Uma única próxima ação para o responsável').not.toMatch(advance);
  await ui.tap(/^Voltar$/);
  expect(ui.focus()).toMatch(open);
  expect(ui.text()).toMatch(/0 sucessoras diretamente liberáveis/);
});
