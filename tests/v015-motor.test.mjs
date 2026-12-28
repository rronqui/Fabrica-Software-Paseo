import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fixture, put, read } from './v011-config.test.mjs';

function editor(t) {
  const f = fixture(t);
  let sequence = 0;
  const command = (action, body) => f.cli('config', action, f.root,
    ...(!body ? [] : [put(join(f.dir, 'changes.json'), body)]));
  function ok(action, body) {
    const { code, body: response } = command(action, body);
    assert.equal(code, 0, action + ' ' + response?.error);
    return response.result;
  }
  const current = () => ok('read');
  const review = (patch, simulation) => ok('review', { revision: current().revision, patch, simulation });
  const apply = patch => {
    const { revision } = current();
    const { previewId } = ok('review', { revision, patch });
    return ok('apply', { revision, patch, previewId, operationId: 'motor-operacao-' + ++sequence });
  };
  return { ...f, current, review, apply, command };
}

test('C02/C29 · pedido e teto da raiz valem na prévia e na abertura sem alterar o cadastro nem outro projeto', t => {
  const f = editor(t);
  const other = join(f.dir, 'other');
  mkdirSync(other);
  const original = read(f.configFile);
  const { revision } = f.current();
  for (const value of [0, 9, 12]) {
    assert.equal(f.command('review', { revision, patch: { parallelism: { default: value } } }).code, 1);
  }
  f.apply({ parallelism: { default: 5 } });
  assert.equal(f.preview().initialCapacity, 5);
  assert.equal(f.cli('config', 'read', other).body.result.config.parallelism.default, 3);
  assert.equal(read(f.configFile), original);
  assert.equal(existsSync(join(f.root, '.factory')), false);
  f.config.restrictions.capacity = 3;
  put(f.configFile, f.config);
  assert.equal(f.current().requestedDefault, 5);
  assert.equal(f.preview().initialCapacity, 3);
  const project = put(join(f.root, '.factory/routing.json'), { version: 1, restrictions: { capacity: 2 } });
  const before = read(project);
  assert.equal(f.preview().ceiling, 2);
  f.begin();
  assert.equal(f.state().scheduler.capacity, 2);
  assert.equal(read(project), before);
});

test('C06/C09/C35 · alias e ampliação por risco respeitam concessões, revisão de origem e identidades', t => {
  const f = editor(t);
  f.config.targets.push({ ...f.config.targets[1], id: 'extra', effort: 'xhigh' });
  put(f.configFile, f.config);
  const { revision } = f.current();
  for (const patch of [
    { targets: [{ ...f.config.targets[0], id: 'novo', qualityClass: 2 }] },
    { aliases: { medio: 'alto' } }, { aliases: { a: 'b', b: 'a' } },
    { restrictions: { allowedProviders: ['outro'] } }, { restrictions: { capacity: 9 } },
    { restrictions: { maxCost: 0 } }, { optimization: { mode: 'auto' }, parallelism: { mode: 'static' } },
  ]) assert.equal(f.command('review', { revision, patch }).code, 1, JSON.stringify(patch));
  const patch = { aliases: { caro: 'extra' }, profiles: { low: { restrictions: { allowedTargets: ['alto', 'caro'] } } } };
  f.apply(patch);
  assert.deepEqual(f.preview().eligibility[0].targets, ['alto', 'extra']);
  f.config.restrictions.capacity = 7;
  put(f.configFile, f.config);
  assert.deepEqual(f.preview().eligibility[0].targets, ['alto']);
  f.config.restrictions.allowedTargets = ['alto', 'medio'];
  put(f.configFile, f.config);
  assert.equal(f.command('review', { revision: f.current().revision, patch }).code, 1);
});

test('C13/C15/C34 · simulação sem efeitos diferencia orçamento, cobertura e grafo real', t => {
  const f = editor(t);
  for (const [route, minimum] of [['full', 26], ['short', 23]]) {
    const { simulation } = f.review({}, { route, slices: 10, risk: 'low', dataClass: 'synthetic' });
    assert.equal(simulation.minimum, minimum);
    assert.equal(simulation.limit, 40);
    assert.equal(simulation.eligibility.length, route === 'full' ? 8 : 5);
  }
  assert.equal(f.review({}, { slices: 61 }).simulation.error, 'CONFIG_SIZE_UNCOVERED');
  assert.equal(f.review({ restrictions: { limit: 25 } }, { slices: 10, route: 'full' }).simulation.error,
    'CONFIG_LIMIT_INSUFFICIENT');
  const real = f.review({}, { plan: f.plan }).simulation;
  const expected = f.preview();
  for (const key of ['minimum', 'limit', 'firstWave', 'ceiling', 'initialCapacity'])
    assert.deepEqual(real[key], expected[key]);
  assert.deepEqual(real.eligibility.map(({selected,preferred,alternatives,reason,...row})=>{
    assert.ok(row.targets.includes(selected));
    assert.ok(reason);
    assert.deepEqual(alternatives,row.targets.filter(id=>id!==selected));
    return row;
  }),expected.eligibility);
  assert.equal(existsSync(join(f.root, '.factory')), false);
});

test('C16/C30 · prévia de veto e controle ao vivo concordam para política já congelada', t => {
  const f = editor(t);
  f.begin();
  const initial = f.state().routing.digest;
  const safe = f.review({ parallelism: { default: 1 } });
  assert.equal(safe.impacts[0].veto, false);
  const reduction = { restrictions: { capacity: 4 } };
  assert.equal(f.review(reduction).impacts[0].veto, true);
  f.apply(reduction);
  f.wave('next', 'ROUTING_LIVE_VETO');
  assert.equal(f.state().routing.digest, initial);
  assert.deepEqual(f.starts(), []);
});

test('C27/C31 · preferência anterior é recuperável e somente regras obrigatórias impedem a abertura antiga', t => {
  const f = editor(t);
  f.config.prefer = { target: 'medio' };
  f.config.projects = { [f.root]: { prefer: { target: 'alto' } } };
  put(f.configFile, f.config);
  assert.equal(f.current().legacyPrefer.target, 'alto');
  f.apply({ prefer: { target: 'medio' } });
  assert.equal(f.current().config.projectPrefer.target, 'medio');
  f.apply({ prefer: null });
  assert.equal(f.current().config.projectPrefer ?? null, null);
  f.apply({ parallelism: { default: 1 } });
  assert.equal(f.current().config.projectPrefer.target, 'alto');
  delete f.plan.routing;
  Object.assign(f.plan, { capacity: 1, limit: 5, allowedProviders: ['provedor-a'],
    options: [{ provider: 'provedor-a', model: 'modelo-a', effort: 'medium', mode: 'modo-a',
      capabilities: ['read', 'write', 'test'], profile: 'development' }] });
  const begin = () => f.run('begin', put(f.planFile, f.plan));
  f.apply({ autonomy: 'manual' });
  assert.equal(begin().code, 1);
  f.apply({ parallelism: { default: 1 } });
  assert.equal(begin().code, 0);
  assert.equal(f.review({ autonomy: 'manual' }).impacts[0].veto, true);
});
