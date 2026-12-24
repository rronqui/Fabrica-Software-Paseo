import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import test from 'node:test';
import { exclusive } from '../core/factory-journal.mjs';
import { factoryReport, exportF9 } from '../core/factory-report.mjs';
import { reportView } from '../core/factory-wave.mjs';
import { classifyFailure, confirmedFailure } from '../core/factory-recovery.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, put, read } from './v011-config.test.mjs';
import { accept, assertion, collect, green, phase, product, propose, sharedGreen, wrong } from './v011-integration.test.mjs';

function confirmation(job) {
  const { assignmentId, revision, phase, sliceId } = job;
  const control = { assignmentId, revision, phase, sliceId, name: 'tests', status: 'FAIL',
    origin: 'TESTE', file: job.proofFailure.tests[0], evidence: 'O critério exige dois.' };
  const classification = classifyFailure(job, { control });
  assert.equal(classification.cause, 'invalid_test');
  const { evidenceDigest } = classification;
  return { type: 'failure', id: evidenceDigest, incidentId: evidenceDigest, source: 'local',
    at: new Date().toISOString(), assignmentId, revision, evidenceDigest, classification };
}

const latest = (f, key) => phase(f, key).at(-1);
const request = (f, key) => f.run('request', key, 'slice', 'Corrigir o valor');
const attempt = f => f.state().progress.find(p => p.taskId === 'slice').attempt;

function effects(f) {
  const { jobs, current, journal, progress, waves } = f.state();
  return { starts: f.starts().length, reservations: jobs.length, digest: current.digest,
    journal, progress, integrated: Boolean(waves.at(-1)?.integrated),
    invalidated: jobs.filter(j => j.stale || j.executionProof?.invalidated).map(j => j.assignmentId) };
}

test('A repetição de RED preserva a reentrada obrigatória do GREEN da mesma tarefa', async t => {
  for (const initialBlock of [false, true]) {
    const f = fixture(t);
    f.plan.demand.criteria[0] = 'Exportar o valor dois.';
    const [first] = sharedGreen(f);
    if (initialBlock) {
      f.reply(first, 'BLOCKED');
      f.wave('resume');
      assert.equal(request(f, 'GREEN').code, 0);
    }
    propose(f, latest(f, 'GREEN'), wrong);
    f.wave('resume');
    const failed = latest(f, 'GREEN');
    const run = openRun(f.root, f.runId);
    await exclusive(run, ctx => ctx.save(undefined, { facts: [confirmation(failed)] }));
    assert.equal(request(f, 'RED').code, 0);
    f.reply(latest(f, 'RED'), 'BLOCKED');
    f.wave('resume');
    assert.equal(attempt(f), initialBlock ? 2 : 1);
    assert.ok(f.state().limit - f.state().jobs.length >= 2);
    const before = effects(f);
    const retry = request(f, 'RED');
    if (initialBlock) {
      assert.deepEqual([retry.code, retry.stderr, effects(f)], [1, 'ROUTING_DISPATCH_LIMIT', before]);
    } else {
      assert.equal(retry.code, 0, retry.stderr);
      propose(f, latest(f, 'RED'), assertion(f, 'slice').replace('value, 1', 'value, 2'));
      accept(f, f.wave('resume').slices);
      assert.equal(request(f, 'GREEN').code, 0);
      assert.equal(latest(f, 'GREEN').reentryId, failed.assignmentId);
      assert.equal(attempt(f), 3);
    }
  }
});

async function withdraw(f, job) {
  const run = openRun(f.root, f.runId);
  const fact = run.transitions(run.read()).flatMap(r => r.facts)
    .find(x => x.type === 'failure' && x.assignmentId === job.assignmentId);
  assert.ok(fact);
  const refute = { type: 'refute', id: 'retirar-falha', refId: fact.id,
    source: 'local', at: new Date().toISOString() };
  await exclusive(run, ctx => ctx.save(undefined, { facts: [refute] }), true);
}

function reserveAbsent(f, origin, send) {
  const veto = structuredClone(f.config);
  veto.restrictions.allowedTargets = [origin.routingDecision.selected === 'alto' ? 'medio' : 'alto'];
  f.mock.revokeOnIntent = veto;
  const starts = f.starts().length;
  const result = send();
  delete f.mock.revokeOnIntent;
  put(f.configFile, f.config);
  const job = latest(f, origin.routingKey);
  assert.deepEqual([result.code, job.state, job.absenceProof?.kind, job.previousAssignmentId, f.starts().length],
    [1, 'absent', 'not-invoked', origin.assignmentId, starts]);
  return () => f.run('retry-absent', job.assignmentId);
}

function denied(f, send) {
  const before = effects(f);
  const result = send();
  return [result.code, isDeepStrictEqual(effects(f), before)];
}

test('A retirada da falha de RED impede repetir e aplicar a correção local', async t => {
  const results = [];
  for (const absent of [true, false]) {
    const f = fixture(t);
    f.begin();
    f.wave('next');
    const origin = latest(f, 'RED');
    f.reply(origin, 'BLOCKED');
    f.wave('resume');
    const send = () => request(f, 'RED');
    const retry = absent ? reserveAbsent(f, origin, send) : null;
    if (!absent) assert.equal(send().code, 0);
    const correction = latest(f, 'RED');
    assert.equal(correction.reentryId, origin.assignmentId);
    const file = product(f, correction.writes[0]);
    assert.ok(!existsSync(file));
    if (!absent) propose(f, correction, assertion(f, 'slice'));
    await withdraw(f, origin);
    if (absent) {
      results.push(denied(f, retry));
    } else {
      const before = effects(f);
      assert.equal(collect(f, correction).code, 0);
      const collected = latest(f, 'RED');
      assert.deepEqual([collected.assignmentId, collected.state, collected.result?.status],
        [correction.assignmentId, 'completed', 'PROPOSED']);
      assert.deepEqual(effects(f), before);
      assert.ok(!existsSync(file));
      results.push(denied(f, () => f.cli('wave', 'resume', f.root, f.runId)));
    }
    results.at(-1).push(existsSync(file));
  }
  assert.deepEqual(results, [[1, true, false], [1, true, false]]);
});

test('A retirada da indisponibilidade impede repetir o parecer', async t => {
  const results = [];
  for (const absent of [false, true]) {
    const f = fixture(t);
    const [job] = sharedGreen(f);
    propose(f, job, green);
    f.wave('resume');
    f.wave('next');
    const review = latest(f, 'review-technical');
    f.reply(review, 'BLOCKED', { findings: [], evidence: 'ACCESS_UNAVAILABLE: leitura impedida' });
    f.reply(latest(f, 'review-requirements'), 'PASS', { findings: [] });
    f.wave('resume');
    const send = () => f.run('review', 'technical', '--retry', 'Acesso renovado');
    const retry = absent ? reserveAbsent(f, review, send) : send;
    await withdraw(f, review);
    results.push(denied(f, retry));
  }
  assert.deepEqual(results, [[1, true], [1, true]]);
});

test('A retirada da falha original exclui o esclarecimento derivado do incidente no F9', async t => {
  const f = fixture(t);
  const [a] = sharedGreen(f);
  propose(f, a, wrong);
  f.wave('resume');
  const failed = phase(f, 'GREEN').at(-1);
  assert.equal(failed.diagnostic?.failureKind, 'PROOF_FAILED');
  const { assignmentId, revision, sliceId } = failed;
  const run = openRun(f.root, f.runId);
  const facts = () => run.transitions(run.read()).flatMap(r => r.facts);
  const save = fact => exclusive(run, ctx => ctx.save(undefined, { facts: [fact] }));
  const control = { assignmentId, revision, sliceId, phase: failed.phase, name: 'tests', status: 'FAIL',
    origin: 'CODIGO', file: failed.writes[0], evidence: 'valor divergente da expectativa confirmada' };
  const classification = classifyFailure(failed, { control });
  assert.equal(classification.cause, 'assertion');
  const { evidenceDigest } = classification;
  await save({ type: 'failure', id: evidenceDigest, incidentId: evidenceDigest, source: 'local',
    at: new Date().toISOString(), assignmentId, revision, evidenceDigest, classification });
  assert.equal(confirmedFailure(failed, facts()).classification.cause, 'assertion');

  assert.equal(request(f, 'GREEN').code, 0);
  const attempt = latest(f, 'GREEN');
  assert.equal(attempt.reentryId, assignmentId);
  propose(f, attempt, green);
  f.wave('resume');
  assert.equal(read(product(f, failed.writes[0])), green);
  assert.ok(f.state().waves.at(-1).integrated);

  const tip = run.read();
  const transitions = run.transitions(tip);
  const history = transitions.flatMap(row => row.facts);
  const original = history.find(row => row.type === 'failure' && row.assignmentId === failed.assignmentId &&
    row.revision === failed.revision && row.classification.cause === 'ambiguous');
  assert.ok(original);
  const restore = history.find(row => row.type === 'restore' && row.incidentId === original.incidentId &&
    row.assignmentId === attempt.assignmentId && row.revision === attempt.revision);
  assert.ok(restore);
  const incident = { failed: original.at, restored: restore.at };
  const value = Date.parse(restore.at) - Date.parse(original.at);
  const recoveryMs = { value, unit: 'ms', source: 'transitions', coverage: 'complete' };
  const clarification = confirmedFailure(failed, history);
  assert.ok(clarification?.confirmation);
  assert.notEqual(clarification.id, original.id);

  // Mesmo histórico até a restauração, com uma única retirada em cada projeção.
  for (const target of [clarification, original]) {
    const at = new Date().toISOString();
    const generation = tip.version + 1;
    const transition = { generation, at, facts: [
      { type: 'refute', id: 'retirar-falha', refId: target.id, source: 'local', at },
    ] };
    const snapshot = { version: generation, value: { ...tip.value, transition } };
    const report = factoryReport(snapshot, [...transitions, transition], reportView(snapshot));
    const { incidents, metrics, window } = report;
    const { records } = exportF9(report, { from: window.started, to: window.cutoff,
      target: 'demo', source: 'motor', observer: 'equipe', runId: 'ensaio01' });
    assert.equal(records.length, 1);
    if (target === clarification) {
      assert.deepEqual(incidents, [{ ...incident, recoveryMs }]);
      assert.deepEqual(metrics.recoveryMs, recoveryMs);
      assert.deepEqual(records[0].incident, incident);
    } else {
      assert.deepEqual({ incidents, recovery: metrics.recoveryMs.value,
        coverage: metrics.recoveryMs.coverage, hasIncident: Object.hasOwn(records[0], 'incident') },
      { incidents: [], recovery: null, coverage: 'unknown', hasIncident: false });
    }
  }
});

test('A retirada da própria ausência impede repetir a reserva manual', async t => {
  for (const refuted of [false, true]) {
    const f = fixture(t);
    f.begin();
    const veto = structuredClone(f.config);
    veto.restrictions.allowedTargets = ['alto'];
    f.mock.revokeOnIntent = veto;
    f.wave('next', 'ROUTING_LIVE_VETO');
    delete f.mock.revokeOnIntent;
    put(f.configFile, f.config);

    const job = latest(f, 'RED');
    assert.deepEqual([f.state().routing.rule, job.state, job.absenceProof?.kind, f.starts().length],
      [2, 'absent', 'not-invoked', 0]);
    const run = openRun(f.root, f.runId);
    const failure = () => confirmedFailure(job, run.transitions(run.read()).flatMap(row => row.facts));
    assert.equal(failure()?.classification.cause, 'absent');
    const retry = () => f.run('retry-absent', job.assignmentId);
    if (refuted) {
      await withdraw(f, job);
      assert.equal(failure(), undefined);
      assert.deepEqual(denied(f, retry), [1, true]);
    } else {
      assert.equal(retry().code, 0);
      assert.equal(latest(f, 'RED').previousAssignmentId, job.assignmentId);
      assert.equal(f.starts().length, 1);
    }
  }
});
