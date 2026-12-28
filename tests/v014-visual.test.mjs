import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Só as fronteiras de apresentação são simuladas. Os componentes, o modelo e o Zod
// rodam em memória. A árvore não mede pixels, contraste, latência ou uso humano.
async function load(host) {
  const files = ['client/Views.tsx', 'client/Flow.tsx', 'client/theme.ts',
    'shared/model.ts', 'shared/contract.ts'];
  const entries = files.map(file => new URL('../plugins/fabrica-monitor/' + file, import.meta.url));
  for (const [i, url] of entries.entries()) {
    if (!existsSync(url)) assert.fail('Falta plugins/fabrica-monitor/' + files[i]);
  }
  const { build } = createRequire(new URL('../plugins/fabrica-monitor/package.json', import.meta.url))('esbuild');
  const mocks = {
    name: 'interfaces-nativas',
    setup(builder) {
      builder.onResolve({ filter: /^(react(?:\/.*)?|react-native(?:\/.*)?|@getpaseo\/plugin\/client\/ui)$/ },
        ({ path }) => ({ path, namespace: 'mock' }));
      builder.onLoad({ filter: /.*/, namespace: 'mock' }, ({ path }) => ({
        contents: 'module.exports = host.' + (/^react(\/|$)/.test(path) ? 'react' : 'native'),
      }));
      builder.onResolve({ filter: /^(@getpaseo\/plugin\/(client|server)|node:)/ },
        ({ path }) => { throw Error('Dependência fora da apresentação: ' + path); });
    },
  };
  const api = {};
  for (const url of entries) {
    const { outputFiles } = await build({
      entryPoints: [fileURLToPath(url)], bundle: true, write: false,
      format: 'cjs', platform: 'node', jsx: 'automatic', plugins: [mocks],
    });
    const mod = { exports: {} };
    new Function('module', 'exports', 'require', 'host', 'fetch', outputFiles[0].text)(
      mod, mod.exports, name => assert.fail('Importação externa: ' + name), host,
      () => assert.fail('Rede na apresentação'));
    Object.assign(api, mod.exports);
  }
  for (const key of ['Views', 'Flow', 'monitorTheme', 'layoutFor']) assert.equal(typeof api[key], 'function', key);
  return api;
}

const norm = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();
const flatStyle = style => Array.isArray(style) ? Object.assign({}, ...style.map(flatStyle)) : style || {};
const role = n => n.p.accessibilityRole ?? n.p.role;
const selected = n => n.p.accessibilityState?.selected ?? n.p['aria-selected'];
const enabled = n => !(n.p.disabled || n.p.accessibilityState?.disabled || n.p['aria-disabled']);
const label = n => norm(n.p.accessibilityLabel || n.p['aria-label'] || n.p.label || n.text);
const buttons = ui => ui.nodes.filter(n => typeof n.p.onPress === 'function' && enabled(n));
function button(ui, pattern) {
  const found = buttons(ui).find(n => pattern.test(label(n)));
  assert.ok(found, 'Controle acessível ausente: ' + pattern);
  return found;
}
function press(n) {
  assert.ok(enabled(n) && label(n), 'Controle disponível e nomeado');
  n.p.onPress({ nativeEvent: {}, preventDefault() {}, stopPropagation() {} });
}
function expectText(ui, ...patterns) {
  for (const pattern of patterns) assert.match(ui.text, pattern);
}
function keyDown(start, key) {
  const event = { key, nativeEvent: { key }, preventDefault() {}, stopPropagation() {} };
  for (let n = start; n; n = n.parent) {
    const handler = n.p.onKeyDown ?? n.p.onKeyPress;
    if (handler) return handler(event);
  }
  assert.fail('Sem navegação de teclado para ' + key);
}

// Hooks locais por caminho e por montagem. renderItem é o do produto, inclusive
// nas listas longas. Materializar todos os itens aqui não prova virtualização no host.
function simulator() {
  let slots, index, effects, dirty, width, fontScale, focused, nextId = 0;
  const mounted = new Set();
  const jsx = (type, props, key) => ({ type, props: props ?? {}, key });
  const slot = init => slots[index++] ??= init();
  const useState = init => {
    const cell = slot(() => ({ value: typeof init === 'function' ? init() : init }));
    return [cell.value, update => {
      const next = typeof update === 'function' ? update(cell.value) : update;
      if (!Object.is(next, cell.value)) dirty = true;
      cell.value = next;
    }];
  };
  const effect = (fn, deps) => {
    const cell = slot(() => ({}));
    if (!deps || !cell.deps || deps.length !== cell.deps.length || deps.some((d, i) => !Object.is(d, cell.deps[i]))) {
      cell.deps = deps;
      effects.push(() => { cell.cleanup?.(); cell.cleanup = fn(); });
    }
  };
  const react = {
    jsx, jsxs: jsx, Fragment: 'Fragment', memo: fn => fn, forwardRef: fn => p => fn(p, p.ref),
    createElement: (type, props, ...children) => jsx(type, { ...props, children }),
    useState, useRef: current => slot(() => ({ current })), useMemo: fn => fn(),
    useCallback: fn => fn, useEffect: effect, useLayoutEffect: effect,
    useId: () => slot(() => 'id-' + ++nextId),
  };
  const dims = () => ({ width, height: 820, scale: 1, fontScale });
  const subscription = () => ({ remove() {} });
  const native = {
    ...Object.fromEntries('View Text Pressable TouchableOpacity TouchableHighlight ScrollView FlatList SectionList VirtualizedList TextInput Modal ActivityIndicator SafeAreaView Icon ProviderIcon ProjectIcon Loading Switch'.split(' ').map(k => [k, k])),
    StyleSheet: { create: styles => styles, flatten: flatStyle, hairlineWidth: 1 },
    useWindowDimensions: dims, Dimensions: { get: dims }, PixelRatio: { getFontScale: () => fontScale },
    Platform: { OS: 'web', select: options => options.web ?? options.default },
    AccessibilityInfo: { isReduceMotionEnabled: async () => true, addEventListener: subscription,
      setAccessibilityFocus: ref => ref?.focus(), announceForAccessibility() {} },
    BackHandler: { addEventListener: subscription }, findNodeHandle: ref => ref,
  };
  function mount(Component, props, w = 1440, scale = 1) {
    const memory = new Map();
    const ui = { nodes: [], text: '', get focused() { return focused; }, render, close };
    mounted.add(close);
    focused = null;
    function close() {
      for (const cells of memory.values()) for (const cell of cells) cell.cleanup?.();
      memory.clear();
      mounted.delete(close);
    }
    function walk(el, path, parent) {
      if (el == null || typeof el === 'boolean') return '';
      if (Array.isArray(el)) return el.map((item, i) => walk(item, path + '.' + i, parent)).join(' ');
      if (typeof el !== 'object') return String(el);
      const { type, props: p } = el;
      if (typeof type === 'function') {
        const id = path + ':' + type.name;
        if (!memory.has(id)) memory.set(id, []);
        slots = memory.get(id);
        index = 0;
        return walk(type(p), id, parent);
      }
      assert.ok(typeof type === 'string' && /^[A-Z]/.test(type), 'Somente componentes nativos: ' + String(type));
      assert.ok(!/^(HtmlFrame|WebView|DocumentFrame)$/.test(type));
      if (p.visible === false || flatStyle(p.style).display === 'none') return '';
      const n = { type, p, parent, path };
      ui.nodes.push(n);
      const ref = { focus() { focused = n; }, scrollTo() {}, scrollToIndex() {}, scrollToOffset() {} };
      if (typeof p.ref === 'function') p.ref(ref);
      else if (p.ref) p.ref.current = ref;
      const state = { pressed: false, focused: focused?.path === path, hovered: false };
      n.style = flatStyle(typeof p.style === 'function' ? p.style(state) : p.style);
      let children = typeof p.children === 'function' ? p.children(state) : p.children;
      if (/^(Flat|Section|Virtualized)List$/.test(type)) {
        const data = p.sections?.flatMap(s => s.data) ?? p.data;
        const part = x => typeof x === 'function' ? jsx(x) : x;
        children = [part(p.ListHeaderComponent), data.length ? data.map((item, index) =>
          p.renderItem({ item, index, separators: {} })) : part(p.ListEmptyComponent), part(p.ListFooterComponent)];
      }
      n.text = norm(walk(children, path + '/', n));
      return n.text;
    }
    function render(patch = {}, newWidth = w, newScale = scale) {
      props = { ...props, ...patch };
      width = w = newWidth;
      fontScale = scale = newScale;
      for (let rounds = 0; ; rounds++) {
        assert.ok(rounds < 10, 'Renderização não estabilizou');
        dirty = false;
        effects = [];
        ui.nodes = [];
        ui.text = norm(walk(jsx(Component, props), 'root', null));
        effects.forEach(fn => fn());
        if (!dirty) return ui;
      }
    }
    return render();
  }
  return { react, native, mount, close() { for (const close of mounted) close(); } };
}

const themes = [false, true].map(dark => ({ colors: {
  surface0: dark ? '#101010' : '#ffffff', surface1: dark ? '#181818' : '#f6f6f6',
  surface2: dark ? '#212121' : '#eeeeee', border: dark ? '#aaaaaa' : '#444444',
  foreground: dark ? '#fcfcfc' : '#111111', foregroundMuted: dark ? '#dddddd' : '#333333',
  accent: dark ? '#8accff' : '#004082', accentForeground: dark ? '#000000' : '#ffffff',
  statusSuccess: dark ? '#80ffae' : '#005429', statusWarning: dark ? '#ffdb40' : '#684000',
  statusDanger: dark ? '#ffb2b2' : '#8a1414',
} }));
const ref = n => Buffer.alloc(32, n).toString('base64url');
const target = { project: ref(1), run: ref(2), edition: ref(3) };
const at = m => new Date(Date.UTC(2026, 11, 27, 14, m)).toISOString();
const point = (generation, position = 0) => ({ generation, position });
const selection = point(9, 3), integration = point(24, 4);
const action = { verb: 'next', role: 'coordinator', slice: null, reason: null, point: null };
const summary = { alias: 'D8', kind: 'real', opened: at(0), phase: 'implementation',
  outcome: 'open', group: 'normal', impact: 1, waitingSince: null, next: action, reasons: [], coverage: 'full' };
const projectName = 'Estaleiro de ferramentas e componentes compartilhados';
const row = { projectName, target, summary, at: at(17), generation: 17 };

function graph() {
  const slice = (key, dependsOn, state, impact, jobs) => ({
    key, dependsOn, state, impact, jobs, reason: state === 'waiting' ? 'dependency' : null,
    stages: ['RED', 'accept', 'GREEN', 'integration'], point: null,
  });
  const job = (key, slice, provider) => ({
    key, slice, stage: 'GREEN', role: 'developer', provider, attempt: 1, wave: 'W2',
    state: 'active', previous: null, reason: null, reserved: at(12), started: at(13), ended: null,
    proof: 'pending', point: point(13, key === 'J1' ? 0 : 1),
  });
  return {
    generation: 17, at: at(17), summary: structuredClone(summary),
    route: ['preparation', 'implementation', 'integration', 'review', 'validation', 'promotion', 'closed'],
    stages: ['GREEN'], capacity: 3, occupied: 2, active: 2, remaining: 11, integrated: 1, total: 4,
    waves: [{ key: 'W1', stage: 'GREEN', slices: ['A'], integrated: true, point: point(2) },
      { key: 'W2', stage: 'GREEN', slices: ['B', 'C'], integrated: false, point: selection }],
    slices: [slice('A', [], 'integrated', 3, []), slice('B', ['A'], 'active', 1, ['J1']),
      slice('C', ['A'], 'active', 1, ['J2']), slice('D', ['B', 'C'], 'waiting', 0, [])],
    jobs: [job('J1', 'B', 'codex'), job('J2', 'C', 'opencode')], gaps: [],
  };
}

function viewContext(api, host) {
  const { initialState, reduceMonitor, Views } = api;
  const live = (frame, estimate = null) => api.LiveSchema.parse({ frame, target,
    checkedAt: frame.at ?? at(60), estimate });
  const move = (state, patch) => reduceMonitor(state, { type: 'move', patch, push: true });
  const current = frame => {
    const s = reduceMonitor(initialState('host', 'space'), { type: 'context', host: 'host', workspace: 'space', target });
    return reduceMonitor(s, { type: 'receive', epoch: s.epoch, value: live(frame), now: 100 });
  };
  const base = current(graph());
  function view(state = base, options = {}, width = 1440, scale = 1) {
    const calls = [];
    const latest = state.latest?.frame;
    const rows = latest ? [{ ...row, summary: latest.summary, generation: latest.generation, at: latest.at }] : [];
    const props = { state, theme: themes[0], rows, detail: null, events: [], partial: false,
      error: null, busy: false, compact: false, now: 101, dispatch: intent => calls.push(intent), ...options };
    props.rows = props.rows.map(r => api.RowSchema.parse(r));
    props.events = props.events.map(e => api.FactSchema.parse(e));
    if (props.detail) props.detail = api.DetailSchema.parse(props.detail);
    const ui = host.mount(Views, props, width, scale);
    assert.deepEqual(calls, [], 'Ler uma tela não navega nem consome novidades');
    ui.intent = (gesture, type) => {
      const before = calls.length;
      if (typeof gesture === 'function') gesture();
      else press(button(ui, gesture));
      const matching = calls.slice(before).filter(c => c.type === type);
      assert.equal(matching.length, 1, 'Despacho único: ' + type + ' por ' + gesture);
      return matching[0];
    };
    ui.layout = (w, font) => {
      ui.render({}, w, font);
      const box = ui.nodes.find(n => n.p.onLayout);
      assert.ok(box, 'Mede largura útil do painel');
      box.p.onLayout({ nativeEvent: { layout: { width: w, height: 820, x: 0, y: 0 } } });
      ui.render();
    };
    return ui;
  }

  return { api, host, reduceMonitor, live, move, current, base, view };
}

function scenarios({ api, host, reduceMonitor, live, move, current, base, view }) {
  const { initialState, Flow, layoutFor, monitorTheme } = api;
  // C04, C19–21. Testar a árvore em cada combinação e repetir a junção
  // com uma aresta diferente para rejeitar diagramas fixos do protótipo.
  for (const theme of themes) {
    assert.deepEqual(monitorTheme(theme), { colors: theme.colors, gap: 8, target: 48, title: 22, body: 16, meta: 14 });
    for (const width of [320, 360, 390, 430, 699, 700, 768, 1024, 1099, 1100, 1440]) {
      for (const font of [1, 2]) {
        const layout = width / font < 700 ? 'compact' : width / font < 1100 ? 'medium' : 'wide';
        assert.equal(layoutFor(width, font, false), layout);
        assert.equal(layoutFor(width, font, true), 'compact');
        const ui = view(base, { theme }, width, font);
        ui.layout(width, font);
        expectText(ui, /estaleiro/, /\bd8\b/, /implementa/, /onda\s*2|\bw2\b/, /agora/);
        if (width === 320 && font === 2) {
          const title = ui.nodes.find(n => n.p.accessibilityRole === 'header' && /agora.*implementa/.test(n.text));
          assert.equal(title?.style.minWidth, 0, 'O título ampliado pode quebrar dentro do cartão');
          assert.equal(title?.style.maxWidth, '100%');
        }
        const tabs = ui.nodes.filter(n => role(n) === 'tab');
        for (const name of ['processo', 'agentes', 'tempo']) {
          const tab = tabs.find(n => label(n).includes(name));
          assert.ok(tab && enabled(tab), 'Aba ' + name);
          assert.equal(!!selected(tab), name === 'processo');
          assert.equal(tab.p['aria-selected'], name === 'processo');
          assert.equal(tab.p.tabIndex, name === 'processo' ? 0 : -1);
          assert.ok(Math.max(tab.style.minHeight ?? 0, Number(tab.style.height) || 0) >= 48, 'Alvo da aba');
        }
        assert.ok(ui.nodes.some(n => Object.values(n.style).includes(theme.colors.foreground)), 'Texto segue o tema');
        assert.ok(ui.nodes.every(n => n.p.allowFontScaling !== false));
        assert.doesNotMatch(ui.text, /simular|dados ficticios|undefined|nan\b|evento[s]? ficticio/);
        assert.ok(!Object.values(target).some(value => ui.text.includes(norm(value))));
        ui.close();

        const chosen = [];
        const flow = host.mount(Flow, { frame: live(graph()).frame, selected: 'D', layout, theme,
          compare: false, onSelect: key => chosen.push(key) }, width, font);
        const d = button(flow, /\bd\b/);
        assert.ok(selected(d) || /selecionad/.test(label(d)), 'D identificada como seleção atual');
        const relations = () => [flow.text, ...flow.nodes.map(n => norm(n.p.accessibilityLabel))].join(' ');
        assert.match(relations(), /\bd\b.{0,65}(?:depend|aguard|apos|preced|requer|esper).{0,35}\bb\b.{0,30}\bc\b|\bb\b.{0,15}\bc\b.{0,15}(?:→|libera|antes).{0,12}\bd\b/);
        if (layout === 'wide') {
          const lines = flow.nodes.map(n => n.style);
          for (const [side, edge] of [['width', 'Left'], ['height', 'Top']]) {
            assert.ok(lines.some(s => (s[side] > 0 && s[side] <= 4 && s.backgroundColor) ||
              s['border' + edge + 'Width'] > 0), 'Segmento ortogonal: ' + side);
          }
        }
        press(d);
        assert.deepEqual(chosen, ['D']);
        const alternate = graph();
        alternate.slices[3].dependsOn = ['C'];
        const original = relations();
        flow.render({ frame: live(alternate).frame });
        assert.notEqual(relations(), original, 'A junção é derivada do corte');
        flow.render({ compare: true });
        expectText(flow, /plano|planejad/, /realizad|executad|execucao/);
        assert.doesNotMatch(flow.text, /atraso de \d|prazo de \d/);
        flow.close();
      }
    }
  }
  assert.equal(layoutFor(699, 0.5, false), 'compact');
  const short = graph();
  short.route = ['implementation', 'integration', 'closed'];
  const brief = view(current(short));
  assert.doesNotMatch(brief.text, /promocao pendente|aguarda(?:ndo)? validacao/);
  const process = view();
  const agents = process.intent(/^agentes\b/, 'move');
  assert.equal(agents.patch.view, 'agents');
  assert.equal(agents.push, true);
  assert.equal(process.intent(/comparar/, 'move').patch.compare, true);
  process.intent(/todos os projetos/, 'all');
  const paused = reduceMonitor(base, process.intent(/pausar.*visual/, 'pause'));
  const next = graph();
  next.generation = 18;
  next.at = at(18);
  next.jobs[1].state = next.slices[2].state = 'completed';
  next.jobs[1].ended = at(18);
  next.active = next.occupied = 1;
  const frozen = reduceMonitor(paused, { type: 'receive', value: live(next), epoch: paused.epoch, now: 101 });
  const still = view(frozen);
  expectText(still, /pausad|congelad/, /nov[ao]|atualizac/);
  still.intent(/agora|retomar.*visual/, 'now');
  // Abas podem ativar ao mover o foco ou após Enter.
  const tabActions = [];
  const keyboard = view(base, { dispatch: e => tabActions.push(e) });
  const firstTab = button(keyboard, /^processo\b/);
  keyDown(firstTab, 'ArrowRight');
  keyboard.render();
  if (!tabActions.some(e => e.type === 'move' && e.patch.view === 'agents')) {
    assert.match(label(keyboard.focused ?? assert.fail('Foco não avançou')), /agentes/);
    keyDown(keyboard.focused, 'Enter');
  }
  assert.ok(tabActions.some(e => e.type === 'move' && e.patch.view === 'agents'));
  const narrow = view(base, { compact: true }, 1440);
  press(button(narrow, /fluxo completo/));
  narrow.render();
  expectText(narrow, /preparacao/, /revisao/, /validacao/, /promocao/);
  press(button(process, /legenda|entenda|significado/));
  process.render();
  expectText(process, /reserv/, /integr/, /aguard|esper/);

  // G. A atividade confirmada e a ocupação são contadores diferentes.
  const uncertain = graph();
  for (const [i, state] of ['reserved', 'reconciling'].entries()) {
    Object.assign(uncertain.jobs[i], { state, provider: null, started: null, point: point(12, i) });
    uncertain.slices[i + 1].state = state;
  }
  uncertain.active = 0;
  const pending = view(reduceMonitor(current(uncertain), agents));
  expectText(pending, /reserv/, /reconcil|incert/, /(?:ativ|execucao).{0,18}\b0\b|\b0\b.{0,18}(?:ativ|execucao)/,
    /(?:ocup|vaga).{0,20}\b2\b|\b2\b.{0,12}(?:ocup|vaga)/, /\b11\b/);
  assert.doesNotMatch(pending.text, /codex|opencode/);
  assert.ok(!buttons(pending).some(n => /abrir agente/.test(label(n))));
  const roster = view(reduceMonitor(base, agents));
  expectText(roster, /codex/, /opencode/, /desenvolv/);
  const inspection = roster.intent(/opencode|\bj2\b|\bfatia c\b/, 'inspect');
  assert.deepEqual(inspection, { type: 'inspect', slice: 'C', job: 'J2' });
  const origin = move(base, { view: 'agents', search: 'C', focus: 'J2', scroll: 81 });
  const selectedJob = move(origin, { slice: 'C', job: 'J2', detail: true });
  const timing = { spans: [], elapsedMs: null, unionMs: null, effortMs: null,
    longest: [], open: [], coverage: 'unknown', gaps: ['missing'] };
  const detail = { live: base.shown, timing, balance: null,
    impact: { predecessors: ['A'], successors: ['D'], missing: [], pending: ['D'] } };
  const inspector = view(selectedJob, { detail });
  for (const [w, scale] of [[1440, 1], [320, 2], [768, 1], [1440, 1]]) {
    inspector.layout(w, scale);
    expectText(inspector, /opencode/, /tentativa/, /desenvolv/, /depend|predecess/, /\bd\b/);
    inspector.intent(/abrir agente/, 'openAgent');
  }
  const closeButton = button(inspector, /voltar|fechar/);
  inspector.intent(() => keyDown(closeButton, 'Escape'), 'back');
  const back = inspector.intent(/voltar|fechar/, 'back');
  assert.deepEqual(reduceMonitor(selectedJob, back).location, origin.location);
  const blocked = graph();
  Object.assign(blocked.jobs[0], { state: 'proved', proof: 'passed', ended: at(16) });
  Object.assign(blocked.jobs[1], { state: 'failed', proof: 'failed', ended: at(17), reason: 'proof' });
  blocked.slices[1].state = 'proved';
  blocked.slices[2].state = 'failed';
  blocked.active = blocked.occupied = 0;
  const held = current(blocked);
  const impact = view(move(held, { slice: 'D', detail: true, view: 'impact' }), {
    detail: { ...detail, live: held.shown, impact: { predecessors: ['B', 'C'], successors: [],
      missing: ['B', 'C'], pending: [] } },
  });
  expectText(impact, /aguard|pendente|falt/, /aprov|passou|comprov|conferid/, /falh|reprov/);
  for (const slice of ['B', 'C']) {
    assert.equal(impact.intent(new RegExp('\\b' + slice.toLowerCase() + '\\b'), 'inspect').slice, slice);
  }
  for (const [verb, reason, role, text] of [['accept', 'review', 'reviewer', /revisor/],
    ['answer', 'requirement', 'owner', /responsavel/], ['promote', 'promotion', 'owner', /responsavel/]]) {
    const decision = graph();
    decision.jobs = [];
    decision.waves = [];
    decision.slices.forEach(s => { s.jobs = []; s.state = s.dependsOn.length ? 'waiting' : 'pending'; });
    decision.active = decision.occupied = decision.integrated = 0;
    decision.summary.phase = verb === 'promote' ? 'promotion' : verb === 'answer' ? 'preparation' : 'implementation';
    decision.stages = [verb === 'answer' ? 'requirements' : verb];
    if (verb === 'promote') {
      decision.slices.forEach(s => { s.state = 'integrated'; s.reason = null; });
      decision.integrated = decision.total;
    }
    if (verb === 'accept') decision.slices[1].state = 'redReview';
    decision.summary.next = { ...action, verb, reason, role, slice: verb === 'accept' ? 'B' : null };
    decision.summary.group = 'decision';
    decision.summary.reasons = [decision.summary.next];
    const ui = view(current(decision));
    expectText(ui, text, { accept: /aceit/, answer: /requisit|respond/, promote: /promov|promoc/ }[verb]);
    assert.ok(!buttons(ui).some(n => /^(aceitar|aprovar|promover|despachar|responder|executar)\b/.test(label(n))));
  }

  // C24–27. Fila, histórico e marca de leitura são operações distintas.
  const catalog = initialState('host', null);
  const rows = Array.from({ length: 20 }, (_, i) => ({
    ...row, projectName: ['Núcleo', 'Orla'][i] ?? 'Projeto ' + i,
    target: { ...target, project: ref(20 + i) },
    summary: { ...summary, alias: 'D' + (i + 1), group: ['blocked', 'decision'][i] ?? 'normal' },
  }));
  const review = { ...action, verb: 'accept', role: 'reviewer', reason: 'review', slice: 'B' };
  Object.assign(rows[1].summary, { next: review, reasons: [review, { ...review, slice: 'C' }] });
  rows[0].summary.next = { ...action, verb: 'blocked', reason: 'proof', slice: 'B' };
  const list = view(catalog, { rows, partial: true });
  expectText(list, /verificad|parcial/, /nucleo/, /orla/);
  assert.ok(list.text.indexOf('orla') < list.text.indexOf('nucleo'));
  assert.ok(list.nodes.some(n => /^(Flat|Section|Virtualized)List$/.test(n.type)));
  const attention = list.intent(/atencao/, 'move');
  assert.equal(attention.patch.attention, true);
  const filtered = view(reduceMonitor(catalog, attention), { rows, partial: true });
  expectText(filtered, /nucleo/, /orla/);
  assert.doesNotMatch(filtered.text, /projeto 19/);
  const field = filtered.nodes.find(n => n.type === 'TextInput' && n.p.onChangeText);
  assert.ok(field);
  const search = filtered.intent(() => field.p.onChangeText('nucleo'), 'move');
  assert.equal(search.patch.search, 'nucleo');
  const result = view(move(catalog, { search: 'nucleo', attention: true }), { rows, partial: true });
  expectText(result, /nucleo/);
  assert.doesNotMatch(result.text, /orla/);
  assert.deepEqual(result.intent(/nucleo|ver bloqueio/, 'choose').target, rows[0].target);
  list.intent(/mais|proxima pagina/, 'more');
  const empty = view(catalog, { rows: [] });
  expectText(empty, /nenhum|sem demanda|sem execu|sem projet|vazi/);
  const denial = view(catalog, { rows: [], error: 'DENIED' });
  expectText(denial, /acesso|permiss|autoriz/);
  assert.doesNotMatch(denial.text, /estaleiro|ao vivo/);
  const unknown = graph();
  unknown.slices[2].state = 'unknown';
  expectText(view(current(unknown)), /estado nao reconhecido/);

  const fact = (g, type, related = null) => ({ point: point(g), at: at(g), type,
    reason: 'proof', job: 'J1', slice: 'B', related });
  const events = [fact(18, 'failure'), fact(23, 'resolved', point(18))];
  const end = graph();
  Object.assign(end, { generation: 41, at: at(41), stages: [], occupied: 0, active: 0, integrated: 4 });
  Object.assign(end.summary, { phase: 'closed', outcome: 'delivered', group: 'closed',
    next: { ...action, verb: 'done', point: point(41) } });
  end.waves[1].integrated = true;
  end.waves.push({ key: 'W3', stage: 'GREEN', slices: ['D'], integrated: true, point: point(25) });
  end.jobs.forEach(j => Object.assign(j, { state: 'completed', ended: at(23), proof: 'passed' }));
  end.jobs.push({ ...end.jobs[0], key: 'J3', previous: 'J1', attempt: 2,
    reason: 'correction', reserved: at(19), started: at(20), point: point(20) });
  Object.assign(end.jobs[0], { state: 'failed', ended: at(18), proof: 'failed', reason: 'proof' });
  end.slices[1].jobs.push('J3');
  end.slices.forEach(s => Object.assign(s, { state: 'integrated', reason: null, impact: 0 }));
  const finished = current(end);
  // Dez páginas simuladas já autorizadas. Não há leitura, relógio de desempenho
  // nem suposição de que o host entregue 500 eventos em uma única resposta.
  const long = structuredClone(end);
  long.generation = 501;
  long.at = at(501);
  const history = move({ ...current(long), seen: 1 }, { view: 'changes' });
  const pages = Array.from({ length: 10 }, (_, page) => api.PageSchema.parse({
    target, through: 501, coverage: 'full', cursor: page === 9 ? null : ref(60 + page),
    events: Array.from({ length: 50 }, (_, i) => {
      const generation = 2 + 50 * page + i;
      return { type: 'unknown', point: point(generation), at: at(generation), reason: null,
        slice: null, job: null, related: null };
    }),
  }));
  const pendingHistory = view(move(base, { view: 'changes' }), { events: [fact(2, 'failure')] });
  expectText(pendingHistory, /fatia d depende (?:da fatia |de )?b/);
  expectText(view(move(base, { view: 'changes' }), { now: 20000 }), /desatualizad/);
  expectText(view(move({ ...base, mode: 'paused' }, { view: 'changes' })), /pausad/);
  const firstPage = view(history, { partial: true, events: pages[0].events });
  firstPage.intent(/mais|proxima pagina/, 'more');
  const allPages = view(history, { events: pages.flatMap(p => p.events) });
  assert.ok(allPages.nodes.some(n => /^(Flat|Section|Virtualized)List$/.test(n.type) &&
    (n.p.data?.length ?? n.p.sections?.flatMap(s => s.data).length) >= 50), 'Histórico virtualizado');
  const changed = move({ ...finished, seen: 17 }, { view: 'changes' });
  const changes = view(changed, { events });
  expectText(changes, /falha/, /resol|soluc/, /falha resolvida/, /falhas no intervalo/);
  assert.ok(changes.text.indexOf('falhas no intervalo') < changes.text.indexOf('marcar como visto'));
  assert.doesNotMatch(changes.text, /vagas ocupadas/);
  assert.deepEqual(changes.intent(/falha|abert/, 'jump').point, point(18));
  assert.deepEqual(changes.intent(/resol|soluc/, 'jump').point, point(23));
  assert.equal(changes.intent(/marcar.*vist/, 'seen').complete, true);
  const partial = view(changed, { events: events.slice(0, 1), partial: true });
  expectText(partial, /parcial|lacuna|incomplet/);
  assert.doesNotMatch(partial.text, /nada mudou|nenhuma mudanca|falha resolvida/);
  assert.ok(!buttons(partial).some(n => /marcar.*vist/.test(label(n))));
  expectText(view(move(finished, { view: 'changes' }), { events }), /historico/);

  // C10–12. Os dois trabalhos medidos no exemplo de sobreposição têm o
  // mesmo início e fim. A pausa humana tem seus próprios marcos.
  const span = (kind, a, b, slice = null, job = null) => ({
    kind, start: at(a), end: at(b), slice, job, from: point(a), to: point(b),
    ms: (b - a) * 60000, leftClipped: false, rightClipped: false, coverage: 'full',
  });
  const human = span('human', 10, 13);
  const overlap = graph();
  overlap.generation = 23;
  overlap.at = at(23);
  overlap.active = overlap.occupied = 0;
  overlap.jobs.forEach(j => Object.assign(j, { state: 'completed', ended: at(23) }));
  overlap.slices[1].state = overlap.slices[2].state = 'completed';
  const observed = current(overlap);
  const time = move(observed, { view: 'time' });
  const measured = { ...detail, live: observed.shown, impact: null, timing: {
    spans: [human, span('execution', 13, 23, 'B', 'J1'), span('execution', 13, 23, 'C', 'J2')],
    elapsedMs: 1380000, unionMs: 600000, effortMs: 1200000, longest: [human],
    open: [], coverage: 'full', gaps: [],
  } };
  const times = view(time, { detail: measured });
  expectText(times, /10\s*m|00:10/, /esforco/, /20\s*m|00:20/, /human/, /\b3\s*m|00:03/);
  const gantt = times.intent(/gantt/, 'move');
  assert.equal(gantt.patch.display, 'gantt');
  const bars = view(reduceMonitor(time, gantt), { detail: measured });
  expectText(bars, /10\s*m|00:10/, /\bb\b/, /\bc\b/);
  assert.equal(bars.intent(/lista/, 'move').patch.display, 'list');
  assert.equal(bars.intent(/hora/, 'move').patch.scale, 'hour');
  const filter = bars.intent(/(?:fatia|filtrar|filtro).{0,14}\bc\b|^c$/, 'move');
  assert.equal(filter.patch.filters.slice, 'C');
  const replay = reduceMonitor(finished, { type: 'replay', epoch: finished.epoch, value: base.shown });
  const historical = move(replay, { view: 'time', filters: { slice: 'C' } });
  const controls = view(historical);
  expectText(controls, /reproduc|replay|revendo|historico/, /\b17\b/);
  assert.doesNotMatch(controls.text, /entrega local registrada|recibo confirmado/);
  controls.intent(/anterior|retroced/, 'previous');
  controls.intent(/proxim|avancar|seguinte/, 'next');
  assert.equal(controls.intent(/velocidade|2[x×]/, 'rate').rate, 2);
  const playing = reduceMonitor(historical, controls.intent(/reproduzir|iniciar reproducao/, 'play'));
  view(playing).intent(/pausar(?!.*visual)|parar/, 'stop');
  controls.intent(/agora/, 'now');
  const forecast = live(graph(), { minMs: 420000, medianMs: 660000, maxMs: 1140000, count: 5 });
  const predictive = { ...base, latest: forecast, shown: forecast };
  expectText(view(predictive), /mediana/, /\b7\b/, /\b11\b/, /\b19\b/, /\b5\b/);
  const stale = view(predictive, { now: 15100 });
  expectText(stale, /defasad|desatualiz|sem confirm/);
  assert.doesNotMatch(stale.text, /mediana.{0,22}11/);

  // C29. O marco original da dependência precede a seleção. Os dois
  // botões da janela têm de apontar para as posições derivadas de W2.
  const window = { wave: 'W2', from: at(9), to: at(24), selected: selection, integrated: integration,
    coverage: 'full', gaps: [] };
  const dependency = { ...span('dependency', 9, 24, 'D'), from: point(3), to: integration,
    leftClipped: true, coverage: 'partial' };
  assert.equal(dependency.ms, 900000);
  const wave = { window, longest: [dependency, human], open: [], coverage: 'partial' };
  const balance = { waves: [wave], outcome: 'delivered', receipt: point(41), decisions: [point(13)],
    corrections: [{ before: 'J1', after: 'J3', reason: 'correction', point: point(19) }],
    longest: wave.longest, question: 'dependency', coverage: 'partial' };
  const report = { live: finished.shown, impact: null, balance, timing: {
    ...measured.timing, elapsedMs: 900000, spans: [dependency, human],
    unionMs: null, effortMs: null, longest: wave.longest, coverage: 'partial',
  } };
  const balanceView = move(finished, { view: 'balance' });
  const chooseWave = view(balanceView, { detail: report }).intent(/\bw2\b|onda\s*2/, 'move');
  assert.deepEqual(chooseWave.patch.window, { wave: 'W2' });
  assert.equal(chooseWave.push, true);
  const scoped = reduceMonitor(balanceView, chooseWave);
  const resultWave = view(scoped, { detail: report });
  expectText(resultWave, /depend/, /\bd\b/, /15\s*m|00:15/, /parcial/, /inicio.{0,30}(?:recort|trunc|anterior)|ja (?:aguard|esper)|comecou antes/,
    /human/, /\b3\s*m|00:03/, /correc/, /entrega|entregue/, /recibo/, /\?/);
  assert.doesNotMatch(resultWave.text, /(?:pausa|espera) humana\s*[:·-]?\s*15\s*m/);
  for (const [name, expected] of [[/selecao|selecionad|inicio da onda/, selection],
    [/integracao|integrada|fim da onda/, integration], [/recibo|ver entrega/, point(41)],
    [/decisao|aceite/, point(13)]]) {
    assert.deepEqual(resultWave.intent(name, 'jump').point, expected);
  }
  const original = resultWave.intent(/selecao/, 'jump');
  assert.equal(original.record, true);
  const evidence = { point: selection, type: 'phase', at: at(9), slice: 'D', reason: null, job: null, related: null };
  resultWave.render({ record: evidence });
  expectText(resultWave, /registro/, /fatia d/);
  assert.ok(resultWave.nodes.includes(resultWave.focused));
  const playRecord = resultWave.intent(/abrir quadro historico/, 'jump');
  assert.deepEqual(playRecord.point, selection);
  assert.equal(playRecord.record, undefined);
  const returning = view(scoped, { detail: report, record: evidence });
  returning.intent(/voltar a origem/, 'back');
  resultWave.render({ record: undefined, state: move({ ...scoped, mode: 'replay' }, { view: 'time', focus: 'time' }) });
  assert.match(label(resultWave.focused), /^tempo/);
  const clipped = structuredClone(report);
  for (const s of [clipped.timing.spans[0], clipped.timing.longest[0], clipped.balance.longest[0],
    clipped.balance.waves[0].longest[0]]) Object.assign(s, { rightClipped: true, to: point(25) });
  expectText(view(scoped, { detail: clipped }), /fim.{0,30}(?:recort|trunc|posterior)|duas bordas|continuou|amb[ao]s/);
  for (const reason of ['missing', 'clock']) {
    const gap = structuredClone(report);
    Object.assign(gap.balance.waves[0].window, { to: null, integrated: null, coverage: 'partial', gaps: [reason] });
    gap.balance.longest = gap.balance.waves[0].longest = [];
    gap.timing = { ...timing, coverage: 'partial', gaps: [reason] };
    const missing = view(scoped, { detail: gap });
    expectText(missing, /lacuna|indisponivel|incomplet|ausente|relogio|sem marco/);
    assert.doesNotMatch(missing.text, /15\s*m|00:15/);
  }
  const ongoing = structuredClone(report);
  const open = { ...dependency, end: null, to: null, rightClipped: false };
  ongoing.balance.waves[0].open = [open];
  ongoing.balance.longest = ongoing.balance.waves[0].longest = [human];
  ongoing.timing.spans = [human];
  ongoing.timing.open = [open];
  ongoing.timing.longest = [human];
  for (const display of ['list', 'gantt']) {
    const pending = view(move(finished, { view: 'time', display, filters: { slice: 'D' } }), { detail: ongoing });
    expectText(pending, /em curso/, /depend/, /fim em aberto/);
    assert.doesNotMatch(pending.text, /sem intervalos/);
    if (display === 'gantt') expectText(pending, /gantt .*utc/);
  }
  const openView = view(scoped, { detail: ongoing });
  expectText(openView, /em curso|abert|andamento/, /human/);
  assert.doesNotMatch(openView.text, /maior espera (fechada|concluida).{0,20}15\s*m/);
  const unexplained = structuredClone(report);
  unexplained.balance.corrections[0].reason = null;
  expectText(view(scoped, { detail: unexplained }), /desconhecid|sem causa|nao (?:informad|comprovad|demonstrad)/);
  const adverse = structuredClone(report);
  Object.assign(adverse.live.frame.summary, { outcome: 'adverse', next: { ...action, verb: 'blocked' } });
  Object.assign(adverse.balance, { outcome: 'adverse', receipt: null });
  const failed = view(move(current(adverse.live.frame), scoped.location), { detail: adverse });
  expectText(failed, /advers|sem entrega|interrompid|insucesso/);
  assert.doesNotMatch(failed.text, /entrega local (registrada|confirmada)|recibo confirmado|entregue com sucesso/);
}

function replayLimit({ reduceMonitor, live, move, current, view }) {
  // C11. A ponta pode ter avançado antes de o controlador restaurar o corte.
  const tip = move(current({ ...graph(), generation: 111, at: at(111) }), { view: 'time' });
  const position = generation => reduceMonitor(tip, { type: 'replay', epoch: tip.epoch,
    value: live({ ...graph(), generation, at: at(generation) }) });
  for (const width of [360, 1440]) {
    const player = view(position(50), {}, width);
    expectText(player, /reproducao\s*·\s*50 de 111\b/);
    player.render({ replayThrough: 101 });
    expectText(player, /reproducao\s*·\s*50 de 101\b/);
    player.intent(/^proximo$/, 'next');
    player.intent(/^reproduzir$/, 'play');
    player.render({ state: position(101) });
    expectText(player, /reproducao\s*·\s*101 de 101\b/);
    for (const name of ['proximo', 'reproduzir']) {
      const control = player.nodes.find(n => role(n) === 'button' && label(n) === name);
      assert.ok(control && !enabled(control), name + ' desabilitado no limite em ' + width);
    }
    player.intent(/^anterior$/, 'previous');
    player.intent(/^voltar ao agora$/, 'now');
    player.close();
  }
}

async function withViews(scenario) {
  const host = simulator();
  try { scenario(viewContext(await load(host), host)); } finally { host.close(); }
}

test('Apresenta fluxo nativo adaptável e acessível com detalhes, histórico, agentes e relações textuais', () => withViews(scenarios));

test('Coordenação aparece por geração no catálogo, agora, agentes e histórico sem simular entregas',
  () => withViews(({ api, move, current, view, live, reduceMonitor }) => {
    const publicEvent = { stage: 'deployment', role: 'operator', status: 'running', generation: 17 };
    const coordinated = (coordination, group = 'normal') => ({
      ...graph(), generation: coordination.generation, at: at(coordination.generation),
      summary: { ...summary, phase: 'preparation', coordination, group, impact: 0 },
      jobs: [], waves: [], active: 0, occupied: 0, integrated: 0, total: 1,
      slices: [{ ...graph().slices[0], state: 'ready' }],
    });
    const frame = coordinated(publicEvent);
    assert.ok(api.FrameSchema.safeParse(frame).success, 'quadro com coordenação pública válida');
    assert.ok(api.FrameSchema.safeParse({ ...frame, generation: 18 }).success, 'vínculo preserva a geração do registro');
    assert.ok(api.RowSchema.safeParse({ ...row, summary: frame.summary, generation: 18 }).success);
    const now = current(frame);
    for (const patch of [{ key: 'privado' }, { role: 'desconhecido' }, { generation: 18 }]) {
      const invalid = { ...frame.summary, coordination: { ...publicEvent, ...patch } };
      assert.equal(api.FrameSchema.safeParse({ ...frame, summary: invalid }).success, false);
      assert.equal(api.RowSchema.safeParse({ ...row, summary: invalid }).success, false);
    }
    for (const tab of ['catalog', 'process', 'agents', 'changes']) {
      const ui = view(move(now, { view: tab, search: 'operador' }), {}, tab === 'agents' ? 1440 : 320, 2);
      expectText(ui, /implantacao/, /operador/, /em andamento/, /coordenacao/);
      assert.doesNotMatch(ui.text, /preparacao|proxima etapa disponivel|promocao|abrir agente/);
      ui.close();
    }
    const earlier = coordinated({ stage: 'review', role: 'reviewer', status: 'waiting', generation: 16 }, 'blocked');
    const replay = reduceMonitor(now, { type: 'replay', epoch: now.epoch, value: live(earlier) });
    const history = view(move(replay, { view: 'time' }));
    expectText(history, /reproducao historica/, /revisao/, /revisor/, /aguardando/);
    assert.doesNotMatch(history.text, /implantacao|operador/);
    const closed = view(current(coordinated({ ...publicEvent, stage: 'closure', status: 'passed' }, 'closed')));
    expectText(closed, /encerrada/);
    assert.doesNotMatch(closed.text, /entrega local registrada|balanco|promocao/);
  }));

test('Conserva novidades e o limite de replay durante a retomada e recupera o canal após erro transitório', () => withViews(replayLimit));

test('Mostra a confirmação do catálogo, sua defasagem e o número de leituras indisponíveis nos dois layouts', async () => {
  const host = simulator();
  const { Views, initialState, RowSchema, stamp } = await load(host);
  const checked = '2026-12-28T09:42:31.000Z';
  const renewed = '2026-12-28T09:43:07.000Z';
  const stale = /desatualiz|defasad/;
  try {
    for (const theme of themes) for (const width of [360, 1440]) for (const workspace of ['space', null]) {
      const unavailable = workspace ? 3 : 7;
      const count = new RegExp('\\b' + unavailable + '\\s+(?:leituras? )?indisponiveis|indisponiveis\\s*[:·-]?\\s*' + unavailable + '\\b');
      const ui = host.mount(Views, {
        state: initialState('host', workspace), theme, rows: [RowSchema.parse(row)], detail: null,
        events: [], partial: false, error: null, busy: false, compact: false, now: 100,
        dispatch: () => assert.fail('Exibir o catálogo não deve navegar'),
      }, width);
      function readable(pattern) {
        const line = ui.nodes.find(n => n.type === 'Text' && pattern.test(n.text));
        assert.ok(line, 'Texto ausente no catálogo: ' + pattern);
        assert.match(label(line), pattern);
        assert.notEqual(line.p.allowFontScaling, false);
        assert.ok(Object.values(theme.colors).includes(line.style.color), 'Texto segue o tema');
        for (let n = line; n; n = n.parent) {
          assert.ok(!n.p.accessibilityElementsHidden && !n.p['aria-hidden'] &&
            n.p.importantForAccessibility !== 'no-hide-descendants');
        }
      }

      assert.doesNotMatch(ui.text, /indisponiv|desatualiz|defasad|undefined|nan\b/);
      ui.render({ catalogCheckedAt: checked, catalogStale: false, catalogUnavailable: unavailable });
      readable(new RegExp(norm(stamp(checked))));
      expectText(ui, /confirm|confer/, /estaleiro/, /\bd8\b/);
      readable(count);
      assert.doesNotMatch(ui.text, stale);
      ui.render({ partial: true, catalogMore: true });
      button(ui, /carregar mais/);
      ui.render({ catalogMore: false });
      assert.doesNotMatch(ui.text, /carregar mais/);
      readable(count);

      ui.render({ catalogStale: true, now: 15100 });
      readable(stale);
      readable(count);
      expectText(ui, new RegExp(norm(stamp(checked))), /estaleiro/, /\bd8\b/, /geracao 17/);
      button(ui, /atualizar lista/);
      button(ui, /ver demanda/);

      ui.render({ catalogCheckedAt: renewed, catalogStale: false, catalogUnavailable: 0, now: 16100 });
      readable(new RegExp(norm(stamp(renewed))));
      assert.doesNotMatch(ui.text, /indisponiv|desatualiz|defasad|09:42:31/);
      ui.close();
    }
  } finally { host.close(); }
});

test('A retomada permite mudar de aba sem revelar a ponta antes da confirmação',
  () => withViews(({ move, current, view }) => {
    const tip = move(current({ ...graph(), generation: 111, at: at(111) }), { view: 'time' });
    for (const width of [360, 1440]) {
      const ui = view({ ...tip, mode: 'replay', shown: null }, { busy: true, replayThrough: 101 }, width);
      assert.doesNotMatch(ui.text, /111/);
      const tabs = ui.nodes.filter(n => role(n) === 'tab');
      assert.equal(tabs.length, 3, 'As três abas permanecem acessíveis sem a ponta');
      const agents = tabs.find(t => label(t).includes('agentes'));
      const call = ui.intent(() => keyDown(tabs[0], 'ArrowRight'), 'move');
      assert.equal(call.patch.view, 'agents');
      assert.equal(ui.focused, agents);
      agents.p.onFocus();
      const selected = move(tip, call.patch);
      ui.render({ state: { ...selected, mode: 'replay', shown: null } });
      ui.render({ state: { ...selected, mode: 'replay' }, busy: false });
      assert.ok(ui.nodes.includes(ui.focused), 'A aba com foco deve pertencer ao quadro confirmado');
      assert.match(label(ui.focused), /agentes/);
      ui.close();
    }
  }));
