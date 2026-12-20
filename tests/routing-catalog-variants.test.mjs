import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectCatalog } from '../core/routing-catalog.mjs';
import { decideRouting } from '../core/routing-decision.mjs';
import { validateRegistry } from '../core/routing-schema.mjs';

const provider = 'fixture-provider';
const model = 'fixture-model';
const variant = model + '[1m]';
const effort = 'fixture-effort';
const target = {
  id: 'fixture-target', adapter: 'paseo', authority: 'fixture-authority', provider,
  service: 'fixture-service', model, effort, mode: 'fixture-mode', qualityClass: 1,
  allowedData: ['internal'],
};
const input = {
  snapshot: {
    policy: {
      targets: [target], effective: { allowedData: ['internal'], minQualityClass: 1, maxQualityClass: 3 },
      floors: { routine: 1 },
    },
    preferences: [],
  },
  request: { assignment: 'requirements', dataClass: 'internal' },
  risk: 'low', scope: {},
};

const row = (id, efforts = [effort]) => ({ id, thinkingOptionIds: efforts });
const observed = (efforts = [effort]) => ({ status: 'ok', efforts });
const oneEach = { providers: 1, models: 1 };

async function observe(rows, modes = { defaultMode: target.mode }) {
  const calls = [];
  const adapter = {
    listProviders(timeout) {
      calls.push(['providers', timeout]);
      return [{ provider, status: 'available', enabled: 'Enabled', ...modes }];
    },
    listModels(name, timeout) {
      calls.push(['models', timeout, name]);
      return rows;
    },
    executorVersion(name, timeout) {
      calls.push(['executorVersion', timeout, name]);
      return null;
    },
  };
  const counts = { providers: 0, models: 0 };
  const catalog = await collectCatalog(adapter, [target], counts);
  return { catalog, counts, calls };
}

function decide(catalog) {
  const decision = decideRouting({ ...input, catalog });
  return {
    selected: decision.selected, error: decision.error, considered: decision.considered,
  };
}

const selected = { selected: target.id, error: null, considered: [{ id: target.id, reason: 'SELECTED' }] };
const blocked = reason => ({ selected: null, error: 'ROUTING_NO_ELIGIBLE', considered: [{ id: target.id, reason }] });

test('AC07/08: modelo e esforço anunciados selecionam com ID padrão', async () => {
  const { catalog } = await observe([row(model)]);
  assert.deepEqual(decide(catalog), selected);
});

test('AC07-G.1: catálogo misto conserva chaves exatas e consulta apenas provedores e modelos', async () => {
  const rows = [row(model), row(variant, ['other-effort'])];
  const original = structuredClone(rows);
  const { catalog, counts, calls } = await observe(rows);
  assert.deepEqual({ ...catalog.providers[provider].models }, {
    [model]: observed(), [variant]: observed(['other-effort']),
  });
  assert.deepEqual(rows, original);
  assert.deepEqual(calls.map(([operation, , name]) => [operation, name]).sort(),
    [['models', provider], ['providers', undefined]]);
  assert.ok(calls.every(([, timeout]) => timeout > 0 && timeout <= 30_000));
  assert.deepEqual(counts, oneEach);
});

test('AC07: 513 provedores excedem o orçamento antes de consultar o adaptador', async () => {
  const counts = { providers: 0, models: 0 };
  const candidates = Array.from({ length: 513 }, (_, i) => ({ provider: 'fixture-' + i }));
  assert.deepEqual(await collectCatalog({}, candidates, counts), { global: 'failed', providers: {} });
  assert.deepEqual(counts, { providers: 0, models: 0 });
});

test('AC07-G.1: variante isolada não torna o modelo base presente', async () => {
  const { catalog } = await observe([row(variant)]);
  assert.deepEqual(decide(catalog), blocked('MODEL_ABSENT'));
  assert.deepEqual(Object.keys(catalog.providers[provider].models), [variant]);
});

test('AC07-G.1: duplicata exata restringe a ambiguidade à chave original', async () => {
  const otherCase = model + '[1M]';
  const { catalog } = await observe([row(variant), row(model), row(otherCase), row(variant)]);
  assert.deepEqual(decide(catalog), selected);
  assert.deepEqual({ ...catalog.providers[provider].models }, {
    [variant]: { status: 'ambiguous', efforts: [] },
    [model]: observed(),
    [otherCase]: observed(),
  });
});

test('AC07-G.1: o esforço anunciado pela variante não habilita o modelo base', async () => {
  const { catalog } = await observe([row(model, ['other-effort']), row(variant)]);
  assert.deepEqual(decide(catalog), blocked('EFFORT_UNANNOUNCED'));
});

test('AC07-G.2: variante com 101 caracteres é observada integralmente', async () => {
  const limit = 'x'.repeat(98) + '[Y]';
  const { catalog } = await observe([row(model), row(limit)]);
  assert.deepEqual(decide(catalog), selected);
  assert.deepEqual(catalog.providers[provider].models[limit], observed());
});

test('AC07-G.2: estrutura, ID ou esforço inválido invalida o catálogo do provedor', async () => {
  const invalidRows = [
    ...[
      'x'.repeat(99) + '[Y]', '[-x]', 'x[]', 'x[-y]', '-x[y]', 'constructor[y]', 'x[prototype]',
      'x[y][z]', 'x[y[z]]', 'x[y]z', 'x[y]\n', ' x[y]', 'x[y] ', 'x[y', 'x]y[',
    ].map(id => row(id)),
    null, {}, row(5), row(model, ['-effort']), row(variant, ['-effort']),
    row(variant, 'effort'), row(variant, [effort, effort]),
  ];
  for (const invalid of invalidRows) {
    const { catalog, counts } = await observe([row(model), invalid]);
    assert.deepEqual(decide(catalog), blocked('CATALOG_ERROR'), JSON.stringify(invalid));
    assert.deepEqual(counts, oneEach);
  }
  const { catalog } = await observe([row(model), row(variant), row(variant, ['-effort'])]);
  assert.deepEqual(decide(catalog), blocked('CATALOG_ERROR'));
  const invalidList = await observe({ rows: [row(model)] });
  assert.deepEqual(decide(invalidList.catalog), blocked('CATALOG_ERROR'));
});

test('AC07-G.3: o esquema do cadastro recusa a variante como modelo local', () => {
  assert.doesNotThrow(() => validateRegistry({ version: 1, targets: [target] }));
  assert.throws(() => validateRegistry({ version: 1, targets: [{ ...target, model: variant }] }),
    { message: 'Invalid routing data' });
});
