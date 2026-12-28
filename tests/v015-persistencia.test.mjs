import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, renameSync, rmSync, existsSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

async function fixture(t) {
  const home = mkdtempSync(join(tmpdir(),'perfil-'));
  const root = join(home,'app');
  mkdirSync(root);
  const key = process.platform==='win32'?'USERPROFILE':'HOME';
  const old = process.env[key];
  process.env[key] = home;
  t.after(()=>{process.env[key]=old;rmSync(home,{recursive:true,force:true});});
  const api = await import('../core/project-store.mjs').catch(e=>{
    if(e.code!=='ERR_MODULE_NOT_FOUND') throw e;
    return {};
  });
  assert.equal(typeof api.readProject,'function','leitura de configuração por projeto');
  return {home,root,...api};
}

test('C02/C17/C18 · leitura sem efeitos, exclusão e publicação por revisão',async t=>{
  const f=await fixture(t);
  const empty=f.readProject(f.root);
  assert.equal(empty.revision,0);
  assert.ok(!existsSync(join(f.home,'.config')));
  const patch={parallelism:{default:2}};
  f.withProjectLock(f.root,()=>{
    assert.throws(()=>f.withProjectLock(f.root,()=>{}),/BUSY/);
    f.writeProject(f.root,{...empty,revision:1,patch});
  });
  assert.deepEqual(f.readProject(f.root).patch,patch);
  assert.equal(f.activeDocuments(),1);
  assert.ok(!existsSync(join(f.root,'.factory')));
  assert.throws(()=>f.withProjectLock(f.root,()=>f.writeProject(f.root,{...empty,revision:2,patch:{x:'x'.repeat(1048576)}})));
  assert.equal(f.readProject(f.root).revision,1);
});

test('C37 · mover, revincular e substituir uma raiz não transfere autonomia',async t=>{
  const f=await fixture(t);
  const moved=join(f.home,'moved');
  const save=()=>f.writeProject(f.root,{...f.readProject(f.root),revision:1,patch:{autonomy:'advance'}});
  f.withProjectLock(f.root,save);
  renameSync(f.root,moved);
  assert.throws(()=>f.readProject(moved),/PROJECT_BINDING_CHANGED/);
  const ticket=f.bindingInfo(moved);
  f.rebindProject(moved,ticket.digest);
  assert.equal(f.readProject(moved).patch.autonomy,'advance');
  renameSync(moved,f.root);
  mkdirSync(moved);
  assert.throws(()=>f.readProject(moved),/PROJECT_BINDING_CHANGED/);
  f.rebindProject(moved,f.bindingInfo(moved).digest);
  assert.deepEqual(f.readProject(moved).patch,{});
  assert.equal(f.activeDocuments(),0);
});

test('C19 · recusar redirecionamento do perfil antes de escrever',async t=>{
  const f=await fixture(t);
  const target=join(f.home,'other');
  mkdirSync(target);
  symlinkSync(target,join(f.home,'.config'),'junction');
  assert.throws(()=>f.withProjectLock(f.root,()=>{}),/CONFIG_UNSAFE/);
  assert.ok(!existsSync(join(target,'fabrica')));
});

test('C26 · retirar e recriar não reutiliza a geração de prévias anteriores',async t=>{
  const f=await fixture(t);
  const seen=new Set();
  for(let i=0;i<2;i++) {
    const empty=f.readProject(f.root);
    assert.ok(!seen.has(empty.binding),'uma prévia já retirada não pode voltar a ser válida');
    seen.add(empty.binding);
    f.withProjectLock(f.root,()=>{
      f.writeProject(f.root,{...empty,revision:1,patch:{autonomy:'advance'}});
      const saved=f.readProject(f.root);
      assert.ok(!seen.has(saved.binding),'nova publicação precisa de outra geração');
      seen.add(saved.binding);
      f.detachProject(f.root);
    });
  }
  assert.ok(!seen.has(f.readProject(f.root).binding));
});

test('C37 · falha após publicar a mudança bloqueia o destino até reconfirmação, sem afetar outro projeto',async t=>{
  const f=await fixture(t);
  const moved=join(f.home,'moved'),other=join(f.home,'other');
  mkdirSync(other);
  const patch={restrictions:{capacity:2}};
  f.withProjectLock(f.root,()=>f.writeProject(f.root,{...f.readProject(f.root),revision:1,patch}));
  renameSync(f.root,moved);
  const ticket=f.bindingInfo(moved).digest;
  const rename=fs.renameSync;
  const fault=t.mock.method(fs,'renameSync',(from,to)=>{
    if(to.endsWith('.json.bak')) throw Error('DISK_FULL');
    rename(from,to);
  });
  const receipt={id:'operacao-original',proof:'previa',writer:'conta',revision:2};
  assert.throws(()=>f.rebindProject(moved,ticket,receipt),/DISK_FULL/);
  fault.mock.restore();
  assert.throws(()=>f.readProject(moved),/RECOVERY_REQUIRED/);
  assert.equal(f.readProject(other).revision,0);
  assert.equal(f.bindingInfo(moved).digest,ticket);
  assert.throws(()=>f.rebindProject(moved,'outro'),/CONFLICT/);
  assert.throws(()=>f.rebindProject(moved,ticket,{...receipt,id:'outra-operacao'}),/CONFLICT/);
  f.rebindProject(moved,ticket,receipt);
  assert.equal(f.readProject(moved).receipts[0].id,receipt.id);
  assert.equal(f.activeDocuments(),1);
  assert.equal(f.readProject(moved).revision,2);
  assert.deepEqual(f.readProject(moved).patch,patch);
});

test('C20 · documento ilegível impede a própria leitura, sem impedir projeto independente',async t=>{
  const f=await fixture(t);
  f.withProjectLock(f.root,()=>f.writeProject(f.root,{...f.readProject(f.root),revision:1}));
  const dir=join(f.home,'.config','fabrica','projects');
  writeFileSync(join(dir,fs.readdirSync(dir).find(n=>n.endsWith('.json'))),'{');
  assert.throws(()=>f.readProject(f.root),/PROJECT_CONFIG_INVALID/);
  const other=join(f.home,'second');
  mkdirSync(other);
  assert.doesNotThrow(()=>f.readProject(other));
  assert.equal(f.readProject(other).revision,0);
});

test('C37 · retomar com a mesma confirmação após morte do processo com as duas travas',async t=>{
  const f=await fixture(t);
  const moved=join(f.home,'renomeado');
  const patch={restrictions:{capacity:1}};
  f.withProjectLock(f.root,()=>f.writeProject(f.root,{...f.readProject(f.root),revision:1,patch}));
  renameSync(f.root,moved);
  const ticket=f.bindingInfo(moved).digest;
  const store=new URL('../core/project-store.mjs',import.meta.url).href;
  const code=`
    import fs from 'node:fs';
    import { rebindProject } from ${JSON.stringify(store)};
    const rename=fs.renameSync;
    fs.renameSync=(from,to)=>{
      if(to.endsWith('.json.bak')) process.exit(33);
      rename(from,to);
    };
    rebindProject(process.argv[1],process.argv[2]);
  `;
  const child=spawnSync(process.execPath,['--input-type=module','-e',code,moved,ticket],
    {windowsHide:true,encoding:'utf8',timeout:10000,env:{...process.env,HOME:f.home,USERPROFILE:f.home}});
  assert.equal(child.status,33,child.stderr);
  assert.throws(()=>f.readProject(moved),/RECOVERY_REQUIRED/);
  assert.doesNotThrow(()=>f.rebindProject(moved,ticket));
  assert.deepEqual(f.readProject(moved).patch,patch);
  assert.equal(f.activeDocuments(),1);
});
