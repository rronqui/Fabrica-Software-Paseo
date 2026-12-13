import assert from 'node:assert/strict';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { importProgress } from '../core/legacy.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { GATES } from '../tdd-orchestrator/lib/state.mjs';

function fixture(schemaVersion) {
  const revision = 'original-head';
  const ac = 'AC-001';
  const spec = './specs/specs001-fixture';
  const task = {
    id: 'T001', title: 'existing behavior', phase: 'DONE', attempt: 0,
    allowed_write_globs: ['source.mjs'], acceptance_criteria: [ac], implemented_by: 'existing-code', reviewed_by: 'peer-reviewer',
    review: { status: 'APPROVED', agent: 'peer-reviewer', independent: true, revision, evidence: 'historical task review' },
    red: {
      status: 'PASS', failing_tests: [], failure_reason_expected: false, criteria_to_tests: { [ac]: ['source.test.mjs::behavior'] },
      revision_delta: { ac: '', test: '', evidence: '' }, revision_baseline_tests: {},
    },
    green: { status: 'SKIPPED', reason_if_skipped: 'already implemented', changed_files: [], tooling_evidence: '', tooling_suite_evidence: '' },
    refactor: { status: 'SKIPPED', reason_if_skipped: 'no changes' }, doc_impact: 'none',
    gates: Object.fromEntries(GATES.map(gate => [gate, 'PASS'])),
    gate_origins: Object.fromEntries(GATES.map(gate => [gate, ''])),
    gate_evidence: Object.fromEntries(GATES.map(gate => [gate, gate === 'spec_kit' ? 'spec.md plan.md tasks.md interface-contract.md' : 'historical gate proof'])),
    blockers: [], evidence: 'historical task evidence',
  };
  return {
    schema_version: schemaVersion, run_id: 'historical-run', task_source: 'test fixture', updated_at: '2026-11-08T00:00:00Z',
    repo: { branch_start: 'main', branch_work: 'fixture', merge_target: 'main', delivery: 'internal', merge_status: '', pr_url: '', head_start: revision, head_current: revision, dirty_at_start: false },
    baseline: { status: 'PASS', tests: 'PASS', tests_evidence: 'historical tests', build: 'PASS', build_evidence: 'historical build', override_approved: false, known_failures: [] },
    spec_kit: { spec: `${spec}/spec.md`, plan: `${spec}/plan.md`, tasks: `${spec}/tasks.md`, status: 'WRITTEN', written_at: '2026-11-08T00:00:00Z', mode: 'created' },
    contract: { file: `${spec}/contracts/interface-contract.md`, version: '1.0.0', status: 'APPROVED', na_reason: '' },
    acceptance_criteria: [{ id: ac, desc: 'historical criterion', source: `${spec}/spec.md#${ac}`, tasks: [task.id], status: 'VALIDATED' }],
    waves: [{ wave: 1, status: schemaVersion === '2.3' ? 'integrating' : 'completed', integration: { status: 'PASS', attempt: 1, evidence: 'historical successful integration' }, tasks: [task] }],
  };
}

function project(t) {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'factory-legacy-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(path.join(root, 'source.mjs'), 'export const value = 1;');
  return root;
}

test('imports supported JSON schemas and reopens only the wave proof missing from historical completion', (t) => {
  const root = project(t);
  const before = inventory(root);
  for (const version of ['2.1', '2.2', '2.3']) {
    const runId = `import-${version}`;
    const input = JSON.parse(JSON.stringify(fixture(version)));
    const original = structuredClone(input);
    const handoff = importProgress(openRun(root, runId), root, runId, input);
    assert.equal(handoff.kind, 'legacy-handoff');
    assert.equal(handoff.runId, runId);
    assert.equal(handoff.sourceSchema, version);
    assert.equal(handoff.revision, before.digest);
    assert.equal(handoff.progress.schema_version, '2.3');
    assert.equal(handoff.progress.run_id, 'historical-run');
    const [wave] = handoff.progress.waves;
    assert.equal(wave.status, 'integrating');
    assert.deepEqual(wave.integration, original.waves[0].integration);
    assert.deepEqual(wave.tasks[0].review, original.waves[0].tasks[0].review);
    assert.deepEqual(wave.tasks[0].red.criteria_to_tests, original.waves[0].tasks[0].red.criteria_to_tests);
    assert.deepEqual(wave.tasks[0].gate_evidence, original.waves[0].tasks[0].gate_evidence);
    assert.deepEqual(input, original);
    assert.deepEqual(openRun(root, runId).read(), { version: 1, value: handoff });
  }
  assert.deepEqual(inventory(root), before);
});

test('rejects an invalid legacy input and preserves an already initialized run', (t) => {
  const root = project(t);
  const run = openRun(root, 'target');
  const invalid = fixture('2.3');
  invalid.waves[0].status = 'completed';
  assert.throws(() => importProgress(run, root, 'target', invalid), /legacy.*progress/i);
  assert.throws(() => importProgress(run, root, 'target', fixture('2.4')), /legacy.*progress/i);
  assert.deepEqual(run.read(), { version: 0, value: null });
  const existing = run.save({ kind: 'local' }, 0);
  assert.throws(() => importProgress(run, root, 'target', fixture('2.2')), /stale/i);
  assert.deepEqual(run.read(), existing);
});
