import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { decideRouting, modeReceipt } from '../core/routing-decision.mjs';
import { targets } from './routing-decision.test.mjs';
import { dispatch } from '../core/dispatch.mjs';
import { openRun } from '../core/store.mjs';
import { promote } from '../core/wave.mjs';
import {
  absence, advance, assertSuccessor, conflict, edit, gates, ids, invalidAttempt, invalidRequest, keys,
  limit, localAbsence, rejects, reserved, retry, settledFixture, setup, starts, unconfirmed,
} from './routing-recovery.test.mjs';

test('AC14.3–5 · oito ausências recuperadas com prova vigente até promoção local', async t => {
  const f = await setup(t);
  for (const [index, key] of keys.entries()) {
    const original = await localAbsence(f, key);
    assert.deepEqual([original.routingKey, original.assignmentId, original.executionAttempt], [key, ids[index], 1]);
    const before = f.run.read();
    const calls = starts(f);
    await rejects(() => f.request(key), reserved);
    assert.deepEqual(f.run.read(), before);
    const job = await retry(f, original);
    assertSuccessor(job, original, 2);
    assert.equal(job.state, 'active');
    assert.equal(starts(f), calls + 1);
    assert.deepEqual(f.jobs().find(row => row.assignmentId === original.assignmentId), original);
    assert.deepEqual(f.run.read().value.progress, before.value.progress);
    await rejects(() => retry(f, original), reserved);
    await advance(f, key, job);
  }
  assert.equal(starts(f), 8);
  const validator = f.jobs().at(-1);
  const decision = promote(f.run);
  assert.deepEqual([decision.status, decision.validator, decision.sourceDigest, decision.gates],
    ['APPROVED', validator.executionId, validator.responseDigest, gates]);
});

test('AC14.3 · corrida permite uma reserva sucessora e um único início', async t => {
  const f = await setup(t);
  const original = await localAbsence(f);
  const other = openRun(f.root, f.plan.runId);
  const results = await Promise.allSettled([retry(f, original), retry(f, original, other)]);
  const winner = results.filter(result => result.status === 'fulfilled');
  const loser = results.filter(result => result.status === 'rejected');
  assert.equal(winner.length, 1);
  assert.equal(loser.length, 1);
  assert.ok([conflict, reserved, 'ROUTING_STALE'].includes(loser[0].reason.code));
  assertSuccessor(winner[0].value, original, 2);
  assert.equal(f.jobs().length, 2);
  assert.equal(starts(f), 1);
});

test('AC14.3 · flags, sufixo e vínculo no dispatch comum não autorizam retomada', async t => {
  const f = await setup(t);
  const job = await localAbsence(f);
  const before = f.run.read();
  await assert.rejects(() => dispatch(f.run, f.adapter, {
    ...job, assignmentId: 'draft2', previousAssignmentId: job.assignmentId, executionAttempt: 2,
    retryAbsent: true, retryReason: 'forjado', reentryId: job.assignmentId,
  }), error => [reserved, invalidRequest].includes(error.code) && error.message === error.code);
  assert.deepEqual(f.run.read(), before);
  assert.equal(starts(f), 0);
  for (const assignmentId of ['draft desconhecido', 'draft2']) {
    await rejects(() => retry(f, { assignmentId }), invalidRequest);
    assert.deepEqual(f.run.read(), before);
    assert.equal(starts(f), 0);
  }
});

for (const [label, manipulate, diagnostic] of [
  ['inventário', f => writeFileSync(join(f.root, 'source.mjs'), '// alteração concorrente\n'), 'ROUTING_STALE'],
  ['revogação', f => f.writeRegistry({ targets: [] }), 'ROUTING_LIVE_VETO'],
  ['escolha D diferente', f => {
    const original = f.jobs().at(-1);
    const { provider } = original.choice;
    const unavailable = { defaultMode: 'other-mode', modeIds: ['other-mode'] };
    const input = f.decisionInput('draft');
    Object.assign(input.catalog.providers[provider], unavailable);
    const alternate = decideRouting(input);
    assert.equal(alternate.error, null);
    assert.notEqual(alternate.selected, original.routingDecision.selected);
    f.hooks['provider ls'] = (_, rows) => rows.map(row =>
      row.provider === provider ? { ...row, ...unavailable } : row);
  }, 'ROUTING_STALE'],
  ['limite global', () => {}, limit],
]) {
  test(`AC14.3–4 · retomada recusa ${label} sem novo envio`, async t => {
    const f = await setup(t, label === 'limite global' ? { limit: 1 } : {});
    const original = await localAbsence(f);
    manipulate(f);
    const before = f.run.read();
    await rejects(() => retry(f, original), diagnostic);
    assert.deepEqual(f.run.read(), before);
    assert.equal(starts(f), 0);
  });
}

test('AC14.4 · três intenções ausentes consomem o teto e preservam a cadeia', async t => {
  const f = await setup(t);
  const first = await localAbsence(f);
  let previous = first;
  for (const index of [2, 3]) {
    f.hooks.run = () => { throw Error('resposta perdida'); };
    await rejects(() => retry(f, previous), unconfirmed);
    delete f.hooks.run;
    const next = f.jobs().at(-1);
    assertSuccessor(next, previous, index);
    f.adapter.find = async () => absence(next);
    previous = await f.collect(next);
    assert.equal(previous.state, 'absent');
  }
  const before = f.run.read();
  await rejects(() => retry(f, previous), limit);
  assert.deepEqual(f.run.read(), before);
  assert.equal(new Set(f.jobs().map(job => job.correlation)).size, 3);
  assert.equal(starts(f), 2);
});

for (const [label, amend] of [
  ['salto', job => { job.executionAttempt = 3; job.assignmentId = 'draft3'; }],
  ['repetição', job => { job.executionAttempt = 1; }],
  ['antecessor diferente', job => { job.previousAssignmentId = 'requirements'; }],
]) {
  test(`AC14.3 · cadeia com ${label} bloqueia sucessão`, async t => {
    const f = await setup(t);
    const first = await localAbsence(f);
    const before = edit(f, (job, state) => {
      const next = {
        ...job, assignmentId: 'draft2', executionAttempt: 2, previousAssignmentId: first.assignmentId,
        correlation: 'second-correlation', absenceProof: { kind: 'not-invoked', correlation: 'second-correlation' },
      };
      amend(next);
      state.jobs.push(next);
    });
    await rejects(() => retry(f, before.value.jobs.at(-1)), invalidAttempt);
    assert.deepEqual(f.run.read(), before);
    assert.equal(starts(f), 0);
  });
}

test('AC14.3 · retomada revalida cadastro, workspace e capacidade', async t => {
  const f = await setup(t, { capacity: 1 });
  const original = await localAbsence(f);
  let before = f.run.read();
  f.writeRegistry({ targets: targets.filter(target => target.id !== original.routingDecision.selected) });
  await rejects(() => retry(f, original), 'ROUTING_LIVE_VETO');
  assert.deepEqual(f.run.read(), before);
  f.writeRegistry();

  f.hooks['workspace ls'] = (_, rows) => [...rows, rows.at(-1)];
  await rejects(() => retry(f, original), 'ROUTING_IDENTITY_UNVERIFIED');
  assert.deepEqual(f.run.read(), before);
  delete f.hooks['workspace ls'];

  const routingDecision = decideRouting(f.decisionInput('requirements'));
  const target = targets.find(row => row.id === routingDecision.selected);
  before = edit(f, (job, state) => {
    state.jobs.push({
      ...job, assignmentId: 'requirements', taskId: 'requirements', routingKey: 'requirements',
      role: 'requirements-reader', state: 'active', correlation: 'busy-correlation', executionId: 'busy-execution',
      writes: [], routingDecision,
      modeReceipt: modeReceipt(target, job.hostId, { id: job.workspaceId, root: job.cwd }, false, []),
    });
    delete state.jobs.at(-1).absenceProof;
  });
  await rejects(() => retry(f, original), limit);
  assert.deepEqual(f.run.read(), before);
  assert.equal(starts(f), 0);
});

for (const count of [undefined, 0, 2, '1']) {
  for (const route of ['local', 'find', 'sucessor']) {
    test(`AC14.2–3 · contador ${JSON.stringify(count)} recusa via ${route}`, async t => {
      const { f } = route === 'find' ? await settledFixture(t) : { f: await setup(t) };
      if (route !== 'find') await localAbsence(f);
      const before = edit(f, job => {
        if (count === undefined) delete job.executionAttempt;
        else job.executionAttempt = count;
      });
      const job = before.value.jobs.at(-1);
      f.adapter.find = async () => absence(job);
      const calls = starts(f);
      await rejects(() => route === 'sucessor' ? retry(f, job) : f.collect(job), invalidAttempt);
      assert.deepEqual(f.run.read(), before);
      assert.equal(starts(f), calls);
    });
  }
}
