import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const plugin = new URL('../plugins/fabrica-config/', import.meta.url);
const fromPlugin = createRequire(new URL('package.json', plugin));
const assignments = ['draft', 'requirements', 'architecture', 'RED', 'GREEN',
  'review-technical', 'review-requirements', 'validate'];

function fixture(project, revision = 'r1', patch = {}) {
  const target = { adapter: 'paseo', provider: 'nuvem', model: 'teste', authority: 'lab',
    mode: 'teste', service: 'local', qualityClass: 3, allowedData: ['synthetic'] };
  const targets = ['medium', 'high', 'xhigh'].map(effort => ({ ...target, effort, id: 't-' + effort }));
  const profile = allowedTargets => ({ strategy: 'balanced', restrictions: { allowedTargets } });
  const base = { targets, restrictions: { capacity: 8 }, autonomy: 'manual',
    parallelism: { default: 3, workspace: 'shared', mode: 'adaptive', increaseAfter: 2, decreaseFactor: 0.5 },
    profiles: { low: profile(['t-medium', 't-high']), high: profile(['t-high']) },
    optimization: { mode: 'observe' }, sizing: { tiers: [{ upTo: 15, limit: 40 }] } };
  const config = { ...base, ...patch, parallelism: { ...base.parallelism, ...patch.parallelism } };
  const risk = key => ({ ceiling: 8, initialCapacity: config.parallelism.default,
    eligibility: assignments.map(assignment => ({ assignment, targets: config.profiles[key].restrictions.allowedTargets })) });
  return { project, host: 'laboratório', revision, base, config, patch, warnings: [], impacts: [],
    expansions: [], worktree: false, risks: { low: risk('low'), high: risk('high') } };
}

// React e o editor são reais. Substituir apenas as fronteiras visuais e as respostas do host.
async function render(t, overrides = {}, nativeModal = false) {
  const entry = new URL('index.client.tsx', plugin);
  assert.ok(existsSync(entry), 'Falta a contribuição independente de configuração do projeto');
  const React = fromPlugin('react');
  const Renderer = fromPlugin('react-test-renderer');
  const { act } = React;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.IS_REACT_NATIVE_TEST_ENVIRONMENT = true;
  const calls = [], opened = [], buttons = new Map(), timers = new Set();
  const control = { current: { ...fixture('Aurora'), sessionId: 'conta-1' }, visible: true };
  const results = {
    configRead: ({ ifRevision }) => ifRevision === control.current.revision ? { unchanged: true, sessionId: control.current.sessionId } : control.current,
    configPreview: ({ patch }) => ({ ...fixture(control.current.project, 'r1', patch), previewId: 'prévia-1' }),
    configApply: () => (control.current = fixture('Aurora', 'r2', { parallelism: { default: 2 } })),
    configOptions: () => ({ targets: control.current.base.targets }),
    ...overrides,
  };
  const actions = new Map();
  const api = {
    useWorkspaceLayout: () => control.visible,
    useRpc: name => {
      if (!actions.has(name)) actions.set(name, async input => {
        calls.push({ name, input });
        assert.ok(results[name], String(name));
        const data = await results[name](input, control);
        return data?.ok === false ? data : { ok: true, data: { ...data, sessionId: control.current.sessionId ?? 'conta-1' } };
      });
      return actions.get(name);
    },
  };
  const backHandlers = new Set();
  const native = {
    StatusBar: { currentHeight: 36 }, Modal: nativeModal ? 'NativeModal' : undefined,
    BackHandler: { addEventListener(event, fn) {
      assert.equal(event, 'hardwareBackPress');
      backHandlers.add(fn);
      return { remove: () => backHandlers.delete(fn) };
    } },
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    Platform: { OS: 'android' }, useWindowDimensions: () => ({ width: 360, height: 720, fontScale: 1 }),
    View: 'View', ScrollView: 'ScrollView', Pressable: 'Pressable', Text: 'Text', TextInput: 'TextInput',
    KeyboardAvoidingView: 'KeyboardAvoidingView', Keyboard: { dismiss() {} },
    AccessibilityInfo: nativeModal ? {
      sendAccessibilityEvent(node, event) {
        assert.equal(event, 'viewHoverEnter');
        control.readerFocus = node.label;
      },
    } : undefined,
  };
  // No Android a raiz da folha não herda o contexto React do painel.
  function Portal({ children }) {
    return React.createElement(module.exports.Theme.Provider, { value: null }, children);
  }
  const ui = { Icon: 'Icon', ScrollView: 'ScrollView', Modal: Object.assign(
    ({ open, children }) => open ? children : null, { Content: Portal }) };
  const { outputFiles } = await fromPlugin('esbuild').build({
    stdin: { resolveDir: fileURLToPath(plugin), contents:
      "export { default } from './index.client.tsx'; export { Theme } from './client/ui.tsx'" },
    bundle: true, write: false, platform: 'node', format: 'cjs',
    jsx: 'automatic', external: ['react', 'react-native', '@getpaseo/plugin', '*shared/contract'],
  });
  const module = { exports: {} };
  const deadlines = new Map();
  new Function('module', 'exports', 'require', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', outputFiles[0].text)(
    module, module.exports, key => {
      if (key.endsWith('shared/contract')) return new Proxy({}, { get: (_, name) => name });
      if (key === '@getpaseo/plugin/client') return api;
      if (key === '@getpaseo/plugin/client/ui') return ui;
      if (key === 'react-native') return native;
      assert.match(key, /^react(\/|$)/);
      return fromPlugin(key);
    }, (fn, delay) => { assert.equal(delay, 2000); timers.add(fn); return fn; }, fn => timers.delete(fn),
    (fn, delay) => {
      if (delay < 8000) return setTimeout(fn, delay);
      deadlines.set(fn, delay);
      return fn;
    }, id => { if (!deadlines.delete(id)) clearTimeout(id); });
  const workspaceLayout = id => ({ open(request) { opened.push([id, request.panelId]); } });
  const stop = module.exports.default({
    workspaceLayout, paseo: { workspaces: { list: async () => ({
      entries: [{ id: 'A' }, { id: 'B' }], pageInfo: { hasMore: false },
      subscription: { subscribe(events) { control.events = events; return () => {}; }, async release() {} },
    }) } },
    addWorkspacePanel(panel) { control.panel = panel; return () => {}; },
    addCommandCenterItem(command) { control.command = command; return () => {}; },
    addHeaderButton({ workspaceId, button }) {
      buttons.set(workspaceId, button.behavior.onPress);
      return { remove: () => buttons.delete(workspaceId) };
    },
  });
  let tree;
  const props = { workspaceId: 'A', host: { id: 'lab' }, tab: { id: 'aba' },
    theme: { colors: {} }, layout: { compact: true, platform: 'android' } };
  const update = async changes => act(async () => {
    const element = React.createElement(control.panel.Component, Object.assign(props, changes));
    if (tree) tree.update(element);
    else tree = Renderer.create(element, { createNodeMock({ type, props }) {
      if (type === 'Pressable' || type === 'TextInput') return {
        label: props.accessibilityLabel,
        focus() { control.focused = props.accessibilityLabel; },
      };
      return null;
    } });
  });
  t.after(async () => {
    await act(async () => tree?.unmount());
    await stop();
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
    delete globalThis.IS_REACT_NATIVE_TEST_ENVIRONMENT;
    assert.equal(timers.size, 0);
    assert.equal(deadlines.size, 0);
    assert.equal(backHandlers.size, 0);
  });
  await update({});
  const activeWindow = () => nativeModal ? tree.root.findAllByType('NativeModal').filter(n => n.props.visible).at(-1) : undefined;
  function visible(node) {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (parent.props.style?.display === 'none' && parent.props.importantForAccessibility === 'no-hide-descendants') return false;
    }
    return true;
  }
  const find = (type, label) => (activeWindow() ?? tree.root).findAllByType(type).find(n =>
    visible(n) && n.props.accessibilityLabel === label && !n.props.disabled && !n.props.accessibilityState?.disabled);
  function get(type, label) {
    const node = find(type, label);
    assert.ok(node, label + ' ausente ou desabilitado');
    return node.props;
  }
  const press = label => get('Pressable', label).onPress;
  return { calls, control, activeWindow, opened, buttons, workspaceLayout, timers, update, find: (type, name) => find(type, name)?.props.accessibilityLabel, get, press,
    tick: () => act(async () => { for (const fn of timers) await fn(); }),
    deadlines,
    elapse: delay => act(async () => {
      const entry = [...deadlines].find(([,ms]) => ms === delay);
      assert.ok(entry, 'Falta temporizador de ' + delay + ' ms');
      deadlines.delete(entry[0]);
      entry[0]();
    }),
    back: () => act(async () => {
      if (nativeModal) activeWindow().props.onRequestClose();
      else assert.equal([...backHandlers].at(-1)?.(), true);
    }),
    tap: label => act(async () => { await press(label)(); }),
    change: (label, value) => act(async () => { get('TextInput', label).onChangeText(value); }),
    double: fn => act(async () => { await Promise.all([fn(), fn()]); }),
    text: () => (activeWindow() ?? tree.root).findAllByType('Text').filter(visible).map(n => n.children.join('')).join(' ') };
}

test('C04/C21 painel, comando e cabeçalho conservam o workspace e descartam ações removidas', async t => {
  const { control, opened, buttons, workspaceLayout } = await render(t);
  assert.equal(control.panel.id, 'projeto');
  assert.equal(control.command.title, 'Configurar Fábrica neste projeto');
  assert.equal(control.command.context, 'workspace');
  for (let i = 0; i < 20; i++) {
    const id = i % 2 ? 'A' : 'B';
    buttons.get(id)();
    control.command.onSelect({ workspaceLayout: workspaceLayout(id), workspace: { id } });
    assert.deepEqual(opened.splice(0), [[id, 'projeto'], [id, 'projeto']]);
  }
  const stale = buttons.get('A');
  await fromPlugin('react').act(async () => control.events.snapshot({ entries: [{ id: 'B' }], pageInfo: {} }));
  stale();
  assert.deepEqual(opened, []);
});

test('C02/C05/C17 revisão conserva o rascunho e só o duplo toque de confirmação grava uma vez', async t => {
  const panel = await render(t);
  const { calls, tap, get, press } = panel;
  assert.equal(get('TextInput', 'Vagas iniciais').value, '3');
  await tap('Diminuir Vagas iniciais');
  await tap('Revisar 1 alteração');
  assert.equal(calls.filter(c => c.name === 'configApply').length, 0);
  assert.deepEqual(calls.find(c => c.name === 'configPreview').input.patch, { parallelism: { default: 2 } });
  await tap('Voltar e editar');
  assert.equal(get('TextInput', 'Vagas iniciais').value, '2');
  await tap('Revisar 1 alteração');
  await panel.double(press('Aplicar ao projeto Aurora'));
  const writes = calls.filter(c => c.name === 'configApply');
  assert.equal(writes.length, 1);
  assert.deepEqual({ ...writes[0].input, operationId: 'id' },
    { workspaceId: 'A', revision: 'r1', previewId: 'prévia-1', operationId: 'id' });
  assert.match(writes[0].input.operationId, /^[a-f0-9-]{36}$/i);
  assert.equal(get('TextInput', 'Vagas iniciais').value, '2');
  assert.equal(panel.find('Pressable', 'Revisar 1 alteração'), undefined);
});

test('C18/C24 troca de revisão e perda de foco invalidam a prévia e nunca escrevem em B', async t => {
  const p = await render(t);
  await p.tap('Diminuir Vagas iniciais');
  await p.tap('Revisar 1 alteração');
  const apply = p.press('Aplicar ao projeto Aurora');
  assert.equal(p.timers.size, 1);
  p.control.current = { ...fixture('Aurora', 'r2', { autonomy: 'advance' }), sessionId: 'conta-1' };
  await p.tick();
  assert.match(p.text(), /outro dispositivo|conflito/i);
  await p.tap('Reaplicar minhas alterações');
  await p.tap('Revisar 1 alteração');
  const latest = p.calls.filter(c => c.name === 'configPreview').at(-1);
  assert.deepEqual(latest.input.patch, { autonomy: 'advance', parallelism: { default: 2 } });
  p.control.visible = false;
  await p.update({});
  assert.equal(p.timers.size, 0);
  p.control.current = fixture('Boreal');
  p.control.visible = true;
  await p.update({ workspaceId: 'B' });
  await p.double(apply);
  assert.equal(p.calls.some(c => c.name === 'configApply'), false);
  assert.doesNotMatch(p.text(), /Aurora/);
  assert.equal(p.get('TextInput', 'Vagas iniciais').value, '3');
});

test('C11/C33 busca por sinônimo abre campo avançado e preserva o ajuste anterior', async t => {
  const p = await render(t);
  await p.tap('Diminuir Vagas iniciais');
  await p.tap('Seções');
  await p.change('Buscar ajustes', 'saturação');
  await p.tap('Fator de redução');
  await p.change('Fator de redução', '0,4');
  await p.tap('Essencial');
  await p.tap('Revisar 2 alterações');
  const preview = p.calls.find(c => c.name === 'configPreview');
  assert.deepEqual(preview.input.patch, { parallelism: { default: 2, decreaseFactor: 0.4 } });
});

test('C04/C19 mesma revisão em outra conta elimina prévia, rascunho e referências à conta anterior', async t => {
  const p = await render(t);
  await p.tap('Diminuir Vagas iniciais');
  await p.tap('Revisar 1 alteração');
  const stale = p.press('Aplicar ao projeto Aurora');
  p.control.current = { ...fixture('Aurora'), sessionId: 'conta-2' };
  await p.tick();
  assert.equal(p.find('Pressable', 'Aplicar ao projeto Aurora'), undefined);
  assert.equal(p.get('TextInput', 'Vagas iniciais').value, '3');
  await p.double(stale);
  assert.equal(p.calls.some(call => call.name === 'configApply'), false);
});

test('C17 resposta perdida exige consulta pelo mesmo comprovante antes da releitura', async t => {
  const p = await render(t, {
    configApply(_, control) {
      control.current = { ...fixture('Aurora', 'r2', { parallelism: { default: 2 } }), sessionId: 'conta-1' };
      throw Error('network error');
    },
    configStatus: () => ({ applied: true }),
  });
  await p.tap('Diminuir Vagas iniciais');
  await p.tap('Revisar 1 alteração');
  await p.tap('Aplicar ao projeto Aurora');
  await p.tick();
  await p.tap('Consultar operação');
  const writes = p.calls.filter(c => c.name === 'configApply');
  assert.equal(writes.length, 1);
  assert.equal(p.calls.find(c => c.name === 'configStatus').input.operationId, writes[0].input.operationId);
  assert.equal(p.get('TextInput', 'Vagas iniciais').value, '2');
  assert.equal(p.find('Pressable', 'Revisar 1 alteração'), undefined);
});

test('C11/C32 modo estático oferece desligar a otimização e as duas mudanças seguem para revisão', async t => {
  const p = await render(t);
  await p.tap('Execução');
  await p.tap('Avançado');
  await p.tap('Paralelismo · Adaptativo');
  await p.tap('Estático');
  await p.tap('Revisar 2 alterações');
  assert.deepEqual(p.calls.find(c => c.name === 'configPreview').input.patch,
    { parallelism: { mode: 'static' }, optimization: { mode: 'off' } });
  await p.tap('Voltar e editar');
  await p.tap('Restaurar padrão da seção');
  assert.equal(p.get('TextInput', 'Vagas iniciais').value, '3');
  assert.equal(p.find('Pressable', 'Revisar 2 alterações'), undefined);
});

test('C06/C27/C35 alias local, preferência, filtro de dados e recuperação do legado', async t => {
  const legacy = fixture('Aurora');
  legacy.base.prefer = { target: 't-medium' };
  legacy.legacyPrefer = { target: 't-high' };
  const p = await render(t, { configRead: () => legacy });
  await p.tap('Modelos e dados');
  await p.tap('Avançado');
  await p.change('Apelido', 'modelo.rapido');
  await p.tap('Destino do apelido · Não informado');
  await p.tap('t-medium');
  await p.tap('Salvar no rascunho');
  await p.tap('Destino preferido · t-high');
  await p.tap('modelo.rapido');
  await p.tap('Classes de dados · Não informado');
  await p.tap('synthetic');
  await p.tap('Usar seleção');
  await p.tap('Revisar 3 alterações');
  const patch = () => p.calls.filter(call => call.name === 'configPreview').at(-1).input.patch;
  assert.deepEqual(patch(), { aliases: { 'modelo.rapido': 't-medium' }, prefer: { target: 'modelo.rapido' },
    restrictions: { allowedData: ['synthetic'] } });
  await p.tap('Voltar e editar');
  await p.tap('Usar padrão em Preferência do projeto');
  await p.tap('Revisar 3 alterações');
  assert.equal(patch().prefer, null);
  await p.tap('Voltar e editar');
  await p.tap('Voltar à preferência anterior');
  await p.tap('Revisar 2 alterações');
  assert.ok(!('prefer' in patch()));
});

test('C09 limite de política recusado não apaga rascunho. Revogação da conta apaga.', async t => {
  let revoked = false;
  const p = await render(t, {
    configPreview: () => ({ ok: false, error: 'PROJECT_RESTRICTION_DENIED' }),
    configRead: (_, control) => revoked ? { ok: false, error: 'DENIED' } : control.current,
  });
  await p.tap('Diminuir Vagas iniciais');
  await p.tap('Revisar 1 alteração');
  assert.equal(p.get('TextInput', 'Vagas iniciais').value, '2');
  revoked = true;
  await p.tick();
  assert.equal(p.find('TextInput', 'Vagas iniciais'), undefined);
  assert.doesNotMatch(p.text(), /Aurora/);
});

test('C37 o aviso de pasta movida não invalida a prévia de recuperação em cada consulta', async t => {
  const patch = { restrictions: { capacity: 4 }, autonomy: 'manual' };
  const p = await render(t, {
    configRead: () => ({ ok: false, error: 'PROJECT_BINDING_CHANGED' }),
    configRebind: () => ({ previous: 'Aurora', project: 'Boreal', revision: 'r2', previewId: 'prev',
      previousPatch: patch, nextPatch: patch, impacts: [], warnings: ['PROJECT_MOVED'] }),
  });
  await p.tap('Revisar vínculo');
  await p.tick();
  assert.match(p.text(), /Mantido.*Máximo de vagas.*4/);
  assert.match(p.text(), /Mantido.*Autonomia.*Manual/);
  assert.equal(p.calls.filter(c => c.name === 'configRebind').length, 1);
  await p.tap('Confirmar vínculo');
  const recovery = p.calls.filter(c => c.name === 'configRebind');
  assert.equal(recovery.length, 2);
  assert.equal(recovery[1].input.confirm, true);
  assert.equal(recovery[1].input.previewId, 'prev');
});

test('C15/C36 simula pelo ID de demanda oferecido pelo host e exibe a primeira onda sem envio', async t => {
  const p = await render(t, {
    configRead: () => ({ ...fixture('Aurora'), plans: ['pedido-7'] }),
    configPreview: () => ({ ...fixture('Aurora'), simulation: {
      sliceCount: 3, minimum: 12, limit: 16, firstWave: ['entrega-1', 'entrega-3'], initialCapacity: 2,
      ceiling: 3, risk: 'low', route: 'full', autonomy: 'manual', eligibility: [],
    } }),
  });
  await p.tap('Simular');
  await p.tap('Plano local · Sem plano');
  await p.tap('pedido-7');
  await p.tap('Simular no motor');
  assert.deepEqual(p.calls.find(c => c.name === 'configPreview').input.simulation, { runId: 'pedido-7' });
  assert.match(p.text(), /Primeira onda.*entrega-1.*entrega-3/);
  assert.equal(p.calls.some(c => c.name === 'configApply'), false);
});

for (const nativeModal of [true, false]) test(
  'C23/C36 Android exclui o fundo do teclado e TalkBack ' + (nativeModal ? 'com Modal nativo' : 'no painel do editor'),
  async t => {
    const p = await render(t, {}, nativeModal);
    await p.tap('Diminuir Vagas iniciais');
    await p.tap('Revisar 1 alteração');
    assert.equal(p.control.focused, 'Fechar Revisar alterações');
    if (nativeModal) {
      const frame = p.activeWindow().findAllByType('View')[0].props.style;
      assert.ok(frame.paddingTop >= 36 && frame.paddingBottom >= 48);
    }
    assert.equal(p.find('TextInput', 'Vagas iniciais'), undefined);
    assert.equal(p.find('Pressable', 'Descartar'), undefined);
    await p.back();
    await new Promise(resolve => setTimeout(resolve, nativeModal ? 200 : 0));
    assert.equal(p.control.focused, 'Revisar 1 alteração');
    if (nativeModal) assert.equal(p.control.readerFocus, 'Revisar 1 alteração');
    assert.equal(p.get('TextInput', 'Vagas iniciais').value, '2');
    await p.tap('Simular');
    await p.change('Fatias de trabalho', '7');
    await p.tap('Dados · synthetic');
    assert.ok(p.find('Pressable', 'synthetic'));
    assert.equal(p.find('TextInput', 'Fatias de trabalho'), undefined);
    assert.equal(p.find('Pressable', 'Revisar 1 alteração'), undefined);
    await p.back();
    assert.equal(p.get('TextInput', 'Fatias de trabalho').value, '7');
    await p.tap('Voltar');
    assert.equal(p.get('TextInput', 'Vagas iniciais').value, '2');
  });

test('C23/C36 ao fechar a folha, o foco retorna à ação que a abriu', async t => {
  const p = await render(t);
  await p.update({ layout: { platform: 'web', compact: true } });
  await p.tap('Diminuir Vagas iniciais');
  for (const [trigger, cancel] of [
    ['Revisar 1 alteração', 'Voltar e editar'], ['Descartar', 'Continuar editando'],
    ['Simular', 'Voltar'], ['Econômico', 'Cancelar'], ['Autonomia · Manual', 'Cancelar'],
  ]) {
    await p.tap(trigger);
    p.control.focused = undefined;
    await p.tap(cancel);
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(p.control.focused, trigger);
  }
  for (const [query, result, field] of [
    ['saturação', 'Fator de redução', 'Fator de redução'],
    ['alias', 'Apelidos locais', 'Apelido'],
    ['faixas', 'Faixas por tamanho', 'Última fatia da faixa 1'],
    ['modelo', 'Preferência do projeto', 'Destino preferido · Não informado'],
  ]) {
    await p.tap('Seções');
    await p.change('Buscar ajustes', query);
    await p.tap(result);
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(p.control.focused, field);
  }
});

test('C32 Equilibrado restaura a operação sem retirar worktree, estratégia fixa ou limites', async t => {
  const patch = {
    parallelism: { workspace: 'worktree', default: 2 },
    profiles: { low: { strategy: 'fixed', defaultTarget: 't-high', fixedByAssignment: { draft: 't-medium' } } },
    restrictions: { capacity: 4 }, autonomy: 'manual',
  };
  const p = await render(t, {
    configRead: () => ({ ...fixture('Aurora'), patch, worktree: true }),
    configPreview: ({ patch }) => ({ ...fixture('Aurora'), patch, previewId: 'ticket' }),
  });
  await p.tap('Equilibrado');
  await p.tap('Usar no rascunho');
  await p.tap('Revisar 1 alteração');
  assert.deepEqual(p.calls.find(c => c.name === 'configPreview').input.patch,
    { ...patch, parallelism: { workspace: 'worktree' } });
});

test('C29 a comparação identifica as fontes e usa os resultados do motor por risco', async t => {
  const project = (initial) => {
    const state = fixture('Aurora', 'r1', { parallelism: { default: initial } });
    state.rootRestrictions = { capacity: 10 };
    state.risks.high = { initialCapacity: 2, ceiling: 2, eligibility: [] };
    return state;
  };
  const p = await render(t, {
    configRead: () => project(5),
    configPreview: ({ patch }) => ({ ...project(patch.parallelism.default), previewId: 'ticket' }),
  });
  await p.tap('Seções');
  await p.tap('Comparar padrão');
  assert.match(p.text(), /Pessoal · 8.*Raiz · 10/);
  assert.match(p.text(), /Limite obrigatório · 8/);
  assert.match(p.text(), /Solicitadas · 5.*Baixo risco · 5 de 8.*Alto risco · 2 de 2/);
  await p.tap('Editar Vagas iniciais');
  await p.tap('Diminuir Vagas iniciais');
  await p.tap('Seções');
  await p.tap('Comparar padrão');
  assert.match(p.text(), /Solicitadas · 4.*Baixo risco · 4 de 8.*Alto risco · 2 de 2/);
  assert.equal(p.find('Pressable', 'Aplicar ao projeto Aurora'), undefined);
});

test('C16/C30 a revisão limita a análise à pasta atual e alerta sobre worktrees vinculadas', async t => {
  const p = await render(t, {
    configPreview: () => ({ ...fixture('Aurora'), warnings: ['PROJECT_LINKED_SCOPE'], previewId: 'ticket' }),
  });
  await p.tap('Diminuir Vagas iniciais');
  await p.tap('Revisar 1 alteração');
  assert.match(p.text(), /pasta atual.*outras worktrees.*não foi verificado.*pode ser bloqueada/i);
  assert.doesNotMatch(p.text(), /Nenhuma demanda aberta identificada pelo motor/);
  assert.equal(p.calls.some(c => c.name === 'configApply'), false);
});

test('C26/C37 retirada mostra limites perdidos, valores seguintes e impacto antes de confirmar', async t => {
  const previousPatch = { restrictions: { capacity: 4 }, autonomy: 'manual' };
  const after = fixture('Aurora');
  after.base.autonomy = 'advance';
  const p = await render(t, {
    configRead: () => ({ ...fixture('Aurora'), patch: previousPatch }),
    configHistory: () => ({ history: [] }),
    configDetach: () => ({ previous: 'Aurora', project: 'Aurora', revision: 'r1', previewId: 'prev',
      previousPatch, nextPatch: {}, after, warnings: ['PROJECT_RESET', 'PROJECT_LINKED_SCOPE'],
      impacts: [{ runId: 'demanda-local', route: 'v3', veto: false, autonomy: 'advance' }] }),
  });
  await p.tap('Seções');
  await p.tap('Histórico');
  await p.tap('Revisar retirada do documento');
  assert.match(p.text(), /Removido.*Máximo de vagas.*4 → 8/);
  assert.match(p.text(), /Removido.*Autonomia.*Manual → Avançar/);
  assert.match(p.text(), /demanda-local.*Avançar/);
  assert.match(p.text(), /outras worktrees.*pode ser bloqueada/);
  await p.tap('Cancelar');
  assert.equal(p.calls.filter(c => c.name === 'configDetach').length, 1);
});

test('C17/C37 após revincular sem resposta, nova leitura não substitui consulta ao recibo', async t => {
  let moved = false;
  const p = await render(t, {
    configRead: () => moved ? fixture('Boreal') : { ok: false, error: 'RECOVERY_REQUIRED' },
    configRebind: ({ confirm }) => {
      if (confirm) { moved = true; throw Error('network error'); }
      return { previous: 'Aurora', project: 'Boreal', revision: 'r2', previewId: 'prev',
        retryOperationId: 'retomar-operacao', previousPatch: {}, nextPatch: {}, impacts: [], warnings: ['PROJECT_MOVED'] };
    },
    configStatus: () => ({ applied: true }),
  });
  await p.tap('Revisar vínculo');
  await p.tick();
  await p.tap('Confirmar vínculo');
  await p.tick();
  await p.tap('Consultar operação');
  const calls = p.calls.filter(c => c.name === 'configRebind');
  assert.equal(calls.length, 2);
  assert.equal(calls[1].input.operationId, 'retomar-operacao');
  assert.equal(p.calls.find(c => c.name === 'configStatus').input.operationId, calls[1].input.operationId);
  assert.match(p.text(), /Boreal/);
});

test('Catálogo C15 · falha ao confirmar aponta a preferência da atividade e mantém o rascunho', async t => {
  const patch = { profiles: { high: { preferByAssignment: { RED: 't-medium', GREEN: 't-high' } } } };
  const p = await render(t, {
    configHistory: ({ restore }) => restore === 3 ? { patch } : { history: [{ revision: 3, at: '2026-12-28', fields: ['profiles'] }] },
    configPreview: () => ({ ...fixture('Aurora'), patch, previewId: 'preview' }),
    configApply: () => ({ ok: false, error: 'CATALOG_CHANGED', invalidTarget: 't-high' }),
  });
  await p.tap('Seções');
  await p.tap('Histórico');
  await p.tap('Restaurar revisão 3');
  await p.tap('Revisar 2 alterações');
  await p.tap('Aplicar ao projeto Aurora');
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(p.control.focused, 'Alto risco · Implementação GREEN · t-high');
  assert.match(p.text(), /oferta mudou.*t-high/);
  await p.tap('Revisar 2 alterações');
  assert.deepEqual(p.calls.at(-1).input.patch, patch);
});

test('Catálogo C18 · comprovante expurgado exige leitura e histórico antes de liberar o rascunho', async t => {
  let requestHistory = 0;
  const p = await render(t, {
    configApply: (_, control) => {
      control.current = { ...fixture('Aurora', 'r5', { autonomy: 'advance' }), sessionId: 'conta-1' };
      throw Error('offline');
    },
    configStatus: () => ({ applied: false, revision: null }),
    configHistory: () => {
      if (++requestHistory === 1) throw Error('offline');
      return { history: [{ revision: 4, at: '2026-12-28', fields: ['autonomy'] }] };
    },
  });
  await p.tap('Diminuir Vagas iniciais');
  await p.tap('Revisar 1 alteração');
  await p.tap('Aplicar ao projeto Aurora');
  await p.tap('Consultar operação');
  assert.equal(requestHistory, 1);
  assert.equal(p.find('Pressable', 'Revisar 1 alteração'), undefined);
  await p.tap('Consultar operação');
  assert.equal(requestHistory, 2);
  assert.match(p.text(), /Sem comprovante.*r5.*4/);
  assert.match(p.text(), /Conflito de edição/);
  assert.equal(p.calls.filter(c => c.name === 'configApply').length, 1);
  assert.equal(new Set(p.calls.filter(c => ['configStatus','configApply'].includes(c.name)).map(c => c.input.operationId)).size, 1);
});

function offer(op, generation = 'g') {
  return { op, generation, total: 0, choices: [], models: [], state: 'ready', nextCursor: null,
    consultedAt: new Date().toISOString(), providers: [{ id: 'p', ref: 'p', label: 'Nuvem', status: 'ready', count: 0 }] };
}

test('Catálogo C36 · geração nova e recuperação reiniciam o intervalo após falhas sucessivas', async t => {
  let generation = 'g';
  let failed = false;
  const p = await render(t, { configCatalog: ({ op }) => failed ?
    { ok: false, error: 'CATALOG_UNAVAILABLE' } : offer(op,generation) });
  await p.tap('Modelos e dados');
  await p.elapse(30000);
  generation = 'esforço novo';
  await p.elapse(60000);
  failed = true;
  for (const ms of [30000,30000,60000]) await p.elapse(ms);
  failed = false;
  await p.elapse(120000);
  await p.elapse(30000);
});

test('Catálogo C27 · atualização e releitura dividem oito segundos e descartam resposta tardia', async t => {
  let complete, release, refreshing = false;
  const p = await render(t, { configCatalog: ({ op }) => {
    if (op === 'refresh') {
      refreshing = true;
      return new Promise(resolve => { release = () => resolve({ ...offer(op), refreshed: true }); });
    }
    if (refreshing) return new Promise(resolve => { complete = resolve; });
    return offer(op);
  } });
  await p.tap('Modelos e dados');
  await p.tap('Explorar Paseo');
  await p.tap('Provedores · 1 de 1');
  await p.tap('Atualizar Nuvem');
  const timeout = [...p.deadlines].find(([,ms]) => ms === 8000);
  assert.ok(timeout, 'o prazo começa antes da atualização');
  await fromPlugin('react').act(async () => release());
  assert.ok(p.deadlines.has(timeout[0]), 'a releitura usa o mesmo prazo');
  assert.equal(typeof complete, 'function');
  await p.elapse(8000);
  assert.ok(p.find('Pressable', 'Atualizar'));
  assert.match(p.text(), /oito segundos/);
  const calls = p.calls.length;
  await p.tap('Atualizar');
  assert.equal(p.calls.length, calls, 'não consultar novamente enquanto o transporte anterior está em curso');
  await fromPlugin('react').act(async () => {
    refreshing = false;
    complete({ ...offer('browse'), total: 77 });
  });
  assert.doesNotMatch(p.text(), /77 resultados/);
  assert.equal(p.calls.length, calls + 1);
});

test('Catálogo C27 · abre uma amostra leve e revela a página inteira sem outra consulta', async t => {
  let reads = 0;
  const models = Array.from({ length: 9 }, (_,i) => ({ ref: String(i), id: 'm'+i,
    label: 'Modelo '+i, provider:'p', efforts: ['low'], modes: ['auto'] }));
  const p = await render(t, { configCatalog: ({ op }) => {
    reads++;
    return { ...offer(op), total: 9, models };
  } });
  await p.tap('Modelos e dados');
  await p.tap('Explorar Paseo');
  const initial = reads;
  assert.match(p.text(), /Modelo 0/);
  assert.doesNotMatch(p.text(), /Modelo 8/);
  await p.tap('Mostrar mais 4 modelos');
  assert.match(p.text(), /Modelo 8/);
  assert.equal(reads,initial);
});

test('Comparar padrão diferencia apelidos de destinos com modelo', async t => {
  const aliases = { id: 't-high', model: 't-medium' };
  const p = await render(t, { configRead: () => fixture('Aurora', 'r1', { aliases }) });
  await p.tap('Seções');
  await p.tap('Comparar padrão');
  assert.match(p.text(), /t-high.*t-medium/);
});

for (const native of [false, true]) test('Foco após revogar e renovar autorização, modal nativo ' + native, async t => {
  let active = true;
  const grant = { target: { ...fixture('Aurora').base.targets[0], id: 'local-1' }, expiresAt: '2099-01-01T00:00:00.000Z' };
  const p = await render(t, {
    configRead: () => fixture('Aurora', active ? 'r1' : 'r2'),
    configCatalog: ({ op }) => ({ op, generation: 'g', state: 'ready', providers: [], choices: [], total: 0 }),
    configGrants: ({ op }) => {
      if (op === 'revoke') active = false;
      return { op, revision: active ? 'r1' : 'r2', previewId: 'test', rows: [{ ...grant, active }], ...grant };
    },
    configGrant: ({ op }) => {
      active = true;
      return { op, revision: 'r1', ...grant };
    },
  }, native);
  await p.tap('Seções');
  await p.tap('Modelos e dados');
  await p.tap('Avançado');
  for (const action of ['revogação', 'renovação']) {
    await p.tap('Gerenciar autorizações');
    await p.tap('Revisar ' + action);
    p.control.focused = undefined;
    p.control.readerFocus = undefined;
    await p.tap('Confirmar ' + action);
    await new Promise(resolve => setTimeout(resolve, 210));
    assert.equal(p.control.focused, 'Gerenciar autorizações');
    if (native) assert.equal(p.control.readerFocus, 'Gerenciar autorizações');
  }
});
