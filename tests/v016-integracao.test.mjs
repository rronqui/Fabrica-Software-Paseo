import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {unlinkSync} from 'node:fs';
import {fixture,put} from './v011-config.test.mjs';
import {accept,assertion,green,propose,reviewAndValidate} from './v011-integration.test.mjs';
import * as registration from '../core/registration.mjs';
import {projectMonitor} from '../core/monitor.mjs';
import {readMonitorRun} from '../core/monitor-reader.mjs';
import {takeProgress} from '../core/factory-run.mjs';

function realFixture(t,autonomy) {
  const f=fixture(t);
  if (autonomy) f.config.autonomy=autonomy;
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

for (const key of ['sync','check','history']) test('C26 · track registra e acompanha o evento '+key, t => {
  const f=realFixture(t);
  const {code,body}=f.run('track',key,'implementation','developer','running');
  assert.deepEqual([code,body.action,body.error],[0,'track',null]);
  assert.equal(f.state().coordination.key,key);
  assert.equal(body.tracking?.generation,2);
  assert.ok(body.warnings.includes('TRACKING_PENDING'));
  const query=f.run('track',key).body;
  if (key==='sync') assert.equal(query.action,'track sync');
  else assert.equal(query.tracking,undefined);
  assert.equal(f.state().generation,2);
});

// O sincronizador e a releitura do painel continuam reais. Injetar os dois
// canais locais de teste no processo da CLI, já isolado pela fixture offline.
function offlineProgress(f, concurrent, beforeCatch=false) {
  const {root,runId}=f;
  const {edition,snapshot:{value:{rootId}}}=readMonitorRun(root,runId);
  const binding={version:2,root,rootId,runId,panelRoot:root,panelRootId:rootId,edition,
    ticket:'T01',title:'Coordenação',marker:'a'.repeat(32)};
  f.env.FABRICA_PROGRESS=JSON.stringify(binding);
  f.mock.binding=binding;
  const url=name=>JSON.stringify(new URL('../core/'+name+'.mjs',import.meta.url).href);
  put(join(f.dir,'offline-progress.mjs'),`
    import fs from 'node:fs';
    import {join} from 'node:path';
    import {syncProgress as sync} from ${url('progress-sync')};
    import {exclusive} from ${url('factory-journal')};
    import {openRun} from ${url('store')};
    const {trace,binding:{title,marker,root},panelOffline}=JSON.parse(fs.readFileSync('offline.json'));
    const state='panel.json';
    const tickets=new Map(fs.existsSync(state)?JSON.parse(fs.readFileSync(state)):
      [['T01',{title:'Fábrica ['+marker+']',status:'Working'}]]);
    const save=()=>fs.writeFileSync(state,JSON.stringify([...tickets]));
    const context=async()=>({hostId:'host',sessionId:'sessao',cwd:root,workspaceId:'ws',
      workspaces:[{workspaceId:'ws',cwd:root}]});
    async function transport(file,args) {
      if (panelOffline) throw Error('offline');
      const [command,verb,id]=args;
      if (command==='show') {
        const lines=['Worktree: '+root,title];
        for (const [key,row] of tickets) {
          if (key.startsWith('A')) {
            lines.push(key+'  '+row.title);
            continue;
          }
          lines.push('  '+key+'  '+row.status+'  1m  '+row.title);
          if (row.detail) lines.push('      Progress: '+row.detail+', reported just now');
        }
        return {stdout:lines.join('\\n')};
      }
      const flag=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined;
      const status={working:'Working',blocked:'Blocked',not_started:'Not started',done:'Done'}[flag('--status')];
      if (command==='activity' && verb==='add') {
        const key='A'+tickets.size;
        tickets.set(key,{title:args.slice(2).join(' ')});
        save();
        return {stdout:key};
      }
      if (command==='ticket' && verb==='add') {
        tickets.set('T02',{title:id,status});
        save();
        return {stdout:'T02'};
      }
      const row=tickets.get(id);
      if (status) row.status=status;
      if (flag('--detail')) row.detail=flag('--detail');
      save();
      if (id==='T01') fs.appendFileSync(trace,JSON.stringify({op:'progress',...row})+'\\n');
      return {stdout:''};
    }
    let calls=0;
    export async function syncProgress(root,runId,options) {
      const locked=fs.existsSync(join(root,'.factory/runs/.integrator'));
      fs.appendFileSync(trace,JSON.stringify({op:'sync',block:options.block?.reason,locked})+'\\n');
      if (${concurrent} && ++calls===2) await exclusive(openRun(root,runId),ctx=>ctx.save());
      return sync(root,runId,{...options,context,transport});
    }
  `);
  // O concorrente vence depois da liberação da trava e antes de a CLI
  // reler o vencedor para devolver o erro da operação.
  if (beforeCatch) put(join(f.dir,'concurrent-journal.mjs'),`
    export * from ${url('factory-journal')};
    import {exclusive as lock} from ${url('factory-journal')};
    export async function exclusive(run,...args) {
      try { return await lock(run,...args); }
      catch (error) {
        if (error.message==='INTEGRATION_CONFLICT') await lock(run,ctx=>ctx.save());
        throw error;
      }
    }
  `);
  const hook=`export function resolve(name,ctx,next){
    if (${beforeCatch} && [${url('factory-run')},${url('factory-cli')}].includes(ctx.parentURL) && name==='./factory-journal.mjs')
      return {shortCircuit:true,url:new URL('./concurrent-journal.mjs',import.meta.url).href};
    if (ctx.parentURL===${url('monitor-sync')} && name==='./progress-sync.mjs')
      return {shortCircuit:true,url:new URL('./offline-progress.mjs',import.meta.url).href};
    if (${!!f.mock.monitorReplies} && ctx.parentURL===${url('monitor-sync')} && name==='../adapters/paseo.mjs')
      return {shortCircuit:true,url:new URL('./offline-monitor.mjs',import.meta.url).href};
    return next(name,ctx);
  }`;
  put(join(f.dir,'hook.mjs'),hook);
  put(join(f.dir,'bin/factory.mjs'),`
    import {register} from 'node:module';
    register('../hook.mjs',import.meta.url);
    await import('${new URL('../bin/factory.mjs',import.meta.url).href}');
  `);
  f.mock.dist=f.dir;
}

for (const concurrent of [false,true]) test('C26 · conflito manual na retomada '+
  (concurrent?'não contamina geração concorrente':'permanece no Progress'), t => {
  const f=realFixture(t);
  offlineProgress(f,concurrent);
  put(join(f.root,'divergencia.mjs'),'export const novo=true;');
  const {code,body}=f.run('resume');
  assert.deepEqual([code,body.error,body.result.generation],[1,'INTEGRATION_CONFLICT',1]);
  assert.equal(f.state().generation,concurrent?2:1);
  assert.deepEqual(f.starts(),[]);
  const writes=f.calls().filter(c=>c.op==='progress');
  assert.ok(writes.length);
  if (concurrent) assert.ok(writes.every(c=>c.status!=='Blocked'));
  else {
    assert.equal(body.tracking.progress.status,'confirmed');
    assert.equal(writes.at(-1).status,'Blocked');
    assert.match(writes.at(-1).detail,/conflito.*reconcilia.*resume/i);
  }
});

for (const mode of ['advance','recover']) for (const concurrent of [false,true])
  test('C26 · retomada automática '+mode+' sem reserva '+
    (concurrent?'preserva a geração concorrente':'mantém o conflito após sync'), t=>{
    const f=realFixture(t,mode);
    assert.equal(f.state().routing.autonomy,mode);
    offlineProgress(f,false,concurrent);
    assert.equal(f.run('track','sync').body.tracking.progress.status,'confirmed');
    delete f.env.FABRICA_PROGRESS;
    put(join(f.root,'divergencia.mjs'),'export const novo=true;');
    const main=()=>f.calls().findLast(c=>c.op==='progress');
    const {code,body}=f.run('resume');
    assert.deepEqual([code,body.error,body.tracking.progress.status],[1,'INTEGRATION_CONFLICT','confirmed']);
    const afterResume=main();
    assert.equal(f.run('track','sync').body.tracking.progress.status,'confirmed');
    assert.equal(f.state().generation,concurrent?2:1);
    assert.deepEqual(f.starts(),[]);
    if (concurrent) {
      assert.ok(f.calls().every(c=>c.op!=='progress' || c.status!=='Blocked'));
      assert.equal(main().status,'Working');
    } else for (const row of [afterResume,main()]) {
      assert.equal(row.status,'Blocked');
      assert.match(row.detail,/conflito.*reconcilia.*resume/i);
    }
  });

for (const offline of [false,true]) test('C26 · sync conserva o conflito do mesmo corte '+
  (offline?'após indisponibilidade':'já publicado'), t => {
  const f=realFixture(t);
  offlineProgress(f,false);
  const file=put(join(f.root,'divergencia.mjs'),'export const novo=true;');
  f.mock.panelOffline=offline;
  const before=f.run('resume').body;
  assert.equal(before.error,'INTEGRATION_CONFLICT');
  assert.equal(before.tracking.progress.status==='confirmed',!offline);
  f.mock.panelOffline=false;
  const out=f.run('track','sync').body;
  assert.equal(out.tracking.progress.status,'confirmed');
  assert.equal(f.state().generation,1);
  assert.deepEqual(f.starts(),[]);
  const main=()=>f.calls().findLast(c=>c.op==='progress');
  assert.equal(main().status,'Blocked');
  assert.match(main().detail,/conflito.*reconcilia/i);
  unlinkSync(file);
  const recovered=f.run('resume').body;
  assert.equal(recovered.result.reason,'MANUAL');
  assert.equal(f.state().generation,1);
  assert.equal(main().status,'Working');
  assert.doesNotMatch(main().detail,/conflito/i);
});

for (const verb of ['next','resume']) for (const explicit of [true,false])
  test('C26 · onda mantém conflito em wave '+verb+(explicit?' com reserva':' sem reserva explícita'),t=>{
    const f=realFixture(t);
    offlineProgress(f,false);
    if (!explicit) {
      assert.equal(f.run('track','sync').body.tracking.progress.status,'confirmed');
      delete f.env.FABRICA_PROGRESS;
    }
    const file=put(join(f.root,'divergencia.mjs'),'export const novo=true;');
    const out=f.cli('wave',verb,f.root,f.runId).body;
    assert.equal(out.error,'INTEGRATION_CONFLICT');
    assert.equal(out.tracking.progress.status,'confirmed');
    assert.equal(f.state().generation,1);
    assert.deepEqual(f.starts(),[]);
    const main=f.calls().findLast(c=>c.op==='progress');
    assert.equal(main.status,'Blocked');
    assert.match(main.detail,/conflito.*reconcilia/i);
    assert.equal(f.calls().findLast(c=>c.op==='sync').block,'conflict');
    if (verb==='resume') {
      unlinkSync(file);
      const recovered=f.cli('wave','resume',f.root,f.runId).body;
      assert.equal(recovered.error,null);
      assert.equal(f.state().generation,1);
      assert.equal(f.calls().findLast(c=>c.op==='progress').status,'Working');
    }
  });

test('C26 · onda não transfere o impedimento a uma geração concorrente',t=>{
  const f=realFixture(t);
  offlineProgress(f,true);
  put(join(f.root,'divergencia.mjs'),'export const novo=true;');
  const out=f.cli('wave','next',f.root,f.runId).body;
  assert.equal(out.error,'INTEGRATION_CONFLICT');
  assert.equal(f.state().generation,2);
  const rows=f.calls().filter(c=>c.op==='progress');
  assert.ok(rows.length);
  assert.ok(rows.every(c=>c.status!=='Blocked'));
});

function individualDecision(f,command) {
  f.wave('next');
  const red=f.state().jobs.at(-1);
  propose(f,red,command==='request'?"import './ausente.mjs';":assertion(f,red.sliceId));
  const [row]=f.wave('resume').slices;
  if (command==='request') return ['request','RED',row.id,'Corrigir falha da prova.'];
  if (command==='accept') return ['accept','RED',row.id,put(join(f.dir,'decision.json'),{
    assignmentId:row.assignmentId,proofDigest:row.proofDigest,reviewer:'reviewer-offline',
    reason:'Falha de asserção conferida.'
  })];
  accept(f,[row]);
  f.wave('next');
  propose(f,f.state().jobs.at(-1),green);
  assert.equal(f.wave('resume').phase,'review');
  reviewAndValidate(f,2);
  f.wave('resume');
  return ['promote'];
}

for (const [command,explicit,concurrent] of [
  ['accept',false],['accept',true],['promote',false],['promote',true],['request',false],['accept',false,true]
]) test('C26 · conflito individual em '+command+(explicit?' com':' sem')+' reserva'+
  (concurrent?' e geração concorrente':''), t=>{
  const f=realFixture(t);
  const args=individualDecision(f,command);
  assert.equal(f.wave().nextAction,command);
  const before=f.state().generation;
  const starts=f.starts();
  offlineProgress(f,false,concurrent);
  const sync=()=>assert.equal(f.run('track','sync').body.tracking.progress.status,'confirmed');
  const main=()=>f.calls().findLast(c=>c.op==='progress');
  sync();
  if (!explicit) delete f.env.FABRICA_PROGRESS;
  const prior=main();
  if (command!=='request') assert.match(prior.detail,new RegExp(command));
  put(join(f.root,'divergencia.mjs'),'export const novo=true;');
  const {code,stderr}=f.run(...args);
  assert.deepEqual([code,stderr],[1,'INTEGRATION_CONFLICT']);
  const refused=main();
  sync();
  assert.equal(f.state().generation,before+(concurrent?1:0));
  assert.deepEqual(f.starts(),starts);
  const vetoes=f.calls().filter(c=>c.op==='sync' && c.block==='conflict');
  if (concurrent) assert.equal(vetoes.length,0);
  for (const row of [refused,main()]) {
    if (concurrent) {
      assert.doesNotMatch(row.detail,/conflito/i);
      assert.match(row.detail,/accept/);
    } else {
      assert.match(row.detail,/conflito.*reconcilia.*resume/i);
      assert.equal(row.status,'Blocked');
      assert.doesNotMatch(row.detail,/accept|promote/i);
    }
  }
  if (!concurrent) assert.deepEqual(vetoes.map(c=>c.locked),[false]);
});

for (const lost of ['progress','monitor',null]) test('P04 · diagnóstico da recusa individual de accept RED '+
  (lost?'sem '+lost:'com os dois canais confirmados'),t=>{
  const f=realFixture(t);
  const args=individualDecision(f,'accept');
  const starts=f.starts(), cut=readMonitorRun(f.root,f.runId);
  const generation=cut.snapshot.version;
  const target={project:'p'.repeat(43),run:'r'.repeat(43),edition:'e'.repeat(43)};
  const frames=cut.frames.map(({version})=>projectMonitor(cut,{generation:version,alias:'D17'}));
  const checkedAt=new Date().toISOString();
  f.mock.monitorReplies={
    'monitor.resolve':{target,generation},
    'monitor.read':{target,frame:frames.at(-1),checkedAt,estimate:null},
    'monitor.replay':{target,through:generation,first:1,prefix:'s'.repeat(43),coverage:'full',
      frames,cursor:null,checkedAt,reused:false}
  };
  put(join(f.dir,'offline-monitor.mjs'),`
    import fs from 'node:fs';
    const {trace,monitorReplies,monitorOffline}=JSON.parse(fs.readFileSync('offline.json'));
    export async function monitorPresence() {
      fs.appendFileSync(trace,JSON.stringify({op:'monitor'})+'\\n');
      if (monitorOffline) return null;
      return {workspaceId:'ws',monitor:true,rpc:async name=>({version:1,ok:true,data:monitorReplies[name]})};
    }
  `);
  offlineProgress(f,false);
  assert.equal(f.run('track','sync').body.tracking.complete,true);
  if (lost!=='monitor') delete f.env.FABRICA_PROGRESS;
  put(join(f.root,'divergencia.mjs'),'export const novo=true;');
  f.mock.panelOffline=lost==='progress';
  f.mock.monitorOffline=lost==='monitor';
  const index=f.calls().length;
  const {code,stderr,body}=f.run(...args);
  assert.deepEqual([code,stderr],[1,'INTEGRATION_CONFLICT']);
  const attempt=f.calls().slice(index);
  assert.deepEqual(attempt.filter(c=>c.op==='sync').map(c=>c.block),['conflict']);
  assert.equal(attempt.filter(c=>c.op==='monitor').length,1);
  f.mock.panelOffline=f.mock.monitorOffline=false;
  const recovered=f.run('track','sync');
  assert.equal(recovered.code,0);
  assert.equal(recovered.body.tracking.complete,true);
  assert.equal(recovered.body.tracking.generation,generation);
  assert.equal(f.calls().findLast(c=>c.op==='progress').status,'Blocked');
  assert.deepEqual(f.starts(),starts);
  assert.equal(f.state().generation,generation);
  assert.equal(body?.status,'blocked');
  const {tracking}=body;
  assert.equal(tracking.generation,generation);
  assert.equal(tracking.complete,!lost);
  const confirmed={status:'confirmed',generation};
  assert.deepEqual(tracking.monitor,lost==='monitor'?
    {status:'pending',generation:null,reason:'VISIBILITY_LOST'}:confirmed);
  assert.deepEqual(tracking.progress,lost==='progress'?
    {status:'unavailable',generation,reason:'PROGRESS_UNAVAILABLE'}:confirmed);
  if (lost) {
    assert.ok(Number.isFinite(Date.parse(tracking.checkedAt)));
    assert.equal(tracking.recovery,'track sync');
  } else assert.equal(tracking.recovery,undefined);
});
