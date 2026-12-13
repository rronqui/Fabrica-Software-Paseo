import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {packageFiles} from '../core/package.mjs';

test('the CLI reports the package version from a different working directory without opening a run',()=>{
  const cli=fileURLToPath(new URL('../bin/factory.mjs',import.meta.url));
  const {version}=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'));
  assert.equal(execFileSync(process.execPath,[cli,'--version'],{
    cwd:dirname(cli),encoding:'utf8'
  }).trim(),version);
});

test('the portable distribution includes the full catalog, links and notices without operational data',()=>{
  const root=fileURLToPath(new URL('..',import.meta.url));
  const files=packageFiles(root);
  assert.equal(files.filter(p=>p.endsWith('/SKILL.md')).length,10);
  assert.equal(files.filter(p=>/^agents\/[^/]+\.md$/.test(p)).length,12);
  for(const p of ['NOTICE','LICENSE','install.mjs','bin/factory.mjs','core/package.mjs','adapters/paseo.mjs'])
    assert.ok(files.includes(p),p);
  for(const file of files){
    assert.doesNotMatch(file,/(^|\/)(\.omp|\.factory|node_modules|\.git|\.env|\.test-temp)(\/|$)/);
    assert.ok(existsSync(resolve(root,file)),file);
    if (!file.endsWith('.md') || file.includes('/LICENSE.')) continue;
    const body=readFileSync(resolve(root,file),'utf8');
    for(const [,link] of body.matchAll(/\]\(([^\s()]+)\)/g)){
      if (/^(https?:|#|mailto:)/.test(link)) continue;
      const target=relative(root,resolve(root,dirname(file),link.split('#')[0])).replaceAll('\\','/');
      assert.ok(files.includes(target) || files.some(path=>path.startsWith(target+'/')),file+' -> '+target);
    }
  }
});
