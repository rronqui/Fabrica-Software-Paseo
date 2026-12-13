import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openRun, inventory } from '../core/store.mjs';
import { initialize, dispatch, reconcile } from '../core/dispatch.mjs';

function fixture(t, plan = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'dispatch-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const run = openRun(cwd, 'r1');
  const option = {provider:'p',model:'m',mode:'read',effort:'low',capabilities:['read']};
  const task = {taskId:'A',cwd,dependencies:[],writes:[],resources:[]};
  const request = {taskId:'A',assignmentId:'R',phase:'CHECK',role:'peer-reviewer',instruction:'Read',writes:[],revision:inventory(cwd).digest};
  const handle = {executionId:'e1',cwd};
  const adapter = {
    catalog: async () => [{...option,available:true,efforts:['low']}],
    workspace: async () => ({workspaceId:'w',cwd}),
    start: async () => {
      assert.equal(run.read().value.jobs[0].state, 'intent');
      throw Error('transport interrupted');
    },
    find: async () => null,
    inspect: async () => ({...handle,...option,state:'active'}),
    parseResult: JSON.parse,
  };
  initialize(run,{...plan,runId:'r1',tasks:[task],capacity:1,limit:2,allowedProviders:['p'],options:[option]});
  return {run,request,adapter,handle};
}

test('lost response holds reservation, resumes and collects a single matching result after restart',async t=>{
  const {run,request,adapter,handle}=fixture(t);
  await assert.rejects(dispatch(run,adapter,request),/interrupt/);
  assert.equal((await reconcile(run,adapter,'R')).state,'unknown');
  await assert.rejects(dispatch(run,adapter,{...request,assignmentId:'another'}));
  adapter.find=async()=>handle;
  assert.equal((await reconcile(run,adapter,'R')).state,'active');
  const fresh=openRun(handle.cwd,'r1');
  const result={assignment:'R',revision:request.revision,status:'PASS',evidence:'ok'};
  const active=await adapter.inspect();
  adapter.inspect=async()=>({...active,state:'completed',text:JSON.stringify(result)});
  const job=await reconcile(fresh,adapter,'R');
  assert.deepEqual(job.result,result);
  assert.equal(job.attempt,0);
  const {version,value}=fresh.read();
  assert.deepEqual(value.completed,[]);
  assert.deepEqual(await reconcile(fresh,adapter,'R'),job);
  assert.equal(fresh.read().version,version);
  assert.equal(value.jobs.length,1);
});

test('only verified absence releases an uncertain reservation for a new submission',async t=>{
  const {run,request,adapter,handle}=fixture(t);
  await assert.rejects(dispatch(run,adapter,request),/interrupt/);
  adapter.find=async()=>({absent:true,submissionClosed:true,proof:'submission definitively rejected'});
  assert.equal((await reconcile(run,adapter,'R')).state,'absent');
  adapter.start=async()=>handle;
  const next=await dispatch(run,adapter,{...request,assignmentId:'R2'});
  assert.equal(next.executionId,handle.executionId);
  assert.equal(next.attempt,0);
});

test('a partition can pass through normal phases without a correction attempt',async t=>{
  const {run,request,adapter,handle}=fixture(t);
  adapter.start=async()=>handle;
  const first={...request,partition:'one'};
  await dispatch(run,adapter,first);
  const active=await adapter.inspect();
  adapter.inspect=async()=>({...active,state:'completed',text:JSON.stringify({assignment:'R',revision:first.revision,status:'PASS',evidence:'ok'})});
  await reconcile(run,adapter,'R');
  adapter.start=async()=>({...handle,executionId:'e2'});
  const next=await dispatch(run,adapter,{...first,phase:'FOLLOWUP',assignmentId:'other'});
  assert.equal(next.attempt,0);
  assert.equal(next.executionAttempt,1);
});

test('two concurrent collectors cannot silently accept contradictory terminal results',async t=>{
  const {run,request,adapter,handle}=fixture(t);
  adapter.start=async()=>handle;
  await dispatch(run,adapter,request);
  const active=await adapter.inspect();
  const pending=['PASS','BLOCKED'];
  adapter.inspect=async()=>({...active,state:'completed',text:JSON.stringify({assignment:'R',revision:request.revision,status:pending.shift(),evidence:'observed'})});
  await Promise.all([reconcile(run,adapter,'R'),reconcile(run,adapter,'R')]);
  const [job]=run.read().value.jobs;
  assert.equal(job.valid,false);
  assert.match(job.error,/conflict/i);
});

test('an identity recovered by label survives a subsequent inspection timeout',async t=>{
  const {run,request,adapter,handle}=fixture(t);
  await assert.rejects(dispatch(run,adapter,request));
  adapter.find=async()=>handle;
  adapter.inspect=async()=>{throw Error('timeout')};
  await reconcile(run,adapter,'R').catch(()=>{});
  const [job]=run.read().value.jobs;
  assert.equal(job.state,'unknown');
  assert.equal(job.executionId,handle.executionId);
});

test('an empty snapshot cannot release a reservation while start is in flight',async t=>{
  const {run,request,adapter,handle}=fixture(t);
  let release,ready;
  const started=new Promise(resolve=>{ready=resolve});
  adapter.start=()=>new Promise(resolve=>{release=resolve;ready()});
  const submitting=dispatch(run,adapter,request);
  await started;
  adapter.find=async()=>({absent:true,proof:'no record at lookup time'});
  const observation=await reconcile(run,adapter,'R');
  release(handle);
  const attached=await submitting;
  assert.equal(observation.state,'unknown');
  assert.equal(attached.state,'active');
});

test('application dispatch cannot authorize an implicit host operation',async t=>{
  const {run,adapter,request}=fixture(t);
  let called=false;
  adapter.workspace=async()=>{called=true;throw Error('unexpected workspace')};
  await assert.rejects(dispatch(run,adapter,{...request,role:'host-operator'}),/host/i);
  assert.equal(called,false);
  assert.equal(run.read().value.jobs.length,0);
});

test('AC-015 dispatch embeds applicable package guidance without consulting the target',async t=>{
  async function promptFor(role,plan,axis) {
    const {run,request,adapter,handle}=fixture(t,plan);
    let sent;
    adapter.start=async ({prompt})=>{sent=prompt;return handle};
    await dispatch(run,adapter,{...request,role,...(axis?{axis}:{})});
    return sent;
  }
  const attached=(prompt,path)=>prompt.includes(readFileSync(new URL('../'+path+'.md',import.meta.url),'utf8'));
  const ui='deep-review/references/accessibility';
  const react='tdd-orchestrator/references/react-next';
  const postgres='tdd-orchestrator/references/postgresql';
  const frontend=await promptFor('frontend-developer');
  assert.ok(attached(frontend,'tdd-orchestrator/references/frontend-design') && attached(frontend,ui));
  assert.ok(!attached(frontend,react) && !attached(frontend,postgres));
  const plan={implementer:'frontend-developer',specialties:['react-next'],alignment:{risk:'high'}};
  const review=await promptFor('deep-reviewer',plan,'technical');
  assert.ok(attached(review,react) && attached(review,ui) && !attached(review,postgres));
  assert.ok(attached(review,'deep-review/references/application-security'));
  const backend=await promptFor('backend-developer',{specialties:['postgresql']});
  assert.ok(attached(backend,postgres) && !attached(backend,ui));
  const reader=await promptFor('requirements-reader',{specialties:['postgresql']});
  assert.ok(attached(reader,'alignment/references/comprehension-review') && !attached(reader,postgres));
  assert.throws(()=>fixture(t,{specialties:['../agents/host-operator']}),/specialt/i);
});
