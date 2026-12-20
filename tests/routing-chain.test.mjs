import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reconcile } from '../core/dispatch.mjs';
import { hasExecutionProof } from '../core/execution-identity.mjs';
import { retryAbsent } from '../core/routing-recovery.mjs';
import { requestChange } from '../core/slice.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, outcome } from './routing-revocation.test.mjs';
import { absence, assertSuccessor, complete, localAbsence, starts, unconfirmed } from './routing-recovery.test.mjs';

const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const reserved = 'ROUTING_STAGE_RESERVED';
const invalidRequest = 'ROUTING_REQUEST_INVALID';
const reason = 'Corrigir após a revisão da saída.';
const progress = state => state.progress.find(row => row.taskId === 'slice');

async function redFixture(t) {
  const f = await fixture(t, { planOverrides: { capacity: 4, limit: 8, maxCost: 30 } });
  f.request = (_, why) => requestChange(f.run, f.adapter, 'RED', why);
  f.collect = job => reconcile(f.run, f.adapter, job.assignmentId);
  return f;
}

function view(run, mutate) {
  return {
    ...run,
    read() {
      const snapshot = run.read();
      mutate(...snapshot.value.jobs, snapshot.value);
      return snapshot;
    },
  };
}

const duplicate = job => ({
  assignmentId: 'OtherAttempt', correlation: job.correlation,
});

async function assertRefusal(f, run, invoke, code) {
  const before = f.run.read();
  const sends = starts(f);
  let saves = 0;
  const result = await outcome(() => invoke({
    ...run,
    save() {
      ++saves;
      throw Error('Publicação indevida na tentativa recusada.');
    },
  }));
  assert.equal(saves, 0, 'uma cadeia inelegível não pode chegar ao CAS');
  assert.equal(result.code, code, 'a guarda da cadeia deve recusar a tentativa');
  assert.equal(result.message, code);
  assert.deepEqual(f.run.read(), before);
  assert.equal(starts(f), sends);
}

test('AC14.6.2/4 · assentamento exige correlação exclusiva por tentativa', async t => {
  const f = await redFixture(t);
  f.hooks.run = () => { throw Error('Resposta sintética perdida.'); };
  assert.equal((await outcome(f.start)).code, unconfirmed);
  const [job] = f.jobs();
  assert.equal(job.state, 'unknown');
  assert.deepEqual(job.startSettled, { correlation: job.correlation });
  f.adapter.find = async () => absence(job);
  const collect = run => reconcile(run, f.adapter, job.assignmentId);
  await t.test('correlação repetida no sufixo sem routingKey', async () => {
    const run = view(f.run, (original, state) => state.jobs.push(duplicate(original)));
    await assertRefusal(f, run, collect, inconclusive);
  });
  await t.test('recibo ausente bloqueia a leitura antes de avaliar a cadeia', () => {
    const run = view(f.run, original => { delete original.modeReceipt; });
    return assertRefusal(f, run, collect, 'ROUTING_CHECKPOINT_INVALID');
  });
  await t.test('prova definitiva e cadeia exclusiva assentam a ausência', async () => {
    const before = f.run.read();
    const absent = await collect(f.run);
    assert.equal(absent.state, 'absent');
    assert.deepEqual(absent.absenceProof, absence(job));
    assert.equal(f.run.read().version, before.version + 1);
    assert.equal(starts(f), 1);
  });
});

test('AC14.6.2–4 · releitura e retomada revalidam todas as tentativas anteriores', async t => {
  const f = await redFixture(t);
  const first = await localAbsence(f, 'RED');
  f.hooks.status = (_, body) => f.jobs().length === 2 ? { ...body, connectedDaemon: 'unreachable' } : body;
  try {
    await assert.rejects(() => retryAbsent(f.run, f.adapter, first.assignmentId), {
      code: 'ROUTING_IDENTITY_UNVERIFIED',
    });
  } finally {
    delete f.hooks.status;
  }
  const [, second] = f.jobs();
  assertSuccessor(second, first, 2);
  assert.equal(second.state, 'absent');
  const reopened = openRun(f.root, f.plan.runId);
  const cases = [
    ...['intent', 'unknown', 'active', 'failed', 'obsolete'].map(state =>
      [`antecessora ${state}`, previous => { previous.state = state; }]),
    ['correlação da antecessora repetida no run', (previous, _, state) => state.jobs.push(duplicate(previous))],
    ['correlação consultada repetida no run', (_, current, state) => state.jobs.push(duplicate(current))],
    ['prova de ausência incoerente', previous => { previous.absenceProof.correlation += '-other'; }],
    ['vínculo de correção sem terminal', (previous, current) => {
      current.reentryId = previous.assignmentId;
      current.retryReason = reason;
      previous.output = current.revision;
    }],
  ];
  for (const [name, mutate] of cases) {
    const run = view(reopened, mutate);
    await t.test(`releitura recusa ${name}`, () => assertRefusal(f, run,
      input => reconcile(input, f.adapter, second.assignmentId), inconclusive));
    await t.test(`retomada recusa ${name}`, () => assertRefusal(f, run,
      input => retryAbsent(input, f.adapter, second.assignmentId), reserved));
  }
  const historical = view(reopened, (_, current) => { current.state = 'unknown'; });
  assert.deepEqual(await reconcile(historical, f.adapter, first.assignmentId), first);
  assert.equal(starts(f), 0);
});

test('AC14.6.2/4 · assentamento e correção recusam antecessora em aberto', async t => {
  const f = await redFixture(t);
  const first = await localAbsence(f, 'RED');
  f.hooks.run = () => { throw Error('Resposta sintética perdida.'); };
  assert.equal((await outcome(() => retryAbsent(f.run, f.adapter, first.assignmentId))).code, unconfirmed);
  delete f.hooks.run;
  const [, second] = f.jobs();
  assertSuccessor(second, first, 2);
  assert.deepEqual(second.startSettled, { correlation: second.correlation });
  const broken = view(f.run, previous => { previous.state = 'intent'; });
  f.adapter.find = async () => absence(second);
  const collect = run => reconcile(run, f.adapter, second.assignmentId);
  await t.test('assentamento ignora prova definitiva da sucessora com cadeia incompleta', () =>
    assertRefusal(f, broken, collect, inconclusive));
  await t.test('contador inválido tem precedência na via negativa', () => {
    const run = view(f.run, (previous, current) => {
      previous.state = 'intent';
      delete current.executionAttempt;
    });
    return assertRefusal(f, run, collect, 'ROUTING_EXECUTION_ATTEMPT_INVALID');
  });
  const terminal = await complete(f, second, { status: 'BLOCKED' });
  assert.equal(terminal.assignmentId, second.assignmentId);
  await t.test('terminal vigente não autoriza corrigir uma cadeia incompleta', () =>
    assertRefusal(f, broken, run => requestChange(run, f.adapter, 'RED', reason), invalidRequest));
});

test('AC14.6.3/4 · correção ausente mantém autorização após reinício', async t => {
  const f = await redFixture(t);
  const terminal = await complete(f, await f.start(), { status: 'BLOCKED' });
  const correct = run => requestChange(run, f.adapter, 'RED', reason);
  await t.test('reserva de correção recusa correlação repetida', () => {
    const run = view(f.run, (job, state) => state.jobs.push(duplicate(job)));
    return assertRefusal(f, run, correct, invalidRequest);
  });
  f.hooks.status = (_, body) => f.jobs().length === 2 ? { ...body, connectedDaemon: 'unreachable' } : body;
  try {
    await assert.rejects(() => correct(f.run), { code: 'ROUTING_IDENTITY_UNVERIFIED' });
  } finally {
    delete f.hooks.status;
  }
  const [, absent] = f.jobs();
  assertSuccessor(absent, terminal, 2);
  assert.deepEqual([absent.state, absent.reentryId, absent.retryReason, absent.revision],
    ['absent', terminal.assignmentId, reason, terminal.output]);
  const reopened = openRun(f.root, f.plan.runId);
  const charged = progress(reopened.read().value);
  assert.equal(absent.attempt, terminal.attempt + 1);
  assert.deepEqual([charged.attempt, charged.reentryIds], [absent.attempt, [terminal.assignmentId]]);
  for (const [name, mutate] of [
    ['prova invalidada', job => { job.executionProof.invalidated = true; }],
    ['conflito definitivo', job => { job.valid = false; job.error = 'Conflicting terminal results'; }],
    ['terminal com saída divergente', job => { job.output = '0'.repeat(64); }],
    ['vínculo ausente', (_, current) => { delete current.reentryId; }],
    ['vínculo ao ID errado', (_, current) => { current.reentryId = 'WrongTerminal'; }],
    ['motivo vazio', (_, current) => { current.retryReason = '   '; }],
    ['contador da correção diverge', (_, current) => { current.attempt++; }],
    ['cobrança ausente', (_, __, state) => { progress(state).reentryIds = []; }],
    ['cobrança duplicada', (job, _, state) => { progress(state).reentryIds.push(job.assignmentId); }],
    ['progresso incoerente', (_, __, state) => { progress(state).attempt++; }],
  ]) {
    const run = view(reopened, mutate);
    await t.test(`releitura recusa ${name}`, () => assertRefusal(f, run,
      input => reconcile(input, f.adapter, absent.assignmentId), inconclusive));
    await t.test(`retomada recusa ${name}`, () => assertRefusal(f, run,
      input => retryAbsent(input, f.adapter, absent.assignmentId), reserved));
  }

  await t.test('reabertura retoma correção válida com uma única cobrança', async () => {
    assert.deepEqual(await reconcile(reopened, f.adapter, absent.assignmentId), absent);
    const priorStarts = starts(f);
    const next = await retryAbsent(reopened, f.adapter, absent.assignmentId);
    assertSuccessor(next, absent, 3);
    assert.deepEqual([next.state, next.reentryId, next.retryReason, next.revision, next.attempt],
      ['active', terminal.assignmentId, reason, terminal.output, absent.attempt]);
    assert.deepEqual(progress(reopened.read().value), charged);
    assert.equal(starts(f), priorStarts + 1);
  });
});

test('AC14.6.4 · coleta positiva independe do contador de envio', async t => {
  const f = await redFixture(t);
  const job = await f.start();
  const { value, version } = f.run.read();
  value.jobs[0].executionAttempt = 9;
  f.run.save(value, version);
  const done = await complete(f, job, { status: 'BLOCKED' });
  assert.equal(done.executionAttempt, 9);
  assert.equal(done.executionId, job.executionId);
  assert.ok(hasExecutionProof(f.run.read().value, done));
  assert.equal(starts(f), 1);
});
