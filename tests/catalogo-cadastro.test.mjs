import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { projectCommand } from '../core/project-service.mjs';
import { readProject, withProjectLock } from '../core/project-store.mjs';
import { fixture, put, read } from './v011-config.test.mjs';

async function setup(t) {
  const f=fixture(t);
  for(const key of ['HOME','USERPROFILE','GIT_CEILING_DIRECTORIES','GIT_CONFIG_NOSYSTEM','GIT_CONFIG_GLOBAL']) {
    const before=process.env[key];
    process.env[key]=f.env[key];
    t.after(()=>{ if(before===undefined) delete process.env[key]; else process.env[key]=before; });
  }
  const {id,...target}=f.config.targets[0];
  target.model='outro/M:✨[v]';
  target.allowedData=['synthetic','internal'];
  target.cost={amount:2,currency:'USD',unit:'request'};
  const accountId='gestor', actor='paseo:'+accountId;
  const command=(action,input={},user=actor)=>projectCommand(action,f.root,input,user);
  const prepare=(user,authority=target.authority)=>command('prepare',{authority,revision:command('read').revision},user);
  assert.deepEqual(prepare().reservations,[]);
  const {grantTargets,listGrants,revokeTargets}=await import('../core/project-grants.mjs');
  const grant=(targets=[target],expiresAt=new Date(Date.now()+3600000).toISOString())=>
    grantTargets(f.root,{accountId,expiresAt,targets});
  const review=(patch,user)=>command('preview',{revision:command('read').revision,patch},user);
  const apply=({patch,previewId,revision},operationId='cadastro-local')=>command('apply',{patch,previewId,revision,operationId});
  return {...f,target,prepare,grant,listGrants,revokeTargets,command,review,apply};
}

test('C09 · lote privado deduplicado, renovação e perfis sem ampliação implícita',async t=>{
  const f=await setup(t);
  const before=read(f.configFile), tree=fs.readdirSync(f.root);
  assert.equal(readProject(f.root).revision,0);
  assert.throws(()=>f.grant(Array.from({length:51},(_,i)=>({...f.target,service:'s'+i}))),/LIMIT/);
  assert.equal(f.listGrants(f.root).length,0);
  const targets=f.grant([f.target,f.target,{...f.target,service:'outro'}]);
  assert.equal(targets.length,2);
  assert.notEqual(targets[0].id,targets[1].id);
  assert.deepEqual(f.grant(),[targets[0]]);
  assert.deepEqual(f.prepare().reservations,targets);
  assert.deepEqual(f.prepare('paseo:outra').reservations,[]);
  assert.deepEqual(f.prepare(undefined,'outro').reservations,[]);
  const preview=f.review({localTargets:targets});
  assert.equal(readProject(f.root).revision,0);
  const saved=f.apply(preview);
  assert.equal(readProject(f.root).version,2);
  assert.deepEqual(saved.config.targets,[...f.config.targets,...targets]);
  assert.deepEqual(saved.config.profiles,f.config.profiles);
  assert.deepEqual(saved.patch,f.command('read',{},'cli').patch);
  assert.deepEqual(f.apply(preview).appliedRevision,1);
  const other=join(f.dir,'outro');
  fs.mkdirSync(other);
  assert.deepEqual(f.listGrants(other),[]);
  assert.deepEqual(projectCommand('read',other).patch,{});
  assert.deepEqual(fs.readdirSync(f.root),tree);
  assert.equal(read(f.configFile),before);
});

test('C31 · conta, identidade, preço, dados e limites têm precedência sobre o rascunho',async t=>{
  const f=await setup(t);
  const [target]=f.grant();
  const patch={localTargets:[target]};
  for(const actor of ['cli','paseo:outra'])
    assert.throws(()=>f.review(patch,actor),/PROJECT_GRANT_REQUIRED/);
  for(const change of [{id:'inventado'},{authority:'outro'},{service:'novo'},{qualityClass:2},
    {allowedData:['secret']},{cost:{...target.cost,amount:0}},{cost:{...target.cost,unit:'token'}}])
    assert.throws(()=>f.review({localTargets:[{...target,...change}]}),/PROJECT_GRANT_REQUIRED/);
  assert.throws(()=>f.review({...patch,aliases:{[target.id]:'medio'}}),/ROUTING_REFERENCE_INVALID/);
  const reduced={...target,allowedData:['synthetic']};
  delete reduced.cost;
  assert.deepEqual(f.review({localTargets:[reduced,reduced]}).patch.localTargets,[reduced]);
  f.config.restrictions.allowedTargets=['medio','alto'];
  put(f.configFile,f.config);
  assert.throws(()=>f.review(patch),/PROJECT_RESTRICTION_DENIED/);
  assert.deepEqual(f.prepare().reservations,[]);
  assert.equal(readProject(f.root).revision,0);
});

test('C32 · falha de publicação, renovação, revogação sob trava e resposta perdida',async t=>{
  const f=await setup(t);
  const localTargets=f.grant([f.target,{...f.target,service:'outro'}]);
  const [first,other]=localTargets;
  const patch={localTargets,aliases:{reserva:first.id},profiles:{low:{
    restrictions:{allowedTargets:['medio','alto','reserva']},preferByAssignment:{GREEN:'reserva'}}}};
  const stale=f.review(patch);
  f.grant();
  assert.throws(()=>f.apply(stale),/CONFLICT/);
  withProjectLock(f.root,()=>assert.throws(()=>f.revokeTargets(f.root,[other.id]),/PROJECT_BUSY/));
  const current=f.review(patch);
  f.revokeTargets(f.root,[other.id]);
  assert.throws(()=>f.apply(current),/PROJECT_GRANT_REQUIRED|CONFLICT/);
  assert.equal(readProject(f.root).revision,0);
  const preview=f.review({...patch,localTargets:[first]});
  const rename=fs.renameSync;
  const fail=t.mock.method(fs,'renameSync',(from,to)=>{
    if(to.endsWith('.json')) throw Error('falha antes da troca');
    return rename(from,to);
  });
  assert.throws(()=>f.apply(preview),/falha antes da troca/);
  fail.mock.restore();
  assert.equal(readProject(f.root).revision,0);
  const saved=f.apply(preview);
  assert.ok(saved.risks.low.eligibility.some(e=>e.targets.includes(first.id)));
  f.revokeTargets(f.root,[first.id]);
  const suspended=f.command('read');
  assert.notEqual(saved.revision,suspended.revision);
  assert.ok(suspended.warnings.includes('PROJECT_GRANT_REQUIRED'));
  assert.ok(!suspended.config.targets.some(t=>t.id===first.id));
  assert.deepEqual(f.command('status',{operationId:'cadastro-local'}),{applied:true,revision:1});
  assert.equal(f.apply(preview).appliedRevision,1);
  f.apply(f.review({localTargets:[]}),'remover-local');
  assert.equal(f.command('history').history[0].revision,1);
  assert.deepEqual(f.command('history',{restore:1,revision:f.command('read').revision}),{patch:preview.patch});
  assert.throws(()=>f.command('preview',{restore:1,revision:f.command('read').revision}),/PROJECT_GRANT_REQUIRED/);
});

test('C37 · conversão explícita preserva a cópia e recuperação exige concessão atual',async t=>{
  const f=await setup(t);
  const [target]=f.grant();
  f.apply(f.review({parallelism:{default:2}}),'antes-da-reserva');
  const saved=f.apply(f.review({localTargets:[target]}));
  const cli=(action,body)=>f.command(action,body,'cli');
  assert.throws(()=>f.command('downgrade'),/DENIED/);
  const preview=cli('downgrade');
  assert.equal(readProject(f.root).version,2);
  assert.deepEqual(preview.patch,{parallelism:{default:2}});
  const confirm=(action,previewId)=>cli(action,{confirm:true,previewId,operationId:action+'-projeto'});
  confirm('downgrade',preview.previewId);
  const v1=readProject(f.root);
  assert.equal(v1.version,1);
  assert.ok(!JSON.stringify(v1).includes(target.model));
  f.revokeTargets(f.root,[target.id]);
  assert.throws(()=>cli('recover'),/PROJECT_GRANT_REQUIRED/);
  assert.deepEqual(f.grant(),[target]);
  const recovery=cli('recover');
  assert.deepEqual(confirm('recover',recovery.previewId).patch,saved.patch);
  assert.equal(readProject(f.root).version,2);
  assert.ok(f.command('history').history.some(r=>r.revision===1));
});

test('C32/C37 · prazo vencido veta novo efeito e demanda v4 impede retorno incompatível',async t=>{
  const f=await setup(t);
  const {livePolicy}=await import('../core/factory-plan.mjs');
  const expires=Date.now()+3600000;
  const [target]=f.grant([f.target],new Date(expires).toISOString());
  const patch={localTargets:[target],aliases:{novo:target.id},prefer:{target:'novo'},
    profiles:{low:{restrictions:{allowedTargets:['medio','alto','novo']},preferByAssignment:{GREEN:'novo'}}}};
  f.apply(f.review(patch));
  f.begin();
  const run=f.state();
  assert.equal(run.routing.version,4);
  assert.ok(run.routing.policy.targets.some(t=>t.id===target.id));
  assert.equal(livePolicy(run),'manual');
  t.mock.method(Date,'now',()=>expires);
  assert.throws(()=>livePolicy(run),/ROUTING_LIVE_VETO/);
  const current=f.command('read');
  assert.ok(current.impacts.some(i=>i.veto && i.route==='v4'));
  assert.equal(current.config.projectPrefer,null);
  assert.ok(!current.config.profiles.low.preferByAssignment?.GREEN);
  assert.throws(()=>f.command('downgrade',{},'cli'),/PROJECT_DOWNGRADE_BLOCKED/);
  assert.deepEqual(f.state(),run);
});
