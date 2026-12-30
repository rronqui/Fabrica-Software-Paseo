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
    integrated: 0, total: 0, gaps: [], ...r.frame };
}
function FlatList({ data, renderItem, ListHeaderComponent, ListEmptyComponent, ListFooterComponent, onScroll, onContentSizeChange, onScrollBeginDrag, ref }) {
  return h('List', { ref, onScroll, onContentSizeChange, onScrollBeginDrag, onHeaderLayout: ListHeaderComponent.props.onLayout }, ListHeaderComponent, data.length ? data.map((item, index) =>
    h(React.Fragment, { key: item.id ?? index }, renderItem({ item, index }))) : ListEmptyComponent, ListFooterComponent);
}
async function mount(t, rows, { past, history, os = 'web', facts = [], forecast = null, intervals = [], screenReader, holdRead, holdDetail, balance = null, legacyAbsence = false, android, panel = false, appState } = {}) {
  const offsets = [];
  let focused;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IS_REACT_NATIVE_TEST_ENVIRONMENT', true);
  const projects = [...new Map(rows.map(r => [r.target.project,
    { project: r.target.project, projectName: r.projectName }])).values()];
  const failures = [], calls = [];
  function response(name, input) {
    if (name === 'monitor.portfolio') return {
      rows: rows.map(({ frame, evidence, ...dto }) => dto), projects, checkedAt, unavailable: 0, partial: false, cursor: null,
    };
    const r = rows.find(r => ['project', 'run', 'edition'].every(k => r.target[k] === input.target?.[k]));
    if (!r) throw Error('Alvo não autorizado no ensaio');
    const cut = history?.find(item => item.generation === input.generation) ?? (past && input.generation === past.generation ? past : r);
    const live = { target: r.target, checkedAt, frame: frame(cut), estimate: null };
    if (history && input.production) {
      const { frame: _, evidence, ...dto } = cut;
      live.row = dto;
    }
    if (name === 'monitor.read') return { ...live, estimate: forecast };
    if (name === 'monitor.events') {
      const events = facts.filter(f => f.point.generation > input.after && f.point.generation <= input.through &&
        (!f.production || input.production === true));
      return { target: r.target, events, through: input.through, cursor: null, coverage: 'full' };
    }
    if (name === 'monitor.replay' && (past || history)) return { target: r.target, through: r.generation, first: 1, prefix: ref('P'),
      checkedAt, frames: (history ?? [past, r]).map(frame), coverage: 'full', reused: false, cursor: null };
    if (name === 'monitor.detail') return { live, impact: null, balance,
      ...(input.production && cut.evidence ? { production: {
        planVersion: cut.planVersion, complete: cut.complete, tasks: cut.tasks, evidence: cut.evidence,
      } } : {}), timing: {
      elapsedMs: null, unionMs: null, effortMs: null, longest: [], open: intervals, coverage: 'partial', gaps: ['gap'], spans: [],
    } };
    throw Error('Consulta inesperada ' + name);
  }
  let publish;
  const sdk = {
    useWorkspaceLayout: (_, select) => select({ focusedTabId: 'outro', panes: [{ activeTabId: 'fabrica' }] }),
    useSubscription(channel, input, receive) {
      if (android && channel.name === 'monitor.watch') {
        channel.input.parse(input);
        publish = () => act(async () => receive(channel.event.parse({
          version: 1, ok: true, data: response('monitor.read', input),
        })));
      }
      return { status: 'live' };
    },
    useRpc: rpc => React.useCallback(async input => {
      try {
        rpc.input.parse(input);
        calls.push({ name: rpc.name, input });
        if (holdRead && rpc.name === 'monitor.read') await holdRead();
        if (holdDetail && rpc.name === 'monitor.detail') await holdDetail();
        const reply = rpc.output.parse({ version: 1, ok: true, data: response(rpc.name, input) });
        // Só o SDK antigo entregava a marca de ausência como valor de veto.
        if (legacyAbsence && rpc.name === 'monitor.portfolio') reply.data.rows[0].veto = 'not-invoked';
        return reply;
      } catch (e) { failures.push(e.message); throw e; }
    }, [rpc, holdRead]) };
  const native = { Platform: { OS: os }, Text: 'Text', View: 'View', Pressable: 'Pressable',
    useWindowDimensions: () => ({ width: os === 'web' ? 1440 : 412, fontScale: 1 }),
    AccessibilityInfo: screenReader, AppState: appState ?? { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    BackHandler: android?.BackHandler ?? { addEventListener: () => ({ remove() {} }) } };
  const primitives = { FlatList, ScrollView: 'ScrollView', Icon: 'Icon', TextInput: 'TextInput' };
  const mod = { exports: {} };
  load(mod, mod.exports, name => name === 'react-native' ? native : name === '@getpaseo/plugin/client' ? sdk :
    name === '@getpaseo/plugin/client/ui' ? primitives : requireReact(name));
  let tree;
  const unmount = () => act(async () => { tree?.unmount(); tree = null; });
  t.onTestFinished(async () => {
    await unmount();
    vi.unstubAllGlobals();
    expect(failures).toEqual([]);
  });
  if (android) android.session ??= mod.exports.createSession();
  const surface = panel ? { workspaceId: 'orla', tab: { id: 'fabrica' } } : {};
  await act(async () => {
    tree = create(h(mod.exports.Monitor, { ...surface, session: android?.session,
      host: { id: 'local' }, layout: { platform: os, compact: os === 'android' },
      theme: { colors: {} } }), { createNodeMock: ({ props }) => ({
      label: props.accessibilityLabel, focus() { focused = props.accessibilityLabel; }, scrollToOffset({ offset }) { offsets.push(offset); },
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
  const list = () => tree.root.findAllByType('List').find(visible).props;
  const scroll = y => act(async () => list().onScroll({ nativeEvent: { contentOffset: { y } } }));
  const measure = (height = 1900) => act(async () => list().onContentSizeChange?.(650, height));
  const header = height => act(async () => list().onHeaderLayout?.({ nativeEvent: { layout: { height, width: 412 } } }));
  const drag = () => act(async () => list().onScrollBeginDrag?.());
  return { controls, tap, text, names, calls, scroll, measure, offsets, header, drag, focused: () => focused,
    renew: () => publish(), unmount };
}

function competing(n, reverse) {
  const fault = task('a'.repeat(64), 'blocked', [], { title: 'Reparar prova ' + n, reason: 'Prova recusada' });
  const decision = task('b'.repeat(64), 'blocked', [], {
    title: 'Definir tolerância ' + n, role: 'Responsável', reason: 'Decisão pendente',
  });
  const block = { ...next, verb: 'blocked', reason: 'proof', point: point(1, 1) };
  const answer = { ...next, verb: 'answer', role: 'owner', reason: 'requirement', point: point(2, 1) };
  return row(n, 'Apuração ' + n, reverse ? [decision, fault] : [fault, decision], {
    summary: { group: 'decision', next: answer, reasons: reverse ? [answer, block] : [block, answer],
      waitingSince: at, impact: 1 },
  });
}

test('C04 · Decisões + Responsável preserva as duas demandas, qualquer que seja a ordem dos bloqueios', async t => {
  const ui = await mount(t, [competing(1, false), competing(2, true)]);
  await ui.tap(/^Demandas 2 · Orla$/);
  await ui.tap(/^Decisões$/);
  const labels = () => ui.names().filter(n => /^Orla · D\d+ · Apuração/.test(n)).sort();
  const both = ['Orla · D1 · Apuração 1', 'Orla · D2 · Apuração 2'];
  expect(labels()).toEqual(both);
  await ui.tap(/^Filtros$/);
  await ui.tap(/^Responsável$/);
  expect(labels(), 'A falha de prova não troca o responsável pela decisão de D1').toEqual(both);
  await ui.tap(/^Orla · D1 · Apuração 1$/);
  expect(ui.text()).toContain('Reparar prova 1');
  expect(ui.text()).toContain('Definir tolerância 1');
  await ui.tap(/^Voltar$/);
  expect(labels()).toEqual(both);
});

test('C04 · o cartão explica a tarefa da decisão prioritária mesmo com a prova recusada primeiro', async t => {
  const ui = await mount(t, [competing(1, false)], { os: 'android' });
  await ui.tap(/^Demandas 1 · Orla$/);
  await ui.tap(/^Filtros$/);
  await ui.tap(/^Decisões$/);
  expect(ui.text()).toMatch(/Responsável.*Responder ao requisito/);
  expect(ui.text()).toMatch(/1 sucessora/);
  expect(ui.text(), 'A decisão de B precisa aparecer na fila').toContain('Definir tolerância 1');
  expect(ui.text()).not.toMatch(/Decisão · Implementação · Tarefa bloqueada · Desenvolvimento/);
});

async function openDemand(ui) {
  await ui.tap(/^Demandas 1 · Orla$/);
  await ui.tap(/^Orla · D1 · /);
}

test('C18 · not-invoked legado após reserva e proposta inválida não comprova veto de política', async t => {
  const absent = { key: 'J1', stage: 'RED', state: 'absent', slice: 'A', role: 'author', provider: null,
    attempt: 1, wave: null, previous: null, reason: 'absence', reserved: opened,
    started: null, ended: at, proof: 'pending', point: point(2, 0) };
  const ui = await mount(t, [row(1, 'Importação', [task('A', 'ready')], {
    started: false, summary: { next: { ...next, verb: 'retry', reason: 'absence' } },
    frame: { jobs: [absent], slices: [{ key: 'A', dependsOn: [], state: 'ready', reason: null,
      impact: 0, stages: ['RED', 'GREEN'], jobs: ['J1'], point: null }], total: 1 },
  })], { legacyAbsence: true });
  await openDemand(ui);
  await ui.tap(/^Dados do ciclo$/);
  expect(ui.text()).toMatch(/Limite inicial · 3/);
  expect(ui.text()).not.toMatch(/veto confirmado|veto de política|limite reduzido/i);
});

test('C18 · um corte sem veto não infere restrição a partir da capacidade disponível', async t => {
  const ui = await mount(t, [row(1, 'Retomada', [], { initialLimit: 20, capacity: 1, veto: null })]);
  await openDemand(ui);
  await ui.tap(/^Dados do ciclo$/);
  expect(ui.text()).toMatch(/Limite inicial · 20/);
  expect(ui.text()).not.toMatch(/veto confirmado|limite reduzido/i);
});

for (const [reason, cause] of [
  ['limit', /limite/i], ['capacity', /capacidade|vaga/i], ['workspace', /workspace|espaço de trabalho|projeto/i],
  ['targets', /alvo|destino/i], ['policy', /política/i],
]) test('C18 · veto ' + reason + ' antes da reserva explica a causa e preserva o limite inicial', async t => {
  const ui = await mount(t, [row(1, 'Fechamento', [], {
    initialRoute: 'short', initialLimit: 20, started: false, veto: reason,
  })]);
  await openDemand(ui);
  const message = ui.text().match(/veto.{0,110}/i)?.[0];
  await ui.tap(/^Dados do ciclo$/);
  expect(ui.text()).toMatch(/Rota inicial · Curta/);
  expect(ui.text()).toMatch(/Limite inicial · 20/);
  expect(message, 'Veto atual ausente no detalhe').toBeDefined();
  expect(message).toMatch(cause);
  expect(message).not.toMatch(/\b(?:limit|capacity|targets|policy)\b/);
});

// O quadro da execução contém tentativas. A carteira contém apenas agentes ativos.
// A mesma fatia aparece integrada antes de haver pareceres e, depois, com segurança recusada.
const opaque = n => n.toString(16).padStart(64, '0');
const stages = ['RED', 'GREEN', 'integration', 'review-technical', 'review-requirements', 'security', 'validate', 'promote'];
function nativeCut(generation) {
  const integratedOnly = generation === 1;
  const job = (n, stage, role, slice, failed = false) => ({
    key: 'J' + n, stage, role, slice, provider: 'codex', attempt: 1, wave: null, previous: null,
    state: failed ? 'failed' : 'completed', reason: failed ? 'proof' : null, reserved: opened, started: opened,
    ended: slice ? opened : at, proof: failed ? 'failed' : 'passed', point: point(slice ? 1 : 2, slice ? n - 1 : n - 3),
  });
  const jobs = [job(1, 'RED', 'author', 'A'), job(2, 'GREEN', 'developer', 'A')];
  if (!integratedOnly) jobs.push(job(3, 'review-technical', 'reviewer', null),
    job(4, 'review-requirements', 'reviewer', null), job(5, 'validate', 'validator', null, true));
  const slice = { key: 'A', dependsOn: [], state: 'integrated', reason: null, impact: 0,
    stages: ['RED', 'GREEN', 'integration'], jobs: ['J1', 'J2'], point: point(1, 2) };
  const trace = stages.map((stage, i) => {
    if ((integratedOnly && i >= 3) || stage === 'promote') return {
      stage, status: 'missing', job: null, point: null, proof: null, revision: null, changes: null,
    };
    const j = [1, 2, null, 3, 4, 5, 5][i];
    return { stage, status: i >= 5 ? 'rejected' : 'accepted', job: j ? 'J' + j : null,
      point: j ? jobs[j - 1].point : slice.point, proof: opaque(20 + i), revision: opaque(i < 2 ? 10 + i : 12),
      changes: i < 2 ? { authorized: i + 1, outside: 0 } : null };
  });
  return row(1, 'Conciliação', [task('A', 'done', [], { title: 'Frente A', accepted: 2, criteria: 2 })], {
    generation, at: integratedOnly ? opened : at, summary: { phase: integratedOnly ? 'review' : 'validation' },
    frame: { jobs, slices: [slice], integrated: 1, total: 1 },
    evidence: [
      { task: 'A', criterion: opaque(2), criterionNumber: 2, proof: opaque(32) },
      { task: 'A', criterion: opaque(1), criterionNumber: 1, proof: opaque(31) },
      { task: 'A', criterion: null, proof: opaque(22), trace },
    ],
  });
}

async function quality(t, replay) {
  const past = nativeCut(1), current = nativeCut(2);
  const facts = current.frame.jobs.map(j => ({ point: j.point, at: j.ended, job: j.key,
    slice: j.slice, type: j.reason ? 'failure' : 'attempt', reason: j.reason, related: null }));
  facts.splice(2, 0, { point: point(1, 2), at: opened, type: 'integration', slice: 'A',
    job: null, reason: null, related: null });
  const ui = await mount(t, [current], { past, facts });
  await openDemand(ui);
  if (replay) {
    await ui.tap(/^Histórico$/);
    await ui.tap(/^Anterior$/);
    expect(ui.text()).toContain('1 de 2');
  }
  await ui.tap(/^Qualidade$/);
  expect(ui.calls).toContainEqual({ name: 'monitor.detail', input: {
    version: 1, target: current.target, generation: replay ? 1 : 2, production: true,
  } });
  expect(ui.text()).toMatch(/Frente A.*2 de 2 critérios/);
  expect(ui.text() + ui.names().join(' ')).not.toMatch(/[a-f0-9]{64}/i);
  return ui;
}

test('C09 · Qualidade no replay liga a fatia aos testes e à implementação, sem antecipar os pareceres', async t => {
  const ui = await quality(t, true);
  expect(ui.text()).toMatch(/Critério 1.*Critério 2/);
  expect(ui.text()).not.toMatch(/J[345]\b/);
  expect.soft(ui.text()).toMatch(/RED.{0,55}aceit[ao]\b/i);
  expect.soft(ui.text()).toMatch(/GREEN.{0,55}aceit[ao]\b/i);
  expect.soft(ui.text()).toMatch(/integração.{0,35}aceit[ao]\b/i);
  expect.soft(ui.text()).toMatch(/revisão técnica.{0,40}(?:ausente|sem prova|pendente)/i);
  expect.soft(ui.text()).toMatch(/revisão de requisitos.{0,40}(?:ausente|sem prova|pendente)/i);
  expect(ui.text()).toMatch(/segurança.{0,40}(?:ausente|sem prova|pendente)/i);
});

test('R10 · as alterações autorizadas do RED e do GREEN são distinguíveis e permitem voltar da origem', async t => {
  const ui = await quality(t, true);
  expect.soft(ui.text()).toMatch(/RED.{0,110}(?:1 (?:alteração |arquivo )?autorizad|autorizad[oa]s? · 1)/i);
  expect.soft(ui.text()).toMatch(/GREEN.{0,110}(?:2 (?:alterações |arquivos )?autorizad|autorizad[oa]s? · 2)/i);
  expect.soft(ui.text()).toMatch(/0 fora|fora (?:do escopo|da autorização) · 0/i);
  await ui.tap(/GREEN.*1\.1$/i);
  expect(ui.text()).toContain('Registro · 1.1');
  await ui.tap(/^Voltar à origem$/);
  expect(ui.text()).toMatch(/Geração 1.*Provas e controles.*Frente A/);
});

test('C09 · pareceres aceitos não transformam segurança recusada em entrega', async t => {
  const ui = await quality(t, false);
  expect.soft(ui.text()).toMatch(/revisão técnica.{0,40}aceit[ao]\b/i);
  expect.soft(ui.text()).toMatch(/revisão de requisitos.{0,40}aceit[ao]\b/i);
  expect.soft(ui.text()).toMatch(/segurança.{0,40}recusad[ao]/i);
  expect.soft(ui.text()).toMatch(/validação.{0,40}recusad[ao]/i);
  expect(ui.text()).toMatch(/sem recibo confirmado|recibo.{0,40}ausente/i);
  expect(ui.text()).not.toMatch(/entrega local registrada/i);
});

for (const reason of ['unknown', 'proof']) {
  test('C12 · Qualidade distingue repetição de tentativas da repetição de causa · ' + reason, async t => {
    const jobs = [1, 2, 3].map(attempt => ({
      key: 'J' + attempt, stage: 'RED', state: 'failed', slice: 'A', role: 'author', provider: null,
      attempt, wave: null, previous: attempt > 1 ? 'J' + (attempt - 1) : null, reason,
      reserved: opened, started: opened, ended: at, proof: 'failed', point: point(2, attempt),
    }));
    const ui = await mount(t, [row(1, 'Conferência', [task('A', 'blocked')], {
      frame: { jobs, slices: [{ key: 'A', dependsOn: [], state: 'blocked', reason,
        impact: 0, stages: ['RED', 'GREEN'], jobs: jobs.map(j => j.key), point: null }], total: 1 },
    })]);
    await openDemand(ui);
    await ui.tap(/^Qualidade$/);
    expect(ui.names().filter(label => /^Evidência de J[123] · /.test(label))).toHaveLength(3);
    expect(ui.text().match(/3 falhas com o mesmo motivo registrado/g) ?? []).toHaveLength(reason === 'proof' ? 1 : 0);
  });
}

for (const os of ['web', 'android']) {
  test('C23 · Voltar restaura o deslocamento da última tarefa de Qualidade após medir a lista · ' + os, async t => {
    const tasks = ['A', 'B', 'C', 'D'].map(id => task(id, 'ready'));
    const ui = await mount(t, [row(1, 'Conferência', tasks)], { os });
    await openDemand(ui);
    await ui.tap(/^Qualidade$/);
    const label = 'Examinar tarefa · Atividade D';
    await ui.scroll(868);
    await ui.tap(/^Examinar tarefa · Atividade D$/);
    expect(ui.names()).toContain('Voltar');
    ui.offsets.length = 0;
    await ui.tap(/^Voltar$/);
    expect(ui.names()).toContain(label);
    expect(ui.focused()).toBe(label);
    // A montagem anterior à medição pode limitar o deslocamento ao conteúdo parcial.
    ui.offsets.length = 0;
    await ui.measure();
    expect(ui.offsets.at(-1)).toBe(868);
    await ui.scroll(868);
    await ui.scroll(132);
    ui.offsets.length = 0;
    await ui.measure();
    expect(ui.offsets).toEqual([]);
  });
}

for (const os of ['web', 'android']) {
  test('C23 · Uma medição parcial ainda comporta as quatro tarefas mas limita o retorno antes das provas · ' + os, async t => {
    const ui = await mount(t, [row(1, 'Conferência', ['A', 'B', 'C', 'D'].map(id => task(id, 'ready')))], { os });
    await openDemand(ui);
    await ui.tap(/^Qualidade$/);
    await ui.scroll(868);
    await ui.tap(/^Examinar tarefa · Atividade D$/);
    await ui.tap(/^Voltar$/);
    await ui.measure(1574);
    await ui.scroll(752);
    ui.offsets.length = 0;
    await ui.measure(1900);
    expect(ui.focused()).toBe('Examinar tarefa · Atividade D');
    expect(ui.offsets.at(-1)).toBe(868);
  });
}

for (const [mode, label] of [
  ['manual', 'Manual'], ['advance', 'Avanço automático'], ['recover', 'Avanço e recuperação'], [undefined, 'Não informada'],
]) test('R14 · Dados do ciclo diferencia a autonomia de abertura · ' + (mode ?? 'legado'), async t => {
  const ui = await mount(t, [row(1, 'Fechamento', [], mode ? { initialAutonomy: mode } : {})]);
  await openDemand(ui);
  await ui.tap(/^Dados do ciclo$/);
  expect(ui.text()).toContain('Autonomia inicial · ' + label);
});

const range = { minMs: 43 * 60000, medianMs: 48 * 60000, maxMs: 55 * 60000, count: 5 };
for (const [minutes, forecast, state] of [
  [45, range, 'risco'], [40, range, 'risco'], [55, range, 'prazo'], [-1, range, 'vencido'], [45, null, 'sem base'],
]) test('R22 · comparação no instante confirmado · ' + minutes + ' min · ' + state, async t => {
  const deadline = new Date(Date.parse(checkedAt) + minutes * 60000).toISOString();
  const ui = await mount(t, [row(1, 'Fechamento', [], { deadline })], { forecast, os: 'android' });
  await openDemand(ui);
  const risk = /risco de atraso.{0,100}(prazo|limite)/i;
  expect(ui.text()).toContain(state === 'vencido' ? 'Prazo vencido' : 'Prazo ·');
  if (forecast) expect(ui.text()).toContain('5 ciclos comparáveis');
  if (state === 'risco') expect(ui.text()).toMatch(risk);
  else expect(ui.text()).not.toMatch(risk);
});

for (const origin of ['Inspecionar', 'Fatia']) test('C23 · retorno à comparação pela origem · ' + origin, async t => {
  const keys = ['A', 'B'];
  const intervals = keys.map((slice, i) => ({
    kind: 'dependency', slice, job: null, start: opened, end: null, from: point(1, i + 1), to: null,
    ms: 30000, leftClipped: false, rightClipped: false, coverage: 'full',
  }));
  const ui = await mount(t, [row(1, 'Comparar', [], { frame: { total: 2, slices: keys.map(key => ({
    key, dependsOn: [], state: 'ready', reason: null, impact: 0, stages: ['RED', 'GREEN'], jobs: [], point: null,
  })) } })], { intervals });
  await openDemand(ui);
  await ui.tap(/^Comparar$/);
  const label = ui.names().find(x => origin === 'Fatia' ? x.startsWith('Fatia B Plano') : x === 'Inspecionar · Fatia B');
  expect(label).toBeDefined();
  await ui.scroll(952);
  await ui.tap(new RegExp('^' + label));
  ui.offsets.length = 0;
  await ui.tap(/^Voltar ao contexto$/);
  expect.soft(ui.focused()).toBe(label);
  expect(ui.offsets.at(-1)).toBe(952);
});

test('C23 · TalkBack recupera a ficha de origem e descarta o retorno se a aba mudou', async t => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  t.onTestFinished(() => vi.useRealTimers());
  const events = [];
  const screenReader = { isScreenReaderEnabled: async () => true,
    sendAccessibilityEvent(node, type) { events.push([node.label, type]); } };
  const ui = await mount(t, [row(1, 'Conferência', [task('A', 'ready')])], { os: 'android', screenReader });
  await openDemand(ui);
  await ui.tap(/^Qualidade$/);
  const label = 'Examinar tarefa · Atividade A';
  const back = async () => {
    await ui.tap(/^Examinar tarefa · Atividade A$/);
    events.length = 0;
    await ui.tap(/^Voltar$/);
    expect(ui.focused()).toBe(label);
  };
  const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(300); });
  await back();
  await settle();
  expect.soft(events).toEqual([[label, 'focus']]);
  await back();
  await ui.tap(/^Histórico$/);
  await settle();
  expect(events).not.toContainEqual([label, 'focus']);
});

for (const prior of [false, true]) {
  test('C23 · Origem da tentativa em Qualidade · ' + (prior ? 'anterior' : 'atual'), async t => {
    const reason = 'proof';
    const jobs = [1, 2].map(attempt => ({
      key: 'J' + attempt, stage: 'RED', state: 'failed', slice: 'A', role: 'author', provider: null,
      attempt, wave: null, previous: attempt > 1 ? 'J1' : null, reason,
      reserved: opened, started: opened, ended: at, proof: 'failed', point: point(2, attempt),
    }));
    const ui = await mount(t, [row(1, 'Conferência', [task('A', 'blocked')], {
      frame: { jobs, slices: [{ key: 'A', dependsOn: [], state: 'blocked', reason,
        impact: 0, stages: ['RED', 'GREEN'], jobs: ['J1', 'J2'], point: null }], total: 1 },
    })], { os: 'android' });
    await openDemand(ui);
    await ui.tap(/^Qualidade$/);
    const button = prior ? /^↩ Tentativa anterior J1/ : /^J2 · Fatia A/;
    const label = ui.names().find(x => button.test(x));
    expect(label).toBeDefined();
    await ui.scroll(1690);
    await ui.tap(button);
    ui.offsets.length = 0;
    await ui.tap(/^Voltar ao contexto$/);
    await ui.measure(900);
    await ui.measure(2800);
    expect.soft(ui.focused()).toBe(label);
    expect(ui.offsets.at(-1)).toBe(1690);
  });
}

test('C23 · TalkBack aguarda a remontagem tardia da ficha sem focar outra rota', async t => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  t.onTestFinished(() => vi.useRealTimers());
  const events = [];
  let wait;
  const ui = await mount(t, [row(1, 'Conferência', [task('A', 'ready')])], {
    os: 'android', holdRead: () => wait,
    screenReader: { isScreenReaderEnabled: async () => true,
      sendAccessibilityEvent(node, type) { events.push([node.label, type]); } },
  });
  await openDemand(ui);
  await ui.tap(/^Qualidade$/);
  const label = 'Examinar tarefa · Atividade A';
  await ui.tap(/^Examinar tarefa · Atividade A$/);
  events.length = 0;
  let release;
  wait = new Promise(resolve => { release = resolve; });
  await ui.tap(/^Voltar$/);
  await act(async () => { await vi.advanceTimersByTimeAsync(450); });
  expect(ui.names()).not.toContain(label);
  expect(events).toEqual([]);
  await act(async () => { release(); });
  expect(ui.names()).toContain(label);
  await act(async () => { await vi.advanceTimersByTimeAsync(350); });
  expect(events).toEqual([[label, 'focus']]);
});

test('C23 · TalkBack espera a última medição de Qualidade após a chegada das provas', async t => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  t.onTestFinished(() => vi.useRealTimers());
  const events = [];
  const ui = await mount(t, [row(1, 'Conferência', [task('A', 'ready')])], {
    os: 'android',
    screenReader: { isScreenReaderEnabled: async () => true,
      sendAccessibilityEvent(node, type) { events.push([node.label, type]); } },
  });
  const tick = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  await openDemand(ui);
  await ui.tap(/^Qualidade$/);
  await ui.scroll(868);
  await ui.tap(/^Examinar tarefa · Atividade A$/);
  events.length = 0;
  await ui.tap(/^Voltar$/);
  await tick(85);
  await ui.measure(1574);
  await ui.scroll(752);
  await tick(85);
  await ui.measure(1900);
  await ui.scroll(868);
  expect.soft(events).toEqual([]);
  await tick(300);
  expect(events).toEqual([['Examinar tarefa · Atividade A', 'focus']]);
});

for (const os of ['web', 'android']) {
  test('R8 Coordenação · uma etapa aprovada não apaga o impedimento de outra · ' + os, async t => {
    const hold = { ...next, verb: 'blocked', reason: 'correction' };
    const coordination = { stage: 'implementation', role: 'developer', status: 'passed', generation: 3 };
    const blocked = row(1, 'Extrato', [], { generation: 3, summary: {
      coordination, group: 'blocked', impact: null, next: hold, reasons: [hold],
    } });
    const decision = { ...next, verb: 'answer', reason: 'requirement', role: 'owner' };
    const pending = row(2, 'Taxa', [task('A', 'blocked', [], { reason: 'Decisão pendente' })],
      { generation: 3, summary: { coordination, group: 'decision', next: decision, reasons: [decision, hold] } });
    const rows = [blocked, pending];
    const ui = await mount(t, rows, { os });
    await ui.tap(/^Demandas 2 · Orla$/);
    const warning = /impedimento pendente/i;
    const latest = /Coordenação externa · Desenvolvedor · Etapa concluída/;
    for (const r of rows) {
      const button = 'Orla · ' + r.summary.alias + ' · ' + r.title;
      expect(ui.text()).toMatch(latest);
      expect.soft(ui.text().match(/impedimento pendente/gi) ?? [], 'Fila').toHaveLength(2);
      await ui.tap(new RegExp('^' + button + '$'));
      expect(ui.text()).toMatch(latest);
      expect.soft(ui.text(), 'Detalhe ' + r.summary.alias).toMatch(warning);
      if (r === pending) expect(ui.text()).toContain('Decisão pendente');
      await ui.tap(/^Voltar$/);
      await ui.tap(/^Atualizar$/);
    }
    rows[0] = row(1, 'Extrato', [], { generation: 4, summary: {
      coordination: { ...coordination, stage: 'validation', role: 'validator', generation: 4 },
    } });
    await ui.tap(/^Atualizar$/);
    expect.soft(ui.text().match(/impedimento pendente/gi) ?? [], 'Só D2 continua pendente').toHaveLength(1);
    await ui.tap(/^Orla · D1 · Extrato$/);
    expect(ui.text()).toMatch(/Coordenação externa · Validador · Etapa concluída/);
    expect(ui.text()).not.toMatch(warning);
  });
}

for (const os of ['web', 'android']) {
  for (const context of ['tentativa de Qualidade', 'Histórico']) {
    test('R8 C23 · repetir Voltar de ' + context + ' só consome a origem renderizada · ' + os, async t => {
      const attempt = { key: 'J1', stage: 'RED', state: 'failed', slice: 'A', role: 'author', provider: null,
        attempt: 1, wave: null, previous: null, reason: 'proof', reserved: opened, started: opened, ended: at,
        proof: 'failed', point: point(2, 1) };
      const r = row(1, 'Conferência', [task('A', 'blocked')], {
        frame: { jobs: [attempt], slices: [{ key: 'A', dependsOn: [], state: 'blocked', reason: 'proof',
          impact: 0, stages: ['RED', 'GREEN'], jobs: ['J1'], point: null }], total: 1 },
      });
      const ui = await mount(t, [r], { os });
      const selected = () => ui.controls().filter(n =>
        n.props.accessibilityRole === 'tab' && n.props.accessibilityState?.selected).map(n => n.props.accessibilityLabel);
      await openDemand(ui);
      const job = context !== 'Histórico';
      await ui.tap(job ? /^Qualidade$/ : /^Histórico$/);
      const origin = job ? ui.names().find(name => /^J1 · Fatia A/.test(name)) : 'Fluxo';
      if (job) await ui.tap(/^J1 · Fatia A/);
      const label = job ? 'Voltar ao contexto' : 'Voltar';
      const controls = ui.controls().filter(n => n.props.accessibilityLabel === label);
      expect(controls).toHaveLength(1);
      const original = controls[0].props.onPress;
      await act(async () => { original(); original(); });
      const tab = job ? 'Qualidade' : 'Fluxo';
      expect(selected()).toEqual([tab]);
      expect(ui.focused()).toBe(origin);
      await act(async () => { original(); });
      expect(selected()).toEqual([tab]);
      await ui.tap(/^Voltar$/);
      if (job) expect(selected()).toEqual(['Fluxo']);
      else expect(ui.names()).toContain('Orla · D1 · Conferência');
    });
  }
}

for (const section of ['Histórico', 'Balanço']) test('C23 · Intervalo de ' + section + ' recupera o acionador e a posição após consulta tardia', async t => {
  const intervals = [{ kind: 'dependency', slice: 'A', job: 'J1', start: opened, end: null,
    from: point(1, 1), to: null, ms: 30000, leftClipped: false, rightClipped: false, coverage: 'full' }];
  const current = nativeCut(2);
  const balance = section === 'Balanço' ? { outcome: 'adverse', waves: [], receipt: null,
    decisions: [], corrections: [], longest: [], question: 'wait', coverage: 'partial' } : null;
  if (balance) Object.assign(current.summary, { outcome: 'adverse', phase: 'closed', group: 'closed' });
  const ui = await mount(t, [current], { past: nativeCut(1), intervals, balance, os: 'android' });
  await openDemand(ui);
  await ui.tap(new RegExp('^' + section + '$'));
  const label = 'Inspecionar · Fatia A · J1';
  expect(ui.names()).toContain(label);
  await ui.scroll(1297);
  await ui.tap(/^Inspecionar · Fatia A · J1$/);
  ui.offsets.length = 0;
  await ui.tap(/^Voltar ao contexto$/);
  await ui.measure(1310);
  await ui.scroll(560);
  ui.offsets.length = 0;
  await ui.measure(2350);
  expect.soft(ui.focused()).toBe(label);
  expect(ui.offsets.at(-1)).toBe(1297);
});

for (const via of ['conteúdo', 'cabeçalho', 'gesto', 'sem nova medição', 'recuo', 'arraste após recuo', 'posição estável']) test('C23 · Balanço preserva a posição se a lista antiga confirma o deslocamento antes do relatório · ' + via, async t => {
  const intervals = [{ kind: 'dependency', slice: 'A', job: 'J1', start: opened, end: null,
    from: point(1, 1), to: null, ms: 30000, leftClipped: false, rightClipped: false, coverage: 'full' }];
  const current = nativeCut(2);
  const balance = { outcome: 'adverse', waves: [], receipt: null,
    decisions: [], corrections: [], longest: [], question: 'wait', coverage: 'partial' };
  Object.assign(current.summary, { outcome: 'adverse', phase: 'closed', group: 'closed' });
  let wait, release;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  t.onTestFinished(() => vi.useRealTimers());
  const ui = await mount(t, [current], { intervals, balance, os: 'android', holdDetail: () => wait });
  await openDemand(ui);
  await ui.tap(/^Balanço$/);
  await ui.scroll(1024);
  const label = 'Inspecionar · Fatia A · J1';
  await ui.tap(/^Inspecionar · Fatia A · J1$/);
  wait = new Promise(resolve => { release = resolve; });
  await ui.tap(/^Voltar ao contexto$/);
  expect(ui.names()).not.toContain(label);
  await ui.scroll(1024);
  await ui.measure(938);
  await ui.scroll(33);
  if (via === 'gesto') await ui.drag();
  ui.offsets.length = 0;
  await act(async () => { release(); });
  if (via === 'cabeçalho') ui.offsets.length = 0;
  if (via === 'conteúdo') await ui.measure(2660);
  else if (via !== 'sem nova medição') await ui.header(2660);
  if (via.includes('recuo') || via === 'posição estável') {
    await ui.scroll(1024);
    ui.offsets.length = 0;
    if (via.includes('recuo')) await ui.scroll(33);
    if (via.startsWith('arraste')) await ui.drag();
    await act(async () => { await vi.advanceTimersByTimeAsync(600); });
    expect(ui.offsets).toEqual(via === 'recuo' ? [1024] : []);
    await ui.scroll(120);
    await ui.measure(2700);
    await act(async () => { await vi.advanceTimersByTimeAsync(600); });
    expect(ui.offsets.length).toBe(via === 'recuo' ? 1 : 0);
    return;
  }
  if (via === 'gesto') {
    await ui.measure(2660);
    expect(ui.offsets).toEqual([]);
    return;
  }
  expect.soft(ui.focused()).toBe(label);
  expect(ui.offsets.at(-1)).toBe(1024);
});

for (const os of ['web', 'android']) {
  test('C23 · Voltar da ficha de Qualidade só consome a própria origem · ' + os, async t => {
    const tasks = ['A', 'B'].map(id => task(id, 'ready'));
    const ui = await mount(t, [row(1, 'Conferência', tasks)], { os });
    const selected = () => ui.controls()
      .filter(n => n.props.accessibilityRole === 'tab' && n.props.accessibilityState?.selected)
      .map(n => n.props.accessibilityLabel);
    await openDemand(ui);
    await ui.tap(/^Qualidade$/);
    await ui.tap(/^Examinar tarefa · Atividade A$/);
    await ui.tap(/^Voltar$/);
    expect(selected()).toEqual(['Qualidade']);
    expect(ui.focused()).toBe('Examinar tarefa · Atividade A');

    await ui.tap(/^Examinar tarefa · Atividade B$/);
    const buttons = ui.controls().filter(n => n.props.accessibilityLabel === 'Voltar');
    expect(buttons).toHaveLength(1);
    const back = buttons[0].props.onPress;
    await act(async () => { back(); back(); });
    expect(selected()).toEqual(['Qualidade']);
    expect(ui.focused()).toBe('Examinar tarefa · Atividade B');

    // O botão do novo contexto tem a sua própria origem e já deve funcionar.
    await ui.tap(/^Voltar$/);
    expect(selected()).toEqual(['Fluxo']);
  });
}

test('C23 · TalkBack espera a primeira medição tardia de Qualidade após a chegada das provas', async t => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  t.onTestFinished(() => vi.useRealTimers());
  const events = [];
  const ui = await mount(t, [row(1, 'Conferência', [task('A', 'ready')])], {
    os: 'android',
    screenReader: { isScreenReaderEnabled: async () => true,
      sendAccessibilityEvent(node, type) { events.push([node.label, type]); } },
  });
  const tick = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  await openDemand(ui);
  await ui.tap(/^Qualidade$/);
  await ui.scroll(868);
  await ui.tap(/^Examinar tarefa · Atividade A$/);
  events.length = 0;
  await ui.tap(/^Voltar$/);
  await tick(380);
  expect.soft(events).toEqual([]);
  await ui.measure(1574);
  await ui.scroll(752);
  await tick(310);
  expect.soft(events).toEqual([]);
  await ui.measure(1900);
  await ui.scroll(868);
  expect.soft(events).toEqual([]);
  await tick(300);
  expect(events).toEqual([['Examinar tarefa · Atividade A', 'focus']]);
});

for (const mode of ['recuo', 'limite sem nova medição', 'arraste após recuo']) {
  test('R8 C23 · Qualidade recupera a última tarefa após as provas · ' + mode, async t => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    t.onTestFinished(() => vi.useRealTimers());
    const tasks = [...'ABCD'].map(id => task(id.toLowerCase().repeat(64), 'ready', [], { title: 'Atividade ' + id }));
    const evidence = tasks.map(({ id }) => ({ task: id, criterion: null, proof: null }));
    let wait, release;
    const events = [];
    const ui = await mount(t, [row(1, 'Conferência', tasks, { evidence })], {
      os: 'android', holdDetail: () => wait,
      screenReader: { isScreenReaderEnabled: async () => true,
        sendAccessibilityEvent(node, type) { events.push([node.label, type]); } },
    });
    const tick = ms => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
    await openDemand(ui);
    await ui.tap(/^Qualidade$/);
    expect(ui.text()).toContain('Aceite da tarefa');
    await ui.scroll(868);
    await ui.tap(/^Examinar tarefa · Atividade D$/);
    events.length = 0;
    wait = new Promise(resolve => { release = resolve; });
    await ui.tap(/^Voltar$/);
    expect(ui.text()).not.toContain('Aceite da tarefa');
    // Sem as provas a lista recua 117 dp, mesmo após uma confirmação inicial.
    const limited = mode === 'limite sem nova medição';
    const dragged = mode === 'arraste após recuo';
    if (!limited) await ui.scroll(868);
    await ui.measure(1574);
    await ui.scroll(751);
    if (dragged) await ui.drag();
    ui.offsets.length = 0;
    await act(async () => { release(); });
    expect(ui.text()).toContain('Aceite da tarefa');
    if (!limited) await ui.measure(1691);
    await tick(600);
    expect(events).toEqual([]);
    if (dragged) {
      await tick(700);
      expect(ui.offsets).toEqual([]);
      expect(events).toEqual([]);
      return;
    }
    expect(ui.offsets.at(-1)).toBe(868);
    await ui.scroll(868);
    await tick(1100);
    expect(events).toEqual([['Examinar tarefa · Atividade D', 'focus']]);
  });
}

const correction = { ...next, verb: 'blocked', reason: 'correction' };
const approved = { stage: 'implementation', role: 'developer', status: 'passed', generation: 3 };

for (const [os, status, outcome] of [['web', 'failed', 'passed'], ['android', 'waiting', 'running']]) {
  test('R9 R03 · papel da ação e autoria da etapa antes e depois da resolução · ' + os, async t => {
    const validation = { stage: 'validation', role: 'validator', status, generation: 2 };
    const pending = coordination => row(1, 'Extrato', [], { generation: coordination.generation,
      summary: { coordination, group: 'blocked', impact: null, next: correction, reasons: [correction] } });
    const rows = [pending(validation)];
    const ui = await mount(t, rows, { os });
    expect.soft(ui.text()).toContain('Bloqueio · Coordenador');
    rows[0] = pending(approved);
    await ui.tap(/^Atualizar$/);
    expect.soft(ui.text()).toContain('Bloqueio · Coordenador');
    await ui.tap(/^Demandas 1 · Orla$/);
    expect.soft(ui.text()).toContain('Bloqueio · Implementação · Coordenador');
    expect(ui.text()).toContain('Coordenação externa · Desenvolvedor · Etapa concluída');
    expect(ui.text().match(/Coordenador · Resolver o bloqueio antes de prosseguir · Correção/g)).toHaveLength(1);
    await ui.tap(/^Filtros$/);
    const roles = () => ui.names().filter(n => /^(Coordenador|Desenvolvedor|Validador)$/.test(n));
    expect.soft(roles()).toEqual(['Coordenador']);
    rows[0] = row(1, 'Extrato', [], { generation: 4,
      summary: { coordination: { ...validation, generation: 4, status: outcome } } });
    await ui.tap(/^Atualizar$/);
    expect(roles()).toEqual(['Validador']);
    await ui.tap(/^Validador$/);
    expect(ui.names()).toContain('Orla · D1 · Extrato');
    expect(ui.text()).not.toMatch(/Resolver o bloqueio|Impedimento pendente/i);
    expect.soft(ui.text().match(/Coordenação externa · Validador/g)).toHaveLength(1);
    await ui.tap(/^Voltar$/);
    expect(ui.text().match(/Validador/g)).toHaveLength(1);
  });
}

test('R9 R03 · filtro de papel conserva a tarefa e a decisão prioritárias com pendência externa', async t => {
  const proof = { ...next, verb: 'blocked', reason: 'proof' };
  const decision = { ...next, verb: 'answer', reason: 'requirement', role: 'owner' };
  const rows = [
    row(1, 'Extrato', [], { generation: 3, summary: { coordination: approved, group: 'blocked',
      next: correction, reasons: [correction] } }),
    row(2, 'Taxa', [task('A', 'blocked', [], { role: 'Revisor', reason: 'Prova recusada' })],
      { generation: 3, summary: { coordination: approved, group: 'blocked', next: proof, reasons: [proof, correction] } }),
    row(3, 'Saldo', [task('B', 'blocked', [], { reason: 'Decisão pendente' })],
      { generation: 3, summary: { coordination: approved, group: 'decision', next: decision, reasons: [decision, correction] } }),
  ];
  const ui = await mount(t, rows);
  await ui.tap(/^Demandas 3 · Orla$/);
  await ui.tap(/^Filtros$/);
  const visible = () => ui.names().filter(n => n.startsWith('Orla · D')).sort();
  expect(ui.names()).not.toContain('Revisor');
  await ui.tap(/^Responsável$/);
  expect(visible()).toEqual(['Orla · D3 · Saldo']);
  expect(ui.text()).toContain(answerAction);
  expect(ui.text().match(/Impedimento pendente/gi)).toHaveLength(1);
  await ui.tap(/^Coordenador$/);
  expect(visible()).toEqual(['Orla · D1 · Extrato', 'Orla · D2 · Taxa']);
  expect(ui.text()).toContain(proofAction);
  expect(ui.text()).toContain(fixAction);
  expect(ui.text().match(/Impedimento pendente/gi)).toHaveLength(2);
  await ui.tap(/^Orla · D2 · Taxa$/);
  expect(ui.text()).toContain('Atividade A · Prova recusada · Revisor');
  expect(ui.text()).toContain('Coordenação externa · Desenvolvedor · Etapa concluída');
});

// O quadro do motor não traz a ação manual. A linha de produção confirma
// a prioridade da edição e da geração, inclusive no detalhe histórico.
const proofAction = 'Coordenador · Resolver o bloqueio antes de prosseguir · Prova';
const fixAction = 'Coordenador · Resolver o bloqueio antes de prosseguir · Correção';
const answerAction = 'Responsável · Responder ao requisito';
const manual = { capacity: null, remaining: null, initialRoute: 'short', initialAutonomy: 'manual' };
const proofHold = { ...next, verb: 'blocked', reason: 'proof', point: point(4, 1) };
const refused = task('a'.repeat(64), 'blocked', [], { title: 'Conferir remessa 1', reason: 'Prova recusada' });

for (const os of ['web', 'android']) {
  test('R10 C04 · ação de prova recusada e papel da tarefa são independentes · ' + os, async t => {
    const remessa = row(1, 'Remessa', [refused], { ...manual, generation: 4,
      summary: { group: 'blocked', next: proofHold, reasons: [proofHold], waitingSince: at } });
    const ui = await mount(t, [remessa], { os });
    expect.soft(ui.text()).toContain('Bloqueio · Coordenador');
    if (os === 'android') await ui.tap(/^Orla$/);
    expect(ui.text()).toContain(proofAction);
    await ui.tap(/^Demandas 1 · Orla$/);
    expect.soft(ui.text()).toContain('Bloqueio · Implementação · Coordenador');
    expect(ui.text()).toContain(proofAction);
    await ui.tap(/^Filtros$/);
    expect.soft(ui.names().filter(n => /^(Coordenador|Desenvolvimento)$/.test(n))).toEqual(['Coordenador']);
    await ui.tap(/^Orla · D1 · Remessa$/);
    expect(ui.text()).toContain(proofAction);
    expect(ui.text()).toContain('Conferir remessa 1 · Prova recusada · Desenvolvimento');
    await ui.tap(/^Tarefas da demanda/);
    expect(ui.text()).toContain('Implementação · Desenvolvimento');
  });

  test('R10 R08 · coordenação preserva prova, decisão prioritária e impedimento adicional · ' + os, async t => {
    const decision = { ...next, verb: 'answer', reason: 'requirement', role: 'owner', point: point(5, 1) };
    const question = task('b'.repeat(64), 'blocked', [], { title: 'Definir tolerância', reason: 'Decisão pendente' });
    const coordination = { ...approved, generation: 6 };
    const charge = row(1, 'Taxa', [refused], { ...manual, generation: 6,
      summary: { coordination, group: 'blocked', next: proofHold, reasons: [proofHold, correction] } });
    const balance = row(2, 'Saldo', [refused, question], { ...manual, generation: 6,
      summary: { coordination, group: 'decision', next: decision, reasons: [proofHold, decision, correction] } });
    const ui = await mount(t, [charge, balance], { os });
    await ui.tap(/^Demandas 2 · Orla$/);
    await ui.tap(/^Filtros$/);
    await ui.tap(/^Responsável$/);
    const labels = () => ui.names().filter(n => n.startsWith('Orla · D'));
    expect(labels()).toEqual(['Orla · D2 · Saldo']);
    expect(ui.text()).toContain(answerAction);
    expect.soft(ui.text()).not.toContain('seguir com a preparação');
    await ui.tap(/^Orla · D2 · Saldo$/);
    const once = text => expect.soft(ui.text().split(text).length - 1, text).toBe(1);
    once(answerAction);
    expect.soft(ui.text()).not.toContain('seguir com a preparação');
    once(proofAction);
    once(fixAction);
    expect(ui.text().indexOf(answerAction)).toBeLessThan(ui.text().indexOf(proofAction));
    await ui.tap(/^Voltar$/);
    await ui.tap(/^Todos · Papel$/);
    await ui.tap(/^Orla · D1 · Taxa$/);
    once('Coordenação externa · Desenvolvedor · Etapa concluída');
    once(proofAction);
    once(fixAction);
    expect.soft(ui.text().indexOf(proofAction)).toBeLessThan(ui.text().indexOf(fixAction));
    await ui.tap(/^Voltar$/);
    await ui.tap(/^Coordenador$/);
    expect(labels()).toEqual(['Orla · D1 · Taxa']);
  });

  for (const [status, resolution] of [['failed', 'passed'], ['waiting', 'running']]) {
    test('R10 R08 · ação da coordenação na geração consultada · ' + os + ' · ' + status, async t => {
      const validation = { stage: 'validation', role: 'validator', status, generation: 2 };
      const initial = row(1, 'Extrato', [], { generation: 1, started: false });
      const pending = row(1, 'Extrato', [], { ...manual, started: null, summary: {
        coordination: validation, group: 'blocked', impact: null, next: correction, reasons: [correction] } });
      pending.frame = { summary: { ...initial.summary, coordination: validation, group: 'blocked' } };
      const resolved = row(1, 'Extrato', [], { ...manual, started: null, generation: 3,
        summary: { coordination: { ...validation, status: resolution, generation: 3 } } });
      const history = [initial, pending, resolved];
      const rows = [pending];
      let wait, release;
      const ui = await mount(t, rows, { os, history, holdDetail: () => wait });
      await ui.tap(/^Demandas 1 · Orla$/);
      await ui.tap(/^Filtros$/);
      await ui.tap(/^Coordenador$/);
      expect(ui.text()).toContain(fixAction);
      await ui.tap(/^Orla · D1 · Extrato$/);
      const urgent = () => {
        expect(ui.text()).toContain('Coordenação externa · Validador · ' + (status === 'failed' ? 'Falha' : 'Aguardando'));
        expect.soft(ui.text().split(fixAction)).toHaveLength(2);
        expect(ui.text()).not.toContain('Verificar a próxima etapa');
      };
      urgent();
      await ui.tap(/^Voltar$/);
      await ui.tap(/^Todos · Papel$/);
      rows[0] = resolved;
      await ui.tap(/^Atualizar$/);
      await ui.tap(/^Validador$/);
      await ui.tap(/^Orla · D1 · Extrato$/);
      const clean = () => expect(ui.text()).not.toMatch(/Resolver o bloqueio|Impedimento pendente|Verificar a próxima etapa/);
      clean();
      await ui.tap(/^Histórico$/);
      wait = new Promise(done => { release = done; });
      await ui.tap(/^Anterior$/);
      expect(ui.text()).toContain('2 de 3');
      expect(ui.text()).not.toMatch(/Resolver o bloqueio|Verificar a próxima etapa/);
      await act(async () => release());
      expect(ui.calls).toContainEqual({ name: 'monitor.detail', input: {
        version: 1, target: pending.target, generation: 2, production: true,
      } });
      urgent();
      await ui.tap(/^Voltar ao agora$/);
      clean();
    });
  }

  test('R10 R08 · aprovação de outra etapa preserva a ação até o encerramento administrativo · ' + os, async t => {
    const external = (coordination, group) => row(1, 'Extrato', [], { ...manual, started: null,
      generation: coordination.generation, summary: { coordination, group, next: correction, reasons: [correction], impact: null } });
    const rows = [external(approved, 'blocked')];
    const ui = await mount(t, rows, { os });
    await openDemand(ui);
    expect(ui.text()).toContain('Coordenação externa · Desenvolvedor · Etapa concluída');
    expect.soft(ui.text()).toContain(fixAction);
    await ui.tap(/^Voltar$/);
    rows[0] = external({ stage: 'closure', role: 'coordinator', status: 'passed', generation: 4 }, 'closed');
    await ui.tap(/^Atualizar$/);
    await ui.tap(/^Orla · D1 · Extrato$/);
    expect(ui.text()).toContain('Encerrada · impedimento pendente');
    expect(ui.text()).not.toMatch(/Resolver o bloqueio|Verificar a próxima etapa/);
  });
}

for (const os of ['web', 'android']) {
  test('R10 R05 · etapas de coordenação pendentes no cartão e no quadro · ' + os, async t => {
    const review = { stage: 'review', role: 'reviewer', status: 'waiting', generation: 2, at: '2026-12-28T12:00:00.000Z' };
    const validation = { stage: 'validation', role: 'validator', status: 'failed', generation: 3, at: '2026-12-28T14:00:00.000Z' };
    const blocked = (generation, pendingCoordination, coordination) => row(1, 'Extrato', [], {
      generation, pendingCoordination, summary: {
        coordination, group: 'blocked', impact: null, next: correction, reasons: [correction],
        waitingSince: pendingCoordination[0].at,
      },
    });
    const rows = [blocked(4, [review, validation], { ...approved, generation: 4 })];
    const history = [row(1, 'Extrato', [], { generation: 1 }), blocked(2, [review], { stage: 'review', role: 'reviewer', status: 'waiting', generation: 2 }),
      blocked(3, [review, validation], { stage: 'validation', role: 'validator', status: 'failed', generation: 3 }), rows[0]];
    const ui = await mount(t, rows, { os, history });
    const check = () => {
      expect.soft(ui.text()).toContain('Revisão · Revisor · Aguardando há 11 h 59 min 59 s');
      expect.soft(ui.text()).toContain('Validação · Validador · Falha há 9 h 59 min 59 s');
      expect(ui.text()).toContain('Coordenação externa · Desenvolvedor · Etapa concluída');
    };
    await ui.tap(/^Demandas 1 · Orla$/);
    check();
    await ui.tap(/^Orla · D1 · Extrato$/);
    check();
    await ui.tap(/^Voltar$/);
    rows[0] = blocked(5, [{ ...validation, at: null }], { stage: 'review', role: 'reviewer', status: 'passed', generation: 5 });
    history.push(rows[0]);
    await ui.tap(/^Atualizar$/);
    expect(ui.text()).not.toContain('Revisão · Revisor · Aguardando');
    expect(ui.text()).toContain('Validação · Validador · Falha · início sem confirmação');
    await ui.tap(/^Orla · D1 · Extrato$/);
    await ui.tap(/^Histórico$/);
    await ui.tap(/^Anterior$/);
    expect(ui.text()).toContain('4 de 5');
    expect(ui.text()).toContain('Revisão · Revisor · Aguardando há 4 h');
    expect(ui.text()).toContain('Validação · Validador · Falha há 2 h');
    expect.soft(ui.text()).toContain('1 nova geração');
    await ui.tap(/^Anterior$/);
    expect(ui.text()).toContain('2 novas gerações');
    await ui.tap(/^Voltar ao agora$/);
    expect(ui.text()).not.toContain('Revisão · Revisor · Aguardando');
  });
}

test('R10 C23 · entrega concluída dispensa responsável pela próxima ação', async t => {
  const current = nativeCut(2);
  Object.assign(current.summary, { outcome: 'delivered', phase: 'closed', group: 'closed',
    next: { verb: 'done', role: 'unknown', point: null, slice: null, reason: null } });
  const ui = await mount(t, [current], { os: 'android' });
  expect(ui.text()).toContain('Entregue');
  expect.soft(ui.text()).not.toContain('Papel não reconhecido');
  await ui.tap(/^Demandas 1 · Orla$/);
  await ui.tap(/^Filtros$/);
  expect.soft(ui.names()).not.toContain('Papel não reconhecido');
  expect.soft(ui.names()).not.toContain('');
  await ui.tap(/^Orla · D1 · /);
  expect(ui.text()).toContain('Fluxo encerrado');
  expect(ui.text()).not.toContain('Demanda · Papel não reconhecido · Fluxo encerrado');
});

for (const os of ['web', 'android']) test('C23 · Registro10d · Balanço devolve o foco ao botão que abriu o mesmo registro · ' + os, async t => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  t.onTestFinished(() => vi.useRealTimers());
  const receipt = point(81, 1);
  const current = row(1, 'Conciliação', [task('A', 'done')], {
    generation: 81, deliveredAt: at, summary: { outcome: 'delivered', phase: 'closed', group: 'closed' },
  });
  const balance = { outcome: 'delivered', waves: [], receipt, decisions: [receipt],
    corrections: [], longest: [], question: 'coverage', coverage: 'partial' };
  const facts = [{ point: receipt, at, type: 'finish', slice: null, job: null, reason: null, related: null }];
  const events = [];
  const ui = await mount(t, [current], { os, balance, facts,
    screenReader: { isScreenReaderEnabled: async () => true,
      sendAccessibilityEvent(node, type) { events.push([node.label, type]); } },
  });
  await openDemand(ui);
  await ui.tap(/^Balanço$/);
  for (const origin of ['Ver recibo da entrega local', 'Decisão']) {
    const label = origin + ' · 81.1';
    await ui.tap(new RegExp('^' + origin + ' · 81\\.1$'));
    expect(ui.text()).toContain('Registro · 81.1');
    expect(ui.focused()).toBe('Voltar à origem');
    events.length = 0;
    await ui.tap(/^Voltar à origem$/);
    await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
    expect(ui.names()).toContain(label);
    expect(ui.focused()).toBe(label);
    expect.soft(events, label).toEqual(os === 'android' ? [[label, 'focus']] : []);
  }
});

for (const last of ['global', 'painel']) test('X06 · Voltar do Android mantém a última interação em ' + last + ' após publicação na outra superfície', async t => {
  const handlers = new Set();
  const android = { BackHandler: {
    addEventListener(name, fn) {
      expect(name).toBe('hardwareBackPress');
      handlers.add(fn);
      return { remove: () => handlers.delete(fn) };
    },
  } };
  // O Android percorre os ouvintes em ordem inversa até o primeiro que consumir a tecla.
  const back = () => act(async () => {
    expect([...handlers].reverse().some(fn => fn())).toBe(true);
  });
  const current = competing(1, true);
  current.generation = 6;
  current.summary.next.point = point(4, 1);
  const facts = [{ point: point(4, 1), at, type: 'wait', reason: 'requirement', job: null, slice: null, related: null }];
  async function open(panel) {
    const ui = await mount(t, [current], { os: 'android', android, panel, history: [current], facts,
      screenReader: { isScreenReaderEnabled: async () => false } });
    if (panel) await ui.tap(/^Orla · D1 · Apuração 1$/);
    else await openDemand(ui);
    return ui;
  }
  const other = await open(last !== 'painel');
  const active = await open(last === 'painel');
  const record = /^Ver registro · 4\.1$/;
  const route = ui => ui.text().includes('Registro · 4.1') ? 'Registro 4.1'
    : ui.names().includes('Orla · D1 · Apuração 1') ? 'Fila'
      : ui.names().some(name => record.test(name)) && ui.text().includes('Geração 6') ? 'Fluxo G6' : ui.text();
  const routes = () => [route(active), route(other)];
  await active.tap(record);
  expect(routes()).toEqual(['Registro 4.1', 'Fluxo G6']);
  await other.renew();
  expect(routes()).toEqual(['Registro 4.1', 'Fluxo G6']);
  await back();
  expect(routes()).toEqual(['Fluxo G6', 'Fluxo G6']);

  // Mudar a origem sem remontar exige consultar a interação e a pilha atuais.
  await other.tap(record);
  await back();
  expect(routes()).toEqual(['Fluxo G6', 'Fluxo G6']);
  await other.tap(record);
  await other.unmount();
  await back();
  expect(route(active)).toBe('Fila');
  await active.unmount();
  expect(handlers.size).toBe(0);
});

for (const path of ['fluxo', 'comparar', 'relações', 'arraste', 'web']) {
  test('C23 · K volta à posição filtrada antes do foco do leitor · ' + path, async t => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    t.onTestFinished(() => vi.useRealTimers());
    const os = path === 'web' ? 'web' : 'android';
    const compare = path !== 'fluxo';
    const slices = [...'ABCDEFGHIJKLM'].map((key, i, keys) => ({
      key, dependsOn: i ? [keys[i - 1]] : [], state: i ? 'waiting' : 'ready',
      reason: i ? 'dependency' : null, impact: keys.length - i - 1,
      stages: ['RED', 'accept', 'GREEN', 'integration'], jobs: [], point: point(1, i + 2),
    }));
    const intervals = slices.slice(1).map(s => ({ kind: 'dependency', slice: s.key, job: null,
      start: opened, end: null, from: s.point, to: null, ms: 30000,
      leftClipped: false, rightClipped: false, coverage: 'full' }));
    const events = [];
    let wait, release;
    const current = row(1, 'Conferência', [], { generation: 1, frame: { slices, total: slices.length } });
    const ui = await mount(t, [current], { os, intervals, holdDetail: () => wait,
      screenReader: { isScreenReaderEnabled: async () => true,
        sendAccessibilityEvent(node, type) { events.push([node.label, type]); } },
    });
    await openDemand(ui);
    if (compare) await ui.tap(/^Comparar$/);
    let root = ui.controls()[0];
    while (root.parent) root = root.parent;
    await act(async () => root.findByProps({ accessibilityLabel: 'Procurar fatia' }).props.onChangeText('K'));
    const label = ui.names().find(name => /^Fatia K\s+(Plano )?Depende de J/.test(name));
    expect(label).toBeDefined();
    expect(ui.text()).toContain('Sem onda registrada · K');
    const offset = compare ? 2630 : 620;
    await ui.scroll(offset);
    await ui.tap(/^Fatia K\s+(Plano )?Depende de J/);
    expect(ui.names()).toContain('Voltar ao contexto');
    if (path === 'relações') {
      for (const name of ['J', 'L']) {
        await ui.tap(new RegExp('^Fatia ' + name + ' ·'));
        await ui.tap(/^Voltar ao contexto$/);
      }
    }
    events.length = 0;
    if (compare) wait = new Promise(resolve => { release = resolve; });
    await ui.tap(/^Voltar ao contexto$/);
    expect(ui.names()).toContain(label);
    expect(ui.text()).toContain('Sem onda registrada · K');
    if (os === 'web') {
      await act(async () => { release(); });
      expect(ui.focused()).toBe(label);
      expect(events).toEqual([]);
      return;
    }
    if (compare) expect(ui.names()).not.toContain('Inspecionar · Fatia L');
    // A lista ainda confirma a posição anterior e em seguida recua.
    await ui.scroll(offset);
    await ui.scroll(55);
    ui.offsets.length = 0;
    if (path === 'arraste') await ui.drag();
    if (compare) {
      await act(async () => { release(); });
      expect(ui.names()).toContain('Inspecionar · Fatia L');
    }
    await ui.measure(offset + 850);
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    if (path === 'arraste') {
      await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
      expect(ui.offsets).toEqual([]);
      expect(events).toEqual([]);
      return;
    }
    expect.soft(events, 'Não anunciar K fora do recorte após o recuo').toEqual([]);
    expect(ui.offsets, 'Recuperar a posição anterior de K').toContain(offset);
    await ui.scroll(offset);
    await act(async () => { await vi.advanceTimersByTimeAsync(1800); });
    expect(events).toEqual([[label, 'focus']]);
  });
}

for (const [scenario, stage, group, order] of [
  ['revisão recusada apesar da validação aprovada', 'review', 'blocked', [1, 2]],
  ['bloqueio comum de implementação', 'implementation', 'blocked', [2, 1]],
  ['encerramento com pendência de revisão', 'review', 'closed', [2, 1]],
]) test('R15 · prioridade entre demandas · ' + scenario, async t => {
  const closed = group === 'closed';
  const failed = { stage, role: stage === 'review' ? 'reviewer' : 'developer',
    status: 'failed', generation: 15, at: '2026-12-28T14:00:00.000Z' };
  const coordination = { stage: closed ? 'closure' : 'validation', role: closed ? 'coordinator' : 'validator',
    status: 'passed', generation: 17 };
  const external = row(1, 'Remessas', [task('a'.repeat(64), 'ready')], {
    ...manual, generation: 17, started: false, pendingCoordination: [failed],
    summary: { group, coordination, next: correction, reasons: [correction],
      impact: null, waitingSince: closed ? null : failed.at },
  });
  const answer = { ...next, verb: 'answer', role: 'owner', reason: 'requirement', point: point(3, 1) };
  const decision = row(2, 'Extratos', [task('b'.repeat(64), 'blocked', [], { reason: 'Decisão pendente' })], {
    ...manual, generation: 3, summary: { group: 'decision', next: answer, reasons: [answer], waitingSince: at },
  });
  const ui = await mount(t, [decision, external]);
  await ui.tap(/^Demandas 2 · Orla$/);
  const labels = ui.names().filter(n => /^Orla · D\d+ · /.test(n));
  expect(labels).toEqual(order.map(id => id === 1 ? 'Orla · D1 · Remessas' : 'Orla · D2 · Extratos'));
});

for (const os of ['web', 'android']) {
  test('C12 · Agentes distingue uma fonte indisponível de zero chamadas de ferramentas · ' + os, async t => {
    const ui = await mount(t, [row(1, 'Conferência', [task('A', 'ready')])], { os });
    await openDemand(ui);
    await ui.tap(/^Agentes$/);
    expect(ui.text()).toContain('Agentes e tentativas');
    expect(ui.text().match(/Chamadas de ferramentas · fonte indisponível/g) ?? []).toHaveLength(1);
    expect(ui.text()).not.toMatch(/0 chamadas|nenhuma chamada/i);
  });
}

for (const os of ['web', 'android']) {
  test('C05/C08 · Etapas ordena publicação e implantação após entrega · ' + os, async t => {
    const rows = ['deployment', 'release', 'delivery', 'implementation'].map((stage, i) =>
      row(i + 1, 'Frente ' + (i + 1), [], { started: null, summary: {
        coordination: { stage, role: 'coordinator', status: 'running', generation: 2 },
      } }));
    const ui = await mount(t, rows, { os });
    await ui.tap(/^Demandas 4 · Orla$/);
    await ui.tap(/^Etapas$/);
    const stages = ['Implementação', 'Entrega', 'Publicação da versão', 'Implantação'];
    const groups = stages.map(name => name + ' · 1');
    expect(ui.names().filter(name => groups.includes(name))).toEqual(groups);
    if (os === 'android') {
      const links = stages.map(name => 'Ir para ' + name);
      expect(ui.names().filter(name => links.includes(name))).toEqual(links);
    }
  });
}

for (const os of ['web', 'android']) {
  test('Fluxo18 · suspender a ficha preserva a busca, a expansão e o foco da fatia integrada · ' + os, async t => {
    let change;
    const appState = {
      currentState: 'active',
      addEventListener(event, listener) {
        if (event === 'change') change = listener;
        return { remove() { if (event === 'change') change = undefined; } };
      },
    };
    const transition = value => act(async () => { appState.currentState = value; change(value); });
    const slices = [...'ABCDEFGHIJKLM'].map((key, i) => ({
      key, dependsOn: [], state: key === 'K' ? 'integrated' : 'ready', reason: null, impact: 0,
      stages: ['RED', 'accept', 'GREEN', 'integration'], jobs: [], point: point(1, i + 2),
    }));
    const current = row(1, 'Conferência', [], { frame: { slices, total: slices.length, integrated: 1 } });
    const ui = await mount(t, [current], { os, appState });
    await openDemand(ui);
    let root = ui.controls()[0];
    while (root.parent) root = root.parent;
    const field = () => root.findByProps({ accessibilityLabel: 'Procurar fatia' }).props;
    const visible = () => ui.names().filter(name => /^Fatia [A-M]\s/.test(name));
    await ui.tap(/^Fluxo completo$/);
    await act(async () => field().onChangeText('K'));
    const [label] = visible();
    expect(label).toMatch(/^Fatia K\s/);
    await ui.scroll(620);
    await ui.tap(/^Fatia K\s/);
    await transition('background');
    await transition('active');
    ui.offsets.length = 0;
    await ui.tap(/^Voltar ao contexto$/);
    expect.soft(field().value).toBe('K');
    expect.soft(visible()).toEqual([label]);
    expect.soft(ui.names()).toContain('Recolher fluxo');
    expect.soft(ui.offsets).toContain(620);
    expect(ui.focused()).toBe(label);
  });
}
