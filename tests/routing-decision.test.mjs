import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { fixture } from './routing-snapshot.test.mjs';

const api = new URL('../core/routing-decision.mjs', import.meta.url);
export const now = Date.parse('2026-01-01T12:00:00.000Z');
export const hostId = 'fixture-host';
export const targets = ['A', 'B', 'C'].map((id, index) => ({
  id, adapter: 'paseo', authority: 'local', provider: 'p-' + id, service: 'demo',
  model: 'm1', effort: 'normal', mode: 'fixture-mode', qualityClass: index + 1,
  allowedData: ['internal'],
  cost: { amount: [1, 3, 8][index], unit: 'request', currency: 'USD' },
}));

export function setup(t, options = {}) {
  const f = fixture(t);
  const home = join(dirname(f.target), 'home');
  const entries = options.targets ?? targets;
  writeFileSync(join(home, '.config/fabrica/routing.json'), JSON.stringify({
    version: 1, targets: entries, ...options.registry,
  }), { mode: 0o600 });
  const plan = { ...f.plan, documents: ['spec.md', 'plan.md', 'tasks.md', 'contracts/interface-contract.md', 'README.md'],
    allowedProviders: [...new Set(entries.map(target => target.provider))], ...options.plan };
  plan.demand = { ...plan.demand, requiresAnalysis: true };
  const opening = f.begin(plan);
  return { ...f, home, plan, opening };
}

export function facts(f, assignment = 'draft') {
  const snapshot = f.checkpoint().value.routing;
  const scope = { documents: f.plan.documents, tests: f.plan.tests, sources: f.plan.sources };
  const files = { draft: scope.documents, RED: scope.tests, GREEN: scope.sources }[assignment] ?? [];
  const providers = {};
  for (const { provider, model, effort } of snapshot.policy.targets) {
    providers[provider] ??= { status: 'ok', models: {}, defaultMode: 'fixture-mode' };
    providers[provider].models[model] ??= { status: 'ok', efforts: [] };
    const efforts = providers[provider].models[model].efforts;
    if (!efforts.includes(effort)) efforts.push(effort);
  }
  return {
    snapshot, request: { version: 1, assignment, dataClass: 'internal' },
    risk: f.plan.demand.risk, scope, catalog: { global: 'ok', providers },
  };
}

export async function decide(input) {
  const { decideRouting } = await import(api.href);
  return decideRouting(input);
}

const suite = process.argv[1] === fileURLToPath(import.meta.url) ? test : () => {};

for (const [assignment, risk, options, unavailable, expected, reason] of [
  ['draft', 'low', {}, false, 'A', 'LOW_COST'],
  ['RED', 'low', {}, false, 'B', 'CLASS_FIT'],
  ['GREEN', 'low', {}, false, 'B', 'CLASS_FIT'],
  ['architecture', 'low', {}, false, 'C', 'HIGH_QUALITY'],
  ['review-technical', 'low', {}, false, 'C', 'HIGH_QUALITY'],
  ['draft', 'high', {}, false, 'C', 'HIGH_QUALITY'],
  ['draft', 'high', { maxCost: 4 }, false, 'B', 'APPROVED_ORDER'],
  ['draft', 'high', {}, true, 'B', 'APPROVED_ORDER'],
]) {
  suite(`AC09 · ${assignment}/${risk}, teto ${options.maxCost ?? 'livre'}, C indisponível: ${unavailable}`, async t => {
    const f = setup(t, { plan: { ...options, demand: { goal: 'Simular.', criteria: ['Decisão local.'], risk, delivery: 'local' } } });
    assert.equal(f.opening.status, 0, f.opening.stderr);
    const input = facts(f, assignment);
    if (unavailable) input.catalog.providers['p-C'] = { status: 'unavailable', models: null };
    const before = structuredClone(input);
    const result = await decide(input);
    assert.deepEqual([result.selected, result.reason, result.error, result.observed], [expected, reason, null, null]);
    assert.deepEqual(input, before);
    input.catalog.providers = Object.fromEntries(Object.entries(input.catalog.providers).reverse());
    assert.deepEqual(await decide(input), result);
  });
}

suite('AC07 · fatos de catálogo preservam opção comprovada e distinguem descartes', async t => {
  const f = setup(t);
  assert.equal(f.opening.status, 0, f.opening.stderr);
  const input = facts(f);
  for (const [provider, reason] of [
    [{ status: 'absent', models: null }, 'PROVIDER_ABSENT'],
    [{ status: 'unavailable', models: null }, 'PROVIDER_UNAVAILABLE'],
    [{ status: 'ambiguous', models: null }, 'CATALOG_AMBIGUOUS'],
    [{ status: 'ok', models: null }, 'CATALOG_ERROR'],
    [{ status: 'ok', models: {} }, 'MODEL_ABSENT'],
    [{ status: 'ok', models: { m1: { status: 'ok', efforts: [] } } }, 'EFFORT_UNANNOUNCED'],
  ]) {
    await t.test(reason, async () => {
      const result = await decide({ ...input, catalog: { global: 'ok', providers: { ...input.catalog.providers, 'p-B': provider } } });
      assert.equal(result.selected, 'A');
      assert.deepEqual(result.considered[1], { id: 'B', reason });
    });
  }
  const result = await decide({ ...input, catalog: { global: 'failed', providers: {} } });
  assert.deepEqual([result.error, result.selected, result.considered], ['ROUTING_CATALOG_FAILED', null, []]);
});

suite('AC08 · confirmação do modo e guardas da etapa', async t => {
  const f = setup(t, { targets: [targets[0]] });
  assert.equal(f.opening.status, 0, f.opening.stderr);
  const unverified = { id: 'A', reason: 'SELECTED', modeVerification: 'unverified' };
  const confirmed = { id: 'A', reason: 'SELECTED' };
  const excluded = { id: 'A', reason: 'MODE_INCOMPATIBLE' };
  for (const [label, details, row] of [
    ['padrão confirma apenas seu próprio ID', { defaultMode: 'fixture-mode' }, confirmed],
    ['lista completa inclui o ID', { defaultMode: 'other-mode', modeIds: ['other-mode', 'fixture-mode'] }, confirmed],
    ['lista completa exclui o ID', { defaultMode: 'other-mode', modeIds: ['other-mode'] }, excluded],
    ['títulos não confirmam o ID', { defaultMode: 'other-mode', modes: ['fixture-mode'] }, unverified],
    ['lista ausente', {}, unverified],
    ['lista malformada', { modeIds: 'other-mode' }, unverified],
    ['ID inválido na lista', { modeIds: ['other-mode', '-invalid'] }, unverified],
    ['lista duplicada', { modeIds: ['other-mode', 'other-mode'] }, unverified],
    ['lista contradiz o padrão', { defaultMode: 'other-mode', modeIds: ['third-mode'] }, unverified],
  ]) {
    await t.test(label, async () => {
      const input = facts(f);
      delete input.catalog.providers['p-A'].defaultMode;
      Object.assign(input.catalog.providers['p-A'], details);
      const result = await decide(input);
      assert.deepEqual([result.selected, result.error, result.considered],
        row === excluded ? [null, 'ROUTING_NO_ELIGIBLE', [row]] : ['A', null, [row]]);
    });
  }
  await t.test('dados não autorizados e sem eco', async () => {
    const input = facts(f);
    input.request.dataClass = 'private-query-value';
    input.catalog.global = 'failed';
    const result = await decide(input);
    assert.deepEqual([result.error, result.request?.dataClass, result.considered?.[0]],
      ['ROUTING_NO_ELIGIBLE', null, { id: 'A', reason: 'DATA_DENIED' }]);
  });
  await t.test('escopo vazio', async () => {
    const input = facts(f);
    assert.equal((await decide({ ...input, scope: { ...input.scope, documents: [] } })).error, 'ROUTING_SCOPE_UNRESOLVED');
  });
});

suite('AC09 · preços incomparáveis preservam ordem e preferência incompatível cai inteira', async t => {
  const incomparable = targets.map(target => target.id === 'B' ? { ...target, cost: { ...target.cost, currency: 'BRL' } } : target);
  const f = setup(t, { targets: [incomparable[1], incomparable[0], incomparable[2]],
    plan: { routing: { prefer: { provider: 'p-A', qualityClass: 1 } } },
    registry: { prefer: { target: 'C' } } });
  assert.equal(f.opening.status, 0, f.opening.stderr);
  const input = facts(f);
  input.catalog.providers['p-A'] = { status: 'unavailable', models: null };
  const result = await decide(input);
  assert.deepEqual([result.selected, result.preferences], ['C', [
    { origin: 'demand', outcome: 'incompatible' }, { origin: 'personalProject', outcome: 'absent' },
    { origin: 'personalGlobal', outcome: 'applied' }, { origin: 'defaults', outcome: 'absent' },
  ]]);
  const noPreference = setup(t, { targets: [incomparable[1], incomparable[0], incomparable[2]] });
  assert.equal(noPreference.opening.status, 0, noPreference.opening.stderr);
  const ranked = await decide(facts(noPreference));
  assert.deepEqual([ranked.selected, ranked.reason], ['B', 'APPROVED_ORDER']);
});

suite('AC09 · exact congelado impede recuperar candidato abaixo do piso', async t => {
  const f = setup(t, { plan: { routing: { exact: { target: 'A' } } } });
  assert.equal(f.opening.status, 0, f.opening.stderr);
  const result = await decide({ ...facts(f, 'architecture'), catalog: { global: 'skipped', providers: {} } });
  assert.deepEqual([result.error, result.considered], ['ROUTING_EXACT_UNSATISFIED', [{ id: 'A', reason: 'QUALITY_OUTSIDE' }]]);
});

suite('AC09 · preferências congeladas do projeto pessoal e dos padrões concorrem por inteiro', async t => {
  const f = setup(t, { targets: [
    { ...targets[0], cost: { ...targets[0].cost, amount: 12 } },
    targets[1],
    { ...targets[2], provider: 'p-B', model: 'm2' },
  ] });
  assert.equal(f.opening.status, 0, f.opening.stderr);
  const input = facts(f);
  const preferences = input.snapshot.preferences;
  preferences[1] = { origin: 'personalProject', outcome: 'applied', selector: { provider: 'p-B', qualityClass: 2 } };
  preferences[3] = { origin: 'defaults', outcome: 'incompatible', selector: { target: 'A' } };
  input.snapshot.origins.personalProject.hasPreference = true;
  input.snapshot.origins.defaults.hasPreference = true;
  const projection = (project, defaults) => [
    { origin: 'demand', outcome: 'absent' }, { origin: 'personalProject', outcome: project },
    { origin: 'personalGlobal', outcome: 'absent' }, { origin: 'defaults', outcome: defaults },
  ];
  const preferred = await decide(input);
  assert.deepEqual([preferred.error, preferred.selected, preferred.preferences], [null, 'B', projection('applied', 'incompatible')]);

  delete input.catalog.providers['p-B'].models.m1;
  const fallback = await decide(input);
  assert.deepEqual([fallback.error, fallback.selected, fallback.preferences], [null, 'A', projection('incompatible', 'applied')]);
  assert.deepEqual(fallback.considered, [
    { id: 'A', reason: 'SELECTED' }, { id: 'B', reason: 'MODEL_ABSENT' }, { id: 'C', reason: 'PREFERENCE_FILTERED' },
  ]);
});

suite('AC08 · decisão arquivada aceita somente marcadores e motivos da R2', async t => {
  const f = setup(t, { targets: [targets[0], targets[1]] });
  assert.equal(f.opening.status, 0, f.opening.stderr);
  const { archivedTarget } = await import(api.href);
  const input = facts(f);
  input.catalog.providers['p-A'].defaultMode = 'other-mode';
  Object.assign(input.catalog.providers['p-B'], { defaultMode: 'other-mode', modeIds: ['other-mode'] });
  const archived = await decide(input);
  assert.deepEqual(archived.considered, [
    { id: 'A', reason: 'SELECTED', modeVerification: 'unverified' },
    { id: 'B', reason: 'MODE_INCOMPATIBLE' },
  ]);
  assert.equal(archivedTarget(input, archived)?.id, 'A');
  for (const invalid of [
    [{ ...archived.considered[0], modeVerification: 'verified' }, archived.considered[1]],
    [archived.considered[0], { id: 'B', reason: 'MODEL_ABSENT', modeVerification: 'unverified' }],
    [archived.considered[0], { id: 'B', reason: 'MODE_INCOMPATIBLE', modeVerification: 'unverified' }],
    [archived.considered[0], { id: 'B', reason: 'MODE_UNPROVEN' }],
    [archived.considered[0], { id: 'B', reason: 'EXECUTOR_VERSION_UNKNOWN' }],
  ]) {
    await t.test(JSON.stringify(invalid[1]), () => {
      assert.equal(archivedTarget(input, { ...archived, considered: invalid }), undefined);
    });
  }
  for (const [label, change] of [
    ['observed ausente', decision => { delete decision.observed; }],
    ['observed não nulo', decision => { decision.observed = { mode: 'fixture-mode' }; }],
    ['preferências ausentes', decision => { delete decision.preferences; }],
    ['preferências incoerentes', decision => { decision.preferences[0].outcome = 'applied'; }],
    ['campo extra na decisão', decision => { decision.extra = true; }],
    ['campo extra no pedido', decision => { decision.request.extra = true; }],
    ['campo extra em candidato', decision => { decision.considered[0].extra = true; }],
  ]) {
    await t.test(label, () => {
      const invalid = structuredClone(archived);
      change(invalid);
      assert.equal(archivedTarget(input, invalid), undefined);
    });
  }
});

for (const [level, peer, cases] of [
  ['provider', { provider: 'p-B', model: 'm2' }, [
    ['absent', 'PROVIDER_ABSENT'],
    ['unavailable', 'PROVIDER_UNAVAILABLE'],
    ['error', 'CATALOG_ERROR'],
  ]],
  ['model', { provider: 'p-B', effort: 'high' }, [
    ['missing model', 'MODEL_ABSENT'],
    ['ambiguous model', 'CATALOG_AMBIGUOUS'],
  ]],
  ['effort', { provider: 'p-B', mode: 'alternative' }, [
    ['unannounced effort', 'EFFORT_UNANNOUNCED'],
  ]],
]) {
  suite(`AC11: archive rejects contradictory ${level} facts`, async t => {
    const f = setup(t, { targets: [targets[0], targets[1], { ...targets[2], ...peer }] });
    assert.equal(f.opening.status, 0, f.opening.stderr);
    const { archivedTarget } = await import(api.href);
    const { catalog, ...archiveInput } = facts(f);
    const valid = await decide({ ...archiveInput, catalog });
    assert.deepEqual(valid.considered.map(row => row.reason), ['SELECTED', 'RANKED_LOWER', 'RANKED_LOWER']);
    assert.equal(archivedTarget(archiveInput, valid)?.id, 'A');
    for (const [label, reason] of cases) {
      await t.test(label, () => {
        const altered = structuredClone(valid);
        altered.considered[1].reason = reason;
        assert.equal(archivedTarget(archiveInput, altered)?.id, undefined, reason);
      });
    }
    const provider = catalog.providers['p-B'];
    const partialCatalogs = level === 'provider' ? [
      [{ ...provider, status: 'absent' }, 'PROVIDER_ABSENT', 'PROVIDER_ABSENT'],
      [{ ...provider, status: 'unavailable' }, 'PROVIDER_UNAVAILABLE', 'PROVIDER_UNAVAILABLE'],
      [{ ...provider, status: 'ambiguous' }, 'CATALOG_AMBIGUOUS', 'CATALOG_AMBIGUOUS'],
      [{ ...provider, models: null }, 'CATALOG_ERROR', 'CATALOG_ERROR'],
      [{ ...provider, models: { m2: provider.models.m2 } }, 'MODEL_ABSENT', 'RANKED_LOWER'],
      [{ ...provider, models: { ...provider.models, m1: { status: 'ambiguous' } } },
        'CATALOG_AMBIGUOUS', 'RANKED_LOWER'],
      [{ ...provider, models: { m1: { status: 'ambiguous' } } }, 'CATALOG_AMBIGUOUS', 'MODEL_ABSENT'],
    ] : level === 'model' ? [
      [{ ...provider, models: { m1: { status: 'ok', efforts: ['high'] } } }, 'EFFORT_UNANNOUNCED', 'RANKED_LOWER'],
    ] : [
      [{ ...provider, models: { m1: { status: 'ok', efforts: [] } } }, 'EFFORT_UNANNOUNCED', 'EFFORT_UNANNOUNCED'],
    ];
    for (const [observation, ...reasons] of partialCatalogs) {
      const result = await decide({ ...archiveInput, catalog: {
        ...catalog, providers: { ...catalog.providers, 'p-B': observation },
      } });
      assert.deepEqual(result.considered.map(row => row.reason), ['SELECTED', ...reasons]);
      assert.equal(archivedTarget(archiveInput, result)?.id, 'A');
    }
  });
}

suite('AC08/11: mode facts agree by provider and native ID even for another selected provider', async t => {
  const [a, b, c] = targets;
  const f = setup(t, { targets: [
    a, b, { ...c, provider: b.provider, mode: 'alternative' }, { ...b, id: 'D', model: 'm2' },
    { ...b, id: 'E', mode: 'third-mode' },
  ] });
  assert.equal(f.opening.status, 0, f.opening.stderr);
  const { archivedTarget } = await import(api.href);
  const { catalog, ...archiveInput } = facts(f);
  const provider = catalog.providers['p-B'];
  for (const [label, details, expected] of [
    ['default only', {}, ['confirmed', 'unverified', 'confirmed', 'unverified']],
    ['titles only', { defaultMode: 'other-mode', modes: ['fixture-mode', 'alternative'] },
      ['unverified', 'unverified', 'unverified', 'unverified']],
    ['malformed list', { modeIds: ['alternative', 'alternative'] }, ['confirmed', 'unverified', 'confirmed', 'unverified']],
    ['complete list', { modeIds: ['fixture-mode', 'alternative', 'third-mode'] },
      ['confirmed', 'confirmed', 'confirmed', 'confirmed']],
    ['complete list with exclusion', { modeIds: ['fixture-mode'] },
      ['confirmed', 'incompatible', 'confirmed', 'incompatible']],
  ]) {
    await t.test(label, async () => {
      const result = await decide({ ...archiveInput, catalog: {
        ...catalog, providers: { ...catalog.providers, 'p-B': { ...provider, ...details } },
      } });
      assert.equal(result.selected, 'A');
      assert.deepEqual(result.considered.slice(1).map(row =>
        row.reason === 'MODE_INCOMPATIBLE' ? 'incompatible' : row.modeVerification ?? 'confirmed'), expected);
      assert.equal(archivedTarget(archiveInput, result)?.id, 'A');
    });
  }
  const defaultOnly = await decide({ ...archiveInput, catalog });
  const allUnverified = await decide({ ...archiveInput, catalog: {
    ...catalog, providers: { ...catalog.providers, 'p-B': { ...provider, defaultMode: 'other-mode' } },
  } });
  const allConfirmed = await decide({ ...archiveInput, catalog: {
    ...catalog, providers: { ...catalog.providers, 'p-B': {
      ...provider, modeIds: ['fixture-mode', 'alternative', 'third-mode'],
    } },
  } });
  for (const [label, original, change] of [
    ['same ID both confirmed and unverified', defaultOnly, rows => { rows[3].modeVerification = 'unverified'; }],
    ['same ID both confirmed and incompatible', allConfirmed, rows => { rows[3].reason = 'MODE_INCOMPATIBLE'; }],
    ['distinct IDs unverified and incompatible', defaultOnly, rows => {
      delete rows[4].modeVerification;
      rows[4].reason = 'MODE_INCOMPATIBLE';
    }],
    ['two distinct confirmed IDs alongside an unverified ID', allUnverified, rows => {
      delete rows[1].modeVerification;
      delete rows[2].modeVerification;
      delete rows[3].modeVerification;
    }],
  ]) {
    await t.test(label, () => {
      const decision = structuredClone(original);
      change(decision.considered);
      assert.equal(archivedTarget(archiveInput, decision)?.id, undefined);
    });
  }
});

suite('AC08/09 · recusa por custo conserva aviso do modo na decisão e na releitura', async t => {
  const f = setup(t, { targets: [targets[0], targets[1]] });
  assert.equal(f.opening.status, 0, f.opening.stderr);
  const input = facts(f);
  input.snapshot.policy.effective.maxCost = 2;
  input.snapshot.policy.effective.costBasis = { unit: 'request', currency: 'USD' };
  input.catalog.providers['p-B'].defaultMode = 'other-mode';
  const result = await decide(input);
  assert.deepEqual([result.error, result.selected, result.considered], [null, 'A', [
    { id: 'A', reason: 'SELECTED' },
    { id: 'B', reason: 'COST_EXCEEDED', modeVerification: 'unverified' },
  ]]);
  const { archivedTarget } = await import(api.href);
  assert.equal(archivedTarget(input, result)?.id, 'A');
});
