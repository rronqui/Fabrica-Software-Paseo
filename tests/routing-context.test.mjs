import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { reconcile } from '../core/dispatch.mjs';
import { routingError } from '../core/routing-authority.mjs';
import { retryAbsent } from '../core/routing-recovery.mjs';
import { requestChange } from '../core/slice.mjs';
import { matchesStageOrigin } from '../core/routing-origin.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, outcome } from './routing-revocation.test.mjs';
import { absence, advance, complete, keys, localAbsence, prefix, setup, starts } from './routing-recovery.test.mjs';

const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const reserved = 'ROUTING_STAGE_RESERVED';
const stale = 'ROUTING_STALE';
const invalidAttempt = 'ROUTING_EXECUTION_ATTEMPT_INVALID';
const unverified = 'ROUTING_IDENTITY_UNVERIFIED';
const checkpointInvalid = 'ROUTING_CHECKPOINT_INVALID';
const reason = 'Corrigir a saída comprovada.';
const collect = (f, job, run = f.run) => f.collect(job, run);
const retry = (f, job, run = f.run) => retryAbsent(run, f.adapter, job.assignmentId);

async function redFixture(t) {
  const f = await fixture(t, { planOverrides: { capacity: 4, limit: 8, maxCost: 30 } });
  f.request = (key, why, run = f.run) => requestChange(run, f.adapter, key, why);
  f.collect = (job, run = f.run) => reconcile(run, f.adapter, job.assignmentId);
  return f;
}

function view(run, mutate = () => {}) {
  const saves = [];
  const confirmations = [];
  return {
    ...run, saves, confirmations,
    read() {
      const snapshot = run.read();
      mutate(snapshot.value);
      return snapshot;
    },
    save(value, version) {
      saves.push(version);
      return run.save(value, version);
    },
    confirm(version) {
      confirmations.push(version);
      return run.confirm(version);
    },
  };
}

async function refuse(f, run, action, code) {
  const before = f.run.read();
  const sent = starts(f);
  const result = await outcome(action);
  assert.equal(result.code, code);
  assert.equal(result.message, code);
  assert.deepEqual(run.saves, []);
  assert.deepEqual(f.run.read(), before);
  assert.equal(starts(f), sent);
}

async function absentAfterReserve(f, action) {
  let reservedVersion;
  const version = f.run.read().version;
  f.hooks.status = (_, status) => {
    if (f.run.read().version <= version) return status;
    reservedVersion = f.run.read().version;
    return { ...status, connectedDaemon: 'unreachable' };
  };
  try {
    await assert.rejects(action, { code: unverified });
  } finally {
    delete f.hooks.status;
  }
  const last = f.jobs().at(-1);
  assert.equal(last.state, 'absent');
  assert.equal(f.run.read().version, reservedVersion + 1);
  return last;
}

for (const [field, value, change] of [
  ['FABRICA_ROUTING_HOST_ID', 'next-host', () => {}],
  ['FABRICA_ROUTING_DATA_CLASS', 'external', f =>
    writeFileSync(join(f.root, 'source.mjs'), 'export const value = 2;\n')],
]) {
  test(`R2.1 · desistência após mudança de ${field}`, async t => {
    const f = await redFixture(t);
    const run = view(f.run);
    const before = run.read().version;
    let intent;
    f.hooks.status = (_, status) => {
      if (!intent && f.jobs().length) {
        [intent] = f.jobs();
        f.setEnv(field, value);
        change(f);
      }
      return status;
    };
    const result = await outcome(() => requestChange(run, f.adapter, 'RED'));
    assert.equal(intent?.state, 'intent');
    assert.equal(starts(f), 0);
    assert.deepEqual([result.code, result.message], ['ROUTING_CONTEXT_INVALID', 'ROUTING_CONTEXT_INVALID']);
    assert.deepEqual(run.saves, [before, before + 1]);
    assert.ok(run.confirmations.includes(before + 2));
    const [job] = f.jobs();
    assert.deepEqual(job, { ...intent, state: 'absent',
      absenceProof: { kind: 'not-invoked', correlation: intent.correlation } });
  });
}

test('R2.1 · CAS da desistência preserva a geração concorrente', async t => {
  const f = await redFixture(t);
  let winner;
  const run = {
    ...f.run,
    save(state, version) {
      if (state.jobs.at(-1)?.state === 'absent') {
        const current = f.run.read();
        current.value.jobs.at(-1).reason = 'Reserva concorrente.';
        winner = f.run.save(current.value, current.version);
      }
      return f.run.save(state, version);
    },
  };
  f.hooks.status = (_, status) => f.jobs().length ? { ...status, connectedDaemon: 'unreachable' } : status;
  await assert.rejects(() => requestChange(run, f.adapter, 'RED'), { code: 'ROUTING_RESERVATION_CONFLICT' });
  assert.ok(winner);
  assert.deepEqual(f.run.read(), winner);
  assert.equal(starts(f), 0);
});

test('R2.2 · sufixo inválido fica fora da consulta e veta a reserva atual', async t => {
  const f = await redFixture(t);
  const first = await localAbsence(f, 'RED');
  const last = await absentAfterReserve(f, () => retry(f, first));
  const run = view(f.run, state => {
    const progress = state.progress.find(row => row.taskId === first.taskId);
    progress.attempt = 'inválido';
    progress.reentryIds.push('cobrança-futura-inválida');
    state.jobs[1].attempt = 'inválido';
  });
  await refuse(f, run, () => retry(f, last, run), reserved);
  const before = f.run.read();
  const calls = f.calls.length;
  const result = await outcome(() => collect(f, first, run));
  assert.equal(result.code, undefined);
  assert.deepEqual(result.job, first);
  assert.deepEqual(run.saves, []);
  assert.ok(run.confirmations.includes(before.version));
  assert.deepEqual(f.run.read(), before);
  assert.equal(f.calls.length, calls);
});

test('R2.3 · prova definitiva não assenta tentativa superada', async t => {
  const f = await redFixture(t);
  f.hooks.run = () => { throw Error('Resposta sintética perdida.'); };
  await assert.rejects(f.start, { code: 'ROUTING_START_UNCONFIRMED' });
  const [first] = f.jobs();
  assert.equal(first.state, 'unknown');
  assert.deepEqual(first.startSettled, { correlation: first.correlation });
  f.adapter.find = async () => absence(first);
  const run = view(f.run, state => {
    state.jobs.push({ ...first, assignmentId: 'SliceRED2', correlation: 'later-correlation',
      executionAttempt: 2, previousAssignmentId: first.assignmentId, state: 'intent' });
    delete state.jobs[1].startSettled;
  });
  const invalid = view(f.run, state => { delete state.jobs[0].executionAttempt; });
  await refuse(f, invalid, () => collect(f, first, invalid), invalidAttempt);
  await refuse(f, run, () => collect(f, first, run), inconclusive);
});

async function correctionAbsence(f) {
  const job = await f.start();
  writeFileSync(join(f.root, 'source.test.mjs'), 'export {};\n');
  const terminal = await complete(f, job, { status: 'BLOCKED' });
  assert.notEqual(terminal.output, terminal.revision);
  const absent = await absentAfterReserve(f, () => requestChange(f.run, f.adapter, 'RED', reason));
  assert.equal(absent.revision, terminal.output);
  assert.equal(absent.reentryId, terminal.assignmentId);
  return { absent, terminal };
}

test('R2.4 · digest divergente após correção ausente devolve stale', async t => {
  const f = await redFixture(t);
  const { absent, terminal } = await correctionAbsence(f);
  const run = view(f.run, state => { state.jobs.at(-1).revision = terminal.revision; });
  await t.test('revisão divergente', () => refuse(f, run, () => retry(f, absent, run), stale));
  await t.test('contador da reserva tem prioridade sobre revisão divergente', async () => {
    const invalid = view(run, state => { delete state.jobs.at(-1).executionAttempt; });
    await refuse(f, invalid, () => retry(f, absent, invalid), invalidAttempt);
  });
});

for (const [label, change] of [
  ['missing receipt', job => { delete job.modeReceipt; }],
  ['missing routing format on an intent', job => {
    delete job.routingKey;
    delete job.modeReceipt;
    delete job.routingDecision;
  }],
  ['inconsistent host', job => { job.modeReceipt.hostId = 'other-host'; }],
  ['extra receipt field', job => { job.modeReceipt.extra = true; }],
  ['impossible reason', job => { job.routingDecision.considered[0].reason = 'MODE_UNPROVEN'; }],
  ['invalid mode marker', job => { job.routingDecision.considered[0].modeVerification = 'confirmed'; }],
  ['wrong assignment', ({ routingDecision }) => { routingDecision.request.assignment = 'GREEN'; }],
  ['wrong data class', ({ routingDecision }) => { routingDecision.request.dataClass = 'external'; }],
  ['wrong risk', ({ routingDecision }) => { routingDecision.request.risk = 'high'; }],
  ['wrong origin', ({ routingDecision }) => { routingDecision.request.origin = 'live'; }],
  ['decision with error', ({ routingDecision }) => { routingDecision.error = 'ROUTING_NO_ELIGIBLE'; }],
  ['selected row with incompatible mode', ({ routingDecision }) => {
    routingDecision.considered.find(row => row.id === routingDecision.selected).reason = 'MODE_INCOMPATIBLE';
  }],
  ['duplicate selection', ({ routingDecision }) => {
    routingDecision.considered.push({ id: routingDecision.selected, reason: 'SELECTED' });
  }],
  ['duplicate selection at the correct length', ({ routingDecision }) => {
    const { considered, selected } = routingDecision;
    const alternate = considered.find(row => row.id !== selected &&
      ['PREFERENCE_FILTERED', 'RANKED_LOWER'].includes(row.reason));
    assert.ok(alternate, 'the valid decision must have a second eligible target');
    alternate.reason = 'SELECTED';
  }],
  ['inherited considered ID with extra own field', ({ routingDecision }) => {
    const { id, ...rest } = routingDecision.considered[0];
    routingDecision.considered[0] = Object.assign(Object.create({ id }), rest, { extra: true });
  }],
  ['inherited decision error with extra own field', job => {
    const { error, ...rest } = job.routingDecision;
    job.routingDecision = Object.assign(Object.create({ error }), rest, { extra: true });
  }],
  ['inherited receipt workspace ID', ({ modeReceipt }) => {
    const { id, root } = modeReceipt.workspace;
    modeReceipt.workspace = Object.assign(Object.create({ id }), { root, extra: true });
  }],
]) {
  test(`R2.5: collection and retry reject ${label} before effects`, async t => {
    const f = await redFixture(t);
    const first = await localAbsence(f, 'RED');
    const reopened = openRun(f.root, f.plan.runId);
    const original = reopened.read();
    assert.ok(matchesStageOrigin(original.value, first));
    assert.deepEqual(await collect(f, first, reopened), first);
    for (const action of [collect, retry]) {
      await t.test(action === collect ? 'collect' : 'retryAbsent', async () => {
        const run = view(reopened, state => change(state.jobs[0]));
        await refuseFormat(f, run, () => action(f, first, run));
      });
    }
  });
}

test('R2.5: collection checks a later receipt during the final reread', async t => {
  const f = await redFixture(t);
  const first = await localAbsence(f, 'RED');
  const later = await absentAfterReserve(f, () => retry(f, first));
  assert.ok(matchesStageOrigin(f.run.read().value, later));
  assert.deepEqual(await collect(f, first), first);
  let reads = 0;
  const run = view(f.run, state => {
    if (++reads === 2) delete state.jobs[1].modeReceipt;
  });
  await refuseFormat(f, run, () => collect(f, first, run));
  assert.equal(reads, 2);
});

async function refuseFormat(f, run, action, expected = checkpointInvalid) {
  const before = f.run.read();
  const calls = f.calls.length;
  const identityCalls = f.identityCalls.length;
  const result = await outcome(action);
  assert.deepEqual({
    code: result.code, message: result.message, calls: f.calls.length - calls,
    identityCalls: f.identityCalls.length - identityCalls, saves: run.saves.length,
    unchanged: f.run.read().version === before.version,
  }, {
    code: expected, message: expected, calls: 0,
    identityCalls: 0, saves: 0, unchanged: true,
  });
  assert.deepEqual(f.run.read(), before);
}

for (const [label, makeError, expected] of [
  ['authenticated checkpoint error', () => routingError(checkpointInvalid), checkpointInvalid],
  ['generic I/O error', () => Error('synthetic I/O failure'), 'ROUTING_RESERVATION_CONFLICT'],
  ['imitated checkpoint error', () => Object.assign(Error(checkpointInvalid), { code: checkpointInvalid }),
    'ROUTING_RESERVATION_CONFLICT'],
]) {
  test(`AC13/14: retryAbsent confirms absence with ${label}`, async t => {
    const f = await redFixture(t);
    const first = await localAbsence(f, 'RED');
    const before = f.run.read();
    assert.ok(matchesStageOrigin(before.value, first));
    const run = view(f.run);
    run.confirm = version => {
      run.confirmations.push(version);
      throw makeError();
    };
    const result = refuseFormat(f, run, () => retry(f, first, run), expected);
    try {
      await result;
    } finally {
      assert.deepEqual(run.confirmations, [before.version]);
    }
  });
}

test('R2.5: valid receipt with an ineligible operational origin retains AC14 diagnostics', async t => {
  const f = await redFixture(t);
  const first = await localAbsence(f, 'RED');
  assert.ok(matchesStageOrigin(f.run.read().value, first));
  const run = view(f.run, state => {
    state.jobs[0].role = 'requirements-reader';
  });
  await refuse(f, run, () => collect(f, first, run), inconclusive);
  await refuse(f, run, () => retry(f, first, run), reserved);
});

test('R2.5 · nova reserva persiste o recibo junto da intenção', async t => {
  const f = await redFixture(t);
  let persisted;
  f.hooks.run = () => { [persisted] = f.jobs(); };
  const job = await f.start();
  assert.equal(persisted.state, 'intent');
  assert.deepEqual(persisted.modeReceipt, {
    workspace: { id: persisted.workspaceId, root: f.root }, hostId: persisted.hostId,
    target: { id: persisted.routingDecision.selected, ...persisted.choice,
      adapter: persisted.adapter, authority: persisted.authority },
    test: true, writes: ['source.test.mjs'],
  });
  assert.deepEqual(job.modeReceipt, persisted.modeReceipt);
});

test('R2.5 · workspace divergente invalida a leitura e a nova reserva', async t => {
  const f = await redFixture(t);
  const first = await localAbsence(f, 'RED');
  const run = view(f.run, state => {
    const job = state.jobs[0];
    job.workspaceId = 'other-workspace';
  });
  await t.test('consulta histórica', () => refuseFormat(f, run, () => collect(f, first, run)));
  await t.test('reserva por ausência', () => refuseFormat(f, run, () => retry(f, first, run)));
});

test('R2.5 · workspace persistido precisa corresponder à raiz', async t => {
  const f = await redFixture(t);
  const first = await localAbsence(f, 'RED');
  f.hooks['workspace ls'] = (_, rows) => rows.map(row =>
    row.workspaceId === first.workspaceId ? { ...row, cwd: join(f.root, 'other') } : row);
  const run = view(f.run);
  await refuse(f, run, () => retry(f, first, run), unverified);
});

for (const key of keys) {
  test(`R2.6 · revisão viva antes de gerar ${key}`, async t => {
    const f = await setup(t);
    await prefix(f, key);
    const run = view(f.run);
    const calls = f.calls.length;
    writeFileSync(join(f.root, 'source.mjs'), 'export const value = 9;\n');
    await refuse(f, run, () => f.request(key, undefined, run), stale);
    assert.equal(f.calls.length, calls);
  });
}

test('R2.6 · barreira após reserva revalida revisão e conserva a prova local', async t => {
  const f = await redFixture(t);
  f.hooks.status = (_, status) => {
    if (f.jobs().length) writeFileSync(join(f.root, 'source.mjs'), 'export const value = 9;\n');
    return status;
  };
  await assert.rejects(f.start, { code: stale });
  const [job] = f.jobs();
  assert.deepEqual([job.state, job.absenceProof, starts(f)], [
    'absent', { kind: 'not-invoked', correlation: job.correlation }, 0,
  ]);
});

for (const otherStage of [false, true]) {
  test(`R2.7 · colisão global em terminal consumido ${otherStage ? 'por cobrança de outra etapa' : 'pela cadeia'}`, async t => {
    const f = await redFixture(t);
    const { absent, terminal } = await correctionAbsence(f);
    let first = absent;
    if (otherStage) {
      await advance(f, 'RED', await retry(f, absent));
      first = await localAbsence(f, 'GREEN');
    }
    const suffix = await absentAfterReserve(f, () => retry(f, first));
    assert.equal(first.attempt, 1);
    assert.deepEqual(await collect(f, first), first);
    const before = f.run.read();
    const calls = f.calls.length;
    for (const field of ['assignmentId', 'correlation', 'executionId']) {
      await t.test(field, async () => {
        const run = view(f.run, state => {
          const job = state.jobs.find(row => row.assignmentId === suffix.assignmentId);
          job[field] = terminal[field];
        });
        const result = await outcome(() => collect(f, first, run));
        assert.ok(field === 'assignmentId'
          ? [inconclusive, invalidAttempt].includes(result.code)
          : result.code === inconclusive, `terminal com colisão de ${field}: ${result.code}`);
        assert.deepEqual(run.saves, []);
        assert.deepEqual(f.run.read(), before);
        assert.equal(f.calls.length, calls);
      });
    }
  });
}
