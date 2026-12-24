import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { join } from 'node:path';
import { exclusive } from '../core/factory-journal.mjs';
import { classifyFailure } from '../core/factory-recovery.mjs';
import { openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { fixture, project, put, read } from './v011-config.test.mjs';
import { accept, assertion, collect, green, phase, propose, sharedGreen, wrong } from './v011-integration.test.mjs';
import { balance } from '../core/summary.mjs';

const moduleURL = new URL('../core/factory-report.mjs', import.meta.url);
const { factoryReport, exportF9 } = existsSync(moduleURL) ? await import(moduleURL.href) : {};
const at = seconds => new Date(Date.UTC(2026, 11, 1, 0, 0, seconds)).toISOString();
const metadata = { from: at(0), to: at(35), target: 'demo', source: 'motor', observer: 'equipe', runId: 'ensaio01' };
const revision = 'a'.repeat(64), evidenceDigest = 'b'.repeat(64);
const task = 'tarefaPrivada', original = 'origemPrivada';
const fact = (type, time, id, data = {}) => ({ type, id, at: at(time), source: 'local', ...data });
const activity = (type, time, assignmentId, source = 'executor') =>
  fact(type, time, assignmentId + '-' + time, { assignmentId, revision, source });
const wait = (type, time, waitId, kind = 'operational') => fact(type, time, waitId + type, { waitId, kind });

function cycle({ endA = 12, local = false, interrupted = false, refuted = false, cause = 'assertion' } = {}) {
  const transitions = [];
  const save = (time, ...facts) => transitions.push({ generation: transitions.length + 1, at: at(time), facts });
  const origin = { assignmentId: original, revision, evidenceDigest };
  const classification = { ...origin, origin: 'proof', cause, phase: 'GREEN', sliceId: task,
    owner: 'implementer', action: 'request', pauseReason: null };
  const startB = activity('active', 7, original);
  save(0, fact('open', 0, 'abertura'), wait('wait', 0, 'fila'));
  save(2, wait('resume', 2, 'fila'), activity('active', 2, 'A', local ? 'local' : 'executor'));
  if (local) {
    save(4, activity('active', 4, 'A', 'local'));
    save(5, activity('gap', 5, 'A', 'local'));
  }
  save(7, startB);
  save(endA, local ? activity('active', endA, 'A', 'local') : activity('end', endA, 'A'), { ...startB });
  save(17, activity('end', 17, original), fact('failure', 17, 'falha', {
    ...origin, classification, incidentId: 'controle' }), wait('wait', 17, 'correção'));

  const job = (taskId, assignmentId, start) => ({ taskId, sliceId: taskId, assignmentId, revision,
    phase: 'GREEN', routingKey: 'GREEN', started: at(start), executionId: 'exec-' + assignmentId,
    state: 'completed', attempt: 0, executionAttempt: 1, processed: true, valid: true, proof: { expected: 'GREEN' } });
  const jobs = [{ ...job('A', 'A', 0), observed: { usage: { tokens: 123 } } },
    { ...job(task, original, 1), valid: false, proof: null, diagnostic: { failureKind: 'PROOF_FAILED', evidenceDigest } }];
  if (interrupted) save(19, fact('interrupt', 19, 'pausa'));
  else {
    // A reserva sem execução e o reenvio consomem uma só reentrada.
    const retry = { attempt: 1, reentryId: original, retryReason: { reason: 'textoPrivado', diagnostic: evidenceDigest } };
    jobs.push({ ...job(task, 'reserva', 17), ...retry, executionAttempt: 2, state: 'absent',
      executionId: null, processed: false, valid: false, proof: null, previousAssignmentId: original },
      { ...job(task, 'B3', 19), ...retry, executionAttempt: 3, previousAssignmentId: 'reserva' });
    save(20, wait('resume', 20, 'correção'), activity('active', 20, 'B3'));
    save(26, activity('end', 26, 'B3'), fact('restore', 26, 'prova', {
      incidentId: 'controle', assignmentId: 'B3', revision }), wait('wait', 26, 'aceite', 'human'));
    save(35, wait('resume', 35, 'aceite', 'human'), fact('finish', 35, 'fim'));
    if (refuted) save(35, fact('refute', 35, 'retirada', { refId: 'A-2' }));
  }
  const transition = transitions.at(-1);
  const slices = [{ id: 'A', state: interrupted ? 'proved' : 'integrated' },
    { id: task, state: interrupted ? 'blocked' : 'integrated' }];
  const value = { runId: 'demandaPrivada', transition, jobs, slices, waves: [], pending: [],
    phase: interrupted ? 'implementation' : 'closed', ...(!interrupted && { finished: at(35), delivery: { revision } }),
    routing: { version: 3, rule: 2, kind: 'drill', dataClass: 'synthetic', graph: slices.map(({ id }) => ({ id })) },
    progress: [{ taskId: 'A', attempt: 0, reentryIds: [] },
      { taskId: task, attempt: interrupted ? 0 : 1, reentryIds: interrupted ? [] : [original] }] };
  const view = { runId: value.runId, generation: transition.generation, phase: value.phase,
    pending: [], slices, nextAction: interrupted ? 'request' : 'done' };
  return [{ version: transition.generation, value }, transitions, view];
}

test('O relatório por geração calcula atividade e espera sem somar intervalos simultâneos', () => {
  const input = cycle();
  const report = factoryReport?.(...input);
  assert.equal(report?.metrics?.activeMs?.value, 21000);
  const m = report.metrics;
  assert.deepEqual([m.effortMs.value, m.peak.value, m.average.value], [26000, 2, 26 / 35]);
  assert.deepEqual([m.operationalMs.value, m.humanMs.value, m.unclassifiedMs.value], [5000, 9000, 0]);
  assert.deepEqual([m.localMs.value, m.recoveryMs.value, m.rework.value, m.cost.value], [35000, 9000, 1, null]);
  const pass = m.firstPass.numerator == null ? m.firstPass.value : m.firstPass;
  assert.deepEqual([pass.numerator, pass.denominator], [1, 2]);
  assert.equal(report.generation, input[0].version);
  assert.deepEqual(report.window, { started: at(0), cutoff: at(35), finished: at(35) });
  assert.equal(factoryReport(...cycle({ endA: 7 })).metrics.peak.value, 1);

  const sampled = factoryReport(...cycle({ local: true })).metrics;
  assert.deepEqual([sampled.activeMs.value, sampled.effortMs.value, sampled.activeMs.coverage], [18000, 18000, 'partial']);
  const revised = factoryReport(...cycle({ refuted: true })).metrics;
  assert.deepEqual([revised.activeMs.value, revised.peak.value, revised.unclassifiedMs.value,
    revised.activeMs.coverage], [16000, 1, 5000, 'partial']);
  assert.deepEqual(factoryReport(...cycle()), report);

  // Outra fila atravessa a espera de correção, a execução e a decisão humana.
  const overlap = cycle();
  overlap[1].find(t => t.at === at(17)).facts.push(wait('wait', 17, 'outra'));
  overlap[1].at(-1).facts.unshift(wait('resume', 35, 'outra'));
  const concurrent = factoryReport(...overlap).metrics;
  assert.deepEqual([concurrent.operationalMs.value, concurrent.humanMs.value], [5000, 9000]);

  const [snapshot, transitions, view] = cycle({ interrupted: true });
  const partial = factoryReport(snapshot, transitions, view);
  assert.deepEqual([partial.window.cutoff, partial.window.finished, partial.metrics.observedMs.value,
    partial.metrics.localMs.value, partial.nextAction], [at(19), null, 19000, null, 'request']);
  assert.equal(partial.metrics.recoveryMs.coverage, 'pending');
  snapshot.value.transition.at = at(-1);
  snapshot.value.transition.facts[0].at = at(-1);
  const regressed = factoryReport(snapshot, transitions, view).metrics.observedMs;
  assert.notEqual(regressed.coverage, 'complete');
  assert.ok(regressed.value === null || regressed.value >= 0);
});

test('O atraso do registro final preserva a espera humana até a promoção confirmada', () => {
  const input = cycle();
  const last = input[1].at(-1);
  last.at = new Date(Date.parse(at(35)) + 1).toISOString();
  last.facts.find(f => f.type === 'resume' && f.kind === 'human').at = last.at;

  const { humanMs, average, unclassifiedMs } = factoryReport(...input).metrics;
  assert.deepEqual([humanMs.value, humanMs.coverage, unclassifiedMs.value], [9000, 'complete', 0]);
  assert.deepEqual([average.coveredMs, average.coverage, average.value], [35000, 'complete', 26 / 35]);
});

test('O balanço recebe reentradas únicas com motivo saneado e distingue cobertura incompleta', () => {
  const input = cycle();
  const report = factoryReport?.(...input);
  const data = exportF9?.(report, metadata);
  const pairs = data?.records?.[0]?.summary?.metrics?.rework;
  assert.deepEqual(pairs?.map(row => row.reason), ['assertion']);
  assert.doesNotMatch(JSON.stringify(data), /privad[ao]|[a-f0-9]{64}/i);
  assert.deepEqual(input, cycle());
  assert.deepEqual(exportF9(factoryReport(...cycle()), metadata), data);
  const { drills, real } = balance(data);
  assert.deepEqual(real, []);
  assert.deepEqual(drills, [{ target: 'demo', runId: 'ensaio01', source: 'motor', observer: 'equipe',
    localMs: 35000, recoveryMs: 9000, rework: 1, deliveryMs: null, defects: null, interventions: null }]);

  const noOrigin = cycle();
  for (const transition of noOrigin[1]) {
    transition.facts = transition.facts.filter(f => !['failure', 'restore'].includes(f.type));
  }
  const unknown = factoryReport(...noOrigin);
  const incomplete = exportF9(unknown, metadata);
  assert.equal(unknown.metrics.rework.coverage, 'partial');
  assert.deepEqual(incomplete.records[0].summary.metrics.rework, [{ ...pairs[0], reason: null }]);
  assert.equal(balance(incomplete).drills[0].rework, null);
  const ambiguous = factoryReport(...cycle({ cause: 'ambiguous' }));
  assert.equal(balance(exportF9(ambiguous, metadata)).drills[0].rework, null);

  const open = factoryReport(...cycle({ interrupted: true }));
  const [row] = balance(exportF9(open, metadata)).drills;
  assert.deepEqual([row.localMs, row.recoveryMs, row.rework], [null, 'PENDING', 0]);
  for (const change of [{ kind: 'real' }, { to: at(34) }, { observer: '../fora' }]) {
    assert.throws(() => exportF9(report, { ...metadata, ...change }));
  }
  const untyped = cycle();
  delete untyped[0].value.routing.kind;
  const missing = factoryReport(...untyped);
  assert.equal(missing.kind, null);
  assert.throws(() => exportF9(missing, metadata));
  assert.equal(balance(exportF9(missing, { ...metadata, kind: 'drill' })).drills.length, 1);
});

function readRework(f) {
  const report = f.run('report');
  assert.equal(report.code, 0);
  const { window, metrics } = report.body.result;
  const range = { ...metadata, from: window.started, to: window.cutoff };
  const exported = f.run('report', '--f9', put(join(f.dir, 'metadados.json'), range));
  assert.equal(exported.code, 0);
  assert.doesNotMatch(JSON.stringify(report.body), /controle-privado/);
  assert.doesNotMatch(JSON.stringify(exported.body), /controle-privado|filtro\.mjs|[a-f0-9]{64}/);
  const pairs = exported.body.records[0].summary.metrics.rework;
  return { pairs, coverage: metrics.rework.coverage, count: balance(exported.body).drills[0].rework };
}

function history(f) {
  const run = openRun(f.root, f.runId);
  const facts = () => run.transitions(run.read()).flatMap(row => row.facts);
  const save = fact => exclusive(run, ctx => ctx.save(undefined, { facts: [fact] }));
  return { facts, save };
}

function blockedValidation(f) {
  const latest = key => phase(f, key).at(-1);
  const { facts, save } = history(f);
  f.wave('next');
  for (const key of ['review-technical', 'review-requirements']) f.reply(latest(key), 'PASS', { findings: [] });
  f.wave('resume');
  f.wave('next');
  const validator = latest('validate');
  const evidence = 'Falta a exportação padrão';
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: 'Prova ' + name }]));
  gates.contract = { status: 'FAIL', origin: 'CODIGO', evidence };
  f.reply(validator, 'FAIL', { gates, findings: [{ priority: 1, file_path: 'filtro.mjs', title: evidence,
    body: evidence, confidence: 1, line_start: 1, line_end: 1 }] });
  assert.equal(collect(f, validator).code, 0);
  const failure = facts().find(x => x.type === 'failure' && x.assignmentId === validator.assignmentId);
  assert.equal(failure.classification.cause, 'assertion');
  const refute = () => save({ type: 'refute', id: 'retirar-validacao', refId: failure.id,
    source: 'local', at: new Date().toISOString() });
  return { evidence, refute };
}

function absentCorrection(f, a, evidence) {
  const veto = structuredClone(f.config);
  veto.restrictions.allowedTargets = [a.routingDecision.selected === 'alto' ? 'medio' : 'alto'];
  f.mock.revokeOnIntent = veto;
  assert.equal(f.run('request', 'GREEN', a.sliceId, evidence).code, 1);
  delete f.mock.revokeOnIntent;
  put(f.configFile, f.config);
  const absent = phase(f, 'GREEN').at(-1);
  assert.equal(absent.absenceProof?.kind, 'not-invoked');
  assert.equal(absent.reentryId, a.assignmentId);
  return absent;
}

test('O F9 conserva a causa comprovada da correção sem atribuir causa incerta', async t => {
  const f = fixture(t, 2);
  f.plan.slices.pop();
  f.plan.demand.criteria.pop();
  f.plan.demand.criteria[0] = 'Exportar um por nome e como padrão.';
  f.plan.demand.criteria[1] = 'Exportar o valor dois.';
  const [a, b] = sharedGreen(f);
  propose(f, a, green);
  propose(f, b, wrong);
  f.wave('resume');
  const latest = key => phase(f, key).at(-1);
  const { facts, save } = history(f);
  const failed = latest('GREEN');
  const { assignmentId, revision, sliceId } = failed;
  const control = { assignmentId, revision, sliceId, phase: failed.phase, name: 'tests', status: 'FAIL',
    origin: 'TESTE', file: failed.proofFailure.tests[0], evidence: 'controle-privado exige dois' };
  const classification = classifyFailure(failed, { control });
  const { evidenceDigest } = classification;
  assert.notEqual(evidenceDigest, failed.diagnostic.evidenceDigest);
  assert.notEqual(evidenceDigest, failed.proofFailure.evidenceDigest);
  await save({ type: 'failure', id: evidenceDigest, incidentId: evidenceDigest, source: 'local',
    at: new Date().toISOString(), assignmentId, revision, evidenceDigest, classification });
  assert.deepEqual(facts().filter(x => x.type === 'failure' && x.assignmentId === assignmentId)
    .map(x => x.classification.cause), ['ambiguous', 'invalid_test']);
  assert.equal(f.run('request', 'RED', sliceId, 'Ajustar expectativa').code, 0);
  propose(f, latest('RED'), assertion(f, sliceId).replace('value, 1', 'value, 2'));
  accept(f, [f.wave('resume').slices[1]]);
  assert.equal(f.run('request', 'GREEN', sliceId, 'Continuar').code, 0);
  propose(f, latest('GREEN'), wrong);
  assert.equal(f.wave('resume').phase, 'review');

  // A validação global aponta para o outro GREEN, que tinha sido aprovado.
  const { evidence, refute } = blockedValidation(f);
  const absent = absentCorrection(f, a, evidence);
  assert.equal(f.run('retry-absent', absent.assignmentId).code, 0);
  assert.equal(latest('GREEN').reentryId, absent.reentryId);

  f.mock.dist = project;
  const known = readRework(f);
  assert.deepEqual(known.pairs.map(p => p.reason).sort(), ['assertion', 'invalid_test', 'invalid_test']);
  const local = known.pairs.filter(p => p.reason === 'invalid_test');
  assert.equal(local[0].taskId, local[1].taskId);
  assert.notEqual(local[0].taskId, known.pairs.find(p => p.reason === 'assertion').taskId);
  assert.deepEqual([known.coverage, known.count], ['complete', 3]);
  assert.deepEqual(readRework(f), known);
  await refute();
  const partial = readRework(f);
  assert.deepEqual(partial.pairs, known.pairs.map(p => p.reason === 'assertion' ? { ...p, reason: null } : p));
  assert.deepEqual([partial.coverage, partial.count], ['partial', null]);
});

function pendingCorrection(t) {
  const f = fixture(t);
  f.plan.demand.criteria[0] = 'Exportar um por nome e como padrão.';
  const [a] = sharedGreen(f);
  propose(f, a, green);
  assert.equal(f.wave('resume').phase, 'review');
  return { f, a, ...blockedValidation(f) };
}

test('A refutação da causa global impede outro envio e a aplicação da correção', async t => {
  const first = pendingCorrection(t);
  const absent = absentCorrection(first.f, first.a, first.evidence);
  await first.refute();
  const before = first.f.state();
  assert.equal(before.reopening.previousAssignmentId, first.a.assignmentId);
  const starts = first.f.starts().length;
  const retry = first.f.run('retry-absent', absent.assignmentId);
  assert.equal(first.f.state().jobs.length, before.jobs.length, 'A causa refutada não autoriza outra intenção');
  assert.equal(first.f.starts().length, starts);
  assert.equal(retry.code, 1);
  assert.match(retry.stderr, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED|ROUTING_STAGE_RESERVED)$/);

  // Uma intenção já enviada continua coletável após a retirada da prova.
  const { f, a, evidence, refute } = pendingCorrection(t);
  assert.equal(f.run('request', 'GREEN', a.sliceId, evidence).code, 0);
  const sent = phase(f, 'GREEN').at(-1);
  assert.equal(sent.previousAssignmentId, a.assignmentId);
  await refute();
  propose(f, sent, green + 'export default value;\n');
  assert.equal(collect(f, sent).code, 0);
  const collected = f.state();
  const job = collected.jobs.at(-1);
  assert.deepEqual([job.assignmentId, job.state, job.result?.status], [sent.assignmentId, 'completed', 'PROPOSED']);
  assert.equal(collected.reopening.previousAssignmentId, a.assignmentId);
  assert.equal(read(join(f.root, 'filtro.mjs')), green);
  const resumed = f.cli('wave', 'resume', f.root, f.runId);
  assert.equal(resumed.code, 1);
  assert.match(resumed.body.error, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/);
  const after = f.state();
  assert.equal(read(join(f.root, 'filtro.mjs')), green);
  assert.deepEqual(after.journal, collected.journal);
  assert.equal(after.current.digest, sent.revision);
  assert.deepEqual(after.reopening, collected.reopening);
  assert.ok(!after.waves.at(-1).integrated);
});
