import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { parseResult } from '../adapters/paseo.mjs';
import { reconcile } from '../core/dispatch.mjs';
import { hasExecutionProof } from '../core/execution-identity.mjs';
import { projectAuthority, projectWorkspace, routingError } from '../core/routing-authority.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { matchesStageOrigin } from '../core/routing-origin.mjs';
import { fixture as e1Fixture, seedDraft } from './routing-revocation.test.mjs';

const X = 'Native-X';
const Y = 'Native-Y';
const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const conflict = 'ROUTING_RESERVATION_CONFLICT';
const stale = 'CHECKPOINT_STALE_VERSION';
const privateDetail = 'detalhe privado sintético';
const failure = code => Object.assign(Error(privateDetail), { code });
const digest = (id, state, text) => createHash('sha256')
  .update(JSON.stringify([id, state, text])).digest('hex');

function fixture(t, projectRoot, checkpoint, officialJob) {
  const root = projectRoot ?? fs.realpathSync(process.cwd());
  const home = officialJob ? process.env.PASEO_HOME : join(root, 'synthetic-paseo-home');
  const hostId = officialJob?.hostId ?? 'Host-A';
  const authority = officialJob?.authority ?? 'Daemon-A';
  const workspaceId = officialJob?.workspaceId ?? 'Workspace-A';
  const environment = checkpoint ? {} : { PASEO_HOME: home, FABRICA_ROUTING_HOST_ID: hostId };
  for (const [name, value] of Object.entries(environment)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  const readdir = fs.readdirSync;
  let duringInventory;
  if (!projectRoot) t.mock.method(fs, 'readdirSync', (path, options) => {
    if (path !== root || !options?.withFileTypes) return readdir(path, options);
    duringInventory?.();
    return [];
  });
  const base = inventory(root);
  const choice = { provider: 'Provider-A', model: 'Model-A', effort: 'low', mode: 'write' };
  const target = { id: 'Target-A', adapter: 'paseo', authority, ...choice };
  const dataClass = 'internal';
  const risk = 'low';
  const writes = ['source.test.mjs'];
  const preferences = ['demand', 'personalProject', 'personalGlobal', 'defaults']
    .map(origin => ({ origin, outcome: 'absent' }));
  const routing = {
    policy: {
      targets: [{ ...target, qualityClass: 2, allowedData: [dataClass] }],
      effective: { minQualityClass: 1, maxQualityClass: 3, allowedData: [dataClass] },
      floors: { development: 2, highRisk: 3 },
    },
    preferences,
  };
  const job = officialJob ?? {
    assignmentId: 'Slice-Red', revision: 'revision-a', taskId: 'T13', runId: 'Run-A',
    routingKey: 'RED', adapter: 'paseo', authority, hostId, workspaceId, cwd: root,
    correlation: 'Correlation-A', dataClass, choice,
    routingDecision: {
      request: { assignment: 'RED', dataClass, risk, origin: 'snapshot-c' },
      selected: target.id, reason: 'APPROVED_ORDER', error: null,
      considered: [{ id: target.id, reason: 'SELECTED' }], preferences, observed: null,
    },
    modeReceipt: { workspace: { id: workspaceId, root }, hostId, target, test: true, writes },
    base, writes, attempt: 0, executionAttempt: 1, executionId: X, state: 'active',
  };
  const result = { assignment: job.assignmentId, revision: job.revision, status: 'RED', evidence: 'resultado sintético' };
  const text = JSON.stringify(result);
  const active = (id = X, correlation = job.correlation) => ({
    ...job, executionId: id, correlation,
    executionProof: {
      kind: 'correlated-v1', key: Buffer.from(JSON.stringify(['paseo', authority, id])).toString('hex'),
      runId: job.runId, assignmentId: job.assignmentId, correlation, hostId, workspaceId, cwd: root,
    },
  });
  const terminal = () => ({
    ...active(), state: 'completed', valid: true, ended: '2026-01-01T00:00:00.000Z',
    result, responseDigest: digest(X, 'completed', text), output: base.digest, delta: [],
  });
  const invalidated = current => ({
    ...current, executionProof: { ...current.executionProof, invalidated: true },
  });
  const unknown = () => ({
    ...invalidated(active()), state: 'unknown', reason: 'Cannot verify execution',
  });
  const state = current => checkpoint ? { ...checkpoint, jobs: [current] } : ({
    root, runId: job.runId, routing, alignment: { risk }, tests: writes, jobs: [current],
    progress: [{ taskId: job.taskId, attempt: 0, reentryIds: [] }],
  });
  function adapter(events, options, publish) {
    return {
      async authority() {
        events.push('status');
        return projectAuthority({ serverId: authority, home, localDaemon: 'running', connectedDaemon: 'reachable' }, home);
      },
      async lookupWorkspace(cwd, id) {
        events.push('workspace ls --background');
        return projectWorkspace([{ workspaceId: 'Other-Workspace', cwd: root }, { workspaceId, cwd: root }], cwd, id);
      },
      async find() {
        events.push('find');
        if (options.evidence === 'unbound') throw Error('Ambiguous execution identity');
        return { executionId: job.executionId, cwd: root };
      },
      async inspect() {
        events.push('inspect');
        if (options.evidence === 'refutation') throw Error('Execution identity mismatch');
        if (options.evidence === 'uncertainty') throw Error(privateDetail);
        return {
          executionId: job.executionId, cwd: root, ...job.choice,
          state: options.evidence === 'active' ? 'active' : 'completed',
          text: options.text ?? text,
          ...(options.settings ?? {}),
        };
      },
      parseResult(output, current) {
        events.push('parse');
        options.duringGuard?.(publish);
        return parseResult(output, current);
      },
      async start() {
        events.push('start');
        throw Error('Início indevido');
      },
    };
  }

  function collect(initial, options = {}) {
    let snapshot = { value: state(initial), version: 1 };
    let reads = 0;
    const saves = [];
    const events = [];
    const read = () => structuredClone(snapshot);
    const publish = current => {
      snapshot = { value: structuredClone(state(current)), version: snapshot.version + 1 };
    };
    duringInventory = () => options.duringInventory?.(publish);
    const run = {
      read() {
        events.push('read');
        options.beforeRead?.(++reads, publish);
        return read();
      },
      save(value, version) {
        events.push('save');
        saves.push({ value: structuredClone(value), version });
        options.beforeSave?.(saves.length, publish);
        if (version !== snapshot.version) throw failure(stale);
        snapshot = { value: structuredClone(value), version: version + 1 };
        options.afterSave?.();
      },
      ...(options.confirm && { confirm: options.confirm }),
    };
    const outcome = reconcile(run, adapter(events, options, publish), initial.assignmentId)
      .then(job => ({ job }), error => ({ error }));
    return { outcome, read, saves, events };
  }
  return { active, terminal, unknown, invalidated, state, adapter, collect, text };
}

function assertError(error, code, message) {
  assert.equal(error?.code, code, message);
  assert.equal(error.message, code);
  assert.deepEqual(Object.getOwnPropertyNames(error).sort(), ['code', 'message', 'stack']);
  assert.doesNotMatch(error.stack, /detalhe privado sintético/);
}

function assertObservedOnce(events, last = 'inspect', reconfirm = true) {
  const calls = ['status', 'workspace ls --background', 'find', 'inspect', 'start'];
  assert.deepEqual(events.filter(event => calls.includes(event)), [...calls.slice(0, calls.indexOf(last) + 1), ...(reconfirm ? ['status'] : [])]);
}

for (const winnerState of ['active', 'completed']) {
  test(`AC13.4 P1 · refutação idempotente invalida X ${winnerState} na releitura final`, async t => {
    const f = fixture(t);
    const winner = winnerState === 'active' ? f.active() : f.terminal();
    const initial = f.unknown();
    let winnerPublished = false;
    assert.equal(hasExecutionProof(f.state(initial), initial), false);
    assert.equal(hasExecutionProof(f.state(winner), winner), true);
    const c = f.collect(initial, {
      evidence: 'refutation',
      beforeRead(number, publish) {
        if (number === 3) {
          publish(winner);
          winnerPublished = true;
        }
      },
    });
    const { job, error } = await c.outcome;
    assertObservedOnce(c.events);
    assert.equal(winnerPublished, true, 'a confirmação concorrente deve chegar à releitura final');
    const expected = f.invalidated(winnerState === 'active'
      ? { ...winner, state: 'unknown', reason: 'Cannot verify execution' }
      : winner);
    assert.deepEqual(c.saves.map(save => save.version), [2],
      'a refutação original deve invalidar a confirmação concorrente por CAS na geração vencedora');
    assert.deepEqual(c.saves[0].value, f.state(expected));
    assert.deepEqual(c.read(), { version: 3, value: f.state(expected) });
    assert.equal(hasExecutionProof(c.read().value, expected), false);
    if (winnerState === 'active') {
      assert.equal(error, undefined);
      assert.deepEqual(job, expected);
    } else {
      assert.equal(job, undefined);
      assertError(error, inconclusive);
    }
  });
}

test('AC13.4 P1 · X descoberto em find continua vinculado após CAS perdido', async t => {
  const f = fixture(t);
  const initial = { ...f.active(), state: 'intent' };
  delete initial.executionId;
  delete initial.executionProof;
  const winner = f.terminal();
  const c = f.collect(initial, {
    evidence: 'refutation',
    beforeSave(number, publish) {
      if (number === 1) publish(winner);
    },
  });
  assertError((await c.outcome).error, inconclusive);
  assert.deepEqual(c.saves.map(save => save.version), [1, 2]);
  assert.deepEqual(c.read(), { version: 3, value: f.state(f.invalidated(winner)) });
  assertObservedOnce(c.events);
});

for (const scenario of ['outra intenção', 'Y', 'ID sem vínculo', 'incerteza', 'positiva obsoleta']) {
  test(`AC13.4 P1 · ${scenario} preserva a confirmação concorrente`, async t => {
    const f = fixture(t);
    const initial = f.unknown();
    const winner = scenario === 'Y' ? f.active(Y) : scenario === 'outra intenção'
      ? f.active(X, 'Correlation-B') : f.active();
    const evidence = {
      'ID sem vínculo': 'unbound', incerteza: 'uncertainty', 'positiva obsoleta': 'active',
    }[scenario] ?? 'refutation';
    if (scenario === 'ID sem vínculo') {
      delete initial.executionId;
      delete initial.executionProof;
    }
    const c = f.collect(initial, {
      evidence,
      beforeRead(number, publish) {
        if (number === 2) publish(winner);
      },
    });
    const { error } = await c.outcome;
    assert.equal(c.saves.length, 0, 'evidência sem poder de refutação não pode gravar sobre o vencedor');
    assert.deepEqual(c.read(), { version: 2, value: f.state(winner) });
    assert.equal(hasExecutionProof(c.read().value, winner), true);
    assertObservedOnce(c.events, evidence === 'unbound' ? 'find' : 'inspect', evidence !== 'uncertainty');
    assertError(error, inconclusive);
  });
}

test('AC13.4 P2 · conflito definitivo assentado durante guarda de saída vence sem escrita', async t => {
  const f = fixture(t);
  const initial = f.terminal();
  const winner = {
    ...f.invalidated(initial), valid: false, error: 'Conflicting terminal results',
    conflictDigest: digest(X, 'completed', 'resposta concorrente'),
  };
  const c = f.collect(initial, { duringGuard: publish => publish(winner) });
  const { job, error } = await c.outcome;
  assert.equal(error, undefined);
  assert.deepEqual(job, winner);
  assert.deepEqual(c.saves, []);
  assert.deepEqual(c.read(), { version: 2, value: f.state(winner) });
  assertObservedOnce(c.events);
  assert.ok(c.events.includes('parse'));
  assert.equal(c.events.at(-1), 'read');
});

test('AC13.4 P2 · divergência de digest prevalece sobre geração e guarda de saída', async t => {
  const f = fixture(t);
  const initial = f.terminal();
  const winner = f.invalidated(initial);
  const text = 'resposta terminal divergente e inválida';
  const c = f.collect(initial, {
    text,
    beforeRead(number, publish) {
      if (number === 2) publish(winner);
    },
  });
  const { job, error } = await c.outcome;
  const expected = {
    ...winner, valid: false, error: 'Conflicting terminal results',
    conflictDigest: digest(X, 'completed', text),
  };
  assert.equal(error, undefined);
  assert.deepEqual(job, expected);
  assert.deepEqual(c.saves, [{ version: 2, value: f.state(expected) }]);
  assert.deepEqual(c.read(), { version: 3, value: f.state(expected) });
  assert.equal(c.events.includes('parse'), false);
  assertObservedOnce(c.events);
});

test('AC13.4 P2 · resultado rejeitado na guarda conserva a prova de identidade', async t => {
  const f = fixture(t);
  const initial = f.terminal();
  const c = f.collect(initial, { settings: { mode: 'read' } });
  const { job, error } = await c.outcome;
  const expected = { ...initial, valid: false, error: 'Unexpected execution settings' };
  assert.equal(error, undefined);
  assert.deepEqual(job, expected);
  assert.deepEqual(c.saves, [{ version: 1, value: f.state(expected) }]);
  assert.equal(hasExecutionProof(c.read().value, expected), true);
  assertObservedOnce(c.events);
});

async function settledLocalAbsence(t) {
  const e1 = await e1Fixture(t);
  e1.hooks.status = (check, status) => check === 3 ? { ...status, connectedDaemon: 'unreachable' } : status;
  await assert.rejects(e1.start, { code: 'ROUTING_IDENTITY_UNVERIFIED' });
  assert.equal(e1.calls.some(call => call.operation === 'run'), false);
  const { value } = e1.run.read();
  const [initial] = value.jobs;
  assert.equal(initial.state, 'absent');
  assert.deepEqual(initial.absenceProof, { kind: 'not-invoked', correlation: initial.correlation });
  return { f: fixture(t, e1.root, value), initial };
}

test('AC13.4 P2 · ausência pré-invocação assentada é definitiva e confirmada sem observar', async t => {
  const { f, initial } = await settledLocalAbsence(t);
  const confirmations = [];
  const c = f.collect(initial, { confirm: version => { confirmations.push(version); } });
  assert.deepEqual(await c.outcome, { job: initial });
  assert.deepEqual(c.saves, []);
  assert.deepEqual(c.events, ['read', 'read', 'read']);
  assert.deepEqual(c.read(), { version: 1, value: f.state(initial) });
  assert.deepEqual(confirmations, [1]);
});

test('AC14.7 · ausência assentada com decisão sem selected é checkpoint inválido', async t => {
  const { f, initial } = await settledLocalAbsence(t);
  delete initial.routingDecision.selected;
  const c = f.collect(initial, { confirm() {} });
  const { error } = await c.outcome;
  assert.deepEqual(c.saves, []);
  assert.deepEqual(c.read(), { version: 1, value: f.state(initial) });
  assert.ok(c.events.every(event => event === 'read'), 'a consulta não deve observar o adaptador nem iniciar');
  assertError(error, 'ROUTING_CHECKPOINT_INVALID', 'a decisão arquivada exige o campo selected');
});

for (const [label, confirmError, expected] of [
  ['authenticated checkpoint error', () => routingError('ROUTING_CHECKPOINT_INVALID'), 'ROUTING_CHECKPOINT_INVALID'],
  ['generic I/O error', () => Error(privateDetail), conflict],
  ['imitated checkpoint error', () => failure('ROUTING_CHECKPOINT_INVALID'), conflict],
  ['imitated checkpoint message', () => Error('ROUTING_CHECKPOINT_INVALID'), conflict],
]) {
  test(`AC13/14: collection confirms absence with ${label}`, async t => {
    const { f, initial } = await settledLocalAbsence(t);
    const confirmations = [];
    const c = f.collect(initial, { confirm(version) {
      confirmations.push(version);
      throw confirmError();
    } });
    const { job, error } = await c.outcome;
    assert.equal(job, undefined);
    assert.deepEqual(confirmations, [1]);
    assert.deepEqual(c.saves, []);
    assert.deepEqual(c.events, ['read', 'read', 'read']);
    assert.deepEqual(c.read(), { version: 1, value: f.state(initial) });
    assertError(error, expected);
  });
}

for (const [label, readError, expected] of [
  ['erro tipado da Fábrica', () => routingError('ROUTING_CHECKPOINT_INVALID'), 'ROUTING_CHECKPOINT_INVALID'],
  ['mensagem de erro comum', () => Error('ROUTING_CHECKPOINT_INVALID'), conflict],
]) {
  test(`AC14.7 · releitura da ausência com ${label}`, async t => {
    const { f, initial } = await settledLocalAbsence(t);
    const c = f.collect(initial, {
      beforeRead(number) {
        if (number === 2) throw readError();
      },
    });
    const { job, error } = await c.outcome;
    assert.equal(job, undefined);
    assert.deepEqual(c.events, ['read', 'read']);
    assert.deepEqual(c.saves, []);
    assert.deepEqual(c.read(), { version: 1, value: f.state(initial) });
    assertError(error, expected);
  });
}

test('AC13.4 P2 · quatro CAS perdidos encerram a coleta e preservam o vencedor', async t => {
  const f = fixture(t);
  const initial = f.active();
  let winner;
  const c = f.collect(initial, {
    evidence: 'refutation',
    beforeSave(number, publish) {
      winner = { ...initial, observed: { usage: number } };
      publish(winner);
    },
  });
  const { error, job } = await c.outcome;
  assertError(error, conflict);
  assert.equal(job, undefined);
  assert.deepEqual(c.saves.map(save => save.version), [1, 2, 3, 4]);
  assert.ok(c.saves.every(save => save.value.jobs[0].executionProof.invalidated));
  assert.deepEqual(c.read(), { version: 5, value: f.state(winner) });
  assert.equal(hasExecutionProof(c.read().value, winner), true);
  assertObservedOnce(c.events);
});

test('AC13.4 P2 · decisão sem escrita também consome o orçamento de quatro decisões', async t => {
  const f = fixture(t);
  const initial = f.unknown();
  let winner = f.active();
  const c = f.collect(initial, {
    evidence: 'refutation',
    beforeRead(number, publish) {
      if (number === 3) publish(winner);
    },
    beforeSave(number, publish) {
      winner = { ...winner, observed: { usage: number } };
      publish(winner);
    },
  });
  const { error } = await c.outcome;
  assertObservedOnce(c.events);
  assert.deepEqual(c.saves.map(save => save.version), [2, 3, 4],
    'três CAS cabem no orçamento depois da decisão idempotente');
  assertError(error, conflict);
  assert.deepEqual(c.read(), { version: 5, value: f.state(winner) });
});

test('AC13.4 P2 · falha de I/O na barreira final é sanitizada sem escrita', async t => {
  const f = fixture(t);
  const initial = f.terminal();
  const c = f.collect(initial, {
    beforeRead(number) {
      if (number === 3) throw Error(privateDetail);
    },
  });
  assertError((await c.outcome).error, conflict);
  assert.deepEqual(c.events.slice(-2), ['parse', 'read']);
  assert.deepEqual(c.saves, []);
  assert.deepEqual(c.read(), { version: 1, value: f.state(initial) });
  assertObservedOnce(c.events);
});

function storeFixture(t) {
  const root = fs.mkdtempSync(join(process.cwd(), '.routing-cas-'));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const run = openRun(root, 'synthetic-cas');
  const initial = { marker: 'initial' };
  assert.deepEqual(run.save(initial, 0), { version: 1, value: initial });
  return { root, run, initial };
}

test('AC13.4b P1 · store codifica versão preliminar divergente', t => {
  const { run, initial } = storeFixture(t);
  const error = { code: stale, message: 'stale checkpoint version: expected 0, current 1' };
  assert.throws(() => run.save({ marker: 'candidate' }, 0), error);
  assert.deepEqual(run.read(), { version: 1, value: initial });
});

for (const code of ['EEXIST', 'ENOTEMPTY', 'EIO']) {
  test(`AC13.4b P1 · rename com ${code} e geração concorrente publicada`, t => {
    const { run } = storeFixture(t);
    const winner = { marker: 'winner' };
    const rename = fs.renameSync;
    const error = failure(code);
    let injected = false;
    t.mock.method(fs, 'renameSync', (source, destination) => {
      if (injected) return rename(source, destination);
      injected = true;
      run.save(winner, 1);
      throw error;
    });
    const expected = code === 'EIO'
      ? { code, message: privateDetail }
      : { code: stale, message: 'stale checkpoint version: expected 1, current 2' };
    assert.throws(() => run.save({ marker: 'candidate' }, 1), expected);
    assert.deepEqual(run.read(), { version: 2, value: winner });
  });
}

test('AC13.4b P1 · colisão de rename sem avanço conserva o erro original', t => {
  const { run, initial } = storeFixture(t);
  t.mock.method(fs, 'renameSync', () => { throw failure('EEXIST'); });
  assert.throws(() => run.save({ marker: 'candidate' }, 1), { code: 'EEXIST', message: privateDetail });
  assert.deepEqual(run.read(), { version: 1, value: initial });
});

test('AC13.4b P1 · EIO no fsync POSIX posterior ao rename conserva a geração publicada', t => {
  const { root, run } = storeFixture(t);
  const directory = join(root, '.factory', 'runs', 'synthetic-cas', 'checkpoints');
  const candidate = { marker: 'published' };
  const error = failure('EIO');
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  const rename = fs.renameSync;
  const open = fs.openSync;
  const sync = fs.fsyncSync;
  const close = fs.closeSync;
  let descriptor;
  let published = false;
  let snapshotAtFailure;
  t.mock.method(fs, 'renameSync', (source, destination) => {
    rename(source, destination);
    if (destination === join(directory, '2')) published = true;
  });
  t.mock.method(fs, 'openSync', (path, flags, ...args) => {
    // Windows não oferece descritores de diretório. Simular apenas esse limite do SO.
    if (platform.value === 'win32' && flags === 'r' && typeof path === 'string' &&
        (path === directory || path.startsWith(join(directory, '.pending-')) && fs.statSync(path).isDirectory())) {
      if (path === directory) descriptor = -2;
      return path === directory ? -2 : -1;
    }
    const fd = open(path, flags, ...args);
    if (path === directory) descriptor = fd;
    return fd;
  });
  t.mock.method(fs, 'fsyncSync', fd => {
    if (fd === descriptor && published) {
      snapshotAtFailure = run.read();
      throw error;
    }
    if (fd !== -1) sync(fd);
  });
  t.mock.method(fs, 'closeSync', fd => {
    if (fd >= 0) close(fd);
  });
  try {
    if (platform.value === 'win32') Object.defineProperty(process, 'platform', { ...platform, value: 'linux' });
    assert.throws(() => run.save(candidate, 1), { code: 'EIO', message: privateDetail });
  } finally {
    Object.defineProperty(process, 'platform', platform);
  }
  assert.deepEqual(snapshotAtFailure, { version: 2, value: candidate });
  assert.deepEqual(run.read(), snapshotAtFailure);
});

for (const scenario of ['erro genérico', 'EIO antes da publicação', 'EIO após a publicação', 'CAS sem avanço']) {
  test(`AC13.4b P1 · ${scenario} encerra a coleta com um CAS`, async t => {
    const f = fixture(t);
    const initial = f.active();
    const winner = { ...initial, observed: { usage: 7 } };
    const published = { ...f.invalidated(initial), state: 'unknown', reason: 'Cannot verify execution' };
    const c = f.collect(initial, {
      evidence: 'refutation',
      beforeSave(number, publish) {
        if (number !== 1 || scenario === 'EIO após a publicação') return;
        if (scenario === 'CAS sem avanço') throw failure(stale);
        publish(winner);
        throw scenario === 'erro genérico' ? Error(privateDetail) : failure('EIO');
      },
      afterSave() {
        if (scenario === 'EIO após a publicação') throw failure('EIO');
      },
    });
    const { error, job } = await c.outcome;
    assertObservedOnce(c.events);
    assert.deepEqual(c.saves.map(save => save.version), [1], 'falha de persistência encerra no primeiro CAS');
    const expected = scenario === 'CAS sem avanço' ? initial : scenario === 'EIO após a publicação' ? published : winner;
    assert.deepEqual(c.read(), { version: scenario === 'CAS sem avanço' ? 1 : 2, value: f.state(expected) });
    assert.equal(job, undefined);
    assertError(error, conflict);
    assert.deepEqual(c.events.slice(c.events.indexOf('save')), scenario === 'CAS sem avanço' ? ['save', 'read'] : ['save']);
  });
}

test('AC13.4b P1 · disputa explícita decide pela releitura após confirmar o avanço', async t => {
  const f = fixture(t);
  const initial = f.active();
  const winner = f.terminal();
  const c = f.collect(initial, {
    evidence: 'refutation',
    beforeSave(number, publish) {
      if (number === 1) publish(initial);
    },
    beforeRead(number, publish) {
      if (number === 4) publish(winner);
    },
  });
  assertError((await c.outcome).error, inconclusive);
  assert.deepEqual(c.events.slice(c.events.indexOf('save')), ['save', 'read', 'read', 'save']);
  assert.deepEqual(c.saves.map(save => save.version), [1, 3]);
  assert.deepEqual(c.read(), { version: 4, value: f.state(f.invalidated(winner)) });
  assertObservedOnce(c.events);
});

for (const failedRead of [1, 2, 3, 4]) {
  test(`AC13.4b P2 · I/O sanitizado na leitura ${failedRead} da coleta`, async t => {
    const f = fixture(t);
    const initial = f.active();
    const winner = f.terminal();
    const c = f.collect(initial, {
      evidence: 'refutation',
      beforeRead(number) {
        if (number === failedRead) throw failure('EIO');
      },
      beforeSave(number, publish) {
        if (number === 1) publish(winner);
      },
    });
    const { error, job } = await c.outcome;
    if (failedRead === 1) assert.deepEqual(c.events, ['read']);
    else assertObservedOnce(c.events);
    assert.equal(c.events.filter(event => event === 'read').length, failedRead);
    assert.deepEqual(c.saves.map(save => save.version), failedRead < 3 ? [] : [1]);
    assert.deepEqual(c.read(), failedRead < 3
      ? { version: 1, value: f.state(initial) }
      : { version: 2, value: f.state(winner) });
    assert.equal(job, undefined);
    assertError(error, conflict);
  });
}

for (const guard of ['lança', 'inventário divergente']) {
  for (const outcome of ['vencedor definitivo', 'geração estável', 'outra geração', 'falha de leitura']) {
    test(`AC13.4b P2 · guarda ${guard} com ${outcome}`, async t => {
      const f = fixture(t);
      const initial = f.terminal();
      if (guard === 'inventário divergente') initial.output = 'a'.repeat(64);
      const winner = outcome === 'vencedor definitivo' ? {
        ...f.invalidated(initial), valid: false, error: 'Conflicting terminal results',
        conflictDigest: digest(X, 'completed', 'resposta concorrente'),
      } : { ...initial, observed: { usage: 7 } };
      const changed = outcome === 'vencedor definitivo' || outcome === 'outra geração';
      const c = f.collect(initial, {
        duringInventory(publish) {
          if (changed) publish(winner);
          if (guard === 'lança') throw failure('EIO');
        },
        beforeRead(number) {
          if (number === 3 && outcome === 'falha de leitura') throw failure('EIO');
        },
      });
      const { job, error } = await c.outcome;
      assert.deepEqual(c.saves, []);
      assert.deepEqual(c.read(), { version: changed ? 2 : 1, value: f.state(changed ? winner : initial) });
      assertObservedOnce(c.events);
      if (outcome === 'vencedor definitivo') {
        assert.deepEqual(job, winner, 'o conflito vinculado publicado durante a guarda deve vencer');
        assert.equal(error, undefined);
      } else {
        assert.equal(job, undefined);
        assertError(error, outcome === 'falha de leitura' ? conflict : inconclusive);
      }
      assert.ok(c.events.filter(event => event === 'read').length >= 3, 'confirmar geração após falha da guarda');
    });
  }
}

function collisionOnRename(t, directory, publish, injected) {
  const rename = fs.renameSync;
  const codes = [];
  let publishing = false;
  t.mock.method(fs, 'renameSync', (source, destination) => {
    if (publishing || dirname(destination) !== directory) return rename(source, destination);
    publishing = true;
    try {
      publish();
    } finally {
      publishing = false;
    }
    try {
      if (injected) throw injected;
      return rename(source, destination);
    } catch (error) {
      codes.push(error.code);
      throw error;
    }
  });
  return codes;
}

function saveError(run, value, version) {
  try {
    run.save(value, version);
  } catch (error) {
    return error;
  }
}

function assertNativeCollision(codes, count) {
  const eligible = process.platform === 'win32' ? ['EPERM', 'EEXIST', 'ENOTEMPTY'] : ['EEXIST', 'ENOTEMPTY'];
  assert.equal(codes.length, count);
  assert.ok(codes.every(code => eligible.includes(code)), `códigos nativos: ${codes.join(', ')}`);
}

test('AC13.4c · rename nativo classifica disputa e conserva o vencedor', t => {
  const { root, run, initial } = storeFixture(t);
  const directory = join(root, '.factory', 'runs', 'synthetic-cas', 'checkpoints');
  const writer = openRun(root, 'synthetic-cas');
  const winner = { marker: 'winner' };
  assert.deepEqual(writer.read(), { version: 1, value: initial });
  const codes = collisionOnRename(t, directory, () => writer.save(winner, 1));
  const error = saveError(run, { marker: 'candidate' }, 1);
  assertNativeCollision(codes, 1);
  assert.deepEqual(run.read(), { version: 2, value: winner });
  assert.deepEqual(fs.readdirSync(directory).sort(), ['1', '2']);
  assert.equal(error?.code, stale, `rename nativo retornou ${codes[0]}`);
  assert.equal(error.message, 'stale checkpoint version: expected 1, current 2');
});

for (const [platform, code, advance] of [
  ['win32', 'EPERM', true], ['win32', 'EPERM', false],
  ['linux', 'EPERM', true], ['linux', 'EPERM', false],
  ['win32', 'EACCES', true], ['win32', 'EIO', true],
]) {
  test(`AC13.4c · ${platform} ${code} com ${advance ? 'avanço' : 'versão estável'}`, t => {
    const { root, run, initial } = storeFixture(t);
    const directory = join(root, '.factory', 'runs', 'synthetic-cas', 'checkpoints');
    const writer = openRun(root, 'synthetic-cas');
    const winner = { marker: 'winner' };
    const injected = failure(code);
    const descriptor = Object.getOwnPropertyDescriptor(process, 'platform');
    const codes = collisionOnRename(t, directory, () => {
      if (advance) writer.save(winner, 1);
      // Simular a plataforma apenas no tratamento do erro de publicação.
      Object.defineProperty(process, 'platform', { ...descriptor, value: platform });
    }, injected);
    let error;
    try {
      error = saveError(run, { marker: 'candidate' }, 1);
    } finally {
      Object.defineProperty(process, 'platform', descriptor);
    }
    assert.deepEqual(codes, [code]);
    assert.deepEqual(run.read(), advance ? { version: 2, value: winner } : { version: 1, value: initial });
    assert.deepEqual(fs.readdirSync(directory).sort(), advance ? ['1', '2'] : ['1']);
    if (platform === 'win32' && code === 'EPERM' && advance) {
      assert.equal(error?.code, stale);
      assert.equal(error.message, 'stale checkpoint version: expected 1, current 2');
    } else {
      assert.equal(error, injected);
    }
  });
}

test('AC13.4c · avanço com checkpoint inválido não confirma a colisão', t => {
  const { root, run } = storeFixture(t);
  const directory = join(root, '.factory', 'runs', 'synthetic-cas', 'checkpoints');
  const writer = openRun(root, 'synthetic-cas');
  const winner = { marker: 'winner' };
  const injected = failure('ENOTEMPTY');
  const open = fs.openSync;
  const read = fs.readFileSync;
  let invalidateRead = false;
  let checkpointFd;
  let invalidReads = 0;
  t.mock.method(fs, 'openSync', (file, ...args) => {
    const fd = open(file, ...args);
    if (invalidateRead && file === join(directory, '2', 'checkpoint.json')) checkpointFd = fd;
    return fd;
  });
  t.mock.method(fs, 'readFileSync', (file, ...args) => {
    if (!invalidateRead || file !== checkpointFd) return read(file, ...args);
    invalidReads++;
    return Buffer.from('{');
  });
  const codes = collisionOnRename(t, directory, () => {
    writer.save(winner, 1);
    invalidateRead = true;
  }, injected);
  const error = saveError(run, { marker: 'candidate' }, 1);
  invalidateRead = false;
  assert.deepEqual(codes, ['ENOTEMPTY']);
  assert.equal(invalidReads, 1);
  assert.deepEqual(run.read(), { version: 2, value: winner });
  assert.deepEqual(fs.readdirSync(directory).sort(), ['1', '2']);
  assert.ok(error instanceof Error);
  assert.notEqual(error.code, stale);
});

async function routedStoreFixture(t) {
  const e1 = await e1Fixture(t, { full: true });
  const { version, value } = seedDraft(e1);
  const [initial] = value.jobs;
  assert.ok(matchesStageOrigin(value, initial));
  assert.ok(hasExecutionProof(value, initial));
  const f = fixture(t, e1.root, value, initial);
  return { f, initial, run: e1.run, state: f.state, root: e1.root, version };
}

for (const scenario of ['reavaliação', 'limite', 'checagem ilegível', 'releitura ilegível', 'EACCES', 'EIO']) {
  test(`AC13.4c · coleta integrada com ${scenario}`, async t => {
    const { f, initial, run, state, root, version } = await routedStoreFixture(t);
    const writer = openRun(root, initial.runId);
    const directory = join(root, '.factory', 'runs', initial.runId, 'checkpoints');
    const text = JSON.stringify({ ...initial.result, evidence: 'Second terminal response' });
    const events = [];
    const saves = [];
    const winnerFile = join(directory, String(version + 1), 'checkpoint.json');
    let firstWinnerBytes;
    let winner;
    let reads = 0;
    const failedRead = { 'checagem ilegível': 3, 'releitura ilegível': 4 }[scenario];
    const injected = ['EACCES', 'EIO'].includes(scenario) ? failure(scenario) : undefined;
    const codes = collisionOnRename(t, directory, () => {
      winner = { ...initial, observed: { usage: saves.length } };
      writer.save(state(winner), saves.at(-1));
      if (saves.length === 1) firstWinnerBytes = fs.readFileSync(winnerFile);
    }, injected);
    const renameMock = fs.renameSync;
    const instrumented = {
      read() {
        events.push('read');
        if (++reads === failedRead) throw failure('EIO');
        return run.read();
      },
      save(value, version) {
        events.push('save');
        saves.push(version);
        if (scenario === 'reavaliação' && saves.length === 2) renameMock.mock.restore();
        return run.save(value, version);
      },
    };
    const { job, error } = await reconcile(instrumented, f.adapter(events, { text }), initial.assignmentId)
      .then(job => ({ job }), error => ({ error }));
    if (injected) assert.deepEqual(codes, [scenario]);
    else assertNativeCollision(codes, scenario === 'limite' ? saves.length : 1);
    assertObservedOnce(events);
    assert.deepEqual(fs.readFileSync(winnerFile), firstWinnerBytes);
    if (scenario === 'reavaliação') {
      assert.equal(error?.code, undefined, 'a coleta deve repetir após confirmar a colisão nativa');
      const expected = {
        ...f.invalidated(winner), valid: false, error: 'Conflicting terminal results',
        conflictDigest: digest(initial.executionId, 'completed', text),
      };
      assert.deepEqual(job, expected);
      assert.deepEqual(run.read(), { version: version + 2, value: state(expected) });
      assert.deepEqual(fs.readdirSync(directory).sort(), ['1', '2', '3', '4']);
      assert.deepEqual(saves, [version, version + 1]);
      assert.deepEqual(events.slice(events.indexOf('save')), ['save', 'read', 'read', 'save']);
    } else {
      const limit = scenario === 'limite';
      assertError(error, conflict);
      assert.equal(job, undefined);
      assert.deepEqual(run.read(), { version: version + (limit ? 4 : 1), value: state(winner) });
      assert.deepEqual(fs.readdirSync(directory).sort(), limit ? ['1', '2', '3', '4', '5', '6'] : ['1', '2', '3']);
      assert.deepEqual(saves, limit ? [version, version + 1, version + 2, version + 3] : [version]);
      const afterSave = limit ? ['save', 'read', 'read', 'save', 'read', 'read', 'save', 'read', 'read', 'save']
        : ['save', ...Array(failedRead ? failedRead - 2 : 0).fill('read')];
      assert.deepEqual(events.slice(events.indexOf('save')), afterSave);
    }
  });
}
