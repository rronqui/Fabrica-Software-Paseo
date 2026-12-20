import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hostId, now, targets } from './routing-decision.test.mjs';
import { advance, gates, ids, keys, prefix, setup } from './routing-recovery.test.mjs';
import { documents } from './routing-revocation.test.mjs';

const bin = fileURLToPath(new URL('../bin/factory.mjs', import.meta.url));
const store = new URL('../core/store.mjs', import.meta.url).href;
const marker = 'synthetic-private-cli-detail';
const contextKeys = ['FABRICA_ROUTING_HOST_ID', 'FABRICA_ROUTING_DATA_CLASS'];

// Intercepta somente a fronteira de subprocessos. O binário e o adaptador são os reais.
const transport = `
  import cp from 'node:child_process';
  import { appendFileSync, writeFileSync } from 'node:fs';
  import { syncBuiltinESMExports } from 'node:module';
  import { basename, join } from 'node:path';
  import { promisify } from 'node:util';
  import { openRun } from ${JSON.stringify(store)};
  const f = JSON.parse(process.env.FABRICA_TEST_ROUTING_TRANSPORT);
  const NativeDate = Date;
  globalThis.Date = class extends NativeDate {
    constructor(...args) { super(...(args.length ? args : [f.now])); }
    static now() { return f.now; }
  };
  let statusAfterTechnical = 0;
  cp.execFile = (file, args, options, callback) => {
    const cli = args.slice(args.indexOf('--json') + 1);
    const verb = ['workspace', 'provider'].includes(cli[0]) ? cli.slice(0, 2).join(' ') : cli[0];
    const arg = name => cli[cli.indexOf(name) + 1];
    const labels = Object.fromEntries(cli.filter((_, i) => cli[i - 1] === '--label').map(label => label.split('=')));
    const id = cli.at(-1);
    const read = () => openRun(f.root, f.runId).read().value;
    appendFileSync(f.log, JSON.stringify({ verb, id: verb === 'inspect' ? id : undefined,
      title: verb === 'run' ? arg('--title') : undefined, labels }) + '\\n');
    let body;
    try {
      if (!['paseo', 'Paseo.exe'].includes(basename(file)) || !args.includes('--json')) throw Error(f.marker);
      switch (verb) {
        case 'status': {
          const jobs = read().jobs;
          const technical = jobs.some(job => job.routingKey === 'review-technical' && job.state === 'active');
          const requirements = jobs.some(job => job.routingKey === 'review-requirements');
          const count = technical && !requirements ? ++statusAfterTechnical : 0;
          body = { serverId: 'local', home: process.env.PASEO_HOME, localDaemon: 'running',
            connectedDaemon: (f.mode === 'before-intent' && count > 0) ||
              (f.mode === 'after-intent' && technical && jobs.at(-1)?.routingKey === 'review-requirements' &&
               jobs.at(-1).state === 'intent') ? 'unreachable' : 'reachable' };
          break;
        }
        case 'workspace ls':
          if (!cli.includes('--background')) throw Error(f.marker);
          body = [{ workspaceId: 'private-workspace', cwd: f.root }];
          break;
        case 'provider ls': body = f.providers; break;
        case 'provider models': body = [{ id: 'm1', thinkingOptionIds: ['normal'] }]; break;
        case 'run': {
          const title = arg('--title');
          if (f.mode === 'lost-start') throw Object.assign(Error(f.marker), { killed: true });
          if (f.mode === 'stale-candidate' && title === 'Review-technical') {
            writeFileSync(join(f.root, 'source.mjs'), 'export const value = 3;\\n');
          }
          body = { agentId: 'private-native-' + title, cwd: f.root };
          break;
        }
        case 'ls': {
          const job = read().jobs.find(row => row.assignmentId === labels.assignment);
          body = job && job.state !== 'absent' ? [{ id: job.executionId ?? 'private-native-' + job.assignmentId,
            cwd: f.root, workspaceId: job.workspaceId,
            labels: { run: job.runId, assignment: job.assignmentId, correlation: job.correlation } }] : [];
          break;
        }
        case 'inspect': {
          const job = read().jobs.find(row => (row.executionId ?? 'private-native-' + row.assignmentId) === id);
          body = { Id: f.mode === 'refute' ? 'private-conflicting-id' : id, Cwd: f.root, Status: 'idle',
            Provider: job.choice.provider, Model: job.choice.model, Thinking: job.choice.effort, Mode: job.choice.mode };
          break;
        }
        case 'logs': body = { agentId: id, items: [{ type: 'assistant_message', text: JSON.stringify(f.reply) }] }; break;
        default: throw Error(f.marker);
      }
      queueMicrotask(() => callback(null, JSON.stringify(body), ''));
    } catch (error) {
      queueMicrotask(() => callback(error, '', f.marker));
    }
  };
  cp.execFile[promisify.custom] = (file, args, options) => new Promise((resolve, reject) => {
    cp.execFile(file, args, options, (error, stdout, stderr) => {
      if (error) reject(error);
      else resolve({ stdout, stderr });
    });
  });
  syncBuiltinESMExports();
`;
const preload = 'data:text/javascript,' + encodeURIComponent(transport);

function cli(f, command, args = [], options = {}) {
  const log = join(dirname(f.root), 'transport.jsonl');
  writeFileSync(log, '');
  const env = { ...process.env, FABRICA_TEST_ROUTING_TRANSPORT: JSON.stringify({ root: f.root, runId: f.plan.runId,
    now, marker, log, providers: targets.map(({ provider }) => ({ provider, status: 'available', enabled: 'Enabled', defaultMode: 'fixture-mode' })),
    mode: options.mode, reply: options.reply }) };
  for (const key of options.without ?? []) delete env[key];
  Object.assign(env, options.env);
  const result = spawnSync(process.execPath, ['--import', preload, bin, command, ...args],
    { env, encoding: 'utf8', timeout: 3000 });
  const calls = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line)) : [];
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return { ...result, calls };
}

function invoke(f, command, args = [], options) {
  return cli(f, command, [f.root, f.plan.runId, ...args], options);
}

function operation(result, verb, stage, status, error = null) {
  assert.equal(result.status, error === null ? 0 : 1, `${verb} ${stage}: saída da operação (${result.stderr.trim()})`);
  assert.equal(result.stderr, '');
  assert.ok(result.stdout.trim(), `${verb} ${stage}: envelope ausente`);
  assert.deepEqual(JSON.parse(result.stdout), { version: 1, operation: verb, stage, status, error });
}

function refuse(result, code) {
  assert.equal(result.status, 1);
  assert.equal(result.stderr.trim(), code);
  assert.equal(result.stdout, '');
  assert.deepEqual(result.calls, []);
}

function both(result, exit, technical, requirements) {
  assert.equal(result.status, exit);
  assert.equal(result.stderr, '');
  assert.ok(result.stdout.trim(), 'review both deve retornar os dois eixos');
  assert.deepEqual(JSON.parse(result.stdout), { version: 1, operation: 'review', axes: { technical, requirements } });
}

const axis = (status, error = null) => ({ status, error });
const starts = result => result.calls.filter(call => call.verb === 'run').map(call => call.title);

test('AC11.2 · cada componente de contexto é obrigatório antes da fronteira Paseo', async t => {
  const f = await setup(t);
  await advance(f, 'draft', await f.request('draft'));
  const original = f.run.read();
  for (const missing of contextKeys) {
    for (const [verb, ...args] of [['prepare', 'requirements'], ['request', 'RED'], ['collect', 'draft'],
      ['review', 'both'], ['validate'], ['retry-absent', 'draft']]) {
      refuse(invoke(f, verb, args, { without: [missing] }), 'ROUTING_DISPATCH_BLOCKED');
    }
  }
  refuse(invoke(f, 'collect', ['draft'], { env: { FABRICA_ROUTING_HOST_ID: 'invalid host' } }), 'ROUTING_DISPATCH_BLOCKED');
  refuse(invoke(f, 'collect', ['draft'], { env: { FABRICA_ROUTING_HOST_ID: hostId + '-other' } }), 'ROUTING_CONTEXT_INVALID');
  refuse(invoke(f, 'collect', ['draft'], { env: { FABRICA_ROUTING_DATA_CLASS: 'invalid class' } }), 'ROUTING_DISPATCH_BLOCKED');
  refuse(invoke(f, 'collect', ['draft'], { env: { FABRICA_ROUTING_DATA_CLASS: 'synthetic' } }), 'ROUTING_CONTEXT_INVALID');
  refuse(invoke(f, 'collect', ['draft', marker]), 'ROUTING_REQUEST_INVALID');
  const status = invoke(f, 'status', [], { without: contextKeys });
  assert.equal(status.status, 0);
  assert.deepEqual(JSON.parse(status.stdout).jobs, original.value.jobs);
  assert.deepEqual(status.calls, []);
  assert.deepEqual(f.run.read(), original);
});

test('AC15.1 · summary roteado expõe somente a geração confirmada, os oito estados e promoção', async t => {
  const f = await setup(t);
  const original = f.run.read();
  const result = invoke(f, 'summary', [], { without: contextKeys });
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  const summary = JSON.parse(result.stdout);
  assert.deepEqual(summary, { version: 1, revision: original.version,
    stages: Object.fromEntries(keys.map(key => [key, 'pending'])), promotion: 'pending' });
  assert.deepEqual(Object.keys(summary.stages), keys);
  assert.deepEqual(result.calls, []);
  assert.deepEqual(f.run.read(), original);
});

test('AC11.2 · abertura local e diagnóstico D funcionam sem contexto de despacho', async t => {
  const f = await setup(t);
  const plan = { ...f.plan, runId: 'operation-local' };
  const planFile = join(dirname(f.root), 'plan.json');
  writeFileSync(planFile, JSON.stringify(plan));
  const opened = cli(f, 'begin', [f.root, plan.runId, planFile], { without: contextKeys });
  assert.equal(opened.status, 0);
  assert.equal(JSON.parse(opened.stdout).status, 'READY');
  assert.deepEqual(opened.calls, []);

  const query = join(dirname(f.root), 'query.json');
  writeFileSync(query, JSON.stringify({ version: 1, assignment: 'draft', dataClass: 'internal' }));
  const diagnostic = cli(f, 'routing', ['discover', f.root, f.plan.runId, query],
    { without: ['FABRICA_ROUTING_DATA_CLASS'] });
  assert.equal(diagnostic.status, 0);
  assert.equal(JSON.parse(diagnostic.stdout).action, 'discover');
  assert.ok(diagnostic.calls.some(call => call.verb === 'provider ls'));
  assert.deepEqual(starts(diagnostic), []);
});

test('AC11.2–3/AC15.1 · operador conclui as oito atribuições e recupera o segundo eixo', async t => {
  const f = await setup(t);
  const collect = (job, payload, mode) => invoke(f, 'collect', [job.assignmentId], { mode,
    reply: { assignment: job.assignmentId, revision: job.revision, evidence: marker, ...payload } });
  const latest = key => f.jobs().findLast(job => job.routingKey === key);
  const local = (command, args = []) => {
    const result = invoke(f, command, args, { without: contextKeys });
    assert.equal(result.status, 0, command);
    assert.deepEqual(JSON.parse(result.stdout), { version: 1, operation: command, status: 'ok' });
    assert.deepEqual(result.calls, []);
  };
  for (const [index, key] of keys.slice(0, 5).entries()) {
    f.run.confirm(f.run.read().version);
    const verb = index < 3 ? 'prepare' : 'request';
    const start = invoke(f, verb, [key]);
    operation(start, verb, key, 'submitted');
    assert.deepEqual(starts(start), [ids[index]]);
    const job = latest(key);
    assert.equal(job.assignmentId, ids[index]);
    if (key === 'RED') writeFileSync(join(f.root, 'source.test.mjs'),
      "import assert from 'node:assert/strict';\nimport { test } from 'node:test';\n" +
      "import { value } from './source.mjs';\ntest('local', () => assert.equal(value, 2));\n");
    if (key === 'GREEN') writeFileSync(join(f.root, 'source.mjs'), 'export const value = 2;\n');
    const payload = index < 3 ? { status: 'COMPLETE', sources: documents } : { status: key };
    operation(collect(job, payload), 'collect', key, 'completed');
    if (index >= 3) local('accept', [key, 'Verificado localmente.', 'independent-local-reviewer']);
    if (key === 'draft') {
      const settled = f.run.read();
      const again = collect(job, payload);
      operation(again, 'collect', key, 'completed');
      assert.ok(again.calls.some(call => call.verb === 'inspect' && call.id === job.executionId));
      assert.deepEqual(f.run.read(), settled);
    }
  }
  local('integrate');
  const beforePromotion = f.run.read();
  const premature = invoke(f, 'promote');
  assert.equal(premature.status, 1);
  assert.deepEqual(premature.calls, []);
  assert.deepEqual(f.run.read(), beforePromotion);

  const partial = invoke(f, 'review', ['both', marker], { mode: 'before-intent' });
  both(partial, 1, axis('submitted'), axis('pending', 'ROUTING_IDENTITY_UNVERIFIED'));
  assert.deepEqual(starts(partial), ['Review-technical']);
  const technical = latest('review-technical');
  assert.equal(technical.role, 'peer-reviewer');
  assert.equal(latest('review-requirements'), undefined);
  const absent = invoke(f, 'review', ['both'], { mode: 'after-intent' });
  both(absent, 1, axis('active'), axis('absent', 'ROUTING_IDENTITY_UNVERIFIED'));
  assert.deepEqual(starts(absent), []);
  const original = latest('review-requirements');
  assert.equal(original.absenceProof.kind, 'not-invoked');
  assert.equal(original.role, technical.role);
  assert.equal(original.fallbackReason, technical.fallbackReason);
  const repeated = invoke(f, 'review', ['both']);
  assert.equal(repeated.status, 1);
  assert.deepEqual(starts(repeated), []);
  assert.deepEqual(latest('review-requirements'), original);

  const retry = invoke(f, 'retry-absent', [original.assignmentId], { mode: 'lost-start' });
  operation(retry, 'retry-absent', 'review-requirements', 'uncertain', 'ROUTING_START_UNCONFIRMED');
  const uncertain = latest('review-requirements');
  assert.deepEqual(starts(retry), [uncertain.assignmentId]);
  assert.notEqual(uncertain.assignmentId, original.assignmentId);
  assert.equal(uncertain.previousAssignmentId, original.assignmentId);
  const privateStatus = invoke(f, 'status');
  assert.equal(privateStatus.status, 0);
  assert.deepEqual(JSON.parse(privateStatus.stdout).jobs, f.jobs());
  assert.ok(privateStatus.stdout.includes(marker));
  assert.ok(![partial, absent, retry].some(result => (result.stdout + result.stderr).includes(marker)));
  const pending = invoke(f, 'review', ['both']);
  assert.equal(pending.status, 1);
  assert.equal(JSON.parse(pending.stdout).axes.requirements.status, 'uncertain');
  assert.deepEqual(starts(pending), []);
  const unreviewed = f.run.read();
  const earlyValidation = invoke(f, 'validate');
  assert.equal(earlyValidation.status, 1);
  assert.deepEqual(starts(earlyValidation), []);
  assert.deepEqual(f.run.read(), unreviewed);

  const pass = { status: 'PASS', findings: [] };
  const collected = collect(uncertain, pass);
  operation(collected, 'collect', 'review-requirements', 'completed');
  assert.ok(collected.calls.some(call => call.verb === 'ls' && call.labels.correlation === uncertain.correlation));
  assert.deepEqual(starts(collected), []);
  assert.equal(f.jobs().find(job => job.assignmentId === technical.assignmentId).state, 'active');
  operation(collect(technical, pass), 'collect', 'review-technical', 'completed');
  const terminal = invoke(f, 'review', ['both']);
  both(terminal, 0, axis('completed'), axis('completed'));
  assert.deepEqual(starts(terminal), []);

  operation(invoke(f, 'validate'), 'validate', 'validate', 'submitted');
  operation(collect(latest('validate'), { status: 'PASS', gates }), 'collect', 'validate', 'completed');
  local('promote');
  const summary = invoke(f, 'summary');
  assert.equal(summary.status, 0);
  assert.deepEqual(JSON.parse(summary.stdout), { version: 1, revision: f.run.read().version,
    stages: Object.fromEntries(keys.map(key => [key, 'completed'])), promotion: 'recorded' });
  assert.deepEqual(summary.calls, []);

  const validator = latest('validate');
  const refuted = collect(validator, { status: 'PASS', gates }, 'refute');
  operation(refuted, 'collect', 'validate', 'invalid', 'ROUTING_COLLECTION_INCONCLUSIVE');
  assert.ok(refuted.calls.some(call => call.verb === 'inspect' && call.id === validator.executionId));
  assert.equal(latest('validate').executionProof.invalidated, true);
});

test('T15 · manifesto inclui explicitamente os módulos de operação e projeção', () => {
  const { files } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const required = ['core/routing-operation.mjs', 'core/progress-projection.mjs'];
  assert.deepEqual(required.filter(path => !files.includes(path)), []);
});

for (const constraint of ['limit', 'stale-candidate']) {
  test(`AC11.3 · ${constraint} impede a segunda reserva e preserva o primeiro envio`, async t => {
    const f = await setup(t, constraint === 'limit' ? { limit: 6 } : {});
    await prefix(f, 'review-technical');
    const result = invoke(f, 'review', ['both'], { mode: constraint });
    assert.equal(result.status, 1);
    assert.equal(result.stderr, '');
    assert.ok(result.stdout.trim(), 'review both deve informar o efeito parcial');
    const body = JSON.parse(result.stdout);
    assert.equal(body.axes.requirements.error,
      constraint === 'limit' ? 'ROUTING_DISPATCH_LIMIT' : 'ROUTING_STALE');
    assert.deepEqual(starts(result), ['Review-technical']);
    assert.equal(f.jobs().find(job => job.routingKey === 'review-technical').state, 'active');
    assert.ok(!f.jobs().some(job => job.routingKey === 'review-requirements'));
  });
}

test('AC15.1 · summary roteado recusa argumento excedente antes do adaptador', async t => {
  const f = await setup(t);
  const original = f.run.read();

  const result = invoke(f, 'summary', [marker]);

  assert.equal(result.status, 1, 'summary roteado deve recusar argumento excedente');
  assert.equal(result.stderr, 'ROUTING_REQUEST_INVALID\n');
  assert.equal(result.stdout, '');
  assert.deepEqual(result.calls, []);
  assert.deepEqual(f.run.read(), original);
});
