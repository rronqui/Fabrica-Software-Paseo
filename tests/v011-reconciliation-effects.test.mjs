import assert from 'node:assert/strict';
import { isMainThread, workerData } from 'node:worker_threads';
import { join } from 'node:path';
import fs from 'node:fs';
import { inventory, openRun } from '../core/store.mjs';
import { digest } from '../core/factory-config.mjs';
import { recordFailure } from '../core/factory-proof.mjs';
import { hash, put, project, read } from './v011-config.test.mjs';
import { collect, green, original, phase, product, propose, reviewAndValidate, sharedGreen, wrong } from './v011-integration.test.mjs';
import { preload, reopen, startWorktree } from './v011-authorization.test.mjs';
import { identity, resume, scenario, taps } from './v011-prefix.test.mjs';

const criteria = 'Q136 A 2/2 · V11-AC04/14/15/19/20/21/22';

function pair(f, source) {
  const jobs = sharedGreen(f);
  assert.deepEqual(jobs.map(j => j.sliceId), ['filtro', 'ordem']);
  for (const j of jobs.toReversed()) {
    propose(f, j, j === jobs[0] ? source : green);
    assert.equal(collect(f, j).code, 0);
  }
  return jobs;
}

function snapshot(f, state = f.state()) {
  const { jobs, journal, pending, slices, current, delivery, limit } = state;
  const inv = inventory(f.root);
  const names = [...Object.keys(inv.files), ...journal.flatMap(r =>
    ['.data', '.backup', '.rejected'].map(ext => r.name + ext))];
  return { jobs, journal, pending, slices, current, delivery, inv, taps: taps(f),
    sessions: read(f.mock.sessions), sends: f.calls().filter(c => c.op === 'run').length,
    remaining: limit - jobs.length, files: names.map(name => {
      const file = product(f, name);
      return fs.existsSync(file) ? [name, identity(file), hash(read(file))] : [name, null];
    }) };
}

function cold(f, code, command) {
  f.env.NODE_OPTIONS = '--import=data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  f.mock.dist = project;
  try { return command(); }
  finally { delete f.mock.dist; delete f.env.NODE_OPTIONS; }
}

function effects(f, state) {
  const { jobs, slices, ...rest } = snapshot(f, state);
  return rest;
}

function rollback(f, interrupt) {
  const [a, b] = pair(f, wrong);
  const before = snapshot(f);
  const copy = join(f.runDir, 'base/filtro.mjs');
  const held = join(f.dir, 'original.mjs');
  const id = identity(copy);
  if (interrupt) {
    const code = `
      import cp from 'node:child_process';
      import fs from 'node:fs';
      const spawn = cp.spawnSync;
      cp.spawnSync = (exe,args,options) => {
        const result = spawn(exe,args,options);
        if (args.includes('--test') && result.status === 1 && !fs.existsSync(${JSON.stringify(held)}))
          fs.renameSync(${JSON.stringify(copy)}, ${JSON.stringify(held)});
        return result;
      };`;
    const r = cold(f, code, () => resume(f));
    assert.ok(!fs.existsSync(copy) && identity(held) === id);
    const pending = snapshot(f);
    const [first, second] = pending.journal.slice(-2);
    assert.deepEqual([r.code, r.body?.status, first.status, second.status, pending.pending.length,
      pending.taps - before.taps, pending.remaining, pending.sends],
    [1, 'blocked', 'COMMITTED', 'STAGED', 1, 1, before.remaining, before.sends],
    'base retirada após TAP de A deve impedir reversão e avanço de B');
    assert.match(r.body.error, /^(INTEGRATION_CONFLICT|RECOVERY_REQUIRED)$/);
    assert.equal(first.batch, pending.pending[0].id);
    assert.equal(second.batch, first.batch);
    assert.equal(identity(product(f, 'filtro.mjs')), first.output.id);
    assert.deepEqual([read(product(f, 'filtro.mjs')), read(product(f, 'ordem.mjs'))], [wrong, original]);
    assert.equal(pending.sessions, before.sessions);
    assert.equal(resume(f).code, 1);
    assert.deepEqual(snapshot(f), pending);
    fs.renameSync(held, copy);
  }
  f.wave('resume');
  const after = snapshot(f);
  assert.equal(identity(copy), id);
  assert.deepEqual(after.journal.slice(-2).map(j => [j.assignmentId, j.status]),
    [[a.assignmentId, 'RESTORED'], [b.assignmentId, 'COMMITTED']]);
  assert.deepEqual([read(product(f, 'filtro.mjs')), read(product(f, 'ordem.mjs'))], [original, green]);
  assert.deepEqual([after.pending, after.sends, after.remaining, after.sessions, after.delivery],
    [[], before.sends, before.remaining, before.sessions, undefined]);
  const [restored, committed] = after.jobs.filter(j => j.routingKey === 'GREEN');
  assert.equal(restored.diagnostic.exitCode, 1);
  assert.ok(committed.valid);
  f.wave('resume');
  assert.deepEqual(snapshot(f), after);
}

function destination(f) {
  startWorktree(f, true);
  const validator = reviewAndValidate(f, 2);
  const copy = join(f.runDir, 'base/filtro.mjs'), held = join(f.dir, 'original.mjs');
  const state = f.state();
  const id = identity(copy), before = snapshot(f, state);
  const result = reopen(f, () => f.run('promote'), null, { destination: { copy, held } }, state);
  assert.ok(!fs.existsSync(copy) && identity(held) === id);
  const after = snapshot(f);
  const rows = after.journal.filter(r => r.root === f.root && r.assignmentId === validator.assignmentId);
  assert.deepEqual([result.code, !!after.delivery, after.pending.length, ...rows.map(r => r.status)],
    [1, false, 1, 'COMMITTED', 'COMMITTED'], 'não desfazer transferência sem reconferir a cópia');
  assert.deepEqual(after.inv, inventory(validator.cwd));
  assert.equal(after.sessions, before.sessions);
  assert.equal(resume(f).code, 1);
  assert.deepEqual(snapshot(f), after);
  fs.renameSync(held, copy);
}

const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
function invalid(r) {
  assert.deepEqual([r.code, r.body?.status, r.body?.error], [1, 'invalid', inconclusive]);
}

function contradiction(f, job) {
  f.mock.replies[job.assignmentId].evidence += ' · outra observação';
  return collect(f, job);
}

// Só a abertura descartável usa a política antiga. A próxima CLI inicia
// sem o cache da geração escrita por begin.
function beginLegacy(f) {
  f.mock.dist = project;
  try { f.begin(); }
  finally { delete f.mock.dist; }
  const file = join(f.runDir, 'checkpoints/1/checkpoint.json');
  const { checksum, ...record } = JSON.parse(read(file));
  const { integrity, transition, ...state } = record.value;
  const { digest: previous, autonomy, ...policy } = state.routing;
  assert.equal(policy.rule, 2);
  policy.rule = 1;
  state.routing = { ...policy, digest: digest(policy) };
  record.value = { ...state, integrity: hash(JSON.stringify(state)) };
  put(file, { ...record, checksum: hash(JSON.stringify(record)) });
}

function conflict(f, divergent) {
  rollback(divergent ? { ...f, begin: () => beginLegacy(f) } : f, false);
  const run = openRun(f.root, f.runId);
  const { value, version } = run.read();
  const [a, b] = value.jobs.filter(j => j.routingKey === 'GREEN');
  assert.equal(value.routing.rule, divergent ? 1 : 2);
  if (divergent) {
    recordFailure(a, 'PROOF_FAILED', 'inexistente');
    run.save(value, version);
  } else {
    const changed = structuredClone(value);
    recordFailure(changed.jobs.find(j => j.assignmentId === a.assignmentId), 'PROOF_FAILED', 2);
    assert.throws(() => run.save(changed, version), /ROUTING_CHECKPOINT_INVALID/);
    assert.deepEqual(run.read(), { value, version });
  }
  const before = f.state(), unchanged = effects(f, before);
  if (divergent) assert.deepEqual(before.jobs.find(j => j.assignmentId === a.assignmentId), a);
  if (divergent) {
    const replay = collect(f, b);
    assert.deepEqual([replay.code, replay.body?.error], [1, inconclusive]);
    assert.deepEqual(f.state(), before);
  }
  const result = contradiction(f, b);
  const after = f.state();
  const saved = after.jobs.find(j => j.assignmentId === b.assignmentId);
  assert.deepEqual([result.code, result.body?.status, !!saved.conflictDigest, after.generation - before.generation],
    [1, 'invalid', true, 1], 'contradição terminal vinculada deve prevalecer e persistir em um CAS');
  invalid(result);
  assert.equal(saved.error, 'Conflicting terminal results');
  assert.equal(saved.conflictDigest, hash(JSON.stringify([b.executionId, 'completed',
    JSON.stringify(f.mock.replies[b.assignmentId])])));
  assert.equal(saved.valid, false);
  assert.ok(saved.executionProof.invalidated);
  assert.equal(after.refutation.assignmentId, b.assignmentId);
  assert.deepEqual(saved.refuted, after.refutation);
  assert.deepEqual(saved.stale, after.refutation);
  for (const field of ['result', 'resultDigest', 'responseDigest', 'proof', 'proofDigest', 'executionId', 'correlation'])
    assert.deepEqual(saved[field], b[field]);
  assert.deepEqual(after.jobs.slice(0, -1), before.jobs.slice(0, -1));
  assert.deepEqual(after.slices[0], before.slices[0]);
  invalid(collect(f, b));
  assert.deepEqual(f.state(), after);
  assert.equal(f.run('promote').code, 1);
  assert.deepEqual(effects(f), unchanged);
}

// Alterar só o Status do inspect do dublê. A correlação, o ID e os logs
// continuam vindo da sessão original, inclusive no erro de execução.
function failed(f, job, command) {
  return cold(f, `
    import cp from 'node:child_process';
    let exec = cp.execFile;
    Object.defineProperty(cp, 'execFile', {
      configurable: true, get: () => exec,
      set(mock) {
        exec = (file,args,opts,done) => mock(file,args,opts,(err,out,stderr) => {
          if (args.includes('inspect') && args.at(-1) === ${JSON.stringify(job.executionId)}) {
            out = JSON.stringify({...JSON.parse(out), Status:'failed'});
            fs.appendFileSync(${JSON.stringify(f.mock.trace)}, JSON.stringify({op:'failed'})+'\\n');
          }
          done(err,out,stderr);
        });
      }
    });
    import fs from 'node:fs';`, command);
}

function drain(f, failure) {
  const [a, b] = sharedGreen(f);
  const state = f.state();
  const red = state.jobs.find(j => j.routingKey === 'RED');
  const before = effects(f, state);
  invalid(contradiction(f, red));
  const { refutation: cause, jobs, finished } = f.state();
  const refuted = jobs.find(j => j.assignmentId === red.assignmentId);
  assert.ok(refuted.conflictDigest);
  assert.equal(cause.assignmentId, red.assignmentId);
  assert.deepEqual(jobs.find(j => j.assignmentId === a.assignmentId).stale, cause);
  assert.equal(f.wave().occupied, 2);
  assert.equal(finished, undefined);
  f.reply(a, 'BLOCKED');
  const result = failure ? failed(f, a, () => collect(f, a)) : collect(f, a);
  if (failure) assert.ok(f.calls().some(c => c.op === 'failed'));
  const collected = f.state();
  const [history, other] = collected.jobs.filter(j => j.routingKey === 'GREEN');
  assert.deepEqual([result.code, result.body?.status, history.state, history.diagnostic?.failureKind,
    f.wave().occupied, !!collected.finished],
  [1, 'invalid', failure ? 'failed' : 'completed', failure ? 'EXECUTION_FAILED' : 'BLOCKED', 1, false],
  'terminal obsoleto libera somente sua vaga e conserva o diagnóstico');
  invalid(result);
  assert.deepEqual(other, b);
  assert.deepEqual(history.stale, cause);
  assert.equal(history.executionId, a.executionId);
  assert.equal(history.valid, false);
  assert.ok(history.ended && history.responseDigest);
  if (!failure) assert.deepEqual(history.result, f.mock.replies[a.assignmentId]);
  assert.equal(f.run('request', 'GREEN', 'filtro', 'Repetir').code, 1);
  f.reply(b, 'BLOCKED');
  const resumed = f.wave('resume');
  const end = f.state();
  assert.deepEqual([resumed.occupied, end.pending, end.metrics?.terminalFailure, end.metrics?.complete],
    [0, [], true, true]);
  assert.ok(end.finished && end.finished === end.metrics.endedAt);
  assert.deepEqual(end.refutation, cause);
  assert.deepEqual(end.jobs.find(j => j.assignmentId === red.assignmentId), refuted);
  assert.deepEqual(end.jobs.find(j => j.assignmentId === a.assignmentId), history);
  assert.equal(f.run('promote').code, 1);
  f.wave('resume');
  assert.deepEqual(f.state(), end);
  assert.deepEqual(effects(f), before);
}

function uncertainStart(f) {
  const [a, b] = sharedGreen(f);
  const sessions = read(f.mock.sessions);
  const remaining = f.wave().remaining;
  put(f.mock.sessions, f.starts().filter(r => r.id !== a.executionId).map(r => JSON.stringify(r)).join('\n') + '\n');
  const uncertain = collect(f, a);
  assert.deepEqual([uncertain.code, uncertain.body?.status, f.wave().occupied], [1, 'uncertain', 2]);
  put(f.mock.sessions, sessions);
  propose(f, a, green);
  const done = collect(f, a);
  const wave = f.wave();
  assert.deepEqual([done.code, done.body?.status, wave.occupied, wave.remaining],
    [0, 'completed', 1, remaining]);
  assert.deepEqual(phase(f, 'GREEN')[1], b);
  assert.equal(f.state().refutation, undefined);
  assert.equal(read(f.mock.sessions), sessions);
}

const recovery = {
  '4 · P1 · cópia retirada após TAP, parada e retomada única': [2, f => rollback(f, true)],
  '4 · P1 · cópia retirada na prova do destino worktree': [2, destination],
  '5 · P1 · refutação de B com diagnóstico impossível de A': [2, f => conflict(f, true)],
  '4/5 · base íntegra, reversão e conflito com prefixo válido': [2, f => conflict(f, false)],
};
const terminals = {
  '6 · P2 · GREEN obsoleto termina BLOCKED': [2, f => drain(f, false)],
  '6 · P2 · GREEN obsoleto termina em falha de execução': [2, f => drain(f, true)],
  '6 · incerteza mantém vaga, término vinculado libera': [2, uncertainStart],
};

// As duas suítes rodam em sequência para limitar a disputa de disco com
// as árvores de autorização. Cada cenário mantém seu worker e sua CLI.
for (const [name, cases] of [['reversão e conflito', recovery], ['drenagem', terminals]]) {
  if (isMainThread || Object.hasOwn(cases, workerData))
    await scenario(import.meta.url, criteria + ' · ' + name, cases, [preload]);
}
