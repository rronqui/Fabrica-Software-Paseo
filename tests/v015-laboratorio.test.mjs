import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

test('C19 · o contrato do editor rejeita caminho e ator fornecidos pelo cliente',async()=>{
  const req=createRequire(new URL('../plugins/fabrica-config/package.json',import.meta.url));
  const {buildSync}=req('esbuild');
  const {outputFiles}=buildSync({entryPoints:['plugins/fabrica-config/shared/contract.ts'],bundle:true,platform:'node',write:false,format:'cjs',packages:'external'});
  const mod={exports:{}};
  Function('module','require',outputFiles[0].text)(mod,req);
  const methods=Object.values(mod.exports);
  assert.equal(methods.length,8);
  for(const rpc of methods) {
    assert.deepEqual(rpc.permissions,['daemon.manage']);
    assert.ok(!rpc.input.safeParse({workspaceId:'a',root:'foreign',actor:'user'}).success);
    assert.ok(rpc.input.safeParse({workspaceId:'a'}).success);
  }
  assert.ok(existsSync('docs/configuracoes-ensaio.md'),'Roteiro de prova no laboratório');
});
