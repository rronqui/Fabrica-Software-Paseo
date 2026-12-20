import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reconcile } from '../core/dispatch.mjs';
import { hasExecutionProof } from '../core/execution-identity.mjs';
import { outcome } from './routing-revocation.test.mjs';
import { advance, localAbsence, prefix, retry, setup } from './routing-recovery.test.mjs';

async function readHistorical(f, absent, suffix) {
  const before = f.run.read();
  const calls = f.calls.length;
  const effects = [];
  const run = {
    ...f.run,
    read() {
      const snapshot = f.run.read();
      if (suffix) snapshot.value.jobs.push(suffix);
      return snapshot;
    },
    save() {
      effects.push('save');
      throw Error('Gravação inesperada.');
    },
  };
  const adapter = new Proxy(f.adapter, {
    get(target, key) {
      const member = Reflect.get(target, key);
      if (typeof member !== 'function') return member;
      return (...args) => {
        effects.push(key);
        return member.apply(target, args);
      };
    },
  });
  const result = await outcome(() => reconcile(run, adapter, absent.assignmentId));
  assert.deepEqual(effects, []);
  assert.equal(f.calls.length, calls);
  assert.deepEqual(f.run.read(), before);
  return result;
}

test('AC14.8.3 · exclusividade da origem histórica sem reentrada nem cobrança', async t => {
  const f = await setup(t);
  const origins = [
    ['requirements', ['draft']],
    ['architecture', ['draft']],
    ['RED', ['draft', 'requirements', 'architecture']],
    ['GREEN', ['RED']],
    ['review-technical', ['RED', 'GREEN']],
  ];
  const approved = new Map();
  const historical = [];
  approved.set('draft', await advance(f, 'draft', await f.request('draft')));
  for (const [key, sourceKeys] of origins) {
    const absent = await localAbsence(f, key);
    historical.push(absent);
    const { value: state } = f.run.read();
    assert.ok(state.progress.every(row => row.attempt === 0 && row.reentryIds.length === 0));
    assert.deepEqual((await readHistorical(f, absent)).job, absent);
    for (const source of sourceKeys) {
      const proof = approved.get(source);
      assert.equal(proof.valid, true);
      assert.equal(proof.reentryId, undefined);
      assert.equal(hasExecutionProof(state, proof), true);
      const { adapter, authority, executionId } = proof;
      // Sem routingKey e com dados de tarefa futuros fora do prefixo consultado.
      const suffix = { assignmentId: 'FutureJob', taskId: 'future', attempt: -1, adapter, authority, executionId };
      for (const [label, overrides] of [
        ['identidade não relacionada', { executionId: 'native-outro' }],
        ['caixa distinta', { executionId: executionId.toUpperCase() }],
        ['outra autoridade', { authority: 'other-server' }],
      ]) {
        await t.test(`${key} · ${source} · ${label}`, async () => {
          const other = { ...suffix, ...overrides };
          assert.equal(hasExecutionProof({ ...state, jobs: [...state.jobs, other] }, proof), true);
          assert.deepEqual((await readHistorical(f, absent, other)).job, absent);
        });
      }
      await t.test(`${key} · duplicata da prova ${source} no sufixo`, async () => {
        assert.equal(hasExecutionProof({ ...state, jobs: [...state.jobs, suffix] }, proof), false);
        const result = await readHistorical(f, absent, suffix);
        assert.deepEqual([result.code, result.message, result.job?.state],
          ['ROUTING_COLLECTION_INCONCLUSIVE', 'ROUTING_COLLECTION_INCONCLUSIVE', undefined]);
      });
    }
    if (key !== 'review-technical') approved.set(key, await advance(f, key, await retry(f, absent)));
  }
  await t.test('histórico com sucessores reais dispensa contexto vivo', async () => {
    f.setEnv('FABRICA_ROUTING_HOST_ID', undefined);
    f.setEnv('FABRICA_ROUTING_DATA_CLASS', undefined);
    for (const absent of historical) {
      assert.deepEqual((await readHistorical(f, absent)).job, absent, absent.routingKey);
    }
  });
});

for (const field of ['assignmentId', 'correlation']) {
  test(`AC14.8.3 · revisão histórica com duplicata de ${field} de RED no sufixo`, async t => {
    const f = await setup(t);
    await prefix(f, 'review-technical');
    const absent = await localAbsence(f, 'review-technical');
    const { value: state } = f.run.read();
    const proof = state.jobs.find(job => job.assignmentId === state.red.assignmentId);
    assert.equal(proof.valid, true);
    assert.equal(proof.reentryId, undefined);
    assert.equal(hasExecutionProof(state, proof), true);
    assert.ok(state.progress.every(row => row.attempt === 0 && row.reentryIds.length === 0));
    assert.equal(absent.revision, state.integration.revision);

    const suffix = {
      assignmentId: 'FutureJob',
      correlation: 'future-correlation',
      taskId: 'future',
      attempt: -1,
      adapter: proof.adapter,
      authority: proof.authority,
      executionId: 'native-outro',
    };
    assert.deepEqual((await readHistorical(f, absent)).job, absent);
    assert.deepEqual((await readHistorical(f, absent, suffix)).job, absent);

    const duplicate = { ...suffix, [field]: proof[field] };
    assert.deepEqual(
      state.jobs.filter(job => job[field] === duplicate[field]).map(job => job.assignmentId),
      [proof.assignmentId],
    );
    const result = await readHistorical(f, absent, duplicate);
    assert.deepEqual([result.code, result.message, result.job?.state],
      ['ROUTING_COLLECTION_INCONCLUSIVE', 'ROUTING_COLLECTION_INCONCLUSIVE', undefined]);
  });
}
