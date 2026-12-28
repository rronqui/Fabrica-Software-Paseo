import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture } from './v011-config.test.mjs';
import { grantTargets } from '../core/project-grants.mjs';
import { projectCommand } from '../core/project-service.mjs';
import { activeDocuments } from '../core/project-store.mjs';
import { manageEditor } from '../core/monitor-install.mjs';

function setup(t) {
  const f=fixture(t);
  for(const name of ['USERPROFILE','HOME','GIT_CEILING_DIRECTORIES','GIT_CONFIG_GLOBAL','GIT_CONFIG_NOSYSTEM']) {
    const before=process.env[name];
    process.env[name]=f.env[name];
    t.after(()=>{ if(before===undefined) delete process.env[name]; else process.env[name]=before; });
  }
  const command=(action,body={})=>projectCommand(action,f.root,body,'paseo:operador');
  const apply=patch=>{
    const {revision}=command('read');
    const {previewId}=command('preview',{revision,patch});
    return command('apply',{revision,previewId,patch,operationId:'aplicar-projeto'});
  };
  const enroll=()=>{
    const {id,...target}=f.config.targets[0];
    const localTargets=grantTargets(f.root,{accountId:'operador',expiresAt:new Date(Date.now()+3600000).toISOString(),
      targets:[{...target,model:'teste/local'}]});
    apply({localTargets,profiles:{low:{restrictions:{allowedTargets:['medio','alto',localTargets[0].id]}}}});
  };
  return {...f,apply,command,enroll};
}

test('C29 · somente o motor anterior comprovado pode manter políticas v1 ativas',t=>{
  const f=setup(t);
  f.apply({prefer:{target:'alto'}});
  assert.equal(activeDocuments(),1);
  assert.equal(activeDocuments('0.14.0'),1);
  assert.equal(activeDocuments('0.15.0'),0,'a seleção pessoal tem documento e histórico compatíveis');
});

test('C37 · nem a retirada do documento libera a reversão sobre uma demanda v4',async t=>{
  const f=setup(t);
  f.enroll();
  assert.equal(activeDocuments('0.15.0'),1);
  f.begin();
  const run=f.state();
  const {previewId}=f.command('detach');
  // A retirada com veto continua bloqueada. Simular uma política já retirada
  // diretamente no armazenamento para verificar o bloqueio independente do pacote.
  assert.throws(()=>f.command('detach',{previewId,confirm:true,operationId:'retirar-projeto'}),/ACTIVE_CONFLICT/);
  const {detachProject,withProjectLock}=await import('../core/project-store.mjs');
  withProjectLock(f.root,()=>detachProject(f.root));
  // Mesmo uma nova retirada compatível, que substitui a cópia .bak v2,
  // não pode ocultar o checkpoint estendido daquela raiz.
  f.apply({prefer:{target:'alto'}});
  withProjectLock(f.root,()=>detachProject(f.root));
  assert.equal(activeDocuments('0.15.0'),1);
  let calls=0;
  const result=await manageEditor({mode:'rollback',version:'0.16.0',unregistered:true,
    checkFiles(){},prepareReturn:()=>({version:'0.15.0'})},{run(){calls++;},tell(){}});
  assert.equal(result.reason,'ACTIVE_DOCUMENTS');
  assert.equal(calls,0);
  assert.deepEqual(f.state(),run);
});
