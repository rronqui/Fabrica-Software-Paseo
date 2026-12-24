import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, hash, put } from './v011-config.test.mjs';
import { collect, green, phase, propose, reviewAndValidate, sharedGreen } from './v011-integration.test.mjs';
import { history, recommendCapacity } from '../core/factory-optimization.mjs';

const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const sessions = (f, rows) => put(f.mock.sessions, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
const receipt = r => [r.code, r.body?.error ?? r.stderr];

function validated(f) {
  const [job] = sharedGreen(f);
  propose(f, job, green);
  assert.equal(f.wave('resume').phase, 'review');
  reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  return phase(f, 'validate')[0];
}

test('V11-AC21 · collect terminal sem confirmação não devolve sucesso histórico', t => {
  const f = fixture(t);
  const job = validated(f);
  const before = f.wave();
  const rows = f.starts();
  const reply = f.mock.replies[job.assignmentId];
  const outcomes = {};
  function observe(label) {
    outcomes[label] = receipt(collect(f, job));
    assert.deepEqual(f.wave(), before);
    assert.deepEqual(phase(f, 'validate')[0], job);
  }
  sessions(f, rows.filter(r => r.id !== job.executionId));
  observe('ausente');
  sessions(f, rows);
  delete f.mock.replies[job.assignmentId];
  observe('ativa');
  f.mock.replies[job.assignmentId] = reply;
  f.mock.fault = { method: 'readFileSync', target: f.mock.sessions, code: 'ETIMEDOUT' };
  observe('timeout');
  delete f.mock.fault;
  assert.ok(f.calls().some(c => c.op === 'fault' && c.code === 'ETIMEDOUT'));
  const incomplete = structuredClone(rows);
  delete incomplete.find(r => r.id === job.executionId).cwd;
  sessions(f, incomplete);
  observe('incerta');
  sessions(f, rows);
  f.env.FABRICA_ROUTING_HOST_ID = 'outro-host';
  assert.deepEqual(receipt(collect(f, job)), [1, 'ROUTING_CONTEXT_INVALID']);
  assert.deepEqual(f.wave(), before);
  f.env.FABRICA_ROUTING_HOST_ID = job.hostId;
  assert.equal(collect(f, job).code, 0);
  assert.deepEqual(f.wave(), before);
  assert.equal(f.starts().length, rows.length);
  assert.deepEqual(outcomes, { ausente: [1, inconclusive], ativa: [1, inconclusive],
    timeout: [1, inconclusive], incerta: [1, inconclusive] });
});

test('V11-AC21 · resultado rejeitado também exige nova confirmação terminal', t => {
  const f = fixture(t);
  f.begin();
  f.wave('next');
  const [first] = phase(f, 'RED');
  f.reply(first, 'PROPOSED', { manifestHash: 'inválido' });
  collect(f, first);
  const [failed] = phase(f, 'RED');
  assert.equal(failed.state, 'failed');
  assert.equal(failed.diagnostic.failureKind, 'INVALID_RESPONSE');
  const before = f.wave();
  delete f.mock.replies[first.assignmentId];
  const outcome = receipt(collect(f, first));
  assert.deepEqual(f.wave(), before);
  assert.deepEqual(phase(f, 'RED')[0], failed);
  assert.deepEqual(outcome, [1, inconclusive]);
});

for (const [key, missing] of [['validate', 'Thinking'], ['validate', 'Mode'], ['review-technical', 'Mode']]) {
  test('V11-AC21/22 · conflito terminal precede falta de ' + missing + ' em ' + key, t => {
    const f = fixture(t);
    validated(f);
    const [job] = phase(f, key);
    const before = f.wave();
    const rows = f.starts();
    const reply = f.mock.replies[job.assignmentId];
    assert.equal(collect(f, job).code, 0);
    assert.deepEqual(f.wave(), before);
    const changed = { ...reply, evidence: 'novo resultado da mesma sessão' };
    const incomplete = structuredClone(rows);
    delete incomplete.find(r => r.id === job.executionId)[missing];
    sessions(f, incomplete);
    f.mock.replies[job.assignmentId] = changed;
    const conflict = receipt(collect(f, job));
    const saved = phase(f, key)[0];
    const after = f.wave();
    sessions(f, rows);
    f.mock.replies[job.assignmentId] = reply;
    const repeated = receipt(collect(f, job));
    assert.deepEqual(f.wave(), after);
    assert.deepEqual(phase(f, key)[0], saved);
    const promotion = f.run('promote');
    assert.deepEqual({ conflict, repeated, invalid: saved.valid === false, refuted: !!saved.refuted,
      dependent: !!phase(f, 'validate')[0].stale, promotion: promotion.code, delivered: !!f.state().delivery },
    { conflict: [1, inconclusive], repeated: [1, inconclusive], invalid: true, refuted: true,
      dependent: true, promotion: 1, delivered: false });
    assert.ok(after.generation > before.generation);
    assert.equal(after.remaining, before.remaining);
    assert.equal(f.starts().length, rows.length);
    assert.equal(saved.error, 'Conflicting terminal results');
    assert.deepEqual(saved.executionProof, { ...job.executionProof, invalidated: true });
    assert.deepEqual(saved.result, job.result);
    assert.equal(saved.resultDigest, job.resultDigest);
    assert.equal(saved.responseDigest, job.responseDigest);
    assert.equal(saved.conflictDigest, hash(JSON.stringify([job.executionId, 'completed', JSON.stringify(changed)])));
    assert.ok(saved.stale);
  });
}

// Apenas a classificação do plano é real. O transporte continua sendo o dublê offline.
function classified(t, index) {
  const f = fixture(t, index);
  Object.assign(f.plan.routing, { kind: 'real', dataClass: 'internal' });
  for (const target of f.config.targets) target.allowedData = ['internal'];
  f.env.FABRICA_ROUTING_DATA_CLASS = 'internal';
  put(f.configFile, f.config);
  return f;
}

function refute(f, job) {
  const rows = f.starts();
  rows.find(r => r.id === job.executionId).id += '-outra';
  sessions(f, rows);
  assert.deepEqual(receipt(collect(f, job)), [1, inconclusive]);
  assert.equal(f.state().refutation?.assignmentId, job.assignmentId);
}

function checkClosure(f) {
  const { finished, metrics } = f.state();
  assert.equal(f.wave().pending.length, 0);
  const records = history(f.root, 'auto');
  const key = { root: f.root, risk: 'low', workspace: 'shared', rule: f.state().routing.rule };
  const successes = Array.from({ length: 5 }, (_, i) => ({
    ...key, runId: 'anterior-' + i, kind: 'real', dataClass: 'internal', peak: 5,
    endedAt: new Date(1000 * i).toISOString(), complete: true, terminalFailure: false,
    blockingFinding: false, saturation: false, sliceCount: 5, reentries: 0,
  }));
  const decide = (mode, extra) => recommendCapacity({ ...key, base: 3, ceiling: 8, mode,
    records: [...successes, ...extra] });
  assert.equal(decide('auto', []).initialCapacity, 4);
  assert.equal(decide('observe', []).recommended, 4);
  assert.equal(decide('observe', []).initialCapacity, 3);
  assert.deepEqual(history(f.root, 'off'), []);
  assert.equal(decide('off', records).sampleCount, 0);
  assert.deepEqual([decide('auto', records).initialCapacity, decide('observe', records).recommended,
    records.length, !!finished, metrics?.terminalFailure, metrics?.complete], [3, 3, 1, true, true, true]);
  assert.ok(Number.isFinite(Date.parse(finished)));
  assert.deepEqual(records, [metrics]);
  assert.equal(metrics.endedAt, finished);
  assert.equal(metrics.runId, f.runId);
  const before = f.wave();
  f.wave('resume');
  f.wave('resume');
  assert.deepEqual(f.wave(), before);
  assert.deepEqual(history(f.root, 'auto'), records);
  assert.equal(f.run('promote').code, 1);
}

test('V11-AC12/13/22 · refutação antes de promover encerra uma única amostra adversa', t => {
  const f = classified(t);
  refute(f, validated(f));
  checkClosure(f);
});

test('V11-AC12/13/21 · encerrar só após conciliar a última sessão em resume', t => {
  const f = classified(t, 2);
  f.begin();
  f.wave('next');
  const [a, b] = phase(f, 'RED');
  f.reply(a, 'BLOCKED');
  assert.equal(collect(f, a).code, 0);
  assert.ok(!f.state().finished);
  refute(f, a);
  assert.equal(f.wave('resume').occupied, 1);
  assert.ok(!f.state().finished && !f.state().metrics);
  assert.deepEqual(history(f.root, 'auto'), []);
  f.reply(b, 'BLOCKED');
  assert.equal(f.wave('resume').occupied, 0);
  assert.equal(f.starts().length, 2);
  checkClosure(f);
});
