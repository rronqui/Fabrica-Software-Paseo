import assert from 'node:assert/strict';
import test from 'node:test';
import { taskAttempt } from '../core/factory-state.mjs';
import { nextIntegrationAttempt } from '../core/scheduler.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { fixture, put, read } from './v011-config.test.mjs';
import { accept, assertion, collect, green, phase, propose, sharedGreen } from './v011-integration.test.mjs';

const latest = (f, key) => phase(f, key).at(-1);
const bySlice = (f, id) => f.state().jobs.filter(j => j.sliceId === id);
const resume = f => f.cli('wave', 'resume', f.root, f.runId);

function failures(f, job) {
  const run = openRun(f.root, f.runId);
  return run.transitions(run.read()).flatMap(row => row.facts)
    .filter(fact => fact.type === 'failure' && fact.assignmentId === job.assignmentId);
}

const axes = ['review-technical', 'review-requirements'];
const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: 'Prova ' + name }]));

function opinions(f) {
  f.wave('next');
  for (const key of axes) f.reply(latest(f, key), 'PASS', { findings: [] });
  f.wave('resume');
  f.wave('next');
  return latest(f, 'validate');
}

function rejectedCandidate(t, limit) {
  const f = fixture(t, 2);
  f.plan.limit = limit;
  f.plan.demand.criteria[0] = 'Exportar um por nome e como padrão.';
  Object.assign(f.plan.slices[2], { dependsOn: ['filtro'], reads: ['filtro.mjs'] });
  for (const job of sharedGreen(f)) propose(f, job, green);
  f.wave('resume');
  f.wave('next');
  propose(f, latest(f, 'RED'), assertion(f, 'resumo') +
    "\nimport * as input from './filtro.mjs';\ntest('entrada', () => assert.equal(input.default ?? input.value, 1));");
  accept(f, [f.wave('resume').slices[2]]);
  f.wave('next');
  propose(f, latest(f, 'GREEN'), green);
  assert.ok(f.wave('resume').slices.every(s => s.state === 'integrated'));
  const validator = opinions(f);
  const evidence = 'Falta a exportação padrão';
  f.reply(validator, 'FAIL', { findings: [{ priority: 1, file_path: 'filtro.mjs', title: evidence,
    body: evidence, confidence: 1, line_start: 1, line_end: 1 }],
    gates: { ...gates, contract: { status: 'FAIL', origin: 'CODIGO', evidence } } });
  for (let i = 0; i < 2; i++) assert.equal(collect(f, validator).code, 0);
  assert.equal(latest(f, 'validate').diagnostic.failureKind, 'QUALITY_BLOCKED');
  assert.deepEqual(failures(f, validator).map(x => x.classification.cause), ['assertion'],
    'a recoleta deve preservar uma única falha atribuída à implementação');
  return f;
}

function selective(t, compatible) {
  const f = rejectedCandidate(t, compatible ? 13 : 20);
  const before = f.state();
  const request = id => f.run('request', 'GREEN', id, 'Incluir a exportação padrão');
  assert.equal(request('ordem').code, 1);
  assert.deepEqual(f.state().jobs, before.jobs);
  assert.deepEqual(f.state().slices, before.slices);
  const prior = bySlice(f, 'filtro').at(-1);
  if (compatible) {
    const sessions = read(f.mock.sessions);
    put(f.mock.sessions, sessions + JSON.stringify({ created: true, cwd: f.dir, workspaceId: prior.workspaceId }) + '\n');
    assert.equal(request('filtro').code, 1);
    assert.equal(f.starts().length, 9);
    assert.deepEqual(f.state().jobs, before.jobs);
    put(f.mock.sessions, sessions);
    assert.equal(f.wave().remaining, 4);
    f.mock.lost = true;
    assert.equal(request('filtro').stderr, 'ROUTING_START_UNCONFIRMED');
    delete f.mock.lost;
    const pending = latest(f, 'GREEN');
    assert.deepEqual([pending.state, f.wave().occupied], ['unknown', 1]);
    assert.equal(f.run('retry-absent', pending.assignmentId).code, 1);
    assert.equal(f.wave('resume').remaining, 3);
    assert.equal(latest(f, 'GREEN').correlation, pending.correlation);
  } else {
    const veto = structuredClone(f.config);
    veto.restrictions.allowedTargets = [prior.routingDecision.selected === 'alto' ? 'medio' : 'alto'];
    f.mock.revokeOnIntent = veto;
    assert.equal(request('filtro').code, 1);
    delete f.mock.revokeOnIntent;
    put(f.configFile, f.config);
    const absent = latest(f, 'GREEN');
    assert.equal(absent.absenceProof.kind, 'not-invoked');
    assert.equal(f.run('retry-absent', absent.assignmentId).code, 0);
    assert.equal(f.run('retry-absent', absent.assignmentId).code, 1);
    assert.equal(latest(f, 'GREEN').reentryId, absent.reentryId);
    assert.equal(f.wave().remaining, 9);
  }
  const retry = latest(f, 'GREEN');
  assert.equal(retry.executionAttempt, compatible ? 2 : 3);
  assert.equal(retry.routingDecision.selected, prior.routingDecision.selected);
  assert.equal(retry.workspaceId, prior.workspaceId);
  assert.equal(f.starts().length, 10);
  assert.deepEqual(f.state().progress.find(p => p.taskId === 'filtro').reentryIds, [prior.assignmentId]);
  assert.deepEqual(f.wave().slices.map(s => s.state), ['green', 'integrated', 'stale']);
  propose(f, retry, green + (compatible ? 'export default value;\n' : 'export default 2;\n'));
  const index = f.calls().length;
  const result = resume(f);
  assert.ok(f.calls().slice(index).some(c => c.op === 'tap' && c.args.some(a => a.endsWith('resumo.test.mjs'))));
  assert.deepEqual(bySlice(f, 'ordem'), before.jobs.filter(j => j.sliceId === 'ordem'));
  assert.equal(bySlice(f, 'resumo').length, 2);
  assert.equal(f.run('promote').code, 1);
  if (!compatible) {
    assert.equal(result.code, 1);
    assert.equal(f.state().waves.at(-1).conflict, true);
    const consumer = f.wave().slices[2];
    assert.ok(consumer.state === 'blocked' || consumer.reason, 'a prova incompatível deve identificar C');
    assert.equal(request('filtro').code, 1);
    assert.equal(f.starts().length, 10);
    return;
  }
  assert.equal(result.code, 0);
  assert.equal(f.state().reviewRound, 2);
  assert.equal(latest(f, 'GREEN').valid, true);
  assert.equal(bySlice(f, 'resumo').at(-1).revalidated.proofDigest, f.state().waves.at(-1).proofDigest);
  const validator = opinions(f);
  for (const key of [...axes, 'validate']) {
    const jobs = phase(f, key);
    assert.equal(jobs.length, 2);
    assert.ok(jobs[0].stale);
    assert.notEqual(jobs[0].revision, jobs[1].revision);
    assert.equal(jobs[1].revision, inventory(f.root).digest);
  }
  f.reply(validator, 'PASS', { findings: [], gates });
  assert.equal(f.wave('resume').remaining, 0);
  assert.equal(f.run('promote').code, 0);
}

test('A recuperação seletiva preserva independentes e revalida dependências com orçamento e vínculo válidos', t => {
  selective(t, true);
  selective(t, false);
  // Três reservas vetadas antes do envio esgotam só a tentativa de execução.
  const f = fixture(t);
  f.begin();
  const veto = structuredClone(f.config);
  veto.restrictions.allowedTargets = ['alto'];
  f.mock.revokeOnIntent = veto;
  f.wave('next', 'ROUTING_LIVE_VETO');
  for (const attempt of [2, 3]) {
    put(f.configFile, f.config);
    assert.equal(f.run('retry-absent', latest(f, 'RED').assignmentId).code, 1);
    const job = latest(f, 'RED');
    assert.deepEqual([job.state, job.executionAttempt, job.attempt], ['absent', attempt, 0]);
  }
  delete f.mock.revokeOnIntent;
  put(f.configFile, f.config);
  assert.equal(f.run('retry-absent', latest(f, 'RED').assignmentId).code, 1);
  assert.deepEqual([f.wave().remaining, f.starts().length], [17, 0]);

  const progress = [];
  for (const id of ['r1', 'r2', 'r3', 'r3']) taskAttempt(progress, { assignmentId: id }, 'filtro');
  assert.deepEqual(progress[0].reentryIds, ['r1', 'r2', 'r3']);
  assert.throws(() => taskAttempt(progress, { assignmentId: 'r4' }, 'filtro'), /ROUTING_DISPATCH_LIMIT/);
  assert.deepEqual([2, 3].map(nextIntegrationAttempt), [3, null]);
});
