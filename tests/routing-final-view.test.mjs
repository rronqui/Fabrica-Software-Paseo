import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { now, targets } from './routing-decision.test.mjs';
import { complete, localAbsence, prefix, setup } from './routing-recovery.test.mjs';
import { documents } from './routing-revocation.test.mjs';
import { hasExecutionProof } from '../core/execution-identity.mjs';
import { matchesStageOrigin } from '../core/routing-origin.mjs';
import { settled, terminal } from '../core/routing-transition.mjs';
import { inventory, openRun } from '../core/store.mjs';

const technical = 'review-technical';
const requirements = 'review-requirements';
const stale = 'ROUTING_STALE';
const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const startLost = 'ROUTING_START_UNCONFIRMED';
const reservationConflict = 'ROUTING_RESERVATION_CONFLICT';
const axis = (status, error = null) => ({ status, error });
const latest = (f, key) => f.jobs().findLast(job => job.routingKey === key);
const repo = new URL('../', import.meta.url);
const bin = fileURLToPath(new URL('bin/factory.mjs', repo));

// Executado antes da CLI. Só a fronteira de transporte Paseo é substituída.
function installTransport({ cp, syncBuiltinESMExports, promisify, fs, join, openRun }) {
  const f = JSON.parse(process.env.FABRICA_FINAL_VIEW_FIXTURE);
  const NativeDate = Date;
  globalThis.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [f.now])); }
    static now() { return f.now; }
  };
  const run = openRun(f.root, f.runId);
  const jobs = () => run.read().value.jobs;
  const respond = async args => {
    const cli = args.slice(args.indexOf('--json') + 1);
    if (!args.includes('--json')) throw Error('Esperado protocolo JSON');
    const arg = name => cli[cli.indexOf(name) + 1];
    const labels = Object.fromEntries(cli.filter((_, i) => cli[i - 1] === '--label').map(label => label.split('=')));
    switch (cli[0]) {
      case 'status': {
        const veto = f.vetoLast && jobs().some(job => job.routingKey === 'review-requirements' && job.state === 'intent');
        if (veto) fs.writeFileSync(join(f.root, 'source.mjs'), 'export const value = 3;\n');
        return { serverId: 'local', home: process.env.PASEO_HOME, localDaemon: 'running',
          connectedDaemon: veto ? 'unreachable' : 'reachable' };
      }
      case 'workspace':
        if (cli[1] !== 'ls' || !cli.includes('--background')) throw Error('Esperado workspace ls --background');
        return [{ workspaceId: 'private-workspace', cwd: f.root }];
      case 'provider':
        if (cli[1] === 'ls') return f.providers;
        if (cli[1] === 'models') return [{ id: 'm1', thinkingOptionIds: ['normal'] }];
        break;
      case 'run': {
        const title = arg('--title');
        const job = jobs().find(row => row.assignmentId === title);
        fs.appendFileSync(f.log, JSON.stringify({ title, labels, reserved: job?.correlation }) + '\n');
        if (title === f.driftAt) fs.writeFileSync(join(f.root, 'source.mjs'), 'export const value = 3;\n');
        if (title === 'Review-requirements' && f.refute) {
          const { reconcile } = await import(f.dispatch);
          const { Paseo } = await import(f.paseo);
          try {
            await reconcile(run, new Paseo(f.root), 'Review-technical');
          } catch (error) {
            if (error.code !== 'ROUTING_COLLECTION_INCONCLUSIVE') throw error;
          }
        }
        if (f.lose.includes(title)) throw Object.assign(Error('Resposta sintética perdida'), { killed: true });
        return { agentId: 'native-' + title, cwd: f.root };
      }
      case 'ls': {
        const job = jobs().find(row => row.assignmentId === labels.assignment);
        return job ? [{ id: job.executionId, cwd: f.root, workspaceId: job.workspaceId,
          labels: { run: job.runId, assignment: job.assignmentId, correlation: job.correlation } }] : [];
      }
      case 'inspect':
        if (f.refute) return { Id: 'conflicting-native-id', Cwd: f.root };
        break;
    }
    throw Error('Consulta sintética inesperada');
  };
  cp.execFile = (_file, args, _options, callback) => {
    respond(args).then(body => callback(null, JSON.stringify(body), ''), error => callback(error, '', ''));
  };
  cp.execFile[promisify.custom] = (_file, args) =>
    respond(args).then(body => ({ stdout: JSON.stringify(body), stderr: '' }));
  syncBuiltinESMExports();
}

const transport = `
  import cp from 'node:child_process';
  import fs from 'node:fs';
  import { syncBuiltinESMExports } from 'node:module';
  import { join } from 'node:path';
  import { promisify } from 'node:util';
  import { openRun } from ${JSON.stringify(new URL('core/store.mjs', repo).href)};
  (${installTransport.toString()})({ cp, syncBuiltinESMExports, promisify, fs, join, openRun });
`;
const preload = 'data:text/javascript,' + encodeURIComponent(transport);

function invoke(f, command, args = [], options = {}) {
  // O registro fica fora da raiz inventariada pela integração.
  const log = join(dirname(f.root), 'final-view.jsonl');
  writeFileSync(log, '');
  const fixture = {
    root: f.root, runId: f.plan.runId, now, log, lose: [], ...options,
    providers: targets.map(({ provider }) => ({ provider, status: 'available', enabled: 'Enabled', defaultMode: 'fixture-mode' })),
    dispatch: new URL('core/dispatch.mjs', repo).href,
    paseo: new URL('adapters/paseo.mjs', repo).href,
  };
  const result = spawnSync(process.execPath, ['--import', preload, bin, command, f.root, f.plan.runId, ...args],
    { env: { ...process.env, FABRICA_FINAL_VIEW_FIXTURE: JSON.stringify(fixture) }, encoding: 'utf8', timeout: 4000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.ok(result.stdout.trim(), result.stderr || 'Envelope público ausente');
  const sends = readFileSync(log, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
  return { exit: result.status, stderr: result.stderr, body: JSON.parse(result.stdout), sends };
}

async function reviewFixture(t) {
  const f = await setup(t);
  await prefix(f, technical);
  return f;
}

function assertSends(f, result, keys) {
  assert.deepEqual(result.sends.map(({ title, labels, reserved }) => [title, labels.correlation, reserved]),
    keys.map(key => {
      const job = latest(f, key);
      assert.ok(job?.correlation);
      return [job.assignmentId, job.correlation, job.correlation];
    }));
  assert.equal(new Set(result.sends.map(send => send.reserved)).size, keys.length);
}

function view(result) {
  const { exit, stderr, body: { version, operation, axes } } = result;
  assert.deepEqual([version, operation], [1, 'review']);
  return { exit, stderr, axes };
}

test('AC11.3 · a refutação durante o segundo eixo corrige a visão do primeiro', async t => {
  const f = await reviewFixture(t);
  const first = await complete(f, await f.request(technical), { status: 'PASS', findings: [] });
  const result = invoke(f, 'review', ['both'], { refute: true });
  const refuted = latest(f, technical);
  assert.deepEqual([refuted.assignmentId, refuted.correlation, refuted.executionProof?.invalidated],
    [first.assignmentId, first.correlation, true]);
  assertSends(f, result, [requirements]);
  const after = f.run.read();
  const repeated = invoke(f, 'review', ['both']);
  assert.equal(repeated.exit, 1);
  assertSends(f, repeated, []);
  assert.deepEqual(f.run.read(), after);
  assert.deepEqual(view(result), { exit: 1, stderr: '', axes: {
    technical: axis('invalid', inconclusive), requirements: axis('uncertain', reservationConflict),
  } });
});

for (const scenario of [
  { name: 'última tentativa confirma envio', driftAt: 'Review-requirements', lose: [],
    keys: [technical, requirements], states: ['active', 'active'],
    expected: [axis('submitted'), axis('submitted', stale)], stderr: '' },
  { name: 'última tentativa perde a resposta', driftAt: 'Review-requirements', lose: ['Review-requirements'],
    keys: [technical, requirements], states: ['active', 'unknown'],
    expected: [axis('submitted', stale), axis('uncertain', startLost)], stderr: '' },
  { name: 'os dois campos já têm erros distintos', vetoLast: true, lose: ['Review-technical'],
    keys: [technical], states: ['unknown', 'absent'],
    expected: [axis('uncertain', startLost), axis('absent', 'ROUTING_IDENTITY_UNVERIFIED')], stderr: stale + '\n' },
  { name: 'primeira tentativa muda o inventário', driftAt: 'Review-technical', lose: [],
    keys: [technical], states: ['active', undefined],
    expected: [axis('submitted'), axis('pending')], stderr: '' },
]) {
  test('AC11.3 · ' + scenario.name, async t => {
    const f = await reviewFixture(t);
    const revision = f.run.read().value.integration.revision;
    const result = invoke(f, 'review', ['both'],
      { driftAt: scenario.driftAt, lose: scenario.lose, vetoLast: scenario.vetoLast });
    const after = f.run.read();
    assert.equal(after.value.integration.revision, revision);
    assert.notEqual(inventory(f.root).digest, revision);
    assertSends(f, result, scenario.keys);
    assert.deepEqual([technical, requirements].map(key => latest(f, key)?.state), scenario.states);
    for (const key of scenario.keys) {
      const job = latest(f, key);
      assert.equal(job.revision, revision);
      if (job.state === 'active') assert.equal(job.executionId, 'native-' + job.assignmentId);
      else assert.deepEqual(job.startSettled, { correlation: job.correlation });
    }
    if (scenario.vetoLast) {
      const absent = latest(f, requirements);
      assert.equal(absent.revision, revision);
      assert.notEqual(absent.correlation, latest(f, technical).correlation);
      assert.deepEqual(absent.absenceProof, { kind: 'not-invoked', correlation: absent.correlation });
    }
    const repeated = invoke(f, 'review', ['both']);
    assert.equal(repeated.exit, 1);
    assertSends(f, repeated, []);
    assert.deepEqual(f.run.read(), after);
    const observed = view(result);
    if (scenario.driftAt === 'Review-technical') {
      assert.ok(Object.values(observed.axes).some(entry => entry.error === stale), stale);
      for (const entry of Object.values(observed.axes)) if (entry.error === stale) entry.error = null;
    }
    assert.deepEqual(observed, { exit: 1, stderr: scenario.stderr, axes: {
      technical: scenario.expected[0], requirements: scenario.expected[1],
    } });
  });
}

function projected(f, events) {
  return openRun(f.root, f.plan.runId, {
    progress: { scopeKey: new Uint8Array(32).fill(3), destination: { upsert: event => events.push(event) } },
  });
}

function summaryState(f, revision) {
  const result = invoke(f, 'summary');
  assert.deepEqual([result.exit, result.stderr, result.body.revision, result.sends], [0, '', revision, []]);
  return result.body.stages.draft;
}

for (const state of ['intent', 'unknown']) {
  test('AC15.1 · reserva ' + state + ' conserva estado incerto com prova invalidada', async t => {
    const f = await setup(t);
    const done = await complete(f, await f.request('draft'), { status: 'COMPLETE', sources: documents });
    const events = [];
    const run = projected(f, events);
    const before = run.read();
    const job = before.value.jobs.at(-1);
    for (const field of ['executionId', 'result', 'responseDigest', 'output', 'valid', 'delta']) delete job[field];
    Object.assign(job, { state, executionProof: { ...done.executionProof, invalidated: true } });
    if (state === 'unknown') job.startSettled = { correlation: job.correlation };
    assert.ok(matchesStageOrigin(before.value, job));
    assert.equal(job.correlation, done.correlation);
    const saved = run.save(before.value, before.version);
    const count = events.length;
    const summarized = summaryState(f, saved.version);
    assert.deepEqual(f.run.read(), saved);
    assert.equal(events.length, count);
    assert.deepEqual([summarized, events.at(-1)?.stages.draft, events.at(-1)?.revision],
      ['uncertain', 'uncertain', saved.version]);
  });
}

for (const keepProof of [false, true]) {
  test('AC15.1 · conflito terminal ' + (keepProof ? 'com prova invalidada' : 'sem prova'), async t => {
    const f = await setup(t);
    const done = await complete(f, await f.request('draft'), { status: 'COMPLETE', sources: documents });
    assert.ok(hasExecutionProof(f.run.read().value, done));
    const events = [];
    const run = projected(f, events);
    const historical = {
      ...run,
      save(value, revision) {
        if (!keepProof) delete value.jobs.at(-1).executionProof;
        return run.save(value, revision);
      },
    };
    f.adapter.inspect = async () => ({
      ...done.choice, state: 'completed', executionId: done.executionId, cwd: done.cwd,
      text: JSON.stringify({ ...done.result, evidence: 'Segundo resultado sintético, incompatível.' }),
    });
    await f.collect(done, historical);
    const saved = run.read();
    const job = saved.value.jobs.at(-1);
    assert.ok(terminal(job) && settled(job) && matchesStageOrigin(saved.value, job));
    assert.equal(job.valid, false);
    assert.notEqual(job.conflictDigest, job.responseDigest);
    assert.equal(job.executionProof?.invalidated, keepProof ? true : undefined);
    const count = events.length;
    const collected = invoke(f, 'collect', [job.assignmentId]);
    const summarized = summaryState(f, saved.version);
    const privateStatus = invoke(f, 'status');
    assert.equal(privateStatus.exit, 0);
    assert.deepEqual(privateStatus.body.jobs.at(-1), job);
    assert.deepEqual(f.run.read(), saved);
    assert.equal(events.length, count);
    assert.deepEqual({
      collected, summarized, published: events.at(-1)?.stages.draft, revision: events.at(-1)?.revision,
    }, {
      collected: { exit: 1, stderr: '', sends: [], body: {
        version: 1, operation: 'collect', stage: 'draft', status: 'invalid', error: inconclusive,
      } },
      summarized: 'invalid', published: 'invalid', revision: saved.version,
    });
  });
}

test('AC15.1 · coleta de ausência comprovada é sucesso sem resultado de execução', async t => {
  const f = await setup(t);
  const job = await localAbsence(f);
  const saved = f.run.read();
  assert.equal(job.result, undefined);
  assert.deepEqual(invoke(f, 'collect', [job.assignmentId]), { exit: 0, stderr: '', sends: [], body: {
    version: 1, operation: 'collect', stage: 'draft', status: 'absent', error: null,
  } });
  assert.equal(summaryState(f, saved.version), 'absent');
  assert.deepEqual(f.run.read(), saved);
});
