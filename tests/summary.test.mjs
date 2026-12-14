import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import * as reporting from '../core/summary.mjs';
import { summary } from '../core/summary.mjs';

test('AC-013 counts incidents once and preserves the checkpoint on handoff', () => {
  const taskId = 'slice';
  const failed = { taskId, phase: 'RED', assignmentId: 'first', attempt: 0, executionId: 'agent1',
    state: 'failed', error: 'Execution failed', observed: { usage: { InputTokens: 23, CostUsd: 0 } } };
  const retry = { taskId, phase: 'RED', assignmentId: 'retry', attempt: 1, executionId: 'agent2',
    state: 'unknown', reentryId: 'first', retryReason: 'Recover failed test run' };
  const state = { runId: 'demo', started: '2026-01-01T00:00:00Z', tasks: [{ taskId }],
    progress: [{ taskId, attempt: 1, reentryIds: ['first'] }], jobs: [failed, failed, retry],
    integration: { attempt: 0 } };
  const original = structuredClone(state);
  const { metrics, handoff } = summary(state, new Date('2026-01-01T00:00:08Z'));
  assert.equal(metrics.durationMs, 8000);
  assert.equal(metrics.agents, 2);
  assert.equal(metrics.failures.length, 1);
  assert.deepEqual(metrics.rework.map(item => item.reason), [retry.retryReason]);
  assert.deepEqual(metrics.usage.map(item => item.observation), [failed.observed.usage, null]);
  assert.equal(handoff.jobs.at(-1).executionId, 'agent2');
  assert.equal(handoff.blockers.length, 1);
  assert.match(handoff.nextAction, /reconciliar/i);
  assert.deepEqual(state, original);
  state.finished = '2026-01-01T00:00:12Z';
  assert.equal(summary(state).metrics.durationMs, 12000);
});

test('AC9.1 balance projects distinct runs and reports only real coverage', () => {
  assert.equal(typeof reporting.balance, 'function', 'balance must be exported');
  const from = '2026-02-01T00:00:00Z', to = '2026-02-01T00:00:10Z';
  const before = '2026-01-31T20:59:59.500-03:00', later = '2026-02-01T00:00:11Z';
  const retry = { taskId: 't', reentryId: 'r', reason: 'PRIVATE', executionId: 'PRIVATE' };
  const base = { target: 'z', source: 'log', observer: 'ops', kind: 'real', summary: { runId: 'id' } };
  const full = { ...base, opened: before, accepted: to, interventions: 0, defects: 1, incident: 'none',
    summary: { runId: 'id', started: before, finished: from, handoff: { jobs: ['PRIVATE'] },
      metrics: { usage: ['PRIVATE'], rework: [retry, retry, { ...retry, taskId: 'u' }] } } };
  const partial = { ...base, target: 'a', incident: { failed: to, restored: later },
    summary: { runId: 'id', started: from, metrics: { durationMs: 99, rework: [{ ...retry, reason: '' }] } } };
  const recovered = { ...base, summary: { runId: 'two', metrics: { rework: [] } },
    incident: { failed: from, restored: to } };
  const input = { from, to, records: [full, structuredClone(full), partial, recovered,
    { ...base, target: 'b' }, { ...full, target: 'c', kind: 'drill' }] };
  const original = structuredClone(input);
  const empty = { target: 'b', runId: 'id', source: 'log', observer: 'ops', deliveryMs: null,
    localMs: null, interventions: null, rework: null, defects: null, recoveryMs: null };
  const first = { ...empty, target: 'z', deliveryMs: 10500, localMs: 500, interventions: 0,
    rework: 2, defects: 1, recoveryMs: 'NA' };
  const once = { observed: 1, unknown: 3, na: 0, pending: 0 };
  const expected = { from, to,
    real: [first, { ...empty, target: 'a', recoveryMs: 'PENDING' },
      { ...empty, target: 'z', runId: 'two', rework: 0, recoveryMs: 10000 }, empty],
    drills: [{ ...first, target: 'c' }],
    coverage: { deliveryMs: once, localMs: once, interventions: once, defects: once,
      rework: { ...once, observed: 2, unknown: 2 }, recoveryMs: { observed: 1, unknown: 1, na: 1, pending: 1 } } };
  assert.deepEqual(reporting.balance(input), expected);
  assert.deepEqual(reporting.balance(input), expected);
  assert.deepEqual(input, original);
  for (const incident of [{ failed: from }, { failed: to, restored: null }]) {
    assert.equal(reporting.balance({ from, to, records: [{ ...base, incident }] }).real[0].recoveryMs, 'PENDING');
  }
  for (const change of [{ source: 'other' }, { kind: 'drill' }, { interventions: 1 }, { opened: from }]) {
    assert.throws(() => reporting.balance({ from, to, records: [full, { ...full, ...change }] }), JSON.stringify(change));
  }
  for (const change of [{ target: '../x' }, { source: 'x'.repeat(81) }, { observer: '_ops' },
    { summary: { runId: 'a b' } }, { kind: 'other' }, { interventions: '0' }, { interventions: -1 },
    { defects: 0 }, { accepted: to, defects: 0.5 }, { interventions: Number.MAX_SAFE_INTEGER + 1 },
    { opened: to, accepted: from }, { accepted: later }, { opened: '2026-01-31T00:00:00' },
    { opened: '2025-02-29T00:00:00Z' }, { summary: { runId: 'id', started: to, finished: from } },
    { incident: { failed: before } }, { incident: { failed: to, restored: from } }]) {
    assert.throws(() => reporting.balance({ from, to, records: [{ ...base, ...change }] }), JSON.stringify(change));
  }
  assert.throws(() => reporting.balance({ from, to, records: [] }));
  assert.throws(() => reporting.balance({ from: to, to: from, records: [base] }));
});

test('AC9.1 balance CLI reads one isolated input and redacts failures', t => {
  assert.equal(typeof reporting.balance, 'function', 'balance must be exported');
  const cwd = mkdtempSync(join(process.cwd(), 'balance-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL('../bin/factory.mjs', import.meta.url));
  const name = 'PRIVATE.json', file = join(cwd, name);
  const run = () => spawnSync(process.execPath, [cli, 'balance', name], { cwd, encoding: 'utf8' });
  const input = { from: '2026-01-01T00:00:00Z', to: '2026-01-01T00:00:01Z',
    records: [{ target: 'a', source: 'log', observer: 'ops', kind: 'real', summary: { runId: 'id', jobs: ['SECRET'] } }] };
  writeFileSync(file, JSON.stringify(input));
  const result = run();
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout), reporting.balance(input));
  assert.doesNotMatch(result.stdout + result.stderr, /SECRET/);
  assert.equal(readFileSync(file, 'utf8'), JSON.stringify(input));
  for (const invalid of ['SECRET', JSON.stringify({ ...input, from: 'SECRET' })]) {
    writeFileSync(file, invalid);
    const error = run();
    assert.equal(error.status, 1);
    const message = error.stdout + error.stderr;
    assert.ok(message.trim());
    assert.doesNotMatch(message, /PRIVATE|SECRET|balance-[a-z0-9]{6}/i);
    assert.equal(readFileSync(file, 'utf8'), invalid);
  }
  assert.deepEqual(readdirSync(cwd), [name]);
});

const retry = { taskId: 't', reentryId: 'r', reason: 'SECRET' };
const numericReason = { ...retry, reason: 42 };
const invalidRework = [
  [{ taskId: 't', reentryId: 'a' }, numericReason], [numericReason],
  [{ ...retry, taskId: false }], [{ ...retry, reentryId: [] }],
  [{ taskId: null, reason: {} }], [null], [[]], ['retry']
];
const partialRework = ['taskId', 'reentryId', 'reason'].flatMap(key =>
  [undefined, null, '', '  '].map(value => {
    const item = { ...retry };
    if (value === undefined) delete item[key];
    else item[key] = value;
    return [item];
  }));

function reworkInput(...lists) {
  return { from: '2026-01-01T00:00:00Z', to: '2026-01-01T00:00:01Z',
    records: lists.map((rework, i) => ({ target: 'a', source: 'log', observer: 'ops', kind: 'real',
      summary: { runId: 'run' + i, metrics: { rework } } })) };
}

test('AC9.1 balance API rejects invalid rework types even after partial data', () => {
  assert.equal(typeof reporting.balance, 'function', 'balance must be exported');
  for (const items of invalidRework) {
    assert.throws(() => reporting.balance(reworkInput(items)), JSON.stringify(items));
  }
  const report = reporting.balance(reworkInput(...partialRework));
  assert.deepEqual(report.real.map(row => row.rework), partialRework.map(() => null));
});

test('AC9.1 balance CLI rejects invalid rework types even after partial data', t => {
  assert.equal(typeof reporting.balance, 'function', 'balance must be exported');
  const cwd = mkdtempSync(join(process.cwd(), 'balance-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const cli = fileURLToPath(new URL('../bin/factory.mjs', import.meta.url));
  const run = input => {
    writeFileSync(join(cwd, 'PRIVATE.json'), JSON.stringify(input));
    return spawnSync(process.execPath, [cli, 'balance', 'PRIVATE.json'], { cwd, encoding: 'utf8' });
  };
  for (const items of invalidRework) {
    const result = run(reworkInput(items));
    assert.equal(result.status, 1, JSON.stringify(items));
    assert.ok((result.stdout + result.stderr).trim());
    assert.doesNotMatch(result.stdout + result.stderr, /PRIVATE|SECRET|balance-[a-z0-9]{6}/i);
  }
  const result = run(reworkInput(...partialRework));
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout).real.map(row => row.rework), partialRework.map(() => null));
});
