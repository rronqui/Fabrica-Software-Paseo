import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { align } from '../core/alignment.mjs';
import { initialize, reconcile } from '../core/dispatch.mjs';
import { acceptChange, begin, requestChange } from '../core/slice.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { integrate, promote, requestReview, requestValidation, status } from '../core/wave.mjs';

const gateNames = [
  'tests', 'traceability', 'spec_kit', 'coverage', 'lint', 'type_check',
  'build', 'security', 'contract', 'git_sanity',
];

const originalSource = 'export default 0;\n// historical-value-marker\n';

async function acceptedSlice(t, { legacy = false, capacity = 2, limit = 8 } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'factory-wave-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (name, contents) => writeFileSync(join(root, name), contents);
  write('value.mjs', originalSource);

  const runId = 'wave-example';
  const option = { provider: 'p', model: 'm', effort: 'low', mode: 'local', capabilities: ['read', 'write', 'test'] };
  let run = openRun(root, runId);
  const plan = {
    runId,
    capacity,
    limit,
    allowedProviders: [option.provider],
    options: [option],
    tests: ['value.test.mjs'],
    sources: ['value.mjs'],
    demand: { goal: 'Return one', criteria: ['The exported value is one'], risk: 'low', delivery: 'local' },
  };
  const baseSource = `.factory/runs/${runId}/base/value.mjs`;
  const copy = join(root, baseSource);
  let legacyMtime;
  if (legacy) {
    initialize(run, {
      ...plan, root, alignment: align(plan.demand), baseline: inventory(root), documents: [],
      tasks: [{ taskId: 'slice', cwd: root, dependencies: [], resources: [], writes: [...plan.tests, ...plan.sources] }],
    });
    mkdirSync(dirname(copy), { recursive: true });
    writeFileSync(copy, originalSource);
    const timestamp = new Date('2020-01-01T00:00:00Z');
    utimesSync(copy, timestamp, timestamp);
    legacyMtime = statSync(copy).mtimeMs;
    run = openRun(root, runId);
  } else {
    begin(run, root, plan);
  }
  const adapter = {
    catalog: async () => [{ ...option, efforts: [option.effort], available: true }],
    workspace: async () => ({ workspaceId: 'local-workspace', cwd: root }),
    start: async ({ assignmentId }) => ({ executionId: `instance-${assignmentId}`, cwd: root }),
    inspect: async (executionId) => {
      const job = run.read().value.jobs.find((entry) => entry.executionId === executionId);
      const phaseResult = ['RED', 'GREEN'].includes(job.phase) ? job.phase : 'PASS';
      const gates = Object.fromEntries(gateNames.map((gate) => [gate, { status: 'PASS', evidence: 'fixture' }]));
      return {
        executionId,
        cwd: root,
        state: 'completed',
        text: JSON.stringify({
          assignment: job.assignmentId,
          revision: job.revision,
          status: phaseResult,
          evidence: 'fixture',
          findings: [],
          ...(job.role === 'validator' ? { gates } : {}),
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
  assert.equal(acceptChange(run, 'RED', { reviewer: 'human-reviewer', reason: 'Covers the criterion' }).exitCode, 1);

  const green = await requestChange(run, adapter, 'GREEN');
  write('value.mjs', 'export default 1;\n');
  await reconcile(run, adapter, green.assignmentId);
  assert.equal(acceptChange(run, 'GREEN', { reason: 'No refactor needed for the single export' }).exitCode, 0);
  return { run, adapter, root, runId, write, baseSource, copy, legacyMtime };
}

test('a blocked reader can recheck missing evidence once without resetting the review', async t=>{
  const {run,adapter}=await acceptedSlice(t);
  integrate(run);
  const first=await requestReview(run,adapter,'technical');
  const inspect=adapter.inspect;
  adapter.inspect=async id=>{
    const observed=await inspect(id);
    const data=JSON.parse(observed.text);
    if (id===first.executionId) data.status='BLOCKED';
    return {...observed,text:JSON.stringify(data)};
  };
  await reconcile(run,adapter,first.assignmentId);
  const retry=()=>requestReview(run,adapter,'technical',undefined,'Baseline supplied');
  await assert.rejects(requestReview(run,adapter,'technical'));
  const start=adapter.start;
  adapter.start=async()=>{throw Error('rejected')};
  await assert.rejects(retry(),/rejected/);
  adapter.find=async()=>({absent:true,submissionClosed:true,proof:'rejected before start'});
  await reconcile(run,adapter,'Review-technical2');
  adapter.start=start;
  const next=await retry();
  assert.equal(next.reentryId,first.assignmentId);
  assert.equal(next.attempt,1);
  assert.match(next.instruction,/Baseline supplied/);
  await reconcile(run,adapter,next.assignmentId);
  await assert.rejects(retry());
  const other=await requestReview(run,adapter,'requirements');
  await reconcile(run,adapter,other.assignmentId);
  const validation=await requestValidation(run,adapter);
  await reconcile(run,adapter,validation.assignmentId);
  assert.equal(promote(run).status,'APPROVED');
  const snapshot=run.read().value;
  snapshot.jobs.find(j=>j.assignmentId===first.assignmentId).valid=false;
  assert.equal(status({read:()=>({value:snapshot})}).status,'STALE');
});

test('validation and promotion wait for the complete reconciled review set', async (t) => {
  const { run, adapter } = await acceptedSlice(t);
  integrate(run);

  const technical = await requestReview(run, adapter, 'technical','Dedicated reviewer unavailable');
  assert.equal(technical.role,'peer-reviewer');
  await reconcile(run, adapter, technical.assignmentId);
  await assert.rejects(requestValidation(run, adapter));

  const followup=await requestReview(run, adapter, 'requirements');
  assert.equal(followup.role,technical.role);
  await assert.rejects(requestValidation(run, adapter));
  assert.throws(() => promote(run));
});

test('the current revision can be promoted after independent review and validation, then becomes stale on change', async (t) => {
  const { adapter, root, runId, write, baseSource, copy, legacyMtime } =
    await acceptedSlice(t, { legacy: true, capacity: 1, limit: 5 });
  const run = openRun(root, runId);
  integrate(run);

  const start = adapter.start;
  const reviewPrompts = new Map();
  adapter.start = async request => {
    reviewPrompts.set(request.assignmentId, request.prompt.replaceAll('\\', '/'));
    return start(request);
  };
  const reviews = [];
  for (const axis of ['technical', 'requirements']) {
    const review = await requestReview(run, adapter, axis);
    reviews.push(review);
    await reconcile(run, adapter, review.assignmentId);
  }
  assert.ok(existsSync(copy), 'AC5.2: reopening must retain the original copy');
  assert.equal(readFileSync(copy, 'utf8'), originalSource);
  assert.equal(statSync(copy).mtimeMs, legacyMtime);
  assert.equal(existsSync(join(dirname(copy), 'value.test.mjs')), false);
  assert.equal(Object.hasOwn(run.read().value.baseline.files, 'value.test.mjs'), false);
  assert.deepEqual(
    reviews.filter(({ assignmentId }) => !reviewPrompts.get(assignmentId)?.includes(baseSource)).map(({ axis }) => axis),
    [],
    'AC5.1: both review prompts must locate the preserved original',
  );
  for (const { assignmentId, axis, instruction } of reviews) {
    const prompt = reviewPrompts.get(assignmentId);
    assert.match(instruction, /(?:aus[eê]n\w*|inexist\w*|arquivos? novos?)[\s\S]{0,100}value\.test\.mjs|value\.test\.mjs[\s\S]{0,100}(?:aus[eê]n\w*|inexist\w*|arquivos? novos?)/i);
    assert.match(instruction, /pessoalmente|leitura pessoal/i);
    assert.match(instruction, /\bevidence\b/);
    assert.match(instruction, /\barquivos?\b/i);
    assert.match(instruction, /(?:detalhe|trecho|comportamento)[^\r\n.]*exclusiv\w*/i);
    assert.match(instruction, /diferen[cç]a/i);
    assert.match(instruction, /candidata|revis[aã]o (?:local )?integrada/i);
    assert.ok(!prompt.includes('historical-value-marker'), `AC5.1: ${axis} prompt must leave discovery to the reader`);
  }

  const validation = await requestValidation(run, adapter);
  assert.throws(() => promote(run));
  await reconcile(run, adapter, validation.assignmentId);
  const result = promote(run);
  assert.equal(result.status, 'APPROVED');
  assert.equal(result.revision, inventory(root).digest);
  assert.equal(status(run).status, 'APPROVED');

  write('value.mjs', 'export default 2;\n');
  assert.equal(status(run).status, 'STALE');
  assert.throws(() => promote(run));
});

test('AC5.2/AC5.3 block review without sending or reserving when its base is invalid', async t => {
  for (const failure of ['missing', 'corrupt', 'removed during workspace lookup']) {
    await t.test(failure, async t => {
      const duringLookup = failure === 'removed during workspace lookup';
      const { run, adapter, copy } = await acceptedSlice(t, { legacy: duringLookup });
      integrate(run);
      const before = run.read();
      const corrupt = 'Different bytes in the preserved copy';
      let lookups = 0;
      let sends = 0;
      const workspace = adapter.workspace;
      const catalog = adapter.catalog;
      adapter.catalog = async (...args) => {
        lookups++;
        return catalog(...args);
      };
      adapter.workspace = async (...args) => {
        const result = await workspace(...args);
        if (duringLookup) rmSync(copy);
        return result;
      };
      const start = adapter.start;
      adapter.start = async request => {
        sends++;
        return start(request);
      };
      if (failure === 'missing') rmSync(copy, { force: true });
      if (failure === 'corrupt') {
        mkdirSync(dirname(copy), { recursive: true });
        writeFileSync(copy, corrupt);
      }

      const error = await requestReview(run, adapter, 'technical').then(() => null, error => error);
      const after = run.read();
      assert.deepEqual(
        { sends, reservations: after.value.jobs.length - before.value.jobs.length },
        { sends: 0, reservations: 0 },
        `AC5.3: ${failure} base must block before reservation and send`,
      );
      assert.ok(error instanceof Error);
      assert.match(error.message, /value\.mjs/);
      assert.equal(lookups, duringLookup ? 1 : 0);
      assert.deepEqual(after, before);
      assert.equal(existsSync(copy), failure === 'corrupt');
      if (failure === 'corrupt') assert.equal(readFileSync(copy, 'utf8'), corrupt);
    });
  }
});

test('a failed validation blocks promotion and may be repeated on the same revision with recorded cause',async t=>{
  const {run,adapter}=await acceptedSlice(t);
  integrate(run);
  const reviews=await Promise.all(['technical','requirements'].map(axis=>requestReview(run,adapter,axis)));
  for (const review of reviews) await reconcile(run,adapter,review.assignmentId);
  const first=await requestValidation(run,adapter);
  const inspect=adapter.inspect;
  adapter.inspect=async id=>{
    const observed=await inspect(id);
    const result=JSON.parse(observed.text);
    result.status='BLOCKED';
    result.gates.tests={status:'FAIL',origin:'TOOLING',evidence:'command not run'};
    return {...observed,text:JSON.stringify(result)};
  };
  await reconcile(run,adapter,first.assignmentId);
  assert.throws(()=>promote(run));
  assert.equal(status(run).status,'BLOCKED');
  await assert.rejects(requestValidation(run,adapter));
  adapter.inspect=inspect;
  const corrected=await requestValidation(run,adapter,'Run the missing check');
  assert.equal(corrected.attempt,1);
  assert.notEqual(corrected.executionId,first.executionId);
  await reconcile(run,adapter,corrected.assignmentId);
  assert.equal(promote(run).status,'APPROVED');
});

test('a task blocked at the reentry limit cannot advance to review',async t=>{
  const {run}=await acceptedSlice(t);
  const {value,version}=run.read();
  Object.assign(value.progress[0],{attempt:3,blocked:true});
  run.save(value,version);
  assert.equal(status(run).status,'BLOCKED');
  assert.throws(()=>integrate(run));
});
