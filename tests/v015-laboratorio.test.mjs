import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { authorize } from '../core/project-access.mjs';
import { projectRoot } from '../core/project-store.mjs';
import { id } from '../core/routing-schema.mjs';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';

test('C19 · o contrato do editor rejeita caminho e ator fornecidos pelo cliente',async()=>{
  const req=createRequire(new URL('../plugins/fabrica-config/package.json',import.meta.url));
  const {buildSync}=req('esbuild');
  const {outputFiles}=buildSync({entryPoints:['plugins/fabrica-config/shared/contract.ts'],bundle:true,platform:'node',write:false,format:'cjs',packages:'external'});
  const mod={exports:{}};
  Function('module','require',outputFiles[0].text)(mod,req);
  const methods=Object.values(mod.exports);
  assert.equal(methods.length,12);
  for(const rpc of methods) {
    assert.deepEqual(rpc.permissions,['daemon.manage']);
    const input={workspaceId:'a'};
    if(rpc.name==='config.catalog') Object.assign(input,{version:1,op:'browse',revision:'r1'});
    if(rpc.name==='config.local-targets') Object.assign(input,{version:1,op:'review',revision:'r1',patch:{}});
    if(rpc.name==='config.grant') Object.assign(input,{version:1,op:'confirm',revision:'r1',previewId:'p1'});
    if(rpc.name==='config.grants') Object.assign(input,{version:1,op:'list',revision:'r1'});
    assert.ok(!rpc.input.safeParse({...input,root:'foreign',actor:'user'}).success);
    assert.ok(rpc.input.safeParse(input).success);
  }
  assert.ok(existsSync('docs/configuracoes-ensaio.md'),'Roteiro de prova no laboratório');
});

test('C19 · RPC revalida o acesso e a conta entre prévia e gravação',async()=>{
  const req=createRequire(new URL('../plugins/fabrica-config/package.json',import.meta.url));
  const {buildSync}=req('esbuild');
  const {outputFiles}=buildSync({entryPoints:['plugins/fabrica-config/index.server.ts'],bundle:true,
    platform:'node',write:false,format:'cjs',packages:'external',external:['./server/binding','./server/engine.js']});
  const hash=v=>createHash('sha256').update(v).digest('hex');
  const version=JSON.parse(readFileSync('package.json')).version;
  const binding={version,cli:resolve('bin/factory.mjs'),profile:hash(realpathSync.native(homedir())),
    service:hash(readFileSync('core/project-service.mjs'))};
  const mod={exports:{}},handlers=new Map();
  const commands=[];
  const engine={version,authorize,projectRoot,id,catalogProof:()=>[],projectCommand(action){
    commands.push(action);
    if(action==='read') return {revision:'r1',patch:{}};
    if(action==='status') return {applied:false};
    return action==='preview'?{revision:'r1',previewId:'prova',patch:{autonomy:'manual'}}:{};
  }};
  Function('module','require',outputFiles[0].text)(mod,id=>id==='./server/binding'?binding:
    id==='./server/engine.js'?engine:req(id));
  const dispose=mod.exports.default({host:{id:'lab'},handle:(rpc,fn)=>handlers.set(rpc.name,fn)});
  const account={id:'principal',service:false,permissions:['workspace.read','daemon.manage']};
  const ctx={account,paseo:{hosts:{list:async()=>({self:{serverId:'lab'}})},
    workspaces:{ref:id=>({refresh:async()=>({id,workspaceDirectory:resolve("tests")})})}}};
  const request={workspaceId:'projeto',revision:'r1'};
  const preview=await handlers.get('config.preview')({...request,patch:{autonomy:'manual'}},ctx);
  assert.equal(preview.ok,true);
  const apply=()=>handlers.get('config.apply')({...request,previewId:preview.data.previewId,operationId:'confirmacao-rpc'},ctx);
  ctx.account={...account,permissions:['workspace.read']};
  assert.equal((await apply()).error,'DENIED');
  ctx.account={...account,id:'outra'};
  assert.equal((await apply()).error,'CONFLICT');
  assert.deepEqual(commands,['preview','read']);
  ctx.account=account;
  assert.equal((await apply()).ok,true);
  assert.deepEqual(commands,['preview','read','status','preview','read','apply']);
  dispose();
});
