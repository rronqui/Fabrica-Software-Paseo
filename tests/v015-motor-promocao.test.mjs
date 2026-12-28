import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { fixture, put } from './v011-config.test.mjs';
import { green, propose, reviewAndValidate, sharedGreen } from './v011-integration.test.mjs';

test('C18/C30 · a abertura invalida a prévia anterior e a revogação veta promoção sem apagar a aprovação', t => {
  const f=fixture(t);
  const config=(action,body)=>f.cli('config',action,f.root,
    ...(body?[put(join(f.dir,'project.json'),body)]:[])).body;
  const {revision}=config('read').result;
  const patch={restrictions:{capacity:4}};
  const review=()=>config('review',{revision,patch}).result;
  const apply=previewId=>config('apply',{revision,patch,previewId,operationId:'veto-promocao'});
  const first=review();
  const [job]=sharedGreen(f);
  assert.equal(apply(first.previewId).error,'CONFLICT');
  propose(f,job,green);
  f.wave('resume');
  reviewAndValidate(f,2);
  f.wave('resume');
  const now=review();
  assert.equal(now.impacts[0].veto,true);
  assert.equal(apply(now.previewId).error,null);
  const saved=f.state();
  assert.equal(f.run('promote').stderr,'ROUTING_LIVE_VETO');
  assert.deepEqual(f.state(),saved);
});
