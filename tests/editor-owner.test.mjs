import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {fixture,put} from './v011-config.test.mjs';
import {projectCommand} from '../core/project-service.mjs';
import {revokeTargets} from '../core/project-grants.mjs';

const req=createRequire(resolve('plugins/fabrica-config/package.json'));
const bundled=await req('esbuild').build({entryPoints:['plugins/fabrica-config/client/model.ts'],write:false,bundle:true,format:'esm'});
const {grantDraft,providerScope}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].contents).toString('base64'));

test('A escolha troca só a atividade pedida, preserva o rascunho e evita duplicatas',()=>{
  const saved={base:{targets:[],restrictions:{allowedProviders:['codex']},profiles:{low:{restrictions:{allowedTargets:['alto']}}}}};
  const draft={parallelism:{default:2},profiles:{high:{defaultTarget:'alto'}}};
  const target={id:'local-1',provider:'claude',allowedData:['internal']};
  const selection={risk:'low',field:'prefer',assignment:'requirements',dataClass:'internal'};
  const change=grantDraft(saved,draft,target,selection);
  assert.equal(change.profiles.low.preferByAssignment.requirements,target.id);
  assert.deepEqual(change.profiles.low.restrictions.allowedTargets,['alto','local-1']);
  assert.deepEqual(change.profiles.high,draft.profiles.high);
  assert.equal(change.parallelism.default,2);
  assert.deepEqual(grantDraft(saved,change,target,selection),change);
  assert.equal(draft.localTargets,undefined);
  assert.deepEqual(saved.base.restrictions.allowedProviders,['codex']);
  const general=grantDraft(saved,draft,target,{risk:'low',field:'general',dataClass:'internal'});
  assert.equal(general.prefer.target,target.id);
  assert.deepEqual(general.profiles.low.restrictions.allowedTargets,['alto',target.id]);
  assert.deepEqual(general.profiles.high,draft.profiles.high);
});

test('Três provedores no mesmo perfil persistem por atividade sem alterar o cadastro pessoal',async t=>{
  const f=fixture(t);
  for(const key of ['HOME','USERPROFILE','GIT_CEILING_DIRECTORIES','GIT_CONFIG_NOSYSTEM','GIT_CONFIG_GLOBAL']){
    const previous=process.env[key]; process.env[key]=f.env[key];
    t.after(()=>{if(previous===undefined)delete process.env[key];else process.env[key]=previous});
  }
  const {grantProjectTarget}=await import('../core/project-service.mjs');
  const actor='paseo:owner',call=(op,input={})=>projectCommand(op,f.root,input,actor);
  const original=readFileSync(f.configFile);
  const before=call('read');
  const {id,...baseTarget}=f.config.targets[0];
  const select=assignment=>({risk:'low',field:'prefer',assignment,dataClass:'synthetic'});
  let patch=grantDraft(before,{restrictions:{allowedProviders:[baseTarget.provider]}},f.config.targets[1],select('requirements'));
  let revision=before.revision;
  const expected={requirements:f.config.targets[1].id};
  for(const [provider,assignment,effort] of [['b','validate','high'],['c','RED','medium']]){
    const target={...baseTarget,provider,model:'modelo-'+provider,effort,allowedData:['synthetic']};
    const g=grantProjectTarget(f.root,{actor,revision,target,expiresAt:new Date(Date.now()+86400000).toISOString()});
    revision=g.revision;
    patch=grantDraft(before,patch,g.target,{field:'restriction',dataClass:'synthetic'});
    patch=grantDraft(before,patch,g.target,select(assignment));
    expected[assignment]=g.target.id;
  }
  const {previewId}=call('preview',{revision,patch});
  call('apply',{operationId:'owner-mix-2026',patch,revision,previewId});
  const current=call('read');
  assert.deepEqual(providerScope(current,current.patch,'low').allowed,[baseTarget.provider,'b','c']);
  for(const [key,targetId] of Object.entries(expected)){
    assert.equal(current.patch.profiles.low.preferByAssignment[key],targetId);
    assert.ok(current.risks.low.eligibility.find(row=>row.assignment===key).targets.includes(targetId));
  }
  assert.deepEqual(readFileSync(f.configFile),original);
});

test('Somente a combinação confirmada entra no projeto e na simulação',async t=>{
  const f=fixture(t);
  for(const k of ['HOME','USERPROFILE','GIT_CEILING_DIRECTORIES','GIT_CONFIG_NOSYSTEM','GIT_CONFIG_GLOBAL']){
    const old=process.env[k]; process.env[k]=f.env[k];
    t.after(()=>{if(old===undefined)delete process.env[k];else process.env[k]=old});
  }
  const {grantProjectTarget}=await import('../core/project-service.mjs');
  const actor='paseo:owner',call=(op,input={})=>projectCommand(op,f.root,input,actor);
  const {id,...target}=f.config.targets[0];
  const provider='claude';
  Object.assign(target,{provider,model:'fable',qualityClass:3,allowedData:['synthetic']});
  f.config.targets.push({...target,model:'nao-concedido',id:'extra'});
  f.config.restrictions.allowedProviders=[f.config.targets[0].provider];
  put(f.configFile,f.config);
  const global=readFileSync(f.configFile);
  const before=call('read');
  const g=grantProjectTarget(f.root,{actor,revision:before.revision,target,expiresAt:new Date(Date.now()+86400000).toISOString()});
  const patch=grantDraft(before,{},g.target,{risk:'low',field:'prefer',assignment:'requirements',dataClass:'synthetic'});
  const {previewId,revision}=call('preview',{revision:g.revision,patch});
  call('apply',{operationId:'owner-one-2026',patch,revision,previewId});
  const current=call('read');
  assert.ok(current.config.restrictions.allowedProviders.includes(provider));
  assert.ok(!current.config.restrictions.allowedTargets.includes('extra'));
  assert.ok(current.risks.low.eligibility.find(e=>e.assignment==='requirements').targets.includes(g.target.id));
  assert.deepEqual(readFileSync(f.configFile),global);
  revokeTargets(f.root,[g.target.id]);
  const after=call('read');
  assert.ok(!after.config.targets.some(t=>t.id===g.target.id));
  assert.ok(!after.config.restrictions.allowedProviders.includes(provider));
});
