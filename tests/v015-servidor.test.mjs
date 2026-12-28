import { test } from 'node:test';
import assert from 'node:assert/strict';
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
  const confirmation={previewId:ticket.previewId,operationId:'voltar-padrao'};
  assert.ok(call('detach',{...confirmation,confirm:'false'}).error);
  assert.equal(call('read').result.config.parallelism.default,2);
  assert.equal(call('detach',{...confirmation,confirm:true}).result.config.parallelism.default,3);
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
