import assert from 'node:assert/strict';
import fs, { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test as nodeTest } from 'node:test';
import { fileURLToPath } from 'node:url';
import { reconcile } from '../core/dispatch.mjs';
import { hasExecutionProof } from '../core/execution-identity.mjs';
import { prepare } from '../core/planning.mjs';
import { acceptChange, requestChange } from '../core/slice.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { summary } from '../core/summary.mjs';
import { integrate, requestReview, requestValidation } from '../core/wave.mjs';
import { documents, fixture } from './routing-revocation.test.mjs';

const test = process.argv[1] === fileURLToPath(import.meta.url) ? nodeTest : () => {};

const keys = ['draft', 'requirements', 'architecture', 'RED', 'GREEN', 'review-technical',
  'review-requirements', 'validate'];
const ids = ['draft', 'requirements', 'architecture', 'SliceRED', 'SliceGREEN', 'Review-technical',
  'Review-requirements', 'Validate'];
const gates = Object.fromEntries([
  'tests', 'traceability', 'spec_kit', 'coverage', 'lint', 'type_check', 'build', 'security', 'contract', 'git_sanity',
].map(name => [name, { status: 'PASS', evidence: 'Controle local sintético executado.' }]));
const recovery = new URL('../core/routing-recovery.mjs', import.meta.url);
const conflict = 'ROUTING_RESERVATION_CONFLICT';
const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const invalidAttempt = 'ROUTING_EXECUTION_ATTEMPT_INVALID';
const reserved = 'ROUTING_STAGE_RESERVED';
const limit = 'ROUTING_DISPATCH_LIMIT';
const unconfirmed = 'ROUTING_START_UNCONFIRMED';
const invalidRequest = 'ROUTING_REQUEST_INVALID';

async function retry(f, original, run = f.run) {
  // Somente a ausência conhecida do módulo é tratada. Erros internos de importação propagam.
  const entry = existsSync(recovery) ? (await import(recovery.href)).retryAbsent : undefined;
  assert.equal(typeof entry, 'function', 'retryAbsent deve expor a retomada explícita do núcleo');
  return entry(run, f.adapter, original.assignmentId);
}

const rejects = (action, code) => assert.rejects(action, { code, message: code });
const starts = f => f.calls.filter(call => call.operation === 'run').length;

function edit(f, change) {
  const { version, value } = f.run.read();
  change(value.jobs.at(-1), value);
  return f.run.save(value, version);
}

async function setup(t, plan = {}) {
  const f = await fixture(t, { full: true, planOverrides: { limit: 24, maxCost: 100, ...plan } });
  f.request = (key, reason, run = f.run) => {
    if (keys.indexOf(key) < 3) return prepare(run, f.adapter, key);
    if (key.startsWith('review-')) return requestReview(run, f.adapter, key.slice(7), undefined, reason);
    if (key === 'validate') return requestValidation(run, f.adapter, reason);
    return requestChange(run, f.adapter, key, reason);
  };
  f.collect = (job, run = f.run) => reconcile(run, f.adapter, job.assignmentId);
  return f;
}

async function localAbsence(f, key = 'draft') {
  const prior = starts(f);
  let checks = 0;
  f.hooks.status = (_, body) => ++checks === 3 ? { ...body, connectedDaemon: 'unreachable' } : body;
  try {
    await rejects(() => f.request(key), 'ROUTING_IDENTITY_UNVERIFIED');
  } finally {
    delete f.hooks.status;
  }
  const job = f.jobs().at(-1);
  assert.equal(starts(f), prior);
  assert.equal(job?.state, 'absent');
  assert.deepEqual(job.absenceProof, { kind: 'not-invoked', correlation: job.correlation });
  assert.equal(Object.hasOwn(job, 'startSettled'), false);
  return job;
}

async function loseStart(f, run = f.run, code = unconfirmed) {
  f.hooks.run = () => { throw Error('falha privada sintética'); };
  try {
    await rejects(() => f.request('draft', undefined, run), code);
  } finally {
    delete f.hooks.run;
  }
  return f.jobs().at(-1);
}

function absence(job) {
  const bind = ['adapter', 'authority', 'hostId', 'workspaceId', 'cwd', 'runId', 'assignmentId',
    'correlation', 'revision', 'routingKey', 'attempt', 'executionAttempt'];
  return { kind: 'definitive-absence', submissionEnded: true, executionId: null,
    ...Object.fromEntries(bind.map(name => [name, job[name]])) };
}

function setObservation(f, job, result, executionId = job.executionId ?? 'native-reconnected') {
  f.adapter.find = async () => ({ executionId, cwd: f.root });
  f.adapter.inspect = async () => ({
    ...job.choice, executionId, cwd: f.root, state: 'completed',
    text: JSON.stringify({ assignment: job.assignmentId, revision: job.revision,
      evidence: 'Conclusão sintética.', ...result }),
  });
}

async function complete(f, job, result) {
  setObservation(f, job, result);
  const done = await f.collect(job);
  assert.equal(done.state, 'completed');
  assert.ok(hasExecutionProof(f.run.read().value, done));
  return done;
}

function assertSuccessor(job, original, number) {
  const base = ids[keys.indexOf(original.routingKey)];
  assert.deepEqual([job.assignmentId, job.executionAttempt, job.previousAssignmentId],
    [base + number, number, original.assignmentId]);
  assert.notEqual(job.correlation, original.correlation);
  for (const field of ['routingKey', 'taskId', 'phase', 'role', 'axis', 'fallbackReason', 'choice',
    'authority', 'adapter', 'hostId', 'workspaceId', 'cwd', 'dataClass', 'writes']) {
    assert.deepEqual(job[field], original[field], field);
  }
}

async function advance(f, key, job, result) {
  if (keys.indexOf(key) < 3) return complete(f, job, result ?? { status: 'COMPLETE', sources: documents });
  if (key === 'RED') {
    writeFileSync(join(f.root, 'source.test.mjs'), [
      "import assert from 'node:assert/strict';",
      "import { test } from 'node:test';",
      "import { value } from './source.mjs';",
      "test('resultado local', () => assert.equal(value, 2));",
    ].join('\n'));
  }
  if (key === 'GREEN') writeFileSync(join(f.root, 'source.mjs'), 'export const value = 2;\n');
  const payload = key === 'validate' ? { status: 'PASS', gates } :
    key.startsWith('review-') ? { status: 'PASS', findings: [] } : { status: key };
  const done = await complete(f, job, result ?? payload);
  if (!result && ['RED', 'GREEN'].includes(key)) {
    const proof = acceptChange(f.run, key, { reason: 'Resultado verificado.', reviewer: 'independent-local-reviewer' });
    assert.equal(proof.assignmentId, done.assignmentId);
    assert.equal(proof.author, done.executionId);
    if (key === 'GREEN') assert.equal(integrate(f.run).revision, inventory(f.root).digest);
  }
  return done;
}

async function prefix(f, stop) {
  for (const key of keys.slice(0, keys.indexOf(stop))) {
    await advance(f, key, await f.request(key));
  }
}

test('AC14.1 · resposta perdida permite coleta da sessão original sem novo início', async t => {
  const f = await setup(t);
  const original = await loseStart(f);
  setObservation(f, original, { status: 'COMPLETE', sources: documents });
  const job = await f.collect(original, { read: f.run.read, save: f.run.save });
  assert.deepEqual([job.assignmentId, job.correlation, job.executionId, job.state],
    [original.assignmentId, original.correlation, 'native-reconnected', 'completed']);
  assert.ok(hasExecutionProof(f.run.read().value, job));
  const settled = f.run.read();
  assert.deepEqual(await f.collect(original), job);
  assert.deepEqual(f.run.read(), settled);
  assert.equal(starts(f), 1);
});

for (const count of [undefined, 9]) {
  test(`AC14.5 · coleta positiva e consumidor SDD com executionAttempt ${count}`, async t => {
    const f = await setup(t);
    await loseStart(f);
    const { value } = edit(f, job => {
      delete job.startSettled;
      if (count === undefined) delete job.executionAttempt;
      else job.executionAttempt = count;
    });
    const done = await advance(f, 'draft', value.jobs.at(-1));
    assert.equal(done.executionAttempt, count);
    const historical = summary(f.run.read().value);
    assert.ok(historical.metrics.usage.some(row => row.assignmentId === done.assignmentId &&
      row.executionId === done.executionId));
    const reader = await f.request('requirements');
    assert.equal(reader.revision, done.output);
    assert.equal(reader.executionAttempt, 1);
    assert.equal(starts(f), 2);
  });
}

test('AC14.2 · fim da chamada local inconclusiva é assentado antes da prova negativa', async t => {
  const f = await setup(t);
  const job = await loseStart(f);
  assert.equal(job.state, 'unknown', 'a perda da resposta deve assentar startSettled na intenção original');
  assert.deepEqual(job.startSettled, { correlation: job.correlation });
  assert.equal(job.executionId, undefined);
  const proof = absence(job);
  const consultations = [];
  f.adapter.find = async query => {
    consultations.push(query);
    return proof;
  };
  const before = f.run.read();
  const absent = await f.collect(job);
  assert.deepEqual([absent.state, absent.absenceProof], ['absent', proof]);
  const after = f.run.read();
  assert.equal(after.version, before.version + 1);
  assert.deepEqual(after.value.progress, before.value.progress);
  assert.deepEqual(await f.collect(job), absent);
  assert.deepEqual(f.run.read(), after);
  assert.equal(consultations.length, 1);
  for (const field of Object.keys(proof).slice(3)) assert.equal(consultations[0][field], proof[field], field);
  assert.equal(starts(f), 1);
});

const negativeFinds = {
  vazio: () => null,
  timeout: () => { throw Error('timeout privado sintético'); },
  ambíguo: proof => [proof, proof],
  aberto: proof => ({ ...proof, submissionEnded: false }),
  extra: proof => ({ ...proof, unexpected: true }),
  herdado: proof => Object.create(proof),
  incompleto: ({ workspaceId, ...proof }) => proof,
  refutação: () => { throw Error('Execution identity mismatch'); },
  coerção: proof => ({ ...proof, executionAttempt: '1' }),
  antigo: proof => ({ ...proof, assignmentId: 'draft2', executionAttempt: 2, correlation: 'previous-correlation' }),
};

async function settledFixture(t) {
  const f = await setup(t);
  await loseStart(f);
  const { value } = edit(f, job => {
    job.state = 'unknown';
    job.startSettled = { correlation: job.correlation };
  });
  return { f, job: value.jobs.at(-1) };
}

for (const [label, reply] of Object.entries(negativeFinds)) {
  test(`AC14.2 · find ${label} conserva a reserva`, async t => {
    const { f, job } = await settledFixture(t);
    f.adapter.find = async () => reply(absence(job));
    const before = f.run.read();
    await rejects(() => f.collect(job), inconclusive);
    assert.deepEqual(f.run.read(), before);
    assert.equal(starts(f), 1);
  });
}

test('AC14.1 · submissão pendente conserva a reserva mesmo com resposta negativa do adaptador', async t => {
  const f = await setup(t);
  const entered = Promise.withResolvers();
  const pending = Promise.withResolvers();
  f.hooks.run = () => {
    entered.resolve();
    return pending.promise;
  };
  const settledStart = rejects(() => f.request('draft'), unconfirmed);
  await entered.promise;
  try {
    const before = f.run.read();
    const original = before.value.jobs.at(-1);
    f.adapter.find = async () => absence(original);
    await rejects(() => f.collect(original), inconclusive);
    assert.equal(f.jobs().at(-1).absenceProof, undefined);
    await rejects(() => f.request('draft'), reserved);
    assert.equal(starts(f), 1);
  } finally {
    pending.reject(Error('interrupção sintética'));
    await settledStart;
  }
});

test('AC14.2 · troca de geração durante find exige nova consulta completa', async t => {
  const { f, job } = await settledFixture(t);
  let winner;
  f.adapter.find = async () => {
    winner = edit(f, current => { current.reason = 'geração concorrente'; });
    return absence(job);
  };
  await rejects(() => f.collect(job), inconclusive);
  assert.deepEqual(f.run.read(), winner);
  assert.equal(starts(f), 1);
});

for (const mode of ['ausente', 'falha', 'disputa']) {
  test(`AC14.2 · confirm ${mode} impede consumo de ausência reaberta`, async t => {
    const f = await setup(t);
    const original = await localAbsence(f);
    const reopened = openRun(f.root, f.plan.runId);
    const before = reopened.read();
    let winner = before;
    const versions = [];
    const run = { read: reopened.read, save: reopened.save };
    if (mode !== 'ausente') run.confirm = version => {
      versions.push(version);
      if (mode === 'disputa') winner = edit(f, job => { job.reason = 'geração concorrente'; });
      throw Error('detalhe privado da confirmação');
    };
    await rejects(() => f.collect(original, run), conflict);
    assert.deepEqual(versions, mode === 'ausente' ? [] : [before.version]);
    assert.deepEqual(reopened.read(), winner);
    assert.equal(starts(f), 0);
    assert.deepEqual(await f.collect(original, reopened), winner.value.jobs.at(-1));
    const retryVersion = winner.version;
    await rejects(() => retry(f, original, run), conflict);
    assert.equal(starts(f), 0);
    assert.deepEqual(reopened.read(), winner);
    if (mode !== 'ausente') assert.equal(versions.at(-1), retryVersion);
  });
}

for (const publication of ['startSettled', 'absenceProof']) {
  test(`AC14.2 · falha de sync após publicar ${publication} encerra a chamada`, async t => {
    const context = publication === 'startSettled' ? { f: await setup(t) } : await settledFixture(t);
    const { f, job } = context;
    const run = openRun(f.root, f.plan.runId);
    let published;
    let writesAfterFailure = 0;
    const instrumented = {
      ...run,
      save(value, version) {
        if (published) writesAfterFailure++;
        const saved = run.save(value, version);
        if (value.jobs.at(-1)?.[publication]) {
          published = saved;
          throw Object.assign(Error('falha privada após publicação'), { code: 'EIO' });
        }
        return saved;
      },
    };
    if (job) {
      f.adapter.find = async () => absence(job);
      await rejects(() => f.collect(job, instrumented), conflict);
    } else await loseStart(f, instrumented, conflict);
    const reopened = openRun(f.root, f.plan.runId);
    assert.ok(published?.value.jobs.at(-1)[publication]);
    assert.deepEqual(reopened.read(), published);
    assert.equal(writesAfterFailure, 0);
    assert.equal(starts(f), 1);
    const read = reopened.read;
    const versions = [];
    const blocked = { ...reopened, read, confirm(version) {
      versions.push(version);
      throw Error('sync ainda indisponível');
    } };
    const current = reopened.read().value.jobs.at(-1);
    f.adapter.find = async () => absence(current);
    await rejects(() => f.collect(current, blocked), conflict);
    assert.deepEqual(versions, [published.version]);
    assert.deepEqual(read(), published);
    assert.equal((await f.collect(current, reopened)).state, 'absent');
    assert.equal(starts(f), 1);
  });
}

test('AC14.2 · a via negativa não apaga ID, prova positiva ou conflito definitivo', async t => {
  const f = await setup(t);
  const active = await f.request('draft');
  f.adapter.find = async () => absence(active);
  const observation = await f.collect(active).catch(error => {
    assert.equal(error.code, inconclusive);
  });
  assert.notEqual(observation?.state, 'absent');
  assert.equal(f.jobs().at(-1).executionId, active.executionId);
  const done = await advance(f, 'draft', active);
  f.adapter.find = async () => absence(done);
  await rejects(() => f.collect(done), inconclusive);
  assert.deepEqual(f.jobs().at(-1), done);
  setObservation(f, done, { status: 'INCOMPLETE', sources: [] });
  const invalid = await f.collect(done);
  assert.equal(invalid.error, 'Conflicting terminal results');
  f.adapter.find = async () => absence(invalid);
  assert.deepEqual(await f.collect(invalid), invalid);
  assert.equal(starts(f), 1);
});

test('AC14.2 · confirm síncrono sincroniza ancestrais em POSIX sem publicar geração', async t => {
  const f = await setup(t);
  const run = openRun(f.root, f.plan.runId);
  const before = run.read();
  assert.equal(typeof run.confirm, 'function', 'openRun deve oferecer a confirmação síncrona da versão');
  const directories = ['.factory/runs/' + f.plan.runId + '/checkpoints', '.factory/runs/' + f.plan.runId,
    '.factory/runs', '.factory', ''].map(path => join(f.root, path));
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  const open = fs.openSync;
  const sync = fs.fsyncSync;
  const close = fs.closeSync;
  const descriptors = new Map();
  const synced = [];
  t.mock.method(fs, 'openSync', (path, ...args) => {
    if (!directories.includes(path)) return open(path, ...args);
    const fd = platform.value === 'win32' ? -descriptors.size - 1 : open(path, ...args);
    descriptors.set(fd, path);
    return fd;
  });
  t.mock.method(fs, 'fsyncSync', fd => {
    if (descriptors.has(fd)) synced.push(descriptors.get(fd));
    if (fd >= 0) sync(fd);
  });
  t.mock.method(fs, 'closeSync', fd => {
    descriptors.delete(fd);
    if (fd >= 0) close(fd);
  });
  try {
    if (platform.value === 'win32') Object.defineProperty(process, 'platform', { ...platform, value: 'linux' });
    assert.equal(run.confirm(before.version), undefined);
  } finally {
    Object.defineProperty(process, 'platform', platform);
  }
  assert.deepEqual(new Set(synced), new Set(directories));
  assert.deepEqual(run.read(), before);
  assert.throws(() => run.confirm(before.version + 1));
});

test('AC14.2 · confirmação no Windows relê a geração sob disputa', async t => {
  const f = await setup(t);
  const run = openRun(f.root, f.plan.runId);
  const before = run.read();
  assert.equal(typeof run.confirm, 'function');
  const checkpoint = join(f.root, '.factory', 'runs', f.plan.runId, 'checkpoints',
    String(before.version), 'checkpoint.json');
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  const open = fs.openSync;
  const read = fs.readFileSync;
  let fd;
  let published;
  t.mock.method(fs, 'openSync', (path, ...args) => {
    const opened = open(path, ...args);
    if (path === checkpoint) fd = opened;
    return opened;
  });
  let publishing = false;
  t.mock.method(fs, 'readFileSync', (file, ...args) => {
    const bytes = read(file, ...args);
    if (fd !== undefined && file === fd && !publishing && !published) {
      publishing = true;
      published = run.save({ ...before.value, confirmRace: true }, before.version);
    }
    return bytes;
  });
  try {
    Object.defineProperty(process, 'platform', { ...platform, value: 'win32' });
    assert.throws(() => run.confirm(before.version));
    assert.ok(published, 'a geração concorrente deve ser publicada durante a confirmação');
    assert.deepEqual(run.read(), published);
    assert.equal(run.confirm(published.version), undefined);
  } finally {
    Object.defineProperty(process, 'platform', platform);
  }
});

export {
  absence, advance, assertSuccessor, complete, conflict, edit, gates, ids, invalidAttempt, invalidRequest,
  keys, limit, localAbsence, prefix, rejects, reserved, retry, settledFixture, setup, starts, unconfirmed,
};

const markerChanges = {
  ausente: job => { delete job.startSettled; },
  trocado: job => { job.startSettled = { correlation: 'different-correlation' }; },
  extra: job => { job.startSettled.extra = true; },
};

for (const [label, corruptMarker] of Object.entries(markerChanges)) {
  test(`AC14.2 · prova remota com marcador ${label} não assenta após reabertura`, async t => {
    const { f } = await settledFixture(t);
    const before = edit(f, corruptMarker);
    const job = before.value.jobs.at(-1);
    const reopened = openRun(f.root, f.plan.runId);
    f.adapter.find = async () => absence(job);
    await rejects(() => f.collect(job, reopened), inconclusive);
    assert.deepEqual(reopened.read(), before);
    assert.equal(starts(f), 1);
  });
}

const absenceChanges = [
  ...Object.entries(markerChanges).map(([label, mutate]) => [`marcador remoto ${label}`, mutate]),
  ['prova remota de outra chave', job => { job.absenceProof.routingKey = 'requirements'; }],
  ['prova remota de outra tentativa', job => { job.absenceProof.executionAttempt++; }],
  ['prova mista', job => { job.absenceProof.submissionEnded = true; }, true],
  ['prova local com marcador', job => { job.startSettled = { correlation: job.correlation }; }, true],
  ['ID conhecido', job => { job.executionId = 'native-known'; }],
  ['prova positiva', job => { job.executionProof = { executionId: 'native-known' }; }],
  ['conflito definitivo', job => { job.error = 'Conflicting terminal results'; }],
];

async function assertAbsenceRefused(f, before, collectCode = inconclusive, retryCode = reserved) {
  const job = before.value.jobs.at(-1);
  const reopened = openRun(f.root, f.plan.runId);
  const calls = starts(f);
  const [read] = await Promise.allSettled([f.collect(job, reopened)]);
  const afterRead = reopened.read();
  const [successor] = await Promise.allSettled([retry(f, job, reopened)]);
  const afterRetry = reopened.read();
  const observed = result => result.status === 'rejected'
    ? [result.status, result.reason.code, result.reason.message]
    : [result.status, result.value.state];
  assert.deepEqual({
    coleta: observed(read),
    retomada: observed(successor),
    geracoes: [afterRead.version - before.version, afterRetry.version - before.version],
    envios: starts(f) - calls,
  }, {
    coleta: ['rejected', collectCode, collectCode],
    retomada: ['rejected', retryCode, retryCode],
    geracoes: [0, 0],
    envios: 0,
  });
  assert.deepEqual(afterRead, before);
  assert.deepEqual(afterRetry, before);
}

for (const [label, mutate, local] of absenceChanges) {
  test(`AC14.2–3 · checkpoint reaberto recusa ${label} na coleta e na retomada`, async t => {
    const f = await setup(t);
    let job;
    if (local) job = await localAbsence(f);
    else {
      job = await loseStart(f);
      f.adapter.find = async () => absence(job);
      job = await f.collect(job);
    }
    assert.equal(job.state, 'absent');
    assert.deepEqual(await f.collect(job, openRun(f.root, f.plan.runId)), job);
    const before = edit(f, mutate);
    await assertAbsenceRefused(f, before);
  });
}

test('AC14.2–3 · contador inválido precede origem incoerente após reabertura', async t => {
  const f = await setup(t);
  await localAbsence(f);
  const before = edit(f, job => {
    job.startSettled = { correlation: job.correlation };
    delete job.executionAttempt;
  });
  await assertAbsenceRefused(f, before, invalidAttempt, invalidAttempt);
});

test('AC14.2–3 · ausência sucessora válida não autoriza cadeia com antecessora incoerente', async t => {
  const f = await setup(t);
  const first = await localAbsence(f);
  f.hooks.run = () => { throw Error('resposta perdida'); };
  try {
    await rejects(() => retry(f, first), unconfirmed);
  } finally {
    delete f.hooks.run;
  }
  const second = f.jobs().at(-1);
  assertSuccessor(second, first, 2);
  f.adapter.find = async () => absence(second);
  const absent = await f.collect(second, openRun(f.root, f.plan.runId));
  assert.equal(absent.state, 'absent');
  assert.deepEqual(absent.absenceProof, absence(second));
  assert.deepEqual(await f.collect(absent, openRun(f.root, f.plan.runId)), absent);
  const before = edit(f, (_, state) => {
    const previous = state.jobs.find(job => job.assignmentId === first.assignmentId);
    previous.startSettled = { correlation: previous.correlation };
  });
  await assertAbsenceRefused(f, before);
});

test('AC14.2 · coleta não assenta sucessora remota com marcador da antecessora trocado', async t => {
  const f = await setup(t);
  const first = await loseStart(f);
  f.adapter.find = async () => absence(first);
  const absent = await f.collect(first);
  assert.equal(absent.state, 'absent');
  f.hooks.run = () => { throw Error('segunda resposta perdida'); };
  try {
    await rejects(() => retry(f, absent, openRun(f.root, f.plan.runId)), unconfirmed);
  } finally {
    delete f.hooks.run;
  }
  const second = f.jobs().at(-1);
  assertSuccessor(second, absent, 2);
  assert.deepEqual(second.startSettled, { correlation: second.correlation });
  const before = edit(f, (job, state) => {
    const previous = state.jobs.find(entry => entry.assignmentId === absent.assignmentId);
    previous.startSettled = { correlation: job.correlation };
  });
  const reopened = openRun(f.root, f.plan.runId);
  f.adapter.find = async () => absence(second);
  const [result] = await Promise.allSettled([f.collect(second, reopened)]);
  assert.deepEqual({
    retorno: result.status === 'rejected'
      ? [result.status, result.reason.code]
      : [result.status, result.value.state],
    geracao: reopened.read().version - before.version,
    envios: starts(f),
  }, { retorno: ['rejected', inconclusive], geracao: 0, envios: 2 });
  assert.deepEqual(reopened.read(), before);
});

test('T14 · manifesto declara explicitamente os módulos novos de recuperação', () => {
  const manifest = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const modules = [
    'core/routing-absence.mjs', 'core/routing-attempt.mjs', 'core/routing-history.mjs',
    'core/routing-recovery.mjs', 'core/routing-reentry.mjs',
  ];
  assert.deepEqual(modules.filter(module => !manifest.files.includes(module)), [],
    'módulos T14 ausentes de package.json#files');
});
