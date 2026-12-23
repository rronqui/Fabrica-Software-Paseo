import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture, hash, put } from './v011-config.test.mjs';
import { collect, green, phase, propose, reviewAndValidate, sharedGreen } from './v011-integration.test.mjs';
import { gateNames } from '../core/validation.mjs';

function integrated(t) {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  propose(f, job, green);
  assert.equal(f.wave('resume').phase, 'review');
  return f;
}

for (const cause of ['resultado', 'sessão']) {
  test('V11-AC21/22 · recoleta terminal refutada por ' + cause + ' impede promoção após releitura', t => {
    const f = integrated(t);
    const validator = reviewAndValidate(f, 2);
    f.wave('resume');
    const job = cause === 'resultado' ? validator : phase(f, 'RED')[0];
    const before = f.wave();
    const sessions = f.starts();
    const original = f.mock.replies[job.assignmentId];
    const reads = () => f.calls().filter(c => c.op === 'logs').length;
    const initialReads = reads();
    collect(f, job);
    const observed = reads() > initialReads;
    assert.equal(f.wave().generation, before.generation, 'repetição idêntica não grava');
    put(f.mock.sessions, sessions.filter(s => s.id !== job.executionId).map(s => JSON.stringify(s)).join('\n'));
    collect(f, job);
    assert.equal(f.wave().generation, before.generation, 'sem observação não há refutação');
    assert.equal(phase(f, job.routingKey)[0].valid, true);
    const rows = structuredClone(sessions);
    if (cause === 'sessão') rows.find(s => s.id === job.executionId).id += '-outra';
    else f.mock.replies[job.assignmentId] = { ...original, evidence: 'evidência substituída' };
    put(f.mock.sessions, rows.map(s => JSON.stringify(s)).join('\n') + '\n');
    collect(f, job);
    const after = f.wave();
    collect(f, job);
    assert.equal(f.wave().generation, after.generation, 'mesma refutação não repete efeitos');
    put(f.mock.sessions, sessions.map(s => JSON.stringify(s)).join('\n') + '\n');
    f.mock.replies[job.assignmentId] = original;
    const current = phase(f, job.routingKey)[0];
    const invalid = j => !!(j.stale || j.valid === false || j.executionProof?.invalidated);
    const blocked = f.run('promote').code;
    assert.deepEqual({ observed, persisted: after.generation > before.generation, invalid: invalid(current),
      dependent: invalid(phase(f, 'validate')[0]), blocked, delivered: !!f.state().delivery,
      remaining: after.remaining, starts: f.starts().length },
    { observed: true, persisted: true, invalid: true, dependent: true, blocked: 1, delivered: false,
      remaining: before.remaining, starts: sessions.length });
  });
}

test('V11-AC10/21/22 · ausência comprovada de parecer obsoleto não reserva durante correção', t => {
  const f = integrated(t);
  const revoked = structuredClone(f.config);
  revoked.restrictions.allowedTargets = ['medio'];
  f.mock.revokeOnIntent = revoked;
  f.wave('next', 'ROUTING_LIVE_VETO');
  delete f.mock.revokeOnIntent;
  put(f.configFile, f.config);
  const [absent] = phase(f, 'review-technical');
  assert.equal(absent.state, 'absent');
  assert.equal(absent.absenceProof.correlation, absent.correlation);
  f.wave('next');
  const [other] = phase(f, 'review-requirements');
  f.reply(other, 'BLOCKED', { findings: [{ priority: 1, title: 'Falta filtro', body: 'Rever a implementação.',
    confidence: 1, file_path: 'filtro.mjs', line_start: 1, line_end: 1 }] });
  assert.equal(collect(f, other).code, 0);
  assert.equal(phase(f, other.routingKey)[0].diagnostic?.failureKind, 'QUALITY_BLOCKED');
  assert.equal(f.run('request', 'GREEN', 'slice', 'corrigir filtro').code, 0);
  assert.ok(phase(f, absent.routingKey)[0].stale);
  function refuseStale() {
    const before = f.wave();
    const count = f.starts().length;
    const retry = f.run('retry-absent', absent.assignmentId);
    const after = f.wave();
    assert.deepEqual([retry.code, after.generation, after.remaining, f.starts().length, phase(f, absent.routingKey).length],
      [1, before.generation, before.remaining, count, 1]);
  }
  refuseStale();
  propose(f, phase(f, 'GREEN').at(-1), green + 'export default value;\n');
  assert.equal(f.wave('resume').phase, 'review');
  assert.notEqual(f.state().current.digest, absent.revision);
  refuseStale();
});

test('V11-AC22 · promoção revalida as duas origens de gates mesmo com hashes consistentes', async t => {
  const f = integrated(t);
  reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').phase, 'promotion');
  const { approval } = await import('../core/factory-wave.mjs');
  const { digest } = await import('../core/factory-config.mjs');
  const state = f.state();
  const validator = state.jobs.find(j => j.routingKey === 'validate');
  const expected = validator.result.gates;
  assert.deepEqual(approval(state).gates, expected);
  // Somente a cópia em memória. A barreira deve verificar o relatório original por conta própria.
  validator.result.evidence += '\nGates: ' + gateNames.map(k => k + ' PASS — ' + expected[k].evidence).join('; ');
  validator.responseDigest = hash(JSON.stringify(validator.result));
  validator.resultDigest = digest([validator.executionProof, validator.responseDigest, validator.result]);
  assert.throws(() => approval(state), /ambiguous|INTEGRATION_CONFLICT|INVALID/i);
});

for (const ambiguous of [true, false]) {
  test('V11-AC22 · coleta e promoção com gates ' + (ambiguous ? 'ambíguos' : 'legados inequívocos'), t => {
    const f = integrated(t);
    f.wave('next');
    for (const job of f.state().jobs.filter(j => j.phase === 'REVIEW')) f.reply(job, 'PASS', { findings: [] });
    assert.equal(f.wave('resume').phase, 'validation');
    f.wave('next');
    const [validator] = phase(f, 'validate');
    const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'ensaio ' + k }]));
    const evidence = 'Ensaio\nGates: ' + gateNames.map(k => k + ' PASS — ensaio ' + k).join('; ');
    f.reply(validator, 'PASS', { evidence, findings: [], ...(ambiguous && { gates }) });
    collect(f, validator);
    const result = phase(f, 'validate')[0];
    const promotion = f.run('promote');
    assert.deepEqual([result.state, promotion.code, !!f.state().delivery],
      ambiguous ? ['failed', 1, false] : ['completed', 0, true]);
    if (!ambiguous) assert.deepEqual(f.state().delivery.gates, gates);
  });
}
