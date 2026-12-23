import assert from 'node:assert/strict';
import { inventory } from '../core/store.mjs';
import { project, put, read } from './v011-config.test.mjs';
import { collect, green, original, phase, product, propose, reviewAndValidate, sharedGreen, wrong }
  from './v011-integration.test.mjs';
import { identity, resume, scenario, taps } from './v011-prefix.test.mjs';

const attempts = f => phase(f, 'GREEN');
const effects = f => f.state().journal.filter(r => ['filtro.mjs', 'ordem.mjs'].includes(r.file));
const request = (f, j) => f.run('request', 'GREEN', j.sliceId, 'corrigir ' + j.sliceId);

function retry(f, prior, bytes) {
  const before = inventory(f.root);
  assert.equal(request(f, prior).code, 0);
  const job = attempts(f).at(-1);
  assert.deepEqual([job.previousAssignmentId, job.retryReason.diagnostic, job.revision],
    [prior.assignmentId, prior.diagnostic.evidenceDigest, before.digest]);
  propose(f, job, bytes);
  return job;
}

function restored(f, jobs) {
  const rows = effects(f);
  assert.deepEqual(rows.map(r => [r.assignmentId, r.status, r.baseDigest]),
    jobs.map(j => [j.assignmentId, 'RESTORED', j.revision]));
  for (const [i, j] of jobs.entries()) {
    const r = rows[i];
    assert.equal(j.diagnostic.failureKind, 'PROOF_FAILED');
    assert.ok(j.processed && !j.valid);
    assert.equal(identity(product(f, r.name + '.rejected')), r.output.id);
    assert.equal(identity(product(f, r.name + '.backup')), r.original.id);
    const next = rows.slice(i + 1).find(other => other.file === r.file);
    assert.equal(r.restored.id, next ? next.original.id : identity(product(f, r.file)));
    assert.equal(read(product(f, r.file)), original);
  }
  assert.deepEqual(f.state().pending, []);
  assert.equal(inventory(f.root).digest, jobs[0].revision);
}

function batches(f, reverse) {
  f.plan.slices.length = f.plan.demand.criteria.length = 2;
  const pair = sharedGreen(f);
  for (const j of pair.toReversed()) propose(f, j, wrong);
  f.wave('resume');
  const first = attempts(f);
  restored(f, first);
  const [a, b] = reverse ? first.toReversed() : first;
  retry(f, a, wrong);
  f.wave('resume');
  const failed = attempts(f);
  restored(f, failed);
  const closed = effects(f);
  assert.equal(closed[0].batch, closed[1].batch);
  assert.notEqual(closed[1].batch, closed[2].batch);
  const b2 = retry(f, b, green);
  assert.equal(b2.revision, failed[2].revision);
  const proofs = taps(f);
  // Processo novo, sem o cache que observou o fechamento de A2.
  f.mock.dist = project;
  const applied = resume(f);
  delete f.mock.dist;
  assert.equal(applied.code, 0, 'B2 após A2 restaurada deve integrar sozinha / ' + applied.body?.error);
  assert.equal(taps(f), proofs + 1);
  const winner = attempts(f).at(-1);
  assert.ok(winner.valid && winner.processed);
  assert.equal(winner.proof.revision, inventory(f.root).digest);
  assert.equal(read(product(f, b.sliceId + '.mjs')), green);
  assert.equal(read(product(f, a.sliceId + '.mjs')), original);
  assert.deepEqual(effects(f).slice(0, 3), closed);
  assert.equal(effects(f).length, 4);
  const a3 = retry(f, failed[2], green);
  assert.equal(a3.revision, winner.proof.revision);
  assert.deepEqual(f.wave('resume').slices.map(s => s.state), ['integrated', 'integrated']);
  const last = attempts(f).at(-1);
  assert.ok(last.valid && last.processed);
  assert.equal(last.proof.revision, inventory(f.root).digest);
  const rows = effects(f);
  assert.deepEqual(rows.slice(0, 3), closed);
  assert.deepEqual(rows.slice(3).map(r => [r.assignmentId, r.status, r.baseDigest]),
    [b2, a3].map(j => [j.assignmentId, 'COMMITTED', j.revision]));
  assert.equal(new Set(rows.map(r => r.batch)).size, 4);
  for (const j of [winner, last]) assert.equal(collect(f, j).code, 0);
  assert.equal(f.starts().length, 7);
  const validator = reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  const delivered = f.run('promote');
  assert.equal(delivered.code, 0);
  const receipt = f.state().delivery;
  assert.equal(receipt.revision, validator.revision);
  assert.equal(inventory(f.root).digest, receipt.revision);
  assert.deepEqual(f.run('promote'), delivered);
  assert.deepEqual(f.state().delivery, receipt);
  assert.deepEqual(effects(f), rows);
}

function noWrite(f) {
  f.plan.slices.length = f.plan.demand.criteria.length = 2;
  const [a, b] = sharedGreen(f);
  f.reply(b, 'BLOCKED');
  propose(f, a, green);
  f.wave('resume');
  const [winner, blocked] = attempts(f);
  assert.equal(blocked.diagnostic.failureKind, 'BLOCKED');
  const veto = structuredClone(f.config);
  veto.restrictions.allowedTargets = [b.routingDecision.selected === 'alto' ? 'medio' : 'alto'];
  f.mock.revokeOnIntent = veto;
  assert.equal(request(f, blocked).code, 1);
  delete f.mock.revokeOnIntent;
  put(f.configFile, f.config);
  const absent = attempts(f).at(-1);
  assert.equal(absent.state, 'absent');
  assert.equal(absent.absenceProof.correlation, absent.correlation);
  assert.equal(f.run('retry-absent', absent.assignmentId).code, 0);
  const next = attempts(f).at(-1);
  assert.equal(next.revision, winner.proof.revision);
  propose(f, next, green);
  assert.equal(collect(f, next).code, 0);
  assert.deepEqual(effects(f).map(r => r.assignmentId), [a.assignmentId]);
  assert.ok(!attempts(f).at(-1).proof);
  assert.deepEqual(f.wave('resume').slices.map(s => s.state), ['integrated', 'integrated']);
  assert.deepEqual(effects(f).map(r => r.assignmentId), [a.assignmentId, next.assignmentId]);
  assert.equal(f.starts().length, 5);
}

function pendingProof(f) {
  f.plan.slices.length = f.plan.demand.criteria.length = 2;
  const [a, b] = sharedGreen(f);
  for (const job of [b, a]) {
    propose(f, job, green);
    assert.equal(collect(f, job).code, 0);
  }
  const stop = "import cp from 'node:child_process'; const spawn = cp.spawnSync;" +
    "cp.spawnSync = (exe, args, opts) => args.includes('--test') ? process.exit(86) : spawn(exe, args, opts);";
  f.env.NODE_OPTIONS = '--import=data:text/javascript;base64,' + Buffer.from(stop).toString('base64');
  f.mock.dist = project;
  assert.equal(resume(f).code, 86);
  delete f.mock.dist;
  delete f.env.NODE_OPTIONS;
  const rows = effects(f);
  assert.deepEqual(rows.map(r => [r.assignmentId, r.status]),
    [[a.assignmentId, 'COMMITTED'], [b.assignmentId, 'STAGED']]);
  assert.equal(rows[0].batch, rows[1].batch);
  assert.ok(f.state().pending.some(p => p.id === rows[0].batch));
  assert.ok(attempts(f).every(j => !j.proof && !j.processed));
  assert.equal(read(product(f, 'ordem.mjs')), original);
  const count = taps(f);
  assert.deepEqual(f.wave('resume').slices.map(s => s.state), ['integrated', 'integrated']);
  assert.equal(taps(f), count + 3);
  assert.deepEqual(effects(f)[0], rows[0]);
  assert.equal(effects(f)[1].status, 'COMMITTED');
  assert.deepEqual(f.state().pending, []);
  assert.ok(attempts(f).every(j => j.valid && j.proof));
}

await scenario(import.meta.url, 'Q135 A · V11-AC14/15/20/21/22 · shared', {
  'A1+B1, A2 restaurada, B2 e A3': [2, f => batches(f, false)],
  'ordem inversa das correções': [2, f => batches(f, true)],
  'BLOCKED e ausência não escrevem nem antecipam a prova': [2, noWrite],
  'lote conjunto interrompido antes da primeira prova': [2, pendingProof],
});
