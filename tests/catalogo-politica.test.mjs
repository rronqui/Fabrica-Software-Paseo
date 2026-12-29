import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, put } from './v011-config.test.mjs';
import { projectCommand } from '../core/project-service.mjs';

function setup(t) {
  const f=fixture(t);
  for(const key of ['HOME','USERPROFILE','GIT_CEILING_DIRECTORIES','GIT_CONFIG_NOSYSTEM','GIT_CONFIG_GLOBAL']) {
    const before=process.env[key];
    process.env[key]=f.env[key];
    t.after(()=>{ if(before===undefined) delete process.env[key]; else process.env[key]=before; });
  }
  return f;
}

test('C07/12 · substituir um alvo fixo considera dados, piso e custo, sem impor a escolha anterior',async t=>{
  const f=setup(t);
  const {catalogChoices}=await import('../core/project-catalog.mjs');
  f.config.profiles.high.restrictions.allowedTargets=['medio','alto'];
  for (const [i,target] of f.config.targets.entries()) target.cost={amount:i,currency:'USD',unit:'request'};
  put(f.configFile,f.config);
  const choices=(patch={},dataClass='synthetic')=>catalogChoices(f.root,{patch,risk:'high',route:'full',
    dataClass,assignments:['GREEN'],field:'fixed'},'cli').filter(row=>!row.reasons.length).map(row=>row.id);
  assert.deepEqual(choices(),['medio','alto']);
  assert.deepEqual(choices({profiles:{high:{strategy:'fixed',defaultTarget:null}}}),['medio','alto']);
  assert.deepEqual(choices({},'outra'),[]);
  assert.deepEqual(choices({restrictions:{maxCost:0}}),['medio']);
});

test('C11/14/16 · exigir nova prova por seleção e por classe adicional, sem consultar numa redução',async t=>{
  const f=setup(t);
  const {catalogProof}=await import('../core/project-catalog.mjs');
  for(const target of f.config.targets) target.allowedData.push('internal');
  put(f.configFile,f.config);
  const saved=projectCommand('read',f.root);
  const preview=patch=>projectCommand('preview',f.root,{revision:saved.revision,patch});
  const proof=(a,b)=>catalogProof(a,b).map(row=>row.id).sort();
  const limited=preview({restrictions:{allowedData:['synthetic']}});
  assert.deepEqual(proof(saved,limited),[]);
  assert.deepEqual(proof(limited,saved),['alto','medio']);
  assert.deepEqual(proof(saved,preview({parallelism:{default:2}})),[]);
  assert.deepEqual(proof(saved,preview({profiles:{low:{preferByAssignment:{GREEN:'medio'}}}})),['medio']);
});

test('C35 · comparar com o despacho quando o preferido não está disponível',t=>{
  const f=setup(t);
  const before=projectCommand('read',f.root);
  const runtime={at:Date.now(),providers:{'provedor-a':{status:'ok',defaultMode:'modo-a',
    models:{'modelo-a':{status:'ok',efforts:['medium']}}}}};
  const args={revision:before.revision,patch:{},simulation:{risk:'low'}};
  const result=projectCommand('preview',f.root,args,'cli',runtime).simulation;
  const row=result.eligibility.find(r=>r.assignment==='GREEN');
  assert.equal(row.preferred,'alto');
  assert.equal(row.selected,'medio');
  assert.deepEqual(row.alternatives,[]);
  assert.match(row.blockers.join(' '),/EFFORT_UNANNOUNCED/);
});

test('C06/C14 · ampliação em classe secundária não mistura hosts e exige prova ao reativar',async t=>{
  const f=setup(t);
  const {catalogChoices,catalogProof}=await import('../core/project-catalog.mjs');
  for(const [id,authority] of [['foreign','local-b'],['extra','local-a']]) {
    f.config.targets.push({...f.config.targets[0],id,authority,model:id,allowedData:['internal']});
  }
  const allowedTargets=['medio','alto','foreign'];
  f.config.profiles.low.restrictions.allowedTargets=allowedTargets;
  put(f.configFile,f.config);
  const saved=projectCommand('read',f.root);
  const patch={profiles:{low:{restrictions:{allowedTargets:[...allowedTargets,'extra']}}}};
  const proposal=projectCommand('preview',f.root,{revision:saved.revision,patch});
  assert.throws(()=>catalogProof(saved,proposal),/ROUTING_POLICY_EMPTY/);
  const rows=catalogChoices(f.root,{patch,risk:'low',route:'full',dataClass:'internal',field:'prefer'},'cli');
  assert.ok(rows.every(r=>!r.assignments.length));
  assert.deepEqual(catalogProof(proposal,saved).map(t=>t.id),['foreign']);
});

test('C11 · apelido alterado exige oferta do destino até quando o perfil não o escolhe',async t=>{
  const f=setup(t);
  const {catalogProof}=await import('../core/project-catalog.mjs');
  f.config.targets.push({...f.config.targets[0],id:'extra',model:'extra'});
  f.config.profiles.low.restrictions.allowedTargets=['medio','alto'];
  put(f.configFile,f.config);
  const {revision}=projectCommand('read',f.root);
  const at=id=>projectCommand('preview',f.root,{revision,patch:{
    aliases:{fast:id},profiles:{low:{preferByAssignment:{GREEN:'fast'}}}}});
  assert.deepEqual(catalogProof(at('medio'),at('extra')).map(t=>t.id),['extra']);
});

test('C35 · uma coleta de outro host não comprova seleção nem alternativas',t=>{
  const f=setup(t);
  const before=projectCommand('read',f.root);
  const runtime={authority:'outro-host',at:Date.now(),providers:{'provedor-a':{status:'ok',defaultMode:'modo-a',
    models:{'modelo-a':{status:'ok',efforts:['medium']}}}}};
  const args={revision:before.revision,patch:{},simulation:{risk:'low'}};
  const result=projectCommand('preview',f.root,args,'cli',runtime).simulation;
  assert.ok(result.eligibility.every(r=>!r.selected&&!r.alternatives.length&&r.blockers.length));
});
