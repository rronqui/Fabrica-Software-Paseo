import assert from 'node:assert/strict';
import { cpSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fixture, put } from './v011-config.test.mjs';
import { green, propose, reviewAndValidate, sharedGreen } from './v011-integration.test.mjs';

test('C18/C30 · a abertura invalida a prévia anterior e a revogação veta promoção sem apagar a aprovação', t => {
  const f=fixture(t);
  const config=(action,body)=>f.cli('config',action,f.root,
    ...(body?[put(join(f.dir,'project.json'),body)]:[])).body;
  const {revision}=config('read').result;
  const patch={restrictions:{capacity:4}};
  const review=()=>config('review',{revision,patch}).result;
  const apply=previewId=>config('apply',{revision,patch,previewId,operationId:'veto-promocao'});
  const first=review();
  const [job]=sharedGreen(f);
  assert.equal(apply(first.previewId).error,'CONFLICT');
  propose(f,job,green);
  f.wave('resume');
  reviewAndValidate(f,2);
  f.wave('resume');
  const now=review();
  assert.equal(now.impacts[0].veto,true);
  assert.equal(apply(now.previewId).error,null);
  const saved=f.state();
  const result=f.run('promote');
  assert.equal(result.code,1);
  assert.equal(result.stderr,'ROUTING_LIVE_VETO');
  const denied=f.state();
  const generation=saved.generation+1;
  assert.notEqual(denied.integrity,saved.integrity);
  assert.match(denied.integrity,/^[a-f0-9]{64}$/);
  assert.ok(Number.isFinite(Date.parse(denied.transition.at)));
  assert.deepEqual(denied,{
    ...saved, generation, previous:saved.integrity, integrity:denied.integrity,
    liveVeto:{generation,reason:'capacity'},
    transition:{generation,at:denied.transition.at,facts:[]},
  });
  assert.equal(f.run('promote').stderr,'ROUTING_LIVE_VETO');
  assert.deepEqual(f.state(),denied);
});

test('C37 · recuperar a pasta movida só com entrega encerrada e cadeia íntegra da mesma raiz física', t => {
  const f=fixture(t);
  const moved=join(f.dir,'movido');
  const call=(root,action,body={})=>f.cli('config',action,root,put(join(f.dir,'form.json'),body)).body;
  const {revision}=call(f.root,'read').result;
  const patch={parallelism:{default:2}};
  const {previewId}=call(f.root,'review',{revision,patch}).result;
  assert.equal(call(f.root,'apply',{revision,patch,previewId,operationId:'configurar-origem'}).error,null);

  const [job]=sharedGreen(f);
  renameSync(f.root,moved);
  assert.equal(call(moved,'rebind').error,'RECOVERY_REQUIRED');
  renameSync(moved,f.root);
  propose(f,job,green);
  f.wave('resume');
  reviewAndValidate(f,2);
  f.wave('resume');
  assert.equal(f.run('promote').code,0);
  assert.equal(f.state().phase,'closed');

  const checkpoints=root=>join(root,'.factory','runs',f.runId,'checkpoints');
  const file=(root,n)=>join(checkpoints(root),n,'checkpoint.json');
  const history=root=>readdirSync(checkpoints(root)).map(n=>[n,readFileSync(file(root,n))]);
  const before=history(f.root);
  renameSync(f.root,moved);
  const copy=join(f.dir,'copia');
  cpSync(checkpoints(moved),checkpoints(copy),{recursive:true});
  assert.equal(call(copy,'read').error,'RECOVERY_REQUIRED');
  assert.equal(call(moved,'read').error,'PROJECT_BINDING_CHANGED');
  const preview=call(moved,'rebind');
  assert.equal(preview.error,null);
  assert.deepEqual(preview.result.impacts,[]);
  const confirm={confirm:true,operationId:'confirmar-mudanca',previewId:preview.result.previewId};
  const ancestor=file(moved,'2');
  const bytes=readFileSync(ancestor);
  writeFileSync(ancestor,'{}');
  assert.equal(call(moved,'rebind',confirm).error,'RECOVERY_REQUIRED');
  writeFileSync(ancestor,bytes);
  assert.equal(call(moved,'rebind',confirm).error,null);
  const view=call(moved,'read').result;
  assert.deepEqual(view.patch,patch);
  assert.deepEqual(view.impacts,[]);
  assert.deepEqual(history(moved),before);
});
