import assert from 'node:assert/strict';
import test from 'node:test';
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
