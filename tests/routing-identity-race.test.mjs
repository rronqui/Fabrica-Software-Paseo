import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { reconcile } from '../core/dispatch.mjs';
import { hasExecutionProof } from '../core/execution-identity.mjs';
import { requestChange } from '../core/slice.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, outcome } from './routing-revocation.test.mjs';
import {
  agents, assertSettledStart, callsFor, collect, competingSave, expectedProof, nativeId, pauseObservation, session,
} from './execution-identity.test.mjs';

const inconclusiveCode = 'ROUTING_COLLECTION_INCONCLUSIVE';

async function expectInconclusive(call) {
  await assert.rejects(call, error => {
    assert.equal(error.code, inconclusiveCode);
    assert.equal(error.message, inconclusiveCode);
    assert.equal(error.cause, undefined);
    return true;
  }, 'a chamada deve rejeitar sem devolver o terminal histórico');
}

async function terminalFixture(t) {
  const f = await fixture(t);
  const job = await f.start();
  const reply = session(f, job, { terminal: true });
  const result = await collect(f, job);
  assert.equal(result.job?.valid, true);
  assert.equal(agents(f.run), 1);
  return { f, job, reply };
}

for (const [name, refutation, confirm] of [
  ['autoridade trocada após resposta vinculada', false, status => ({ ...status, serverId: 'other-authority' })],
  ['autoridade trocada após refutação', true, status => ({ ...status, serverId: 'other-authority' })],
  ['falha na confirmação final', false, () => { throw Error('Falha sintética de status'); }],
  ['host perdido durante a confirmação final', true, (status, f) => {
    f.setEnv('FABRICA_ROUTING_HOST_ID', 'other-host');
    return status;
  }],
  ['home divergente na confirmação final', false, status => ({ ...status, home: 'other-home' })],
]) {
  test(`AC13 · ${name} preserva a prova e a reserva`, async t => {
    const { f, job, reply } = await terminalFixture(t);
    const before = f.run.read();
    const offset = f.calls.length;
    if (refutation) reply.logs.agentId += '-other';
    const logs = f.hooks.logs;
    f.hooks.logs = (...args) => {
      f.hooks.status = (_count, status) => confirm(status, f);
      return logs(...args);
    };
    const result = await collect(f, job);
    assert.deepEqual(result, { code: inconclusiveCode, message: inconclusiveCode });
    assert.deepEqual(f.run.read(), before);
    assert.equal(agents(f.run), 1);
    assert.equal(callsFor(f, 'run').length, 1);
    assert.deepEqual(f.calls.slice(offset).map(call => call.operation),
      ['status', 'workspace ls', 'ls', 'inspect', 'logs', 'status']);
  });
}

const reconcileJob = (f, job, run = f.run) => reconcile(run, f.adapter, job.assignmentId);
const syntheticReadError = () => { throw Error('Detalhe privado sintético da leitura'); };

for (const [name, refuted, lastRead, disturb, linked = false] of [
  ['timeout em find', false, 'ls', f => {
    f.hooks.ls = () => { throw Object.assign(Error('Timeout sintético'), { killed: true }); };
  }],
  ['lista de sessões vazia', false, 'ls', f => { f.hooks.ls = () => []; }],
  ['transporte em inspect', false, 'inspect', f => { f.hooks.inspect = syntheticReadError; }],
  ['transporte em logs', false, 'logs', f => { f.hooks.logs = syntheticReadError; }],
  ['inspect sem raiz', false, 'inspect', (_f, reply) => { delete reply.info.Cwd; }],
  ['find sem raiz', false, 'ls', (_f, reply) => { delete reply.rows[0].cwd; }],
  ['logs sem ID', false, 'logs', (_f, reply) => { delete reply.logs.agentId; }],
  ['sessão ativa vinculada', false, 'logs', (_f, reply) => { reply.info.Status = 'running'; }, true],
  ['sessão desconhecida vinculada', false, 'logs', (_f, reply) => { reply.info.Status = 'unknown'; }, true],
  ['autoridade divergente', false, 'status', f => { f.status.serverId = 'other-authority'; }],
  ['daemon não alcançável', false, 'status', f => { f.status.connectedDaemon = 'unreachable'; }],
  ['workspace ausente', false, 'workspace ls', f => { f.workspace.pop(); }],
  ['workspace sem raiz', false, 'workspace ls', f => { delete f.workspace.at(-1).cwd; }],
  ['falha de transporte no workspace', false, 'workspace ls', f => { f.hooks['workspace ls'] = syntheticReadError; }],
  ['conexão muda durante consulta contraditória', false, 'workspace ls', f => {
    f.hooks['workspace ls'] = (_count, rows) => {
      f.setEnv('PASEO_HOME', `${f.paseoHome}-other`);
      return [...rows, { ...rows.at(-1) }];
    };
  }],
  ['workspace duplicado', true, 'workspace ls', f => { f.workspace.push({ ...f.workspace.at(-1) }); }],
  ['raiz do workspace contraditória', true, 'workspace ls', f => { f.workspace.at(-1).cwd = dirname(f.root); }],
  ['find ambíguo', true, 'ls', (_f, reply) => { reply.rows.push({ ...reply.rows[0] }); }],
  ['inspect contraditório', true, 'inspect', (f, reply) => { reply.info.Cwd = dirname(f.root); }],
  ['logs contraditórios', true, 'logs', (_f, reply) => { reply.logs.agentId += '-other'; }],
]) {
  test(`AC13.2a/AC13.3a · recoleta terminal com ${name}`, async t => {
    const { f, job, reply } = await terminalFixture(t);
    disturb(f, reply);
    const before = f.run.read();
    const startCalls = f.calls.length;
    const result = await collect(f, job);
    const cli = f.calls.slice(startCalls);
    const order = ['status', 'workspace ls', 'ls', 'inspect', 'logs'];
    const expectedReads = order.slice(0, order.indexOf(lastRead) + 1);
    if (refuted || linked) expectedReads.push('status');
    assert.deepEqual(cli.map(entry => entry.operation), expectedReads);
    assert.ok(cli.every(entry => entry.json && entry.home === f.paseoHome));
    const workspace = cli.find(entry => entry.operation === 'workspace ls');
    if (workspace) assert.deepEqual(workspace.cli, ['workspace', 'ls', '--background']);
    const expected = structuredClone(before);
    if (refuted) {
      expected.version++;
      expected.value.jobs[0].executionProof.invalidated = true;
    }
    const after = openRun(f.root, job.runId).read();
    assert.equal(after.value.jobs[0].executionProof.invalidated, refuted ? true : undefined,
      'somente refutação confirmada invalida a prova');
    assert.deepEqual(after, expected);
    assert.equal(hasExecutionProof(after.value, after.value.jobs[0]), !refuted);
    assert.equal(agents(f.run), refuted ? 0 : 1);
    assert.equal(callsFor(f, 'run').length, 1);
    assert.deepEqual({ code: result.code, message: result.message },
      { code: inconclusiveCode, message: inconclusiveCode });
  });
}

test('AC13.2a · duplicata ou raiz contraditória mantém diagnóstico E1 antes da reserva', async t => {
  const f = await fixture(t);
  const before = f.run.read();
  const row = f.workspace.at(-1);
  for (const rows of [[row, { ...row }], [{ ...row, cwd: dirname(f.root) }]]) {
    f.hooks['workspace ls'] = () => rows;
    await assert.rejects(f.start, { code: 'ROUTING_IDENTITY_UNVERIFIED', message: 'ROUTING_IDENTITY_UNVERIFIED' });
    assert.deepEqual(f.run.read(), before);
  }
  assert.equal(callsFor(f, 'run').length, 0);
});

test('AC13.2a · dublê com autoridade confirmada e raiz de workspace contraditória', async t => {
  const { f, job } = await terminalFixture(t);
  const calls = [];
  const adapter = {
    async authority() { calls.push('authority'); return { authority: job.authority }; },
    async lookupWorkspace() {
      calls.push('workspace');
      return { workspaceId: job.workspaceId, cwd: dirname(f.root) };
    },
    async find() { calls.push('find'); return null; },
  };
  const result = await outcome(() => reconcile(f.run, adapter, job.assignmentId));
  assert.deepEqual(calls, ['authority', 'workspace', 'authority']);
  assert.equal(f.jobs()[0].executionProof.invalidated, true);
  assert.deepEqual(result, { code: inconclusiveCode, message: inconclusiveCode });
});

const invalidate = job => { job.executionProof.invalidated = true; };

async function refuteSession(f, job, reply) {
  reply.rows.push({ ...reply.rows[0] });
  try {
    return await collect(f, job);
  } finally {
    reply.rows.pop();
  }
}

for (const intervening of ['invalidação', 'invalidação e restauração', 'troca de intenção', 'troca de ID']) {
  test(`AC13.3b · confirmação antiga cruza ${intervening} antes da releitura`, { timeout: 5000 }, async t => {
    const { f, job, reply } = await terminalFixture(t);
    const terminal = f.run.read();
    if (intervening.startsWith('troca')) reply.envelope.evidence = 'Resposta de intenção anterior.';
    const gate = pauseObservation(f);
    const pending = collect(f, job);
    let winner;
    try {
      assert.equal(await Promise.race([pending, gate.reached]), undefined);
      if (intervening.startsWith('invalidação')) {
        await refuteSession(f, job, reply);
        assert.equal(agents(f.run), 0);
        if (intervening.endsWith('restauração')) assert.equal((await collect(f, job)).job?.valid, true);
      } else {
        const changed = f.run.read();
        if (intervening.endsWith('intenção')) changed.value.jobs[0].correlation += '-new';
        else changed.value.jobs[0].executionId += '-new';
        f.run.save(changed.value, changed.version);
      }
      winner = f.run.read();
    } finally {
      gate.release();
    }
    const result = await pending;
    assert.deepEqual({ code: result.code, message: result.message },
      { code: inconclusiveCode, message: inconclusiveCode }, 'a geração vencedora impede usar a confirmação antiga');
    assert.deepEqual(f.run.read(), winner);
    if (intervening.startsWith('invalidação')) {
      const restored = await collect(f, job);
      assert.deepEqual(restored.job, terminal.value.jobs[0]);
      const stable = f.run.read();
      const reads = f.calls.length;
      assert.deepEqual((await collect(f, job)).job, restored.job);
      assert.deepEqual(f.calls.slice(reads).map(call => call.operation),
        ['status', 'workspace ls', 'ls', 'inspect', 'logs', 'status']);
      assert.deepEqual(f.run.read(), stable);
      assert.equal(agents(f.run), 1);
    }
    assert.equal(callsFor(f, 'run').length, 1);
  });
}

test('AC13.3b · início de conclusão sem conflito perde CAS para invalidação', async t => {
  const f = await fixture(t);
  const job = await f.start();
  session(f, job);
  assert.equal((await collect(f, job)).job?.state, 'active');
  assert.equal(agents(f.run), 1);
  const before = f.run.read();
  session(f, job, { terminal: true });
  const run = competingSave(f, invalidate);
  const result = await collect(f, job, run);
  assert.deepEqual({ code: result.code, message: result.message },
    { code: inconclusiveCode, message: inconclusiveCode }, 'o retry não publica a confirmação da geração anterior');
  assert.equal(run.attempts, 1);
  invalidate(before.value.jobs[0]);
  assert.deepEqual(f.run.read(), { version: before.version + 1, value: before.value });
  assert.equal(agents(f.run), 0);
  assert.equal((await collect(f, job)).job?.valid, true);
  assert.equal(agents(f.run), 1);
  assert.equal(callsFor(f, 'run').length, 1);
});

test('AC13.3b · refutação confirmada invalida conclusão concorrente que grava primeiro', { timeout: 5000 }, async t => {
  const f = await fixture(t);
  const job = await f.start();
  const reply = session(f, job, { terminal: true });
  reply.logs.agentId += '-other';
  const gate = pauseObservation(f);
  const pending = collect(f, job);
  let winner;
  try {
    assert.equal(await Promise.race([pending, gate.reached]), undefined);
    reply.logs.agentId = job.executionId;
    assert.equal((await collect(f, job)).job?.valid, true);
    winner = f.run.read();
  } finally {
    gate.release();
  }
  const result = await pending;
  invalidate(winner.value.jobs[0]);
  assert.deepEqual(f.run.read(), { version: winner.version + 1, value: winner.value });
  assert.equal(agents(f.run), 0);
  assert.deepEqual({ code: result.code, message: result.message },
    { code: inconclusiveCode, message: inconclusiveCode });
});

for (const atCas of [false, true]) {
  test(`AC13.3b · conflito terminal prevalece sobre invalidação ${atCas ? 'no retry do CAS' : 'na primeira releitura'}`,
    { timeout: 5000 }, async t => {
      const { f, job, reply } = await terminalFixture(t);
      const before = f.run.read();
      const originalEvidence = reply.envelope.evidence;
      reply.envelope.evidence = 'Resposta sintética terminal divergente.';
      let result;
      if (atCas) {
        const run = competingSave(f, invalidate);
        result = await collect(f, job, run);
        assert.equal(run.attempts, 2);
      } else {
        const gate = pauseObservation(f);
        const pending = collect(f, job);
        try {
          assert.equal(await Promise.race([pending, gate.reached]), undefined);
          await refuteSession(f, job, reply);
          assert.equal(f.run.read().version, before.version + 1);
          assert.equal(agents(f.run), 0);
        } finally {
          gate.release();
        }
        result = await pending;
      }
      const after = openRun(f.root, job.runId).read();
      const saved = after.value.jobs[0];
      assert.equal(result.code, undefined, 'o CAS bem-sucedido devolve o conflito terminal');
      assert.deepEqual(result.job, saved);
      assert.equal(saved.valid, false);
      assert.equal(saved.error, 'Conflicting terminal results');
      const secondResponse = JSON.stringify([job.executionId, 'completed', JSON.stringify(reply.envelope)]);
      const secondDigest = createHash('sha256').update(secondResponse, 'utf8').digest('hex');
      assert.equal(saved.conflictDigest, secondDigest);
      assert.notEqual(secondDigest, saved.responseDigest);
      Object.assign(before.value.jobs[0], {
        valid: false, error: 'Conflicting terminal results', conflictDigest: saved.conflictDigest,
      });
      invalidate(before.value.jobs[0]);
      assert.deepEqual(after, { version: before.version + 2, value: before.value });
      assert.equal(agents(f.run), 0);
      reply.envelope.evidence = originalEvidence;
      assert.deepEqual((await collect(f, job)).job, saved);
      assert.deepEqual(f.run.read(), after);
      assert.equal(callsFor(f, 'run').length, 1);
    });
}

for (const [fault, timing, winnerType] of [
  ['inspect', 'primeira releitura', 'X'],
  ['logs', 'releitura final', 'X'],
  ['logs', 'CAS', 'X'],
  ['logs', 'primeira releitura', 'Y'],
  ['inspect', 'primeira releitura', 'outra intenção'],
  ['find', 'primeira releitura', 'sem vínculo'],
  ['inspect', 'primeira releitura', 'sem vencedor'],
  ['logs', 'primeira releitura', 'conflito definitivo'],
]) {
  test(`AC14.6.1 · ${fault}, ${timing}, ${winnerType}`, async t => {
    const { f, job } = await lostStart(t);
    delete f.hooks.run;
    const initial = f.run.read();
    let winner = initial;
    let active;
    if (!winnerType.startsWith('sem ')) {
      const intent = { ...job };
      if (winnerType === 'outra intenção') intent.correlation += '-other';
      const winnerRun = {
        read: () => structuredClone(winner === initial ? {
          ...initial, value: { ...initial.value, jobs: [intent] },
        } : winner),
        save: (value, version) => { winner = structuredClone({ value, version: version + 1 }); },
      };
      if (winnerType === 'outra intenção') intent.startSettled = { correlation: intent.correlation };
      if (timing === 'CAS') {
        session(f, intent);
        assert.equal((await collect(f, intent, winnerRun)).job?.state, 'active');
        active = winner;
        assert.equal(active.value.jobs[0].executionId, nativeId);
      }
      const reply = session(f, intent, { id: winnerType === 'Y' ? 'Native-Y' : nativeId, terminal: true });
      assert.equal((await collect(f, intent, winnerRun)).job?.valid, true);
      if (winnerType === 'conflito definitivo') {
        reply.envelope.evidence = 'Segundo retorno terminal divergente.';
        assert.equal((await collect(f, intent, winnerRun)).job?.error, 'Conflicting terminal results');
      }
    }
    const reply = session(f, job, { terminal: true });
    if (fault === 'inspect') reply.info.Id += '-other';
    else if (fault === 'logs') reply.logs.agentId += '-other';
    else reply.rows.push({ ...reply.rows[0] });

    const readAt = timing === 'releitura final' ? 3 : 2;
    let reads = 0;
    let saves = 0;
    const run = {
      ...f.run,
      read() {
        if (++reads === readAt && winner !== initial) f.run.save((active ?? winner).value, initial.version);
        return f.run.read();
      },
      save(value, version) {
        if (++saves === 1 && timing === 'CAS') f.run.save(winner.value, version);
        return f.run.save(value, version);
      },
    };
    const offset = f.calls.length;
    const result = await collect(f, job, run);
    const expectedCalls = ['status', 'workspace ls', 'ls', 'inspect', 'logs'];
    assert.deepEqual(f.calls.slice(offset).map(call => call.operation),
      [...expectedCalls.slice(0, fault === 'find' ? 3 : fault === 'inspect' ? 4 : 5), 'status']);
    const after = f.run.read();
    const saved = after.value.jobs[0];
    if (winnerType === 'X') {
      assert.equal(saved.executionProof?.invalidated, true, 'a refutação vinculada deve invalidar X');
      assert.equal(after.version, initial.version + (timing === 'CAS' ? 3 : 2));
      assert.equal(saves, timing === 'CAS' ? 2 : 1);
      assert.equal(agents(f.run), 0);
      assert.equal((await collect(f, saved)).code, inconclusiveCode);
      assert.deepEqual(f.run.read(), after, 'repetir a refutação conserva a geração');
    } else {
      assert.deepEqual(after.value, winner.value);
      assert.equal(after.version, initial.version + Number(winner !== initial));
      assert.equal(saves, 0);
    }
    if (winnerType === 'conflito definitivo') {
      assert.deepEqual(result.job, saved);
      assert.equal(saved.error, 'Conflicting terminal results');
      assert.deepEqual((await collect(f, saved)).job, saved);
      assert.deepEqual(f.run.read(), after);
    } else {
      assert.deepEqual(result, { code: inconclusiveCode, message: inconclusiveCode });
    }
    assert.deepEqual(saved.startSettled, winner.value.jobs[0].startSettled);
    assert.equal(callsFor(f, 'run').length, 1);
  });
}

test('AC14.6.1 · refutação pelo ID original para após quatro disputas', async t => {
  const { f, job } = await lostStart(t);
  session(f, job, { terminal: true });
  const confirmed = (await collect(f, job)).job;
  assert.equal(confirmed?.valid, true);
  assert.deepEqual(confirmed.startSettled, job.startSettled);
  const before = f.run.read();
  session(f, confirmed, { terminal: true }).logs.agentId += '-other';
  const offset = f.calls.length;
  let saves = 0;
  const run = {
    ...f.run,
    save(value, version) {
      ++saves;
      f.run.save(before.value, version);
      return f.run.save(value, version);
    },
  };
  assert.deepEqual(await collect(f, confirmed, run), {
    code: 'ROUTING_RESERVATION_CONFLICT', message: 'ROUTING_RESERVATION_CONFLICT',
  });
  assert.equal(saves, 4);
  assert.deepEqual(f.run.read(), { ...before, version: before.version + 4 });
  assert.deepEqual(f.calls.slice(offset).map(call => call.operation),
    ['status', 'workspace ls', 'ls', 'inspect', 'logs', 'status']);
});

for (const fault of ['inventário', 'delta']) {
  test(`AC13.3c · falha de ${fault} é sanitizada e permite recoleta`, async t => {
    const f = await fixture(t);
    const job = await f.start();
    session(f, job, { terminal: true });
    const before = f.run.read();
    let run = f.run;
    let restore = () => {};
    if (fault === 'inventário') {
      const readdir = fs.readdirSync;
      const mock = t.mock.method(fs, 'readdirSync', (directory, options) => {
        if (directory === f.root && options?.withFileTypes) syntheticReadError();
        return readdir(directory, options);
      });
      restore = () => mock.mock.restore();
    } else {
      run = {
        ...f.run,
        read() {
          const view = f.run.read();
          view.value.jobs[0].base.files = null;
          return view;
        },
      };
    }
    try {
      await expectInconclusive(() => reconcileJob(f, job, run));
    } finally {
      restore();
      assert.deepEqual(f.run.read(), before, 'a falha não publica estado parcial');
      assert.equal((await collect(f, job)).job?.valid, true);
      assert.equal(agents(f.run), 1);
      assert.equal(callsFor(f, 'run').length, 1);
    }
  });
}

test('AC13.2b · linhas ilegíveis não bastam para refutar prova', async t => {
  const { f, job, reply } = await terminalFixture(t);
  const [row] = reply.rows;
  const before = f.run.read();
  const checks = [];
  for (const rows of [[null, null], [row, null], [null, row], [{ id: row.id }], []]) {
    const baseline = f.run.read();
    reply.rows = rows;
    const firstCall = f.calls.length;
    const result = await collect(f, job);
    checks.push({
      error: result.code,
      operations: f.calls.slice(firstCall).map(call => call.operation),
      checkpoint: f.run.read().version === baseline.version && hasExecutionProof(f.run.read().value, f.jobs()[0]),
      agents: agents(f.run),
    });
    reply.rows = [row];
    assert.deepEqual((await collect(f, job)).job, before.value.jobs[0]);
  }
  assert.deepEqual(checks, checks.map(() => ({
    error: inconclusiveCode, operations: ['status', 'workspace ls', 'ls'], checkpoint: true, agents: 1,
  })), 'nenhuma ordenação de itens insuficientes pode invalidar ou confirmar a prova');
  assert.deepEqual(f.run.read(), before);
  reply.rows = [row];
  assert.deepEqual((await collect(f, job)).job, before.value.jobs[0]);
  assert.deepEqual(f.run.read(), before);
  assert.equal(callsFor(f, 'run').length, 1);
});

for (const proofInvalidated of [false, true]) {
  test(`AC13.3e · guardas de inventário em terminal com prova ${proofInvalidated ? 'invalidada' : 'utilizável'}`, async t => {
    const { f, job, reply } = await terminalFixture(t);
    const first = f.run.read();
    if (proofInvalidated) {
      await refuteSession(f, job, reply);
      assert.equal(agents(f.run), 0);
    }
    const before = f.run.read();
    const readdir = fs.readdirSync;
    const spy = t.mock.method(fs, 'readdirSync', (directory, options) => {
      if (directory === f.root && options?.withFileTypes) syntheticReadError();
      return readdir(directory, options);
    });
    const outcomes = [];
    try {
      outcomes.push((await collect(f, job)).code);
    } finally {
      spy.mock.restore();
    }
    assert.deepEqual(f.run.read(), before);
    const badDelta = {
      ...f.run,
      read() {
        const snapshot = f.run.read();
        snapshot.value.jobs[0].base.files = null;
        return snapshot;
      },
    };
    outcomes.push((await collect(f, job, badDelta)).code);
    assert.deepEqual(f.run.read(), before);
    for (const file of ['later-phase.mjs', f.plan.tests[0]]) {
      const path = join(f.root, file);
      writeFileSync(path, '// Alteração posterior sintética.\n');
      try {
        outcomes.push((await collect(f, job)).code);
      } finally {
        fs.unlinkSync(path);
      }
    }
    assert.equal(f.run.read().version, before.version, 'inventário diferente não muda o terminal nem a prova');
    assert.deepEqual(f.run.read(), before);
    assert.deepEqual(outcomes, [inconclusiveCode, inconclusiveCode, inconclusiveCode, inconclusiveCode],
      'leitura, cálculo e inventário alterado dentro ou fora do escopo vedam novo aceite');
    assert.deepEqual((await collect(f, job)).job, first.value.jobs[0]);
    const stable = f.run.read();
    assert.equal(stable.version, before.version + Number(proofInvalidated));
    assert.deepEqual((await collect(f, job)).job, first.value.jobs[0]);
    assert.deepEqual(f.run.read(), stable);
    assert.equal(callsFor(f, 'run').length, 1);
  });
}

for (const [name, error, disturb] of [
  ['configuração ausente', 'Unexpected execution settings', (_f, reply) => { delete reply.info.Provider; }],
  ['configuração divergente', 'Unexpected execution settings', (_f, reply) => { reply.info.Model += '-other'; }],
  ['parsing falha', 'Invalid response', (f, _reply, t) => t.mock.method(f.adapter, 'parseResult', syntheticReadError)],
  ['envelope perde vínculo', 'Invalid response', (f, _reply, t) => {
    const parse = f.adapter.parseResult;
    t.mock.method(f.adapter, 'parseResult', (...args) => ({ ...parse(...args), revision: 'other-revision' }));
  }],
]) {
  test(`AC13.3e · mesmo terminal reavalia ${name} e preserva primeiro resultado`, async t => {
    const { f, job, reply } = await terminalFixture(t);
    const first = f.jobs()[0];
    disturb(f, reply, t);
    const { job: rejected } = await collect(f, job);
    assert.equal(rejected?.valid, false, 'mesmo digest não dispensa as guardas do terminal');
    assert.equal(rejected.error, error);
    for (const field of ['result', 'responseDigest', 'output', 'delta']) assert.deepEqual(rejected[field], first[field]);
    assert.equal(callsFor(f, 'run').length, 1);
  });
}

test('AC13.3e · repetição não reabilita terminal originalmente rejeitado', async t => {
  const f = await fixture(t);
  const job = await f.start();
  const reply = session(f, job, { terminal: true });
  const model = reply.info.Model;
  delete reply.info.Model;
  const first = (await collect(f, job)).job;
  assert.equal(first?.valid, false);
  assert.equal(first.error, 'Unexpected execution settings');
  const before = f.run.read();
  assert.deepEqual((await collect(f, job)).job, first);
  reply.info.Model = model;
  assert.deepEqual((await collect(f, job)).job, first);
  assert.deepEqual(f.run.read(), before);
});

for (const [readFailure, label] of [[2, 'após evidência'], [3, 'após perder CAS'], [4, 'no retry']]) {
  test(`AC13.3f · falha de releitura ${label} preserva a geração e sanitiza o erro`, async t => {
    const { f, job, reply } = await terminalFixture(t);
    reply.envelope.evidence = 'Segundo terminal sintético.';
    const before = f.run.read();
    const competing = competingSave(f, invalidate);
    let reads = 0;
    const run = {
      read() {
        if (++reads === readFailure) syntheticReadError();
        return f.run.read();
      },
      save: competing.save,
    };
    const result = await reconcileJob(f, job, run).then(job => ({ job }), error => ({
      code: error.code,
      message: error.message,
      cause: error.cause,
    }));
    assert.equal(reads, readFailure);
    assert.equal(competing.attempts, readFailure === 2 ? 0 : 1);
    if (readFailure > 2) {
      invalidate(before.value.jobs[0]);
      before.version++;
    }
    assert.deepEqual(f.run.read(), before);
    assert.deepEqual(result, {
      code: 'ROUTING_RESERVATION_CONFLICT', message: 'ROUTING_RESERVATION_CONFLICT', cause: undefined,
    });
  });
}

test('AC13.2b · contradições tardias prevalecem sobre linhas ilegíveis com origem comprovada', async t => {
  const { f, job, reply } = await terminalFixture(t);
  const [row] = reply.rows;
  const contradictions = [
    ...['id', 'workspaceId'].map(key => ({ [key]: `${row[key]}-other` })),
    { cwd: dirname(f.root) },
    ...Object.entries(row.labels).map(([key, value]) => ({ labels: { [key]: `${value}-other` } })),
  ];
  for (const rows of [...contradictions.map(entry => [row, null, entry]), [row, null, { ...row }]]) {
    reply.rows = rows;
    const before = f.run.read();
    const originalAuthority = f.status.serverId;
    f.status.serverId = 'different-authority';
    await expectInconclusive(() => reconcileJob(f, job));
    assert.deepEqual(f.run.read(), before);
    f.status.serverId = originalAuthority;
    f.hooks.ls = () => {
      f.setEnv('PASEO_HOME', `${f.paseoHome}-other`);
      return rows;
    };
    await expectInconclusive(() => reconcileJob(f, job));
    assert.deepEqual(f.run.read(), before);
    f.setEnv('PASEO_HOME', f.paseoHome);
    f.hooks.ls = () => reply.rows;
    await expectInconclusive(() => reconcileJob(f, job));
    invalidate(before.value.jobs[0]);
    assert.deepEqual(f.run.read(), { version: before.version + 1, value: before.value });
    assert.equal(agents(f.run), 0);
    reply.rows = [row];
    assert.equal((await collect(f, job)).job?.valid, true);
    assert.equal(agents(f.run), 1);
  }
  assert.equal(callsFor(f, 'run').length, 1);
});

for (const scenario of ['estável', 'invalidação no inventário', 'falha na releitura final']) {
  test(`AC13.3g · retorno terminal sem gravação: ${scenario}`, { timeout: 25000 }, async t => {
    const { f, job } = await terminalFixture(t);
    const before = f.run.read();
    const expected = structuredClone(before);
    const events = [];
    let readAfterObservation = false;
    let invalidated = false;
    let saves = 0;
    const readdir = fs.readdirSync;
    t.mock.method(fs, 'readdirSync', (directory, options) => {
      if (directory === f.root && options?.withFileTypes) {
        events.push('inventário');
        if (scenario === 'invalidação no inventário' && readAfterObservation && !invalidated) {
          invalidate(expected.value.jobs[0]);
          f.run.save(expected.value, expected.version);
          expected.version++;
          invalidated = true;
        }
      }
      return readdir(directory, options);
    });
    const parse = f.adapter.parseResult;
    t.mock.method(f.adapter, 'parseResult', (...args) => {
      events.push('parsing');
      return parse(...args);
    });
    const firstCall = f.calls.length;
    let callsAtLastRead;
    const run = {
      read() {
        const afterParsing = events.includes('parsing');
        if (f.calls.slice(firstCall).some(call => call.operation === 'logs')) readAfterObservation = true;
        events.push('leitura');
        callsAtLastRead = f.calls.length;
        if (scenario === 'falha na releitura final' && afterParsing) syntheticReadError();
        return f.run.read();
      },
      save(value, version) {
        saves++;
        return f.run.save(value, version);
      },
    };
    const result = await reconcileJob(f, job, run).then(job => ({ job }), error => ({ error }));
    assert.ok(readAfterObservation && events.includes('parsing'), 'a recoleta alcançou as guardas de saída');
    assert.equal(saves, 0);
    assert.deepEqual(f.run.read(), expected);
    if (scenario === 'estável') {
      assert.deepEqual(result.job, before.value.jobs[0]);
      assert.equal(events.at(-1), 'leitura', 'a leitura da geração sucede inventário e parsing');
      assert.equal(f.calls.length, callsAtLastRead, 'não há consulta ao adaptador depois da barreira');
    } else if (scenario === 'invalidação no inventário') {
      assert.equal(invalidated, true, 'o concorrente gravou durante o inventário após a releitura');
      assert.equal(result.error?.code, inconclusiveCode, 'a confirmação obsoleta deve rejeitar');
      assert.equal(result.error.message, inconclusiveCode);
      assert.equal(result.job, undefined);
    } else {
      const code = 'ROUTING_RESERVATION_CONFLICT';
      assert.equal(result.error?.code, code, 'a falha na última releitura deve rejeitar');
      assert.equal(result.error.message, code);
      assert.deepEqual(Object.getOwnPropertyNames(result.error).sort(), ['code', 'message', 'stack']);
      assert.doesNotMatch(result.error.stack, /Detalhe privado sintético/);
      assert.equal(result.job, undefined);
    }
  });
}

test('AC13.3g · retorno ativo sem gravação confirma a geração', { timeout: 25000 }, async t => {
  const f = await fixture(t);
  const job = await f.start();
  session(f, job);
  assert.equal((await collect(f, job)).job?.state, 'active');
  const before = f.run.read();
  let readsAfterObservation = 0;
  let saves = 0;
  const firstCall = f.calls.length;
  let callsAtLastRead;
  const run = {
    read() {
      if (f.calls.slice(firstCall).some(call => call.operation === 'inspect')) readsAfterObservation++;
      callsAtLastRead = f.calls.length;
      return f.run.read();
    },
    save(value, version) {
      saves++;
      return f.run.save(value, version);
    },
  };
  assert.deepEqual(await reconcileJob(f, job, run), before.value.jobs[0]);
  assert.equal(saves, 0);
  assert.deepEqual(f.run.read(), before);
  assert.ok(readsAfterObservation >= 2, 'a recoleta ativa exige releitura de confirmação');
  assert.equal(f.calls.length, callsAtLastRead);
});

async function lostStart(t) {
  const f = await fixture(t);
  f.hooks.run = syntheticReadError;
  assert.equal((await outcome(f.start)).code, 'ROUTING_START_UNCONFIRMED');
  const [job] = f.jobs();
  assertSettledStart(job);
  assert.equal(job.executionId, undefined);
  return { f, job };
}

async function lostStartE1(t) {
  const { f, job } = await lostStart(t);
  const originalCheckpoint = f.run.read();
  const runId = 'e1-intent-control';
  const legacy = openRun(f.root, runId);
  const original = { ...job, runId, state: 'intent' };
  delete original.startSettled;
  assert.deepEqual(legacy.read(), { version: 0, value: null });
  legacy.save({ ...originalCheckpoint.value, runId, jobs: [original] }, 0);
  assert.deepEqual(openRun(f.root, runId).read().value.jobs, [original]);
  assert.equal(Object.hasOwn(legacy.read().value.jobs[0], 'startSettled'), false);
  assert.deepEqual(f.run.read(), originalCheckpoint);
  return {
    f: { ...f, run: legacy, start: () => requestChange(legacy, f.adapter, 'RED') },
    job: original,
    assertOriginal: () => assert.deepEqual(f.run.read(), originalCheckpoint),
  };
}

for (const { timing, fault, winnerId = nativeId, changeIntent = false } of [
  { timing: 'releitura', fault: 'inspect' },
  { timing: 'releitura', fault: 'logs' },
  { timing: 'CAS', fault: 'inspect' },
  { timing: 'CAS', fault: 'logs' },
  { timing: 'releitura', fault: 'inspect', winnerId: 'Native-Other' },
  { timing: 'CAS', fault: 'logs', winnerId: 'Native-Other' },
  { timing: 'releitura', fault: 'logs', changeIntent: true },
  { timing: 'CAS', fault: 'logs', changeIntent: true },
  { timing: 'CAS', fault: 'find' },
]) {
  const refutesWinner = winnerId === nativeId && fault !== 'find' && !changeIntent;
  const criterion = timing === 'CAS' && changeIntent ? 'AC13.3h' : 'AC13.3d';
  const control = winnerId !== nativeId ? ' com ID diferente' : changeIntent ? ' com intenção diferente' : '';
  test(`${criterion} · início perdido, refutação em ${fault} e aceite ${timing === 'CAS' ? 'no CAS' : 'na releitura'}${control}`,
    { timeout: 5000 }, async t => {
      const { f, job, assertOriginal } = await lostStartE1(t);
      const initial = f.run.read();
      let winner;
      let result;
      const confirm = async () => {
        const intent = changeIntent ? { ...job, correlation: `${job.correlation}-other` } : job;
        const winnerRun = {
          read() {
            const snapshot = f.run.read();
            snapshot.value.jobs[0].correlation = intent.correlation;
            return snapshot;
          },
          save(value, version) {
            winner = { value, version: version + 1 };
            if (timing === 'releitura') f.run.save(value, version);
          },
        };
        session(f, intent, { id: winnerId, terminal: true });
        assert.equal((await collect(f, intent, winnerRun)).job?.valid, true);
        assert.equal(winner.value.jobs[0].executionId, winnerId);
        assert.equal(winner.value.jobs[0].correlation, intent.correlation);
      };
      const contradict = () => {
        const reply = session(f, job, { terminal: true });
        if (fault === 'inspect') reply.info.Id += '-other';
        else if (fault === 'logs') reply.logs.agentId += '-other';
        else reply.rows.push({ ...reply.rows[0] });
      };
      if (timing === 'CAS') {
        await confirm();
        assert.deepEqual(f.run.read(), initial);
        contradict();
        const run = competingSave(f, current => Object.assign(current, winner.value.jobs[0]));
        result = await collect(f, job, run);
        assert.equal(run.attempts, refutesWinner ? 2 : 1,
          'o retry só grava refutação vinculada ao ID e à intenção confirmados');
      } else {
        contradict();
        const operation = fault;
        const reached = Promise.withResolvers();
        const release = Promise.withResolvers();
        const reply = f.hooks[operation];
        f.hooks[operation] = async (...args) => {
          const snapshot = reply(...args);
          f.hooks[operation] = reply;
          reached.resolve();
          await release.promise;
          return snapshot;
        };
        const pending = collect(f, job);
        try {
          assert.equal(await Promise.race([pending, reached.promise]), undefined);
          assert.deepEqual(f.run.read(), initial);
          await confirm();
        } finally {
          release.resolve();
        }
        result = await pending;
      }
      if (refutesWinner) {
        invalidate(winner.value.jobs[0]);
        winner.version++;
      }
      const after = f.run.read();
      assert.equal(after.value.jobs[0].executionProof.invalidated, refutesWinner ? true : undefined,
        'a refutação alcança somente a intenção vigente com o ID confirmado em find');
      assert.deepEqual(after, winner);
      assert.deepEqual({ code: result.code, message: result.message },
        { code: inconclusiveCode, message: inconclusiveCode });
      assert.equal(agents(f.run), refutesWinner ? 0 : 1);
      assert.equal((await outcome(f.start)).code, 'ROUTING_STAGE_RESERVED');
      assert.equal(callsFor(f, 'run').length, 1);
      assertOriginal();
    });
}
