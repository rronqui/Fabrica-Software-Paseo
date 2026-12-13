import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openRun,inventory } from '../core/store.mjs';
import { answer,begin,requestChange,acceptChange } from '../core/slice.mjs';
import { reconcile } from '../core/dispatch.mjs';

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
  const red=await requestChange(run,adapter,'RED');
  put('value.test.mjs',"import test from 'node:test'; import assert from 'node:assert/strict'; import value from './value.mjs'; test('value is one',()=>assert.equal(value,1))");
  await reconcile(run,adapter,red.assignmentId);
  assert.throws(()=>acceptChange(run,'RED'));
  acceptChange(run,'RED',{reviewer:'independent',reason:'Checks the contract'});
  const green=await requestChange(run,adapter,'GREEN');
  put('value.mjs','export default 1');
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
  const {mkdirSync}=await import('node:fs');
  mkdirSync(join(root,'contracts'));
  begin(run,root,plan);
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
  await reconcile(run,adapter,draft.assignmentId);
  const {summary}=await import('../core/summary.mjs');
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
