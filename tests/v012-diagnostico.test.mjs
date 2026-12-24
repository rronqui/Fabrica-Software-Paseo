import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { possibleDiagnostic, recordFailure, testSlice } from '../core/factory-proof.mjs';

const slice = { id: 'soma', criteria: [1], tests: ['soma.test.mjs'], sources: ['soma.mjs'] };
const binding = { assignmentId: 'SliceGREEN-soma', revision: 'a'.repeat(64), sliceId: slice.id, phase: 'GREEN' };

function attempt(link = binding) {
  return { ...link, state: 'completed', role: 'backend-developer', routingKey: 'GREEN', writes: slice.sources,
    result: { assignment: link.assignmentId, revision: link.revision, status: 'PROPOSED',
      manifestHash: 'b'.repeat(64), evidence: 'TESTE inválido, corrigir RED' } };
}

function failedProof(t, { rule = 2, change = {}, body = "assert.equal(soma, 2, 'causa-privada')" } = {}) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'fabrica-prova-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'soma.mjs'), 'export const soma = 3;');
  writeFileSync(join(root, 'soma.test.mjs'), `
    import assert from 'node:assert/strict';
    import test from 'node:test';
    import { soma } from './soma.mjs';
    test('Soma duas unidades', () => {
      console.log('saída-alheia');
      ${body};
    });`);
  const job = attempt({ ...binding, ...change });
  const state = { routing: { rule, graph: [slice] }, alignment: { criteria: ['Soma duas unidades'] }, jobs: [job] };
  try {
    testSlice(state, job, root);
  } catch (error) {
    assert.match(error.message, /GREEN requires every test case/);
    assert.equal(error.exitCode, 1);
    return { job, error };
  }
  assert.fail('GREEN aceitou uma prova falha');
}

test('A classificação separa causa comprovada de autorização e pausa na ambiguidade', async t => {
  const url = new URL('../core/factory-recovery.mjs', import.meta.url);
  const classify = existsSync(url) ? (await import(url)).classifyFailure : undefined;
  const unproven = attempt();
  recordFailure(unproven, 'PROOF_FAILED', 1);
  const ambiguous = classify?.(unproven);
  assert.equal(ambiguous?.cause, 'ambiguous', 'texto livre e código de saída exigem pausa por causa incerta');
  assert.ok(ambiguous.pauseReason);

  const { job, error } = failedProof(t);
  recordFailure(job, 'PROOF_FAILED', error.exitCode);
  const original = structuredClone(job);
  // Controle verificado na revisão, com o arquivo que fundamenta a atribuição.
  const control = (origin, file) => ({ ...binding, name: 'tests', status: 'FAIL', origin, file, evidence: 'controle-privado' });
  const code = control('CODIGO', 'soma.mjs');
  const invalid = control('TESTE', 'soma.test.mjs');
  const decisions = [code, invalid, control('TOOLING', 'soma.test.mjs')].map(entry => {
    const evidence = { origin: entry.origin, control: entry };
    const decision = classify(job, evidence);
    assert.deepEqual(classify(job, evidence), decision);
    assert.deepEqual(Object.keys(decision).sort(), [...Object.keys(binding), 'origin', 'cause',
      'evidenceDigest', 'owner', 'action', 'pauseReason'].sort());
    for (const [key, value] of Object.entries(binding)) assert.equal(decision[key], value);
    assert.ok(decision.origin && decision.owner && decision.action);
    assert.match(decision.evidenceDigest, /^[a-f0-9]{64}$/);
    assert.doesNotMatch(JSON.stringify(decision), /privad[ao]|corrigir RED/);
    return decision;
  });
  assert.deepEqual(decisions.map(d => d.cause), ['assertion', 'invalid_test', 'tool']);
  assert.equal(new Set(decisions.map(d => d.owner)).size, 3);
  assert.notEqual(classify(job).cause, 'invalid_test');
  for (const control of [invalid, { ...code, revision: 'c'.repeat(64) }]) {
    const stopped = classify(job, { origin: 'CODIGO', control });
    assert.ok(['ambiguous', 'conflict'].includes(stopped.cause) && stopped.pauseReason);
  }
  assert.equal(classify({ ...binding, state: 'unknown' }).cause, 'uncertain');
  assert.deepEqual(job, original);

  const review = { assignmentId: 'Review-technical-soma', revision: binding.revision,
    phase: 'REVIEW', sliceId: 'global', routingKey: 'review-technical', role: 'deep-reviewer',
    state: 'completed', result: { assignment: 'Review-technical-soma', revision: binding.revision,
      status: 'BLOCKED', findings: [], evidence: 'ACCESS_UNAVAILABLE: indisponível' } };
  recordFailure(review, 'BLOCKED');
  assert.equal(classify(review).cause, 'transient');
  review.result.evidence = 'timeout';
  recordFailure(review, 'BLOCKED');
  assert.notEqual(classify(review).cause, 'transient');
});

test('A prova falha preserva a causa da asserção em privado antes da reversão', t => {
  // Fronteira de proveApplied, antes de recordFailure e da primeira intenção de desfazer.
  const { job, error } = failedProof(t);
  const detail = error.proofFailure;
  assert.ok(detail?.assertion, 'o erro de GREEN deve preservar a asserção TAP em privado');
  assert.equal(detail.message, error.message);
  assert.equal(detail.exitCode, error.exitCode);
  assert.match(detail.assertion, /causa-privada/);
  assert.doesNotMatch(JSON.stringify(detail), /saída-alheia/);
  assert.doesNotMatch(error.message, /causa-privada|saída-alheia/);

  const saved = structuredClone(job.proofFailure);
  assert.match(saved.evidenceDigest, /^[a-f0-9]{64}$/);
  assert.equal(saved.assignmentId, job.assignmentId);
  assert.equal(saved.revision, job.revision);
  for (const key of ['message', 'exitCode', 'assertion']) assert.equal(saved[key], detail[key]);
  recordFailure(job, 'PROOF_FAILED', error.exitCode);
  assert.deepEqual(job.proofFailure, saved);
  assert.ok(possibleDiagnostic(job));
  assert.doesNotMatch(JSON.stringify(job.diagnostic), /causa-privada|saída-alheia/);
  assert.equal(possibleDiagnostic({ ...job, diagnostic: { ...job.diagnostic, assertion: saved.assertion } }), false);

  for (const change of [{ assignmentId: 'SliceGREEN-outra' }, { revision: 'd'.repeat(64) }]) {
    const other = failedProof(t, { change });
    assert.notEqual(other.job.proofFailure.evidenceDigest, saved.evidenceDigest);
  }
  const large = failedProof(t, { body: "assert.fail('causa-privada' + 'x'.repeat(100000))" });
  assert.ok(large.job.proofFailure.assertion.length > 0 && large.job.proofFailure.assertion.length < 100000);
  const failure = failedProof(t, { body: "throw new Error('ERR_ASSERTION')" });
  assert.equal(failure.job.proofFailure.assertion, null);
  assert.notEqual(failure.job.proofFailure.evidenceDigest, saved.evidenceDigest);
  assert.equal(Object.hasOwn(failedProof(t, { rule: 1 }).job, 'proofFailure'), false);
});
