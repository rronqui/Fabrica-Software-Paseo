import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { reconcile } from '../core/dispatch.mjs';
import { prepare } from '../core/planning.mjs';
import { acceptChange, begin, requestChange } from '../core/slice.mjs';
import { openRun } from '../core/store.mjs';
import { integrate, promote, requestReview, requestValidation, status } from '../core/wave.mjs';

const gateNames = [
  'tests', 'traceability', 'spec_kit', 'coverage', 'lint', 'type_check',
  'build', 'security', 'contract', 'git_sanity',
];

function makePlan(overrides = {}) {
  const option = { provider: 'p', model: 'm', effort: 'low', mode: 'local', capabilities: ['read', 'write', 'test'] };
  return {
    runId: 'antiloop-1',
    capacity: 2,
    limit: 10,
    allowedProviders: [option.provider],
    options: [option],
    tests: ['value.test.mjs'],
    sources: ['value.mjs'],
    demand: { goal: 'Return one', criteria: ['The exported value is one'], risk: 'low', delivery: 'local' },
    ...overrides,
  };
}

async function integratedSlice(t, planOverrides = {}, reviewResultFactory = () => ({ status: 'PASS', findings: [] })) {
  const root = mkdtempSync(join(tmpdir(), 'antiloop-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (name, contents) => writeFileSync(join(root, name), contents);
  write('value.mjs', 'export default 0;\n');
  const plan = makePlan(planOverrides);
  const run = openRun(root, plan.runId);
  begin(run, root, plan);
  const prompts = new Map();
  const adapter = {
    catalog: async () => [{ ...plan.options[0], efforts: [plan.options[0].effort], available: true }],
    workspace: async () => ({ workspaceId: 'local-workspace', cwd: root }),
    start: async (req) => {
      prompts.set(req.assignmentId, req.prompt);
      return { executionId: `exec-${req.assignmentId}`, cwd: root };
    },
    inspect: async (executionId) => {
      const job = run.read().value.jobs.find(j => j.executionId === executionId);
      const gates = Object.fromEntries(gateNames.map(g => [g, { status: 'PASS', evidence: 'ok' }]));
      const extra = job.phase === 'REVIEW'
        ? reviewResultFactory(job)
        : job.phase === 'VALIDATE'
          ? { status: 'PASS', gates }
          : { status: job.phase };
      return {
        executionId,
        cwd: root,
        state: 'completed',
        text: JSON.stringify({
          assignment: job.assignmentId,
          revision: job.revision,
          evidence: 'fixture verified',
          findings: [],
          ...extra,
        }),
      };
    },
    parseResult: JSON.parse,
  };

  const red = await requestChange(run, adapter, 'RED');
  write('value.test.mjs', [
    "import test from 'node:test';",
    "import assert from 'node:assert/strict';",
    "import value from './value.mjs';",
    "test('the exported value is one', () => assert.equal(value, 1));",
    '',
  ].join('\n'));
  await reconcile(run, adapter, red.assignmentId);
  acceptChange(run, 'RED', { reviewer: 'rev-red', reason: 'Covers criterion' });

  const green = await requestChange(run, adapter, 'GREEN');
  write('value.mjs', 'export default 1;\n');
  await reconcile(run, adapter, green.assignmentId);
  acceptChange(run, 'GREEN', { reason: 'Minimal implementation' });
  integrate(run);
  return { run, adapter, root, prompts };
}

const p2Finding = {
  title: 'Prefer clearer helper name',
  body: 'Minor readability suggestion without behavior impact.',
  file_path: 'value.mjs',
  line_start: 1,
  line_end: 1,
  priority: 2,
  confidence: 0.85,
};

const p1Finding = {
  title: 'Missing boundary check',
  body: 'Reproducible failure on edge input.',
  file_path: 'value.mjs',
  line_start: 1,
  line_end: 1,
  priority: 1,
  confidence: 0.95,
};

test('AC1: review prompt instructs PASS for P2/P3-only findings and flags BLOCKED+P2/P3 protocol violation fail-closed', async t => {
  const okRun = await integratedSlice(t, {}, job => ({
    status: 'PASS',
    findings: job.axis === 'technical' ? [p2Finding] : [],
  }));
  const tech = await requestReview(okRun.run, okRun.adapter, 'technical');
  assert.match(tech.instruction, /P2\/P3[\s\S]*PASS|PASS[\s\S]*P2\/P3/i);
  assert.match(tech.instruction, /P0\/P1[\s\S]*BLOCKED|BLOCKED[\s\S]*P0\/P1/i);
  await reconcile(okRun.run, okRun.adapter, tech.assignmentId);
  const req = await requestReview(okRun.run, okRun.adapter, 'requirements');
  await reconcile(okRun.run, okRun.adapter, req.assignmentId);
  const val = await requestValidation(okRun.run, okRun.adapter);
  await reconcile(okRun.run, okRun.adapter, val.assignmentId);
  const decision = promote(okRun.run);
  assert.equal(decision.status, 'APPROVED');
  assert.deepEqual(decision.findings, [p2Finding]);

  const badRun = await integratedSlice(t, {}, job => ({
    status: job.axis === 'technical' ? 'BLOCKED' : 'PASS',
    findings: job.axis === 'technical' ? [p2Finding] : [],
  }));
  const badTech = await requestReview(badRun.run, badRun.adapter, 'technical');
  await reconcile(badRun.run, badRun.adapter, badTech.assignmentId);
  const okReq = await requestReview(badRun.run, badRun.adapter, 'requirements');
  await reconcile(badRun.run, badRun.adapter, okReq.assignmentId);
  await assert.rejects(requestValidation(badRun.run, badRun.adapter), /protocol|P2\/P3/i);
  assert.throws(() => promote(badRun.run), /protocol|P2\/P3/i);
  const current = status(badRun.run);
  assert.equal(current.status, 'BLOCKED');
  assert.match(current.reason, /protocol|P2\/P3/i);
});

test('AC2: mechanical 2-round review cap blocks round 3 without override and reports cap reached on round 2 P0/P1 block', async t => {
  const root = mkdtempSync(join(tmpdir(), 'antiloop-round-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'value.mjs'), 'export default 0;\n');

  for (const invalid of [
    { reviewRound: 0 },
    { reviewRound: -1 },
    { reviewRound: '2' },
    { maxReviewRounds: 0 },
    { maxReviewRounds: 1.5 },
    { reviewRound: 2 }, // missing parentRunId for followup round
  ]) {
    const runId = 'invalid-' + Math.random().toString(36).slice(2, 7);
    const run = openRun(root, runId);
    assert.throws(() => begin(run, root, makePlan({ runId, ...invalid })), /round|parent/i);
    assert.equal(run.read().version, 0);
  }

  // Round 3 without override blocks before writing checkpoint or base copies
  const blockedRun = openRun(root, 'round-3-blocked');
  assert.throws(
    () => begin(blockedRun, root, makePlan({ runId: 'round-3-blocked', reviewRound: 3, parentRunId: 'round-2' })),
    /BLOCKED.*review round limit/i,
  );
  assert.equal(blockedRun.read().version, 0);
  assert.equal(existsSync(join(root, '.factory', 'runs', 'round-3-blocked', 'base')), false);

  // Explicit override allows round 3 and records justification
  const overrideRun = openRun(root, 'round-3-override');
  const saved = begin(overrideRun, root, makePlan({
    runId: 'round-3-override',
    reviewRound: 3,
    parentRunId: 'round-2',
    roundOverrideReason: 'Product authorized architectural replan',
  }));
  assert.equal(saved.value.reviewRound, 3);
  assert.equal(saved.value.maxReviewRounds, 2);
  assert.equal(saved.value.parentRunId, 'round-2');
  assert.equal(saved.value.roundOverrideReason, 'Product authorized architectural replan');

  // Round 2 blocked by real P1 surfaces review round limit reached in status()
  const round2 = await integratedSlice(
    t,
    { runId: 'round-2', reviewRound: 2, parentRunId: 'round-1' },
    job => ({
      status: job.axis === 'technical' ? 'BLOCKED' : 'PASS',
      findings: job.axis === 'technical' ? [p1Finding] : [],
    }),
  );
  const tech = await requestReview(round2.run, round2.adapter, 'technical');
  await reconcile(round2.run, round2.adapter, tech.assignmentId);
  const req = await requestReview(round2.run, round2.adapter, 'requirements');
  await reconcile(round2.run, round2.adapter, req.assignmentId);
  const state = status(round2.run);
  assert.equal(state.status, 'BLOCKED');
  assert.match(state.reason, /review round limit/i);
  assert.equal(state.reviewRound, 2);
  assert.equal(state.maxReviewRounds, 2);
});

test('AC3: high-risk SDD planning requires threat-model boundary and attaches security reference to draft/architecture', async t => {
  const root = mkdtempSync(join(tmpdir(), 'antiloop-sdd-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'value.mjs'), 'export default 0;\n');
  const docs = ['spec.md', 'plan.md', 'tasks.md', 'contracts/interface-contract.md', 'README.md'];
  const plan = makePlan({
    runId: 'high-risk-sdd',
    documents: docs,
    demand: { goal: 'Secure flow', criteria: ['Reject tampered input'], risk: 'high', delivery: 'git' },
  });
  const run = openRun(root, plan.runId);
  begin(run, root, plan);
  const prompts = new Map();
  const adapter = {
    catalog: async () => [{ ...plan.options[0], efforts: [plan.options[0].effort], available: true }],
    workspace: async () => ({ workspaceId: 'local-workspace', cwd: root }),
    start: async (req) => {
      prompts.set(req.assignmentId, req.prompt);
      return { executionId: `exec-${req.assignmentId}`, cwd: root };
    },
    inspect: async (executionId) => {
      const job = run.read().value.jobs.find(j => j.executionId === executionId);
      return {
        executionId,
        cwd: root,
        state: 'completed',
        text: JSON.stringify({
          assignment: job.assignmentId,
          revision: job.revision,
          status: 'COMPLETE',
          evidence: 'covered all five documents and threat boundary',
          sources: docs,
        }),
      };
    },
    parseResult: JSON.parse,
  };

  const draft = await prepare(run, adapter, 'draft');
  assert.match(draft.instruction, /amea[cç]as|threat/i);
  assert.match(prompts.get('draft'), /application-security|seguran[cç]a/i);
  for (const doc of docs) {
    const full = join(root, doc);
    if (doc.includes('/')) {
      const { mkdirSync } = await import('node:fs');
      mkdirSync(join(root, 'contracts'), { recursive: true });
    }
    writeFileSync(full, '# ' + doc + '\n');
  }
  await reconcile(run, adapter, 'draft');

  const arch = await prepare(run, adapter, 'architecture');
  assert.match(arch.instruction, /amea[cç]as|threat/i);
  assert.match(prompts.get('architecture'), /application-security|seguran[cç]a/i);
  await reconcile(run, adapter, 'architecture');

  const req = await prepare(run, adapter, 'requirements');
  assert.match(req.instruction, /amea[cç]as|threat/i);
});
