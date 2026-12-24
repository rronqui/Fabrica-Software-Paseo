import assert from 'node:assert/strict';
import test from 'node:test';
import { exclusive } from '../core/factory-journal.mjs';
import { confirmedFailure } from '../core/factory-recovery.mjs';
import { openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { fixture, put } from './v011-config.test.mjs';
import { collect, green, phase, propose, sharedGreen } from './v011-integration.test.mjs';

const latest = (f, key) => phase(f, key).at(-1);
const facts = run => run.transitions(run.read()).flatMap(r => r.facts);

async function withdraw(run, job) {
  const fact = facts(run).find(x => x.type === 'failure' && x.assignmentId === job.assignmentId);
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
  const job = latest(f, 'validate');
  assert.deepEqual([result.code, job.state, job.absenceProof?.kind, job.previousAssignmentId, f.starts().length],
    [1, 'absent', 'not-invoked', origin.assignmentId, starts]);
  return () => f.run('retry-absent', job.assignmentId);
}

function failValidation(f) {
  const [a] = sharedGreen(f);
  propose(f, a, green);
  f.wave('resume');
  f.wave('next');
  for (const key of ['review-technical', 'review-requirements'])
    f.reply(latest(f, key), 'PASS', { findings: [] });
  f.wave('resume');
  f.wave('next');
  const original = latest(f, 'validate');
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: 'Prova ' + name }]));
  gates.tests = { status: 'FAIL', origin: 'TOOLING', evidence: 'Ferramenta indisponível' };
  f.reply(original, 'FAIL', { gates, findings: [] });
  assert.equal(collect(f, original).code, 0);
  return latest(f, 'validate');
}

test('A retirada da falha de validação impede repetir o envio diretamente ou após ausência', async t => {
  const results = [];
  for (const absent of [false, true]) {
    for (const refute of [false, true]) {
      const f = fixture(t);
      const job = failValidation(f);
      const run = openRun(f.root, f.runId);
      const cause = () => confirmedFailure(job, facts(run))?.classification.cause;
      assert.equal(cause(), 'tool');
      const send = () => f.run('validate', 'Ferramenta já restabelecida');
      const retry = absent ? reserveAbsent(f, job, send) : send;
      if (refute) {
        await withdraw(run, job);
        assert.equal(cause(), undefined);
      }
      const starts = f.starts().length;
      const reservations = f.state().jobs.length;
      const { code } = retry();
      results.push([code, f.starts().length - starts, f.state().jobs.length - reservations]);
    }
  }
  assert.deepEqual(results, [
    [0, 1, 1], [1, 0, 0], // validate
    [0, 1, 1], [1, 0, 0], // retry-absent
  ]);
});
