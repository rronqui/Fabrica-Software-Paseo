import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { inventory } from '../core/store.mjs';
import { hash, project, put, read } from './v011-config.test.mjs';
import { collect, green, original, phase, product, propose, reviewAndValidate,
  sharedGreen, wrong } from './v011-integration.test.mjs';
import { preload, reopen, startWorktree } from './v011-authorization.test.mjs';
import { identity, resume, scenario, taps } from './v011-prefix.test.mjs';

const sends = f => f.calls().filter(c => c.op === 'run').length;

function snapshot(f) {
  const state = f.state();
  const inv = inventory(f.root);
  const names = [...Object.keys(inv.files), ...state.journal.flatMap(r =>
    ['.data', '.backup', '.rejected'].map(ext => r.name + ext))];
  const files = names.map(name => {
    const file = product(f, name);
    return fs.existsSync(file) ? [name, identity(file), hash(read(file))] : [name, null];
  });
  return { state, inv, files, taps: taps(f), sends: sends(f), sessions: read(f.mock.sessions) };
}

// A falha real de GREEN ocorre antes de retirar a cópia. O destino de
// worktree usa o mesmo ponto de interrupção já oferecido por reopen.
function interruptShared(f, copy, held) {
  const code = `
    import cp from 'node:child_process';
    import fs from 'node:fs';
    const spawn = cp.spawnSync;
    cp.spawnSync = (exe, args, opts) => {
      const result = spawn(exe, args, opts);
      if (args.includes('--test') && result.status === 1)
        fs.renameSync(${JSON.stringify(copy)}, ${JSON.stringify(held)});
      return result;
    };`;
  f.mock.dist = project;
  f.env.NODE_OPTIONS = '--import=data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  try { return resume(f); }
  finally { delete f.mock.dist; delete f.env.NODE_OPTIONS; }
}

function recovery(f, worktree, beforeResume) {
  if (worktree) {
    startWorktree(f, true);
    reviewAndValidate(f, 2);
  } else {
    const [a, b] = sharedGreen(f);
    for (const job of [b, a]) {
      propose(f, job, job === a ? wrong : green);
      assert.equal(collect(f, job).code, 0);
    }
  }
  const copy = join(f.runDir, 'base/filtro.mjs'), held = join(f.dir, 'original.mjs');
  const id = identity(copy), before = snapshot(f);
  const stopped = worktree ?
    reopen(f, () => f.run('promote'), null, { destination: { copy, held } }) : interruptShared(f, copy, held);
  assert.equal(stopped.code, 1);
  assert.ok(!fs.existsSync(copy) && identity(held) === id);
  const pending = snapshot(f);
  const rows = pending.state.journal.slice(-2);
  assert.deepEqual(rows.map(r => r.status), ['COMMITTED', worktree ? 'COMMITTED' : 'STAGED']);
  assert.equal(pending.state.pending.length, 1);
  assert.ok(rows.every(r => r.batch === pending.state.pending[0].id && r.root === f.root));
  assert.deepEqual([pending.sends, pending.sessions, pending.state.delivery],
    [before.sends, before.sessions, undefined]);
  assert.equal(pending.taps - before.taps, worktree ? 2 : 1);
  const blocked = resume(f);
  assert.deepEqual(snapshot(f), pending);
  assert.deepEqual([blocked.code, blocked.body.status, blocked.body.result.pending],
    [1, 'blocked', pending.state.pending]);

  fs.renameSync(held, copy);
  assert.equal(identity(copy), id);
  beforeResume?.(copy, pending);
  f.wave('resume');
  const after = snapshot(f);
  // O Git offline não atesta limpeza das árvores. A pendência de cada
  // workspace é independente da transferência de arquivos já concluída.
  const cleanup = worktree ? pending.state.trees.map(t =>
    ({ kind: 'workspace', id: t.token, reason: 'RECOVERY_REQUIRED' })) : [];
  assert.deepEqual(after.state.pending, cleanup);
  assert.deepEqual([after.sends, after.sessions, after.state.journal.length],
    [before.sends, before.sessions, pending.state.journal.length]);
  assert.equal(identity(copy), id);
  if (worktree) {
    assert.equal(after.state.delivery.revision, after.inv.digest);
    assert.deepEqual(after.files, pending.files);
    assert.deepEqual(after.state.journal, pending.state.journal);
    assert.equal(after.taps - pending.taps, 2);
  } else {
    const [first, second] = after.state.journal.slice(-2);
    assert.deepEqual([first.status, second.status], ['RESTORED', 'COMMITTED']);
    assert.equal(identity(product(f, first.file)), first.restored.id);
    assert.equal(identity(product(f, second.file)), second.output.id);
    assert.deepEqual([read(product(f, 'filtro.mjs')), read(product(f, 'ordem.mjs'))], [original, green]);
    assert.equal(phase(f, 'GREEN')[1].valid, true);
    assert.equal(after.taps - pending.taps, 2);
    assert.equal(after.state.delivery, undefined);
  }
  f.wave('resume');
  assert.deepEqual(snapshot(f), after);
  assert.equal(blocked.body.error, 'RECOVERY_REQUIRED');
}

// Só no filho de wave resume, atingir a cópia original ou o descritor que
// acabou de abri-la. A falha de leitura ocorre após a abertura real.
function injectEio(fs, { copy, point, trace }) {
  const { openSync, readFileSync, closeSync } = fs;
  function fail() {
    fs.appendFileSync(trace, JSON.stringify({ op: 'EIO', point }) + '\n');
    throw Object.assign(Error('EIO'), { code: 'EIO' });
  }
  fs.openSync = (file, ...args) => {
    if (file !== copy) return openSync(file, ...args);
    if (point === 'openSync') fail();
    const fd = openSync(file, ...args);
    fs.readFileSync = (input, ...opts) => input === fd ? fail() : readFileSync(input, ...opts);
    fs.closeSync = input => {
      if (input === fd) Object.assign(fs, { readFileSync, closeSync });
      return closeSync(input);
    };
    return fd;
  };
}

function unavailable(f, worktree) {
  const code = `import fs from 'node:fs';
    (${injectEio.toString()})(fs, JSON.parse(fs.readFileSync('offline.json')));`;
  const responses = {};
  let expected;
  recovery(f, worktree, (copy, pending) => {
    expected = ['RECOVERY_REQUIRED', pending.state.pending];
    const base = [identity(copy), hash(read(copy))];
    for (const point of ['openSync', 'readFileSync']) {
      const start = f.calls().length;
      const blocked = reopen(f, () => {
        f.env.NODE_OPTIONS += ' --import=data:text/javascript;base64,' + Buffer.from(code).toString('base64');
        return resume(f);
      }, null, { copy, point });
      assert.ok(f.calls().slice(start).some(c => c.op === 'EIO' && c.point === point), point);
      assert.deepEqual([identity(copy), hash(read(copy))], base);
      assert.deepEqual(snapshot(f), pending);
      assert.deepEqual([blocked.code, blocked.body.status], [1, 'blocked']);
      responses[point] = [blocked.body.error, blocked.body.result?.pending];
    }
  });
  assert.deepEqual(responses, { openSync: expected, readFileSync: expected });
}

function hide(f, job) {
  const sessions = read(f.mock.sessions);
  put(f.mock.sessions, f.starts().filter(row => row.id !== job.executionId)
    .map(row => JSON.stringify(row)).join('\n') + '\n');
  return () => put(f.mock.sessions, sessions);
}

// wave resume abre a execução em factory-cli. Exigir que a confirmação
// real rejeite a geração anterior antes de conferir o diagnóstico da CLI.
function staleConfirmation(f, wave) {
  const store = JSON.stringify(new URL('../core/store.mjs', import.meta.url).href);
  const cli = JSON.stringify(new URL('../core/factory-cli.mjs', import.meta.url).href);
  const data = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  const source = `
    import fs from 'node:fs';
    export * from ${store};
    import { openRun as open } from ${store};
    export function openRun(...args) {
      const run = open(...args), { confirm } = run;
      run.confirm = version => {
        try { return confirm(version - 1); }
        catch (error) {
          const { trace } = JSON.parse(fs.readFileSync('offline.json'));
          fs.appendFileSync(trace, JSON.stringify({ op: 'confirm', version, code: error.code }) + '\\n');
          throw error;
        }
      };
      return run;
    }`;
  const hook = `export function resolve(name, context, next) {
    if (context.parentURL === ${cli} && name === './store.mjs')
      return { shortCircuit: true, url: '${data(source)}' };
    return next(name, context);
  }`;
  const start = f.calls().length;
  const failure = reopen(f, () => {
    f.env.NODE_OPTIONS += ' --import=' + data(`import { register } from 'node:module'; register('${data(hook)}');`);
    return resume(f);
  });
  assert.deepEqual(f.calls().slice(start).filter(c => c.op === 'confirm'),
    [{ op: 'confirm', version: wave.generation, code: 'CHECKPOINT_STALE_VERSION' }]);
  assert.deepEqual([failure.code, failure.body.status, failure.body.error, failure.body.result],
    [1, 'blocked', 'ROUTING_RESERVATION_CONFLICT', wave]);
}

function repeatWithoutTerminal(f, a, b) {
  const restoreB = hide(f, b);
  assert.equal(collect(f, b).code, 1);
  const waiting = snapshot(f), wave = f.wave();
  assert.deepEqual([wave.occupied, wave.nextAction, wave.pending, waiting.state.finished],
    [2, 'blocked', [a, b].map(j => ({ kind: 'attempt', id: j.assignmentId, reason: 'unknown' })), undefined]);
  for (let i = 0; i < 2; i++) {
    const start = f.calls().length;
    const result = resume(f);
    const observed = f.calls().slice(start).filter(c => c.op === 'ls').map(c => c.labels.correlation);
    assert.deepEqual([result.code, result.body.status, result.body.error, observed.sort()],
      [0, 'ok', null, [a.correlation, b.correlation].sort()]);
    assert.deepEqual(result.body.result, wave);
    assert.deepEqual(snapshot(f), waiting);
  }
  staleConfirmation(f, wave);
  assert.deepEqual(snapshot(f), waiting);
  restoreB();
}

function drain(f, index, direct = false, beforeTerminal) {
  const jobs = sharedGreen(f);
  const a = jobs[index], b = jobs[1 - index];
  assert.equal(collect(f, a).body.status, 'active');
  const proof = phase(f, 'GREEN')[index].executionProof;
  assert.ok(proof);
  const before = snapshot(f);
  const [red] = phase(f, 'RED');
  f.mock.replies[red.assignmentId].evidence += ' · contradição';
  const contradiction = collect(f, red);
  assert.deepEqual([contradiction.code, contradiction.body.status, contradiction.body.error],
    [1, 'invalid', 'ROUTING_COLLECTION_INCONCLUSIVE']);
  const cause = f.state().refutation;
  assert.equal(cause.assignmentId, red.assignmentId);
  assert.ok(phase(f, 'RED')[0].conflictDigest);
  const restore = hide(f, a);
  assert.equal(collect(f, a).code, 1);
  const uncertain = phase(f, 'GREEN')[index];
  assert.deepEqual([uncertain.state, uncertain.reason, uncertain.executionId, uncertain.correlation,
    uncertain.executionProof, f.wave().occupied], ['unknown', 'Cannot verify execution',
    a.executionId, a.correlation, proof, 2]);
  if (beforeTerminal) beforeTerminal(f, a, b);
  const generation = f.state().generation;
  f.reply(b, 'BLOCKED');
  const result = direct ? collect(f, b) : resume(f);
  const current = phase(f, 'GREEN'), terminal = current[1 - index];
  const wave = f.wave();
  assert.deepEqual([current[index].state, terminal.state, wave.occupied, result.code, result.body.status,
    result.body.error], ['unknown', 'completed', 1, ...(direct ?
    [1, 'invalid', 'ROUTING_COLLECTION_INCONCLUSIVE'] : [0, 'ok', null])]);
  assert.deepEqual(current[index], uncertain);
  assert.deepEqual([wave.generation, wave.nextAction, wave.pending, f.state().finished],
    [generation + 1, 'blocked', [{ kind: 'attempt', id: a.assignmentId, reason: 'unknown' }], undefined]);
  assert.deepEqual([terminal.executionId, terminal.correlation, terminal.result, terminal.diagnostic.failureKind],
    [b.executionId, b.correlation, f.mock.replies[b.assignmentId], 'BLOCKED']);
  assert.ok(terminal.ended && terminal.responseDigest && terminal.executionProof);
  const drained = snapshot(f);
  if (!direct) {
    assert.deepEqual(f.wave('resume'), wave);
    assert.deepEqual(snapshot(f), drained);
    staleConfirmation(f, wave);
    assert.deepEqual(snapshot(f), drained);
  }
  f.wave('next', 'INTEGRATION_CONFLICT');
  assert.deepEqual(snapshot(f), drained);
  restore();
  f.reply(a, 'BLOCKED');
  const closed = f.wave('resume'), end = snapshot(f);
  assert.deepEqual([closed.occupied, closed.nextAction, closed.pending, end.state.metrics.terminalFailure,
    end.state.metrics.complete], [0, 'blocked', [], true, true]);
  assert.ok(end.state.finished && end.state.finished === end.state.metrics.endedAt);
  assert.deepEqual(end.state.refutation, cause);
  assert.deepEqual(phase(f, 'GREEN')[1 - index], terminal);
  assert.equal(phase(f, 'GREEN')[index].state, 'completed');
  assert.equal(f.run('promote').code, 1);
  assert.equal(f.run('request', 'GREEN', a.sliceId, 'Repetir').code, 1);
  f.wave('resume');
  assert.deepEqual(snapshot(f), end);
  for (const key of ['files', 'sessions', 'sends', 'taps']) assert.deepEqual(end[key], before[key]);
  assert.deepEqual(end.state.journal, before.state.journal);
  assert.equal(end.state.delivery, undefined);
}

function guards(f) {
  const [a] = sharedGreen(f);
  hide(f, a);
  assert.equal(collect(f, a).body.status, 'uncertain');
  const state = f.state();
  const file = product(f, state.journal[0].name + '.data');
  put(file, 'divergente');
  const before = snapshot(f);
  const result = resume(f);
  assert.deepEqual([result.code, result.body.error], [1, 'ROUTING_COLLECTION_INCONCLUSIVE']);
  assert.deepEqual(snapshot(f), before);
  const checkpoint = join(f.runDir, 'checkpoints', String(state.generation), 'checkpoint.json');
  const record = JSON.parse(read(checkpoint));
  record.value.integrity = hash('inválido');
  put(checkpoint, record);
  const corrupt = resume(f);
  assert.deepEqual([corrupt.code, corrupt.body.error], [1, 'ROUTING_CHECKPOINT_INVALID']);
}

await scenario(import.meta.url, 'Q137 A · retomada e drenagem', {
  'V11-AC14/19/20 · shared sem base na reversão': [2, f => recovery(f, false)],
  'V11-AC14/19/20 · worktree sem base no destino': [2, f => recovery(f, true)],
  'V11-AC14/19/20 · shared com EIO ao abrir e ler a base pendente': [2, f => unavailable(f, false)],
  'V11-AC14/19/20 · worktree com EIO ao abrir e ler a base pendente': [2, f => unavailable(f, true)],
  'V11-AC11/15/20/21/22 · incerteza antes do terminal': [2, f => drain(f, 0)],
  'V11-AC11/15/20/21/22 · terminal antes da incerteza': [2, f => drain(f, 1)],
  'V11-AC21 · duas retomadas sem terminal antes de B e confirmação final': [2, f => drain(f, 0, false, repeatWithoutTerminal)],
  'V11-AC11/15/20/21/22 · controle de coleta direta e encerramento': [2, f => drain(f, 1, true)],
  'V11-AC19/20/21 · prefixo divergente e corrupção fora da drenagem': [2, guards],
}, [preload]);
