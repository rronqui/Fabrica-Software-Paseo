import assert from 'node:assert/strict';
import { test } from 'node:test';
import { promote } from '../core/wave.mjs';
import {
  advance, assertSuccessor, complete, edit, gates, invalidAttempt, invalidRequest, keys, prefix,
  rejects, reserved, retry, setup, starts,
} from './routing-recovery.test.mjs';

test('AC14.4 · correções RED, GREEN, releituras e validação cobram uma vez mesmo com ausência', async t => {
  const f = await setup(t);
  const reason = 'Corrigir a atribuição com retorno conferido.';
  const correctionKeys = keys.slice(3);
  await prefix(f, 'RED');
  for (const key of correctionKeys) {
    const initial = await f.request(key);
    const report = key.startsWith('review-')
      ? { status: 'BLOCKED', findings: [], evidence: 'ACCESS_UNAVAILABLE: base sintética inacessível' }
      : key === 'validate'
        ? { status: 'BLOCKED', gates: { ...gates, tests: { status: 'FAIL', evidence: 'Falha aferida.', origin: 'TESTE' } } }
        : { status: 'BLOCKED' };
    const terminal = await complete(f, initial, report);
    const before = f.run.read();
    let checks = 0;
    f.hooks.status = (_, body) => {
      if (f.jobs().at(-1).assignmentId !== terminal.assignmentId && ++checks === 1)
        return { ...body, connectedDaemon: 'unreachable' };
      return body;
    };
    try {
      await rejects(() => f.request(key, reason), 'ROUTING_IDENTITY_UNVERIFIED');
    } finally {
      delete f.hooks.status;
    }
    const absent = f.jobs().at(-1);
    assertSuccessor(absent, terminal, 2);
    assert.deepEqual([absent.state, absent.reentryId, absent.retryReason, absent.revision],
      ['absent', terminal.assignmentId, reason, terminal.output]);
    const previousProgress = before.value.progress.find(row => row.taskId === terminal.taskId);
    const charged = f.run.read().value.progress.find(row => row.taskId === terminal.taskId);
    assert.equal(charged.attempt, previousProgress.attempt + 1);
    assert.deepEqual(charged.reentryIds, [...previousProgress.reentryIds, terminal.assignmentId]);
    const next = await retry(f, absent);
    assertSuccessor(next, absent, 3);
    assert.deepEqual([next.reentryId, next.retryReason, next.attempt], [terminal.assignmentId, reason, absent.attempt]);
    assert.deepEqual(f.run.read().value.progress.find(row => row.taskId === terminal.taskId), charged);
    await advance(f, key, next);
  }
  assert.equal(promote(f.run).status, 'APPROVED');
});

test('AC14.4 · releitura exige motivo e sinal literal do leitor sem achados', async t => {
  const f = await setup(t);
  const key = 'review-technical';
  await prefix(f, key);
  const initial = await f.request(key);
  assert.match(initial.instruction, /ACCESS_UNAVAILABLE:/);
  const valid = { status: 'BLOCKED', findings: [], evidence: 'ACCESS_UNAVAILABLE: leitura impedida' };
  await complete(f, initial, valid);
  const calls = starts(f);
  const withoutEvidence = { ...valid };
  delete withoutEvidence.evidence;
  for (const [fields, reason] of [
    [{ ...valid, status: 'PASS' }, 'Acesso em novo ambiente'],
    [{ ...valid, findings: [{ title: 'Defeito observado' }] }, 'Acesso em novo ambiente'],
    [withoutEvidence, 'Acesso em novo ambiente'],
    [{ ...valid, evidence: ['ACCESS_UNAVAILABLE: detalhe'] }, 'Acesso em novo ambiente'],
    [{ ...valid, evidence: 'access_unavailable: detalhe' }, 'Acesso em novo ambiente'],
    [{ ...valid, evidence: 'ACCESS_UNAVAILABLE:   ' }, 'Acesso em novo ambiente'],
    [{ ...valid, evidence: 'Motivo do executor sem sinal de acesso.' }, 'Acesso em novo ambiente'],
    [valid, '   '],
  ]) {
    const before = edit(f, job => {
      Object.assign(job.result, fields);
      if (!Object.hasOwn(fields, 'evidence')) delete job.result.evidence;
    });
    assert.equal(Object.hasOwn(before.value.jobs.at(-1).result, 'evidence'), Object.hasOwn(fields, 'evidence'));
    await rejects(() => f.request(key, reason), invalidRequest);
    assert.deepEqual(f.run.read(), before);
    assert.equal(starts(f), calls);
  }
});

test('AC14.4–5 · correção exige sequência íntegra, prova utilizável e saída vigente', async t => {
  const f = await setup(t);
  await prefix(f, 'RED');
  const original = await f.request('RED');
  const terminal = await complete(f, original, { status: 'BLOCKED' });
  const calls = starts(f);
  for (const [mutate, code] of [
    [job => { delete job.executionAttempt; }, invalidAttempt],
    [job => { job.executionAttempt = 2; }, invalidAttempt],
    [job => { job.executionProof.invalidated = true; }],
    [job => { job.error = 'Conflicting terminal results'; job.valid = false; }],
    [job => { job.delta = ['source.mjs']; }],
    [job => { job.output = '0'.repeat(64); }, 'ROUTING_STALE'],
  ]) {
    const before = edit(f, job => { Object.assign(job, structuredClone(terminal)); mutate(job); });
    const correct = () => f.request('RED', 'Correção justificada.');
    if (code) await rejects(correct, code);
    else await assert.rejects(correct);
    assert.deepEqual(f.run.read(), before);
    assert.equal(starts(f), calls);
  }
});

test('AC14.4 · falha terminal SDD exige novo run autorizado', async t => {
  const f = await setup(t);
  const job = await f.request('draft');
  await complete(f, job, { status: 'INCOMPLETE', sources: [] });
  const before = f.run.read();
  await rejects(() => f.request('draft', 'Repetir SDD no mesmo run.'), reserved);
  await assert.rejects(() => f.request('requirements'), /planning proof|ROUTING_STALE/);
  assert.deepEqual(f.run.read(), before);
  assert.equal(starts(f), 1);
});

test('AC14.5 · promoção exige os dez controles e separa a autoria da prova de seu contador', async t => {
  const f = await setup(t);
  await prefix(f, 'validate');
  const initial = await f.request('validate');
  const validator = await advance(f, 'validate', initial);
  const report = verb => edit(f, job => {
    const copy = structuredClone(gates);
    verb(copy);
    job.result.gates = copy;
  });
  for (const name of Object.keys(gates)) {
    for (const modify of [
      copy => delete copy[name],
      copy => { copy[name] = { status: 'FAIL', evidence: 'Falha observada.', origin: 'TOOLING' }; },
    ]) {
      const before = report(modify);
      assert.throws(() => promote(f.run), undefined, name);
      assert.deepEqual(f.run.read(), before);
    }
  }
  const mustPass = new Set(['tests', 'traceability', 'spec_kit', 'security', 'contract']);
  for (const name of mustPass) {
    const before = report(copy => { copy[name] = { status: 'NA', evidence: 'Justificativa concreta local.' }; });
    assert.throws(() => promote(f.run), undefined, name);
    assert.deepEqual(f.run.read(), before);
  }
  report(copy => {
    for (const name of Object.keys(copy).filter(name => !mustPass.has(name)))
      copy[name] = { status: 'NA', evidence: 'Justificativa concreta local.' };
  });
  const before = edit(f, (job, state) => {
    delete job.executionAttempt;
    state.jobs.find(row => row.routingKey === 'review-technical').executionAttempt = 9;
    delete state.jobs.find(row => row.routingKey === 'GREEN').executionAttempt;
    job.executionProof.invalidated = true;
  });
  assert.throws(() => promote(f.run));
  assert.deepEqual(f.run.read(), before);
  edit(f, job => { delete job.executionProof.invalidated; });
  const approved = promote(f.run);
  assert.equal(approved.validator, validator.executionId);
  assert.equal(approved.revision, validator.output);
  assert.equal(starts(f), 8);
});
