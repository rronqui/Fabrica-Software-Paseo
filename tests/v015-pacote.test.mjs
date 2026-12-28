import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { packageFiles } from '../core/package.mjs';
test('R15 · distribuição contém as duas entradas e o motor do editor na versão da Fábrica',async()=>{
  const files=packageFiles('.');
  for(const name of ['server/engine.js','server/binding.ts','index.client.tsx','index.server.ts','paseo-plugin.json','shared/contract.ts'])
    assert.ok(files.includes('plugins/fabrica-config/'+name),name);
  const {version,projectCommand}=await import('../plugins/fabrica-config/server/engine.js');
  assert.equal(version,JSON.parse(readFileSync('package.json')).version);
  assert.equal(typeof projectCommand,'function');
  assert.equal(JSON.parse(readFileSync('plugins/fabrica-config/paseo-plugin.json')).version,version);
});
