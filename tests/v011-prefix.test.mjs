import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { once } from 'node:events';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, Worker, workerData } from 'node:worker_threads';
import { inventory, openRun } from '../core/store.mjs';
import { documents, fixture, hash, put, read } from './v011-config.test.mjs';
import { assertion, collect, green, original, phase, product, propose, reviewAndValidate,
  sharedGreen, wrong } from './v011-integration.test.mjs';

// Cada cenário tem um operador descartável e uma CLI offline. No Windows
// o ambiente do worker é sensível à caixa mesmo quando o do pai não é.
export async function scenario(url, name, cases, execArgv = []) {
  if (resolve(process.argv[1]) !== fileURLToPath(url)) return;
  if (isMainThread) {
    describe(name, { concurrency: true }, () => {
      for (const title of Object.keys(cases)) test(title, async () => {
        const env = { ...process.env };
        if (process.platform === 'win32' && env.Path) env.PATH = env.Path;
        const worker = new Worker(new URL(url), { env, workerData: title, execArgv });
        const [code] = await once(worker, 'exit');
        assert.equal(code, 0);
      });
    });
    return;
  }
  const cleanup = [];
  try {
    const [index, run] = cases[workerData];
    run(fixture({ after: fn => cleanup.push(fn) }, index));
  } finally {
    for (const fn of cleanup.reverse()) await fn();
  }
}

export const resume = f => f.cli('wave', 'resume', f.root, f.runId);
export const taps = f => f.calls().filter(c => c.op === 'tap').length;
export function identity(file) {
  const stat = fs.statSync(file, { bigint: true });
  return stat.dev + ':' + stat.ino;
}

function openRed(f) {
  f.full();
  f.begin();
  f.wave('next');
  const [draft] = phase(f, 'draft');
  const path = documents[0];
  const bytes = '# Especificação revisada\n';
  const dir = product(f, draft.proposalDir);
  const raw = JSON.stringify({ version: 1, assignment: draft.assignmentId, revision: draft.revision,
    files: [{ path, before: hash(read(product(f, path))), after: hash(bytes), size: Buffer.byteLength(bytes) }] });
  put(join(dir, 'payload/0'), bytes);
  put(join(dir, 'manifest.json'), raw);
  f.reply(draft, 'PROPOSED', { manifestHash: hash(raw) });
  f.wave('resume');
  const prepared = inventory(f.root);
  assert.equal(read(product(f, path)), bytes);
  assert.equal(phase(f, 'draft')[0].receipt.output, prepared.digest);
  f.wave('next');
  const readers = f.state().jobs.slice(1);
  assert.deepEqual(readers.map(j => j.routingKey).sort(), ['architecture', 'requirements']);
  for (const job of readers) {
    assert.equal(job.revision, prepared.digest);
    f.reply(job, 'COMPLETE', { sources: documents });
  }
  f.wave('resume');
  f.wave('next');
  const [red] = phase(f, 'RED');
  assert.equal(red.revision, prepared.digest);
  propose(f, red, assertion(f, 'slice'));
  assert.equal(collect(f, red).code, 0);
  assert.equal(taps(f), 0);
  return red;
}

function documentPrefix(f, interrupt, omit) {
  const red = openRed(f);
  const target = product(f, f.plan.tests[0]);
  if (interrupt) {
    f.mock.fault = { method: 'openSync', target, code: 'ENOSPC' };
    assert.equal(resume(f).code, 1);
    delete f.mock.fault;
    assert.equal(f.calls().filter(c => c.op === 'fault').length, 1);
  }
  const run = openRun(f.root, f.runId);
  const { value, version } = run.read();
  const [draft, pending] = value.journal;
  assert.equal(draft.assignmentId, value.jobs[0].assignmentId);
  assert.equal(draft.status, 'COMMITTED');
  assert.equal(value.journal.length, interrupt ? 2 : 1);
  if (interrupt) {
    assert.equal(pending.assignmentId, red.assignmentId);
    assert.ok(value.pending.some(p => p.kind === 'file' && p.id === pending.batch));
  }
  const material = value.journal.flatMap(r => [r.name + '.data', ...(r.original ? [r.name + '.backup'] : [])]);
  const snapshot = () => {
    const state = run.read().value;
    const inv = inventory(f.root);
    return { inv, pending: state.pending, journal: state.journal, receipt: state.jobs[0].receipt,
      files: [...Object.keys(inv.files), ...material].map(file => {
        const path = product(f, file);
        return [file, identity(path), hash(read(path))];
      }), taps: taps(f), sessions: f.starts().length };
  };
  assert.ok(!fs.existsSync(target));
  if (!omit) {
    assert.equal(f.wave('resume').slices[0].state, 'redReview');
    assert.equal(read(target), assertion(f, 'slice'));
    assert.deepEqual(f.state().pending, []);
    assert.equal(taps(f), 1);
    const after = snapshot();
    f.wave('resume');
    assert.deepEqual(snapshot(), after);
    return;
  }
  value.journal.shift();
  run.save(value, version);
  const before = snapshot();
  assert.deepEqual(before.inv, red.base);
  assert.deepEqual(before.journal, value.journal);
  assert.equal(before.taps, 0);
  const result = resume(f);
  const after = snapshot();
  assert.deepEqual([result.code, result.body?.status, fs.existsSync(target), after.taps],
    [1, 'blocked', false, 0], 'lacuna documental deve impedir escrita e TAP em RED');
  assert.match(result.body.error, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED|PROPOSAL_INVALID)$/);
  assert.deepEqual(after, before);
}

function independent(f, failure) {
  const both = failure === 'AB';
  const blocked = failure === 'BLOCKED';
  f.plan.slices.length = f.plan.demand.criteria.length = 2;
  const [a, b] = sharedGreen(f);
  if (blocked) f.reply(b, 'BLOCKED');
  else propose(f, b, wrong);
  propose(f, a, both ? wrong : green);
  f.wave('resume');
  const [first, refused] = phase(f, 'GREEN');
  const rows = () => f.state().journal.filter(r => r.file === 'filtro.mjs' || r.file === 'ordem.mjs');
  assert.equal(refused.diagnostic.failureKind, blocked ? 'BLOCKED' : 'PROOF_FAILED');
  const expected = [[a.assignmentId, both ? 'RESTORED' : 'COMMITTED']];
  if (!blocked) expected.push([b.assignmentId, 'RESTORED']);
  assert.deepEqual(rows().map(r => [r.assignmentId, r.status]), expected);
  for (const r of rows().filter(r => r.status === 'RESTORED')) {
    assert.equal(identity(product(f, r.file)), r.restored.id);
    assert.equal(identity(product(f, r.name + '.rejected')), r.output.id);
    assert.equal(identity(product(f, r.name + '.backup')), r.original.id);
  }
  assert.equal(read(product(f, 'ordem.mjs')), original);
  assert.equal(read(product(f, 'filtro.mjs')), both ? original : green);
  if (both) {
    assert.equal(first.diagnostic.failureKind, 'PROOF_FAILED');
    assert.equal(rows()[0].batch, rows()[1].batch);
    assert.equal(inventory(f.root).digest, a.revision);
  }
  function correct(prior) {
    const base = inventory(f.root);
    const result = f.run('request', 'GREEN', prior.sliceId, 'corrigir ' + prior.sliceId);
    assert.equal(result.code, 0, 'request de ' + prior.sliceId + ' / ' + result.stderr);
    const job = phase(f, 'GREEN').at(-1);
    assert.equal(job.previousAssignmentId, prior.assignmentId);
    assert.equal(job.retryReason.diagnostic, prior.diagnostic.evidenceDigest);
    assert.equal(job.revision, base.digest);
    propose(f, job, green);
    const applied = resume(f);
    assert.equal(applied.code, 0, 'integrar lote independente de ' + prior.sliceId + ' / ' + applied.body?.error);
    return phase(f, 'GREEN').at(-1);
  }
  const winner = both ? correct(first) : first;
  assert.ok(winner.valid && winner.proof);
  assert.equal(winner.proof.revision, inventory(f.root).digest);
  assert.equal(read(product(f, 'ordem.mjs')), original);
  if (both) {
    assert.equal(rows()[0].baseDigest, rows()[2].baseDigest);
    assert.notEqual(rows()[0].batch, rows()[2].batch);
  }
  const last = correct(refused);
  assert.equal(last.revision, winner.proof.revision);
  assert.ok(last.valid && last.proof);
  assert.deepEqual(f.wave().slices.map(s => s.state), ['integrated', 'integrated']);
  assert.deepEqual(rows().filter(r => r.status === 'COMMITTED').map(r => r.assignmentId),
    [winner.assignmentId, last.assignmentId]);
  assert.equal(new Set(rows().map(r => r.batch)).size, both ? 3 : 2);
  const state = f.state();
  for (const j of [winner, last]) assert.equal(collect(f, j).code, 0);
  assert.deepEqual(f.state().journal, state.journal);
  assert.equal(f.starts().length, both ? 6 : 5);
  const validator = reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  const delivered = f.run('promote');
  assert.equal(delivered.code, 0);
  const receipt = f.state().delivery;
  assert.equal(receipt.revision, validator.revision);
  assert.equal(inventory(f.root).digest, receipt.revision);
  assert.deepEqual(f.run('promote'), delivered);
  assert.deepEqual(f.state().delivery, receipt);
  assert.deepEqual(f.state().journal, state.journal);
}

await scenario(import.meta.url, 'Q134 A · prefixos shared', {
  'V11-AC14/19/20/21/22 · RED aberto sem lote documental': [1, f => documentPrefix(f, false, true)],
  'V11-AC14/19/20/21/22 · RED interrompido sem lote documental': [1, f => documentPrefix(f, true, true)],
  'V11-AC14/19/20/21/22 · controle íntegro interrompido': [1, f => documentPrefix(f, true, false)],
  'V11-AC14/15/19/20/21/22 · controle com apenas B restaurada': [2, f => independent(f, 'B')],
  'V11-AC14/15/19/20/21/22 · A aplicada e B BLOCKED sem edição': [2, f => independent(f, 'BLOCKED')],
  'V11-AC14/15/19/20/21/22 · duas RESTORED e correções separadas': [2, f => independent(f, 'AB')],
});
