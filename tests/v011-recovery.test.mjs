import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import * as fs from 'node:fs';
import { fixture, put, read } from './v011-config.test.mjs';
import { accept, assertion, collect, green, original, phase, product, propose, sharedGreen, wrong } from './v011-integration.test.mjs';
import { disposable } from './v011-compat.test.mjs';
import { openRun } from '../core/store.mjs';

test('V11-AC20 · ENOSPC após backup retém a raiz entre processos, inclusive contra begin', t => {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  const target = product(f, 'filtro.mjs');
  propose(f, job, green);
  assert.equal(collect(f, job).code, 0);
  const open = runId => f.cli('begin', f.root, runId, put(join(f.dir, runId + '.json'), { ...f.plan, runId }));
  assert.equal(open('vizinho').code, 0);
  f.mock.fault = { method: 'openSync', target, code: 'ENOSPC' };
  const interrupted = f.cli('wave', 'resume', f.root, f.runId);
  delete f.mock.fault;
  assert.equal(interrupted.code, 1);
  assert.ok(f.calls().some(c => c.op === 'fault' && c.code === 'ENOSPC'));
  const row = f.state().journal.find(r => r.assignmentId === job.assignmentId);
  assert.equal(row.status, 'BACKED_UP');
  assert.equal(read(product(f, row.name + '.backup')), original);
  assert.equal(read(product(f, row.name + '.data')), green);
  assert.ok(!fs.existsSync(target));
  const other = f.cli('wave', 'resume', f.root, 'vizinho');
  const concurrent = open('intruso');
  const generation = openRun(f.root, 'intruso').read().version;
  assert.ok(!fs.existsSync(target));
  assert.ok(f.wave().pending.some(p => p.id === row.batch));
  assert.equal(f.wave('resume').pending.length, 0);
  assert.equal(f.wave('resume').slices[0].state, 'integrated');
  assert.equal(read(target), green);
  assert.equal(f.starts().length, 2);
  assert.equal(open('liberado').code, 0);
  assert.deepEqual([other.code, other.body.error, concurrent.code, generation], [1, 'RECOVERY_REQUIRED', 1, 0]);
});

for (const point of ['stage', 'applyRows']) {
  test('V11-AC19/20 · troca de A com bytes iguais antes de ' + point + ' de C', async t => {
    const f = fixture(t, 2);
    const sharedPath = point === 'stage';
    if (sharedPath) {
      const c = f.plan.slices[2];
      c.sources = ['filtro.mjs'];
      c.reads = ['ordem.mjs'];
    }
    for (const job of sharedGreen(f)) propose(f, job, green);
    assert.equal(f.wave('resume').slices[2].state, 'ready');
    f.wave('next');
    const red = phase(f, 'RED').at(-1);
    const testSource = assertion(f, 'resumo');
    propose(f, red, sharedPath ? testSource.replace('value, 1', 'value, 2') : testSource);
    accept(f, [f.wave('resume').slices[2]]);
    f.wave('next');
    const job = phase(f, 'GREEN').at(-1);
    propose(f, job, sharedPath ? wrong : green);
    assert.equal(collect(f, job).code, 0);
    const target = product(f, 'filtro.mjs');
    const saved = join(f.dir, 'anterior.mjs');
    const replace = () => {
      fs.renameSync(target, saved);
      fs.copyFileSync(saved, target);
      assert.notEqual(fs.statSync(saved).ino, fs.statSync(target).ino);
      assert.equal(read(target), green);
    };
    const { exclusive, manifestFor, stage, applyRows } = await import('../core/factory-journal.mjs');
    const run = openRun(f.root, f.runId);
    await exclusive(run, ctx => {
      const base = ctx.state.current;
      const collected = ctx.state.jobs.find(j => j.assignmentId === job.assignmentId);
      const group = { assignmentId: job.assignmentId, files: manifestFor(ctx.state, collected) };
      if (sharedPath) {
        replace();
        assert.throws(() => stage(ctx, f.root, base, [group]), /INTEGRATION_CONFLICT|RECOVERY_REQUIRED/);
      } else {
        const rows = stage(ctx, f.root, base, [group]);
        replace();
        assert.throws(() => applyRows(ctx, rows, base), /INTEGRATION_CONFLICT|RECOVERY_REQUIRED/);
      }
      assert.equal(read(target), green);
      assert.equal(read(saved), green);
      assert.equal(read(product(f, 'resumo.mjs')), original);
      assert.ok(!ctx.state.journal.some(r => r.assignmentId === job.assignmentId && r.status === 'COMMITTED'));
    });
  });
}

test('V11-AC16/18/20 · retomar árvore já criada antes da intenção de workspace uma única vez', t => {
  const f = fixture(t, 2);
  const fingerprint = disposable(f);
  const before = fingerprint();
  f.begin();
  // A primeira listagem de workspaces precede a gravação da intenção de criação.
  put(f.mock.sessions, '{}\n');
  f.mock.fault = { method: 'readFileSync', target: f.mock.sessions, after: true, code: 'interruption' };
  const stopped = f.cli('wave', 'next', f.root, f.runId);
  delete f.mock.fault;
  assert.equal(stopped.code, 86);
  const [tree] = f.state().trees;
  assert.ok(tree.binding && tree.current && !tree.creation);
  assert.ok(f.wave().pending.some(p => p.id === tree.token));
  const creations = () => f.calls().filter(c => c.op === 'workspace create').length;
  assert.equal(creations(), 0);
  const resumed = f.cli('wave', 'resume', f.root, f.runId);
  assert.deepEqual([resumed.code, resumed.body.error], [0, null]);
  assert.equal(f.wave('resume').pending.length, 0);
  assert.equal(creations(), 1);
  assert.equal(f.starts().length, 0);
  assert.deepEqual(f.state().trees.map(r => [r.token, r.cwd, r.binding]), [[tree.token, tree.cwd, tree.binding]]);
  assert.ok(f.state().trees[0].workspaceId);
  assert.deepEqual(fingerprint(), before);
});
