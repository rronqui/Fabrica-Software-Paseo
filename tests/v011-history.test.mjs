import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import * as fs from 'node:fs';
import { fixture, put, read } from './v011-config.test.mjs';
import { accept, assertion, collect, green, phase, propose, sharedGreen } from './v011-integration.test.mjs';
import { openRun } from '../core/store.mjs';

for (const change of ['conteúdo', 'substituição']) {
  test('V11-AC04 · corrupção antiga após confirmação e cache / ' + change, t => {
    const f = fixture(t, 2);
    f.begin();
    const run = openRun(f.root, f.runId);
    run.confirm(1);
    f.wave('next');
    const latest = run.read();
    assert.ok(latest.version > 4);
    run.confirm(latest.version);
    const file = join(f.runDir, 'checkpoints', '2', 'checkpoint.json');
    const raw = read(file);
    const bad = raw.replace('"generation":2', '"generation":9');
    assert.notEqual(raw, bad);
    const stat = fs.statSync(file);
    if (change === 'substituição') fs.renameSync(file, join(f.dir, 'copia.json'));
    put(file, bad);
    fs.utimesSync(file, stat.atime, stat.mtime);
    const rejected = action => {
      try { action(); return false; }
      catch (e) { return e.code === 'ROUTING_CHECKPOINT_INVALID'; }
    };
    const cached = rejected(() => run.confirm(latest.version));
    const fresh = rejected(() => openRun(f.root, f.runId).read());
    f.reply(latest.value.jobs[0], 'BLOCKED');
    const mutation = collect(f, latest.value.jobs[0]);
    assert.deepEqual([cached, fresh, mutation.code,
      fs.existsSync(join(f.runDir, 'checkpoints', String(latest.version + 1)))], [true, true, 1, false]);
  });
}

test('V11-AC11/21 · handles reservam vagas sem atestar simultaneidade', t => {
  const f = fixture(t, 2);
  f.begin();
  const view = f.wave('next');
  assert.deepEqual([view.occupied, view.remaining], [2, 18]);
  const peak = () => f.state().waves[0].peaks.RED;
  const first = peak();
  const inspected = f.calls().some(c => c.op === 'inspect');
  const jobs = phase(f, 'RED');
  for (const job of [...jobs, jobs[0]]) collect(f, job);
  assert.ok(f.calls().filter(c => c.op === 'inspect').length >= 3);
  assert.equal(f.wave().occupied, 2);
  assert.equal(peak(), 2, 'duas sessões observadas em execução');
  assert.ok(inspected || first == null || first === 0, 'sem observação os handles não comprovam pico');
});

test('V11-AC11/12/13 · término anterior ao segundo envio não conta como sobreposição', async t => {
  const f = fixture(t, 2);
  f.plan.capacity = 2;
  f.begin();
  const { assignmentId } = await import('../core/factory-state.mjs');
  const first = { assignmentId: assignmentId('RED', 'filtro', 1), routingKey: 'RED', revision: f.state().current.digest };
  // Resposta imediata desde a criação de A. B só nasce depois, com A ainda sem coleta.
  f.reply(first, 'BLOCKED');
  f.wave('next');
  const [a, b] = phase(f, 'RED');
  assert.equal(a.assignmentId, first.assignmentId);
  collect(f, b);
  collect(f, a);
  assert.equal(phase(f, 'RED')[0].result.status, 'BLOCKED');
  const peak = f.state().waves[0].peaks.RED;
  assert.ok(peak == null || peak <= 1, 'pico sem sobreposição deve ser no máximo 1, recebido ' + peak);
});

test('V11-AC12/13 · onda histórica sem evidência temporal não permite aumento automático', async t => {
  const f = fixture(t, 2);
  f.plan.capacity = 2;
  for (const job of sharedGreen(f)) propose(f, job, green);
  f.wave('resume');
  const state = f.state();
  const wave = state.waves[0];
  assert.ok(wave.integrated);
  // Reconstituir uma onda antiga que só guardou totais e ordinais, sem observações de tempo.
  state.waves = [{ id: wave.id, ids: wave.ids, capacity: 2, integrated: true, proof: wave.proof,
    peaks: { RED: 2, GREEN: 2 }, reentries: 0, saturation: false, conflict: false }];
  state.jobs = state.jobs.map(({ assignmentId, state, sliceId, phase }) => ({ assignmentId, state, sliceId, phase }));
  const { metrics, recommendCapacity } = await import('../core/factory-optimization.mjs');
  const { peak } = metrics(state);
  const key = { root: f.root, rule: 1, risk: 'low', workspace: 'shared' };
  const records = Array.from({ length: 5 }, (_, i) => ({ ...key, kind: 'real', dataClass: 'internal',
    runId: 'ficticio-' + i, endedAt: '2026-01-0' + (i + 1) + 'T00:00:00Z', sliceCount: 2, reentries: 0,
    saturation: false, terminalFailure: false, blockingFinding: false, complete: true, peak: i === 4 ? peak : 2 }));
  const result = recommendCapacity({ ...key, records, base: 1, ceiling: 2, mode: 'auto' });
  assert.deepEqual([peak, result.initialCapacity, result.reason], [null, 1, 'OPTIMIZATION_BASELINE']);
});

function failPhase(f, key) {
  const job = phase(f, key).at(-1);
  f.reply(job, 'BLOCKED');
  assert.equal(f.wave('resume').slices[0].state, 'blocked');
  return job;
}

test('V11-AC10/15/21 · teto de três reentradas por tarefa acumula RED e GREEN', t => {
  const f = fixture(t);
  f.begin();
  f.wave('next');
  const retry = key => f.run('request', key, 'slice', 'corrigir ' + key);
  const ids = [];
  for (let i = 0; i < 2; i++) {
    ids.push(failPhase(f, 'RED').assignmentId);
    assert.equal(retry('RED').code, 0);
  }
  propose(f, phase(f, 'RED').at(-1), assertion(f, 'slice'));
  accept(f, f.wave('resume').slices);
  f.wave('next');
  ids.push(failPhase(f, 'GREEN').assignmentId);
  assert.equal(retry('GREEN').code, 0);
  const last = failPhase(f, 'GREEN');
  collect(f, last);
  assert.equal(last.executionAttempt, 2);
  const before = f.wave();
  const fourth = retry('GREEN');
  const state = f.state();
  assert.deepEqual([fourth.code, f.wave().remaining, state.jobs.length, f.starts().length], [1, before.remaining, 5, 5]);
  assert.deepEqual(state.jobs.filter(j => j.reentryId).map(j => j.reentryId), ids);
  assert.equal(state.waves[0].reentries, 3);
});

test('V11-AC10/15/21 · ausência consome intenção e retry preserva o contador de correções', t => {
  const f = fixture(t);
  f.begin();
  const revoked = structuredClone(f.config);
  revoked.restrictions.allowedTargets = ['alto'];
  f.mock.revokeOnIntent = revoked;
  f.wave('next', 'ROUTING_LIVE_VETO');
  delete f.mock.revokeOnIntent;
  put(f.configFile, f.config);
  const [first] = phase(f, 'RED');
  assert.equal(first.state, 'absent');
  assert.equal(f.run('retry-absent', first.assignmentId).code, 0);
  const failed = failPhase(f, 'RED');
  assert.equal(f.run('request', 'RED', 'slice', 'corrigir teste').code, 0);
  const third = phase(f, 'RED').at(-1);
  propose(f, third, assertion(f, 'slice'));
  accept(f, f.wave('resume').slices);
  f.wave('next');
  const [author] = phase(f, 'GREEN');
  propose(f, author, green);
  f.wave('resume');
  f.wave('resume');
  const state = f.state();
  assert.equal(f.wave().remaining, 16);
  assert.equal(state.waves[0].reentries, 1);
  assert.deepEqual(state.jobs.map(j => j.executionAttempt), [1, 2, 3, 1]);
  const progress = state.progress?.find(p => p.taskId === 'slice');
  assert.deepEqual({
    attempts: state.jobs.map(j => j.attempt),
    correction: third.reentryId,
    total: progress?.attempt,
    ids: progress?.reentryIds,
    integration: state.waves[0].integrationAttempt ?? state.integration?.attempt,
  }, {
    attempts: [0, 0, 1, 1], correction: failed.assignmentId, total: 1, ids: [failed.assignmentId], integration: 1,
  });
});

test('V11-AC10/15/21 · ausência de uma correção não duplica o ID na retomada', t => {
  const f = fixture(t);
  f.begin();
  f.wave('next');
  const failed = failPhase(f, 'RED');
  const revoked = structuredClone(f.config);
  revoked.restrictions.allowedTargets = ['alto'];
  f.mock.revokeOnIntent = revoked;
  assert.equal(f.run('request', 'RED', 'slice', 'rever teste').code, 1);
  delete f.mock.revokeOnIntent;
  put(f.configFile, f.config);
  const absent = phase(f, 'RED').at(-1);
  assert.equal(absent.state, 'absent');
  assert.equal(f.run('retry-absent', absent.assignmentId).code, 0);
  assert.equal(f.run('retry-absent', absent.assignmentId).code, 1);
  const state = f.state();
  const [, correction, retry] = state.jobs;
  assert.deepEqual([f.starts().length, f.wave().remaining, retry.executionAttempt, state.waves[0].reentries],
    [2, 17, 3, 1]);
  assert.deepEqual([correction.reentryId, retry.reentryId, correction.attempt, retry.attempt,
    state.progress?.find(p => p.taskId === 'slice')?.reentryIds],
  [failed.assignmentId, failed.assignmentId, 1, 1, [failed.assignmentId]]);
});
