import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { grantProjectTarget, listProjectGrants, projectCommand, revokeProjectGrant } from '../core/project-service.mjs';
import { grantTargets, listGrants, revokeTargets } from '../core/project-grants.mjs';
import { withProjectLock } from '../core/project-store.mjs';
import { fixture, put, read } from './v011-config.test.mjs';

function setup(t) {
  const f=fixture(t);
  for(const key of ['HOME','USERPROFILE','GIT_CEILING_DIRECTORIES','GIT_CONFIG_NOSYSTEM','GIT_CONFIG_GLOBAL']) {
    const before=process.env[key];
    process.env[key]=f.env[key];
    t.after(()=>{ if(before===undefined) delete process.env[key]; else process.env[key]=before; });
  }
  const {id,...target}=f.config.targets[0];
  target.provider='provedor-b';
  const actor='paseo:dono', expiresAt=new Date(Date.now()+3600000).toISOString();
  const revision=()=>projectCommand('watch',f.root).revision;
  const grant=(options={})=>grantProjectTarget(f.root,{actor,target,expiresAt,revision:revision(),...options});
  const prepare=(user=actor)=>projectCommand('prepare',f.root,{authority:target.authority,revision:revision()},user).reservations;
  const list=(options={})=>listProjectGrants(f.root,{actor,revision:revision(),...options});
  const revoke=(id,options={})=>revokeProjectGrant(f.root,{actor,revision:revision(),id,...options});
  return {...f,target,expiresAt,revision,grant,prepare,list,revoke,actor};
}

test('Proprietário confirma uma combinação por conta e projeto, sem aplicar o rascunho nem alterar o pessoal',t=>{
  const f=setup(t), before=read(f.configFile), revision=f.revision();
  f.grant({dryRun:true});
  assert.equal(f.revision(),revision);
  assert.deepEqual(listGrants(f.root),[]);
  withProjectLock(f.root,()=>assert.throws(()=>f.grant(),/PROJECT_BUSY/));
  const saved=f.grant({revision});
  assert.throws(()=>grantTargets(f.root,{accountId:'dono',targets:[f.target],expiresAt:f.expiresAt}),
    /PROJECT_GRANT_CONFLICT/);
  assert.match(saved.target.id,/^local-/);
  assert.notEqual(saved.revision,revision);
  assert.equal(saved.revision,f.revision());
  assert.deepEqual(projectCommand('read',f.root).patch,{});
  assert.deepEqual(f.prepare(),[saved.target]);
  assert.deepEqual(f.prepare('paseo:outra'),[]);
  const other=join(f.dir,'outro');
  mkdirSync(other);
  assert.deepEqual(listGrants(other),[]);
  assert.throws(()=>f.grant({revision,target:{...f.target,model:'novo'}}),/CONFLICT/);
  assert.throws(()=>f.grant({expiresAt:new Date(Date.now()+7200000).toISOString(),
    target:{...f.target,qualityClass:1}}),/PROJECT_GRANT_CONFLICT/);
  assert.equal(saved.revision,f.revision());
  revokeTargets(f.root,[saved.target.id]);
  assert.deepEqual(f.prepare(),[]);
  assert.equal(f.grant().target.id,saved.target.id);
  assert.equal(read(f.configFile),before);
});

test('A tela não promove uma reserva ativa da CLI, não escolhe ID nem aceita identidade inválida',t=>{
  const f=setup(t);
  for(const actor of ['cli','paseo:']) assert.throws(()=>f.grant({actor}),/DENIED/);
  for(const change of [{id:'forjado'},{adapter:'outro'},{authority:''},{qualityClass:4}])
    assert.throws(()=>f.grant({target:{...f.target,...change}}),/PROJECT_GRANT_INVALID/);
  const [reserved]=grantTargets(f.root,{accountId:'dono',expiresAt:f.expiresAt,targets:[f.target]});
  assert.throws(()=>f.grant(),/PROJECT_GRANT_CONFLICT/);
  assert.deepEqual(f.prepare(),[]);
  assert.deepEqual(listGrants(f.root),[{accountId:'dono',target:reserved,expiresAt:f.expiresAt,active:true}]);
});

test('Prévia e escrita mantêm limites globais e da pasta, inclusive dados parcialmente incompatíveis',t=>{
  const f=setup(t);
  const file=join(f.root,'.factory','routing.json');
  const restricted={...f.target,allowedData:['synthetic','internal'],cost:{amount:2,unit:'request',currency:'USD'}};
  const original=f.config.restrictions;
  for(const rule of [{allowedTargets:['medio']},{allowedData:['synthetic']},{maxCost:1},
    {maxQualityClass:2},{minQualityClass:3}]) {
    const target=rule.minQualityClass ? {...restricted,qualityClass:2} : restricted;
    f.config.restrictions={...original,...rule};
    put(f.configFile,f.config);
    assert.throws(()=>f.grant({target,dryRun:true}),/PROJECT_GRANT_RESTRICTED/);
    f.config.restrictions=original;
    put(f.configFile,f.config);
    put(file,{version:1,restrictions:rule});
    assert.throws(()=>f.grant({target}),/PROJECT_GRANT_RESTRICTED/);
    put(file,{version:1,restrictions:{capacity:2}});
  }
  const revision=f.revision();
  f.grant({revision,dryRun:true});
  put(file,{version:1,restrictions:{allowedProviders:['provedor-a']}});
  assert.throws(()=>f.grant({revision}),/CONFLICT/);
  assert.throws(()=>f.grant(),/PROJECT_GRANT_RESTRICTED/);
  assert.deepEqual(listGrants(f.root),[]);
});

test('Teto de preço exige preço comparável e preserva aliases de destinos bloqueados',t=>{
  const f=setup(t);
  const cost={amount:1,unit:'request',currency:'USD'};
  f.config.targets[0].cost=cost;
  f.config.targets.push({...f.target,id:'fora',model:'fora',cost:{...cost,currency:'EUR'}});
  f.config.aliases={outro:'fora'};
  f.config.restrictions.maxCost=1;
  put(f.configFile,f.config);
  assert.throws(()=>f.grant(),/PROJECT_GRANT_RESTRICTED/);
  assert.throws(()=>f.grant({target:{...f.target,cost:{...cost,unit:'token'}}}),/PROJECT_GRANT_RESTRICTED/);
  const saved=f.grant({target:{...f.target,cost}});
  assert.deepEqual(f.prepare(),[saved.target]);
});

test('O proprietário só vê e revoga suas autorizações da tela, preservando a da outra conta no mesmo ID',t=>{
  const f=setup(t), actor='paseo:outra';
  const [cli]=grantTargets(f.root,{accountId:'dono',expiresAt:f.expiresAt,targets:[{...f.target,model:'cli'}]});
  const {target,revision}=f.grant();
  assert.deepEqual(f.list({actor}).grants,[]);
  assert.throws(()=>f.revoke(target.id,{actor}),/PROJECT_GRANT_REQUIRED/);
  assert.throws(()=>f.revoke(cli.id),/PROJECT_GRANT_REQUIRED/);
  assert.equal(f.grant({actor}).target.id,target.id);
  assert.throws(()=>f.list({revision}),/CONFLICT/);
  assert.throws(()=>f.revoke(target.id,{revision}),/CONFLICT/);
  withProjectLock(f.root,()=>assert.throws(()=>f.revoke(target.id),/PROJECT_BUSY/));
  const next=f.revoke(target.id);
  const {grants}=f.list(next);
  assert.equal(grants.length,1);
  assert.deepEqual(grants[0].target,target);
  assert.equal(grants[0].active,false);
  assert.ok(Date.parse(grants[0].revokedAt));
  assert.throws(()=>f.revoke(target.id),/PROJECT_GRANT_REQUIRED/);
  assert.deepEqual(f.list({actor}),{revision:f.revision(),grants:[{target,expiresAt:f.expiresAt,active:true}]});
  assert.ok(listGrants(f.root).some(row=>row.target.id===cli.id && row.active));
});

test('Revogar suspende o único provedor escolhido e reautorizar restaura os perfis sem editar o projeto',t=>{
  const f=setup(t);
  const {target,revision}=f.grant();
  const restrictions={allowedTargets:[target.id]};
  const patch={localTargets:[target],restrictions:{allowedProviders:[target.provider]},
    profiles:{low:{restrictions,preferByAssignment:null},high:{restrictions,defaultTarget:target.id}}};
  const {previewId}=projectCommand('preview',f.root,{patch,revision},f.actor);
  projectCommand('apply',f.root,{patch,revision,previewId,operationId:'aplicar-destino'},f.actor);
  // Uma reserva comum de outra conta não substitui a autorização excepcional.
  grantTargets(f.root,{accountId:'outra',targets:[f.target],expiresAt:f.expiresAt});
  const {revision:suspended}=f.revoke(target.id);
  assert.equal(suspended,f.revision());
  const blocked=projectCommand('read',f.root);
  assert.ok(!blocked.config.targets.some(t=>t.id===target.id));
  assert.ok(blocked.risks.low.error && blocked.risks.high.error);
  const renewed=f.grant({revision:suspended});
  assert.deepEqual(renewed.target,target);
  const current=projectCommand('read',f.root);
  assert.deepEqual(current.patch,patch);
  assert.ok(current.config.targets.some(t=>t.id===target.id));
  t.mock.method(Date,'now',()=>Date.parse(f.expiresAt));
  assert.deepEqual(f.list().grants,[{target,active:false,expiresAt:f.expiresAt}]);
  assert.deepEqual(f.grant({expiresAt:new Date(Date.now()+3600000).toISOString()}).target,target);
});

test('Uma regra da pasta que nomeia o destino suspenso continua válida na reautorização',t=>{
  const f=setup(t);
  const {target,revision}=f.grant();
  const patch={localTargets:[target]};
  const {previewId}=projectCommand('preview',f.root,{patch,revision},f.actor);
  projectCommand('apply',f.root,{patch,revision,previewId,operationId:'aplicar-destino'},f.actor);
  put(join(f.root,'.factory','routing.json'),{version:1,restrictions:{allowedTargets:['medio','alto',target.id]}});
  f.revoke(target.id);
  assert.deepEqual(f.prepare(),[]);
  assert.deepEqual(f.grant().target,target);
});
