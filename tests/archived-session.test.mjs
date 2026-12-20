import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';

const cwd = resolve('adapters');
const executionId = 'execution-1';
const assignment = 'slice-red';
const revision = 'current-revision';
const envelope = { assignment, revision, status: 'RED', evidence: 'Synthetic result' };
let replies;
let calls;
let Paseo;
let reconcile;
let inventory;
const originalExecFile = childProcess.execFile;

before(async () => {
  // node --test isolates this file. The replacement never invokes the Paseo CLI.
  const execFile = (_file, args, _options, callback) => {
    const [operation, ...rest] = args.slice(args.indexOf('--json') + 1);
    calls.push([operation, ...rest]);
    const reply = replies[operation];
    if (reply instanceof Error) return callback(reply);
    if (!reply) return callback(new Error('Unexpected fixture command'));
    callback(null, JSON.stringify(reply), '');
  };
  execFile[promisify.custom] = (file, args, options) => new Promise((resolve, reject) => {
    execFile(file, args, options, (error, stdout, stderr) => {
      if (error) reject(error);
      else resolve({ stdout, stderr });
    });
  });
  childProcess.execFile = execFile;
  syncBuiltinESMExports();
  ({ Paseo } = await import('../adapters/paseo.mjs'));
  ({ reconcile } = await import('../core/dispatch.mjs'));
  ({ inventory } = await import('../core/store.mjs'));
});

after(() => {
  childProcess.execFile = originalExecFile;
  syncBuiltinESMExports();
});

function session({ inspect, logs, earlier = [], text = JSON.stringify(envelope) } = {}) {
  replies = {
    inspect: { Id: executionId, Cwd: cwd, Status: 'closed', Archived: true,
      PendingPermissions: [], ...inspect },
    logs: { agentId: executionId, items: [...earlier, { type: 'assistant_message', text }], ...logs },
  };
  calls = [];
  return new Paseo(cwd);
}

function collect(adapter) {
  let value = { jobs: [{
    assignmentId: assignment, revision, executionId, cwd, state: 'active',
    choice: {}, writes: [], base: inventory(cwd),
  }] };
  const run = {
    read: () => ({ value: structuredClone(value) }),
    save: next => { value = next; },
  };
  return reconcile(run, adapter, assignment);
}

for (const [scenario, options] of [
  ['erro no nível superior de logs', { logs: { error: 'Synthetic failure' } }],
  ['pendência no nível superior de logs', { logs: { status: 'pending' } }],
  ['permissão pendente em inspect', { inspect: { PendingPermissions: [{ id: 'permission-1' }] } }],
  ['erro informado em inspect', { inspect: { Error: 'Synthetic failure' } }],
  ['texto sem JSON', { text: 'Teste concluído' }],
  ['envelope parcial', { text: JSON.stringify({ assignment, revision, status: 'RED' }) }],
  ['pendência anterior à última mensagem', { earlier: [{ type: 'tool_call', status: 'pending' }] }],
  ['erro anterior à última mensagem', { earlier: [{ type: 'error', text: 'Synthetic failure' }] }],
]) {
  test(`AC04: sessão arquivada fica unknown com ${scenario}`, async () => {
    const observation = await session(options).inspect(executionId);
    assert.equal(observation.state, 'unknown');
  });
}

for (const operation of ['inspect', 'logs']) {
  test(`AC04: falha do comando ${operation} deixa a coleta inconclusiva`, async () => {
    const adapter = session();
    replies[operation] = Object.assign(new Error('Synthetic command failure'), { code: 1 });
    const collected = await collect(adapter);
    assert.deepEqual(calls.map(([command]) => command),
      operation === 'inspect' ? ['inspect'] : ['inspect', 'logs']);
    assert.equal(collected.state, 'unknown');
    assert.equal(collected.ended, undefined);
  });
}

test('AC04: closed legado com cauda plausível e envelope válido permanece unknown', async () => {
  const adapter = session({ earlier: [{ type: 'tool_call', name: 'synthetic_tool', status: 'completed' }] });
  const observation = await adapter.inspect(executionId);
  assert.deepEqual(calls.filter(([operation]) => operation === 'logs'), [['logs', '--tail', '80', '--', executionId]]);
  assert.equal(observation.state, 'unknown');
});

test('AC04: envelope idle com revisão divergente chega ao núcleo e é invalidado', async () => {
  const adapter = session({ inspect: { Status: 'idle', Archived: false },
    text: JSON.stringify({ ...envelope, revision: 'previous-revision' }) });
  const collected = await collect(adapter);
  assert.equal(collected.state, 'completed');
  assert.equal(collected.valid, false);
  assert.equal(collected.error, 'Invalid response');
  assert.equal(collected.result, undefined);
});
