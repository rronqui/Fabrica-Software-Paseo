import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { inventory, openRun } from '../core/store.mjs';
import { exclusive, verifyPrefix } from '../core/factory-journal.mjs';
import { recordFailure } from '../core/factory-proof.mjs';
import { fixture, hash, project, read } from './v011-config.test.mjs';
import { collect, green, original, phase, product, propose, sharedGreen, wrong } from './v011-integration.test.mjs';
import { identity, resume, scenario, taps } from './v011-prefix.test.mjs';

const criteria = 'Q136 A · V11-AC04/14/15/19/20/21/22 · shared';

function pair(f, source) {
  const jobs = sharedGreen(f);
  assert.deepEqual(jobs.map(j => j.sliceId), ['filtro', 'ordem']);
  for (const j of jobs.toReversed()) {
    propose(f, j, j === jobs[0] ? source : green);
    assert.equal(collect(f, j).code, 0);
  }
  return jobs;
}

function interrupt(f, code) {
  f.env.NODE_OPTIONS = '--import=data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  f.mock.dist = project;
  try { assert.equal(resume(f).code, 86); }
  finally { delete f.mock.dist; delete f.env.NODE_OPTIONS; }
}

function transit(f) {
  const [a, b] = pair(f, green);
  interrupt(f, "import cp from 'node:child_process'; const spawn = cp.spawnSync;" +
    "cp.spawnSync = (exe,args,opts) => args.includes('--test') ? process.exit(86) : spawn(exe,args,opts);");
  const { journal, pending } = f.state();
  assert.deepEqual(journal.slice(-2).map(r => [r.assignmentId, r.status, r.batch]),
    [[a.assignmentId, 'COMMITTED', pending[0].id], [b.assignmentId, 'STAGED', pending[0].id]]);
  assert.ok(phase(f, 'GREEN').every(j => !j.processed && !j.diagnostic && !j.proof));
  assert.deepEqual(['filtro', 'ordem'].map(id => read(product(f, id + '.mjs'))), [green, original]);
  return a.assignmentId;
}

function snapshot(f) {
  const { jobs, journal, pending, slices, current, delivery, limit } = f.state();
  const inv = inventory(f.root);
  const names = [...Object.keys(inv.files), ...journal.flatMap(r =>
    ['.data', '.backup', '.rejected'].map(ext => r.name + ext))];
  return { jobs, journal, pending, slices, current, delivery, inv, taps: taps(f),
    starts: f.starts().length, remaining: limit - jobs.length, files: names.map(name => {
      const file = product(f, name);
      return fs.existsSync(file) ? [name, identity(file), hash(read(file))] : [name, null];
    }) };
}

function undo(state, id, code, kind = 'PROOF_FAILED') {
  const job = state.jobs.find(j => j.assignmentId === id);
  recordFailure(job, kind, code);
  Object.assign(state.slices.find(s => s.id === job.sliceId), { state: 'blocked', reason: kind });
  state.journal.findLast(r => r.assignmentId === id).intent = 'undo';
  return job;
}

function impossible(f, code, edit = () => {}) {
  const id = transit(f);
  const run = openRun(f.root, f.runId);
  const { value, version } = run.read();
  const job = undo(value, id, code);
  edit(job);
  run.save(value, version);
  assert.deepEqual(run.read().value.jobs.find(j => j.assignmentId === id), job);
  const before = snapshot(f);
  for (const cold of code === 1 ? [true, false] : [false, true]) {
    if (cold) f.mock.dist = project;
    const result = resume(f);
    delete f.mock.dist;
    const after = snapshot(f);
    assert.deepEqual([result.code, result.body?.status, ...after.journal.slice(-2).map(r => r.status),
      after.taps - before.taps, before.remaining - after.remaining, after.starts - before.starts],
    [1, 'blocked', 'COMMITTED', 'STAGED', 0, 0, 0], 'saída, estado, A, B, TAP, reservas, envios');
    assert.match(result.body.error, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/);
    assert.deepEqual(after, before);
  }
}

function recover(f, noCode) {
  const [a, b] = pair(f, wrong);
  const before = snapshot(f);
  // Queda após retirar A, antes de repor seu original. Sem código, simular
  // término por sinal somente na prova de A no filho descartável.
  interrupt(f, "import fs from 'node:fs'; import cp from 'node:child_process'; const move = fs.renameSync;" +
    "fs.renameSync = (from,to) => { move(from,to); if (to.endsWith('.rejected')) process.exit(86); };" +
    (noCode ? "cp.spawnSync = () => ({status:null,signal:'SIGTERM'});" : ''));
  const [failed] = phase(f, 'GREEN');
  const row = f.state().journal.at(-2);
  assert.deepEqual([failed.diagnostic.failureKind, failed.diagnostic.exitCode, !!failed.processed, row.intent],
    ['PROOF_FAILED', noCode ? null : 1, false, 'undo']);
  assert.equal(identity(product(f, row.name + '.rejected')), row.output.id);
  assert.ok(!fs.existsSync(product(f, 'filtro.mjs')));
  f.wave('resume');
  const after = snapshot(f);
  assert.deepEqual(after.journal.slice(-2).map(r => [r.assignmentId, r.status]),
    [[a.assignmentId, 'RESTORED'], [b.assignmentId, 'COMMITTED']]);
  assert.equal(identity(product(f, 'filtro.mjs')), after.journal.at(-2).restored.id);
  assert.deepEqual(['filtro', 'ordem'].map(id => read(product(f, id + '.mjs'))), [original, green]);
  const [first, second] = phase(f, 'GREEN');
  assert.deepEqual(first.diagnostic, failed.diagnostic);
  assert.ok(first.processed && !first.valid && second.processed && second.valid && second.proof);
  assert.deepEqual(phase(f, 'RED'), before.jobs.filter(j => j.routingKey === 'RED'));
  assert.deepEqual([after.pending, after.taps - before.taps, after.remaining, after.starts],
    [[], 2, before.remaining, before.starts]);
  f.wave('resume');
  assert.deepEqual(snapshot(f), after);
}

await scenario(import.meta.url, criteria, {
  'P1 · código textual com digest correspondente não autoriza undo': [2, f => impossible(f, 'inexistente')],
  'diagnóstico com sexto campo não autoriza undo': [2, f => impossible(f, 1, j => { j.diagnostic.extra = true; })],
  'falha real de A e retomada entre retirada e reposição': [2, f => recover(f, false)],
  'prova interrompida sem código, recuperação e B uma única vez': [2, f => recover(f, true)],
});

if (isMainThread) test(criteria + ' · prefixo e gravação operacional', async t => {
  const f = fixture(t, 2);
  const id = transit(f);
  const run = openRun(f.root, f.runId);
  const before = snapshot(f);
  const structural = [
    ['fase', s => { undo(s, id, 1).diagnostic.phase = 'RED'; }],
    ['fatia', s => { undo(s, id, 1).diagnostic.sliceId = 'ordem'; }],
    ['digest', s => { undo(s, id, 1).diagnostic.evidenceDigest = hash('outra revisão'); }],
  ];
  for (const [label, mutate] of structural) {
    const { value, version } = run.read();
    mutate(value);
    assert.throws(() => run.save(value, version), /ROUTING_CHECKPOINT_INVALID/, label);
    assert.equal(run.read().version, version);
  }
  const cases = [
    ...[false, '1', 0.5, 2 ** 32, Number.MAX_SAFE_INTEGER + 1].map(code => [String(code), s => undo(s, id, code)]),
    ['origem', s => undo(s, id, null, 'BLOCKED')],
    ['sem código declarado', s => { delete undo(s, id, null).diagnostic.exitCode; }],
    ['estado', s => { undo(s, id, 1).state = 'failed'; }],
    ['sem bloqueio', s => { undo(s, id, 1); s.slices[0].state = 'green'; }],
    ['sem intenção', s => { undo(s, id, 1); delete s.journal.at(-2).intent; }],
    ['resultado', s => {
      const j = undo(s, id, 1);
      j.result.status = 'BLOCKED';
      recordFailure(j, 'PROOF_FAILED', 1);
    }],
  ];
  await t.test('validar cada variante sobre o mesmo prefixo confirmado', () => {
    const allowed = [];
    for (const [label, mutate] of cases) {
      const { value } = run.read();
      mutate(value);
      try { verifyPrefix(value); allowed.push(label); }
      catch (error) { assert.match(error.message, /^(RECOVERY_REQUIRED|INTEGRATION_CONFLICT)$/); }
    }
    assert.deepEqual(allowed, [], 'diagnósticos impossíveis aceitos');
  });
  await t.test('não persistir código booleano na operação', async () => {
    await assert.rejects(exclusive(run, ctx => {
      undo(ctx.state, id, false);
      ctx.save();
    }, true), /^Error: (INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/);
    assert.deepEqual(snapshot(f), before);
  });
});
