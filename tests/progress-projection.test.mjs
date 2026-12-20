import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import { join } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { test } from 'node:test';
import { reconcile } from '../core/dispatch.mjs';
import { begin, requestChange } from '../core/slice.mjs';
import { openRun } from '../core/store.mjs';
import { promote } from '../core/wave.mjs';
import { advance, gates, keys, prefix, setup, starts } from './routing-recovery.test.mjs';
import { fixture } from './routing-revocation.test.mjs';

const scopeKey = Buffer.alloc(32, 0x72);
const marker = 'synthetic-private-progress-detail';

function hmac(value) {
  return createHmac('sha256', scopeKey).update(value).digest('hex');
}

const generation = (root, runId) => join(root, '.factory', 'runs', runId, 'checkpoints', '1');

test('AC15.2 · begin oferece opened depois de publicar a geração inicial', async t => {
  const f = await fixture(t);
  const plan = { ...f.plan, runId: 'projection-opening', demand: { ...f.plan.demand, goal: marker } };
  const offers = [];
  const rows = new Map();
  let inspected = 0;
  const lstat = fs.lstatSync;
  t.mock.method(fs, 'lstatSync', (path, ...args) => {
    if (path === generation(f.root, plan.runId)) inspected++;
    return lstat(path, ...args);
  });
  const reader = openRun(f.root, plan.runId);
  const progress = { scopeKey, destination: { upsert(event) {
    const checksBeforeOffer = inspected;
    const persisted = reader.read();
    reader.confirm(event.revision);
    offers.push({ event, persisted, checksBeforeOffer });
    rows.set(event.key, event);
  } } };
  const writer = openRun(f.root, plan.runId, { progress });
  assert.equal(reader.read().version, 0);
  assert.equal(offers.length, 0);
  const opened = begin(writer, f.root, plan);
  assert.deepEqual(reader.read(), opened);
  assert.equal(offers.length, 1, 'begin deve oferecer opened uma vez após gravar e confirmar');
  const runKey = hmac('fabrica-progress-run-v1');
  const key = hmac(JSON.stringify(['fabrica-progress-event-v1', runKey, 'opened', opened.version]));
  assert.ok(offers[0].checksBeforeOffer >= 2, 'a confirmação deve terminar antes de upsert');
  assert.deepEqual(offers[0].persisted, opened);
  assert.deepEqual(offers[0].event, {
    version: 1, runKey, key, transition: 'opened', revision: opened.version,
    stages: Object.fromEntries(keys.map(stage => [stage, 'pending'])), promotion: 'pending',
  });
  assert.deepEqual(Object.keys(offers[0].event.stages), keys);
  assert.ok(!JSON.stringify(offers[0].event).includes(marker));

  const reopened = openRun(f.root, plan.runId, { progress });
  assert.deepEqual(reopened.read(), opened);
  reopened.confirm(opened.version);
  assert.throws(() => begin(reopened, f.root, plan), /already initialized/);
  const repeated = reopened.save(opened.value, opened.version);
  assert.throws(() => writer.save(opened.value, opened.version));
  assert.deepEqual(reader.read(), repeated);
  assert.equal(offers.length, 1);
  assert.equal(rows.size, 1);

  const store = new URL('../core/store.mjs', import.meta.url).href;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { openRun } from ${JSON.stringify(store)};
    const [root, runId, scope] = process.argv.slice(1);
    const calls = [];
    const run = openRun(root, runId, { progress: { scopeKey: Buffer.from(scope, 'hex'),
      destination: { upsert: event => { calls.push(event); } },
    } });
    const { version } = run.read();
    run.confirm(version);
    console.log(JSON.stringify({ version, calls }));
  `, f.root, plan.runId, scopeKey.toString('hex')], { encoding: 'utf8', timeout: 3000 });
  assert.ifError(child.error);
  assert.equal(child.status, 0);
  assert.deepEqual(JSON.parse(child.stdout), { version: repeated.version, calls: [] });
});

for (const barrier of ['save', 'confirm', 'race']) {
  test(`AC15.2 · abertura não publica quando a barreira ${barrier} perde a geração`, async t => {
    const f = await fixture(t);
    const plan = { ...f.plan, runId: 'projection-barrier' };
    const directory = generation(f.root, plan.runId);
    const offers = [];
    const reader = openRun(f.root, plan.runId);
    const writer = openRun(f.root, plan.runId, { progress: { scopeKey,
      destination: { upsert: event => { offers.push(event); } },
    } });
    let injected = false;
    if (barrier === 'save') {
      const rename = fs.renameSync;
      t.mock.method(fs, 'renameSync', (from, to) => {
        if (to !== directory) return rename(from, to);
        injected = true;
        throw Error(marker);
      });
      assert.throws(() => begin(writer, f.root, plan), { message: marker });
    } else {
      const lstat = fs.lstatSync;
      t.mock.method(fs, 'lstatSync', (path, ...args) => {
        if (path === directory && !injected) {
          injected = true;
          if (barrier === 'confirm') throw Error(marker);
          const opened = reader.read();
          reader.save(opened.value, opened.version);
        }
        return lstat(path, ...args);
      });
      const opened = begin(writer, f.root, plan);
      assert.equal(opened.version, 1);
    }
    assert.ok(injected, `a abertura deve atravessar a barreira ${barrier}`);
    assert.deepEqual(offers, []);
    assert.equal(reader.read().version, { save: 0, confirm: 1, race: 2 }[barrier]);
  });
}

for (const failure of ['disabled', 'throw', 'reject']) {
  test(`AC15.2 · destino ${failure} preserva início, contagem e checkpoint`, async t => {
    const f = await fixture(t);
    const plan = { ...f.plan, runId: 'projection-delivery' };
    const received = [];
    const progress = { scopeKey, destination: { upsert(event) {
      received.push(structuredClone(event));
      event.stages.RED = marker;
      if (failure === 'throw') throw Error(marker);
      return Promise.reject(Error(marker));
    } } };
    const writer = openRun(f.root, plan.runId, failure === 'disabled' ? undefined : { progress });
    begin(writer, f.root, plan);
    const job = await requestChange(writer, f.adapter, 'RED');
    await setImmediate();
    const reader = openRun(f.root, plan.runId);
    const saved = reader.read();
    reader.confirm(saved.version);
    assert.equal(job.state, 'active');
    assert.deepEqual(saved.value.jobs, [job]);
    assert.deepEqual(saved.value.progress, [{ taskId: 'slice', attempt: 0, reentryIds: [] }]);
    assert.equal(f.calls.filter(call => call.operation === 'run').length, 1);
    assert.ok(!JSON.stringify(saved).includes(marker));
    if (failure === 'disabled') {
      assert.deepEqual(received, []);
    } else {
      assert.equal(received[0]?.transition, 'opened');
      const changes = received.slice(1);
      assert.deepEqual(changes.map(event => event.transition), ['stage-changed', 'stage-changed']);
      assert.deepEqual(changes.map(event => event.stages.RED), ['uncertain', 'active']);
      assert.equal(changes.at(-1).revision, saved.version);
      for (const event of received) {
        assert.deepEqual(Object.keys(event).sort(), ['key', 'promotion', 'revision', 'runKey', 'stages', 'transition', 'version']);
        assert.equal(event.key, hmac(JSON.stringify(['fabrica-progress-event-v1', event.runKey, event.transition, event.revision])));
        assert.ok(!JSON.stringify(event).includes(job.executionId));
      }
    }
  });
}

test('AC15.2 · repetição terminal após reabertura e falha de entrega durante promoção', async t => {
  const f = await setup(t);
  await prefix(f, 'validate');
  const job = await f.request('validate');
  const offers = [];
  const rows = new Map();
  const progress = { scopeKey, destination: { upsert(event) {
    offers.push(event);
    rows.set(event.key, event);
    if (event.transition === 'promoted') return Promise.reject(Error(marker));
  } } };
  let run = openRun(f.root, f.plan.runId, { progress });
  f.collect = job => reconcile(run, f.adapter, job.assignmentId);
  const sends = starts(f);
  const done = await advance(f, 'validate', job, { status: 'PASS', gates });
  const terminal = run.read();
  const offeredAfterCollect = offers.length;

  run = openRun(f.root, f.plan.runId, { progress });
  assert.deepEqual(await f.collect(done), done);
  assert.deepEqual(run.read(), terminal);
  assert.equal(offers.length, offeredAfterCollect);
  const decision = promote(run);
  await setImmediate();
  const saved = run.read();
  run.confirm(saved.version);
  assert.equal(decision.status, 'APPROVED');
  assert.deepEqual(saved.value.delivery, decision);
  assert.deepEqual(saved.value.jobs, terminal.value.jobs);
  assert.deepEqual(saved.value.progress, terminal.value.progress);
  assert.equal(starts(f), sends);
  assert.deepEqual(offers.map(event => [event.transition, event.revision, event.promotion]), [
    ['stage-changed', terminal.version, 'pending'], ['promoted', saved.version, 'recorded'],
  ]);
  assert.equal(offers[0].stages.validate, 'completed');
  assert.equal(rows.size, 2);
  assert.ok(!JSON.stringify(offers).includes(decision.validator));
});
