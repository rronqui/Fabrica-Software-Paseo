import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { basename, join } from 'node:path';
import { isMainThread } from 'node:worker_threads';
import { inventory, openRun } from '../core/store.mjs';
import { exclusive } from '../core/factory-journal.mjs';
import { recordFailure } from '../core/factory-proof.mjs';
import { documents, fixture, hash, project, put, read } from './v011-config.test.mjs';
import { assertion, collect, green, original, phase, product, propose, sharedGreen, wrong }
  from './v011-integration.test.mjs';
import { identity, resume, scenario, taps } from './v011-prefix.test.mjs';

function pair(f, key = 'GREEN') {
  if (key === 'RED') {
    f.begin();
    f.wave('next');
  }
  const jobs = key === 'RED' ? phase(f, key) : sharedGreen(f);
  assert.deepEqual(jobs.map(j => j.sliceId), ['filtro', 'ordem']);
  for (const j of jobs.toReversed()) {
    propose(f, j, key === 'RED' ? assertion(f, j.sliceId) : green);
    assert.equal(collect(f, j).code, 0);
  }
  return pending(f, key);
}

function pending(f, key) {
  const jobs = phase(f, key);
  for (const j of jobs) {
    assert.equal(j.result.status, 'PROPOSED');
    assert.ok(!j.processed && !j.proof && !j.diagnostic && !j.receipt);
    assert.ok(!f.state().journal.some(r => r.assignmentId === j.assignmentId));
  }
  return jobs;
}

function snapshot(f) {
  const { jobs, pending, journal, current, slices, limit, delivery } = f.state();
  const files = Object.keys(inventory(f.root).files);
  for (const j of jobs.filter(j => j.result?.status === 'PROPOSED'))
    for (const file of ['manifest.json', 'payload/0']) files.push(join(j.proposalDir, file));
  for (const r of journal)
    for (const ext of ['.data', '.backup', '.rejected']) files.push(r.name + ext);
  return { jobs, pending, journal, current, slices, delivery, remaining: limit - jobs.length,
    taps: taps(f), starts: f.starts().length, files: files.map(name => {
      const file = product(f, name);
      return fs.existsSync(file) ? [name, identity(file), hash(read(file))] : [name, null];
    }) };
}

function change(f, job, edit) {
  const run = openRun(f.root, f.runId);
  const { value, version } = run.read();
  const own = value.jobs.find(j => j.assignmentId === job.assignmentId);
  edit(own);
  run.save(value, version);
  assert.deepEqual(run.read().value.jobs.find(j => j.assignmentId === job.assignmentId), own);
}

const mark = j => { j.processed = true; };

function refuse(f, label, restart = false) {
  const before = snapshot(f);
  if (restart) f.mock.dist = project;
  const result = resume(f);
  delete f.mock.dist;
  const after = snapshot(f);
  assert.deepEqual([result.code, result.body?.status, after.journal.length - before.journal.length,
    after.taps - before.taps, before.remaining - after.remaining, after.starts - before.starts],
  [1, 'blocked', 0, 0, 0, 0], label + ' / saída, estado, novas linhas, TAP, reservas, envios');
  assert.match(result.body.error, before.pending.length ?
    /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/ : /^INTEGRATION_CONFLICT$/);
  assert.deepEqual(after, before);
  if (!restart) f.mock.dist = project;
  try {
    const repeated = resume(f);
    assert.deepEqual([repeated.code, repeated.body?.status, repeated.body?.error], [1, 'blocked', result.body.error]);
    assert.deepEqual(snapshot(f), before);
  } finally { delete f.mock.dist; }
}

function forged(f, key, mode) {
  const [a] = pair(f, key);
  if (mode === 'payload') put(product(f, join(a.proposalDir, 'payload/0')), wrong);
  if (mode === 'diagnóstico') change(f, a, j => recordFailure(j, 'BLOCKED'));
  else change(f, a, mark);
  if (mode === 'intermediária') change(f, a, j => { j.processed = false; });
  refuse(f, key + ' / ' + mode, mode === 'payload');
}

function draft(f) {
  f.full();
  f.begin();
  f.wave('next');
  const [job] = phase(f, 'draft');
  const path = documents[0], bytes = '# Documento revisado\n';
  const dir = product(f, job.proposalDir);
  const raw = JSON.stringify({ version: 1, assignment: job.assignmentId, revision: job.revision,
    files: [{ path, before: hash(read(product(f, path))), after: hash(bytes), size: Buffer.byteLength(bytes) }] });
  put(join(dir, 'payload/0'), bytes);
  put(join(dir, 'manifest.json'), raw);
  f.reply(job, 'PROPOSED', { manifestHash: hash(raw) });
  assert.equal(collect(f, job).code, 0);
  change(f, pending(f, 'draft')[0], mark);
  refuse(f, 'draft sem recibo');
}

function ordered(f) {
  const jobs = pair(f);
  const offset = f.calls().length;
  f.wave('resume');
  const calls = f.calls().slice(offset).filter(c => c.op === 'tap');
  assert.deepEqual(calls.slice(0, 2).map(c => c.args.filter(arg => arg.endsWith('.test.mjs')).map(arg => basename(arg))),
    [['filtro.test.mjs'], ['ordem.test.mjs']]);
  assert.deepEqual(f.state().journal.slice(-2).map(r => [r.assignmentId, r.status]),
    jobs.map(j => [j.assignmentId, 'COMMITTED']));
  assert.ok(phase(f, 'GREEN').every(j => j.processed && j.valid && j.proof));
  assert.deepEqual(f.state().pending, []);
}

function transit(f, tamper) {
  const [a, b] = pair(f);
  // Queda real entre a aplicação de A e a primeira prova da fase.
  const stop = "import cp from 'node:child_process'; const spawn = cp.spawnSync;" +
    "cp.spawnSync = (exe, args, opts) => args.includes('--test') ? process.exit(86) : spawn(exe, args, opts);";
  f.env.NODE_OPTIONS = '--import=data:text/javascript;base64,' + Buffer.from(stop).toString('base64');
  f.mock.dist = project;
  assert.equal(resume(f).code, 86);
  delete f.mock.dist;
  delete f.env.NODE_OPTIONS;
  const rows = f.state().journal.slice(-2);
  assert.deepEqual(rows.map(r => [r.assignmentId, r.status]), [[a.assignmentId, 'COMMITTED'], [b.assignmentId, 'STAGED']]);
  assert.ok(rows.every(r => r.batch === f.state().pending[0].id));
  assert.ok(phase(f, 'GREEN').every(j => !j.processed && !j.proof));
  assert.equal(read(product(f, 'ordem.mjs')), original);
  if (tamper) {
    change(f, a, mark);
    return refuse(f, 'A aplicada sem prova');
  }
  const first = identity(product(f, 'filtro.mjs'));
  const count = taps(f);
  f.wave('resume');
  assert.equal(identity(product(f, 'filtro.mjs')), first);
  assert.equal(taps(f), count + 3);
  assert.deepEqual(f.state().pending, []);
  assert.ok(phase(f, 'GREEN').every(j => j.processed && j.valid && j.proof));
  assert.deepEqual(f.state().journal.slice(-2).map(r => [r.assignmentId, r.status]),
    [a, b].map(j => [j.assignmentId, 'COMMITTED']));
  const after = snapshot(f);
  f.wave('resume');
  assert.deepEqual(snapshot(f), after);
}

function legitimate(f) {
  const [a, b] = sharedGreen(f);
  propose(f, a, wrong);
  f.reply(b, 'BLOCKED');
  const count = taps(f);
  f.wave('resume');
  const jobs = phase(f, 'GREEN');
  assert.deepEqual(jobs.map(j => [j.processed, j.diagnostic.failureKind]),
    [[true, 'PROOF_FAILED'], [true, 'BLOCKED']]);
  const rows = f.state().journal.filter(r => jobs.some(j => j.assignmentId === r.assignmentId));
  assert.deepEqual(rows.map(r => [r.assignmentId, r.status]), [[a.assignmentId, 'RESTORED']]);
  assert.equal(identity(product(f, 'filtro.mjs')), rows[0].restored.id);
  assert.equal(read(product(f, 'filtro.mjs')), original);
  assert.equal(taps(f), count + 1);
  const after = snapshot(f);
  f.wave('resume');
  assert.deepEqual(snapshot(f), after);
}

await scenario(import.meta.url, 'Q135 A · V11-AC04/14/15/19/20/21/22 · shared', {
  'GREEN · apenas processed antes de stage': [2, f => forged(f, 'GREEN', 'intacto')],
  'GREEN · processed e payload alterado após coleta, com reinício': [2, f => forged(f, 'GREEN', 'payload')],
  'GREEN · coleta B e A, aplicação e prova de A antes de B': [2, ordered],
  'RED · apenas processed antes de stage': [2, f => forged(f, 'RED', 'intacto')],
  'RED · diagnóstico BLOCKED fabricado sobre PROPOSED': [2, f => forged(f, 'RED', 'diagnóstico')],
  'RED · geração intermediária incoerente': [2, f => forged(f, 'RED', 'intermediária')],
  'draft · processed sem aplicação nem recibo': [1, draft],
  'GREEN · marcador indevido durante o lote': [2, f => transit(f, true)],
  'GREEN · retomar prova pendente de A antes de B': [2, f => transit(f, false)],
  'GREEN · reversão de A e bloqueio legítimo de B': [2, legitimate],
});

if (isMainThread) test('V11-AC04/14/20 · gravação operacional recusa processed sem processamento', async t => {
  const f = fixture(t, 2);
  const [a] = pair(f, 'RED');
  const before = snapshot(f);
  await assert.rejects(exclusive(openRun(f.root, f.runId), ctx => {
    mark(ctx.state.jobs.find(j => j.assignmentId === a.assignmentId));
    ctx.save();
  }), /^Error: INTEGRATION_CONFLICT$/);
  assert.deepEqual(snapshot(f), before);
});
