import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { hasExecutionProof } from '../core/execution-identity.mjs';
import { prepare } from '../core/planning.mjs';
import { decideRouting } from '../core/routing-decision.mjs';
import { retryAbsent } from '../core/routing-recovery.mjs';
import { begin, requestChange } from '../core/slice.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { integrate, requestReview, requestValidation } from '../core/wave.mjs';
import { hostId, targets } from './routing-decision.test.mjs';
import { documents, fixture, outcome } from './routing-revocation.test.mjs';
import { advance, complete, localAbsence, prefix, setup } from './routing-recovery.test.mjs';

function save(run, edit) {
  const { version, value } = run.read();
  edit(value);
  return run.save(value, version);
}

function finish(f, job, status, files = []) {
  const output = inventory(f.root).digest;
  const result = { assignment: job.assignmentId, revision: job.revision, status, evidence: 'Conclusão de ensaio.' };
  if (status === 'COMPLETE') result.sources = documents;
  if (status === 'PASS') result.findings = [];
  save(f.run, state => {
    const active = state.jobs.find(item => item.assignmentId === job.assignmentId);
    assert.equal(active.executionId, job.executionId);
    const { adapter, authority, executionId, runId, assignmentId, correlation, hostId, workspaceId, cwd } = active;
    const key = Buffer.from(JSON.stringify([adapter, authority, executionId]), 'utf8').toString('hex');
    Object.assign(active, {
      state: 'completed', valid: true, output, delta: files, result,
      observed: { ...active.choice, executionId, cwd, state: 'completed' },
      executionProof: { kind: 'correlated-v1', key, runId, assignmentId, correlation, hostId, workspaceId, cwd },
    });
    if (status === 'RED' || status === 'GREEN') {
      state[status.toLowerCase()] = {
        revision: output, author: job.executionId, assignmentId: job.assignmentId, evidence: result.evidence,
      };
    }
    if (status === 'GREEN') state.files = ['README.md', 'source.mjs', 'source.test.mjs'];
  });
}

function argument(cli, name) {
  return cli[cli.indexOf(name) + 1];
}

test('AC11.1/AC12.2 · oito chaves E1 e dois pareceres liberam validação roteada', async t => {
  const f = await fixture(t, { full: true, planOverrides: { limit: 8 } });
  const steps = [
    ['draft', 'draft', 'SDD', 'spec-kit-author', documents, false],
    ['requirements', 'requirements', 'SDD', 'requirements-reader', [], false],
    ['architecture', 'architecture', 'SDD', 'architect', [], false],
    ['RED', 'SliceRED', 'RED', 'test-author', f.plan.tests, true],
    ['GREEN', 'SliceGREEN', 'GREEN', 'backend-developer', f.plan.sources, true],
    ['review-technical', 'Review-technical', 'REVIEW', 'deep-reviewer', [], false, 'technical'],
    ['review-requirements', 'Review-requirements', 'REVIEW', 'deep-reviewer', [], false, 'requirements'],
    ['validate', 'Validate', 'VALIDATE', 'validator', [], true],
  ];
  const request = (key, phase, axis) => {
    if (phase === 'SDD') return prepare(f.run, f.adapter, key);
    if (phase === 'REVIEW') return requestReview(f.run, f.adapter, axis);
    if (phase === 'VALIDATE') return requestValidation(f.run, f.adapter);
    return requestChange(f.run, f.adapter, phase);
  };
  let revision = f.opened.value.baseline.digest;
  for (const [key, assignment, phase, role, writes, canTest, axis] of steps) {
    const input = f.decisionInput(key);
    const expected = decideRouting(input);
    assert.equal(expected.selected, 'B');

    const unavailable = { defaultMode: 'other-mode', modeIds: ['other-mode'] };
    const incompatible = structuredClone(input);
    for (const provider of Object.values(incompatible.catalog.providers)) Object.assign(provider, unavailable);
    const beforeExclusion = f.run.read();
    const callsBeforeExclusion = f.calls.length;
    f.hooks['provider ls'] = (_, rows) => rows.map(row => ({ ...row, ...unavailable }));
    const denied = await outcome(() => request(key, phase, axis));
    delete f.hooks['provider ls'];
    assert.equal(denied.code, decideRouting(incompatible).error, key);
    assert.deepEqual(f.run.read(), beforeExclusion, key);
    assert.ok(f.calls.slice(callsBeforeExclusion).every(call => !['run', 'provider diagnostic'].includes(call.operation)), key);

    const firstCall = f.calls.length;
    const result = await outcome(() => request(key, phase, axis));
    assert.equal(result.code, undefined, `${key} deve iniciar pela entrada interna: ${result.code ?? ''}`);
    const job = result.job;
    assert.deepEqual(
      [job.routingKey, job.assignmentId, job.taskId, job.phase, job.role, job.axis, job.revision, job.writes],
      [key, assignment, ['RED', 'GREEN'].includes(phase) ? 'slice' : assignment, phase, role, axis, revision, writes],
    );
    assert.deepEqual(job.routingDecision, expected);
    assert.deepEqual(job.choice, { provider: 'p-B', model: 'm1', effort: 'normal', mode: 'fixture-mode' });
    const { id, adapter, authority, provider, model, effort, mode } = targets.find(target => target.id === expected.selected);
    assert.deepEqual(job.modeReceipt, {
      workspace: { id: job.workspaceId, root: f.root }, hostId,
      target: { id, adapter, authority, provider, model, effort, mode }, test: canTest, writes,
    }, key);
    assert.equal(job.state, 'active');
    const calls = f.calls.slice(firstCall);
    assert.equal(calls.filter(call => call.operation === 'provider ls').length, 1, key);
    assert.equal(calls.filter(call => call.operation === 'provider models').length, 2, key);
    assert.equal(calls.filter(call => call.operation === 'provider diagnostic').length, 0, key);
    const starts = calls.filter(call => call.operation === 'run');
    assert.equal(starts.length, 1, key);
    assert.deepEqual(['--title', '--provider', '--model', '--thinking', '--mode', '--workspace']
      .map(name => argument(starts[0].cli, name)),
    [assignment, 'p-B', 'm1', 'normal', 'fixture-mode', job.workspaceId]);

    if (key === 'draft') writeFileSync(join(f.root, 'README.md'), '# Documento preparado\n');
    if (key === 'RED') writeFileSync(join(f.root, 'source.test.mjs'), '// Teste preparado no ensaio\n');
    if (key === 'GREEN') writeFileSync(join(f.root, 'source.mjs'), 'export const value = 2;\n');
    if (key === 'validate') {
      const progress = f.run.read().value.progress;
      assert.deepEqual(progress, [...new Set(steps.map(([, id, stepPhase]) =>
        ['RED', 'GREEN'].includes(stepPhase) ? 'slice' : id))].map(taskId => ({ taskId, attempt: 0, reentryIds: [] })));
      assert.equal(job.attempt, progress.at(-1).attempt);
      continue;
    }
    const delta = { draft: ['README.md'], RED: f.plan.tests, GREEN: f.plan.sources }[key];
    finish(f, job, phase === 'SDD' ? 'COMPLETE' : phase === 'REVIEW' ? 'PASS' : phase, delta);
    revision = inventory(f.root).digest;
    if (phase === 'GREEN') assert.equal(integrate(f.run).revision, revision);
    if (key === 'review-requirements') await verifyReviewGuards(f);
  }
});

test('AC13.3 · rota de oito etapas recusa validate se faltar só a prova do parecer técnico', async t => {
  const f = await fixture(t, { full: true, planOverrides: { limit: 8 } });
  for (const key of ['draft', 'requirements', 'architecture']) {
    const job = await prepare(f.run, f.adapter, key);
    if (key === 'draft') writeFileSync(join(f.root, 'README.md'), '# Documento preparado\n');
    finish(f, job, 'COMPLETE', key === 'draft' ? ['README.md'] : []);
  }

  const red = await requestChange(f.run, f.adapter, 'RED');
  writeFileSync(join(f.root, 'source.test.mjs'), '// Teste preparado no ensaio\n');
  finish(f, red, 'RED', f.plan.tests);

  const green = await requestChange(f.run, f.adapter, 'GREEN');
  writeFileSync(join(f.root, 'source.mjs'), 'export const value = 2;\n');
  finish(f, green, 'GREEN', f.plan.sources);
  const { revision } = integrate(f.run);

  for (const axis of ['technical', 'requirements']) {
    const job = await requestReview(f.run, f.adapter, axis);
    assert.equal(job.revision, revision);
    finish(f, job, 'PASS');
  }
  assert.equal(f.calls.filter(call => call.operation === 'run').length, 7);
  const before = save(f.run, state => {
    const technical = state.jobs.find(job => job.taskId === 'Review-technical');
    assert.equal(technical.executionProof.kind, 'correlated-v1');
    delete technical.executionProof;
  });
  const calls = f.calls.length;
  const result = await outcome(() => requestValidation(f.run, f.adapter));
  assert.deepEqual({
    code: result.code,
    checkpointUnchanged: isDeepStrictEqual(f.run.read(), before),
    adapterCalls: f.calls.length - calls,
  }, {
    code: 'ROUTING_STALE',
    checkpointUnchanged: true,
    adapterCalls: 0,
  });
});

async function assertValidationRefused(f, absent, edit, code, message = code) {
  const before = f.run.read();
  const calls = f.calls.length;
  const effects = [];
  const run = {
    ...f.run,
    read() {
      const snapshot = f.run.read();
      edit(snapshot.value);
      return snapshot;
    },
    save() {
      effects.push('save');
      throw Error('Gravação inesperada.');
    },
  };
  const adapter = new Proxy(f.adapter, {
    get(target, key) {
      const member = Reflect.get(target, key);
      if (typeof member !== 'function') return member;
      return (...args) => {
        effects.push(key);
        return member.apply(target, args);
      };
    },
  });
  const result = await outcome(() => absent
    ? retryAbsent(run, adapter, absent.assignmentId)
    : requestValidation(run, adapter));
  assert.deepEqual(effects, []);
  assert.equal(f.calls.length, calls);
  assert.deepEqual(f.run.read(), before);
  assert.deepEqual([result.code, result.message], [code, message]);
}

async function withCompetingObservation(f, original, refuted) {
  let snapshot = f.run.read();
  // A coleta AC13 publica apenas nesta cópia, para cada recusa partir do mesmo controle válido.
  const run = {
    read: () => structuredClone(snapshot),
    save(value, version) {
      assert.equal(version, snapshot.version);
      snapshot = { value, version: version + 1 };
      return structuredClone(snapshot);
    },
  };
  const { find, inspect } = f.adapter;
  f.adapter.find = async () => ({ executionId: original.executionId, cwd: f.root });
  f.adapter.inspect = async () => ({
    ...original.choice,
    executionId: refuted ? 'native-divergente' : original.executionId,
    cwd: f.root,
    state: 'completed',
    text: JSON.stringify({ ...original.result, evidence: 'Outro resultado sintético.' }),
  });
  try {
    if (refuted) await assert.rejects(() => f.collect(original, run), { code: 'ROUTING_COLLECTION_INCONCLUSIVE' });
    else await f.collect(original, run);
  } finally {
    f.adapter.find = find;
    f.adapter.inspect = inspect;
  }
  const job = snapshot.value.jobs.find(item => item.assignmentId === original.assignmentId);
  assert.equal(job.executionProof.invalidated, true);
  assert.equal(hasExecutionProof(snapshot.value, job), false);
  assert.deepEqual(job.result, original.result);
  assert.equal(job.responseDigest, original.responseDigest);
  if (refuted) assert.equal(job.valid, true);
  else {
    assert.equal(job.valid, false);
    assert.equal(job.error, 'Conflicting terminal results');
    assert.notEqual(job.conflictDigest, job.responseDigest);
    assert.match(job.conflictDigest, /^[a-f0-9]{64}$/);
  }
  return job;
}

for (const axis of ['technical', 'requirements']) {
  test(`AC14.8.2 · provas consumidas no eixo ${axis}`, async t => {
    const f = await setup(t);
    await prefix(f, 'review-technical');
    let reader, final;
    for (const reviewAxis of ['technical', 'requirements']) {
      const key = `review-${reviewAxis}`;
      const first = await f.request(key);
      if (reviewAxis === axis) {
        reader = await complete(f, first, {
          status: 'BLOCKED', findings: [], evidence: 'ACCESS_UNAVAILABLE: base de ensaio inacessível.',
        });
        const reread = await f.request(key, 'Acesso restabelecido.');
        assert.deepEqual([reread.reentryId, reread.attempt], [reader.assignmentId, 1]);
        final = await advance(f, key, reread);
      } else {
        await advance(f, key, first);
      }
    }
    const revision = f.run.read().value.integration.revision;
    assert.equal(inventory(f.root).digest, revision);

    const probes = [];
    for (const [label, original] of [['parecer final', final], ['parecer da releitura', reader]]) {
      assert.equal(original.revision, revision);
      assert.equal(hasExecutionProof(f.run.read().value, original), true);
      const withoutProof = structuredClone(original);
      delete withoutProof.executionProof;
      for (const [kind, job] of [
        ['prova ausente', withoutProof],
        ['refutação AC13', await withCompetingObservation(f, original, true)],
        ['conflito definitivo AC13', await withCompetingObservation(f, original, false)],
      ]) {
        probes.push([`${label}, ${kind}`, state => {
          const index = state.jobs.findIndex(item => item.assignmentId === original.assignmentId);
          state.jobs[index] = structuredClone(job);
        }, 'ROUTING_STALE']);
      }
    }

    const taskId = final.taskId;
    const missing = `Missing or stale result: ${taskId}`;
    const finalIn = state => state.jobs.find(job => job.assignmentId === final.assignmentId);
    const blocked = (state, priority) => {
      finalIn(state).result.status = 'BLOCKED';
      finalIn(state).result.findings = [{
        priority, file_path: 'source.mjs', line_start: 1, line_end: 1,
        title: 'Achado sintético', body: 'Resultado de ensaio.', confidence: 1,
      }];
    };
    const controls = [
      ['parecer ausente', state => { state.jobs = state.jobs.filter(job => job.taskId !== taskId); }, missing],
      ['resposta incompleta', state => {
        const job = finalIn(state);
        job.valid = false;
        delete job.result;
      }, missing],
      ['vínculo inválido', state => { finalIn(state).result.assignment = 'Outra-revisao'; }, missing],
      ['histórico inválido', state => {
        state.jobs.find(job => job.assignmentId === reader.assignmentId).axis = 'outro-eixo';
      }, `Invalid review history: ${taskId}`],
      ['parecer bloqueante', state => blocked(state, 1), 'Review blocked'],
      ['limite de rodada', state => { blocked(state, 1); state.reviewRound = 2; state.maxReviewRounds = 2; },
        'BLOCKED: review round limit reached'],
      ['protocolo inválido', state => blocked(state, 2), 'Review protocol violation: BLOCKED with only P2/P3 findings'],
    ];
    for (const entry of ['comum', 'retryAbsent']) {
      const reservation = entry === 'retryAbsent' ? await localAbsence(f, 'validate') : null;
      for (const [name, edit, code] of [...probes, ...controls]) {
        await t.test(`${entry} · ${name}`, () => assertValidationRefused(f, reservation, edit, code));
      }
    }
    const absent = f.jobs().at(-1);
    const successor = await retryAbsent(f.run, f.adapter, absent.assignmentId);
    assert.deepEqual([successor.state, successor.previousAssignmentId, successor.attempt],
      ['active', absent.assignmentId, absent.attempt]);
  });
}

async function verifyReviewGuards(f) {
  const id = 'Review-technical';
  const original = f.run.read().value;
  const changes = [
    ['parecer ausente', state => { state.jobs = state.jobs.filter(job => job.taskId !== id); }],
    ['vínculo divergente', (_state, job) => { job.result.assignment = 'Other-review'; }],
    ['histórico divergente', (state, job) => { state.jobs.push({ ...job, assignmentId: 'Other-review' }); }],
    ['prova ausente', state => { state.progress = state.progress.filter(entry => entry.taskId !== id); }],
    ['contador divergente', (_state, job) => { job.attempt += 1; }],
  ];
  for (const [label, edit] of changes) {
    const before = save(f.run, state => edit(state, state.jobs.find(job => job.taskId === id)));
    const calls = f.calls.length;
    const result = await outcome(() => requestValidation(f.run, f.adapter));
    assert.match(result.code ?? '', /^(Missing or stale result|Invalid review history): Review-technical$/, label);
    assert.deepEqual(f.run.read(), before, label);
    assert.equal(f.calls.length, calls, label);
    f.run.save(original, before.version);
  }
}

for (const constrained of ['capacity', 'limit']) {
  test(`AC12.2 · ${constrained} permite o último início e recusa a próxima etapa sem efeitos`, async t => {
    const f = await fixture(t, { full: true, planOverrides: { [constrained]: 1 } });
    const started = await outcome(() => prepare(f.run, f.adapter, 'draft'));
    assert.equal(started.code, undefined);
    finish(f, started.job, 'COMPLETE');
    let occupied;
    let next = 'requirements';
    if (constrained === 'capacity') {
      const result = await outcome(() => prepare(f.run, f.adapter, 'requirements'));
      assert.equal(result.code, undefined);
      occupied = result.job;
      next = 'architecture';
    }
    const before = f.run.read();
    const calls = f.calls.length;
    const start = () => prepare(f.run, f.adapter, next);
    assert.equal((await outcome(start)).code, 'ROUTING_DISPATCH_LIMIT');
    assert.deepEqual(f.run.read(), before);
    assert.equal(f.calls.length, calls);
    if (constrained === 'capacity') {
      finish(f, occupied, 'COMPLETE');
      assert.equal((await outcome(start)).job?.state, 'active');
    }
  });
}

test('AC12.2 · preço exato entra no orçamento e um teto abaixo dele impede a abertura', async t => {
  const f = await fixture(t, { planOverrides: { maxCost: 3 } });
  assert.deepEqual(f.opened.value.routing.policy.targets.map(({ id, cost }) => [id, cost.amount]), [['B', 3]]);
  assert.equal((await outcome(f.start)).job?.routingDecision.selected, 'B');
  const before = f.run.read();
  const calls = f.calls.length;
  const plan = { ...f.plan, runId: 'e1-budget-outside', maxCost: 2 };
  const lowerRun = openRun(f.root, plan.runId);
  assert.throws(() => begin(lowerRun, f.root, plan), { message: 'ROUTING_POLICY_EMPTY' });
  assert.deepEqual(lowerRun.read(), { version: 0, value: null });
  assert.deepEqual(f.run.read(), before);
  assert.equal(f.calls.length, calls);
});

for (const attempt of [0, 2]) {
  test(`AC12.2 · CAS inicial preserva a prova da tentativa ${attempt} com a intenção`, async t => {
    const f = await fixture(t, { planOverrides: { capacity: 1, limit: 1, maxCost: 3 } });
    const entry = { taskId: 'slice', attempt, reentryIds: attempt ? ['legacy-a', 'legacy-b'] : [] };
    if (attempt) save(f.run, state => {
      state.progress = [{ taskId: 'other', attempt: 0, reentryIds: [] }, entry];
    });
    const before = f.run.read();
    let reserved;
    let atStart;
    f.hooks.status = count => {
      if (count === 3) reserved = f.run.read();
    };
    f.hooks.run = () => { atStart = f.run.read(); };
    const result = await outcome(f.start);
    assert.equal(result.code, undefined);
    assert.equal(reserved.version, before.version + 1);
    assert.equal(reserved.value.jobs[0].state, 'intent');
    assert.equal(reserved.value.jobs[0].attempt, attempt);
    const progress = attempt ? before.value.progress : [entry];
    assert.deepEqual(reserved.value.progress, progress);
    assert.deepEqual(atStart, reserved);
    assert.deepEqual(f.run.read().value.progress, progress);
  });
}
