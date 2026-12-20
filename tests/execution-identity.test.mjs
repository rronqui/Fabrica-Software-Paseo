import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test as nodeTest } from 'node:test';
import { fileURLToPath } from 'node:url';
import { reconcile } from '../core/dispatch.mjs';
import { hasExecutionProof } from '../core/execution-identity.mjs';
import { verifyGitHandoff } from '../core/handoff.mjs';
import { hasPlanningProof, prepare, preparedRevision } from '../core/planning.mjs';
import { acceptChange, begin, requestChange, verifyProof } from '../core/slice.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { summary } from '../core/summary.mjs';
import { integrate, requestReview, requestValidation } from '../core/wave.mjs';
import { fixture, outcome } from './routing-revocation.test.mjs';
import { targets } from './routing-decision.test.mjs';

const test = process.argv[1] === fileURLToPath(import.meta.url) ? nodeTest : () => {};

const nativeId = 'Native-Synthetic';
const callsFor = (f, operation) => f.calls.filter(call => call.operation === operation);
const collect = (f, job, run = f.run) => outcome(() => reconcile(run, f.adapter, job.assignmentId));
const agents = run => summary(run.read().value).metrics.agents;

function session(f, job, { id = job.executionId ?? nativeId, terminal = false } = {}) {
  const { provider, model, effort, mode } = job.choice;
  const envelope = {
    assignment: job.assignmentId, revision: job.revision, status: 'RED', evidence: 'Falha sintética por asserção.',
  };
  const row = {
    id, cwd: job.cwd, workspaceId: job.workspaceId,
    labels: { run: job.runId, assignment: job.assignmentId, correlation: job.correlation },
  };
  const info = {
    Id: id, Cwd: job.cwd, Status: terminal ? 'idle' : 'running',
    Provider: provider, Model: model, Thinking: effort, Mode: mode,
  };
  const logs = { agentId: id, cwd: job.cwd, items: [] };
  const reply = { rows: [row], info, logs, envelope };
  f.hooks.ls = () => reply.rows;
  f.hooks.inspect = () => info;
  f.hooks.logs = () => ({
    ...logs,
    items: terminal ? [{ type: 'assistant_message', text: JSON.stringify(envelope) }] : [],
  });
  return reply;
}

function expectedProof(job, id = job.executionId) {
  const { adapter, authority, runId, assignmentId, correlation, hostId, workspaceId, cwd } = job;
  const key = Buffer.from(JSON.stringify([adapter, authority, id]), 'utf8').toString('hex');
  return { kind: 'correlated-v1', key, runId, assignmentId, correlation, hostId, workspaceId, cwd };
}

function pauseObservation(f) {
  const reached = Promise.withResolvers();
  const release = Promise.withResolvers();
  const logs = f.hooks.logs;
  f.hooks.logs = async (...args) => {
    const snapshot = logs(...args);
    f.hooks.logs = logs;
    reached.resolve();
    await release.promise;
    return snapshot;
  };
  return { reached: reached.promise, release: release.resolve };
}

function competingSave(f, mutate) {
  let attempts = 0;
  return {
    read: f.run.read,
    save(value, version) {
      if (++attempts === 1) {
        const winner = f.run.read();
        mutate(winner.value.jobs[0]);
        f.run.save(winner.value, winner.version);
      }
      return f.run.save(value, version);
    },
    get attempts() { return attempts; },
  };
}

test('AC11.1/AC12.1–2 · preço unitário, veto vivo e tarefa bloqueada', async t => {
  const f = await fixture(t, {
    planOverrides: { maxCost: 3, limit: 1, capacity: 1 },
    registryOverrides: { targets: targets.filter(target => target.id === 'B') },
  });
  const lower = { ...f.plan, runId: 'below-option-price', maxCost: 2 };
  const unopened = openRun(f.root, lower.runId);
  assert.throws(() => begin(unopened, f.root, lower), { message: 'ROUTING_POLICY_EMPTY' });
  assert.deepEqual(unopened.read(), { version: 0, value: null });
  const before = f.run.read();
  f.writeRegistry({ restrictions: { maxCost: 2 } });
  assert.equal((await outcome(f.start)).code, 'ROUTING_LIVE_VETO');
  assert.deepEqual(f.run.read(), before);
  f.writeRegistry({});
  const blocked = { ...before.value, progress: [{ taskId: 'slice', attempt: 0, reentryIds: [], blocked: true }] };
  f.run.save(blocked, before.version);
  const blockedState = f.run.read();
  assert.equal((await outcome(f.start)).code, 'ROUTING_DISPATCH_LIMIT');
  assert.deepEqual(f.run.read(), blockedState);
  assert.equal(callsFor(f, 'run').length, 0);
  f.run.save(before.value, blockedState.version);
  assert.equal((await outcome(f.start)).job?.routingDecision.selected, 'B');
  assert.equal(callsFor(f, 'run').length, 1);
});

test('AC13.1 · handle preliminar não incrementa summary interno', async t => {
  const f = await fixture(t);
  const job = await f.start();
  assert.equal(job.state, 'active');
  assert.ok(job.executionId);
  assert.equal(job.executionProof, undefined);
  assert.equal(agents(f.run), 0, 'active isolado ainda não comprova execução');
});

test('AC13 · start confirma outra grafia Windows da mesma raiz existente', {
  skip: process.platform !== 'win32',
}, async t => {
  const f = await fixture(t);
  const observedRoot = f.root.replaceAll('\\', '/');
  assert.notEqual(observedRoot, f.root);
  assert.equal(fs.realpathSync.native(observedRoot), fs.realpathSync.native(f.root));
  let intent;
  f.hooks.run = () => {
    [intent] = f.jobs();
    return { agentId: nativeId, cwd: observedRoot };
  };
  const started = await outcome(f.start);
  assert.equal(intent?.state, 'intent');
  assert.equal(callsFor(f, 'run').length, 1);
  assert.equal(started.code, undefined);
  assert.equal(started.job.state, 'active');
  const [saved] = openRun(f.root, intent.runId).read().value.jobs;
  assert.equal(saved.assignmentId, intent.assignmentId);
  assert.equal(saved.correlation, intent.correlation);
  assert.equal(saved.cwd, f.root);
  assert.equal(saved.executionId, nativeId);
  assert.equal(saved.state, 'active');
  await assert.rejects(f.start, { code: 'ROUTING_STAGE_RESERVED' });
  assert.equal(callsFor(f, 'run').length, 1);
});

for (const lost of [false, true]) {
  test(`AC13.1–3 · coleta durável e idempotente com resposta ${lost ? 'perdida' : 'confirmada'}`, async t => {
    const f = await fixture(t);
    if (lost) f.hooks.run = () => { throw Error('Resposta sintética perdida'); };
    const started = await outcome(f.start);
    assert.equal(started.code, lost ? 'ROUTING_START_UNCONFIRMED' : undefined);
    const [job] = f.jobs();
    if (lost) assertSettledStart(job);
    else assert.equal(job.state, 'active');
    const id = job.executionId ?? nativeId;
    session(f, job, { terminal: true });
    f.writeRegistry({ prefer: { target: 'C' } });
    f.hooks['provider ls'] = () => { throw Error('Catálogo indisponível após início'); };
    writeFileSync(join(f.root, f.plan.tests[0]), '// Delta autorizado da coleta sintética.\n');
    const beforeCalls = f.calls.length;
    const reopened = openRun(f.root, job.runId);
    const result = await collect(f, job, reopened);
    assert.equal(result.code, undefined, 'reconcile deve coletar a tentativa roteada original');
    assert.equal(result.job.valid, true);
    assert.deepEqual(result.job.delta, f.plan.tests);
    assert.equal(result.job.executionId, id);
    assert.equal(result.job.result.revision, job.revision);
    assert.deepEqual(result.job.executionProof, expectedProof(job, id));
    assert.deepEqual(openRun(f.root, job.runId).read().value.jobs[0].executionProof, expectedProof(job, id));
    const cli = f.calls.slice(beforeCalls);
    assert.deepEqual(cli.map(call => call.operation), ['status', 'workspace ls', 'ls', 'inspect', 'logs', 'status']);
    assert.ok(cli.every(call => call.json && call.home === f.paseoHome));
    assert.ok(cli.find(call => call.operation === 'workspace ls')?.cli.includes('--background'));
    assert.equal(cli[0].operation, 'status');
    assert.deepEqual(cli.find(call => call.operation === 'ls').cli.filter((_, index, args) => args[index - 1] === '--label').sort(),
      [`assignment=${job.assignmentId}`, `correlation=${job.correlation}`, `run=${job.runId}`].sort());
    assert.equal(cli.find(call => call.operation === 'inspect').cli.at(-1), id);
    assert.equal(cli.find(call => call.operation === 'logs').cli.at(-1), id);
    const again = await collect(f, job, reopened);
    assert.deepEqual(again.job, result.job);
    assert.equal(agents(reopened), 1);
    assert.equal((await outcome(f.start)).code, 'ROUTING_STAGE_RESERVED');
    assert.equal(callsFor(f, 'run').length, 1);
  });
}

for (const [name, returned] of [
  ['resposta vazia', () => ''],
  ['resposta sem ID', f => ({ cwd: f.root })],
  ['raiz divergente', f => ({ agentId: nativeId, cwd: dirname(f.root) })],
  ['erro de modo', () => { throw Object.assign(Error('Synthetic mode rejected'), { code: 1 }); }],
]) {
  test(`AC14 · ${name} após start preserva a intenção sem reenvio`, async t => {
    const f = await fixture(t);
    let intent;
    f.hooks.run = () => {
      [intent] = f.jobs();
      return returned(f);
    };
    await assert.rejects(f.start, { code: 'ROUTING_START_UNCONFIRMED', message: 'ROUTING_START_UNCONFIRMED' });
    assert.equal(intent?.state, 'intent');
    const [settled] = f.jobs();
    assertSettledStart(settled);
    assert.equal(settled.executionId, undefined);
    assert.equal(settled.correlation, intent.correlation);
    assert.equal(settled.assignmentId, intent.assignmentId);
    const [sent] = callsFor(f, 'run');
    assert.ok(sent.cli.includes(`correlation=${intent.correlation}`));

    const before = f.run.read();
    await assert.rejects(f.start, { code: 'ROUTING_STAGE_RESERVED' });
    assert.deepEqual(f.run.read(), before);
    assert.equal(callsFor(f, 'run').length, 1);
  });
}

const listCases = [
  ['lista vazia', reply => { reply.rows = []; }],
  ['lista ambígua', reply => { reply.rows.push(structuredClone(reply.rows[0])); }],
  ['ID divergente', reply => { reply.rows[0].id += '-other'; }],
  ['workspace divergente', reply => { reply.rows[0].workspaceId += '-other'; }],
  ['raiz divergente', (reply, f) => { reply.rows[0].cwd = dirname(f.root); }],
  ...['run', 'assignment', 'correlation'].flatMap(label => [
    [`label ${label} ausente`, reply => { delete reply.rows[0].labels[label]; }],
    [`label ${label} divergente`, reply => { reply.rows[0].labels[label] += '-other'; }],
  ]),
  ...['id', 'cwd', 'workspaceId'].map(field => [
    `listagem sem ${field}`, reply => { delete reply.rows[0][field]; },
  ]),
];

for (const [name, mutate, lastRead = 'ls'] of [
  ...listCases,
  ['autoridade divergente', (_reply, f) => { f.status.serverId = 'different-server'; }, 'status'],
  ['host divergente', (_reply, f) => f.setEnv('FABRICA_ROUTING_HOST_ID', 'other-host'), ''],
  ...['serverId', 'home', 'localDaemon', 'connectedDaemon'].map(field => [
    `status sem ${field}`, (_reply, f) => { delete f.status[field]; }, 'status',
  ]),
  ['home divergente', (_reply, f) => { f.status.home += '-other'; }, 'status'],
  ['conexão indisponível', (_reply, f) => { f.status.connectedDaemon = 'unreachable'; }, 'status'],
  ['workspace duplicado', (_reply, f) => { f.workspace.push({ ...f.workspace.at(-1) }); }, 'workspace ls'],
  ['inspect com ID divergente', reply => { reply.info.Id += '-other'; }, 'inspect'],
  ['inspect com raiz divergente', (reply, f) => { reply.info.Cwd = dirname(f.root); }, 'inspect'],
  ['logs com ID divergente', reply => { reply.logs.agentId += '-other'; }, 'logs'],
  ['logs com raiz divergente', (reply, f) => { reply.logs.cwd = dirname(f.root); }, 'logs'],
]) {
  test(`AC13.2 · ${name} mantém tentativa inconclusiva`, async t => {
    const f = await fixture(t);
    const job = await f.start();
    const reply = session(f, job, { terminal: true });
    mutate(reply, f);
    const before = f.calls.length;
    const result = await collect(f, job);
    assert.equal(result.code, undefined, 'coleta inconclusiva deve devolver o job original');
    assert.equal(result.job.state, 'unknown');
    assert.notEqual(result.job.valid, true);
    assert.equal(result.job.result, undefined);
    assert.equal(result.job.executionProof, undefined);
    const order = ['status', 'workspace ls', 'ls', 'inspect', 'logs'];
    const reads = order.slice(0, order.indexOf(lastRead) + 1);
    const refuted = /ambígua|divergente|duplicado/.test(name) && order.indexOf(lastRead) >= 1;
    assert.deepEqual(f.calls.slice(before).map(call => call.operation), [...reads, ...(refuted ? ['status'] : [])]);
    assert.equal(agents(f.run), 0);
    assert.equal((await outcome(f.start)).code, 'ROUTING_STAGE_RESERVED');
    assert.equal(callsFor(f, 'run').length, 1);
  });
}

test('AC13.2 · adaptador real verifica labels retornadas mesmo quando recebe ID conhecido', async t => {
  const f = await fixture(t);
  const job = await f.start();
  const reply = session(f, job);
  assert.deepEqual(await f.adapter.find(job), { executionId: job.executionId, cwd: job.cwd });
  reply.rows[0].labels.correlation += '-other';
  await assert.rejects(() => f.adapter.find(job), { message: 'Ambiguous execution identity' });
  assert.equal(callsFor(f, 'inspect').length, 0);
  assert.equal(callsFor(f, 'logs').length, 0);
});

for (const field of ['Provider', 'Model', 'Thinking', 'Mode']) {
  for (const value of [undefined, 7, 'different-setting']) {
    test(`AC13.3 · configuração observada ${field} ${String(value)} impede aprovação`, async t => {
      const f = await fixture(t);
      const job = await f.start();
      const reply = session(f, job, { terminal: true });
      if (value === undefined) delete reply.info[field];
      else reply.info[field] = value;
      const result = await collect(f, job);
      assert.equal(result.code, undefined, 'configuração é avaliada após correlacionar a execução');
      assert.equal(result.job.error, 'Unexpected execution settings');
      assert.equal(result.job.valid, false);
      assert.equal(result.job.result, undefined);
      assert.equal(callsFor(f, 'run').length, 1);
    });
  }
}

for (const ambiguous of [false, true]) {
  test(`AC13.1 · dois runs concorrentes com handle comum e associação ${ambiguous ? 'ambígua' : 'única'}`, { timeout: 3000 }, async t => {
    const f = await fixture(t);
    const plan = { ...f.plan, runId: 'other-identity-run' };
    const other = openRun(f.root, plan.runId);
    begin(other, f.root, plan);
    let release;
    const bothStarted = new Promise(resolve => { release = resolve; });
    f.hooks.run = async count => {
      if (count === 2) release();
      await bothStarted;
      return { agentId: nativeId, cwd: f.root };
    };
    const startOther = () => requestChange(other, f.adapter, 'RED');
    const [first, second] = await Promise.all([f.start(), startOther()]);
    assert.equal(first.executionId, second.executionId);
    assert.notEqual(first.correlation, second.correlation);
    assert.equal(first.state, 'active');
    assert.equal(second.state, 'active');
    const reply = session(f, first, { terminal: true });
    if (ambiguous) {
      reply.rows.push({ ...reply.rows[0], labels: {
        run: second.runId, assignment: second.assignmentId, correlation: second.correlation,
      } });
    }
    const [winner, loser] = await Promise.all([collect(f, first), collect(f, second, other)]);
    assert.equal(winner.code, undefined, 'a prova exige a associação única da intenção no daemon');
    assert.equal(loser.code, undefined);
    assert.equal(winner.job.valid === true, !ambiguous);
    assert.deepEqual(winner.job.executionProof, ambiguous ? undefined : expectedProof(first));
    assert.equal(loser.job.state, 'unknown');
    assert.notEqual(loser.job.valid, true);
    assert.equal(loser.job.result, undefined);
    assert.equal(loser.job.executionProof, undefined);
    assert.equal(agents(f.run), ambiguous ? 0 : 1);
    assert.equal(agents(other), 0);
    assert.equal((await outcome(startOther)).code, 'ROUTING_STAGE_RESERVED');
    assert.equal((await outcome(f.start)).code, 'ROUTING_STAGE_RESERVED');
    assert.equal(callsFor(f, 'ls').length, 2);
    assert.equal(callsFor(f, 'inspect').length, ambiguous ? 0 : 1);
    assert.equal(callsFor(f, 'run').length, 2);
  });
}

for (const [name, mutate, error] of [
  ['revisão trocada', reply => { reply.envelope.revision = 'stale'; }, 'Invalid response'],
  ['atribuição trocada', reply => { reply.envelope.assignment = 'other'; }, 'Invalid response'],
  ['delta externo', (_reply, f) => writeFileSync(join(f.root, 'unexpected.mjs'), '// Fora do escopo\n'),
    'Unexpected change'],
]) {
  test(`AC13.3 · ${name} é recusada mesmo com vínculo confirmado`, async t => {
    const f = await fixture(t);
    const job = await f.start();
    const reply = session(f, job, { terminal: true });
    mutate(reply, f);
    const result = await collect(f, job);
    assert.equal(result.code, undefined);
    assert.equal(result.job.error, error);
    assert.equal(result.job.valid, false);
    assert.equal(result.job.result, undefined);
  });
}

test('AC13.3 · controle legado continua coletando pelo ID com configuração parcial', async t => {
  const f = await fixture(t, { legacy: true });
  const job = await f.start();
  const reply = session(f, job, { terminal: true });
  delete reply.info.Thinking;
  const result = await collect(f, job);
  assert.equal(result.code, undefined);
  assert.equal(result.job.valid, true);
  assert.equal(result.job.executionProof, undefined);
  assert.equal(callsFor(f, 'ls').length, 0);
  assert.equal(agents(f.run), 1);
});

test('AC13.3 · estado roteado de entrega local permanece fora da transferência Ship/F6', async t => {
  const f = await fixture(t);
  const job = await f.start();
  const before = f.run.read();
  const calls = f.calls.length;
  assert.equal(before.value.alignment.delivery, 'local');
  assert.throws(() => verifyGitHandoff(f.root, job.runId, {}), { cause: 'mismatch' });
  assert.deepEqual(f.run.read(), before);
  assert.equal(f.calls.length, calls);
});

const redSource = [
  "import { test } from 'node:test';",
  "import assert from 'node:assert/strict';",
  "import { value } from './source.mjs';",
  "test('controle funcional da autoria', () => { assert.equal(value, 2); });",
].join('\n');

test('AC13.3 · aceitar RED exige prova utilizável e permite revisor cuja ID difere em caixa', async t => {
  const f = await fixture(t);
  const job = await f.start();
  writeFileSync(join(f.root, f.plan.tests[0]), redSource);
  session(f, job, { terminal: true });
  const result = await collect(f, job);
  assert.equal(result.code, undefined);
  assert.equal(result.job.valid, true);
  const checkpoint = f.run.read().value;
  const reason = 'Revisão independente do teste sintético.';
  assert.throws(() => acceptChange(f.run, 'RED', { reviewer: job.executionId, reason }));
  for (const proof of [undefined, { kind: 'correlated-v1' },
    { ...result.job.executionProof, workspaceId: 'wrong' }, { ...result.job.executionProof, invalidated: true }]) {
    const state = structuredClone(checkpoint);
    if (proof === undefined) delete state.jobs[0].executionProof;
    else state.jobs[0].executionProof = proof;
    f.run.save(state, f.run.read().version);
    const before = f.run.read();
    assert.equal(agents(f.run), 0);
    assert.throws(() => acceptChange(f.run, 'RED', { reviewer: job.executionId.toUpperCase(), reason }));
    assert.deepEqual(f.run.read(), before);
  }
  f.run.save(checkpoint, f.run.read().version);
  const accepted = acceptChange(f.run, 'RED', { reviewer: job.executionId.toUpperCase(), reason });
  assert.equal(accepted.assignmentId, job.assignmentId);
  assert.doesNotThrow(() => verifyProof(f.run.read().value, 'RED'));
  const broken = f.run.read().value;
  delete broken.jobs[0].executionProof;
  assert.throws(() => verifyProof(broken, 'RED'));
});

for (const transient of [false, true]) {
  test(`AC13.1/AC13.3 · reobservação de prova ativa com ${transient ? 'erro transitório' : 'associação refutada'}`, async t => {
    const f = await fixture(t);
    const job = await f.start();
    const reply = session(f, job);
    assert.equal((await collect(f, job)).job?.state, 'active');
    assert.equal(agents(f.run), 1);
    if (transient) f.hooks.ls = () => { throw Error('Timeout sintético'); };
    else reply.rows[0].labels.correlation = 'wrong';
    const result = await collect(f, job);
    assert.equal(result.code, undefined);
    assert.equal(result.job.state, 'unknown');
    assert.notEqual(result.job.valid, true);
    assert.deepEqual(result.job.executionProof, {
      ...expectedProof(job), ...(transient ? {} : { invalidated: true }),
    });
    assert.equal(agents(f.run), transient ? 1 : 0);
    assert.equal((await outcome(f.start)).code, 'ROUTING_STAGE_RESERVED');
    assert.equal(callsFor(f, 'run').length, 1);
  });
}

test('AC13.3 · respostas terminais concorrentes divergentes invalidam a prova e preservam o primeiro resultado', { timeout: 3000 }, async t => {
  const f = await fixture(t);
  const job = await f.start();
  const { envelope } = session(f, job, { terminal: true });
  let reachedFirstLogs;
  let releaseFirst;
  const arrived = new Promise(resolve => { reachedFirstLogs = resolve; });
  const release = new Promise(resolve => { releaseFirst = resolve; });
  f.hooks.logs = async count => {
    if (count === 1) {
      reachedFirstLogs();
      await release;
    }
    const evidence = count === 1 ? 'Resposta concorrente divergente.' : envelope.evidence;
    return { agentId: job.executionId, items: [
      { type: 'assistant_message', text: JSON.stringify({ ...envelope, evidence }) },
    ] };
  };
  const pending = collect(f, job);
  const early = await Promise.race([pending, arrived]);
  try {
    assert.equal(early?.code, undefined, 'a primeira coleta deve chegar aos logs da sessão');
    assert.equal(early, undefined);
    const winner = await collect(f, job);
    assert.equal(winner.job?.valid, true);
  } finally {
    releaseFirst();
  }
  const result = await pending;
  assert.equal(result.code, undefined);
  const [saved] = f.jobs();
  assert.equal(saved.error, 'Conflicting terminal results');
  assert.equal(saved.valid, false);
  assert.deepEqual(saved.result, envelope);
  assert.deepEqual(saved.executionProof, { ...expectedProof(job), invalidated: true });
  assert.equal(agents(f.run), 0);
  assert.equal(callsFor(f, 'run').length, 1);
});

async function finishPlanning(f, step, id) {
  let job;
  try {
    f.hooks.run = () => ({ agentId: id, cwd: f.root });
    job = await prepare(f.run, f.adapter, step);
  } finally {
    delete f.hooks.run;
  }
  const { envelope } = session(f, job, { terminal: true });
  Object.assign(envelope, { status: 'COMPLETE', sources: f.plan.documents });
  return collect(f, job);
}

for (const field of ['capacity', 'limit']) {
  test(`AC12.2 · ${field} detém a próxima etapa sem intenção nem envio`, async t => {
    const f = await fixture(t, { full: true, planOverrides: { [field]: 1 } });
    assert.equal((await finishPlanning(f, 'draft', 'Capacity-Draft')).job?.valid, true);
    let next = 'requirements';
    if (field === 'capacity') {
      assert.equal((await prepare(f.run, f.adapter, next)).state, 'active');
      next = 'architecture';
    }
    const before = f.run.read();
    const calls = f.calls.length;
    assert.equal((await outcome(() => prepare(f.run, f.adapter, next))).code, 'ROUTING_DISPATCH_LIMIT');
    assert.deepEqual(f.run.read(), before);
    assert.equal(f.calls.length, calls);
  });
}

test('AC13.1/AC13.3 · planejamento distingue caixa e recusa reuso de execução', async t => {
  const f = await fixture(t, { full: true });
  assert.equal((await finishPlanning(f, 'draft', 'Case')).job?.valid, true);
  assert.equal((await finishPlanning(f, 'requirements', 'case')).job?.valid, true);
  f.hooks.run = () => ({ agentId: 'Case', cwd: f.root });
  const reused = await outcome(() => prepare(f.run, f.adapter, 'architecture'));
  assert.equal(reused.code, 'ROUTING_START_UNCONFIRMED');
  const [, , intent] = f.jobs();
  assertSettledStart(intent);
  assert.equal(intent.executionId, undefined);
  const retry = session(f, intent, { id: 'Case', terminal: true });
  Object.assign(retry.envelope, { status: 'COMPLETE', sources: f.plan.documents });
  const collected = await collect(f, intent);
  assert.equal(collected.code, undefined);
  assert.notEqual(collected.job.valid, true);
  assert.equal(collected.job.executionProof, undefined);
  assert.equal(agents(f.run), 2);
  assert.equal(callsFor(f, 'run').length, 3);
});

test('AC13.3 · histórico sintético em memória distingue autoridade e recusa prova incompleta', async t => {
  const f = await fixture(t, { full: true });
  assert.equal((await finishPlanning(f, 'draft', 'Case')).job?.valid, true);
  assert.equal((await finishPlanning(f, 'requirements', 'case')).job?.valid, true);
  const intent = await prepare(f.run, f.adapter, 'architecture');
  const { envelope } = session(f, intent, { terminal: true });
  Object.assign(envelope, { status: 'COMPLETE', sources: f.plan.documents });
  const state = f.run.read().value;
  const [draft, requirements] = state.jobs;
  const architecture = {
    ...intent, executionId: 'Case', authority: 'other-server', state: 'completed', valid: true,
    output: draft.output, result: envelope,
  };
  architecture.executionProof = expectedProof(architecture);
  state.jobs = [draft, requirements, architecture];
  assert.equal(preparedRevision(state), draft.output);
  assert.equal(summary(state).metrics.agents, 3);
  delete architecture.executionProof.correlation;
  assert.equal(hasPlanningProof(state, architecture), false);
  assert.throws(() => preparedRevision(state));
  assert.equal(summary(state).metrics.agents, 2);
});

test('AC13.3 · pareceres correlacionados liberam validação, parecer sem prova bloqueia', async t => {
  const f = await fixture(t, { planOverrides: { limit: 5 } });
  const red = await f.start();
  writeFileSync(join(f.root, f.plan.tests[0]), redSource);
  session(f, red, { terminal: true });
  assert.equal((await collect(f, red)).job?.valid, true);
  acceptChange(f.run, 'RED', { reviewer: 'separate-reviewer', reason: 'Controle independente.' });

  const green = await requestChange(f.run, f.adapter, 'GREEN');
  writeFileSync(join(f.root, f.plan.sources[0]), 'export const value = 2;\n');
  session(f, green, { terminal: true }).envelope.status = 'GREEN';
  assert.equal((await collect(f, green)).job?.valid, true);
  acceptChange(f.run, 'GREEN', { reason: 'Controle do teste integrado.' });
  assert.equal(integrate(f.run).revision, inventory(f.root).digest);

  for (const axis of ['technical', 'requirements']) {
    const review = await requestReview(f.run, f.adapter, axis);
    const { envelope } = session(f, review, { terminal: true });
    Object.assign(envelope, { status: 'PASS', findings: [] });
    assert.equal((await collect(f, review)).job?.valid, true);
  }
  const state = f.run.read();
  const withoutProof = structuredClone(state.value);
  delete withoutProof.jobs.at(-1).executionProof;
  f.run.save(withoutProof, state.version);
  const before = f.run.read();
  const validate = () => requestValidation(f.run, f.adapter);
  assert.ok((await outcome(validate)).code);
  assert.deepEqual(f.run.read(), before);
  assert.equal(callsFor(f, 'run').length, 4);
  f.run.save(state.value, before.version);
  const technical = state.value.jobs.find(job => job.taskId === 'Review-technical');
  assert.ok(technical, 'a revisão integrada deve conter o parecer técnico');
  const { envelope, rows } = session(f, technical, { terminal: true });
  Object.assign(envelope, technical.result);
  rows.push({ ...rows[0] });
  await collect(f, technical);
  const refuted = f.run.read();
  assert.equal(refuted.value.jobs.find(job => job.assignmentId === technical.assignmentId).executionProof.invalidated, true);
  const reads = f.calls.length;
  await assert.rejects(validate, { code: 'ROUTING_STALE', message: 'ROUTING_STALE' });
  assert.deepEqual(f.run.read(), refuted);
  assert.equal(f.calls.length, reads);
  rows.pop();
  assert.equal((await collect(f, technical)).job?.valid, true);
  assert.equal(agents(f.run), 4);
  assert.equal((await outcome(validate)).job?.state, 'active');
  assert.equal(callsFor(f, 'run').length, 5);
});

function assertSettledStart(job) {
  assert.equal(job.state, 'unknown');
  assert.deepEqual(job.startSettled, { correlation: job.correlation });
}

export { agents, assertSettledStart, callsFor, collect, competingSave, expectedProof, nativeId, pauseObservation, session };
