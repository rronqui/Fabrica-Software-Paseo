import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { exclusive } from '../core/factory-journal.mjs';
import { classifyFailure, confirmedFailure } from '../core/factory-recovery.mjs';
import { balance } from '../core/summary.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, hash, project, put, read } from './v011-config.test.mjs';
import { collect, green, phase, product, propose, sharedGreen, wrong } from './v011-integration.test.mjs';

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

function failedGreens(f) {
  f.plan.demand.criteria[0] = 'Exportar dois no filtro.';
  f.plan.demand.criteria[1] = 'Exportar dois na ordenação.';
  for (const job of sharedGreen(f)) propose(f, job, wrong);
  f.wave('resume');
  const [a, b] = phase(f, 'GREEN');
  const run = openRun(f.root, f.runId);
  const save = fact => exclusive(run, ctx => ctx.save(undefined, { facts: [fact] }));
  return { a, b, run, save };
}

test('A reabertura de RED depende de controle independente verificável na releitura', async t => {
  const f = fixture(t, 2);
  const { a, b, run, save } = failedGreens(f);
  const before = run.read();
  const first = confirmation(a);
  // A cópia pública tem todos os campos e o digest correto, mas perdeu a procedência.
  await assert.rejects(save(structuredClone(first)), /ROUTING_CHECKPOINT_INVALID/);
  assert.deepEqual(run.read(), before);
  await save(confirmation(a));
  const { version } = run.read();
  const file = join(f.runDir, 'checkpoints', String(version), 'checkpoint.json');
  const { checksum, ...record } = JSON.parse(read(file));
  const { integrity, ...state } = record.value;
  f.mock.dist = project;
  assert.equal(f.wave().generation, version);

  // Manter o controle de A e trocar só a conclusão pública pela de B.
  // Os dois selos externos continuam válidos. Cada leitura usa outro processo.
  const stored = state.transition.facts.find(fact => fact.type === 'failure');
  assert.equal(stored.assignmentId, a.assignmentId);
  const other = structuredClone(confirmation(b));
  Object.assign(stored, other, { at: stored.at, classification: { ...stored.classification, ...other.classification } });
  record.value = { ...state, integrity: hash(JSON.stringify(state)) };
  put(file, { ...record, checksum: hash(JSON.stringify(record)) });
  const sealed = read(file);
  f.wave('status', 'ROUTING_CHECKPOINT_INVALID');
  assert.equal(f.run('request', 'RED', b.sliceId, 'Corrigir expectativa').code, 1);
  assert.equal(f.starts().length, 4);
  assert.equal(read(file), sealed);
  assert.equal(existsSync(join(f.runDir, 'checkpoints', String(version + 1))), false);
});

test('O saldo considera as demais fatias com prova reprovada antes de reabrir RED', async t => {
  const f = fixture(t, 2);
  f.plan.slices.pop();
  f.plan.demand.criteria.pop();
  f.plan.limit = 9;
  const { a, b, run, save } = failedGreens(f);
  assert.deepEqual([a, b].map(job => job.diagnostic?.failureKind), ['PROOF_FAILED', 'PROOF_FAILED']);
  await save(confirmation(a));
  const before = run.read().value;
  assert.equal(before.jobs.length, 4);
  assert.equal(before.limit - before.jobs.length, 5);
  const red = before.jobs.find(job => job.routingKey === 'RED' && job.sliceId === a.sliceId);
  assert.ok(red.acceptance && !red.stale);

  // RED e GREEN de A, GREEN de B e os três controles globais exigem seis intenções.
  const request = f.run('request', 'RED', a.sliceId, 'Corrigir expectativa');
  const after = run.read().value;
  assert.equal(after.jobs.length, 4, 'Saldo insuficiente para reabrir RED');
  assert.equal(f.starts().length, 4);
  assert.deepEqual([request.code, request.stderr], [1, 'ROUTING_DISPATCH_LIMIT']);
  assert.deepEqual(after.jobs, before.jobs);
  assert.deepEqual(after.slices, before.slices);
  assert.deepEqual(after.waves, before.waves);
});


test('Duas fatias com teste inválido confirmado exigem saldo para dois RED e dois GREEN', async t => {
  for (const limit of [10, 11]) {
    const f = fixture(t, 2);
    f.plan.slices.pop();
    f.plan.demand.criteria.pop();
    f.plan.limit = limit;
    const { a, b, run, save } = failedGreens(f);
    for (const job of [a, b]) {
      assert.equal(job.diagnostic?.failureKind, 'PROOF_FAILED');
      await save(confirmation(job));
    }
    const before = run.read().value;
    assert.equal(before.limit, limit);
    assert.equal(before.jobs.length, 4);
    assert.equal(f.starts().length, 4);
    for (const { sliceId } of [a, b]) {
      const red = before.jobs.find(job => job.routingKey === 'RED' && job.sliceId === sliceId);
      assert.ok(red?.acceptance && !red.stale);
    }

    // Cada fatia exige RED e GREEN. Com os três controles globais, faltam sete intenções.
    const request = f.run('request', 'RED', a.sliceId, 'Corrigir expectativa');
    const after = run.read().value;
    if (limit === 10) {
      assert.equal(after.jobs.length, 4, 'Seis intenções não cobrem as sete etapas restantes');
      assert.equal(f.starts().length, 4);
      assert.deepEqual([request.code, request.stderr], [1, 'ROUTING_DISPATCH_LIMIT']);
      assert.deepEqual(after.jobs, before.jobs);
      assert.deepEqual(after.slices, before.slices);
      assert.deepEqual(after.waves, before.waves);
    } else {
      assert.equal(request.code, 0);
      assert.equal(after.jobs.length, 5);
      assert.equal(f.starts().length, 5);
      const next = after.jobs.at(-1);
      assert.deepEqual([next.routingKey, next.sliceId], ['RED', a.sliceId]);
    }
  }
});
async function localCorrection(t, scenario) {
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

  const absent = scenario === 'absent';
  if (absent) {
    const veto = structuredClone(f.config);
    veto.restrictions.allowedTargets = [a.routingDecision.selected === 'alto' ? 'medio' : 'alto'];
    f.mock.revokeOnIntent = veto;
  }
  const request = f.run('request', 'GREEN', sliceId, 'Corrigir a implementação');
  assert.equal(request.code, absent ? 1 : 0, request.stderr);
  delete f.mock.revokeOnIntent;
  put(f.configFile, f.config);
  const attempt = phase(f, 'GREEN').at(-1);
  assert.equal(attempt.reentryId, assignmentId);
  if (scenario !== 'confirmed') {
    await save({ type: 'refute', id: 'retirar-justificativa', refId: evidenceDigest,
      source: 'local', at: new Date().toISOString() });
    assert.equal(confirmedFailure(failed, facts()), undefined);
  }

  const before = f.state();
  const starts = f.starts().length;
  const file = product(f, failed.writes[0]);
  const prior = read(file);
  assert.notEqual(prior, green);
  function resumeCorrection() {
    propose(f, attempt, green);
    assert.equal(collect(f, attempt).code, 0);
    const collected = f.state().jobs.at(-1);
    assert.deepEqual([collected.assignmentId, collected.state, collected.result?.status],
      [attempt.assignmentId, 'completed', 'PROPOSED']);
    assert.equal(read(file), prior);
    return f.cli('wave', 'resume', f.root, f.runId);
  }
  return { f, facts, failed, attempt, before, starts, file, prior, resumeCorrection };
}

test('A retirada da causa de uma correção local GREEN impede repetição e aplicação sem impedir coleta', async t => {
  const effects = {};
  for (const scenario of ['absent', 'sent']) {
    const { f, attempt, before, starts, file, prior, resumeCorrection } = await localCorrection(t, scenario);
    if (scenario === 'absent') {
      assert.equal(attempt.absenceProof?.kind, 'not-invoked');
      const retry = f.run('retry-absent', attempt.assignmentId);
      effects.retryDenied = retry.code === 1 &&
        /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED|ROUTING_STAGE_RESERVED)$/.test(retry.stderr);
    } else {
      const resumed = resumeCorrection();
      effects.resumeDenied = resumed.code === 1 &&
        /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/.test(resumed.body?.error);
    }

    const after = f.state();
    effects[scenario] = {
      sessions: f.starts().length - starts,
      intentions: after.jobs.length - before.jobs.length,
      written: read(file) !== prior || after.current.digest !== before.current.digest,
      integrated: Boolean(after.waves.at(-1).integrated),
      invalidated: after.jobs.some((job, i) => (job.stale && !before.jobs[i]?.stale) ||
        (job.executionProof?.invalidated && !before.jobs[i]?.executionProof?.invalidated)),
      journalChanged: JSON.stringify(after.journal) !== JSON.stringify(before.journal),
    };
  }
  const unchanged = { sessions: 0, intentions: 0, written: false, integrated: false,
    invalidated: false, journalChanged: false };
  assert.deepEqual(effects, { retryDenied: true, absent: unchanged, resumeDenied: true, sent: unchanged });
});

test('O esclarecimento de uma falha mantém um único incidente e a recuperação original no balanço', async t => {
  const { f, facts, failed, attempt, file, resumeCorrection } = await localCorrection(t, 'confirmed');
  const resumed = resumeCorrection();
  assert.equal(resumed.code, 0);
  assert.equal(read(file), green);
  assert.ok(f.state().waves.at(-1).integrated);

  const history = facts();
  const original = history.find(row => row.type === 'failure' && row.assignmentId === failed.assignmentId &&
    row.revision === failed.revision && row.classification.cause === 'ambiguous');
  assert.ok(original);
  const restore = history.find(row => row.type === 'restore' && row.incidentId === original.incidentId &&
    row.assignmentId === attempt.assignmentId && row.revision === attempt.revision);
  assert.ok(restore);
  const incident = { failed: original.at, restored: restore.at };
  const value = Date.parse(restore.at) - Date.parse(original.at);
  const recoveryMs = { value, unit: 'ms', source: 'transitions', coverage: 'complete' };

  f.mock.dist = project;
  const report = f.run('report');
  assert.equal(report.code, 0, report.stderr);
  const { window, metrics, incidents } = report.body.result;
  const metadata = { from: window.started, to: window.cutoff, target: 'demo', source: 'motor',
    observer: 'equipe', runId: 'ensaio01' };
  const exported = f.run('report', '--f9', put(join(f.dir, 'metadados.json'), metadata));
  assert.equal(exported.code, 0, exported.stderr);
  const { drills } = balance(exported.body);
  assert.deepEqual({
    incidents, recoveryMs: metrics.recoveryMs,
    exported: exported.body.records.map(record => record.incident),
    balance: drills.map(row => row.recoveryMs),
  }, { incidents: [{ ...incident, recoveryMs }], recoveryMs, exported: [incident], balance: [value] });
});
