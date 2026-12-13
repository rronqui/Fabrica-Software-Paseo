import assert from 'node:assert/strict';
import { linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  advanceTaskAttempt,
  canReserve,
  integrationBlocked,
  nextExecutionAttempt,
  nextIntegrationAttempt,
  validatePlan,
} from '../core/scheduler.mjs';

function fixture(t) {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'factory-scheduler-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return {
    root,
    task: (taskId, fields = {}) => ({ taskId, cwd: root, dependencies: [], writes: [], resources: [], ...fields }),
  };
}

test('plan validation rejects duplicate IDs, missing dependencies and cycles', (t) => {
  const { task } = fixture(t);
  const plan = [task('A'), task('B', { dependencies: ['A'] })];
  const original = structuredClone(plan);
  assert.doesNotThrow(() => validatePlan(plan));
  assert.deepEqual(plan, original);
  assert.throws(() => validatePlan([task('A'), task('a')]), /duplicate/i);
  assert.throws(() => validatePlan([task('A', { dependencies: ['missing'] })]), /dependenc/i);
  assert.throws(() => validatePlan([task('A', { dependencies: ['A'] })]), /cycle/i);
  assert.throws(() => validatePlan([task('A', { dependencies: ['B'] }), task('B', { dependencies: ['A'] })]), /cycle/i);
});

test('only dependency-complete tasks within capacity get a reservation', (t) => {
  const { task } = fixture(t);
  const tasks = [task('prepare'), task('active'), task('ready', { dependencies: ['prepare'] })];
  const base = { tasks, taskId: 'ready', completed: [], active: ['active'], capacity: 2 };
  assert.equal(canReserve(base), false);
  assert.equal(canReserve({ ...base, completed: ['prepare'] }), true);
  assert.equal(canReserve({ ...base, completed: ['prepare'], capacity: 1 }), false);
  assert.equal(canReserve({ ...base, completed: ['prepare', 'ready'] }), false);
  assert.equal(canReserve({ ...base, completed: ['prepare'], active: ['ready'] }), false);
  assert.equal(canReserve({ ...base, completed: ['prepare'], active: ['unknown'] }), false);
  assert.equal(canReserve({ ...base, completed: ['prepare'], active: ['prepare'] }), false);
});

test('overlapping writes and common resources serialize while independent writes remain ready', (t) => {
  const { root, task } = fixture(t);
  const nested = path.join(root, 'out');
  const independent = path.join(root, 'another');
  mkdirSync(nested);
  mkdirSync(independent);
  const tasks = [
    task('active', { writes: ['out'], resources: ['test-database'] }),
    task('child', { cwd: nested, writes: ['data.json'] }),
    task('same', { writes: ['OUT'] }),
    task('resource', { cwd: independent, resources: ['TEST-DATABASE'] }),
    task('other', { cwd: independent, writes: ['out'] }),
    task('prefix', { writes: ['output'] }),
  ];
  validatePlan(tasks);
  const state = { tasks, active: ['active'], completed: [], capacity: 2 };
  for (const taskId of ['child', 'same', 'resource']) assert.equal(canReserve({ ...state, taskId }), false);
  for (const taskId of ['other', 'prefix']) assert.equal(canReserve({ ...state, taskId }), true);
  assert.equal(canReserve({ ...state, taskId: 'child', active: [], completed: ['active'] }), true);
});

test('plans reject redirected working directories and aliased or escaping write paths', (t) => {
  const { root, task } = fixture(t);
  const real = path.join(root, 'real');
  const alias = path.join(root, 'alias');
  mkdirSync(real);
  symlinkSync(real, alias, process.platform === 'win32' ? 'junction' : 'dir');
  writeFileSync(path.join(real, 'file'), 'content');
  linkSync(path.join(real, 'file'), path.join(root, 'hardlink'));
  assert.throws(() => validatePlan([task('A', { cwd: alias })]), /directory|alias/i);
  assert.throws(() => validatePlan([task('A', { cwd: 'relative' })]), /absolute/i);
  for (const write of ['../escape', 'real/../out', 'alias/file', 'hardlink', '.git/config', 'real/file/new', 'C:stream']) {
    assert.throws(() => validatePlan([task('A', { writes: [write] })]), /path|write/i);
  }
});

test('task reentries are counted once and the third requires an explicit decision', () => {
  let state = { attempt: 0, reentryIds: [] };
  for (const type of ['transition', 'reconnect', 'collect']) {
    state = advanceTaskAttempt(state, { type });
    assert.equal(state.attempt, 0);
  }
  for (const reentryId of ['review-findings', 'failing-test', 'retry']) {
    state = advanceTaskAttempt(state, { type: 'reenter', reentryId });
    assert.deepEqual(advanceTaskAttempt(state, { type: 'reenter', reentryId }), state);
    assert.deepEqual(advanceTaskAttempt(state, { type: 'reconnect' }), state);
  }
  assert.deepEqual(state, { attempt: 3, reentryIds: ['review-findings', 'failing-test', 'retry'], blocked: true });
  assert.deepEqual(advanceTaskAttempt(state, { type: 'reenter', reentryId: 'next' }), state);
  assert.deepEqual(advanceTaskAttempt({ attempt: 1 }, { type: 'collect' }), { attempt: 1, blocked: false, reentryIds: [] });
});

test('execution history and wave integration have separate limits', () => {
  const authorized = { terminal: true, retryAuthorized: true };
  assert.equal(nextExecutionAttempt(0), 1);
  assert.equal(nextExecutionAttempt(1, { terminal: true }), null);
  assert.equal(nextExecutionAttempt(1, { retryAuthorized: true }), null);
  assert.equal(nextExecutionAttempt(1, authorized), 2);
  assert.equal(nextExecutionAttempt(2, authorized), 3);
  assert.equal(nextExecutionAttempt(3, authorized), null);
  assert.equal(nextIntegrationAttempt(0), 1);
  assert.equal(nextIntegrationAttempt(2), 3);
  assert.equal(nextIntegrationAttempt(3), null);
  assert.equal(integrationBlocked(2, 'FAIL'), false);
  assert.equal(integrationBlocked(3, 'pending'), true);
  assert.equal(integrationBlocked(3, 'PASS'), false);
  assert.equal(integrationBlocked(3, 'FAIL'), true);
});
