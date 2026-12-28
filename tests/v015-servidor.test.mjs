import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, renameSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixture, put } from './v011-config.test.mjs';

test('C17/C18 · uma confirmação, uma revisão e conflito entre clientes', t=>{
  const f=fixture(t);
  const cmd=(op,input,expected=0)=>{
    const {code,body}=f.cli('config',op,f.root,...(input?[put(join(f.dir,'edit.json'),input)]:[]));
    assert.equal(code,expected,body.error);
    return body.result??body.error;
  };
  const { revision }=cmd('read');
  const patch={parallelism:{default:2}};
  const {previewId}=cmd('review',{revision,patch});
  const request={revision,patch,previewId,operationId:'confirm-12345'};
  assert.equal(cmd('apply',request).config.parallelism.default,2);
  assert.equal(cmd('apply',request).config.parallelism.default,2);
  assert.equal(cmd('history').history.length,1);
  assert.equal(cmd('status',{operationId:request.operationId}).applied,true);
  assert.equal(cmd('apply',{...request,operationId:'confirm-other'},1),'CONFLICT');
  assert.equal(cmd('apply',{...request,patch:{}},1),'CONFLICT');
  const current=cmd('read');
  const restored=cmd('review',{revision:current.revision,restore:0});
  assert.deepEqual(restored.patch,{});
});
test('C19 · leitura ou escrita exige conta com permissão de gestão, workspace e confirmação vinculada',async()=>{
  const {authorize}=await import('../core/project-access.mjs').catch(error=>{if(error.code==='ERR_MODULE_NOT_FOUND') return {};throw error;});
  assert.equal(typeof authorize,'function');
  const permissions=['workspace.read','daemon.manage'];
  const ws={id:'w1',workspaceDirectory:process.cwd()};
  const {projectRoot}=await import('../core/project-store.mjs');
  const entries=[ws,{id:'w2',workspaceDirectory:projectRoot(process.cwd())}];
  const ctx={account:{id:'one',service:false,permissions},paseo:{workspaces:{list:async()=>({entries,pageInfo:{hasMore:false}}),ref:id=>({refresh:async()=>entries.find(e=>e.id===id)})}}};
  assert.equal((await authorize(ctx,'w1')).root,process.cwd());
  for(const account of [undefined,{...ctx.account,service:true},{...ctx.account,permissions:['workspace.read']}])
    await assert.rejects(authorize({...ctx,account},'w1'),/DENIED/);
  await assert.rejects(authorize(ctx,'other'),/DENIED/);
});

test('C37 · desvinculação exige confirmação booleana e não reabre a mesma prévia',t=>{
  const f=fixture(t);
  const call=(operation,body={})=>f.cli('config',operation,f.root,put(join(f.dir,'form.json'),body)).body;
  const {revision}=call('read').result;
  const patch={parallelism:{default:2}};
  const {previewId}=call('review',{revision,patch}).result;
  const edit={patch,revision,previewId,operationId:'primeira-edicao'};
  assert.equal(call('apply',edit).error,null);
  const ticket=call('detach').result;
  assert.deepEqual(ticket.previousPatch,patch);
  assert.deepEqual(ticket.nextPatch,{});
  const confirmation={previewId:ticket.previewId,operationId:'voltar-padrao'};
  assert.ok(call('detach',{...confirmation,confirm:'false'}).error);
  assert.equal(call('detach',{...confirmation,operationId:edit.operationId,confirm:true}).error,'CONFLICT');
  assert.equal(call('read').result.config.parallelism.default,2);
  assert.equal(call('detach',{...confirmation,confirm:true}).result.config.parallelism.default,3);
  assert.equal(call('status',{operationId:confirmation.operationId}).result.applied,true);
  assert.equal(call('apply',edit).error,'CONFLICT');
});

test('C15 · simular plano registrado sem aceitar caminho informado pelo dispositivo',t=>{
  const f=fixture(t);
  f.begin();
  const {result}=f.cli('config','read',f.root).body;
  assert.deepEqual(result.plans,[f.plan.runId]);
  const simulate=runId=>f.cli('config','review',f.root,put(join(f.dir,'form.json'),
    {revision:result.revision,patch:{},simulation:{runId}})).body;
  assert.equal(simulate(f.plan.runId).result.simulation.runId,f.plan.runId);
  assert.ok(simulate('../fora').error);
});

test('C18/C37 · revisão inclui a política salva e a recuperação mantém um comprovante no novo vínculo',t=>{
  const f=fixture(t);
  const call=(root,op,body={})=>f.cli('config',op,root,put(join(f.dir,'form.json'),body)).body;
  const {revision}=call(f.root,'read').result;
  const patch={parallelism:{default:2}};
  const {previewId}=call(f.root,'review',{revision,patch}).result;
  const next=call(f.root,'apply',{patch,revision,previewId,operationId:'abrir-vinculo'}).result;
  const folder=join(f.home,'.config','fabrica','projects');
  const file=join(folder,readdirSync(folder).find(n=>n.endsWith('.json')));
  const doc=JSON.parse(readFileSync(file,'utf8'));
  doc.patch.parallelism.default=1;
  writeFileSync(file,JSON.stringify(doc));
  assert.notEqual(call(f.root,'read').result.revision,next.revision);
  const moved=join(f.dir,'movido');
  renameSync(f.root,moved);
  const review=call(moved,'rebind').result;
  assert.deepEqual(review.previousPatch,doc.patch);
  assert.equal(review.after.config.parallelism.default,1);
  const operationId='confirmar-movimento';
  assert.equal(call(moved,'rebind',{confirm:true,previewId:review.previewId,operationId}).error,null);
  assert.equal(call(moved,'status',{operationId}).result.applied,true);
  renameSync(moved,join(f.dir,'original'));
  mkdirSync(moved);
  const replacement=call(moved,'rebind').result;
  assert.equal(replacement.previousPatch.parallelism.default,1);
  assert.equal(replacement.after.config.parallelism.default,3);
  const reset='reiniciar-projeto';
  assert.equal(call(moved,'rebind',{confirm:true,previewId:replacement.previewId,operationId:reset}).error,null);
  assert.equal(call(moved,'status',{operationId:reset}).result.applied,true);
  assert.equal(call(moved,'status',{operationId}).result.applied,false);
});

test('C26 · retirada de pasta ausente apresenta restrições e confirma a operação pela chave',t=>{
  const f=fixture(t);
  const call=(root,op,body={})=>f.cli('config',op,root,put(join(f.dir,'params.json'),body)).body;
  const {revision}=call(f.root,'read').result;
  const patch={restrictions:{capacity:4}};
  const {previewId}=call(f.root,'review',{revision,patch}).result;
  const edit={patch,revision,previewId,operationId:'limitar-capacidade'};
  assert.equal(call(f.root,'apply',edit).error,null);
  renameSync(f.root,join(f.dir,'antiga'));
  const [{key}]=call(f.dir,'diagnose').result.orphans;
  const proposal=call(f.dir,'detach',{key}).result;
  assert.deepEqual(proposal.previousPatch,patch);
  const remove={key,operationId:'retirar-ausente',previewId:proposal.previewId};
  assert.equal(call(f.dir,'status',remove).result.applied,false);
  assert.equal(call(f.dir,'detach',{...remove,confirm:true}).result.detached,true);
  assert.equal(call(f.dir,'status',remove).result.applied,true);
  assert.ok(call(f.dir,'status',{...remove,key:'../fora'}).error);
});
