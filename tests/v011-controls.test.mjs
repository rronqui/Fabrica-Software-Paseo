import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fixture, project, put } from './v011-config.test.mjs';
import { assertion, phase, propose } from './v011-integration.test.mjs';
import { openRun } from '../core/store.mjs';

test('V11-AC24 · factory-proof é importável antes e depois de factory-wave', t => {
  const f = fixture(t);
  const orders = [['proof'], ['wave', 'proof'], ['proof', 'wave']];
  const results = orders.map(order => {
    const script = order.map(name => "await import('./core/factory-" + name + ".mjs')").join(';\n');
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: project, env: f.env, encoding: 'utf8', windowsHide: true, timeout: 5000,
    });
    assert.ifError(child.error);
    assert.equal(child.signal, null);
    return child.status === 0 ? 'ok' : child.stderr.match(/ReferenceError: .*/)?.[0] ?? child.status;
  });
  assert.deepEqual(results, orders.map(() => 'ok'));
});

for (const field of ['specialties', 'decisions']) {
  test('V11-AC02/03 · recusar antes de abrir / ' + field, t => {
    const f = fixture(t);
    const question = 'Preservar ordem?', answer = 'Sim';
    if (field === 'specialties') f.plan.specialties = ['unknown-specialty'];
    else f.plan.demand.decisions = [{ question, answer }, { answer, question }];
    const file = put(f.planFile, f.plan);
    const preview = f.cli('config', 'preview', f.root, file);
    const begin = f.run('begin', file);
    assert.deepEqual([preview.code, preview.body?.error, begin.code, openRun(f.root, f.runId).read().version],
      [1, 'ROUTING_PLAN_INVALID', 1, 0]);
  });
}

test('V11-AC21/22 · aceite RED distingue caixa do ID opaco também na releitura', t => {
  const f = fixture(t);
  f.begin();
  f.wave('next');
  const [red] = phase(f, 'RED');
  propose(f, red, assertion(f, 'slice'));
  const [{ assignmentId, proofDigest }] = f.wave('resume').slices;
  const decide = reviewer => f.run('accept', 'RED', 'slice', put(join(f.dir, 'decision.json'),
    { assignmentId, proofDigest, reviewer, reason: 'Asserção conferida' }));
  assert.equal(decide(red.executionId).code, 1);
  const reviewer = red.executionId.toUpperCase();
  assert.notEqual(reviewer, red.executionId);
  assert.equal(decide(reviewer).code, 0, 'ID distinto por caixa deve poder revisar');
  assert.equal(phase(f, 'RED')[0].acceptance.reviewer, reviewer);
  assert.equal(f.wave().slices[0].state, 'green');
});

test('V11-AC04/24 · status privado preserva política e vínculos, wave status só projeta a onda', t => {
  const f = fixture(t, 2);
  f.begin();
  const wave = f.wave('next');
  assert.equal(wave.occupied, 2);
  assert.ok(!('jobs' in wave) && !('routing' in wave));
  const { code, body } = f.run('status');
  const state = f.state();
  assert.equal(code, 0);
  assert.equal(body.routing?.digest, state.routing.digest);
  const bindings = ({ assignmentId, sliceId, executionId, correlation, workspaceId, revision }) =>
    [assignmentId, sliceId, executionId, correlation, workspaceId, revision];
  assert.deepEqual(body.jobs.map(bindings), state.jobs.map(bindings));
  assert.equal(f.wave().generation, wave.generation);
});

for (const channel of ['CLI', 'API']) {
  test('V11-AC04/24 · summary público por escopo e geração / ' + channel, async t => {
    const f = fixture(t, 2);
    f.begin();
    f.wave('next');
    const [a] = phase(f, 'RED');
    f.reply(a, 'BLOCKED');
    assert.equal(f.run('collect', a.assignmentId).code, 0);
    const run = openRun(f.root, f.runId);
    const snap = run.read();
    const { routingOperation } = await import('../core/routing-operation.mjs');
    const summary = channel === 'CLI' ? f.run('summary').body :
      (await routingOperation(run, snap, 'summary', [])).body;
    assert.deepEqual(Object.keys(summary).sort(), ['promotion', 'revision', 'stages', 'version']);
    assert.deepEqual([summary.version, summary.revision, summary.promotion], [1, snap.version, 'pending']);
    const stages = JSON.stringify(summary.stages);
    for (const label of ['RED', 'GREEN', 'filtro', 'ordem', 'resumo', 'completed', 'active', 'pending'])
      assert.ok(stages.includes(label), 'summary deve distinguir ' + label);
    for (const secret of [a.executionId, a.correlation, a.revision, 'Ensaio local'])
      assert.ok(!stages.includes(secret));
    assert.equal(run.read().version, snap.version);
  });
}

test('V11-AC04/24 · API da política 3 recusa summary de geração superada', async t => {
  const f = fixture(t);
  f.begin();
  const run = openRun(f.root, f.runId);
  const before = run.read();
  f.wave('next');
  assert.ok(run.read().version > before.version);
  const { factoryOperation } = await import('../core/factory-cli.mjs');
  await assert.rejects(factoryOperation(run, 'summary', [], before), /ROUTING_RESERVATION_CONFLICT/);
});
