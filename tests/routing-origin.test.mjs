import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { reconcile } from '../core/dispatch.mjs';
import { readSource } from '../core/routing-config.mjs';
import { retryAbsent } from '../core/routing-recovery.mjs';
import { requestChange } from '../core/slice.mjs';
import { openRun } from '../core/store.mjs';
import { fixture, outcome } from './routing-revocation.test.mjs';
import {
  absence, advance, assertSuccessor, complete, edit, invalidAttempt, keys, localAbsence,
  reserved, retry, setup, starts, unconfirmed,
} from './routing-recovery.test.mjs';

const invalidCheckpoint = 'ROUTING_CHECKPOINT_INVALID';
const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const wrongRevision = '0'.repeat(64);
const collect = (f, job, run = f.run) => reconcile(run, f.adapter, job.assignmentId);

function view(run, change) {
  return {
    ...run,
    read() {
      const snapshot = run.read();
      change(snapshot.value);
      return snapshot;
    },
  };
}

async function observe(f, run, action) {
  const before = f.run.read();
  const count = starts(f);
  let saves = 0;
  const result = await outcome(() => action({
    ...run,
    save() {
      saves++;
      throw Error('Gravação indevida na observação.');
    },
  }));
  assert.deepEqual(f.run.read(), before);
  assert.equal(starts(f), count);
  return { result, saves };
}

async function refuses(f, run, action, code) {
  const { result, saves } = await observe(f, run, action);
  assert.equal(saves, 0, 'a recusa deve ocorrer antes de gravar');
  assert.equal(result.code, code, `diagnóstico da recusa (estado retornado: ${result.job?.state ?? 'nenhum'})`);
  assert.equal(result.message, code);
}

async function readsHistorical(f, run, action, job) {
  const { result, saves } = await observe(f, run, action);
  assert.equal(saves, 0);
  assert.equal(result.code, undefined, 'a consulta deve resolver só o prefixo histórico');
  assert.deepEqual(result.job, job);
}

async function absentSuccessor(f, first) {
  f.hooks.status = (_, body) => f.jobs().length === 2 ? { ...body, connectedDaemon: 'unreachable' } : body;
  try {
    await assert.rejects(() => retryAbsent(f.run, f.adapter, first.assignmentId), {
      code: 'ROUTING_IDENTITY_UNVERIFIED',
    });
  } finally {
    delete f.hooks.status;
  }
  const [, second] = f.jobs();
  assertSuccessor(second, first, 2);
  assert.equal(second.state, 'absent');
  return second;
}

async function redFixture(t) {
  const f = await fixture(t, { planOverrides: { capacity: 4, limit: 8, maxCost: 30 } });
  f.request = () => f.start();
  f.collect = job => collect(f, job);
  return f;
}

test('AC14.7.1–2 · cada etapa ancora a primeira ausência na atribuição e na revisão oficiais', async t => {
  const f = await setup(t);
  for (const key of keys) {
    const first = await localAbsence(f, key);
    assert.deepEqual(await collect(f, first), first);
    const consult = run => collect(f, first, run);
    for (const [label, change, code = inconclusive] of [
      ['tarefa', job => { job.taskId = 'outra-tarefa'; }],
      ['fase', job => { job.phase = 'OUTRA'; }],
      ['eixo', job => { job.axis = 'outro'; }],
      ['papel', job => { job.role = 'outro'; }],
      ['fallback', job => { job.fallbackReason = 'sem autorização'; }],
      ['writes', job => { job.writes = [...job.writes, 'escopo-extra.mjs']; }, invalidCheckpoint],
      ...(first.writes.length ? [['permissão na tarefa', (job, state) => {
        const task = state.tasks.find(row => row.taskId === job.taskId);
        task.writes = task.writes.filter(file => file !== job.writes[0]);
        job.required = ['test'];
      }]] : []),
      ['escolha', job => { job.choice.model = 'outro-modelo'; }, invalidCheckpoint],
      ['snapshot', job => { job.routingDecision.selected = 'A'; }, invalidCheckpoint],
      ['revisão', job => { job.revision = wrongRevision; }],
    ]) {
      await t.test(`${key} · recusa ${label} na primeira intenção`, () =>
        refuses(f, view(f.run, state => change(state.jobs.at(-1), state)), consult, code));
    }
    const next = await retry(f, first);
    assertSuccessor(next, first, 2);
    await advance(f, key, next);
  }
});

test('AC14.7.1–3 · ausência repetida, origem da revisão e recorte do histórico', async t => {
  const f = await redFixture(t);
  const first = await localAbsence(f, 'RED');
  const second = await absentSuccessor(f, first);
  const consult = job => run => collect(f, job, run);
  const reserve = run => retryAbsent(run, f.adapter, second.assignmentId);
  const both = change => view(f.run, state => state.jobs.forEach(change));

  await t.test('escopo divergente do recibo invalida o checkpoint', () =>
    refuses(f, both(job => {
      job.writes.push('source.mjs');
      job.capabilities = ['read', 'write', 'test'];
    }), consult(second), invalidCheckpoint));
  await t.test('writes duplicados não equivalem ao conjunto oficial', () =>
    refuses(f, both(job => { job.writes.push(...job.writes); }), consult(second), invalidCheckpoint));
  const stale = both(job => { job.revision = wrongRevision; });
  await t.test('digest repetido não comprova a revisão', () =>
    refuses(f, stale, consult(second), inconclusive));
  await t.test('reserva com revisão divergente informa stale', () =>
    refuses(f, stale, reserve, 'ROUTING_STALE'));

  const future = view(f.run, state => { state.jobs[1].attempt++; });
  await t.test('contador futuro inválido não contamina a leitura histórica', () =>
    readsHistorical(f, future, consult(first), first));
  await t.test('reserva valida progresso atual e recusa contador futuro inválido', () =>
    refuses(f, future, reserve, reserved));
  const futureSequence = view(f.run, state => { state.jobs[1].executionAttempt = 9; });
  await t.test('sequência futura inválida fica fora do prefixo', () =>
    readsHistorical(f, futureSequence, consult(first), first));
  for (const field of ['assignmentId', 'correlation']) {
    await t.test(`unicidade global de ${field}`, async () => {
      const duplicate = view(f.run, state => {
        state.jobs.push({ assignmentId: 'FutureJob', correlation: 'future-correlation', [field]: first[field] });
      });
      await refuses(f, duplicate, consult(first),
        field === 'assignmentId' ? 'ROUTING_REQUEST_INVALID' : inconclusive);
    });
  }
  await t.test('sequência inválida prevalece na reserva mesmo com ID de execução', () =>
    refuses(f, view(f.run, state => {
      state.jobs[1].executionAttempt = 9;
      state.jobs[1].executionId = 'native-incompativel';
    }), reserve, invalidAttempt));
});

test('AC14.7.2 · correção legal avança pela saída comprovada com uma única cobrança', async t => {
  const f = await redFixture(t);
  const red = await f.start();
  fs.writeFileSync(join(f.root, 'source.test.mjs'), 'export {};\n');
  const terminal = await complete(f, red, { status: 'BLOCKED' });
  assert.notEqual(terminal.output, terminal.revision);
  const reason = 'Corrigir após prova de saída.';
  f.hooks.status = (_, body) => f.jobs().length === 2 ? { ...body, connectedDaemon: 'unreachable' } : body;
  try {
    await assert.rejects(() => requestChange(f.run, f.adapter, 'RED', reason), {
      code: 'ROUTING_IDENTITY_UNVERIFIED',
    });
  } finally {
    delete f.hooks.status;
  }
  const [, second] = f.jobs();
  const reopened = openRun(f.root, f.plan.runId);
  assert.equal(second.state, 'absent');
  assert.deepEqual(await collect(f, second, reopened), second);
  const charged = reopened.read().value.progress;
  assert.deepEqual(charged.find(row => row.taskId === second.taskId).reentryIds, [terminal.assignmentId]);
  const unproven = view(reopened, state => { state.jobs[0].executionProof.invalidated = true; });
  await refuses(f, unproven, run => collect(f, second, run), inconclusive);
  const next = await retryAbsent(reopened, f.adapter, second.assignmentId);
  assertSuccessor(next, second, 3);
  assert.deepEqual([next.revision, next.reentryId, next.retryReason, next.attempt],
    [terminal.output, terminal.assignmentId, reason, terminal.attempt + 1]);
  assert.deepEqual(reopened.read().value.progress, charged);
});

test('AC14.7.3–4 · sequência negativa e marcador inválido conservam a reserva', async t => {
  const f = await redFixture(t);
  const first = await localAbsence(f, 'RED');
  f.hooks.run = () => { throw Error('Início sintético sem confirmação.'); };
  await assert.rejects(() => retryAbsent(f.run, f.adapter, first.assignmentId), { code: unconfirmed });
  delete f.hooks.run;
  const [, second] = f.jobs();
  assertSuccessor(second, first, 2);
  const consult = run => collect(f, second, run);
  await t.test('assentamento valida o progresso corrente inteiro', () => {
    f.adapter.find = async () => absence(second);
    const broken = view(f.run, state => { state.progress.find(row => row.taskId === second.taskId).attempt++; });
    return refuses(f, broken, consult, inconclusive);
  });
  await t.test('ID incompatível não precede sequência inválida na via negativa', () => {
    f.adapter.find = async () => absence(second);
    const broken = view(f.run, state => {
      const job = state.jobs[1];
      job.executionId = 'native-incompativel';
      job.executionAttempt = 9;
    });
    return refuses(f, broken, consult, invalidAttempt);
  });
  edit(f, job => {
    job.startSettled = { correlation: 'outro-vinculo' };
    job.reason = 'Motivo vigente da reserva.';
  });
  for (const [label, reply] of [['vazia', null], ['ambígua', [absence(second), absence(second)]]]) {
    await t.test(`busca ${label} com marcador inválido`, async () => {
      f.adapter.find = async () => reply;
      await refuses(f, f.run, consult, inconclusive);
      await assert.rejects(f.start, { code: reserved });
      assert.equal(f.jobs()[1].reason, 'Motivo vigente da reserva.');
      assert.equal(starts(f), 1);
    });
  }
});

for (const scenario of ['nlink do ancestral', 'hardlink do arquivo', 'troca de diretorio']) {
  test(`AC14.7.5 · leitura protegida com ${scenario}`, t => {
    const root = fs.realpathSync(fs.mkdtempSync(join(process.cwd(), '.routing-origin-')));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const ancestor = join(root, 'config');
    fs.mkdirSync(ancestor, { mode: 0o700 });
    const file = join(ancestor, 'authority.json');
    const bytes = Buffer.from('{"version":1}\n');
    fs.writeFileSync(file, bytes, { mode: 0o600 });
    assert.deepEqual(readSource(file, ancestor), bytes);
    if (scenario === 'hardlink do arquivo') {
      fs.linkSync(file, join(root, 'linked.json'));
      assert.throws(() => readSource(file, ancestor), { message: 'Invalid routing data' });
      return;
    }
    const lstat = fs.lstatSync;
    let inspections = 0;
    const mock = t.mock.method(fs, 'lstatSync', (entry, options) => {
      const stat = lstat(entry, options);
      if (entry === ancestor && ++inspections > 1) {
        if (scenario === 'nlink do ancestral') stat.nlink += 1n;
        else stat.ino += 1n;
      }
      return stat;
    });
    try {
      if (scenario === 'nlink do ancestral') {
        let actual;
        assert.doesNotThrow(() => { actual = readSource(file, ancestor); });
        assert.ok(inspections > 1);
        assert.deepEqual(actual, bytes);
        return;
      }
      assert.throws(() => readSource(file, ancestor), { message: 'Invalid routing data' });
      assert.ok(inspections > 1);
    } finally {
      mock.mock.restore();
    }
  });
}
