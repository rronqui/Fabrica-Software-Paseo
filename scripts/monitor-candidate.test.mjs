import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, test, vi } from 'vitest';

// Regressões da candidata 1. Monte o Monitor real e controle apenas os dados de entrada do cliente.
// Todos os DTOs, inclusive as amostras de métricas, passam pelos esquemas reais.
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
function row(n, title, tasks = [], { projectName = 'Orla', outcome = 'open', summary, ...extra } = {}) {
  const closed = outcome === 'delivered' || outcome === 'adverse';
  return {
    target: { project: ref(projectName), run: ref(n), edition: ref('E' + n) },
    projectName, title, generation: 2, at, planVersion: tasks.length ? 1 : null, complete: tasks.length > 0,
    started: true, tasks, jobs: [], capacity: 3, remaining: 5, deadline: null,
    summary: { alias: 'D' + n, kind: 'real', opened, outcome, phase: closed ? 'closed' : 'implementation',
      group: closed ? 'closed' : 'normal', coverage: 'full', waitingSince: null, impact: 0,
      next: closed ? { ...next, verb: 'done' } : next, reasons: [], ...summary },
    initialRoute: 'full', initialLimit: 3, veto: null, deliveredAt: outcome === 'delivered' ? at : null, ...extra,
  };
}
const job = { key: 'J1', slice: null, stage: 'validate', role: 'validator', provider: 'codex',
  attempt: 1, wave: null, state: 'active', previous: null, reason: null, reserved: opened,
  started: opened, ended: null, proof: 'pending', point: null };

function frame(r) {
  return { generation: r.generation, at: r.at, summary: r.summary, route: ['implementation', 'review'],
    stages: ['RED', 'GREEN'], waves: [], jobs: r.jobs.map(({ model, ...base }) => base), slices: [], capacity: r.capacity,
    occupied: r.jobs.length, active: r.jobs.length, remaining: r.remaining, integrated: 0, total: 0,
    gaps: [] };
}
function FlatList({ data, renderItem, ListHeaderComponent, ListEmptyComponent, ListFooterComponent }) {
  return h('View', null, ListHeaderComponent, data.length ? data.map((item, index) =>
    h(React.Fragment, { key: item.id ?? index }, renderItem({ item, index }))) : ListEmptyComponent, ListFooterComponent);
}
async function mount(t, rows, { past, os = 'web', facts = [], evidence = new Map() } = {}) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  const projects = [...new Map(rows.map(r => [r.target.project,
    { project: r.target.project, projectName: r.projectName }])).values()];
  const failures = [], calls = [];
  function response(name, input) {
    if (name === 'monitor.portfolio') return {
      rows, projects, checkedAt, unavailable: 0, partial: false, cursor: null,
    };
    const r = rows.find(r => ['project', 'run', 'edition'].every(k => r.target[k] === input.target?.[k]));
    if (!r) throw Error('Alvo não autorizado no ensaio');
    const cut = past && input.generation === past.generation ? past : r;
    const live = { target: r.target, checkedAt, frame: frame(cut), estimate: null,
      ...(input.production && cut.jobs.some(j => j.model) ? { row: cut } : {}) };
    if (name === 'monitor.read') return live;
    if (name === 'monitor.events') {
      const events = facts.filter(f => f.point.generation > input.after && f.point.generation <= input.through &&
        (!f.production || input.production === true));
      return { target: r.target, events, through: input.through, cursor: null, coverage: 'full' };
    }
    if (name === 'monitor.replay' && past) return { target: r.target, through: 2, first: 1, prefix: ref('P'),
      checkedAt, frames: [frame(past), frame(r)], coverage: 'full', reused: false, cursor: null };
    if (name === 'monitor.detail') return { live, impact: null, balance: null,
      ...(input.production && evidence.has(cut.generation) ? { production: {
        planVersion: cut.planVersion, complete: cut.complete, tasks: cut.tasks, evidence: evidence.get(cut.generation),
      } } : {}), timing: {
      elapsedMs: null, unionMs: null, effortMs: null, longest: [], open: [], coverage: 'partial', gaps: ['gap'], spans: [],
    } };
    throw Error('Consulta inesperada ' + name);
  }
  const sdk = { useWorkspaceLayout: () => true, useSubscription: () => ({ status: 'live' }),
    useRpc: rpc => React.useCallback(async input => {
      try {
        rpc.input.parse(input);
        calls.push({ name: rpc.name, input });
        return rpc.output.parse({ version: 1, ok: true, data: response(rpc.name, input) });
      } catch (e) { failures.push(e.message); throw e; }
    }, [rpc]) };
  const native = { Platform: { OS: os }, Text: 'Text', View: 'View', Pressable: 'Pressable',
    useWindowDimensions: () => ({ width: os === 'web' ? 1440 : 412, fontScale: 1 }),
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    BackHandler: { addEventListener: () => ({ remove() {} }) } };
  const primitives = { FlatList, ScrollView: 'ScrollView', Icon: 'Icon', TextInput: 'TextInput' };
  const mod = { exports: {} };
  load(mod, mod.exports, name => name === 'react-native' ? native : name === '@getpaseo/plugin/client' ? sdk :
    name === '@getpaseo/plugin/client/ui' ? primitives : requireReact(name));
  let tree, focused;
  t.onTestFinished(async () => {
    await act(async () => tree?.unmount());
    vi.unstubAllGlobals();
    expect(failures).toEqual([]);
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
  const search = value => act(async () => tree.root.findAllByType('TextInput').find(visible).props.onChangeText(value));
  // Um controle removido da árvore perde o foco, como no Desktop.
  async function enter(label) {
    const node = controls().find(n => n.props.accessibilityLabel === label);
    expect(node, label).toBeDefined();
    await act(async () => node.props.onFocus?.());
    focused = null;
    await act(async () => node.props.onPress());
    if (focused && names().includes(focused)) return focused;
    return controls().includes(node) ? node.props.accessibilityLabel : null;
  }
  return { tap, text, names, search, enter, calls, focus: () => focused };
}

// O encerramento invalida sinais operacionais residuais, sem apagar o plano registrado.
function mixed() {
  const plan = prefix => ['ready', 'blocked', 'running', 'reserved', 'waiting', 'planned', 'reopened', 'done']
    .map((state, i) => task('T' + i, state, [], { title: prefix + ' ' + i, agent: state === 'running' ? 'J1' : null }));
  return [row(1, 'Pedido vigente', plan('Aberta'), { jobs: [job] }),
    row(2, 'Pedido arquivado', plan('Encerrada'), { jobs: [job], outcome: 'adverse' }),
    row(3, 'Pedido entregue', plan('Entregue'), { jobs: [job], outcome: 'delivered' })];
}
test('C28 · separa o acervo das filas acionáveis em ambos os tipos de encerramento', async t => {
  const ui = await mount(t, mixed());
  await ui.tap(/^Tarefas 24 · Orla$/);
  expect(ui.text()).toContain('Encerrada 7');
  expect(ui.text()).toContain('Entregue 7');
  for (const name of ['Prontas', 'Backlog', 'Intervenção', 'Em execução', 'Reservadas', 'Aguardando', 'Reabertas']) {
    await ui.tap(new RegExp('^' + name + '$'));
    expect.soft(ui.text(), name).not.toMatch(/Encerrada \d|Entregue \d/);
    expect(ui.text()).toMatch(/Aberta \d/);
  }
  await ui.tap(/^Voltar$/);
  expect(ui.names()).toContain('Tarefas prontas · 1');
  await ui.tap(/^Orla$/);
  expect(ui.names()).toContain('Backlog de tarefas 3 · Orla');
});

test('C07 · Agentes considera apenas o trabalho aberto mesmo com J1 residual de outras demandas', async t => {
  const ui = await mount(t, mixed(), { os: 'android' });
  await ui.tap(/^Agentes$/);
  expect(ui.names().filter(n => n.startsWith('Ver execução'))).toEqual(['Ver execução · Orla · D1 · Pedido vigente · J1']);
  expect(ui.text()).not.toMatch(/Pedido arquivado|Pedido entregue/);
  await ui.tap(/^Voltar$/);
  expect(ui.names()).toContain('Agentes ativos · 1');
});

test('G06 · falha sem aprovação permanece visível no cartão e detalhe encerrados, fora das tarefas prontas', async t => {
  const blocked = { ...next, verb: 'blocked', reason: 'correction' };
  const archived = row(1, 'Pendência anterior', [task('T1', 'ready')], { summary: {
    group: 'closed', next: blocked, reasons: [blocked],
    coordination: { stage: 'closure', role: 'coordinator', status: 'passed', generation: 2 },
  } });
  const ui = await mount(t, [archived]);
  expect(ui.names()).toContain('Tarefas prontas · 0');
  await ui.tap(/^Demandas 1 · Orla$/);
  expect.soft(ui.text()).toContain('Encerrada · impedimento pendente');
  await ui.tap(/^Orla · D1 · Pendência anterior$/);
  expect(ui.text()).toContain('Encerrada · impedimento pendente');
});

test('C07/C28 · o último estado permanece consultável sem alertas ativos após o encerramento', async t => {
  const archived = mixed()[1];
  archived.summary.waitingSince = opened;
  const ui = await mount(t, [archived]);
  await ui.tap(/^Demandas 1 · Orla$/);
  expect.soft(ui.text()).not.toMatch(/Tarefa bloqueada|Espera \d|Encerrada 1/);
  await ui.tap(/^Orla · D2 · Pedido arquivado$/);
  expect.soft(ui.text()).not.toMatch(/Tentativas em execução · 1/);
  await ui.tap(/^Agentes$/);
  expect(ui.text()).toMatch(/Último estado|Estado registrado/i);
  expect(ui.names()).not.toContain('Abrir agente');
});

test('C04/C31 · a fila explica a prioridade da sucessora liberável sobre a junção ainda retida', async t => {
  const blocked = impact => ({ group: 'blocked', impact, waitingSince: opened,
    next: { ...next, verb: 'blocked', reason: 'requirement', slice: 'B' } });
  const ui = await mount(t, [
    row(1, 'Junção retida', [task('B', 'blocked'), task('C', 'running'), task('D', 'waiting', ['B', 'C']),
      task('E', 'waiting', ['D']), task('F', 'waiting', ['D']), task('G', 'waiting', ['E', 'F'])],
    { summary: blocked(0) }),
    row(2, 'Libera validação', [task('B', 'blocked'), task('V', 'waiting', ['B'])], { summary: blocked(1) }),
  ]);
  await ui.tap(/^Demandas 2 · Orla$/);
  expect(ui.names().filter(n => /^Orla · D/.test(n))).toEqual(['Orla · D2 · Libera validação', 'Orla · D1 · Junção retida']);
  expect(ui.text()).toMatch(/1 (?:sucessora|tarefa).{0,45}(?:liber|sem outra)/i);
  await ui.tap(/^Tarefas · 6 · D1$/);
  await ui.tap(/^Atividade B ·/);
  expect(ui.text()).toMatch(/Ainda depende de Atividade C/);
  expect(ui.text()).toMatch(/0 sem outra predecessora|0 (?:sucessoras|tarefas).{0,30}liber/i);
});

test('C31 · veto de condição vigente impede prometer liberação mesmo sem outra predecessora', async t => {
  const ui = await mount(t, [row(1, 'Conferência', [task('A', 'blocked'),
    task('B', 'waiting', ['A'], { reason: 'Parecer de segurança pendente' })])]);
  await ui.tap(/^Tarefas 2 · Orla$/);
  await ui.tap(/^Atividade A ·/);
  expect(ui.text()).toContain('Parecer de segurança pendente');
  expect(ui.text()).not.toMatch(/1 sem outra predecessora|1 sucessora liberável/);
});

const unit = 'a'.repeat(64), criterion = 'b'.repeat(64), acceptedProof = 'c'.repeat(64), unitProof = 'd'.repeat(64);
function proofCut(generation) {
  const accepted = generation === 1;
  return row(1, 'Estorno', [task(unit, accepted ? 'done' : 'reopened', [], {
    title: 'Conferir arredondamento', accepted: Number(accepted), criteria: 1,
  })], { generation, at: accepted ? opened : at, initialRoute: null, initialLimit: null });
}
const point = (generation, position) => ({ generation, position });
function fact(generation, position, proof, key) {
  const rejected = generation === 2;
  return { point: point(generation, position), at: rejected ? at : opened, job: null, slice: null,
    type: rejected ? 'refute' : 'decision', reason: rejected ? 'revalidation' : null,
    related: rejected ? point(1, 0) : null, production: {
      type: rejected ? 'invalidate' : 'accept', revision: 1, task: unit, criterion: key, proof, total: 1,
    } };
}
const proofData = {
  past: proofCut(1),
  facts: [fact(1, 0, acceptedProof, criterion), fact(1, 1, unitProof, null), fact(2, 0, acceptedProof, criterion)],
  evidence: new Map([1, 2].map(g => [g, [
    { task: unit, criterion, proof: g === 1 ? acceptedProof : null },
    { task: unit, criterion: null, proof: g === 1 ? unitProof : null },
  ]])),
};
async function open(ui) {
  await ui.tap(/^Demandas 1 · Orla$/);
  await ui.tap(/^Orla · D1 · Estorno$/);
}
test('C09 · Qualidade pede evidências sob demanda e distingue aceite da tarefa do critério', async t => {
  const ui = await mount(t, [proofCut(2)], proofData);
  expect(ui.calls.some(c => c.name === 'monitor.detail')).toBe(false);
  await open(ui);
  await ui.tap(/^Qualidade$/);
  expect(ui.calls).toContainEqual({ name: 'monitor.detail', input: {
    version: 1, target: proofCut(2).target, generation: 2, production: true,
  } });
  expect(ui.text()).toMatch(/critério 1.{0,55}(?:sem prova|pendente|invalidada)/i);
  expect(ui.text()).toMatch(/(?:aceite da (?:tarefa|unidade)|prova da (?:tarefa|unidade)).{0,60}(?:sem prova|pendente|ausente)/i);
  expect(ui.text()).not.toMatch(/[a-f0-9]{64}/);
});

test('C11 · histórico separa aceite do critério, aceite da unidade e invalidação vinculada', async t => {
  const ui = await mount(t, [proofCut(2)], proofData);
  await open(ui);
  await ui.tap(/^Histórico$/);
  expect(ui.calls.some(c => c.name === 'monitor.events' && c.input.production === true && c.input.through === 2)).toBe(true);
  const records = ui.names().filter(n => / · [12]\.\d+$/.test(n));
  expect(records).toEqual(expect.arrayContaining([
    expect.stringMatching(/critério.*1\.0$/i), expect.stringMatching(/(?:tarefa|unidade).*1\.1$/i),
    expect.stringMatching(/invalid.*2\.0$/i),
  ]));
  await ui.tap(/invalid.*2\.0$/i);
  expect(ui.text()).toMatch(/(?:plano|revisão).{0,24}1\b/i);
  expect(ui.text()).toMatch(/critério/i);
  expect(ui.text()).toContain('1.0');
  expect(ui.text()).not.toMatch(/[a-f0-9]{64}/);
});

test('C09/C11 · Qualidade no replay usa a geração pedida e não empresta a prova da ponta', async t => {
  const ui = await mount(t, [proofCut(2)], proofData);
  await open(ui);
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Anterior$/);
  expect(ui.text()).toMatch(/1 de 2/);
  await ui.tap(/^Qualidade$/);
  expect(ui.text()).toMatch(/1 de 1 critérios/);
  expect(ui.text()).toMatch(/critério 1.{0,60}(?:aceit|vigente|com prova)/i);
  expect(ui.text()).not.toMatch(/reaberta|invalidação.*2\.0/i);
  await ui.tap(/^Voltar ao agora$/);
  expect(ui.text()).toMatch(/0 de 1 critérios/);
  expect(ui.text()).not.toMatch(/critério 1.{0,35}(?:prova vigente|com prova)/i);
});

test('C19 · carteira sem os campos novos conserva consultas de detalhe e eventos v1', async t => {
  const { initialRoute, initialLimit, deliveredAt, veto, ...old } = proofCut(2);
  const ui = await mount(t, [old]);
  await open(ui);
  await ui.tap(/^Histórico$/);
  for (const name of ['monitor.events', 'monitor.detail']) {
    const queries = ui.calls.filter(c => c.name === name);
    expect(queries.length).toBeGreaterThan(0);
    for (const c of queries) expect(c.input).not.toHaveProperty('production');
  }
});

// Reproduções de desktop3/teclado-1798498749732/foco.json, nos passos 3 e 6.
test('C23 · pausar pelo teclado mantém foco acionável quando o botão de pausa desaparece', async t => {
  const ui = await mount(t, [proofCut(2)], proofData);
  await open(ui);
  await ui.tap(/^Histórico$/);
  const focused = await ui.enter('Pausar a visualização');
  expect(ui.names()).not.toContain('Pausar a visualização');
  expect(ui.names().filter(n => n === 'Voltar ao agora')).toHaveLength(1);
  expect(focused, 'Ao pausar, o foco caiu fora dos controles do Histórico').not.toBeNull();
  expect(focused).toMatch(/^(Voltar ao agora|Histórico)$/);
});

test('C23 · Carregar mais por teclado transfere o foco ao concluir a leitura histórica', async t => {
  const event = { point: point(1, 0), type: 'open', at: opened, related: null, job: null, slice: null, reason: null };
  const ui = await mount(t, [proofCut(2)], { past: proofCut(1), facts: [event] });
  await open(ui);
  await ui.tap(/^Histórico$/);
  await ui.tap(/^Anterior$/);
  const focused = await ui.enter('Carregar mais');
  expect(ui.names()).not.toContain('Carregar mais');
  expect(ui.text()).toContain('Eventos · 1');
  expect(focused, 'Fim da página sem foco no Histórico ou no registro carregado').not.toBeNull();
  expect(focused).toMatch(/^(Histórico|Abertura · .+1\.0)$/);
});

async function metrics(t, rows) {
  const ui = await mount(t, rows);
  await ui.tap(/^Indicadores$/);
  return ui;
}
const delivery = (n, extra) => row(n, 'Remessa ' + n, [], { outcome: 'delivered', ...extra });

test('C13 · a janela de recibos inclui o início, preserva as abertas e leva aos contribuintes certos', async t => {
  const old = { opened: '2026-10-01T08:00:00.000Z' };
  const ui = await metrics(t, [
    delivery(1, { summary: old, deliveredAt: '2026-12-22T00:00:00.000Z' }),
    delivery(2, { summary: old, deliveredAt: '2026-12-21T23:59:59.999Z' }),
    delivery(3, { deliveredAt: null }), delivery(4, { summary: old }),
    row(5, 'Pedido anterior sem início', [], { summary: old, started: false }),
  ]);
  await ui.tap(/^7 dias$/);
  expect.soft(ui.names()).toContain('Orla · Abertas · 1');
  expect(ui.names()).toContain('Orla · Entregues · 2');
  await ui.tap(/^Orla · Entregues · 2$/);
  expect(ui.names().filter(n => /^Orla · D/.test(n)).sort()).toEqual(['Orla · D1 · Remessa 1', 'Orla · D4 · Remessa 4']);
  await ui.tap(/^Voltar$/);
  expect(ui.focus()).toBe('Orla · Entregues · 2');
  expect(ui.text()).toMatch(/recibo/i);
  await ui.tap(/^Orla · Abertas · 1$/);
  expect(ui.text()).toContain('Pedido anterior sem início');
});

test('C13 · rota e classe são filtros independentes na comparação e na amostra', async t => {
  const ui = await metrics(t, [delivery(1), delivery(2, { initialRoute: 'short' }),
    delivery(3, { initialRoute: 'short', summary: { kind: 'drill' } })]);
  await ui.tap(/^Filtros$/);
  await ui.tap(/^Execução real$/);
  await ui.tap(/^(?:Rota · )?Curta$/i);
  await ui.tap(/^Orla · Entregues · 1$/);
  expect(ui.names().filter(n => /^Orla · D/.test(n))).toEqual(['Orla · D2 · Remessa 2']);
  await ui.tap(/^Voltar$/);
  expect(ui.names()).toContain('Orla · Entregues · 1');
});

test('C13 · janelas consecutivas não compartilham o recibo na fronteira', async t => {
  const old = { opened: '2026-11-01T08:00:00.000Z' };
  const ui = await metrics(t, [
    delivery(1, { summary: old, deliveredAt: '2026-12-22T00:00:00.000Z' }),
    delivery(2, { summary: old, deliveredAt: '2026-12-21T23:59:59.999Z' }),
    delivery(3, { summary: old, deliveredAt: '2026-12-15T00:00:00.000Z' }),
    delivery(4, { summary: old, deliveredAt: '2026-12-14T23:59:59.999Z' }),
    delivery(5, { summary: { ...old, kind: 'drill' }, deliveredAt: '2026-12-20T14:00:00.000Z' }),
  ]);
  await ui.tap(/^7 dias$/);
  await ui.tap(/^Execução real$/);
  expect(ui.text()).toMatch(/Entregues · 1\b/i);
  expect(ui.text()).toMatch(/(?:anterior|precedente).{0,55}\b2 (?:entregas|recibos)|2 entregas.{0,40}anterior/i);
});

test('C13 · mediana das oito esperas de revisão e recorte de Atlas', async t => {
  const waits = [6, 8, 10, 16, 20, 21, 28, 35];
  const sample = waits.map((minutes, i) => {
    const start = new Date(Date.parse(opened) + 3600000).toISOString();
    const end = new Date(Date.parse(start) + minutes * 60000).toISOString();
    const span = { phase: 'review', kind: 'operational', start, end, coverage: 'full' };
    return delivery(i + 1, { projectName: [6, 10, 28].includes(minutes) ? 'Atlas' : i % 2 ? 'Orla' : 'Norte',
      metrics: { waits: minutes === 10 ? [span, { ...span }] : [span] } });
  });
  const ui = await metrics(t, sample);
  await ui.tap(/^30 dias$/);
  expect(ui.text()).toMatch(/(?:revisão|esperas).{0,70}18 min\b/i);
  await ui.search('Atlas');
  expect(ui.text()).toMatch(/(?:revisão|esperas).{0,70}10 min\b/i);
  expect(ui.text()).not.toMatch(/\b18 min\b/);
  await ui.tap(/^Amostra · Atlas$/);
  expect(ui.names().filter(n => /^Atlas · D/.test(n))).toHaveLength(3);
  expect(ui.text()).toMatch(/09:00:00.{0,60}09:10:00/);
  await ui.tap(/^Atlas · D3 · Remessa 3$/);
  await ui.tap(/^Voltar$/);
  expect(ui.focus()).toMatch(/^Atlas · D3/);
  expect(ui.text()).toMatch(/10 min\b/);
});

test('C14 · autonomia inclui decisões obrigatórias, contabiliza exclusões e não converte pausa em esforço', async t => {
  const ui = await metrics(t, Array.from({ length: 10 }, (_, i) => delivery(i + 1, {
    metrics: { decisions: { coverage: i < 8 ? 'full' : 'partial', interventions: i < 5 ? 0 : i < 8 ? 1 : null },
      humanPauseMs: 60000, humanEffortMs: null },
  })));
  expect(ui.text()).toMatch(/(?:autonomia|sem intervenção).{0,80}\b5\s*(?:de|\/)\s*8\b/i);
  expect(ui.text()).toMatch(/\b2 (?:excluídas|fora da (?:base|amostra)|sem cobertura)/i);
  expect(ui.text()).not.toMatch(/esforço humano.{0,20}(?:1|10) min/i);
});

const usage = (n, amount, currency = 'USD', extra = {}) => ({
  source: ref('S' + n), session: ref('J' + n), attempt: 1, currency, amount, model: 'Modelo A',
  input: 100, output: 20, reused: 40, eligible: 100, convention: 'entrada', ...extra,
});
const consumption = (...entries) => ({ usage: { coverage: 'full', entries } });

test.for(['web', 'android'])('R13 · encerramentos administrativos, adversos e entregas têm filas e gastos próprios em %s', async (os, t) => {
  // A coordenação encerra sem mudar o resultado nativo open e sem emitir recibo.
  const coordination = { stage: 'closure', role: 'coordinator', status: 'passed', generation: 2 };
  const ui = await mount(t, [
    row(1, 'Fim local', [], { summary: { group: 'closed', coordination }, metrics: consumption(usage(1, 7)) }),
    row(2, 'Falha terminal', [], { outcome: 'adverse', metrics: consumption(usage(2, 13)) }),
    delivery(3, { metrics: consumption(usage(3, 19)) }),
    row(4, 'Validação registrada', [], { summary: { coordination: { ...coordination, stage: 'validation' } },
      metrics: consumption(usage(4, 23)) }),
  ], { os });
  await ui.tap(/^Indicadores$/);
  await ui.tap(/^7 dias$/);
  for (const label of ['Abertas · 1', 'Entregues · 1', 'Sem entrega · 2', 'Administrativas · 1', 'Adversas · 1'])
    expect.soft(ui.names()).toContain('Orla · ' + label);
  expect.soft(ui.text()).toMatch(/administrativas · gasto observado US\$ 7,00/i);
  expect.soft(ui.text()).toMatch(/adversas · gasto observado US\$ 13,00/i);
  expect(ui.text()).toContain('Abertas · gasto observado US$ 23,00');
  expect(ui.text()).toContain('US$ 19,00 por entrega · 1 de 1');

  const cards = () => ui.names().filter(name => /^Orla · D\d+ · /.test(name)).sort();
  const admin = 'Orla · D1 · Fim local', adverse = 'Orla · D2 · Falha terminal';
  await ui.tap(/^Orla · Sem entrega · \d+$/);
  expect.soft(cards()).toEqual([admin, adverse]);
  await ui.tap(/^Filtros$/);
  await ui.tap(/^Administrativas$/);
  expect(cards()).toEqual([admin]);
  await ui.tap(/^Adversas$/);
  expect(cards()).toEqual([adverse]);
  await ui.tap(/^Sem entrega$/);
  expect(cards()).toEqual([admin, adverse]);
  await ui.tap(/^Voltar$/);
  for (const [link, name] of [[/^Orla · Administrativas · 1$/, admin], [/^Orla · Adversas · 1$/, adverse],
    [/^Orla · Entregues · 1$/, 'Orla · D3 · Remessa 3'], [/^Orla · Abertas · 1$/, 'Orla · D4 · Validação registrada']]) {
    await ui.tap(link);
    expect(cards()).toEqual([name]);
    await ui.tap(/^Voltar$/);
  }
});

test('C15 · seis entregas com US$ 24 entre dez, sem duplicar lançamento ou misturar moedas e desfechos', async t => {
  const sample = Array.from({ length: 10 }, (_, i) => delivery(i + 1, {
    metrics: i < 6 ? consumption(usage(i, 4), ...(i === 0 ? [usage(i, 4)] : [])) :
      i === 6 ? consumption(usage(i, 9, 'BRL')) :
      i === 7 ? { usage: { coverage: 'partial', entries: [usage(i, 300)] } } : null,
  }));
  sample.push(row(11, 'Em curso', [], { metrics: consumption(usage(11, 12)) }),
    row(12, 'Sem entrega', [], { outcome: 'adverse', metrics: consumption(usage(12, 13)) }));
  const ui = await metrics(t, sample);
  expect(ui.text()).toMatch(/(?:US\$|USD)\s*24\b/);
  expect(ui.text()).toMatch(/(?:US\$|USD)\s*4\b.{0,30}(?:por entrega|\/entrega)|por entrega.{0,35}(?:US\$|USD)\s*4\b/i);
  expect(ui.text()).toMatch(/\b6\s*(?:de|\/)\s*10\b/);
  expect(ui.text()).toMatch(/(?:R\$|BRL)\s*9\b/);
  expect(ui.text()).toMatch(/abert[ao]s?.{0,35}(?:US\$|USD)\s*12\b/i);
  expect(ui.text()).toMatch(/sem entrega.{0,35}(?:US\$|USD)\s*13\b/i);
});

test('C15 · cache ponderado pela base elegível, preservando zero observado e ausência de denominador', async t => {
  const ui = await metrics(t, [
    delivery(1, { metrics: consumption(usage(1, 0, 'USD', { reused: 40, eligible: 80 })) }),
    delivery(2, { metrics: consumption(usage(2, 0, 'USD', { reused: 0, eligible: 20 })) }),
    delivery(3, { projectName: 'Atlas', metrics: consumption(usage(3, 3, 'USD', { eligible: null })) }),
  ]);
  await ui.search('Orla');
  expect(ui.text()).toMatch(/cache.{0,80}40\s*%/i);
  expect(ui.text()).toMatch(/(?:US\$|USD)\s*0\b/);
  await ui.search('Atlas');
  expect(ui.text()).toMatch(/cache.{0,60}(?:indisponível|sem base|desconhecid)/i);
  expect(ui.text()).not.toMatch(/cache.{0,30}\b(?:0|40)\s*%/i);
});

test('C14/C15 · ausência de fontes não sustenta taxa de autonomia, custo ou cache zero', async t => {
  const ui = await metrics(t, [delivery(1)]);
  expect(ui.text()).toMatch(/custo.{0,40}(?:indisponível|sem fonte|desconhecid)/i);
  expect(ui.text()).not.toMatch(/(?:US\$|R\$|USD|BRL)\s*0\b|(?:cache|autonomia).{0,20}\b0\s*%/i);
  await ui.tap(/^Orla · Entregues · 1$/);
  await ui.tap(/^Orla · D1 · Remessa 1$/);
  await ui.tap(/^Dados do ciclo$/);
  expect(ui.text()).not.toMatch(/veto confirmado|limite de execução reduzido/i);
});

test('C18 · política inicial continua distinta do veto posterior comprovado', async t => {
  const ui = await mount(t, [row(1, 'Estorno', [], {
    initialRoute: 'short', initialLimit: 3, veto: 'limit', capacity: 1,
  })]);
  await ui.tap(/^Demandas 1 · Orla$/);
  await ui.tap(/^Orla · D1 · Estorno$/);
  await ui.tap(/^Dados do ciclo$/);
  expect(ui.text()).toMatch(/(?:inicial|abertura).{0,60}curta/i);
  expect(ui.text()).toMatch(/limite.{0,35}\b3\b/i);
  expect(ui.text()).toMatch(/veto.{0,80}não (?:invocad|acionad|iniciad|executad)/i);
});

for (const shared of [true, false]) test('R15 · custo por sessão na amostra · ' +
    (shared ? 'duas fontes da mesma sessão' : 'sessões distintas'), async t => {
  const a = usage(1, 4);
  const b = usage(2, 4, 'USD', shared ? { session: a.session } : {});
  const ui = await metrics(t, [delivery(1, { metrics: consumption(a, b, a) })]);
  await ui.tap(/^Amostra · Orla$/);
  expect(ui.text()).toContain('US$ 8,00 por entrega');
  expect(ui.text()).toContain('40%');
  for (const entry of [a, b]) {
    expect(ui.text()).not.toContain(entry.session);
    expect(ui.text()).not.toContain(entry.source);
  }
  expect(ui.text()).toContain('Sessão 1 · ' + (shared ? 'US$ 8,00' : 'US$ 4,00'));
  if (shared) expect(ui.text()).not.toContain('Sessão 2');
  else expect(ui.text()).toContain('Sessão 2 · US$ 4,00');
  expect(ui.text()).toContain((shared ? 'Sessão 1' : 'Sessão 2') + ' · Modelo A · Tentativa 1');
});

for (const model of ['modelo-a', undefined]) test('R07 · modelo da sessão no cartão e na tentativa · ' +
    (model ?? 'sem observação'), async t => {
  const [open] = mixed();
  if (model) open.jobs = [{ ...job, model }];
  const ui = await mount(t, [open], { os: 'android' });
  await ui.tap(/^Agentes$/);
  const expected = 'Modelo observado · ' + (model ?? 'indisponível');
  expect.soft(ui.text()).toContain(expected);
  if (model) expect.soft(ui.text()).not.toMatch(/modelo observado.*indisponível/i);
  await ui.tap(/^Ver execução · Orla · D1 · Pedido vigente · J1$/);
  expect(ui.text()).toContain('Tentativa 1');
  expect(ui.text()).toContain(expected);
});
