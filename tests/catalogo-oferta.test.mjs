import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { authorize } from '../core/project-access.mjs';
import { projectRoot } from '../core/project-store.mjs';
import { catalogModelId } from '../core/routing-catalog.mjs';
import * as schema from '../core/routing-schema.mjs';

const req=createRequire(new URL('../plugins/fabrica-config/package.json',import.meta.url));
const {outputFiles}=req('esbuild').buildSync({entryPoints:['plugins/fabrica-config/index.server.ts'],
  bundle:true,platform:'node',write:false,format:'cjs',packages:'external',
  external:['./server/binding','./server/engine.js','./server/version']});
const hash=v=>createHash('sha256').update(v).digest('hex');
const root=realpathSync.native(resolve('tests'));
const version=JSON.parse(readFileSync('package.json')).version;
const binding={version,cli:resolve('bin/factory.mjs'),profile:hash(root),service:hash(readFileSync('core/project-service.mjs'))};
const target={id:'D1',adapter:'paseo',authority:'lab',provider:'P',model:'base',service:'local',
  mode:'normal',effort:'medium',qualityClass:2,allowedData:['synthetic']};
const entry=(provider='P',count=1)=>({provider,status:'ready',enabled:true,label:'Provedor '+provider,
  models:Array.from({length:count},(_,i)=>({provider,id:i?target.model+i:target.model,label:'Árvore',
    thinkingOptions:['low','medium','high'].map(id=>({id,label:id})),metadata:{private:'PRIVADO'}})),
  modes:['normal','review','plan','auto'].map(id=>({id,label:id})),defaultModeId:'normal',
  fetchedAt:new Date().toISOString(),signInCommand:'PRIVADO',instanceSettings:{managedDirPath:root}});
const context={patch:{},risk:'low',route:'full',assignments:['GREEN']};

test('Provedores do rascunho filtram antes da paginação e vinculam o cursor',async t=>{
  const s=laboratory(t);
  s.entries=[entry('P',40),entry('Q',35),entry('R',2)];
  const page=await s.browse({providers:['Q','R']});
  assert.equal(page.total,37);
  assert.ok(page.nextCursor);
  assert.ok(page.models.every(m=>m.provider!=='P'));
  assert.equal(page.providers.length,3);
  assert.equal((await s.catalog('browse',{providers:['P'],cursor:page.nextCursor})).error,'CATALOG_CHANGED');
  assert.equal((await s.browse({providers:[]})).total,0);
});
const base={workspaceId:'w',revision:'r1'};
const change={...base,patch:{preferred:'D1'}};

// RPC, SDK de contratos e controle de acesso reais. Motor e transporte usam somente dados do laboratório.
function laboratory(t) {
  const s={entries:[entry()],host:'lab',snapshots:0,writes:0,details:[],refreshes:[],reservations:[],targets:[target]};
  const engine={version,catalogModelId,authorize,projectRoot,id:schema.id,externalModelId:schema.externalModelId,
    grantProjectTarget(directory,input) {
      s.grant={directory,...input};
      if(input.dryRun) return;
      s.writes++;
      return {revision:'r2',target:{...input.target,id:'local-1'}};
    },
    listProjectGrants(_,request) {
      s.list=request;
      return {revision:request.revision,grants:s.grants};
    },
    revokeProjectGrant(_,request) {
      s.revoke=request;
      s.writes++;
      return {revision:'r2'};
    },
    catalogProof:(_,next)=>s.proof??(next.patch.preferred?s.targets:next.patch.localTargets??[]),
    catalogChoices:()=>s.targets.map(target=>({target,id:target.id,assignments:['GREEN'],reasons:[]})),
    projectCommand(action,_,input) {
      if(action==='apply') s.writes++;
      if(action==='status') return {applied:s.writes>0};
      if(action==='prepare') return {revision:'r1',reservations:s.reservations};
      return {revision:'r1',patch:input.patch??{},previewId:'proof',config:{targets:s.targets},base:{aliases:s.aliases}};
    }};
  const handlers=new Map(),mod={exports:{}};
  Function('module','require',outputFiles[0].text)(mod,id=>id==='./server/binding'?binding:
    id==='./server/engine.js'?engine:id==='./server/version'?{version}:
    id==='node:os'?{homedir:()=>root,hostname:()=>s.host}:req(id));
  t.after(mod.exports.default({handle:(rpc,fn)=>handlers.set(rpc.name,{rpc,fn})}));
  const ctx={account:{id:'A',service:false,permissions:['workspace.read','daemon.manage']},paseo:{
    hosts:{list:async()=>({self:{serverId:s.host}})},
    workspaces:{ref:id=>({refresh:async()=>s.denied?null:{id,workspaceDirectory:root}})},
    providers:{snapshot:async({cwd})=>{
      assert.equal(cwd,root);
      s.snapshots++;
      if(s.fail) throw Error('PRIVADO');
      if(s.onRead) await s.onRead();
      return {cwd,entries:structuredClone(s.entries)};
    },refresh:async opts=>{s.refreshes.push(opts);return {acknowledged:true}},
    listModels:async id=>{s.details.push(id);return entry(id)},
    listModes:async id=>{s.details.push(id);return entry(id)}}}};
  s.ctx=ctx;
  s.providers=ctx.paseo.providers;
  s.call=async (name,input)=>{
    const handler=handlers.get('config.'+name);
    assert.ok(handler,'RPC ausente: '+name);
    const {rpc,fn}=handler;
    return rpc.output.parse(await fn(rpc.input.parse(input),ctx));
  };
  s.catalog=(op='browse',params={})=>s.call('catalog',{...base,version:1,op,...params});
  s.local=(op,params)=>s.call('local-targets',{...base,version:1,op,...params});
  s.browse=async params=>{
    const response=await s.catalog('browse',params);
    assert.ok(response.ok,response.error);
    assert.ok(Buffer.byteLength(JSON.stringify(response))<=65536);
    return response.data;
  };
  return s;
}

async function ownerLab(t,id='owner',permissions=[]) {
  const s=laboratory(t);
  s.ctx.account.id=id;
  s.ctx.account.permissions.push(...permissions);
  s.ctx.origin={sessionId:'laboratorio'};
  s.live=structuredClone(s.ctx.account);
  s.ctx.paseo.access={status:async()=>({currentAccount:s.live})};
  const {generation,models}=await s.browse();
  const row={model:models[0].ref,effort:target.effort,mode:target.mode,service:target.service};
  s.prepare=()=>s.local('prepare',{generation,rows:[row]});
  s.preview=(changes={})=>s.call('grant',{...base,version:1,op:'preview',generation,...row,
    qualityClass:target.qualityClass,allowedData:target.allowedData,days:30,...changes});
  s.confirm=(previewId,changes={})=>s.call('grant',{...base,version:1,op:'confirm',previewId,...changes});
  s.manage=(op,changes={})=>s.call('grants',{...base,version:1,op,...changes});
  return s;
}

test('Concessão · somente proprietário humano confirmado pelo Paseo pode emitir a prévia',async t=>{
  const {classifyHumanAccountRole}=req('@getpaseo/protocol/access');
  for(const [id,permissions] of [['owner',[]],['A',[]],['B',['access.manage']]]) {
    const s=await ownerLab(t,id,permissions);
    const owner=classifyHumanAccountRole(s.ctx.account)==='owner';
    assert.equal((await s.prepare()).data.canGrant,owner);
    assert.equal((await s.preview()).ok,owner);
    if(!owner) {
      assert.equal(s.grant,undefined);
      assert.equal((await s.manage('list')).error,'PROJECT_OWNER_REQUIRED');
    }
  }
  for(const change of [{id:'outra'}, {service:true}, {permissions:['workspace.read']}]) {
    const s=await ownerLab(t);
    Object.assign(s.live,change);
    assert.equal((await s.prepare()).data.canGrant,false);
    assert.equal((await s.preview()).error,'DENIED');
  }
  const s=await ownerLab(t);
  delete s.ctx.paseo.access;
  assert.equal((await s.prepare()).data.canGrant,false);
  assert.equal((await s.preview()).error,'DENIED');
});

test('Concessão · a confirmação única só aceita a proposta exata da sessão e revisão',async t=>{
  const s=await ownerLab(t);
  await assert.rejects(s.preview({authority:'lab'}));
  await assert.rejects(s.preview({id:'local-1'}));
  assert.equal((await s.preview({model:target.model})).error,'CATALOG_CHANGED');
  const cost={amount:0.25,currency:'BRL',unit:'request'};
  await assert.rejects(s.preview({cost:{...cost,amount:-1}}));
  const {data}=await s.preview({cost});
  const {id,...expected}={...target,cost};
  assert.deepEqual(data.target,expected);
  assert.equal(s.writes,0);
  assert.deepEqual(s.grant,{directory:root,revision:'r1',actor:'paseo:owner',target:expected,
    dryRun:true,expiresAt:data.expiresAt});
  await assert.rejects(s.confirm(data.previewId,{service:'outro'}));
  assert.equal((await s.confirm(data.previewId,{revision:'r0'})).error,'CONFLICT');
  s.ctx.origin.sessionId='outra';
  assert.equal((await s.confirm(data.previewId)).error,'CONFLICT');
  s.ctx.origin.sessionId='laboratorio';
  const replies=await Promise.all([s.confirm(data.previewId),s.confirm(data.previewId)]);
  assert.equal(replies.find(r=>!r.ok).error,'CONFLICT');
  const receipt=replies.find(r=>r.ok).data;
  assert.equal(receipt.revision,'r2');
  assert.equal(receipt.expiresAt,data.expiresAt);
  assert.deepEqual(receipt.target,{...expected,id:'local-1'});
  assert.equal(s.writes,1);
});

test('Concessão · listar e retirar só no host e na conta proprietária sem depender do provedor',async t=>{
  const s=await ownerLab(t);
  const row={target,active:true,expiresAt:new Date(Date.now()+86400000).toISOString()};
  s.grants=[row,{...row,target:{...target,id:'D2',authority:'outra'}}];
  s.fail=true;
  assert.deepEqual((await s.manage('list')).data.rows,[row]);
  assert.deepEqual(s.list,{actor:'paseo:owner',revision:'r1'});
  assert.equal((await s.manage('preview',{id:'D2'})).error,'PROJECT_GRANT_REQUIRED');
  const {previewId}= (await s.manage('preview',{id:target.id})).data;
  assert.equal(s.writes,0);
  assert.equal((await s.confirm(previewId)).error,'CONFLICT');
  const ticket=(await s.manage('preview',{id:target.id})).data;
  const revoke=()=>s.manage('revoke',{previewId:ticket.previewId});
  s.live.service=true;
  assert.equal((await s.manage('list')).error,'DENIED');
  assert.equal((await revoke()).error,'DENIED');
  assert.equal(s.writes,0);
  s.live.service=false;
  assert.equal((await revoke()).data.revision,'r2');
  assert.deepEqual(s.revoke,{actor:'paseo:owner',revision:'r1',id:target.id});
  assert.equal((await revoke()).error,'CONFLICT');
  assert.equal(s.writes,1);
  assert.equal(s.snapshots,1);
});

test('Concessão · renovar exige oferta atual e preserva exatamente a combinação suspensa',async t=>{
  const s=await ownerLab(t);
  const suspended={...target,id:'local-1',cost:{amount:2,currency:'USD',unit:'request'}};
  const now=new Date().toISOString();
  s.grants=[{target:suspended,active:false,expiresAt:now,revokedAt:now}];
  const renew=()=>s.manage('renew',{id:suspended.id,days:7});
  assert.equal((await s.manage('preview',{id:suspended.id})).error,'PROJECT_GRANT_REQUIRED');
  const {data}=await renew();
  assert.deepEqual(data.target,suspended);
  assert.equal(s.writes,0);
  s.entries[0].models[0].thinkingOptions=[];
  assert.equal((await s.confirm(data.previewId)).error,'CATALOG_CHANGED');
  assert.equal((await renew()).error,'CATALOG_CHANGED');
  s.entries=[entry()];
  const preview=(await renew()).data;
  const confirmed=await s.confirm(preview.previewId);
  assert.deepEqual(confirmed.data.target,suspended);
  assert.equal(confirmed.data.expiresAt,preview.expiresAt);
  assert.equal(s.writes,1);
});

test('Concessão · revalidar oferta, conta e prazo após a prévia antes da gravação',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  for(const change of [{defaultModeId:'plan'},{models:[]},{fetchedAt:new Date(0).toISOString()}]) {
    const s=await ownerLab(t);
    const {data}=await s.preview();
    Object.assign(s.entries[0],change);
    assert.equal((await s.confirm(data.previewId)).error,'CATALOG_CHANGED');
    assert.equal(s.writes,0);
  }
  const s=await ownerLab(t);
  const {data}=await s.preview();
  s.onRead=()=>{s.live.service=true};
  assert.equal((await s.confirm(data.previewId)).error,'DENIED');
  assert.equal(s.writes,0);
  const expired=await ownerLab(t);
  const ticket=await expired.preview();
  t.mock.timers.tick(300001);
  assert.equal((await expired.confirm(ticket.data.previewId)).error,'CONFLICT');
  assert.equal(expired.writes,0);
});

test('C15/16/18 · prévia e confirmação exigem oferta atual somente para escolhas afetadas',async t=>{
  const s=laboratory(t);
  s.entries[0].models[0].thinkingOptions=[];
  assert.equal((await s.call('preview',change)).error,'CATALOG_CHANGED');
  s.entries=[entry()];
  const {data}=await s.call('preview',change);
  const apply=()=>s.call('apply',{...base,previewId:data.previewId,operationId:'gravar-escolha'});
  s.entries[0].models[0].thinkingOptions.pop();
  s.entries[0].models[0].thinkingOptions.pop();
  assert.equal((await apply()).error,'CATALOG_CHANGED');
  assert.equal(s.writes,0);
  s.entries=[entry('P',3)];
  s.entries[0].models.reverse();
  assert.ok((await apply()).ok);
  s.fail=true;
  const calls=s.snapshots;
  assert.ok((await s.call('status',{workspaceId:'w',operationId:'gravar-escolha'})).data.applied);
  assert.ok((await s.call('preview',{...base,patch:{parallelism:{default:2}}})).ok);
  assert.equal(s.snapshots,calls);
});

test('C02/03/04/08/26 · acesso em cada página, estados, escopo e minimização do SDK',async t=>{
  const s=laboratory(t);
  s.entries=[entry('P',40),{...entry('Q'),enabled:false},{...entry('R'),status:'unavailable'},
    {...entry('S'),status:'loading'}];
  const first=await s.browse({search:'arvore'});
  assert.deepEqual(new Map(first.providers.map(p=>[p.id,p.status])),
    new Map([['P','ready'],['Q','disabled'],['R','unavailable'],['S','discovering']]));
  assert.equal(first.models.length,30);
  assert.ok(!JSON.stringify(first).includes('PRIVADO'));
  assert.ok(!JSON.stringify(first).includes(JSON.stringify(root).slice(1,-1)));
  const detail=await s.catalog('detail',{...context,generation:first.generation,model:first.models[0].ref});
  assert.equal(detail.data.model.id,target.model);
  assert.deepEqual(detail.data.model.efforts,['low','medium','high']);
  assert.equal(detail.data.model.defaultMode,'normal');
  assert.deepEqual(s.details,[]);
  const cursor=first.nextCursor;
  assert.equal((await s.catalog('browse',{cursor,search:'outra'})).error,'CATALOG_CHANGED');
  s.denied=true;
  assert.equal((await s.catalog('browse',{cursor,search:'arvore'})).error,'DENIED');
  assert.equal(s.snapshots,1);
  s.denied=false;
  s.onRead=()=>{s.denied=true};
  assert.equal((await s.catalog()).error,'DENIED');
});

test('C05/06/08 · apenas modelo, esforço, modo e autoridade comprovados habilitam a escolha',async t=>{
  const s=laboratory(t);
  s.targets=[target,{...target,id:'D2',service:'outro'},...[
    {model:'A/b:c[1]'},{effort:null},{mode:'review'},{authority:'outro'},
  ].map((fields,i)=>({...target,...fields,id:'X'+i}))];
  const reply=await s.catalog('choices',context);
  assert.deepEqual(reply.data.choices.filter(c=>c.available).map(c=>c.id).sort(),['D1','D2']);
  assert.ok(reply.data.choices.every(c=>c.available||c.reasons.length));
  s.aliases={cost:'D2'};
  const search=await s.catalog('choices',{...context,search:'rapido',patch:{aliases:{rapido:'cost'}}});
  assert.deepEqual(search.data.choices.map(c=>c.id),['D2']);
  s.targets=[target];
  s.entries[0].models[0].isSelectable=false;
  assert.equal((await s.call('preview',change)).error,'CATALOG_CHANGED');
});

test('C11/14 · preferência parcial exige pelo menos uma opção disponível por contexto',async t=>{
  const s=laboratory(t);
  const absent={...target,id:'D2',provider:'Q'};
  s.proof=[[absent,target]];
  assert.ok((await s.call('preview',change)).ok);
  s.proof=[[target],[absent]];
  assert.equal((await s.call('preview',change)).error,'CATALOG_CHANGED');
});

test('C09 · preparar deduplica, limita o lote e devolve só reservas exatas sem gravar',async t=>{
  const s=laboratory(t);
  const {generation,models}=await s.browse();
  const row={model:models[0].ref,effort:'medium',mode:'normal'};
  const prepare=rows=>s.local('prepare',{generation,rows});
  assert.deepEqual((await prepare([row])).data.rows[0].reservations,[]);
  s.reservations=[target,{...target,id:'D2',service:'outro'},{...target,id:'D3',provider:'Q'}];
  const rows=(await prepare([row,row])).data.rows;
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0].reservations.map(r=>r.id).sort(),['D1','D2']);
  await assert.rejects(prepare(Array(51).fill(row)));
  await assert.rejects(prepare([{...row,authority:'lab'}]));
  assert.equal(s.writes,0);
});

test('C23 · distinguir coleta antiga de releitura e limitar atualização dirigida',async t=>{
  const s=laboratory(t);
  const old=s.entries[0].fetchedAt=new Date(Date.now()-39*60000).toISOString();
  const page=await s.browse();
  assert.equal(page.providers[0].fetchedAt,old);
  assert.notEqual(page.consultedAt,old);
  const refresh=p=>s.catalog('refresh',{provider:p.providers[0].ref,generation:p.generation});
  const next=await refresh(page);
  assert.equal(next.data.refreshed,false);
  assert.equal((await refresh(next.data)).ok,false);
  assert.deepEqual(s.refreshes,[{cwd:root,providers:['P']}]);
  assert.equal((await s.call('preview',change)).error,'CATALOG_CHANGED');
});

test('C23 · reconhecer renovação somente quando a nova coleta também estiver atual',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const s=laboratory(t);
  const row=s.entries[0];
  row.fetchedAt=new Date(Date.now()-39*60000).toISOString();
  const refresh=p=>s.catalog('refresh',{provider:p.providers[0].ref,generation:p.generation});
  const page=await s.browse();
  row.fetchedAt=new Date(Date.now()-38*60000).toISOString();
  const old=await refresh(page);
  assert.equal(old.data.providers[0].issue,'CATALOG_STALE');
  assert.equal(old.data.refreshed,false);
  assert.equal((await s.call('preview',change)).error,'CATALOG_CHANGED');
  t.mock.timers.tick(31000);
  row.fetchedAt=new Date(Date.now()-1000).toISOString();
  const current=await refresh(old.data);
  assert.equal(current.data.refreshed,true);
  assert.equal(current.data.state,'ready');
  assert.equal(current.data.providers[0].issue,null);
  assert.equal(current.data.providers[0].fetchedAt,row.fetchedAt);
  assert.ok((await s.call('preview',change)).ok);
});

test('C17/31/32 · revisão local e confirmação ficam vinculadas ao host e ao canal autorizado',async t=>{
  const s=laboratory(t);
  const patch={localTargets:[target]};
  assert.equal((await s.call('preview',{...base,patch})).ok,false);
  const {data}=await s.local('review',{patch});
  const edit={previewId:data.previewId,operationId:'confirmar-local'};
  assert.equal((await s.call('apply',{...base,...edit})).error,'CONFLICT');
  s.host='outro';
  assert.equal((await s.local('commit',edit)).error,'CONFLICT');
  s.host='lab';
  assert.equal(s.writes,0);
  assert.ok((await s.local('commit',edit)).ok);
  assert.equal(s.writes,1);
});

test('C08/25 · resposta contraditória não inutiliza provedores íntegros nem vira oferta vazia',async t=>{
  const s=laboratory(t);
  const q=entry('Q');
  q.defaultModeId='inexistente';
  const r=entry('R');
  delete r.models;
  s.entries.push(q,r);
  const page=await s.browse();
  assert.equal(page.state,'partial');
  assert.equal(page.providers.find(p=>p.id==='Q').status,'invalid');
  assert.equal(page.models.find(m=>m.provider==='P').issue,null);
  assert.deepEqual(s.details,['R']);
  assert.equal(page.models.find(m=>m.provider==='R').id,target.model);
});

test('C23/26 · após expiração, última leitura tem aviso e não permanece indefinidamente',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const s=laboratory(t);
  const first=await s.browse();
  s.fail=true;
  t.mock.timers.tick(65000);
  const next=await s.browse();
  assert.equal(next.state,'stale');
  assert.equal(next.consultedAt,first.consultedAt);
  t.mock.timers.tick(240000);
  assert.equal((await s.catalog()).error,'CATALOG_UNAVAILABLE');
});

test('C26/27 · 2.000 modelos, uma consulta, páginas sem repetição e sem mistura de contexto',async t=>{
  const s=laboratory(t);
  s.entries=Array.from({length:10},(_,i)=>entry('p'+i,200));
  const seen=new Set();
  let cursor;
  do {
    const page=await s.browse({cursor});
    assert.ok(page.models.length<=30);
    for(const model of page.models) seen.add(model.provider+' '+model.id);
    cursor=page.nextCursor;
  } while(cursor);
  assert.equal(seen.size,2000);
  assert.equal(s.snapshots,1);
  const first=await s.browse();
  s.host='outro';
  assert.equal((await s.catalog('browse',{cursor:first.nextCursor})).error,'CATALOG_CHANGED');
});

test('C25 · atualização dirigida não repete consultas de outro provedor',async t=>{
  const s=laboratory(t);
  s.entries=[entry('P'),entry('Q')];
  for(const row of s.entries) delete row.models;
  const {generation,providers}=await s.browse();
  s.details.length=0;
  const result=await s.catalog('refresh',{generation,provider:providers.find(p=>p.id==='Q').ref});
  assert.ok(result.ok);
  assert.deepEqual(s.details,['Q']);
  assert.equal(result.data.generation,generation);
});

test('C08 · oferta mista deve ser compatível com a versão da demanda',async t=>{
  const s=laboratory(t);
  s.entries[0].models.push({...s.entries[0].models[0],id:'nova/família'});
  const result=await s.catalog('choices',context);
  assert.equal(result.data.choices[0].available,false);
  assert.equal((await s.call('preview',change)).error,'CATALOG_CHANGED');
  const extended=await s.catalog('choices',{...context,patch:{localTargets:[target]}});
  assert.equal(extended.data.choices[0].available,true);
});

test('C26 · o relógio não desloca itens ao mudar de página',async t=>{
  const s=laboratory(t);
  s.entries=[entry('P'),entry('Q')];
  s.entries[0].fetchedAt=new Date(Date.now()-899000).toISOString();
  s.targets=Array.from({length:31},(_,i)=>({...target,id:'d'+(100+i),provider:i?'Q':'P'}));
  const first=(await s.catalog('choices',context)).data;
  const now=Date.now;
  t.after(()=>{Date.now=now});
  Date.now=()=>now()+2000;
  const second=(await s.catalog('choices',{...context,cursor:first.nextCursor})).data;
  assert.equal(new Set([...first.choices,...second.choices].map(r=>r.id)).size,31);
});

test('C23 · detalhe depois de 30 s relê a oferta e mantém a geração somente se compatível',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const s=laboratory(t);
  const page=await s.browse();
  t.mock.timers.tick(31000);
  const detail=await s.catalog('detail',{...context,generation:page.generation,model:page.models[0].ref});
  assert.equal(detail.data.state,'ready');
  assert.equal(s.snapshots,2);
});

test('C02 · detalhe permite percorrer serviços além da primeira página',async t=>{
  const s=laboratory(t);
  s.targets=Array.from({length:31},(_,i)=>({...target,id:'t'+i,service:'s'+i}));
  const page=await s.browse();
  const input={...context,generation:page.generation,model:page.models[0].ref};
  const first=await s.catalog('detail',input);
  assert.ok(first.ok,first.error);
  const second=await s.catalog('detail',{...input,cursor:first.data.nextCursor});
  assert.equal(new Set([...first.data.choices,...second.data.choices].map(c=>c.id)).size,31);
  assert.equal(second.data.nextCursor,null);
});

test('C25 · um detalhe lento não oculta o outro nem permite uma terceira chamada após expirar',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:Date.now()});
  for(const order of [['Q','P','R'],['P','Q','R']]) {
    const s=laboratory(t);
    s.entries=order.map(id=>({...entry(id),models:id==='R'?null:undefined}));
    const slow=Promise.withResolvers();
    let active=0,peak=0,blocked=true;
    s.providers.listModels=async id=>{
      peak=Math.max(peak,++active);
      try {return id==='Q'&&blocked?await slow.promise:entry(id)}
      finally {active--}
    };
    const request=s.browse();
    await new Promise(setImmediate);
    t.mock.timers.tick(6501);
    const page=await request;
    assert.equal(page.providers.find(p=>p.id==='P').status,'ready');
    const q=page.providers.find(p=>p.id==='Q');
    assert.equal(q.issue,'CATALOG_TIMEOUT');
    assert.equal(page.providers.find(p=>p.id==='R').issue,'CATALOG_INVALID');
    blocked=false;
    t.mock.timers.tick(31000);
    const again=await s.browse();
    assert.equal(again.providers.find(p=>p.id==='Q').issue,'CATALOG_TIMEOUT');
    assert.equal(again.providers.find(p=>p.id==='P').status,'ready');
    assert.equal(peak,2);
    slow.resolve(entry('Q',3));
    await new Promise(setImmediate);
    assert.deepEqual(await s.browse(),again);
    t.mock.timers.tick(31000);
    assert.equal((await s.browse()).providers.find(p=>p.id==='Q').count,1);
  }
});

test('C25 · duas vagas ocupadas distinguem detalhe pendente de provedor ainda na fila',async t=>{
  t.mock.timers.enable({apis:['Date','setTimeout'],now:Date.now()});
  const s=laboratory(t);
  const wait=Promise.withResolvers();
  const calls=[];
  s.entries=['Q','S','P'].map(id=>({...entry(id),models:undefined}));
  s.providers.listModels=async id=>{calls.push(id);await wait.promise;return entry(id)};
  const first=s.browse();
  await new Promise(setImmediate);
  t.mock.timers.tick(6501);
  const issues=page=>Object.fromEntries(page.providers.map(p=>[p.id,p.issue]));
  const expected={Q:'CATALOG_TIMEOUT',S:'CATALOG_TIMEOUT',P:'CATALOG_BUSY'};
  assert.deepEqual(issues(await first),expected);
  t.mock.timers.tick(31000);
  assert.deepEqual(issues(await s.browse()),expected);
  assert.deepEqual(calls,['Q','S']);
  wait.resolve();
  await new Promise(setImmediate);
  t.mock.timers.tick(31000);
  assert.deepEqual(issues(await s.browse()),{Q:null,S:null,P:null});
});

test('C25 · duas atualizações dirigidas não desfazem uma à outra',async t=>{
  const s=laboratory(t);
  s.entries=[entry('P'),entry('Q')];
  const {generation,providers}=await s.browse();
  const resume=Promise.withResolvers();
  const wait=Promise.withResolvers();
  s.providers.refresh=async ({providers:[id]})=>{
    if(id==='P') {wait.resolve();await resume.promise}
    return {acknowledged:true};
  };
  const refresh=i=>s.catalog('refresh',{generation,provider:providers[i].ref});
  s.entries=[entry('P',2),entry('Q',3)];
  const first=refresh(0);
  await wait.promise;
  assert.ok((await refresh(1)).ok);
  resume.resolve();
  assert.ok((await first).ok);
  assert.deepEqual((await s.browse()).providers.map(p=>p.count),[2,3]);
});

test('C26 · preservar escolha atual antes de paginar sem repetir na segunda página',async t=>{
  const s=laboratory(t);
  s.targets=Array.from({length:35},(_,i)=>({...target,id:'item'+(100+i),service:'s'+i}));
  const query={...context,current:'item134'};
  const first=await s.catalog('choices',query);
  assert.equal(first.data.choices[0].id,query.current);
  const cursor=first.data.nextCursor;
  const last=await s.catalog('choices',{...query,cursor});
  assert.equal(last.data.choices.length,5);
  assert.ok(!last.data.choices.some(t=>t.id===query.current));
  assert.equal((await s.catalog('choices',{...query,current:'item133',cursor})).error,'CATALOG_CHANGED');
});

test('C23/C25 · atualizar Q não renova a idade ou a retenção de P',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const s=laboratory(t);
  s.entries.push(entry('Q'));
  let page=await s.browse();
  s.entries.shift();
  for(const age of [61000,190000,190000]){
    t.mock.timers.tick(age);
    const q=page.providers.find(p=>p.id==='Q');
    const refreshed=await s.catalog('refresh',{provider:q.ref,generation:page.generation});
    assert.ok(refreshed.ok);
    page=(await s.catalog('choices',context)).data;
    assert.equal(page.choices[0].available,false);
    assert.equal(page.choices[0].reasons[0],page.providers.length===1?'CATALOG_UNAVAILABLE':'CATALOG_STALE');
  }
  assert.deepEqual(page.providers.map(p=>p.id),['Q']);
});

test('C25 · detalhe de modelos ou modos nulo é isolado do provedor válido',async t=>{
  const s=laboratory(t);
  s.entries.push({...entry('Q'),models:undefined},{...entry('R'),modes:undefined});
  s.providers.listModels=async()=>null;
  s.providers.listModes=async()=>undefined;
  const page=await s.browse();
  assert.equal(page.models[0].provider,'P');
  assert.deepEqual(page.providers.map(p=>p.issue),[null,'CATALOG_INVALID','CATALOG_INVALID']);
});
