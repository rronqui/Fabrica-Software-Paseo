import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { routingError } from '../core/routing-authority.mjs';
import { routingOperation } from '../core/routing-operation.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { targets } from './routing-decision.test.mjs';
import { prefix, setup, starts } from './routing-recovery.test.mjs';

const technical = 'review-technical';
const requirements = 'review-requirements';
const conflict = 'ROUTING_RESERVATION_CONFLICT';
const invalid = 'ROUTING_CHECKPOINT_INVALID';
const veto = 'ROUTING_LIVE_VETO';

async function observeReview(t, change) {
  const f = await setup(t);
  await prefix(f, technical);
  const first = await f.request(technical);
  const second = await f.request(requirements);

  const store = openRun(f.root, f.plan.runId);
  const before = store.read();
  const revision = before.value.integration.revision;
  assert.equal(inventory(f.root).digest, revision);
  for (const job of [first, second]) {
    assert.equal(job.state, 'active');
    assert.equal(job.revision, revision);
    assert.ok(job.executionId && job.correlation);
  }
  assert.notEqual(first.correlation, second.correlation);
  const sent = starts(f);
  const confirmations = [];
  let confirmingFinal = false;
  let edited = false;
  let published;
  const source = join(f.root, 'source.mjs');

  if (change === 'edit') {
    const checkpoint = join(f.root, '.factory', 'runs', f.plan.runId, 'checkpoints',
      String(before.version), 'checkpoint.json');
    const open = fs.openSync;
    const read = fs.readFileSync;
    let descriptor;
    t.mock.method(fs, 'openSync', (path, ...args) => {
      const fd = open(path, ...args);
      if (confirmingFinal && path === checkpoint) descriptor = fd;
      return fd;
    });
    t.mock.method(fs, 'readFileSync', (file, ...args) => {
      const bytes = read(file, ...args);
      if (confirmingFinal && descriptor !== undefined && file === descriptor && !edited) {
        fs.writeFileSync(source, 'export const value = 3;\n');
        edited = true;
      }
      return bytes;
    });
  }

  const run = {
    ...store,
    confirm(version) {
      confirmations.push(version);
      // As duas barreiras de cada eixo antecedem a confirmação comum.
      if (confirmations.length !== 5) return store.confirm(version);
      confirmingFinal = true;
      try {
        if (change === 'conflict') published = store.save(before.value, before.version);
        store.confirm(version);
        if (change === 'advance') published = store.save(before.value, before.version);
      } finally {
        confirmingFinal = false;
      }
    },
  };
  const result = await routingOperation(run, before, 'review', ['both']);
  assert.deepEqual(confirmations, Array(5).fill(before.version));
  assert.equal(starts(f), sent);
  const after = store.read();
  assert.deepEqual(after.value, before.value);
  assert.equal(after.version, before.version + (change === 'conflict' || change === 'advance' ? 1 : 0));
  if (published) assert.deepEqual(after, published);
  if (change === 'edit') {
    assert.ok(edited, 'a edição ocorreu durante a leitura do store na confirmação final');
    assert.notEqual(inventory(f.root).digest, revision);
  } else {
    assert.equal(inventory(f.root).digest, revision);
  }
  assert.equal(result.body.version, 1);
  assert.equal(result.body.operation, 'review');
  return result;
}

test('AC11.3 · detecta edição persistente durante a confirmação comum', async t => {
  const result = await observeReview(t, 'edit');
  const { technical, requirements } = result.body.axes;
  assert.equal(technical.status, 'active');
  assert.equal(requirements.status, 'active');
  assert.equal(result.exitCode, 1, 'a edição durante a confirmação deve impedir o falso sucesso');
  assert.ok([technical.error, requirements.error].includes('ROUTING_STALE'));
});

test('AC11.3 · conflito na confirmação comum deixa ambos os eixos sem confirmação', async t => {
  const result = await observeReview(t, 'conflict');
  assert.equal(result.exitCode, 1);
  assert.deepEqual(result.body.axes, {
    technical: { status: 'unconfirmed', error: conflict },
    requirements: { status: 'unconfirmed', error: conflict },
  });
});

for (const [name, change] of [
  ['conserva a visão quando a geração avança após o ponto confirmado', 'advance'],
  ['confirma os dois envios ativos com candidata estável', 'none'],
]) {
  test('AC11.3 · ' + name, async t => {
    const result = await observeReview(t, change);
    assert.equal(result.exitCode, 0);
    assert.deepEqual(result.body.axes, {
      technical: { status: 'active', error: null },
      requirements: { status: 'active', error: null },
    });
  });
}

for (const authenticated of [true, false]) {
  test('AC14.7.7: final review reread with ' + (authenticated ? 'authenticated' : 'generic') + ' error', async t => {
    const f = await setup(t);
    await prefix(f, technical);
    await f.request(technical);
    await f.request(requirements);
    const before = f.run.read();
    const calls = f.calls.length;
    const invalid = 'ROUTING_CHECKPOINT_INVALID';
    let reads = 0;
    const run = {
      ...f.run,
      read() {
        if (++reads === 5) throw authenticated ? routingError(invalid) : Error('Synthetic read failure');
        return f.run.read();
      },
    };
    const result = await routingOperation(run, before, 'review', ['both']);
    assert.equal(reads, 5);
    assert.equal(f.calls.length, calls);
    assert.deepEqual(f.run.read(), before);
    assert.equal(result.exitCode, 1);
    const code = authenticated ? invalid : conflict;
    assert.deepEqual(result.body, {
      version: 1, operation: 'review',
      axes: {
        technical: { status: 'unconfirmed', error: code },
        requirements: { status: 'unconfirmed', error: code },
      },
    });
    if (authenticated) assert.equal(result.diagnostic, undefined);
  });
}

for (const [failure, diagnostic] of [
  ['authenticated reread', invalid],
  ['generic reread', undefined],
  ['authenticated confirmation with stale candidate', 'ROUTING_STALE\n' + invalid],
]) {
  test('AC14.7.7: review both preserves both vetoes after ' + failure, async t => {
    const f = await setup(t);
    await prefix(f, technical);
    f.writeRegistry({ targets: targets.slice(1, 2) });
    const before = f.run.read();
    const sent = starts(f);
    const confirmations = [];
    const finalConfirmation = failure === 'authenticated confirmation with stale candidate';
    let faults = 0;
    const run = {
      ...f.run,
      read() {
        if (confirmations.length === 4) {
          if (!finalConfirmation) {
            faults++;
            throw failure === 'generic reread' ? Error('Synthetic read failure') : routingError(invalid);
          }
          fs.writeFileSync(join(f.root, 'source.mjs'), 'export const value = 3;\n');
        }
        return f.run.read();
      },
      confirm(version) {
        confirmations.push(version);
        if (finalConfirmation && confirmations.length === 5) {
          faults++;
          throw routingError(invalid);
        }
        return f.run.confirm(version);
      },
    };

    const result = await routingOperation(run, before, 'review', ['both']);
    assert.equal(faults, 1);
    assert.deepEqual(confirmations, Array(finalConfirmation ? 5 : 4).fill(before.version));
    assert.equal(starts(f), sent);
    assert.deepEqual(f.run.read(), before);
    assert.equal(result.exitCode, 1);
    assert.deepEqual(result.body, {
      version: 1, operation: 'review',
      axes: {
        technical: { status: 'unconfirmed', error: veto },
        requirements: { status: 'unconfirmed', error: veto },
      },
    });
    assert.equal(result.diagnostic, diagnostic);
  });
}

for (const loseResponse of [false, true]) {
  test('AC14.7.7: single review preserves the recorded ' + (loseResponse ? 'uncertain start' : 'active send'),
    async t => {
      const f = await setup(t);
      await prefix(f, technical);
      const before = f.run.read();
      const sent = starts(f);
      if (loseResponse) f.hooks.run = () => { throw Error('Synthetic submission failure'); };
      const state = loseResponse ? 'unknown' : 'active';
      let recorded;
      let faults = 0;
      const run = {
        ...f.run,
        save(value, version) {
          const saved = f.run.save(value, version);
          const last = saved.value.jobs.at(-1);
          if (last.routingKey === technical && last.state === state) recorded = saved;
          return saved;
        },
        read() {
          if (recorded) {
            faults++;
            throw routingError(invalid);
          }
          return f.run.read();
        },
      };

      const result = await routingOperation(run, before, 'review', ['technical']);
      assert.equal(faults, 1);
      assert.equal(starts(f), sent + 1);
      assert.equal(recorded.version, before.version + 2);
      assert.deepEqual(f.run.read(), recorded);
      const last = recorded.value.jobs.at(-1);
      if (loseResponse) assert.deepEqual(last.startSettled, { correlation: last.correlation });
      else assert.ok(last.executionId);
      assert.equal(result.exitCode, 1);
      assert.deepEqual(result.body, {
        version: 1, operation: 'review', stage: technical, status: 'unconfirmed',
        error: loseResponse ? 'ROUTING_START_UNCONFIRMED' : invalid,
      });
      assert.equal(result.diagnostic, loseResponse ? invalid : undefined);
    });
}

test('AC14.7.7: single review reports an authenticated checkpoint error only once', async t => {
  const f = await setup(t);
  await prefix(f, technical);
  const before = f.run.read();
  const sent = starts(f);
  let reads = 0;
  const run = {
    ...f.run,
    read() {
      reads++;
      throw routingError(invalid);
    },
  };

  const result = await routingOperation(run, before, 'review', ['technical']);
  assert.equal(reads, 2);
  assert.equal(starts(f), sent);
  assert.deepEqual(f.run.read(), before);
  assert.deepEqual(result, {
    body: { version: 1, operation: 'review', stage: technical, status: 'unconfirmed', error: invalid },
    exitCode: 1,
  });
});
