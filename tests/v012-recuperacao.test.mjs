import assert from 'node:assert/strict';
import { mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { exclusive } from '../core/factory-journal.mjs';
import { classifyFailure } from '../core/factory-recovery.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { reopen } from './v011-authorization.test.mjs';
import { fixture, hash, project, put, read } from './v011-config.test.mjs';
import { accept, assertion, green, original, phase, product, propose, sharedGreen, wrong } from './v011-integration.test.mjs';

const latest = (f, key) => phase(f, key).at(-1);
const bySlice = (f, id) => f.state().jobs.filter(j => j.sliceId === id);
const resume = f => f.cli('wave', 'resume', f.root, f.runId);
const requestRed = (f, id) => f.run('request', 'RED', id, 'Corrigir a expectativa de valor dois');

function failures(f, job) {
  const run = openRun(f.root, f.runId);
  return run.transitions(run.read()).flatMap(row => row.facts)
    .filter(fact => fact.type === 'failure' && fact.assignmentId === job.assignmentId);
}

// O controle independente entra pela interface privada de fatos (§22.2).
// A autorização manual continua sendo um pedido separado, após a releitura.
async function confirmTestError(f, job) {
  const { assignmentId, revision, phase, sliceId } = job;
  const control = { assignmentId, revision, phase, sliceId, name: 'tests', status: 'FAIL',
    origin: 'TESTE', file: job.proofFailure.tests[0], evidence: 'O critério exige dois e o teste exige um.' };
  const classification = classifyFailure(job, { control });
  assert.equal(classification.cause, 'invalid_test');
  const { evidenceDigest } = classification;
  const fact = { type: 'failure', id: evidenceDigest, incidentId: evidenceDigest, source: 'local',
    at: new Date().toISOString(), assignmentId, revision, evidenceDigest, classification };
  await exclusive(openRun(f.root, f.runId), ctx => ctx.save(undefined, { facts: [fact] }));
}

test('A correção aprovada de teste inválido retorna de GREEN a RED sem afetar outra fatia', async t => {
  const f = fixture(t, 2);
  f.plan.demand.criteria[1] = 'Exportar o valor dois.';
  f.plan.slices.pop();
  f.plan.demand.criteria.pop();
  Object.assign(f.plan, { reviewRound: 2, parentRunId: 'anterior' });
  const [a, b] = sharedGreen(f);
  propose(f, a, green);
  propose(f, b, wrong);
  f.wave('resume');
  const [old, failed] = bySlice(f, 'ordem');
  const independent = bySlice(f, 'filtro');
  assert.equal(failed.diagnostic.failureKind, 'PROOF_FAILED');
  assert.deepEqual(failures(f, failed).map(x => x.classification.cause), ['ambiguous'],
    'a asserção deve registrar a incerteza antes de autorizar qualquer correção do teste');
  assert.equal(requestRed(f, 'ordem').code, 1);
  assert.equal(f.starts().length, 4);
  await confirmTestError(f, failed);
  assert.equal(requestRed(f, 'ordem').code, 0);
  const red = latest(f, 'RED');
  assert.equal(red.previousAssignmentId, old.assignmentId);
  assert.equal(red.base.files['ordem.mjs'], hash(original));
  assert.equal(read(product(f, 'ordem.mjs')), original);
  assert.equal(read(product(f, 'filtro.mjs')), green);
  assert.equal(red.routingDecision.selected, old.routingDecision.selected);
  propose(f, red, assertion(f, 'ordem').replace('value, 1', 'value, 2'));
  const row = f.wave('resume').slices[1];
  assert.equal(row.state, 'redReview');
  assert.equal(latest(f, 'RED').proof.tap.assertionFailures, 1);
  assert.equal(f.run('accept', 'RED', row.id, put(join(f.dir, 'antiga.json'), old.acceptance)).code, 1);
  assert.equal(f.run('request', 'GREEN', row.id, 'Continuar').code, 1);
  assert.equal(f.starts().length, 5);
  accept(f, [row]);

  // Outro processo assume logo após o aceite, antes da reserva GREEN.
  f.mock.dist = project;
  try {
    if (f.wave().nextAction === 'request') assert.equal(f.run('request', 'GREEN', row.id, 'Continuar').code, 0);
    else f.wave('next');
  } finally { delete f.mock.dist; }
  const correction = latest(f, 'GREEN');
  assert.equal(correction.previousAssignmentId, b.assignmentId);
  assert.equal(correction.base.files['ordem.test.mjs'], latest(f, 'RED').proof.tests['ordem.test.mjs']);
  propose(f, correction, wrong);
  assert.deepEqual(f.wave('resume').slices.map(s => s.state), ['integrated', 'integrated']);
  assert.deepEqual(bySlice(f, 'filtro'), independent);
  assert.equal(f.starts().length, 6);
  const history = bySlice(f, 'ordem');
  assert.deepEqual(history[0].proof, old.proof);
  assert.deepEqual(history[1].proofFailure, failed.proofFailure);
  assert.equal(history[3].valid, true);
  const incident = failures(f, failed).find(x => x.classification.cause === 'invalid_test');
  const run = openRun(f.root, f.runId);
  assert.ok(run.transitions(run.read()).some(row => row.facts.some(x =>
    x.type === 'restore' && x.incidentId === incident.incidentId && x.assignmentId === correction.assignmentId)));
  checkLastRound(f);
  await interruptedRollback(t);
});

function checkLastRound(f) {
  f.wave('next');
  const finding = { priority: 1, title: 'Valor', body: 'Rever a exportação', confidence: 1,
    file_path: 'ordem.mjs', line_start: 1, line_end: 1 };
  f.reply(latest(f, 'review-technical'), 'BLOCKED', { findings: [finding] });
  f.reply(latest(f, 'review-requirements'), 'PASS', { findings: [] });
  f.wave('resume');
  assert.equal(f.state().reviewRound, 2);
  assert.equal(latest(f, 'review-technical').diagnostic.failureKind, 'QUALITY_BLOCKED');
  assert.ok(f.wave().remaining >= 4);
  assert.equal(f.run('request', 'GREEN', 'ordem', 'Rever a exportação').code, 1);
  assert.equal(f.starts().length, 8);
}

test('A retirada da prova antes da retomada em worktree preserva a candidata e o lote pendente', treeBase);

async function treeBase(t) {
  const f = fixture(t);
  f.plan.demand.criteria[0] = 'Exportar o valor dois.';
  f.config.parallelism.workspace = 'worktree';
  put(f.configFile, f.config);
  mkdirSync(product(f, '.git'));
  f.begin();
  Object.assign(f.mock, { git: true, gitExe: join(f.dir, 'git-offline'), sources: f.plan.sources });
  const step = action => reopen(f, () => f.wave(action));
  step('next');
  const red = latest(f, 'RED');
  put(join(red.cwd, 'filtro.test.mjs'), assertion(f, 'slice'));
  f.reply(red, 'RED');
  const rows = step('resume').slices;
  reopen(f, () => accept(f, rows));
  step('next');
  const job = latest(f, 'GREEN');
  put(join(job.cwd, 'filtro.mjs'), wrong);
  f.reply(job, 'GREEN');
  step('resume');
  const failed = latest(f, 'GREEN');
  assert.equal(read(join(job.cwd, 'filtro.mjs')), wrong);
  await confirmTestError(f, failed);
  assert.equal(reopen(f, () => requestRed(f, 'slice')).code, 0);
  const retry = latest(f, 'RED');
  assert.deepEqual([retry.cwd, retry.workspaceId, retry.revision], [job.cwd, job.workspaceId, job.revision]);
  assert.equal(inventory(job.cwd).digest, job.revision);
  assert.equal(read(join(job.cwd, 'filtro.mjs')), original);
  assert.ok(f.state().journal.some(r => r.root === job.cwd && r.file === 'filtro.mjs' &&
    r.before === hash(wrong) && r.after === hash(original) && read(product(f, r.name + '.backup')) === wrong));

  put(join(retry.cwd, 'filtro.test.mjs'), assertion(f, 'slice').replace('value, 1', 'value, 2'));
  f.reply(retry, 'RED');
  const redo = step('resume').slices;
  reopen(f, () => accept(f, redo));
  if (f.wave().nextAction === 'request') {
    assert.equal(reopen(f, () => f.run('request', 'GREEN', 'slice', 'Continuar')).code, 0);
  } else step('next');
  const fixed = latest(f, 'GREEN');
  assert.equal(fixed.previousAssignmentId, failed.assignmentId);
  put(join(fixed.cwd, 'filtro.mjs'), wrong);
  f.reply(fixed, 'GREEN');

  const tree = f.state().trees.find(t => t.id === 'global');
  const target = join(tree.cwd, 'filtro.mjs');
  const fault = { method: 'renameSync', target, code: 'EACCES' };
  const stopped = reopen(f, () => resume(f), null, { fault });
  assert.equal(stopped.code, 1);
  const before = f.state();
  assert.equal(before.pending.length, 1);
  const batch = before.journal.filter(r => r.batch === before.pending[0].id);
  assert.deepEqual(batch.map(r => [r.file, r.status]).sort(), [
    ['filtro.mjs', 'STAGED'], ['filtro.test.mjs', 'STAGED']
  ]);
  assert.equal(read(target), original);

  const incident = failures(f, failed).find(x => x.classification.cause === 'invalid_test');
  const refute = { type: 'refute', id: 'retirada-controle', refId: incident.id,
    source: 'local', at: new Date().toISOString() };
  await exclusive(openRun(f.root, f.runId), ctx => ctx.save(undefined, { facts: [refute] }), true);

  const snapshot = () => {
    const { pending, journal, waves } = f.state();
    return { files: inventory(tree.cwd).digest, pending, journal, applied: waves.at(-1).applied };
  };
  const saved = snapshot();
  const result = reopen(f, () => resume(f));
  assert.equal(result.code, 1);
  assert.equal(result.body.error, 'INTEGRATION_CONFLICT');
  assert.deepEqual(snapshot(), saved);
}

async function interruptedRollback(t) {
  const f = fixture(t);
  f.plan.limit = 6; // Uma intenção livre além das cinco obrigatórias.
  f.plan.demand.criteria[0] = 'Exportar o valor dois.';
  const [job] = sharedGreen(f);
  const payload = propose(f, job, wrong);
  const file = product(f, 'filtro.mjs');
  f.mock.dist = project;
  f.env.NODE_OPTIONS = '--import=data:text/javascript;base64,' + Buffer.from(
    "import fs from 'node:fs'; const move = fs.renameSync;" +
    "fs.renameSync = (a,b) => { move(a,b); if (b.endsWith('.rejected')) process.exit(86); };"
  ).toString('base64');
  try { assert.equal(resume(f).code, 86); }
  finally { delete f.env.NODE_OPTIONS; delete f.mock.dist; }
  const row = f.state().journal.at(-1);
  assert.equal(row.intent, 'undo');
  const failed = latest(f, 'GREEN');
  assert.ok(failed.proofFailure.assertion);
  assert.equal(failures(f, failed).length, 1);
  put(file, 'edição externa');
  const stopped = resume(f);
  assert.equal(stopped.code, 1);
  assert.match(stopped.body.error, /^(RECOVERY_REQUIRED|INTEGRATION_CONFLICT)$/);
  assert.equal(f.run('promote').code, 1);
  assert.deepEqual([read(file), read(payload), read(product(f, row.name + '.backup'))],
    ['edição externa', wrong, original]);
  // O operador guarda a edição à parte e libera a restauração original.
  renameSync(file, join(f.dir, 'externa.mjs'));
  f.wave('resume');
  assert.equal(read(file), original);
  assert.equal(failures(f, failed).length, 1);
  await confirmTestError(f, failed);
  const before = f.state();
  assert.equal(requestRed(f, 'slice').stderr, 'ROUTING_DISPATCH_LIMIT');
  assert.deepEqual(f.state().jobs, before.jobs);
  assert.deepEqual(f.state().slices, before.slices);
}
