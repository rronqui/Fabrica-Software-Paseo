import assert from 'node:assert/strict';
import test from 'node:test';
import { fixture } from './v011-config.test.mjs';
import { green, phase, propose, sharedGreen } from './v011-integration.test.mjs';

test('O saldo protege a repetição dos dois pareceres transitórios e a validação obrigatória', t => {
  const results = [];
  for (const limit of [6, 7]) {
    const f = fixture(t);
    f.plan.limit = limit;
    const [job] = sharedGreen(f);
    propose(f, job, green);
    f.wave('resume');
    f.wave('next');
    for (const key of ['review-technical', 'review-requirements']) {
      f.reply(phase(f, key).at(-1), 'BLOCKED', {
        findings: [], evidence: 'ACCESS_UNAVAILABLE: leitura impedida',
      });
    }
    f.wave('resume');

    const before = f.state();
    const starts = f.starts().length;
    assert.deepEqual([before.limit, before.jobs.length, starts], [limit, 4, 4]);
    const retry = f.run('review', 'technical', '--retry', 'Acesso renovado');
    const added = f.state().jobs.slice(before.jobs.length);
    results.push({
      limit, code: retry.code, error: retry.stderr,
      reservations: added.map(j => j.routingKey), sends: f.starts().length - starts,
    });
  }
  assert.deepEqual(results, [
    { limit: 6, code: 1, error: 'ROUTING_DISPATCH_LIMIT', reservations: [], sends: 0 },
    { limit: 7, code: 0, error: '', reservations: ['review-technical'], sends: 1 },
  ]);
});
