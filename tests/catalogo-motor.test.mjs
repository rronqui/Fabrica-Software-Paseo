import assert from 'node:assert/strict';
import test from 'node:test';
import { Paseo } from '../adapters/paseo.mjs';
import { collectCatalog } from '../core/routing-catalog.mjs';
import { archivedTarget, decideRouting, modeReceipt, validArchivedReceipt } from '../core/routing-decision.mjs';
import { matchesExecutionSettings } from '../core/routing-observation.mjs';
import { matches } from '../core/routing-policy.mjs';
import * as schema from '../core/routing-schema.mjs';

const target = {
  id: 'd1', adapter: 'paseo', authority: 'host', provider: 'p', service: 's',
  model: 'família/M:2[1m]', effort: 'medium', mode: 'normal', qualityClass: 2, allowedData: ['internal'],
};
const row = (id, thinkingOptionIds = [target.effort]) => ({ id, thinkingOptionIds });
const provider = { provider: 'p', status: 'available', enabled: 'Enabled', defaultMode: 'normal' };
function input(targets, version = 4) {
  return {
    snapshot: {
      version, rule: 2, fixed: {}, assignmentPreferences: {}, preferences: [],
      policy: { targets, effective: { allowedData: ['internal'], minQualityClass: 1, maxQualityClass: 3 },
        floors: { routine: 1 } },
    },
    request: { assignment: 'requirements', dataClass: 'internal' }, risk: 'low', scope: {},
  };
}

async function decide(rows, { candidates = [target], version = 4, modes = {}, adapter = {} } = {}) {
  const catalog = await collectCatalog({
    listProviders: () => [{ ...provider, ...modes }], listModels: () => rows, ...adapter,
  }, candidates, { providers: 0, models: 0 }, version, process.cwd());
  return decideRouting({ ...input(candidates, version), catalog });
}

test('C05/C33 · versão 4 conserva chaves opacas e a gramática dos IDs internos', async () => {
  const limit = 'é'.repeat(256);
  for (const model of [target.model, limit, 'constructor', '__proto__']) {
    const candidate = { ...target, model };
    const result = await decide([row(model)], { candidates: [candidate] });
    assert.equal(result.selected, candidate.id);
    assert.ok(schema.extendedTarget(candidate));
    assert.throws(() => schema.target(candidate));
    assert.throws(() => schema.extendedTarget({ ...candidate, id: model }));
  }
  for (const model of ['', ' x', 'x ', 'x\tz', 'x\u0085y', '\ud800', limit + 'z']) {
    assert.equal(schema.externalModelId(model), false);
    assert.throws(() => schema.extendedTarget({ ...target, model }));
  }
  const legacy = await decide([row(target.model), row('base')], {
    candidates: [{ ...target, model: 'base' }], version: 3,
  });
  assert.equal(legacy.considered[0].reason, 'CATALOG_ERROR');
});

test('C05/C08 · variante, caixa, seletividade e modos exigem associação exata', async () => {
  const exact = row(target.model);
  const other = row(target.model.toLowerCase());
  assert.equal((await decide([other, row('família/M:2')])).considered[0].reason, 'MODEL_ABSENT');
  assert.equal((await decide([other, exact])).selected, target.id);
  assert.equal((await decide([exact, exact])).considered[0].reason, 'CATALOG_AMBIGUOUS');
  assert.equal((await decide([{ ...exact, isSelectable: false }])).selected, null);
  for (const modes of [{ defaultMode: undefined }, { defaultMode: 'other' }, { modeIds: ['other'] },
    { modeIds: ['normal', 'normal'] }]) assert.equal((await decide([exact], { modes })).selected, null);
  const modes = { defaultMode: 'other' };
  const adapter = { listModes: () => [{ id: 'other' }, { id: 'normal' }] };
  assert.equal((await decide([exact], { modes, adapter })).selected, target.id);
});

test('C33 · todas as 157 entradas têm diagnóstico, 131 IDs externos e 22 sem esforço, 19 em comum', async () => {
  const rows = Array.from({ length: 157 }, (_, i) => row(i < 131 ? 'a/M:' + i : 'M' + i,
    i < 19 || i >= 154 ? [] : [target.effort]));
  const candidates = rows.map(({ id: model }, i) => ({ ...target, model, id: 'd' + i }));
  const { considered } = await decide(rows, { candidates });
  assert.equal(considered.length, rows.length);
  assert.equal(rows.filter(r => !schema.id(r.id)).length, 131);
  assert.equal(considered.filter(r => r.reason === 'EFFORT_UNANNOUNCED').length, 22);
  for (const [i, item] of considered.entries()) {
    assert.equal(item.id, candidates[i].id);
    assert.equal(item.reason, i < 19 || i >= 154 ? 'EFFORT_UNANNOUNCED' : i === 19 ? 'SELECTED' : 'RANKED_LOWER');
  }
});

test('C34 · ausência de controle requer prova do adaptador e observação explícita até a retomada', async () => {
  const candidate = { ...target, model: 'base', effort: null };
  const { provider, model, effort, mode, authority } = candidate;
  const choice = { provider, model, effort, mode };
  const proof = { version: '0.23.0', provider, model, omission: true, observedNull: true };
  const adapter = { effortProof: () => proof };
  const candidates = [candidate];
  const empty = row(model, []);
  for (const bad of [undefined, { ...proof, model: 'other' }, { ...proof, observedNull: false }]) {
    assert.equal((await decide([empty], { candidates, adapter: { effortProof: () => bad } })).selected, null);
  }
  for (const item of [{ id: model }, row(model), { ...empty, isSelectable: false }]) {
    assert.equal((await decide([item], { candidates, adapter })).selected, null);
  }
  const decision = await decide([empty], { candidates, adapter });
  assert.equal(decision.selected, candidate.id);
  assert.ok(schema.extendedSelector({ effort: null }));
  assert.throws(() => schema.selector({ effort: null }));
  assert.ok(matches(candidate, { model }));
  assert.equal(matches(target, { effort: null }), false);
  assert.equal(matchesExecutionSettings(choice, choice), false);
  assert.equal(matchesExecutionSettings({ ...choice, effortVerified: true }, choice), true);
  assert.equal(matchesExecutionSettings({ ...choice, effort: 'low', effortVerified: true }, choice), false);
  assert.equal(matchesExecutionSettings({ ...target, model: 'família/M:2' }, target), false);
  const request = { ...choice, prompt: 'laboratório', runId: 'r', assignmentId: 'a', workspaceId: 'w', correlation: 'c' };
  const paseo = new Paseo();
  assert.throws(() => paseo.runArguments(request));
  paseo.effortProof = adapter.effortProof;
  assert.ok(!paseo.runArguments(request).includes('--thinking'));
  const args = paseo.runArguments({ ...request, ...target });
  assert.equal(args[args.indexOf('--model') + 1], target.model);
  assert.equal(args[args.indexOf('--thinking') + 1], target.effort);
  const initial = input(candidates);
  assert.deepEqual(archivedTarget(initial, decision), candidate);
  const state = { routing: initial.snapshot, alignment: { risk: initial.risk } };
  const entry = { routingKey: 'requirements', routingDecision: decision, authority, adapter: 'paseo',
    hostId: 'h', workspaceId: 'w', cwd: process.cwd(), writes: [], dataClass: 'internal', choice,
    modeReceipt: modeReceipt(candidate, 'h', { id: 'w', root: process.cwd() }, false, []) };
  assert.ok(validArchivedReceipt(state, structuredClone(entry)));
  entry.modeReceipt.target.effort = 'low';
  assert.equal(validArchivedReceipt(state, entry), false);
});
