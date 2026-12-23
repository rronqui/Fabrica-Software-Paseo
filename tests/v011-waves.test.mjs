import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import * as fs from 'node:fs';
import { inventory } from '../core/store.mjs';
import { prove } from '../core/proof.mjs';
import { accept, assertion, collect, green, original, phase, product, propose, reviewAndValidate,
  sharedGreen, sliceId, status, wrong } from './v011-integration.test.mjs';
import { fixture, put, read } from './v011-config.test.mjs';

function independent(f, n) {
  f.plan.slices = Array.from({ length: n }, (_, i) => ({
    id: 's' + i, criteria: [i + 1], tests: ['s' + i + '.test.mjs'], sources: ['s' + i + '.mjs'],
    dependsOn: [], reads: [], resources: [],
  }));
  f.plan.demand.criteria = f.plan.slices.map(s => 'Conferir ' + s.id);
}

test('V11-AC08 · duas prontas, consumidora aguarda integração e recurso serializa nos dois modos', t => {
  const f = fixture(t, 2);
  const p = f.preview();
  assert.deepEqual(p.firstWave, ['filtro', 'ordem']);
  assert.deepEqual(p.eligibility.filter(e => e.assignment === 'RED').map(e => e.sliceId),
    ['filtro', 'ordem', 'resumo']);
  f.plan.slices[0].resources = f.plan.slices[1].resources = ['db'];
  assert.deepEqual(f.preview().firstWave, ['filtro']);
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, f.config);
  assert.deepEqual(f.preview().firstWave, ['filtro']);
  assert.ok(!existsSync(f.runDir));
  assert.deepEqual(f.calls(), []);
});

test('V11-AC08 · dependências, cobertura, posse de testes, caixa e causalidade', t => {
  const f = fixture(t, 2);
  const original = f.plan.slices;
  for (const edit of [
    ([a]) => a.dependsOn.push('resumo'),
    ([a]) => a.dependsOn.push('missing'),
    ([a]) => { a.id = 'global'; },
    ([, b]) => { b.criteria = [1]; },
    ([, b]) => { b.tests = ['filtro.test.mjs']; },
    ([, b]) => { b.sources = ['FILTRO.mjs']; },
    ([, b]) => { b.sources = ['filtro.mjs']; },
    ([, , c]) => c.dependsOn.pop(),
  ]) {
    f.plan.slices = structuredClone(original);
    edit(f.plan.slices);
    f.preview('SLICE_GRAPH_INVALID');
    assert.equal(f.run('begin', f.planFile).code, 1);
    assert.ok(!existsSync(f.runDir));
  }
});

for (const [n, limit] of [[1,20], [5,20], [6,40], [15,40], [16,72], [30,72], [31,144], [60,144], [61,null]]) {
  test('V11-AC09 · dimensionamento para N=' + n, t => {
    const f = fixture(t, 2);
    independent(f, n);
    if (!limit) {
      f.preview('CONFIG_SIZE_UNCOVERED');
      assert.ok(!existsSync(f.runDir));
      return;
    }
    const p = f.preview();
    const m = 2 * n + 3;
    assert.deepEqual([p.sliceCount, p.minimum, p.limit, p.theoreticalMaximum, p.margin], [n, m, limit, 3*m, limit-m]);
    assert.equal(p.eligibility.length, m);
    assert.deepEqual(p.firstWave, f.plan.slices.slice(0, 3).map(s => s.id));
  });
}

test('V11-AC09/10 · taskCount proibido e teto da rota completa sem aumento implícito', t => {
  const f = fixture(t, 2);
  f.full();
  independent(f, 15);
  f.plan.taskCount = 1;
  f.preview('ROUTING_PLAN_INVALID');
  delete f.plan.taskCount;
  for (const [n, limit, minimum] of [[15,35,36], [30,64,66]]) {
    independent(f, n);
    f.plan.limit = limit;
    f.preview('CONFIG_LIMIT_INSUFFICIENT');
    assert.equal(f.run('begin', f.planFile).code, 1);
    f.plan.limit = minimum;
    const p = f.preview();
    assert.deepEqual([p.limit, p.minimum, p.margin], [minimum, minimum, 0]);
  }
});

test('V11-AC10/21 · duas correções disputam uma intenção livre, protegendo as sete primeiras restantes', async t => {
  const f = fixture(t, 2);
  f.plan.limit = 10;
  f.begin();
  assert.equal(f.wave('next').remaining, 8);
  const jobs = f.state().jobs;
  assert.equal(jobs.length, 2);
  for (const j of jobs) {
    f.reply(j, 'BLOCKED');
    f.run('collect', j.assignmentId);
  }
  f.cli('wave', 'resume', f.root, f.runId);
  const retry = id => ['request', f.root, f.runId, 'RED', id, 'corrigir proposta recusada'];
  const codes = await f.race(retry('filtro'), retry('ordem'));
  assert.deepEqual(codes.sort(), [0, 1]);
  const after = f.state().jobs;
  assert.equal(after.length, 3);
  const last = after[2];
  const first = jobs.find(j => j.assignmentId === last.previousAssignmentId);
  assert.equal(last.routingDecision.selected, first.routingDecision.selected);
  assert.notEqual(last.correlation, first.correlation);
  assert.equal(f.cli(...retry(first === jobs[0] ? 'ordem' : 'filtro')).code, 1);
  assert.equal(f.wave().remaining, 7);
  assert.equal(f.starts().length, 3);
});

test('V11-AC11 · inicial de três, teto oito, estático e status sem efeito', t => {
  const f = fixture(t, 2);
  independent(f, 12);
  f.config.parallelism.mode = 'static';
  f.config.optimization.mode = 'off';
  put(f.configFile, f.config);
  const p = f.preview();
  assert.deepEqual([p.initialCapacity, p.ceiling], [3, 8]);
  f.begin();
  const first = f.wave('next');
  assert.deepEqual([first.capacity, first.occupied, first.remaining], [3, 3, 37]);
  const view = f.wave();
  assert.deepEqual(view, f.wave());
  assert.equal(f.wave('resume').capacity, 3);
  assert.equal(f.starts().length, 3);
});

// Unidades puras da regra 1. Eventos de teste não são gravados como histórico real.
test('V11-AC11 · só uma transição por onda e por saturação, sem cancelar ativos', async t => {
  const f = fixture(t, 2);
  independent(f, 12);
  const p = f.preview();
  assert.equal(p.initialCapacity, 3);
  const { advanceCapacity } = await import('../core/factory-scheduler.mjs');
  const clean = { kind: 'integrated', waiting: true, conflict: false, reentries: 0 };
  const events = [{ ...clean, id: 'a' }, { ...clean, id: 'b' }, { kind: 'saturation', id: 'c' }];
  for (const mode of ['adaptive', 'static']) {
    let state = { capacity: p.initialCapacity, ceiling: p.ceiling, streak: 0, parallelism: { ...f.config.parallelism, mode } };
    const series = [];
    for (const event of events) {
      state = advanceCapacity(state, event);
      const restored = JSON.parse(JSON.stringify(state));
      assert.deepEqual(advanceCapacity(restored, event), state);
      series.push(state.capacity);
    }
    assert.deepEqual(series, mode === 'adaptive' ? [3, 4, 2] : [3, 3, 3]);
    assert.equal(advanceCapacity(state, { kind: 'failure', id: 'd' }).capacity, state.capacity);
  }
});

test('V11-AC12 · amostra distinta, janela de cinco, pico observado e teto', async t => {
  const f = fixture(t);
  f.config.optimization.mode = 'auto';
  put(f.configFile, f.config);
  const p = f.preview();
  assert.deepEqual([p.optimization.sampleCount, p.optimization.recommended, p.initialCapacity], [0, 3, 3]);
  const { recommendCapacity } = await import('../core/factory-optimization.mjs');
  const { input, records } = history(f);
  const four = records.slice(0, 4);
  const ignored = [four[0], ...[{ kind: 'drill' }, { dataClass: 'synthetic' }, { kind: undefined },
    { workspace: 'worktree' }, { risk: 'high' }, { root: f.dir }].map((patch, i) =>
    ({ ...records[4], runId: 'ignored' + i, ...patch }))];
  const decision = (records, ceiling = 8) => recommendCapacity({ ...input, records, ceiling });
  assert.equal(decision([...four, ...ignored]).sampleCount, 4);
  assert.equal(decision([...four, ...ignored]).initialCapacity, 3);
  assert.equal(decision([...records, ...ignored]).initialCapacity, 4);
  assert.equal(decision(records, 3).initialCapacity, 3);
  assert.equal(decision(records.map(r => ({ ...r, peak: 2 }))).initialCapacity, 3);
});

function history(f) {
  const key = { root: f.root, risk: 'low', workspace: 'shared', rule: 1 };
  const input = { ...key, mode: 'auto', base: 3, ceiling: 8 };
  const records = Array.from({ length: 5 }, (_, i) => ({
    ...key, runId: 'sample' + i, kind: 'real', dataClass: 'internal', endedAt: '2026-01-0' + (i + 1) + 'T12:00:00Z',
    peak: 5, sliceCount: 10, reentries: [0, 1, 2, 3, 1][i], saturation: false,
    terminalFailure: false, blockingFinding: false, complete: true,
  }));
  return { input, records };
}

test('V11-AC13 · observar, desligar e recuar com histórico incompleto ou adverso', async t => {
  const f = fixture(t);
  const p = f.preview();
  assert.equal(p.optimization.mode, 'observe');
  const { recommendCapacity } = await import('../core/factory-optimization.mjs');
  const { input, records } = history(f);
  const decide = (mode, patch = {}) => recommendCapacity({ ...input, mode,
    records: [{ ...records[0], runId: 'older', endedAt: '2025-12-31T12:00:00Z' },
      ...records.slice(0, 4), { ...records[4], ...patch }].reverse() });
  const observation = decide('observe');
  assert.deepEqual([observation.recommended, observation.initialCapacity], [4, 3]);
  assert.equal(decide('off').initialCapacity, 3);
  assert.equal(decide('auto').initialCapacity, 4);
  for (const bad of [{ reentries: 2 }, { saturation: true }, { terminalFailure: true },
    { blockingFinding: true }, { complete: false }, { peak: undefined }]) {
    assert.equal(decide('auto', bad).recommended, 3);
  }
  f.config.optimization.mode = 'off';
  put(f.configFile, f.config);
  assert.deepEqual(f.preview().eligibility, p.eligibility);
});

for (const [method, after, code] of [
  ['renameSync', false, 'EBUSY'], ['renameSync', true, 'crash'],
  ['openSync', false, 'ENOSPC'], ['openSync', true, 'crash'],
]) test('V11-AC20 · diário / ' + method + ' / ' + code, async t => {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  propose(f, job, green);
  const target = product(f, 'filtro.mjs');
  f.mock.fault = { method, target, after, code };
  collect(f, job);
  if (!f.calls().some(c => c.op === 'fault')) f.cli('wave', 'resume', f.root, f.runId);
  assert.ok(f.calls().some(c => c.op === 'fault' && c.code === code));
  delete f.mock.fault;
  if (after) {
    // Um arquivo reaparecido ou alterado pertence ao usuário até prova contrária.
    put(target, wrong);
    await f.race(['wave', 'resume', f.root, f.runId]);
    assert.equal(read(target), wrong);
    assert.ok(f.wave().pending.length || status(f).includes('blocked'));
  } else {
    f.cli('wave', 'resume', f.root, f.runId);
    if (!fs.existsSync(target)) assert.ok(f.wave().pending.length);
    else assert.ok([original, green].includes(read(target)));
  }
  const before = inventory(f.root);
  f.cli('wave', 'resume', f.root, f.runId);
  assert.deepEqual(inventory(f.root), before);
  assert.equal(f.starts().length, 2);
  assert.equal(f.run('promote').code, 1);
  assert.equal(read(product(f, 'filtro.test.mjs')), assertion(f, 'slice'));
});

for (const recreated of [false, true]) test('V11-AC20 · resume após ENOSPC / ' +
  (recreated ? 'destino recriado com bytes iguais' : 'retomada sem nova reserva'), t => {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  const target = product(f, 'filtro.mjs');
  propose(f, job, green);
  assert.equal(collect(f, job).code, 0);
  f.mock.fault = { method: 'openSync', target, code: 'ENOSPC' };
  const interrupted = f.cli('wave', 'resume', f.root, f.runId);
  delete f.mock.fault;
  assert.equal(interrupted.code, 1);
  assert.equal(f.calls().filter(c => c.op === 'fault' && c.code === 'ENOSPC').length, 1);
  const row = f.state().journal.find(r => r.assignmentId === job.assignmentId);
  assert.equal(row?.status, 'BACKED_UP');
  assert.equal(fs.existsSync(target), false);
  const backup = product(f, row.name + '.backup');
  const staged = product(f, row.name + '.data');
  assert.equal(read(backup), original);
  assert.equal(read(staged), green);
  if (recreated) put(target, green);
  const identity = () => fs.statSync(target, { bigint: true }).ino;
  const saved = join(f.dir, 'versao-do-usuario.mjs');
  if (recreated) {
    const inode = identity();
    for (let i = 0; i < 2; i++) {
      const result = f.cli('wave', 'resume', f.root, f.runId);
      const view = f.wave();
      assert.deepEqual([view.remaining, f.starts().length], [18, 2]);
      assert.equal(read(product(f, 'filtro.test.mjs')), assertion(f, 'slice'));
      assert.equal(result.code, 1);
      assert.ok(['RECOVERY_REQUIRED', 'INTEGRATION_CONFLICT'].includes(result.body.error));
      assert.ok(view.pending.some(p => p.kind === 'file' && p.reason));
      assert.notEqual(view.slices[0].state, 'integrated');
      assert.equal(read(backup), original);
      assert.equal(read(staged), green);
      assert.equal(f.run('promote').code, 1);
      assert.equal(read(target), green);
      assert.equal(identity(), inode);
    }
    // O usuário conserva a criação externa fora do produto e libera o destino.
    fs.renameSync(target, saved);
    assert.equal(fs.statSync(saved, { bigint: true }).ino, inode);
  }
  let inode;
  for (let i = 0; i < 2; i++) {
    const result = f.cli('wave', 'resume', f.root, f.runId);
    const view = f.wave();
    assert.deepEqual([view.remaining, f.starts().length], [18, 2]);
    assert.equal(read(product(f, 'filtro.test.mjs')), assertion(f, 'slice'));
    if (recreated) assert.equal(read(saved), green);
    assert.deepEqual([result.code, result.body.error, view.slices[0].state, view.pending.length],
      [0, null, 'integrated', 0], recreated ? 'resume deve prosseguir após a retirada do conflito pelo usuário' :
        'resume deve concluir a criação pendente e comprovar GREEN');
    assert.equal(f.state().journal.filter(r => r.assignmentId === job.assignmentId &&
      r.status === 'COMMITTED').length, 1);
    inode ??= identity();
    assert.equal(read(target), green);
    assert.equal(identity(), inode);
  }
});

test('V11-AC23 · mesmo grafo compartilhado, TAP acumulado e entrega local sem republicação', t => {
  const f = fixture(t, 2);
  const jobs = sharedGreen(f);
  for (const j of jobs.toReversed()) {
    propose(f, j, green);
    collect(f, j);
  }
  f.wave('resume');
  assert.deepEqual(status(f), ['integrated', 'integrated', 'ready']);
  f.wave('next');
  const c = phase(f, 'RED').at(-1);
  assert.equal(sliceId(c), 'resumo');
  propose(f, c, assertion(f, 'resumo'));
  collect(f, c);
  f.wave('resume');
  accept(f, [f.wave().slices[2]]);
  f.wave('next');
  const last = phase(f, 'GREEN').at(-1);
  propose(f, last, green);
  collect(f, last);
  f.wave('resume');
  assert.deepEqual(status(f), Array(3).fill('integrated'));
  const validator = reviewAndValidate(f, 2);
  const final = inventory(f.root);
  assert.equal(validator.revision, final.digest);
  const identity = fs.statSync(product(f, 'filtro.mjs'), { bigint: true });
  assert.equal(f.run('promote').code, 0);
  assert.equal(f.run('promote').code, 0);
  assert.equal(fs.statSync(product(f, 'filtro.mjs'), { bigint: true }).ino, identity.ino);
  assert.deepEqual(inventory(f.root), final);
  assert.equal(f.starts().length, 9);
  assert.equal(prove(f.root, f.plan.slices.flatMap(s => s.tests), 'GREEN').revision, final.digest);
});
