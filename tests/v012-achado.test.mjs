import assert from 'node:assert/strict';
import test from 'node:test';
import { recordFailure } from '../core/factory-proof.mjs';
import { classifyFailure } from '../core/factory-recovery.mjs';
import { gateNames } from '../core/validation.mjs';
import { fixture, put } from './v011-config.test.mjs';
import { collect, green, phase, propose, sharedGreen } from './v011-integration.test.mjs';

test('O vínculo do achado de validação aceita herança e rejeita revisão ou atribuição divergente', t => {
  const f = fixture(t);
  put(f.configFile, { ...f.config, autonomy: 'recover' });
  f.plan.limit = 14;
  const [implementation] = sharedGreen(f);
  propose(f, implementation, green);
  f.wave('resume');
  f.wave('next');
  for (const key of ['review-technical', 'review-requirements']) {
    f.reply(phase(f, key).at(-1), 'PASS', { findings: [] });
  }
  f.wave('resume');
  f.wave('next');
  const validator = phase(f, 'validate').at(-1);
  const evidence = 'Falha da implementação';
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: 'Prova ' + name }]));
  gates.contract = { status: 'FAIL', origin: 'CODIGO', evidence };
  const finding = { priority: 1, title: evidence, body: evidence, confidence: 1,
    line_start: 1, line_end: 1, file_path: f.plan.sources[0] };
  f.reply(validator, 'FAIL', { findings: [finding], gates });
  assert.equal(collect(f, validator).code, 0);
  const job = phase(f, 'validate').at(-1);
  assert.equal(job.diagnostic.failureKind, 'QUALITY_BLOCKED');
  const { assignmentId, revision } = job;
  assert.notEqual(implementation.assignmentId, assignmentId);
  assert.notEqual(implementation.revision, revision);

  function decision(fields) {
    const result = { ...job.result, findings: [{ ...job.result.findings[0], ...fields }] };
    const copia = { ...job, result };
    recordFailure(copia, job.diagnostic.failureKind);
    const { cause, action, pauseReason } = classifyFailure(copia);
    return { cause, action, pauseReason };
  }
  const correction = { cause: 'assertion', action: 'request', pauseReason: null };
  const conflict = { cause: 'conflict', action: 'reconcile', pauseReason: 'CONFLICT' };
  assert.deepEqual({
    inherited: decision({}),
    matching: decision({ assignmentId, revision }),
    wrongRevision: decision({ assignmentId, revision: implementation.revision }),
    wrongAssignment: decision({ assignmentId: implementation.assignmentId, revision }),
    bothWrong: decision({ assignmentId: implementation.assignmentId, revision: implementation.revision })
  }, {
    inherited: correction, matching: correction,
    wrongRevision: conflict, wrongAssignment: conflict, bothWrong: conflict
  });
});
