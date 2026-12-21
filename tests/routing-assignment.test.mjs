import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Paseo } from '../adapters/paseo.mjs';
import { realDirectory } from '../core/routing-authority.mjs';
import { routingForBegin, validateRoutingCheckpoint, verifyLiveRouting } from '../core/routing-config.mjs';
import { decideRouting, modeReceipt, routingCandidates } from '../core/routing-decision.mjs';
import { routingDiagnostic } from '../core/routing-diagnostics.mjs';
import { assignments } from '../core/routing-policy.mjs';
import { readBeginPlan, validateDefaults, validatePlan, validateProject, validateRegistry } from '../core/routing-schema.mjs';
import { begin, requestChange } from '../core/slice.mjs';
import { openRun } from '../core/store.mjs';

// Preferência por atribuição: contrato §17 (preferencia-por-atribuicao-contrato), AC01–AC08.
// Perfil temporário descartável, sem Git, rede ou npm. Apenas o teste da CLI abre um processo Node.

const keys = Object.keys(assignments);
const runId = 'assign-b';
const scope = { documents: ['spec.md'], tests: ['a.test.mjs'], sources: ['a.mjs'] };
const sha256 = text => createHash('sha256').update(text).digest('hex');
const codeOf = error => error?.code ?? error?.message;

function canonicalJson(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
}
const digestOf = ({ digest, ...body }) => sha256(canonicalJson(body));
const resign = routing => ({ ...routing, digest: digestOf(routing) });

// Vetor congelado: digest do snapshot v1 desta fixture sem mapa, capturado na base 0.9.0.
const frozenV1Digest = '550994b748377a16b13b27da55dda825908a5ba603c06a19fa54f138c11c4673';

// Ordem do cadastro dos cenários: Sonnet, Sol, Astra, Opus. Esforço alto, classes 2, 2, 3 e 3.
const catalogTargets = [
  ['sonnet-5-5', 'p-sonnet', 2, 1], ['sol', 'p-sol', 2, 2], ['astra', 'p-astra', 3, 3], ['opus-5-5', 'p-opus', 3, 9],
];
const providers = catalogTargets.map(entry => entry[1]);
const aliases = { sonnet: 'sonnet-5-5', opus: 'opus-5-5' };
const eightKeys = {
  draft: 'sol', requirements: 'sol', architecture: 'astra', RED: 'sonnet', GREEN: 'sonnet',
  'review-technical': 'astra', 'review-requirements': 'opus', validate: 'sonnet',
};
const todayChoices = {
  draft: 'sonnet-5-5', requirements: 'sonnet-5-5', architecture: 'astra', RED: 'sonnet-5-5', GREEN: 'sonnet-5-5',
  'review-technical': 'astra', 'review-requirements': 'astra', validate: 'sonnet-5-5',
};
const v1Origins = ['demand', 'personalProject', 'personalGlobal', 'defaults'];
const v2Origins = ['demand', 'personalAssignment', 'personalProject', 'personalGlobal', 'defaults'];
const chain = (...outcomes) => v2Origins.map((origin, index) => ({ origin, outcome: outcomes[index] }));

function targetsFor({ priced = false } = {}) {
  return catalogTargets.map(([id, provider, qualityClass, amount]) => ({
    id, adapter: 'paseo', authority: 'local', provider, service: 'demo', model: 'm-' + id, effort: 'high',
    mode: 'fixture-mode', qualityClass, allowedData: ['internal'],
    ...(priced && { cost: { amount, unit: 'request', currency: 'USD' } }),
  }));
}

const registry = (extra = {}, options) => ({ version: 1, targets: targetsFor(options), aliases, ...extra });

function profile(t, environment = {}) {
  const directory = realpathSync(mkdtempSync(join(tmpdir(), 'fabrica-assign-')));
  const home = join(directory, 'home');
  const target = join(directory, 'target');
  mkdirSync(join(home, '.config', 'fabrica'), { recursive: true, mode: 0o700 });
  mkdirSync(target, { mode: 0o700 });
  const overrides = { HOME: home, USERPROFILE: home, PASEO_HOME: join(home, 'paseo'), ...environment };
  const saved = Object.fromEntries(Object.keys(overrides).map(name => [name, process.env[name]]));
  Object.assign(process.env, overrides);
  t.after(() => {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    rmSync(directory, { recursive: true, force: true });
  });
  const registryFile = join(home, '.config', 'fabrica', 'routing.json');
  const writeRegistry = value =>
    writeFileSync(registryFile, typeof value === 'string' ? value : JSON.stringify(value), { mode: 0o600 });
  const plan = (overrides = {}) => ({
    runId, capacity: 2, limit: 5, allowedProviders: providers, ...scope,
    demand: { goal: 'Escolher por atribuição.', criteria: ['Decisão local.'], risk: 'low', delivery: 'local' },
    routing: {}, ...overrides,
  });
  function open(value, planOverrides) {
    writeRegistry(value);
    try { return { snapshot: routingForBegin(target, plan(planOverrides)), error: null }; }
    catch (error) { return { snapshot: null, error: codeOf(error) }; }
  }
  const noEffects = () => assert.equal(existsSync(join(target, '.factory')), false, 'recusa não cria checkpoint');
  return { directory, home, target, writeRegistry, plan, open, noEffects };
}

function opened(result, message = 'o cadastro com preferByAssignment válido deve abrir') {
  assert.equal(result.error, null, message);
  return result.snapshot;
}

function catalogFor(snapshot, changes = {}) {
  const entries = {};
  for (const { provider, model, effort } of snapshot.policy.targets) {
    entries[provider] = { status: 'ok', defaultMode: 'fixture-mode', models: { [model]: { status: 'ok', efforts: [effort] } } };
  }
  return { global: 'ok', providers: { ...entries, ...changes } };
}

const inputFor = (snapshot, assignment, { risk = 'low', catalog } = {}) => ({
  snapshot, request: { version: 1, assignment, dataClass: 'internal' }, risk, scope,
  catalog: catalog ?? catalogFor(snapshot),
});
const decide = (snapshot, assignment, options) => decideRouting(inputFor(snapshot, assignment, options));
const choices = (snapshot, options) => Object.fromEntries(keys.map(key => [key, decide(snapshot, key, options).selected]));
const unavailable = { status: 'unavailable', models: null };

function stateFor(f, snapshot, { risk = 'low', jobs = [] } = {}) {
  const { effective } = snapshot.policy;
  return {
    runId, root: f.target, capacity: effective.capacity, limit: effective.limit, maxCost: effective.maxCost ?? null,
    allowedProviders: effective.allowedProviders, baseline: { files: {} }, alignment: { risk }, ...scope, jobs,
    routing: snapshot,
  };
}

function receiptFor(f, snapshot, assignment, options) {
  const decision = decide(snapshot, assignment, options);
  const target = snapshot.policy.targets.find(entry => entry.id === decision.selected);
  const { write, test: runsTests } = assignments[assignment];
  const writes = write === 'none' ? [] : scope[write];
  const { provider, model, effort, mode, adapter, authority } = target;
  return {
    routingKey: assignment, routingDecision: decision, adapter, authority, hostId: 'host-b', cwd: f.target,
    workspaceId: 'ws-b', dataClass: 'internal', choice: { provider, model, effort, mode }, writes: [...writes],
    modeReceipt: modeReceipt(target, 'host-b', { id: 'ws-b', root: f.target }, runsTests, writes),
  };
}

function checkpointCode(f, state) {
  try { validateRoutingCheckpoint(state, f.target, runId); return null; }
  catch (error) { return codeOf(error); }
}

test('AC01 · sem mapa, snapshot, digest, decisões e recibo v1 permanecem iguais à base', t => {
  const f = profile(t);
  const snapshot = opened(f.open(registry()), 'cadastro v1 sem mapa deve abrir');
  assert.deepEqual(Object.keys(snapshot).sort(), ['digest', 'origins', 'policy', 'preferences', 'version']);
  assert.equal(snapshot.version, 1);
  assert.deepEqual(snapshot.preferences.map(entry => entry.origin), v1Origins);
  assert.equal(snapshot.digest, digestOf(snapshot));
  assert.equal(snapshot.digest, frozenV1Digest, 'serialização canônica e digest v1 iguais ao vetor congelado');
  assert.deepEqual(choices(snapshot), todayChoices);
  assert.deepEqual(decide(snapshot, 'review-requirements').preferences,
    v1Origins.map(origin => ({ origin, outcome: 'absent' })));
  const state = stateFor(f, snapshot, { jobs: [receiptFor(f, snapshot, 'review-requirements')] });
  assert.equal(checkpointCode(f, state), null);
});

test('AC04 · o cadastro pessoal aceita mapa parcial, oito chaves, referência repetida e alias', () => {
  const canonical = () => true;
  for (const map of [
    { 'review-requirements': 'opus' },
    eightKeys,
    { RED: 'sol', GREEN: 'sol' },
    { architecture: 'opus-5-5' },
  ]) {
    assert.doesNotThrow(() => validateRegistry(registry({ preferByAssignment: map }), canonical),
      'preferByAssignment válido deve ser aceito: ' + JSON.stringify(map));
  }
});

test('AC04 · formas inválidas do mapa falham com ROUTING_REGISTRY_INVALID antes de qualquer efeito', t => {
  const f = profile(t);
  for (const [label, map] of [
    ['mapa vazio', {}],
    ['nove membros', { ...eightKeys, Validate: 'sol' }],
    ['chave com outra caixa', { 'Review-requirements': 'opus' }],
    ['chave desconhecida', { review: 'opus' }],
    ['valor vazio', { RED: '' }],
    ['número', { RED: 1 }],
    ['lista', { RED: ['sol'] }],
    ['null', { RED: null }],
    ['tupla como objeto', { RED: { target: 'sol' } }],
    ['curinga', { RED: '*' }],
    ['mapa como lista', ['sol']],
    ['mapa como texto', 'sol'],
  ]) {
    assert.equal(f.open(registry({ preferByAssignment: map })).error, 'ROUTING_REGISTRY_INVALID', label);
    f.noEffects();
  }
  const base = JSON.stringify(registry()).slice(0, -1);
  const escaped = base + ',"preferByAssignment":{"RED":"sol","R\\u0045D":"astra"}}';
  assert.equal(f.open(escaped).error, 'ROUTING_REGISTRY_INVALID', 'duplicata escapada');
  f.noEffects();
});

test('AC04 · referência inexistente, ID de provedor, chave inativa e alias cíclico geram ROUTING_REFERENCE_INVALID', t => {
  const f = profile(t);
  for (const [label, extra] of [
    ['destino inexistente', { preferByAssignment: { 'review-requirements': 'ghost' } }],
    ['ID de provedor como atalho', { preferByAssignment: { 'review-requirements': 'p-opus' } }],
    ['chave inativa também validada', { preferByAssignment: { 'review-requirements': 'opus', validate: 'ghost' } }],
    ['alias cíclico', { aliases: { ...aliases, loop1: 'loop2', loop2: 'loop1' }, preferByAssignment: { RED: 'loop1' } }],
  ]) {
    assert.equal(f.open(registry(extra)).error, 'ROUTING_REFERENCE_INVALID', label);
    f.noEffects();
  }
});

test('AC04 · plano, arquivo do alvo, projects e padrões continuam recusando o campo', () => {
  const map = { 'review-requirements': 'opus' };
  const plan = {
    runId, capacity: 2, limit: 5, ...scope, routing: {},
    demand: { goal: 'Escolher.', criteria: ['Local.'], risk: 'low', delivery: 'local' },
  };
  assert.doesNotThrow(() => validatePlan(plan, runId), 'controle: plano roteado válido');
  assert.throws(() => validatePlan({ ...plan, routing: { preferByAssignment: map } }, runId));
  assert.throws(() => validatePlan({ ...plan, preferByAssignment: map }, runId));
  assert.throws(() => validateProject({ version: 1, restrictions: { capacity: 1 }, preferByAssignment: map }));
  assert.throws(() => validateRegistry(registry({ projects: { '/alvo': { prefer: { target: 'sol' }, preferByAssignment: map } } }),
    () => true));
  const defaults = JSON.parse(readFileSync(new URL('../config/routing.defaults.json', import.meta.url), 'utf8'));
  assert.doesNotThrow(() => validateDefaults(defaults), 'controle: padrões distribuídos válidos');
  assert.throws(() => validateDefaults({ ...defaults, preferByAssignment: map }));
});

test('AC01/AC08 · snapshot v2 só sob mapa válido, com alias canonizado e digest sobre o corpo inteiro', t => {
  const f = profile(t);
  const v1 = opened(f.open(registry()), 'cadastro v1 sem mapa deve abrir');
  const v2 = opened(f.open(registry({ preferByAssignment: { 'review-requirements': 'opus' } })));
  assert.deepEqual(Object.keys(v2).sort(),
    ['assignmentPreferences', 'digest', 'origins', 'policy', 'preferences', 'version']);
  assert.equal(v2.version, 2);
  assert.deepEqual(v2.assignmentPreferences, { 'review-requirements': 'opus-5-5' });
  assert.deepEqual(v2.preferences.map(entry => entry.origin), v1Origins);
  assert.deepEqual([v2.policy, v2.origins, v2.preferences], [v1.policy, v1.origins, v1.preferences]);
  assert.equal(v2.digest, digestOf(v2));
  assert.notEqual(v2.digest, v1.digest);
  assert.equal(checkpointCode(f, stateFor(f, v2)), null, 'snapshot v2 válido deve ser lido');
});

test('AC02 · mapa parcial muda só a revisão de requisitos; RED e GREEN divergem nos dois sentidos', t => {
  const f = profile(t);
  const v1 = opened(f.open(registry()), 'cadastro v1 sem mapa deve abrir');
  assert.deepEqual(choices(v1), todayChoices);
  const partial = opened(f.open(registry({ preferByAssignment: { 'review-requirements': 'opus' } })));
  assert.deepEqual(choices(partial), { ...todayChoices, 'review-requirements': 'opus-5-5' });
  const red = opened(f.open(registry({ preferByAssignment: { RED: 'sol' } })));
  assert.deepEqual(choices(red), { ...todayChoices, RED: 'sol' });
  const green = opened(f.open(registry({ preferByAssignment: { GREEN: 'sol' } })));
  assert.deepEqual(choices(green), { ...todayChoices, GREEN: 'sol' });
});

test('AC03 · oito escolhas do cenário normal e alternativas balanced quando falta só o preferido', t => {
  const f = profile(t);
  const snapshot = opened(f.open(registry({ preferByAssignment: eightKeys })));
  assert.deepEqual(choices(snapshot), {
    draft: 'sol', requirements: 'sol', architecture: 'astra', RED: 'sonnet-5-5', GREEN: 'sonnet-5-5',
    'review-technical': 'astra', 'review-requirements': 'opus-5-5', validate: 'sonnet-5-5',
  });
  assert.deepEqual(decide(snapshot, 'review-requirements').preferences,
    chain('absent', 'applied', 'absent', 'absent', 'absent'));
  const alternatives = {
    draft: 'sonnet-5-5', requirements: 'sonnet-5-5', architecture: 'opus-5-5', RED: 'sol', GREEN: 'sol',
    'review-technical': 'opus-5-5', 'review-requirements': 'astra', validate: 'sol',
  };
  for (const key of keys) {
    const preferred = snapshot.assignmentPreferences[key];
    const provider = catalogTargets.find(entry => entry[0] === preferred)[1];
    const decision = decide(snapshot, key, { catalog: catalogFor(snapshot, { [provider]: unavailable }) });
    assert.equal(decision.selected, alternatives[key], key);
    assert.deepEqual(decision.preferences, chain('absent', 'incompatible', 'absent', 'absent', 'absent'), key);
  }
});

test('AC03 · alto risco com piso 3 e preferência da demanda por Opus antes do mapa', t => {
  const f = profile(t);
  const snapshot = opened(f.open(registry({ preferByAssignment: eightKeys }), {
    demand: { goal: 'Escolher.', criteria: ['Local.'], risk: 'high', delivery: 'local' },
    routing: { prefer: { target: 'opus' }, restrictions: { minQualityClass: 3 } },
  }));
  assert.deepEqual(snapshot.policy.targets.map(entry => entry.id), ['astra', 'opus-5-5']);
  assert.deepEqual(snapshot.assignmentPreferences, {
    draft: null, requirements: null, architecture: 'astra', RED: null, GREEN: null,
    'review-technical': 'astra', 'review-requirements': 'opus-5-5', validate: null,
  });
  assert.equal(checkpointCode(f, stateFor(f, snapshot, { risk: 'high' })), null, 'marcador null é válido no snapshot v2');
  const all = id => Object.fromEntries(keys.map(key => [key, id]));
  assert.deepEqual(choices(snapshot, { risk: 'high' }), all('opus-5-5'));
  const withoutOpus = catalogFor(snapshot, { 'p-opus': unavailable });
  assert.deepEqual(choices(snapshot, { risk: 'high', catalog: withoutOpus }), all('astra'));
  assert.deepEqual(decide(snapshot, 'architecture', { risk: 'high', catalog: withoutOpus }).preferences,
    chain('incompatible', 'applied', 'absent', 'absent', 'absent'));
  assert.deepEqual(decide(snapshot, 'draft', { risk: 'high', catalog: withoutOpus }).preferences,
    chain('incompatible', 'incompatible', 'absent', 'absent', 'absent'));
  const neither = catalogFor(snapshot, { 'p-opus': unavailable, 'p-astra': unavailable });
  for (const key of keys) {
    const decision = decide(snapshot, key, { risk: 'high', catalog: neither });
    assert.deepEqual([decision.selected, decision.error, decision.preferences], [null, 'ROUTING_NO_ELIGIBLE', []], key);
  }
});

test('AC03 · conflitos com demanda e raiz pessoal mostram a origem que prevaleceu', t => {
  const f = profile(t);
  const projects = { [realDirectory(f.target)]: { prefer: { target: 'astra' } } };
  const extra = { projects, preferByAssignment: { 'review-requirements': 'opus' } };
  const snapshot = opened(f.open(registry(extra)));
  let decision = decide(snapshot, 'review-requirements');
  assert.equal(decision.selected, 'opus-5-5', 'o mapa vence a raiz pessoal');
  assert.deepEqual(decision.preferences, chain('absent', 'applied', 'incompatible', 'absent', 'absent'));
  decision = decide(snapshot, 'review-requirements', { catalog: catalogFor(snapshot, { 'p-opus': unavailable }) });
  assert.equal(decision.selected, 'astra', 'sem Opus a raiz volta a valer');
  assert.deepEqual(decision.preferences, chain('absent', 'incompatible', 'applied', 'absent', 'absent'));
  const demand = opened(f.open(registry(extra), { routing: { prefer: { target: 'sol' } } }));
  decision = decide(demand, 'review-requirements');
  assert.equal(decision.selected, 'sol', 'a demanda vence o mapa');
  assert.deepEqual(decision.preferences, chain('applied', 'incompatible', 'incompatible', 'absent', 'absent'));
  assert.equal(decide(demand, 'architecture').selected, 'sol', 'chave ausente no mapa preserva a regra anterior');
});

test('AC05 · preferido inelegível cede lugar; falha isolada, falha global e exact sem relaxamento', t => {
  const f = profile(t);
  const snapshot = opened(f.open(registry({ preferByAssignment: { 'review-requirements': 'opus' } })));
  const model = 'm-opus-5-5';
  for (const [reason, entry] of [
    ['MODE_INCOMPATIBLE', { status: 'ok', defaultMode: 'outro', modeIds: ['outro'], models: { [model]: { status: 'ok', efforts: ['high'] } } }],
    ['EFFORT_UNANNOUNCED', { status: 'ok', defaultMode: 'fixture-mode', models: { [model]: { status: 'ok', efforts: ['low'] } } }],
    ['MODEL_ABSENT', { status: 'ok', defaultMode: 'fixture-mode', models: {} }],
    ['PROVIDER_UNAVAILABLE', unavailable],
  ]) {
    const decision = decide(snapshot, 'review-requirements', { catalog: catalogFor(snapshot, { 'p-opus': entry }) });
    assert.deepEqual([decision.selected, decision.error], ['astra', null], reason);
    assert.deepEqual(decision.considered.find(row => row.id === 'opus-5-5'), { id: 'opus-5-5', reason }, reason);
    assert.deepEqual(decision.preferences, chain('absent', 'incompatible', 'absent', 'absent', 'absent'), reason);
  }
  const failed = decide(snapshot, 'review-requirements', { catalog: { global: 'failed', providers: {} } });
  assert.deepEqual([failed.selected, failed.error, failed.preferences], [null, 'ROUTING_CATALOG_FAILED', []]);

  const priced = opened(f.open(registry({ preferByAssignment: { 'review-requirements': 'opus' } }, { priced: true }),
    { maxCost: 5 }));
  assert.deepEqual(priced.assignmentPreferences, { 'review-requirements': null }, 'custo exclui o preferido na abertura');
  const cheap = decide(priced, 'review-requirements');
  assert.equal(cheap.selected, 'astra');
  assert.deepEqual(cheap.preferences, chain('absent', 'incompatible', 'absent', 'absent', 'absent'));

  const exact = opened(f.open(registry({ preferByAssignment: { 'review-requirements': 'opus' } }),
    { routing: { exact: { target: 'astra' } } }));
  assert.deepEqual(exact.assignmentPreferences, { 'review-requirements': null });
  assert.equal(decide(exact, 'review-requirements').selected, 'astra');
  const missing = decide(exact, 'review-requirements', { catalog: catalogFor(exact, { 'p-astra': unavailable }) });
  assert.deepEqual([missing.selected, missing.error], [null, 'ROUTING_EXACT_UNSATISFIED']);
});

test('AC06 · preferência não amplia autorização e a redução material continua vetando', t => {
  const f = profile(t);
  const map = { preferByAssignment: { 'review-requirements': 'opus', architecture: 'opus' } };
  const narrowed = opened(f.open(registry(map), { allowedProviders: providers.filter(item => item !== 'p-opus') }));
  assert.deepEqual(narrowed.policy.targets.map(entry => entry.id), ['sonnet-5-5', 'sol', 'astra']);
  assert.deepEqual(narrowed.assignmentPreferences, { 'review-requirements': null, architecture: null });
  assert.ok(Object.values(choices(narrowed)).every(id => id !== 'opus-5-5'), 'o descartado não é reintroduzido');

  const snapshot = opened(f.open(registry(map)));
  assert.doesNotThrow(() => verifyLiveRouting(f.target, snapshot), 'cadastro inalterado não veta');
  const reduced = registry(map);
  reduced.targets.find(entry => entry.id === 'astra').allowedData = ['outro'];
  f.writeRegistry(reduced);
  assert.throws(() => verifyLiveRouting(f.target, snapshot), 'redução material veta mesmo com o mapa em outro destino');
});

test('AC07 · decisão pura preserva a entrada e independe da ordem dos provedores', t => {
  const f = profile(t);
  const v1 = opened(f.open(registry()), 'cadastro v1 sem mapa deve abrir');
  const v2 = opened(f.open(registry({ preferByAssignment: { 'review-requirements': 'opus' } })));
  for (const key of keys) {
    assert.deepEqual(routingCandidates(inputFor(v2, key)).candidates, routingCandidates(inputFor(v1, key)).candidates,
      'o mapa não altera o conjunto consultado: ' + key);
  }
  const input = inputFor(v2, 'review-requirements');
  const before = structuredClone(input);
  const simulated = decideRouting(input);
  assert.deepEqual(input, before, 'a decisão não escreve na entrada');
  input.catalog.providers = Object.fromEntries(Object.entries(input.catalog.providers).reverse());
  assert.deepEqual(decideRouting(input), simulated);
  assert.deepEqual([simulated.selected, simulated.reason, simulated.observed], ['opus-5-5', 'APPROVED_ORDER', null]);
  assert.equal(simulated.preferences.length, 5);
});

test('AC07 · reserva de RED grava escolha, motivo e cinco origens de simulate v2', async t => {
  const f = profile(t, { FABRICA_ROUTING_HOST_ID: 'host-b', FABRICA_ROUTING_DATA_CLASS: 'internal' });
  f.writeRegistry(registry({ preferByAssignment: { RED: 'sol', GREEN: 'sonnet' } }));
  const { documents, ...plan } = f.plan();
  const run = openRun(f.target, runId);
  const initial = begin(run, f.target, plan);
  const targets = targetsFor();
  const listProviders = t.mock.method(Paseo.prototype, 'listProviders', async () =>
    targets.map(({ provider, mode }) => ({ provider, status: 'available', enabled: 'Enabled', defaultMode: mode })));
  const listModels = t.mock.method(Paseo.prototype, 'listModels', async provider =>
    targets.filter(target => target.provider === provider).map(({ model, effort }) => ({ id: model, thinkingOptionIds: [effort] })));
  const query = join(f.directory, 'query.json');
  writeFileSync(query, JSON.stringify({ version: 1, assignment: 'RED', dataClass: 'internal' }));
  const simulated = await routingDiagnostic(['simulate', f.target, runId, query]);
  assert.equal(simulated.error, null);
  assert.equal(simulated.version, 2);
  assert.deepEqual(simulated.queries, { providers: 1, models: targets.length });
  assert.deepEqual([simulated.decision.selected, simulated.decision.reason], ['sol', 'APPROVED_ORDER']);
  assert.deepEqual(simulated.decision.preferences, chain('absent', 'applied', 'absent', 'absent', 'absent'));
  assert.deepEqual(run.read(), initial, 'simulate não grava reserva');

  const workspace = async () => ({ workspaceId: 'ws-b', cwd: f.target });
  let intent, submitted;
  await requestChange(run, {
    listProviders, listModels, authority: async () => ({ authority: 'local' }),
    resolveWorkspace: workspace, lookupWorkspace: workspace,
    start: async ({ provider, model, effort, mode }) => {
      intent = openRun(f.target, runId).read().value.jobs[0];
      submitted = { provider, model, effort, mode };
      return { executionId: 'exec-b', cwd: f.target };
    },
  }, 'RED');
  assert.equal(intent.state, 'intent');
  assert.equal(intent.routingKey, 'RED');
  assert.deepEqual(intent.routingDecision, simulated.decision);
  assert.equal(intent.modeReceipt.target.id, simulated.decision.selected);
  assert.deepEqual(intent.choice, { provider: 'p-sol', model: 'm-sol', effort: 'high', mode: 'fixture-mode' });
  assert.deepEqual(submitted, intent.choice);
  assert.deepEqual(run.read().value.jobs[0].routingDecision, simulated.decision);
  assert.deepEqual([listProviders.mock.callCount(), listModels.mock.callCount()], [2, 2 * targets.length]);
});

test('AC08 · recibo v2 aceito na releitura e após edição do cadastro, sem recalcular com o mapa atual', t => {
  const f = profile(t);
  const snapshot = opened(f.open(registry({ preferByAssignment: { 'review-requirements': 'opus' } })));
  const receipt = receiptFor(f, snapshot, 'review-requirements');
  assert.equal(receipt.routingDecision.selected, 'opus-5-5');
  assert.deepEqual(receipt.routingDecision.preferences, chain('absent', 'applied', 'absent', 'absent', 'absent'));
  const state = stateFor(f, snapshot, { jobs: [receipt] });
  assert.equal(checkpointCode(f, state), null);
  f.writeRegistry(registry({ preferByAssignment: { 'review-requirements': 'astra' } }));
  assert.equal(checkpointCode(f, state), null, 'editar o cadastro não invalida o recibo congelado');
});

test('AC08 · snapshot ou recibo adulterado é recusado mesmo com digest recomputado', t => {
  const f = profile(t);
  const v1 = opened(f.open(registry()), 'cadastro v1 sem mapa deve abrir');
  const v2 = opened(f.open(registry({ preferByAssignment: { 'review-requirements': 'opus' } })));
  const receipt = receiptFor(f, v2, 'review-requirements');
  const valid = stateFor(f, v2, { jobs: [receipt] });
  assert.equal(checkpointCode(f, valid), null, 'controle: estado v2 íntegro');
  const v1Receipt = receiptFor(f, v1, 'review-requirements');
  assert.equal(checkpointCode(f, stateFor(f, v1, { jobs: [v1Receipt] })), null, 'controle: estado v1 íntegro');
  const { assignmentPreferences, ...withoutMap } = v2;
  const swapped = [...v2.preferences];
  [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
  const fourPositions = structuredClone(receipt);
  fourPositions.routingDecision.preferences.splice(1, 1);
  const fivePositions = structuredClone(v1Receipt);
  fivePositions.routingDecision.preferences.splice(1, 0, { origin: 'personalAssignment', outcome: 'absent' });
  for (const [label, state] of [
    ['mapa em v1', stateFor(f, resign({ ...v1, assignmentPreferences: { 'review-requirements': 'opus-5-5' } }))],
    ['v2 sem mapa', stateFor(f, resign(withoutMap))],
    ['v2 com mapa vazio', stateFor(f, resign({ ...v2, assignmentPreferences: {} }))],
    ['chave estranha', stateFor(f, resign({ ...v2, assignmentPreferences: { Validate: 'opus-5-5' } }))],
    ['valor fora de policy.targets', stateFor(f, resign({ ...v2, assignmentPreferences: { 'review-requirements': 'opus' } }))],
    ['campo extra', stateFor(f, resign({ ...v2, extra: true }))],
    ['origem trocada', stateFor(f, resign({ ...v2, preferences: swapped }))],
    ['digest sem o mapa', stateFor(f, { ...v2, digest: digestOf(withoutMap) })],
    ['decisão v2 com quatro posições', stateFor(f, v2, { jobs: [fourPositions] })],
    ['decisão v1 com cinco posições', stateFor(f, v1, { jobs: [fivePositions] })],
    ['escolha não reproduzida', stateFor(f,
      resign({ ...v2, assignmentPreferences: { 'review-requirements': 'astra' } }), { jobs: [receipt] })],
  ]) {
    assert.equal(checkpointCode(f, state), 'ROUTING_CHECKPOINT_INVALID', label);
  }
});

test('AC07/AC08 · explain usa v2 com cinco origens e volta a v1 se o snapshot for inválido', async t => {
  const f = profile(t);
  f.writeRegistry(registry({ preferByAssignment: { RED: 'sol' } }));
  const { documents, ...plan } = f.plan();
  begin(openRun(f.target, runId), f.target, plan);
  t.mock.method(Paseo.prototype, 'listProviders', async () => [
    { provider: 'p-sol', status: 'available', enabled: 'Enabled', defaultMode: 'fixture-mode' },
  ]);
  t.mock.method(Paseo.prototype, 'listModels', async () => [{ id: 'm-sol', thinkingOptionIds: ['high'] }]);
  const query = join(f.directory, 'query.json');
  writeFileSync(query, JSON.stringify({ version: 1, assignment: 'RED', dataClass: 'internal' }));
  const explain = () => routingDiagnostic(['explain', f.target, runId, query]);
  const result = await explain();
  assert.equal(result.error, null);
  assert.equal(result.version, 2);
  assert.equal(result.decision.selected, 'sol');
  assert.deepEqual(result.decision.preferences, chain('absent', 'applied', 'absent', 'absent', 'absent'));

  const file = join(f.target, '.factory', 'runs', runId, 'checkpoints', '1', 'checkpoint.json');
  const { checksum, ...body } = JSON.parse(readFileSync(file, 'utf8'));
  body.value.routing.assignmentPreferences.RED = 'ghost';
  body.value.routing = resign(body.value.routing);
  writeFileSync(file, JSON.stringify({ ...body, checksum: sha256(JSON.stringify(body)) }));
  assert.deepEqual(await explain(), {
    version: 1, action: 'explain', status: 'blocked', error: 'ROUTING_CHECKPOINT_INVALID',
    decision: null, queries: { providers: 0, models: 0 },
  });
});

// AC04 da preferência (contrato §17), fechado sob T13/T15/T18 das recomendações da retrospectiva.
function thrownCode(action) {
  try { action(); return null; } catch (error) { return codeOf(error); }
}

const option = { provider: 'sol', model: 'm', effort: 'high', mode: 'local', capabilities: ['read', 'write', 'test'] };
const legacy = {
  runId, capacity: 1, limit: 5, allowedProviders: ['sol'], options: [option],
  demand: { goal: 'Testar preferByAssignment.', criteria: ['Local.'], risk: 'low', delivery: 'local' },
  tests: scope.tests, sources: scope.sources,
};

function beginLegacy(f, body) {
  const file = join(f.directory, 'plano.json');
  writeFileSync(file, JSON.stringify(body));
  const plan = readBeginPlan(file, runId, f.target);
  return begin(openRun(f.target, runId), f.target, plan);
}

test('AC04 · plano legado sem mapa preserva options e a precedência de INVALID_ADAPTER', t => {
  const f = profile(t);
  assert.equal(thrownCode(() => beginLegacy(f, { ...legacy, adapter: null, preferByAssignment: {} })), 'INVALID_ADAPTER');
  f.noEffects();
  beginLegacy(f, legacy);
  assert.deepEqual(openRun(f.target, runId).read().value.options, legacy.options);
});

const forbiddenMap = { preferByAssignment: { RED: 'sol' } };
const demandWithMap = { ...legacy.demand, ...forbiddenMap };

function assertLegacyCliRefusal(f, source) {
  const file = join(f.directory, 'plano.json');
  writeFileSync(file, source);
  const cli = fileURLToPath(new URL('../bin/factory.mjs', import.meta.url));
  const child = spawnSync(process.execPath, [cli, 'begin', f.target, runId, file], {
    cwd: f.directory, encoding: 'utf8', timeout: 5000, env: { ...process.env, NODE_OPTIONS: '' },
  });
  if (child.error) throw child.error;
  assert.deepEqual({ status: child.status, checkpoint: existsSync(join(f.target, '.factory', 'runs')) },
    { status: 1, checkpoint: false });
  assert.equal(child.stdout, '');
  assert.equal(child.stderr.trim(), 'ROUTING_PLAN_INVALID');
  f.noEffects();
}

test('AC04 · CLI recusa demand.preferByAssignment antes de abrir o run legado', t => {
  assertLegacyCliRefusal(profile(t), JSON.stringify({ ...legacy, demand: demandWithMap }));
});

test('AC04 · CLI recusa mapa em demand sobrescrito por outra ocorrência válida', t => {
  const source = '{"demand":' + JSON.stringify(forbiddenMap) + ',' + JSON.stringify(legacy).slice(1);
  assert.deepEqual(JSON.parse(source), legacy);
  assertLegacyCliRefusal(profile(t), source);
});

test('AC04 · chave escapada no ramo descartado não altera a precedência de INVALID_ADAPTER', t => {
  const f = profile(t);
  const file = join(f.directory, 'plano.json');
  const branch = '['.repeat(12000) + '{"preferBy\\u0041ssignment" \n :null}' + ']'.repeat(12000);
  const source = '{"opt\\u0069ons":' + branch + ',' + JSON.stringify(legacy).slice(1);
  writeFileSync(file, '{"adapter":null,' + source.slice(1));
  assert.equal(thrownCode(() => readBeginPlan(file, runId, f.target)), 'INVALID_ADAPTER');
  writeFileSync(file, source);
  assert.equal(thrownCode(() => readBeginPlan(file, runId, f.target)), 'ROUTING_PLAN_INVALID');
  f.noEffects();
});

test('AC04 · duplicatas alheias e texto semelhante a membro JSON preservam a abertura legada', t => {
  const f = profile(t);
  const file = join(f.directory, 'plano.json');
  const extra = { text: 'Exemplo: "preferByAssignment": {}', tag: 'preferByAssignment', path: 'fim\\' };
  writeFileSync(file, '{"demand":' + JSON.stringify(extra) + ',' + JSON.stringify({ ...legacy, extra }).slice(1));
  const plan = readBeginPlan(file, runId, f.target);
  assert.deepEqual(plan, { ...legacy, extra });
  begin(openRun(f.target, runId), f.target, plan);
  assert.deepEqual(openRun(f.target, runId).read().value.options, legacy.options);
});

test('AC04 · extensão profunda aceita texto e recusa a chave escapada antes da inicialização', t => {
  const f = profile(t);
  const file = join(f.directory, 'plano.json');
  const read = value => {
    const nested = '['.repeat(12000) + value + ']'.repeat(12000);
    writeFileSync(file, JSON.stringify(legacy).slice(0, -1) + ',"extra":' + nested + '}');
    return thrownCode(() => readBeginPlan(file, runId, f.target));
  };
  assert.equal(read('"preferByAssignment"'), null);
  assert.equal(read('{"preferBy\\u0041ssignment":false}'), 'ROUTING_PLAN_INVALID');
  f.noEffects();
});

test('AC04 · entrada direta preserva extensões compartilhadas e cíclicas sem a chave reservada', t => {
  const f = profile(t);
  const extra = { tag: 'preferByAssignment' };
  extra.self = extra;
  const run = openRun(f.target, runId);
  begin(run, f.target, { ...legacy, extra: [extra, extra] });
  assert.deepEqual(run.read().value.options, legacy.options);
});

for (const [location, extra] of [
  ['na raiz', forbiddenMap],
  ['em options', { options: { ...forbiddenMap, length: 1 } }],
  ['na segunda opção', { options: [option, { ...option, model: 'm2', ...forbiddenMap }] }],
  ['com valor nulo na opção', { options: [{ ...option, preferByAssignment: null }] }],
  ['em demand', { demand: demandWithMap }],
  ['em extensão da opção', { options: [{ ...option, extra: [null, forbiddenMap] }] }],
  ['em extensão do plano', { extra: { entries: [[forbiddenMap]] } }],
]) {
  for (const [entry, open] of [
    ['arquivo', beginLegacy],
    ['programática', (f, body) => begin(openRun(f.target, runId), f.target, body)],
  ]) {
    test('AC04 · entrada ' + entry + ' recusa preferByAssignment ' + location + ' sem checkpoint', t => {
      const f = profile(t);
      const body = { ...legacy, ...extra };
      assert.equal(thrownCode(() => open(f, { ...body, adapter: null })), 'INVALID_ADAPTER');
      const error = thrownCode(() => open(f, body));
      assert.deepEqual({ error, checkpoint: existsSync(join(f.target, '.factory', 'runs')) },
        { error: 'ROUTING_PLAN_INVALID', checkpoint: false });
    });
  }
}

test('AC04 · recusas do mapa fora do cadastro pessoal trazem o código tipado da origem, sem efeitos', t => {
  const f = profile(t);
  const map = { 'review-requirements': 'opus' };
  const noRuns = () => assert.equal(existsSync(join(f.target, '.factory', 'runs')), false, 'recusa não cria checkpoint');
  const demand = { goal: 'Escolher.', criteria: ['Local.'], risk: 'low', delivery: 'local' };
  const planFile = join(f.directory, 'plano.json');
  const readPlan = body => { writeFileSync(planFile, JSON.stringify(body)); return thrownCode(() => readBeginPlan(planFile, runId, f.target)); };
  const plan = { runId, capacity: 2, limit: 5, ...scope, demand, routing: {} };
  assert.equal(readPlan(plan), null, 'controle: plano roteado válido é lido');
  assert.equal(readPlan({ ...plan, routing: { preferByAssignment: map } }), 'ROUTING_PLAN_INVALID', 'mapa em routing do plano');
  assert.equal(readPlan({ ...plan, preferByAssignment: map }), 'ROUTING_PLAN_INVALID', 'mapa no topo do plano');
  noRuns();

  assert.equal(f.open(registry()).error, null, 'controle: cadastro e padrões distribuídos válidos');
  const projectFile = join(f.target, '.factory', 'routing.json');
  mkdirSync(join(f.target, '.factory'), { recursive: true });
  writeFileSync(projectFile, JSON.stringify({ version: 1, restrictions: { capacity: 1 } }));
  assert.equal(f.open(registry()).error, null, 'controle: arquivo do alvo sem o campo é aceito');
  writeFileSync(projectFile, JSON.stringify({ version: 1, restrictions: { capacity: 1 }, preferByAssignment: map }));
  assert.equal(f.open(registry()).error, 'ROUTING_PROJECT_INVALID', 'mapa no arquivo do alvo');
  noRuns();
  rmSync(join(f.target, '.factory'), { recursive: true, force: true });

  const projects = entry => ({ projects: { [realDirectory(f.target)]: entry } });
  assert.equal(f.open(registry(projects({ prefer: { target: 'sol' } }))).error, null, 'controle: projects sem o campo');
  assert.equal(f.open(registry(projects({ prefer: { target: 'sol' }, preferByAssignment: map }))).error,
    'ROUTING_REGISTRY_INVALID', 'mapa em projects do cadastro');
  f.noEffects();

  const defaults = JSON.parse(readFileSync(new URL('../config/routing.defaults.json', import.meta.url), 'utf8'));
  assert.equal(thrownCode(() => validateDefaults(defaults)), null, 'controle: padrões distribuídos válidos');
  assert.equal(thrownCode(() => validateDefaults({ ...defaults, preferByAssignment: map })), 'Invalid routing data',
    'mapa nos padrões distribuídos recusado pela validação pública');
});

test('AC04 · referência inexistente do mapa precede política vazia e base de custo, com zero efeitos', t => {
  const f = profile(t);
  const ghost = { preferByAssignment: { RED: 'ghost' } };
  // A classe mínima 3 sobre provedores só de classe 2 esvazia a política.
  const emptyPolicy = { allowedProviders: ['p-sonnet', 'p-sol'], routing: { restrictions: { minQualityClass: 3 } } };
  // O cadastro da fixture não declara preços.
  const noPrices = { maxCost: 5 };
  assert.equal(f.open(registry({ preferByAssignment: { RED: 'sol' } })).error, null, 'controle: mapa válido abre');
  for (const [label, extra, planOverrides, expected] of [
    ['referência inexistente isolada', ghost, undefined, 'ROUTING_REFERENCE_INVALID'],
    ['classe mínima que esvazia a política isolada', {}, emptyPolicy, 'ROUTING_POLICY_EMPTY'],
    ['maxCost sem preços isolado', {}, noPrices, 'ROUTING_COST_BASIS'],
    ['classe mínima com mapa válido', { preferByAssignment: { RED: 'sol' } }, emptyPolicy, 'ROUTING_POLICY_EMPTY'],
    ['maxCost sem preços com mapa válido', { preferByAssignment: { RED: 'sol' } }, noPrices, 'ROUTING_COST_BASIS'],
    ['referência inexistente e política vazia', ghost, emptyPolicy, 'ROUTING_REFERENCE_INVALID'],
    ['referência inexistente e maxCost sem preços', ghost, noPrices, 'ROUTING_REFERENCE_INVALID'],
  ]) {
    const result = f.open(registry(extra), planOverrides);
    assert.equal(result.error, expected, label);
    assert.equal(result.snapshot, null, label + ': sem snapshot');
    f.noEffects();
  }
});
