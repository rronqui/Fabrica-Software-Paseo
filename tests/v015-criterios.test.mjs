import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs, { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../core/factory-config.mjs';
import { livePolicy, projectExample } from '../core/factory-plan.mjs';
import { authorize } from '../core/project-access.mjs';
import { resolveProjectConfig } from '../core/project-config.mjs';
import { projectCommand } from '../core/project-service.mjs';
import { readProject } from '../core/project-store.mjs';
import { disposable } from './v011-compat.test.mjs';
import { fixture, put, read } from './v011-config.test.mjs';

// O servidor e o motor no processo do teste leem o mesmo perfil descartável
// da CLI offline. Não consultar o cadastro ou a configuração Git do operador.
function setup(t, index) {
  const f = fixture(t, index);
  for (const key of ['HOME', 'USERPROFILE', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_NOSYSTEM', 'GIT_CEILING_DIRECTORIES']) {
    const before = process.env[key];
    process.env[key] = f.env[key];
    t.after(() => { if (before === undefined) delete process.env[key]; else process.env[key] = before; });
  }
  let sequence = 0;
  const current = (root = f.root) => projectCommand('read', root);
  const review = (patch, simulation) => projectCommand('preview', f.root, {
    revision: current().revision, patch, ...(simulation && { simulation }),
  });
  function apply(patch) {
    const { revision, previewId } = review(patch);
    return projectCommand('apply', f.root, { patch, revision, previewId, operationId: 'criterios-015-' + ++sequence });
  }
  return { ...f, current, review, apply, save: () => put(f.configFile, f.config) };
}

test('C01 · herda o cadastro de referência sem criar política ou ativar o esforço extraordinário', t => {
  const f = setup(t);
  const { config } = f;
  config.targets.push({ ...config.targets[1], id: 'extra', effort: 'xhigh' });
  for (const target of config.targets) target.allowedData = ['synthetic', 'internal'];
  config.profiles.high = { strategy: 'balanced', restrictions: { minQualityClass: 3, allowedTargets: ['alto'] } };
  Object.assign(config.parallelism, { increaseAfter: 2, decreaseFactor: 0.5 });
  config.sizing.tiers = [5, 15, 30, 60].map((upTo, i) => ({ upTo, limit: [16, 40, 72, 128][i] }));
  f.save();
  const before = read(f.configFile);
  const view = f.current();
  assert.deepEqual(view.config, { ...config, projectPrefer: null });
  assert.deepEqual(view.patch, {});
  assert.equal(view.simulation.autonomy, 'manual');
  assert.equal(view.simulation.initialCapacity, 3);
  assert.equal(view.simulation.ceiling, 8);
  for (const risk of ['low', 'high']) {
    const rows = view.risks[risk].eligibility;
    assert.equal(rows.length, 8);
    for (const row of rows) assert.deepEqual(row.targets, risk === 'low' ? ['medio', 'alto'] : ['alto']);
  }
  assert.deepEqual(readdirSync(dirname(f.configFile)), ['factory.json']);
  assert.equal(read(f.configFile), before);
  assert.equal(existsSync(join(f.root, '.factory')), false);
});

test('C03/C12 · dois workspaces e worktree compartilham política, clone e pasta independente não', async t => {
  const f = setup(t, 2);
  const patch = { parallelism: { default: 2, workspace: 'worktree' } };
  assert.equal(f.current().worktree, false);
  assert.throws(() => f.review(patch), /WORKTREE_BASE_MISMATCH/);
  disposable(f);
  f.config.parallelism.workspace = 'shared';
  f.save();
  const tree = join(f.dir, 'outra'), clone = join(f.dir, 'clone'), outside = join(f.dir, 'avulsa');
  const git = (...args) => execFileSync('git', args, { cwd: f.root, env: f.env, windowsHide: true });
  git('worktree', 'add', '--quiet', '--detach', tree);
  git('clone', '--quiet', '--local', '--no-hardlinks', f.root, clone);
  mkdirSync(outside);
  const visible = new Map([['a', f.root], ['b', process.platform === 'win32' ? f.root.toUpperCase() : f.root], ['t', tree]]);
  const entries = () => [...visible].map(([id, workspaceDirectory]) => ({ id, workspaceDirectory }));
  const ctx = { account: { id: 'operador', service: false, permissions: ['workspace.read','daemon.manage'] },
    paseo: { workspaces: { ref: id => ({ refresh: async () => entries().find(row => row.id === id) }),
      list: async () => ({ entries: entries(), pageInfo: { hasMore: false } }) } } };
  const saved = f.apply(patch);
  assert.equal(saved.worktree, true);
  for (const id of visible.keys()) {
    const {root, actor} = await authorize(ctx, id);
    const view = projectCommand('read', root, {}, actor);
    assert.deepEqual(view.patch, patch);
    assert.deepEqual(readProject(root), readProject(f.root));
    assert.equal(view.revision, saved.revision);
  }
  for (const root of [clone, outside]) assert.deepEqual(f.current(root).patch, {});
  const stale=f.review({parallelism:{default:1}});
  const opened=f.cli('begin',tree,f.runId,put(join(f.dir,'linked.json'),f.plan));
  assert.equal(opened.code,0,opened.body?.error);
  assert.throws(()=>projectCommand('apply',f.root,{
    patch:stale.patch,revision:stale.revision,previewId:stale.previewId,operationId:'linked-conflict'
  }),/CONFLICT/);
  assert.equal(f.current().impacts.length,0);
  assert.ok(f.current().warnings.includes('PROJECT_LINKED_SCOPE'));
  visible.delete('a');
  visible.delete('b');
  await assert.rejects(authorize(ctx, 't'), /DENIED/);
  put(join(outside, '.git'), 'gitdir: ' + join(f.root, '.git') + '\n');
  assert.throws(() => projectCommand('apply', outside, {}), /PROJECT_IDENTITY_UNKNOWN/);
  assert.equal(f.current().revision, saved.revision);
});

test('C07 · revisão recusa restrições inviáveis e autoridades incompatíveis sem publicar', t => {
  const f = setup(t);
  for (const [restrictions, reason] of [
    [{ allowedTargets: ['medio'] }, /ROUTING_POLICY_EMPTY/],
    [{ minQualityClass: 3, maxQualityClass: 2 }, /ROUTING_POLICY_EMPTY|CONFIG_INVALID/],
    [{ allowedProviders: ['nao-concedido'] }, /ROUTING_REFERENCE_INVALID/],
    [{ allowedData: ['confidencial'] }, /ROUTING_REFERENCE_INVALID/],
  ]) assert.throws(() => f.review({ restrictions }), reason, JSON.stringify(restrictions));
  f.config.targets[1].authority = 'outro-host';
  f.save();
  assert.throws(() => f.review({}), /ROUTING_POLICY_EMPTY/);
  assert.equal(existsSync(join(dirname(f.configFile), 'projects')), false);
});

test('C08 · oito atividades, perfis fixo e equilibrado nos dois riscos e exclusões da rota curta', t => {
  const f = setup(t);
  const keys = Object.keys(f.config.profiles.low.preferByAssignment);
  assert.equal(keys.length, 8);
  const map = Object.fromEntries(keys.map((key, i) => [key, i % 2 ? 'alto' : 'medio']));
  for (const risk of ['low','high']) for (const strategy of ['fixed','balanced']) {
    const profile = { strategy, restrictions: { allowedTargets: ['medio','alto'] },
      ...(strategy === 'fixed' ? { fixedByAssignment: map } : { preferByAssignment: map }) };
    for (const route of ['full','short']) {
      const { simulation } = f.review({ profiles: { [risk]: profile } }, { route, risk, slices: 1 });
      const expected = (route === 'short' ? keys.slice(3) : keys).map(assignment => ({
        assignment, targets: strategy === 'fixed' ? [map[assignment]] : ['medio','alto'], preferred: map[assignment],
        selected: map[assignment], reason: strategy==='fixed'?'FIXED':'PREFERENCE',
        alternatives: strategy==='fixed'?[]:['medio','alto'].filter(id=>id!==map[assignment]),
      }));
      assert.deepEqual(simulation.eligibility, expected, [risk, strategy, route].join('/'));
    }
  }
});

test('C10 · reduzir autonomia vale no próximo controle e recuperar não supera o teto inicial', t => {
  const f = setup(t);
  f.apply({ autonomy: 'advance' });
  f.begin();
  const frozen = f.state();
  assert.equal(frozen.routing.autonomy, 'advance');
  for (const [autonomy, expected] of [['manual','manual'], ['recover','advance']]) {
    const saved = f.apply({ autonomy });
    assert.equal(saved.impacts[0].autonomy, expected);
    assert.equal(livePolicy(frozen), expected);
  }
  assert.deepEqual(f.starts(), []);
  assert.deepEqual(f.state(), frozen);
});

test('C12 · o simulador do editor recomenda na quinta amostra comparável e só aplica em automático', t => {
  const f = setup(t);
  const records = Array.from({length: 5}, (_, i) => ({
    runId: 'historico-' + i, root: f.root, kind: 'real', dataClass: 'internal', rule: 2, risk: 'low', workspace: 'shared',
    endedAt: '2026-01-0' + (i + 1) + 'T12:00:00Z', peak: 5, sliceCount: 10, reentries: 0,
    saturation: false, terminalFailure: false, blockingFinding: false, complete: true,
  }));
  for (const mode of ['observe','auto']) {
    f.apply({ optimization: { mode } });
    const policy = resolveProjectConfig(f.root, loadConfig(f.root));
    for (const count of [4, 5]) {
      const sample = [...records.slice(0,count), { ...records[4], runId:'outra-regra',rule:1 }];
      const { optimization, initialCapacity } = projectExample(f.root, policy,
        { risk:'low',route:'full',slices:10,dataClass:'synthetic' },sample);
      assert.deepEqual(optimization, {mode,sampleCount:count,recommended: count === 5 ? 4 : 3,
        reason: count === 5 ? 'median' : 'OPTIMIZATION_BASELINE'});
      assert.equal(initialCapacity, count === 5 && mode === 'auto' ? 4 : 3);
    }
  }
});

test('C14 · teto inclusivo, preço zero e preço ausente concordam na tela e na prévia do motor', t => {
  const f = setup(t);
  const [medium, high] = f.config.targets;
  high.cost = { amount: 0, currency: 'USD', unit: 'request' };
  medium.cost = { ...high.cost, amount: 2 };
  f.save();
  for (const [maxCost, allowed] of [[2,['medio','alto']], [0,['alto']]]) {
    const view = f.apply({ restrictions: { maxCost } });
    assert.deepEqual(view.risks.low.eligibility[0].targets, allowed);
    for (const row of f.preview().eligibility) assert.deepEqual(row.targets, allowed);
  }
  delete medium.cost;
  f.save();
  assert.deepEqual(f.current().risks.low.eligibility[0].targets, ['alto']);
  assert.deepEqual(f.preview().eligibility[0].targets, ['alto']);
  for (const mismatch of [{currency:'EUR'}, {unit:'token'}]) {
    medium.cost = { ...high.cost, ...mismatch };
    f.save();
    assert.throws(() => f.review({ restrictions: { maxCost: 2 } }), /ROUTING_COST_BASIS/);
    f.preview('ROUTING_COST_BASIS');
  }
  medium.cost = { ...high.cost, amount: -1 };
  f.save();
  assert.throws(() => f.current(), /CONFIG_INVALID/);
  f.validate('CONFIG_INVALID');
});

test('C09/C29/C37 · revinculação interrompida revalida permissões e teto sem perder o pedido salvo', t => {
  const f = setup(t);
  f.config.targets.push({ ...f.config.targets[1], id: 'extra', effort: 'xhigh' });
  f.save();
  f.apply({ parallelism: { default: 5 }, profiles: { low: { restrictions: { allowedTargets: ['alto', 'extra'] } } } });
  const moved = join(f.dir, 'movido');
  fs.renameSync(f.root, moved);
  const bind = (body = {}) => projectCommand('rebind', moved, body);
  const operationId = 'recuperar-vinculo';
  const request = { confirm: true, operationId, previewId: bind().previewId };
  const rename = fs.renameSync;
  const fault = t.mock.method(fs, 'renameSync', (from, to) => {
    if (to.endsWith('.json.bak')) throw Error('DISK_FULL');
    rename(from, to);
  });
  assert.throws(() => bind(request), /DISK_FULL/);
  fault.mock.restore();
  f.config.restrictions.capacity = 3;
  f.save();
  const retry = bind();
  assert.equal(retry.retryOperationId, operationId);
  assert.equal(retry.after.requestedDefault, 5);
  assert.equal(retry.after.config.parallelism.default, 3);
  assert.ok(retry.after.warnings.includes('PROJECT_REVIEW_REQUIRED'));
  assert.throws(() => bind(request), /CONFLICT/);
  assert.throws(() => bind({ ...request, operationId: 'outra-operacao', previewId: retry.previewId }), /CONFLICT/);
  const after = bind({ ...request, previewId: retry.previewId });
  assert.deepEqual(after.config, retry.after.config);
  assert.deepEqual(after.risks, retry.after.risks);
  assert.deepEqual(projectCommand('status', moved, { operationId }), { applied: true, revision: 2 });
});
