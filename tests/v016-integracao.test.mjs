import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,put} from './v011-config.test.mjs';
import * as registration from '../core/registration.mjs';
import {projectMonitor} from '../core/monitor.mjs';
import {readMonitorRun} from '../core/monitor-reader.mjs';
import {takeProgress} from '../core/factory-run.mjs';

function realFixture(t) {
  const f=fixture(t);
  Object.assign(f.plan.routing,{kind:'real',dataClass:'internal'});
  for(const target of f.config.targets) target.allowedData=['internal'];
  f.env.FABRICA_ROUTING_DATA_CLASS='internal';
  put(f.configFile,f.config);
  f.mock.observeReservation=f.runId;
  f.begin();
  return f;
}

test('P02 · tentativa de acompanhamento da reserva confirmada precede o despacho', t => {
  const f=realFixture(t);
  f.wave('next');
  const calls=f.calls();
  const start=calls.findIndex(c=>c.op==='run');
  assert.ok(start>0);
  assert.ok(calls[start].generation>1);
  assert.equal(calls.slice(0,start).findLast(c=>c.op==='plugin')?.generation,calls[start].generation);
  assert.equal(calls[start].locked,true);
  assert.equal(calls.slice(0,start).findLast(c=>c.op==='plugin').locked,false);
});

test('C26 · begin repetido não anuncia um checkpoint preexistente', t => {
  const f=realFixture(t), index=f.calls().length;
  const out=f.run('begin',f.planFile);
  assert.equal(out.code,1);
  assert.match(out.stderr,/ROUTING_RESERVATION_CONFLICT/);
  assert.equal(f.calls().slice(index).filter(c=>c.op==='plugin').length,0);
  assert.equal(out.body?.tracking,undefined);
});

test('C18 · restrição antes do despacho registra veto comprovado sem inventar tentativa', t => {
  const f=realFixture(t);
  f.config.restrictions.capacity=4;
  put(f.configFile,f.config);
  f.wave('next','ROUTING_LIVE_VETO');
  const state=f.state();
  assert.equal(state.jobs.length,0);
  assert.equal(state.liveVeto?.generation,state.generation);
  assert.ok(['limit','capacity','policy'].includes(state.liveVeto.reason));
});

test('C18 · retomada automática registra o veto anterior à primeira onda', t => {
  const f=fixture(t);
  f.config.autonomy='advance';
  put(f.configFile,f.config);
  f.begin();
  f.config.restrictions.limit=18;
  put(f.configFile,f.config);
  const out=f.run('resume');
  assert.equal(out.body?.error,'ROUTING_LIVE_VETO');
  const state=f.state();
  assert.equal(state.jobs.length,0);
  assert.deepEqual(state.liveVeto,{generation:state.generation,reason:'limit'});
  assert.equal(out.body.result.generation,state.generation);
});

test('C26 · perda da confirmação do despacho individual publica a última geração sem repeti-lo', t => {
  const f=realFixture(t);
  const revoked=structuredClone(f.config);
  revoked.restrictions.allowedTargets=['alto'];
  f.mock.revokeOnIntent=revoked;
  f.wave('next','ROUTING_LIVE_VETO');
  delete f.mock.revokeOnIntent;
  put(f.configFile,f.config);
  f.mock.lost=true;
  const out=f.run('retry-absent',f.state().jobs.at(-1).assignmentId);
  assert.equal(out.code,1);
  assert.match(out.stderr,/ROUTING_START_UNCONFIRMED/);
  assert.equal(f.starts().length,1);
  assert.equal(f.state().jobs.at(-1).state,'unknown');
  assert.equal(f.calls().findLast(c=>c.op==='plugin').generation,f.state().generation);
  assert.equal(out.body.tracking.generation,f.state().generation);
  assert.equal(out.body.tracking.complete,false);
  assert.equal(out.body.tracking.recovery,'track sync');
});

test('Reserva v2 incompleta nunca autoriza escolher um painel livre', () => {
  const prior=process.env.FABRICA_PROGRESS;
  try {
    process.env.FABRICA_PROGRESS=JSON.stringify({version:2,ticket:'T01',runId:'job'});
    const invalid=takeProgress();
    assert.notEqual(invalid,takeProgress());
  } finally { if(prior!==undefined) process.env.FABRICA_PROGRESS=prior; }
});

test('Reconciliar catálogo, instalação, visibilidade e compatibilidade sem depender de painel aberto', async t => {
  const f=fixture(t);
  f.begin();
  const visible=async()=>({workspaceId:'ws',monitor:true});
  for(const key of ['one','two']) {
    const result=await registration.track(f.root,f.runId,[key,'implementation','developer','running'],visible);
    assert.equal(result.status,'ok');
  }
  const target = {project:'p'.repeat(43),run:'r'.repeat(43),edition:'e'.repeat(43)};
  const options = {workspaceId:'ws',generation:3};
  const cut=readMonitorRun(f.root,f.runId);
  const frame = generation => projectMonitor(cut,{generation,alias:'D17'});
  const checkedAt=new Date().toISOString();
  const replay={target,through:3,first:1,coverage:'full',frames:[frame(1),frame(2),frame(3)],cursor:null,checkedAt,reused:false};
  const check = async override => {
    const answers = {
      'monitor.resolve':{target,generation:3},
      'monitor.read':{target,frame:frame(3),checkedAt,estimate:null},
      'monitor.replay':{...replay,prefix:'s'.repeat(43)},
      ...override
    };
    const rpc = async (name,input) => {
      if(name==='monitor.resolve') {
        assert.ok(input.reference);
        assert.deepEqual(input,{version:1,...options,reference:input.reference});
      }
      else assert.deepEqual(input.target,target);
      if(name==='monitor.replay') assert.equal(input.first,1);
      return {ok:true,version:1,data:answers[name]};
    };
    const result=await registration.track(f.root,f.runId,['check'],async()=>({...await visible(),rpc}));
    assert.equal(result.plugin,'running');
    assert.equal(result.generation,3);
    return !result.warnings.includes('MONITOR_PENDING');
  };
  assert.equal(await check({}),true);
  assert.equal(await check({'monitor.replay':replay}),false,'prefixo ausente');
  assert.equal(await check({'monitor.read':{target,frame:{generation:3,summary:frame(3).summary}}}),false);
  assert.equal(await check({'monitor.read':{target,frame:frame(2)}}),false);
  assert.equal(await check({'monitor.read':{target:{...target,edition:'x'.repeat(43)},frame:frame(3)}}),false);
  assert.equal(await check({'monitor.replay':{target,through:3,first:1,coverage:'full',frames:[frame(1),frame(3)],cursor:null}}),false);
  assert.equal(await check({'monitor.resolve':null}),false);
});
