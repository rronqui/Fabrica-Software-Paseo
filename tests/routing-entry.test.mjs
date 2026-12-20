import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { hasExecutionProof } from '../core/execution-identity.mjs';
import { retryAbsent } from '../core/routing-recovery.mjs';
import { inventory } from '../core/store.mjs';
import { outcome } from './routing-revocation.test.mjs';
import { advance, assertSuccessor, complete, keys, localAbsence, prefix, setup, starts } from './routing-recovery.test.mjs';

const stale = 'ROUTING_STALE';
const reserved = 'ROUTING_STAGE_RESERVED';
const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const retry = (f, job, run = f.run) => retryAbsent(run, f.adapter, job.assignmentId);

function view(run, edit) {
  return {
    ...run,
    read() {
      const snapshot = run.read();
      edit(snapshot.value);
      return snapshot;
    },
  };
}

async function refuse(f, action, code, message = code) {
  const checkpoint = f.run.read();
  const calls = f.calls.length;
  const result = await outcome(action);
  assert.deepEqual(f.run.read(), checkpoint);
  assert.equal(f.calls.length, calls);
  assert.deepEqual([result.code, result.message], [code, message]);
}

test('AC14.8.1 · ausência reserva a entrada comum nas oito etapas', async t => {
  const f = await setup(t);
  const source = join(f.root, 'source.mjs');
  for (const key of keys) {
    const absent = await localAbsence(f, key);
    const original = readFileSync(source);
    try {
      writeFileSync(source, '// Revisão divergente.\n');
      assert.notEqual(inventory(f.root).digest, absent.revision);
      await t.test(`${key}: entrada comum prioriza a reserva`, () =>
        refuse(f, () => f.request(key), reserved));
      await t.test(`${key}: retomada explícita confere a revisão viva`, () =>
        refuse(f, () => retry(f, absent), stale));
    } finally {
      writeFileSync(source, original);
    }
    const before = f.run.read().value.progress;
    const sent = starts(f);
    const next = await retry(f, absent);
    assertSuccessor(next, absent, 2);
    assert.deepEqual([next.state, next.revision, next.attempt], ['active', absent.revision, absent.attempt]);
    assert.deepEqual(f.run.read().value.progress, before);
    assert.equal(starts(f), sent + 1);
    await advance(f, key, next);
  }
});

test('AC14.8.2 · validação distingue obsolescência da prova de cada parecer', async t => {
  const f = await setup(t);
  await prefix(f, 'validate');
  const proofInvalidated = axis => view(f.run, state => {
    const review = state.jobs.find(job => job.axis === axis);
    assert.equal(review.state, 'completed');
    assert.equal(hasExecutionProof(state, review), true);
    review.executionProof.invalidated = true;
    assert.equal(hasExecutionProof(state, review), false);
  });
  assert.equal(inventory(f.root).digest, f.run.read().value.integration.revision);
  for (const axis of ['technical', 'requirements']) {
    await t.test(`entrada comum: parecer ${axis}`, () =>
      refuse(f, () => f.request('validate', undefined, proofInvalidated(axis)), stale));
  }

  const absent = await localAbsence(f, 'validate');
  assert.equal(inventory(f.root).digest, absent.revision);
  for (const axis of ['technical', 'requirements']) {
    await t.test(`retomada: parecer ${axis}`, () =>
      refuse(f, () => retry(f, absent, proofInvalidated(axis)), stale));
  }
  const sent = starts(f);
  const next = await retry(f, absent);
  assertSuccessor(next, absent, 2);
  assert.equal(next.state, 'active');
  assert.equal(starts(f), sent + 1);
});

test('AC14.8.2 · diagnósticos próprios de revisão permanecem distintos', async t => {
  const f = await setup(t);
  await prefix(f, 'validate');
  const blocked = (state, priority) => {
    const review = state.jobs.find(job => job.axis === 'technical');
    assert.equal(hasExecutionProof(state, review), true);
    review.result.status = 'BLOCKED';
    review.result.findings = [{ priority, file_path: 'source.mjs', line_start: 1, line_end: 1,
      title: 'Resultado divergente', body: 'Resultado sintético divergente na origem.', confidence: 1 }];
  };
  const cases = [
    ['parecer ausente', state => { state.jobs = state.jobs.filter(job => job.axis !== 'requirements'); },
      'Missing or stale result: Review-requirements'],
    ['parecer bloqueante', state => blocked(state, 1), 'Review blocked'],
    ['limite de rodada', state => { blocked(state, 1); state.reviewRound = 2; state.maxReviewRounds = 2; },
      'BLOCKED: review round limit reached'],
    ['protocolo inválido', state => blocked(state, 2), 'Review protocol violation: BLOCKED with only P2/P3 findings'],
  ];
  for (const [name, edit, diagnostic] of cases) {
    await t.test(name, () => refuse(f, () => f.request('validate', undefined, view(f.run, edit)), diagnostic));
  }
  const absent = await localAbsence(f, 'validate');
  for (const [name, edit, diagnostic] of cases) {
    await t.test(`retomada: ${name}`, () => refuse(f, () => retry(f, absent, view(f.run, edit)), diagnostic));
  }
});

test('AC14.8.3 · exclusividade integral na cadeia histórica e nas cobranças de outra etapa', async t => {
  const f = await setup(t);
  await prefix(f, 'RED');
  const terminal = await complete(f, await f.request('RED'), { status: 'BLOCKED' });
  const reason = 'Corrigir a saída sintética.';
  const correctionAbsent = await localAbsence({ ...f, request: key => f.request(key, reason) }, 'RED');
  const charge = f.run.read().value.progress;
  const correction = await retry(f, correctionAbsent);
  assertSuccessor(correction, correctionAbsent, 3);
  assert.deepEqual([correction.attempt, correction.reentryId, correction.retryReason],
    [1, terminal.assignmentId, reason]);
  assert.deepEqual(f.run.read().value.progress, charge);
  await advance(f, 'RED', correction);
  const absent = await localAbsence(f, 'GREEN');
  const checkpoint = f.run.read();
  const progress = checkpoint.value.progress.find(row => row.taskId === terminal.taskId);
  assert.equal(absent.attempt, 1);
  assert.deepEqual(progress.reentryIds, [terminal.assignmentId]);
  assert.notEqual(absent.routingKey, terminal.routingKey);

  const suffix = overrides => view(f.run, state => {
    const { adapter, authority, executionId } = terminal;
    state.jobs.push({ assignmentId: 'LegacySuffix', adapter, authority, executionId, ...overrides });
  });
  for (const [name, overrides] of [
    ['caixa distinta', { executionId: terminal.executionId.toUpperCase() }],
    ['autoridade distinta', { authority: 'other-server' }],
  ]) {
    await t.test(name, async () => {
      const run = suffix(overrides);
      assert.equal(hasExecutionProof(run.read().value, terminal), true);
      assert.deepEqual(await f.collect(correctionAbsent, run), correctionAbsent);
      assert.deepEqual(await f.collect(absent, run), absent);
    });
  }
  await t.test('tupla repetida sem routingKey invalida a prova consumida', () => {
    assert.equal(hasExecutionProof(suffix().read().value, terminal), false);
  });
  await t.test('colisão no sufixo impede releitura histórica da cadeia RED', () =>
    refuse(f, () => f.collect(correctionAbsent, suffix()), inconclusive));
  await t.test('cobrança RED com colisão no sufixo impede releitura histórica de GREEN', () =>
    refuse(f, () => f.collect(absent, suffix()), inconclusive));
  assert.deepEqual(f.run.read(), checkpoint);
});
