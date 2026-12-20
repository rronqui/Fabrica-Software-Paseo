import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));

// Play back replies at the Paseo subprocess boundary. Never invoke the launcher.
const preload = `
import childProcess from 'node:child_process';
import net from 'node:net';
import dgram from 'node:dgram';
import dns from 'node:dns';
import { appendFileSync, readFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { promisify } from 'node:util';
const denied = () => {
  appendFileSync('calls.txt', 'external\\n');
  throw Error('External operation forbidden in test');
};
for (const method of ['exec', 'execSync', 'execFileSync', 'spawn', 'spawnSync', 'fork'])
  childProcess[method] = denied;
globalThis.fetch = net.Socket.prototype.connect = dgram.createSocket = denied;
for (const api of [dns, dns.promises])
  for (const key of Object.keys(api))
    if (/^(lookup|resolve|reverse)/.test(key) && typeof api[key] === 'function') api[key] = denied;
childProcess.execFile = (_file, args, _options, callback) => {
  const operation = args[args.indexOf('--json') + 1];
  const key = ['provider', 'workspace'].includes(operation)
    ? operation + ':' + args[args.indexOf(operation) + 1] : operation;
  appendFileSync('calls.txt', key + '\\n');
  const replies = JSON.parse(readFileSync('replies.json', 'utf8'));
  if (!Object.hasOwn(replies, key)) return callback(Error('Unexpected fixture call'), '', '');
  if (replies[key]?.fixtureError) {
    const error = Object.assign(Error('Synthetic failure'), { killed: replies[key].fixtureError === 'timeout' });
    return callback(error, '', '');
  }
  callback(null, JSON.stringify(replies[key]), '');
};
childProcess.execFile[promisify.custom] = (...args) => new Promise((resolve, reject) => {
  childProcess.execFile(...args, (error, stdout, stderr) => {
    if (error) reject(error);
    else resolve({ stdout, stderr });
  });
});
syncBuiltinESMExports();
`;

function fixtureRoot() {
  const workspace = realpathSync(source);
  const root = realpathSync(mkdtempSync(join(workspace, '.adapter-contract-')));
  if (dirname(root) !== workspace) throw Error('Fixture directory escaped workspace');
  return root;
}

function copyDistribution(distribution) {
  mkdirSync(distribution);
  for (const path of ['bin', 'core', 'adapters', 'agents', 'deep-review/lib', 'retro/lib', 'ship/bin',
    'tdd-orchestrator/lib', 'package.json']) {
    cpSync(join(source, path), join(distribution, path), { recursive: true });
  }
}

let sharedRoot;
after(() => {
  if (sharedRoot) rmSync(sharedRoot, { recursive: true, force: true });
});

function fixture(t, { mutatesAdapter = false } = {}) {
  const root = fixtureRoot();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  if (!mutatesAdapter && !sharedRoot) {
    sharedRoot = fixtureRoot();
    copyDistribution(join(sharedRoot, 'distribution'));
  }
  const distribution = join(mutatesAdapter ? root : sharedRoot, 'distribution');
  if (mutatesAdapter) copyDistribution(distribution);
  const target = join(root, 'target');
  mkdirSync(target);
  const put = (name, value) => writeFileSync(join(root, name), JSON.stringify(value));
  const adapter = join(distribution, 'adapters', 'paseo.mjs');
  const guard = join(root, 'offline.mjs');
  writeFileSync(guard, preload);
  writeFileSync(join(target, 'value.mjs'), 'export default 0;');
  const replies = {
    'provider:ls': [{ provider: 'p', status: 'available', enabled: 'Enabled' }],
    'provider:models': [{ id: 'm', thinkingOptionIds: ['low'] }],
    'workspace:ls': [{ workspaceId: 'workspace-1', cwd: target }],
    run: { agentId: 'execution-1', cwd: target },
  };
  put('replies.json', replies);
  const calls = () => existsSync(join(root, 'calls.txt'))
    ? readFileSync(join(root, 'calls.txt'), 'utf8').trim().split('\n') : [];
  function cli(...args) {
    const result = spawnSync(process.execPath, ['--import', pathToFileURL(guard).href,
      join(distribution, 'bin', 'factory.mjs'), ...args], {
      cwd: root, env: { LOCALAPPDATA: root, USERPROFILE: root, HOME: root, PATH: '' },
      encoding: 'utf8', timeout: 10_000, windowsHide: true,
    });
    if (result.error || result.signal) throw Error(`CLI fixture did not exit normally: ${result.error?.code ?? result.signal}`);
    const intendedMissingModule = !existsSync(adapter) && /Cannot find module '[^'\r\n]+[\\/]adapters[\\/]paseo\.mjs'/.test(result.stderr);
    if (/^node:internal/m.test(result.stderr) && !intendedMissingModule)
      throw Error(`CLI startup failed: ${result.stderr.trim()}`);
    return result;
  }
  const run = (command, ...args) => cli(command, target, 'example', ...args);
  function begin(selection = {}) {
    put('plan.json', {
      runId: 'example', capacity: 1, limit: 4, allowedProviders: ['p'],
      options: [{ provider: 'p', model: 'm', effort: 'low', mode: 'local', capabilities: ['read', 'write', 'test'] }],
      demand: { goal: 'Return one', criteria: ['Value is one'], risk: 'low', delivery: 'local' },
      sources: ['value.mjs'], tests: ['value.test.mjs'], ...selection,
    });
    return run('begin', join(root, 'plan.json'));
  }
  return { adapter, begin, calls, cli, put, replies, run, root, target };
}

function json(result) {
  if (result.status !== 0) throw Error(`CLI fixture command failed: ${result.stderr.trim()}`);
  return JSON.parse(result.stdout);
}

test('AC03: only an explicit literal Paseo selection is persisted at checkpoint root', t => {
  const explicit = fixture(t);
  const legacy = fixture(t);
  assert.equal(json(explicit.begin({ adapter: 'paseo' })).status, 'READY');
  assert.equal(json(legacy.begin()).status, 'READY');
  assert.equal(Object.hasOwn(json(legacy.run('status')), 'adapter'), false);
  assert.equal(json(legacy.run('request', 'RED')).executionId, 'execution-1');
  assert.equal(json(explicit.run('status')).adapter, 'paseo');
});

for (const value of [null, false, 0, [], {}, '', 'Paseo', 'desconhecido', './adapters/paseo.mjs', 'paseo run']) {
  test(`AC03: invalid selection ${JSON.stringify(value)} fails before IO`, t => {
    const f = fixture(t);
    const result = f.begin({ adapter: value });
    assert.deepEqual(f.calls(), []);
    assert.equal(result.status, 1, 'INVALID_ADAPTER must reject begin');
    assert.deepEqual(readdirSync(f.target), ['value.mjs']);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /\bINVALID_ADAPTER\b/);
  });
}

for (const command of ['begin', 'status', 'summary', 'balance', '--version', 'request']) {
  test(`AC03: ${command} with the Paseo module missing`, t => {
    const f = fixture(t, { mutatesAdapter: true });
    const checkpoints = join(f.target, '.factory', 'runs', 'example', 'checkpoints');
    if (['status', 'summary', 'request'].includes(command)) json(f.begin());
    const versions = existsSync(checkpoints) ? readdirSync(checkpoints) : [];
    rmSync(f.adapter);
    const instant = '2026-01-01T00:00:00Z';
    f.put('balance.json', { from: instant, to: instant,
      records: [{ target: 'example', source: 'log', observer: 'test', kind: 'real', summary: { runId: 'example' } }] });
    const result = command === 'begin' ? f.begin() : command === '--version' ? f.cli(command)
      : command === 'balance' ? f.cli(command, join(f.root, 'balance.json'))
        : command === 'request' ? f.run(command, 'RED') : f.run(command);
    assert.deepEqual(f.calls(), []);
    if (command === 'request') {
      assert.deepEqual(readdirSync(checkpoints), versions);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, '');
      assert.match(result.stderr, /\bADAPTER_UNAVAILABLE\b/);
      return;
    }
    assert.equal(result.status, 0, `${command} must work without the Paseo module`);
    if (command === '--version') assert.equal(result.stdout.trim(), manifest.version);
    else if (command === 'begin') assert.equal(json(result).status, 'READY');
    else if (command === 'balance') assert.equal(json(result).real[0].runId, 'example');
    else assert.equal(json(result).runId, 'example');
  });
}

test('AC03: the adapter and its registry are listed in the distribution', () => {
  assert.ok(manifest.files.includes('adapters/paseo.mjs'));
  assert.ok(manifest.files.includes('adapters/registry.mjs'), 'package.json#files must include the registry');
});

function interrupted(f) {
  json(f.begin());
  const result = f.run('request', 'RED');
  if (result.status !== 1 || !f.calls().includes('run')) throw Error('Fixture did not reach the simulated send failure');
  return json(f.run('status')).jobs[0].assignmentId;
}

test('AC04: positive absence in the adapter double releases the reservation', t => {
  const f = fixture(t, { mutatesAdapter: true });
  writeFileSync(f.adapter, `export class Paseo {
    async catalog() { return [{ provider: 'p', model: 'm', efforts: ['low'], available: true }]; }
    async workspace(cwd) { return { workspaceId: 'workspace-1', cwd }; }
    async start() { throw Error('Simulated interrupted submission'); }
    async find() { return { absent: true, submissionClosed: true, proof: 'Submission closed without execution' }; }
  }
  export const parseResult = JSON.parse;`);
  json(f.begin());
  assert.equal(f.run('request', 'RED').status, 1);
  const job = json(f.run('status')).jobs[0];
  const collected = json(f.run('collect', job.assignmentId));
  assert.equal(collected.state, 'absent');
  assert.equal(collected.proof, 'Submission closed without execution');
  f.run('request', 'RED');
  assert.equal(json(f.run('status')).jobs.length, 2);
});

for (const scenario of ['empty', 'timeout', 'ambiguous', 'unlinked']) {
  test(`AC04: Paseo ${scenario} lookup preserves unknown and prevents another send`, t => {
    const f = fixture(t);
    f.put('replies.json', { ...f.replies, run: { fixtureError: 'timeout' } });
    const assignmentId = interrupted(f);
    const row = { ...f.replies.run, id: 'execution-1', workspaceId: 'workspace-1',
      labels: { run: 'example', assignment: assignmentId } };
    const lists = { empty: [], timeout: { fixtureError: 'timeout' },
      ambiguous: [row, { ...row, id: 'execution-2' }], unlinked: [{ ...row, labels: {} }] };
    f.put('replies.json', { ...f.replies, ls: lists[scenario] });
    assert.equal(json(f.run('collect', assignmentId)).state, 'unknown');
    assert.equal(f.run('request', 'RED', 'Retry').status, 1);
    assert.equal(f.calls().filter(call => call === 'run').length, 1);
    assert.equal(json(f.run('status')).jobs.length, 1);
  });
}

function observe(t, status, scenario = 'valid') {
  const f = fixture(t);
  json(f.begin());
  const job = json(f.run('request', 'RED'));
  const info = { Id: scenario === 'wrong-id' ? 'other' : job.executionId, Cwd: f.target,
    Provider: 'p', Model: 'm', Thinking: 'low', Mode: 'local', Status: status, Archived: status === 'closed' };
  const result = { assignment: job.assignmentId, revision: scenario === 'stale' ? 'old' : job.revision,
    status: 'RED', evidence: 'Synthetic result' };
  const final = { type: 'assistant_message', text: JSON.stringify(result) };
  const items = scenario === 'no-final' ? [] : [final];
  if (status === 'closed' && items.length) items.unshift({ type: 'tool_call', status: 'completed' });
  if (scenario === 'pending') items.push({ type: 'tool_call', status: 'pending' });
  if (scenario === 'error') items.push({ type: 'error', text: 'Synthetic failure' });
  f.put('replies.json', { ...f.replies, inspect: info,
    logs: { agentId: scenario === 'wrong-logs' ? 'other' : job.executionId, items } });
  return { f, job, collected: json(f.run('collect', job.assignmentId)) };
}

test('AC04: terminal cancellation stays failed and retains a distinct observation', t => {
  const { collected: cancelled } = observe(t, 'cancelled');
  const { collected: failed } = observe(t, 'failed');
  assert.equal(cancelled.state, 'failed');
  assert.equal(cancelled.valid, false);
  const { cwd: _cancelledCwd, ...cancelledObservation } = cancelled.observed;
  const { cwd: _failedCwd, ...failedObservation } = failed.observed;
  assert.notDeepEqual(cancelledObservation, failedObservation, 'Cancellation must remain distinguishable from failure');
});

test('AC04: idle with a stale revision reaches validation and rejects the result', t => {
  const { collected } = observe(t, 'idle', 'stale');
  assert.equal(collected.state, 'completed');
  assert.equal(collected.valid, false);
  assert.equal(collected.error, 'Invalid response');
  assert.equal(collected.result, undefined);
});

for (const scenario of ['valid', 'wrong-id', 'wrong-logs', 'no-final', 'pending', 'error']) {
  test(`AC04: archived closed with ${scenario} evidence`, t => {
    const { f, job, collected } = observe(t, 'closed', scenario);
    assert.equal(collected.state, 'unknown');
    assert.equal(collected.result, undefined);
    assert.equal(collected.ended, undefined);
    assert.equal(f.run('request', 'RED', 'Retry').status, 1);
    assert.equal(f.calls().filter(call => call === 'run').length, 1);
    const { jobs } = json(f.run('status'));
    assert.equal(jobs.length, 1);
    const [reserved] = jobs;
    assert.equal(reserved.assignmentId, job.assignmentId);
    assert.equal(reserved.executionId, job.executionId);
    assert.equal(reserved.state, 'unknown');
    assert.equal(reserved.result, undefined);
  });
}
