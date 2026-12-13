import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import fs, { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openRun,inventory } from '../core/store.mjs';
import { answer,begin,requestChange,acceptChange } from '../core/slice.mjs';
import { dispatch, initialize, reconcile } from '../core/dispatch.mjs';
import { summary } from '../core/summary.mjs';
import { status } from '../core/wave.mjs';

const baseDir = (root, runId) => join(root, '.factory', 'runs', runId, 'base');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function example(t) {
  const root=mkdtempSync(join(tmpdir(),'slice-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const plan={runId:'one',capacity:2,limit:6,allowedProviders:['p'],
    options:[{provider:'p',model:'m',effort:'low',mode:'local',capabilities:['read','write','test']}],
    demand:{goal:'return 1',criteria:['value is one'],risk:'low',delivery:'local'},
    tests:['value.test.mjs'],sources:['value.mjs']};
  const put=(file,body)=>writeFileSync(join(root,file),body);
  put('value.mjs','export default 0');
  const run=openRun(root,plan.runId);
  const adapter={
    catalog:async()=>[{provider:'p',model:'m',efforts:['low'],available:true}],
    workspace:async()=>({workspaceId:'w',cwd:root}),
    start:async({assignmentId})=>({executionId:'id-'+assignmentId,cwd:root}),
    inspect:async executionId=>{
      const job=run.read().value.jobs.find(j=>j.executionId===executionId);
      return {executionId,cwd:root,state:'completed',text:JSON.stringify({assignment:job.assignmentId,
        revision:job.revision,status:['RED','GREEN'].includes(job.phase)?job.phase:'PASS',evidence:'fixture',findings:[]})};
    },parseResult:JSON.parse,
  };
  return {run,adapter,plan,put,root};
}

test('a local slice reproduces RED, requires test review, then freezes the test for GREEN',async t=>{
  const {run,adapter,plan,put,root}=example(t);
  begin(run,root,plan);
  await assert.rejects(requestChange(run,adapter,'GREEN'));
  const copy = join(baseDir(root, plan.runId), 'value.mjs');
  assert.ok(fs.existsSync(copy), 'AC5.1: original source must be captured before RED');
  assert.deepEqual(fs.readFileSync(copy), Buffer.from('export default 0'));
  assert.equal(Object.hasOwn(run.read().value.baseline.files, 'value.test.mjs'), false);
  assert.equal(fs.existsSync(join(baseDir(root, plan.runId), 'value.test.mjs')), false);
  const reopened = openRun(root, plan.runId);
  const red=await requestChange(reopened,adapter,'RED');
  put('value.test.mjs',"import test from 'node:test'; import assert from 'node:assert/strict'; import value from './value.mjs'; test('value is one',()=>assert.equal(value,1))");
  await reconcile(run,adapter,red.assignmentId);
  assert.throws(()=>acceptChange(run,'RED'));
  acceptChange(run,'RED',{reviewer:'independent',reason:'Checks the contract'});
  const green=await requestChange(run,adapter,'GREEN');
  put('value.mjs','export default 1');
  assert.ok(fs.existsSync(copy), 'AC5.2: reopening and editing the source must retain the base');
  assert.deepEqual(fs.readFileSync(copy), Buffer.from('export default 0'));
  assert.equal(fs.existsSync(join(baseDir(root, plan.runId), 'value.test.mjs')), false);
  await reconcile(run,adapter,green.assignmentId);
  const approved=inventory(root);
  put('value.test.mjs','');
  assert.throws(()=>acceptChange(run,'GREEN',{reason:'smallest solution'}));
  assert.equal(run.read().value.green,undefined);
  assert.notEqual(inventory(root).digest,approved.digest);
});


test('a rejected test is corrected on the observed revision in a new execution with one reentry',async t=>{
  const {run,adapter,plan,put,root}=example(t);
  begin(run,root,plan);
  const first=await requestChange(run,adapter,'RED');
  put('value.test.mjs','// missing criterion');
  await reconcile(run,adapter,first.assignmentId);
  const retry=await requestChange(run,adapter,'RED','Check the value');
  assert.notEqual(retry.executionId,first.executionId);
  assert.equal(retry.revision,inventory(root).digest);
  assert.equal(retry.attempt,1);
  assert.equal(retry.executionAttempt,2);
  assert.equal(run.read().value.jobs.length,2);
});

test('the assigned phase requires test capability and valid earlier evidence',async t=>{
  const first=example(t);
  first.plan.options[0].capabilities=['read','write'];
  begin(first.run,first.root,first.plan);
  await assert.rejects(requestChange(first.run,first.adapter,'RED'),/eligible/);
});
test('invalidation of the accepted RED blocks GREEN dispatch',async t=>{
  const {run,adapter,root,plan}=example(t);
  begin(run,root,plan);
  const {value,version}=run.read();
  value.red={assignmentId:'SliceRED',revision:value.baseline.digest,evidence:'previous result'};
  value.jobs.push({assignmentId:'SliceRED',state:'completed',phase:'RED',valid:false,error:'Conflicting terminal results'});
  run.save(value,version);
  await assert.rejects(requestChange(run,adapter,'GREEN'),/invalidated/i);
});
test('authorized partial edits survive failure and a definitively rejected retry consumes no second reentry',async t=>{
  const {run,adapter,root,plan,put}=example(t);
  begin(run,root,plan);
  const first=await requestChange(run,adapter,'RED');
  put('value.test.mjs','// partial');
  adapter.inspect=async executionId=>({state:'failed',executionId,cwd:root});
  const failed=await reconcile(run,adapter,first.assignmentId);
  assert.equal(failed.output,inventory(root).digest);
  const start=adapter.start;
  adapter.start=async()=>{throw Error('interrupted')};
  await assert.rejects(requestChange(run,adapter,'RED','Complete missing test'),/interrupted/);
  adapter.find=async()=>({absent:true,submissionClosed:true,proof:'rejected'});
  await reconcile(run,adapter,'SliceRED2');
  let prompt;
  adapter.start=async request=>{
    prompt=request.prompt;
    return start(request);
  };
  const replacement=await requestChange(run,adapter,'RED');
  assert.equal(replacement.attempt,1);
  assert.equal(replacement.executionAttempt,2);
  assert.match(prompt,/Corrija a tentativa anterior\. Complete missing test/);
});

test('the test author receives the resolved material question and answer',async t=>{
  const {run,adapter,root,plan}=example(t);
  const question='Which currency should the value use?';
  const decision='Use BRL for all values';
  plan.demand.questions=[question];
  let prompt;
  const start=adapter.start;
  adapter.start=async request=>{
    prompt=request.prompt;
    return start(request);
  };
  begin(run,root,plan);
  await assert.rejects(requestChange(run,adapter,'RED'),/aligned/);
  assert.equal(prompt,undefined);
  answer(run,[{question,answer:decision}]);
  await requestChange(run,adapter,'RED');
  assert.ok(prompt.includes(question));
  assert.ok(prompt.includes(decision));
});

test('the third correction blocks and preserves the diagnosis without another dispatch',async t=>{
  for (const limit of [3,6]) {
    await t.test(`send limit ${limit}`,async t=>{
      const {run,adapter,root,plan,put}=example(t);
      plan.limit=limit;
      begin(run,root,plan);
      const start=adapter.start;
      let sent=0;
      adapter.start=async request=>{
        sent++;
        return start(request);
      };
      for (let index=0;index<3;index++) {
        const job=await requestChange(run,adapter,'RED',index ? 'Correct the test' : undefined);
        put('value.test.mjs',[
          "import test from 'node:test'; import assert from 'node:assert/strict';",
          "import value from './value.mjs';",
          `test('value equals one (revision ${index})',()=>assert.equal(value,1));`,
        ].join('\n'));
        const result=await reconcile(run,adapter,job.assignmentId);
        assert.equal(result.valid,true);
      }

      const diagnosis='Final correction requires a broader acceptance assertion';
      await assert.rejects(requestChange(run,adapter,'RED',diagnosis),/BLOCKED/i);
      const {value}=run.read();
      assert.deepEqual([value.progress[0].attempt,value.progress[0].blocked],[3,true]);
      assert.equal(value.progress[0].reason,diagnosis);
      assert.equal(value.jobs.length,3);
      assert.equal(sent,3);
      assert.throws(()=>acceptChange(run,'RED',{reviewer:'independent',reason:'Old result'}),/BLOCKED/i);
    });
  }
});

test('full route fixes its source set before independent checks and invalidates a changed contract', async t=>{
  const {run,root,adapter,plan,put}=example(t);
  plan.demand.risk='high';
  plan.demand.delivery='git';
  plan.implementer='frontend-developer';
  plan.demand.decisions=[{question:'Which interface?',answer:'Keep numeric API version 1'}];
  plan.documents=['spec.md','plan.md','tasks.md','contracts/interface-contract.md','README.md'];
  fs.mkdirSync(join(root,'contracts'));
  const originals = {
    'value.mjs': Buffer.from('export default 0'),
    'value.test.mjs': Buffer.from('// Original test\r\n'),
    'contracts/interface-contract.md': Buffer.from('Versão zero\r\n'),
  };
  for (const [path, bytes] of Object.entries(originals)) put(path, bytes);
  put('out-of-scope.md', 'An unrelated file');
  const initial = inventory(root);
  begin(run,root,plan);
  const base = baseDir(root, plan.runId);
  const checkpoint = run.read();
  assert.equal(checkpoint.version, 1);
  assert.deepEqual(checkpoint.value.baseline, initial);
  assert.deepEqual(inventory(root), initial);
  for (const [path, bytes] of Object.entries(originals)) {
    const copy = join(base, path);
    assert.ok(fs.existsSync(copy), `AC5.1: ${path} must be captured before draft`);
    const captured = fs.readFileSync(copy);
    assert.deepEqual(captured, bytes);
    assert.equal(sha256(captured), checkpoint.value.baseline.files[path]);
  }
  assert.equal(fs.existsSync(join(base, 'out-of-scope.md')), false);
  assert.equal(fs.existsSync(join(base, 'spec.md')), false);
  const {prepare}=await import('../core/planning.mjs');
  await assert.rejects(requestChange(run,adapter,'RED'));
  const original=adapter.inspect;
  adapter.inspect=async id=>{
    const observed=await original(id);
    const result=JSON.parse(observed.text);
    result.status='COMPLETE';
    result.sources=plan.documents;
    return {...observed,text:JSON.stringify(result)};
  };
  const draft=await prepare(run,adapter,'draft');
  assert.deepEqual(draft.outputFields.sources,plan.documents);
  const docs=['AC1: the value is one','Preserve existing consumers','Verify AC1','value v1 returns one','Use value as a number'];
  plan.documents.forEach((path,index)=>put(path,docs[index]));
  const contractCopy = join(base, plan.documents[3]);
  assert.ok(fs.existsSync(contractCopy), 'AC5.2: draft must retain the original contract copy');
  assert.deepEqual(fs.readFileSync(contractCopy), originals[plan.documents[3]]);
  assert.equal(fs.existsSync(join(base, 'spec.md')), false);
  await reconcile(run,adapter,draft.assignmentId);
  const snapshot=run.read().value;
  assert.equal(summary(snapshot).handoff.blockers.length,0);
  snapshot.jobs[0].result.sources=['value.mjs'];
  assert.match(summary(snapshot).handoff.blockers.join(' '),/draft.*document/i);
  const checks=await Promise.all(['requirements','architecture'].map(step=>prepare(run,adapter,step)));
  for (const check of checks) {
    assert.match(check.instruction,/Keep numeric API version 1/);
    assert.match(check.instruction,/value is one/);
  }
  await reconcile(run,adapter,checks[0].assignmentId);
  await assert.rejects(requestChange(run,adapter,'RED'));
  await reconcile(run,adapter,checks[1].assignmentId);
  put(plan.documents[3],'value v2');
  await assert.rejects(requestChange(run,adapter,'RED'));
  put(plan.documents[3],'value v1 returns one');
  const red=await requestChange(run,adapter,'RED');
  assert.equal(red.revision,inventory(root).digest);
  assert.equal(red.role,'test-author');
  assert.match(red.instruction,/interface-contract/);
  assert.equal(run.read().value.implementer,'frontend-developer');
});

test('AC5.2 rejects an identical orphan copy before creating a checkpoint', async t => {
  const { run, adapter, root, plan } = example(t);
  const base = baseDir(root, plan.runId);
  const copy = join(base, 'value.mjs');
  const original = fs.readFileSync(join(root, 'value.mjs'));
  fs.mkdirSync(base, { recursive: true });
  writeFileSync(copy, original);
  const timestamp = new Date('2020-01-01T00:00:00Z');
  fs.utimesSync(copy, timestamp, timestamp);
  const mtime = fs.statSync(copy).mtimeMs;
  const initial = run.read();
  assert.equal(initial.version, 0);
  assert.equal(sha256(fs.readFileSync(copy)), inventory(root).files['value.mjs']);
  let sends = 0;
  adapter.start = async () => { sends++; };

  assert.throws(() => begin(run, root, plan), 'AC5.2: identical orphan copy must be refused');
  assert.deepEqual(run.read(), initial);
  assert.ok(fs.existsSync(copy), 'the preexisting orphan copy must survive rejection');
  assert.deepEqual(fs.readFileSync(copy), original);
  assert.equal(fs.statSync(copy).mtimeMs, mtime);
  await assert.rejects(requestChange(run, adapter, 'RED'));
  assert.equal(sends, 0);
  assert.deepEqual(run.read(), initial);
});

test('AC5.2 retains checkpoint 1 and the first copy when capture is interrupted', async t => {
  const { run, adapter, root, plan, put } = example(t);
  put('value.test.mjs', '// Original test');
  const expected = inventory(root);
  const base = baseDir(root, plan.runId);
  const copies = [...plan.tests, ...plan.sources].map(path => join(base, path));
  const openSync = fs.openSync;
  let firstCopy;
  let missingCopy;
  let checkpointBeforeCopy;
  fs.openSync = (file, flags, mode) => {
    const writing = typeof flags === 'number'
      ? flags & (fs.constants.O_WRONLY | fs.constants.O_RDWR)
      : /[wa+]/.test(flags);
    if (writing && copies.includes(file) && file !== firstCopy) {
      if (firstCopy) {
        missingCopy = file;
        throw Error('simulated base copy interruption');
      }
      checkpointBeforeCopy = run.read();
      firstCopy = file;
    }
    return openSync(file, flags, mode);
  };
  try {
    assert.throws(() => begin(run, root, plan), /simulated base copy interruption/,
      'AC5.2: begin must fail when the second original cannot be copied');
  } finally {
    fs.openSync = openSync;
  }

  const reopened = openRun(root, plan.runId);
  const retained = reopened.read();
  assert.equal(retained.version, 1);
  assert.deepEqual(retained, checkpointBeforeCopy);
  assert.equal(retained.value.runId, plan.runId);
  assert.deepEqual(retained.value.baseline, expected);
  assert.deepEqual(retained.value.tests, plan.tests);
  assert.deepEqual(retained.value.sources, plan.sources);
  assert.equal(retained.value.jobs.length, 0);
  assert.ok(firstCopy && fs.existsSync(firstCopy), 'the first copy must survive the interruption');
  const originalPath = [...plan.tests, ...plan.sources].find(path => join(base, path) === firstCopy);
  assert.equal(sha256(fs.readFileSync(firstCopy)), expected.files[originalPath]);
  assert.ok(missingCopy && !fs.existsSync(missingCopy), 'the failed copy must remain absent');
  assert.ok(status(reopened).status);
  assert.equal(summary(retained.value).runId, plan.runId);
  assert.throws(() => begin(reopened, root, plan));

  let sends = 0;
  adapter.start = async () => { sends++; };
  await assert.rejects(requestChange(reopened, adapter, 'RED'));
  assert.equal(sends, 0);
  assert.deepEqual(reopened.read(), retained);
  assert.ok(fs.existsSync(firstCopy), 'retry must retain the first original copy');
  assert.equal(sha256(fs.readFileSync(firstCopy)), expected.files[originalPath]);
  assert.equal(fs.existsSync(missingCopy), false);
});

test('AC5.2/AC5.3 reject case aliases before classifying absence or writing a copy', async t => {
  await t.test('target spelling is not an initial absence', t => {
    const { run, root, plan, put } = example(t);
    put('value.test.mjs', '// Original test');
    plan.tests = ['Value.test.mjs'];
    assert.equal(Object.hasOwn(inventory(root).files, plan.tests[0]), false);
    assert.throws(() => begin(run, root, plan), 'AC5.3: target case alias must be refused');
    assert.equal(run.read().version, 0);
    assert.equal(fs.existsSync(join(baseDir(root, plan.runId), 'value.mjs')), false);
  });

  await t.test('divergent prefixes are rejected even when the directory is absent', t => {
    const { run, root, plan } = example(t);
    plan.tests = ['Novo/valor.test.mjs'];
    plan.sources = ['novo/valor.mjs'];
    assert.equal(fs.readdirSync(root).some(name => name.toLowerCase() === 'novo'), false);
    assert.throws(() => begin(run, root, plan), 'AC5.3: divergent absent directory prefixes must be refused');
    assert.equal(run.read().version, 0);
    assert.equal(fs.existsSync(join(root, '.factory')), false);
  });

  await t.test('destination spelling is validated before writing', t => {
    const { run, root, plan } = example(t);
    const runDir = join(root, '.factory', 'runs', plan.runId);
    const alias = join(runDir, 'Base');
    fs.mkdirSync(alias, { recursive: true });
    assert.throws(() => begin(run, root, plan), 'AC5.3: destination case alias must be refused');
    assert.deepEqual(fs.readdirSync(alias), []);
    assert.equal(fs.readdirSync(runDir).includes('base'), false);
  });
});

test('AC5.3 rejects divergent absent prefixes when resuming a legacy 0.2.0 slice', async t => {
  const { initialize } = await import('../core/dispatch.mjs');
  const { align } = await import('../core/alignment.mjs');
  const { run, adapter, root, plan } = example(t);
  const tests = ['Novo/valor.test.mjs'];
  const sources = ['novo/valor.mjs'];
  const baseline = inventory(root);
  assert.equal(fs.readdirSync(root).some(name => name.toLowerCase() === 'novo'), false);
  for (const path of [...tests, ...sources]) {
    assert.equal(Object.hasOwn(baseline.files, path), false);
  }

  initialize(run, {
    ...plan, root, baseline, tests, sources, documents: [],
    alignment: align(plan.demand),
    tasks: [{ taskId: 'slice', cwd: root, dependencies: [], resources: [], writes: [...tests, ...sources] }],
  });

  const reopened = openRun(root, plan.runId);
  const before = reopened.read();
  assert.equal(before.version, 1);
  assert.equal(before.value.jobs.length, 0);
  assert.equal(fs.existsSync(baseDir(root, plan.runId)), false);
  const beforeStatus = status(reopened);
  const summaryTime = new Date(before.value.started);
  const beforeSummary = summary(before.value, summaryTime);
  const start = adapter.start;
  let sends = 0;
  adapter.start = async request => {
    sends++;
    return start(request);
  };

  await assert.rejects(requestChange(reopened, adapter, 'RED'), /conflicting path prefix/i,
    'AC5.3: legacy RED must reject divergent absent directory prefixes');
  const after = reopened.read();
  assert.equal(after.value.jobs.length, 0);
  assert.equal(sends, 0);
  assert.equal(after.version, before.version);
  assert.deepEqual(after, before);
  assert.deepEqual(status(reopened), beforeStatus);
  assert.deepEqual(summary(after.value, summaryTime), beforeSummary);
});

test('AC5.3 dispatches a generic read after reopening a plan with slice-like metadata', async t => {
  const {run, adapter, root, plan: fixture} = example(t);
  const {runId, capacity, limit, allowedProviders, options} = fixture;
  const plan = {
    runId, capacity, limit, allowedProviders, options,
    tasks: [{taskId: 'A', cwd: root, dependencies: [], resources: [], writes: []}],
    alignment: {}, tests: [], sources: [],
  };

  assert.doesNotThrow(() => initialize(run, plan), 'AC5.3: generic initialize must accept task.cwd alone');
  assert.equal(run.read().version, 1);

  const reopened = openRun(root, runId);
  const job = await dispatch(reopened, adapter, {
    taskId: 'A', assignmentId: 'GenericCheck', phase: 'CHECK', role: 'peer-reviewer',
    instruction: 'Read the current revision', writes: [], revision: inventory(root).digest,
  });
  assert.equal(job.executionId, 'id-GenericCheck');
  assert.equal(job.state, 'active');
});


test('AC5.3 reopens and dispatches a generic slice-named read without creating a base', async t => {
  const {run, adapter, root, plan: fixture} = example(t);
  const {runId, capacity, limit, allowedProviders, options, tests, sources} = fixture;
  const baseline = inventory(root);
  initialize(run, {
    runId, capacity, limit, allowedProviders, options, root, baseline,
    alignment: {}, tests, sources,
    tasks: [{taskId: 'slice', cwd: root, dependencies: [], resources: [], writes: []}],
  });
  const base = baseDir(root, runId);
  assert.equal(fs.existsSync(base), false);

  const reopened = openRun(root, runId);
  const dispatched = dispatch(reopened, adapter, {
    taskId: 'slice', assignmentId: 'GenericSliceCheck', phase: 'CHECK', role: 'peer-reviewer',
    instruction: 'Read the current revision', writes: [], revision: baseline.digest,
  });
  await assert.doesNotReject(() => dispatched,
    'AC5.3: a generic read task named slice must dispatch without a preserved base');
  const job = await dispatched;
  assert.equal(job.executionId, 'id-GenericSliceCheck');
  assert.equal(job.state, 'active');
  assert.equal(fs.existsSync(base), false);
});
