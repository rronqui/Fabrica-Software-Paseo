import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { once } from 'node:events';
import fs from 'node:fs';
import { join } from 'node:path';
import { inventory, openRun } from '../core/store.mjs';
import { prove } from '../core/proof.mjs';
import { fixture, project, put, read } from './v011-config.test.mjs';
import { accept, assertion, collect, green, original, phase, product, propose,
  reviewAndValidate, sharedGreen, sliceId, status } from './v011-integration.test.mjs';
import { disposable, worktreeBatch } from './v011-compat.test.mjs';

const inconclusive = 'ROUTING_COLLECTION_INCONCLUSIVE';
const checkpoint = 'ROUTING_CHECKPOINT_INVALID';
const conflict = 'ROUTING_RESERVATION_CONFLICT';
const invalid = 'PROPOSAL_INVALID';
const sessions = (f, rows) => put(f.mock.sessions, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
const taps = f => f.calls().filter(c => c.op === 'tap').length;

function start(f) {
  f.begin();
  f.wave('next');
  return phase(f, 'RED');
}

function receipt(result, status, error = null, stderr = '') {
  assert.deepEqual(result, { code: error ? 1 : 0, stderr,
    body: { version: 1, operation: 'collect', stage: 'RED', status, error } });
}

function sessionTests() {
  for (const event of ['ausência', 'timeout', 'contradição']) {
    test('V11-AC21 · reserva e reconfirmação de sessão ativa / ' + event, t => {
      const f = fixture(t, 2);
      const [job] = start(f);
      const rows = f.starts();
      const before = f.wave();
      if (event === 'timeout') f.mock.fault = { method: 'readFileSync', target: f.mock.sessions, code: 'ETIMEDOUT' };
      else if (event === 'ausência') sessions(f, rows.filter(r => r.id !== job.executionId));
      else sessions(f, rows.map(r => r.id === job.executionId ? { ...r, id: 'outra' } : r));
      const result = collect(f, job);
      if (event === 'timeout') assert.ok(f.calls().some(c => c.op === 'fault' && c.code === 'ETIMEDOUT'));
      const [saved] = phase(f, 'RED');
      const after = f.wave();
      assert.deepEqual([result.code, result.body.status, saved.state, saved.reason, after.generation],
        [1, 'uncertain', 'unknown', 'Cannot verify execution', before.generation + 1]);
      if (event !== 'contradição') receipt(result, 'uncertain', inconclusive);
      assert.deepEqual([saved.correlation, saved.executionId, saved.assignmentId, after.occupied, after.remaining],
        [job.correlation, job.executionId, job.assignmentId, 2, before.remaining]);
      assert.equal(f.run('retry-absent', job.assignmentId).code, 1);
      assert.equal(collect(f, job).code, 1);
      assert.equal(f.wave().generation, after.generation);
      if (event === 'ausência') {
        f.cli('wave', 'resume', f.root, f.runId);
        assert.deepEqual(phase(f, 'RED')[0], saved);
        assert.equal(f.wave().occupied, 2);
      }
      delete f.mock.fault;
      sessions(f, rows);
      receipt(collect(f, job), 'active');
      assert.equal(phase(f, 'RED')[0].reason, undefined);
      propose(f, job, assertion(f, 'filtro'));
      receipt(collect(f, job), 'completed');
      const terminal = phase(f, 'RED')[0];
      sessions(f, rows.slice(1));
      receipt(collect(f, job), 'completed', inconclusive);
      assert.deepEqual(phase(f, 'RED')[0], terminal);
      sessions(f, rows);
      assert.equal(f.wave().occupied, 1);
      assert.equal(terminal.correlation, job.correlation);
      assert.equal(f.calls().filter(c => c.op === 'run').length, 2);
      assert.equal(f.wave().remaining, before.remaining);
    });
  }

  test('V11-AC21 · ausência comprovada sem envio libera a vaga e consome uma intenção', t => {
    const f = fixture(t);
    f.begin();
    const config = structuredClone(f.config);
    config.restrictions.allowedTargets = ['alto'];
    f.mock.revokeOnIntent = config;
    f.wave('next', 'ROUTING_LIVE_VETO');
    delete f.mock.revokeOnIntent;
    put(f.configFile, f.config);
    const [job] = phase(f, 'RED');
    receipt(collect(f, job), 'absent');
    assert.deepEqual([job.executionId, job.absenceProof.correlation, f.wave().occupied, f.wave().remaining],
      [undefined, job.correlation, 0, 19]);
    assert.equal(f.starts().length, 0);
  });
}

// O processo da CLI usa o mesmo adaptador offline. Envolver somente o openRun
// importado pela CLI, mantendo a leitura de admissão e o store reais.
function barrier(f, point) {
  const url = name => new URL('../' + name + '.mjs', import.meta.url).href;
  const store = JSON.stringify(url('core/store'));
  const source = `
    export * from ${store};
    import {openRun as open} from ${store};
    import {routingError} from ${JSON.stringify(url('core/routing-authority'))};
    import fs from 'node:fs';
    export function openRun(...args) {
      const run = open(...args);
      const {read, confirm} = run;
      const point = '${point}';
      let admitted = false;
      run.read = () => {
        if (point === 'leitura' && admitted && !fs.existsSync(${JSON.stringify(product(f, '.factory/runs/.integrator'))}))
          throw routingError('${checkpoint}');
        admitted = true;
        return read();
      };
      run.confirm = version => {
        if (point === 'geração') return confirm(version - 1);
        if (point === 'imitação') throw Object.assign(Error('${checkpoint}'), {code:'${checkpoint}'});
        if (point === 'confirmação') throw routingError('${checkpoint}');
        return confirm(version);
      };
      return run;
    }`;
  const data = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  const hook = `
    export async function resolve(name, context, next) {
      if (context.parentURL === ${JSON.stringify(url('bin/factory'))} && name === '../core/store.mjs')
        return {shortCircuit:true, url:'${data(source)}'};
      return next(name, context);
    }`;
  f.mock.dist = project;
  f.env.NODE_OPTIONS = '--import=' + data(`import { register } from 'node:module'; register('${data(hook)}');`);
}

function checkpointTests() {
  let f, job, reply;
  const cleanup = [];
  after(async () => {
    for (const fn of cleanup.reverse()) await fn();
  });
  before(() => {
    f = fixture({ after: fn => cleanup.push(fn) });
    [job] = start(f);
    propose(f, job, assertion(f, 'slice'));
    reply = f.mock.replies[job.assignmentId];
    receipt(collect(f, job), 'completed');
  });
  for (const point of ['leitura', 'confirmação', 'geração', 'imitação']) {
    for (const double of [false, true]) {
      test('V11-AC04/21 · collect admitido / ' + point + (double ? ' com falha anterior' : ''), () => {
        if (double) delete f.mock.replies[job.assignmentId];
        else f.mock.replies[job.assignmentId] = reply;
        barrier(f, point);
        let result;
        try { result = collect(f, job); }
        finally {
          delete f.env.NODE_OPTIONS;
          delete f.mock.dist;
        }
        const [saved] = phase(f, 'RED');
        assert.deepEqual([saved.state, saved.correlation, f.starts().length, f.wave().remaining],
          ['completed', job.correlation, 1, 19]);
        const authenticated = ['leitura', 'confirmação'].includes(point);
        receipt(result, 'unconfirmed', double ? inconclusive : authenticated ? checkpoint : conflict,
          authenticated && double ? checkpoint : '');
      });
    }
  }
}

function proposalTests() {
  for (const key of ['RED', 'GREEN']) for (const when of ['coleta', 'aplicação']) {
    const red = key === 'RED';
    const payload = red === (when === 'coleta');
    test('V11-AC14/15 · ' + key + ' / ' + (payload ? 'payload' : 'manifesto') + ' na ' + when, t => {
      const f = fixture(t, 2);
      const [a, b] = red ? start(f) : sharedGreen(f);
      const before = inventory(f.root);
      const calls = taps(f);
      const count = f.starts().length;
      const bytes = id => red ? assertion(f, id) : green;
      const independent = propose(f, a, bytes('filtro'));
      assert.equal(collect(f, a).code, 0);
      const file = propose(f, b, bytes('ordem'));
      const corrupt = () => put(payload ? file : join(file, '../../manifest.json'), 'troca');
      if (when === 'coleta') corrupt();
      const response = collect(f, b);
      if (when === 'aplicação') {
        assert.equal(response.code, 0);
        corrupt();
      }
      let diagnostic;
      for (let i = 0; i < 2; i++) {
        f.wave('resume', invalid);
        const wave = f.wave();
        const rejected = phase(f, key)[1];
        assert.deepEqual(inventory(f.root), before);
        assert.equal(taps(f), calls);
        assert.equal(read(independent), bytes('filtro'));
        assert.deepEqual([wave.slices[1].state, wave.slices[1].reason, rejected.diagnostic?.failureKind],
          ['blocked', invalid, invalid]);
        diagnostic ??= rejected.diagnostic;
        assert.deepEqual(rejected.diagnostic, diagnostic);
        assert.deepEqual([diagnostic.phase, diagnostic.sliceId, diagnostic.exitCode], [key, 'ordem', null]);
        assert.match(diagnostic.evidenceDigest, /^[0-9a-f]{64}$/);
        assert.equal(wave.nextAction, 'request');
      }
      assert.equal(f.run('request', key, 'ordem', 'corrigir proposta rejeitada').code, 0);
      const retry = phase(f, key).at(-1);
      assert.equal(retry.previousAssignmentId, b.assignmentId);
      assert.equal(retry.retryReason.diagnostic, diagnostic.evidenceDigest);
      assert.equal(retry.routingDecision.selected, b.routingDecision.selected);
      assert.notEqual(retry.correlation, b.correlation);
      propose(f, retry, bytes('ordem'));
      const rows = f.wave('resume').slices.slice(0, 2);
      assert.ok(taps(f) >= calls + 2);
      if (red) accept(f, rows);
      else assert.deepEqual(rows.map(s => s.state), ['integrated', 'integrated']);
      const proved = taps(f);
      f.wave('resume');
      assert.equal(taps(f), proved);
      const jobs = phase(f, key);
      assert.equal(jobs.length, 3);
      assert.deepEqual(jobs[1].diagnostic, diagnostic);
      for (const j of [jobs[0], jobs[2]]) {
        assert.ok(j.valid && j.proofDigest);
        assert.equal(read(product(f, sliceId(j) + '.test.mjs')), assertion(f, sliceId(j)));
        assert.deepEqual(f.state().journal.filter(r => r.assignmentId === j.assignmentId).map(r => r.status), ['COMMITTED']);
      }
      assert.equal(f.starts().length, count + 1);
    });
  }
}

const extended = green + 'export const resumo = value + 1;\n';

function succession(f, tree) {
  Object.assign(f.plan.slices[2], { sources: ['filtro.mjs'], reads: ['ordem.mjs'] });
  fs.unlinkSync(product(f, 'resumo.mjs'));
  const baseline = inventory(f.root);
  const initial = ['filtro', 'ordem'];
  let first;
  if (tree) {
    disposable(f);
    f.begin();
    worktreeBatch(f, 'RED', initial);
    worktreeBatch(f, 'GREEN', initial);
  } else {
    for (const job of sharedGreen(f)) {
      propose(f, job, green);
      const result = collect(f, job);
      assert.equal(result.code, 0);
      first ??= result;
    }
    f.wave('resume');
  }
  const [a] = phase(f, 'GREEN');
  first ??= collect(f, a);
  assert.equal(first.code, 0);
  assert.deepEqual(status(f), ['integrated', 'integrated', 'ready']);
  const title = JSON.stringify(f.plan.demand.criteria[2]);
  const testC = "import {test} from 'node:test'; import assert from 'node:assert/strict';\n" +
    "import * as source from './filtro.mjs';\n" +
    `test(${title}, () => assert.equal(source.resumo, 2));\n`;
  for (const key of ['RED', 'GREEN']) {
    f.wave('next');
    const job = phase(f, key).at(-1);
    assert.equal(sliceId(job), 'resumo');
    const red = key === 'RED';
    const bytes = red ? testC : extended;
    if (tree) {
      put(join(job.cwd, red ? 'resumo.test.mjs' : 'filtro.mjs'), bytes);
      f.reply(job, key, { evidence: prove(job.cwd, ['resumo.test.mjs'], key).evidence });
    } else propose(f, job, bytes);
    const wave = f.wave('resume');
    if (red) accept(f, [wave.slices[2]]);
  }
  assert.deepEqual(status(f), ['integrated', 'integrated', 'integrated']);
  const state = f.state();
  const root = tree ? state.trees.find(t => t.id === 'global').cwd : f.root;
  if (tree) {
    assert.notEqual(a.cwd, root);
    assert.equal(read(join(a.cwd, 'filtro.mjs')), green);
    assert.deepEqual(inventory(f.root), baseline);
  }
  assert.equal(read(join(root, 'filtro.mjs')), extended);
  assert.equal(read(join(root, 'filtro.test.mjs')), assertion(f, 'filtro'));
  return { a, first, root, baseline };
}

function history(f, mode) {
  const { a, first, root, baseline } = succession(f, mode === 'worktree');
  const run = openRun(f.root, f.runId);
  const before = run.read();
  const current = inventory(root);
  const replay = collect(f, a);
  assert.deepEqual(run.read(), before);
  assert.deepEqual(inventory(root), current);
  assert.equal(f.run('promote').code, 1);
  if (mode === 'shared') {
    reviewAndValidate(f, 2);
    assert.equal(f.wave('resume').nextAction, 'promote');
  }
  const file = join(root, 'filtro.mjs');
  put(file, original);
  const outcomes = {};
  function observe(label) {
    const state = run.read();
    const r = collect(f, a);
    outcomes[label] = [r.code, r.body?.status, r.body?.error];
    assert.deepEqual(run.read(), state);
  }
  observe('conteúdo');
  assert.equal(f.run('promote').code, 1);
  assert.ok(!f.state().delivery);
  put(file, extended);
  fs.renameSync(file, join(f.dir, 'preservado'));
  put(file, extended);
  observe('identidade');
  fs.unlinkSync(file);
  fs.renameSync(join(f.dir, 'preservado'), file);
  const journal = before.value.journal;
  const [left, right] = journal.filter(r => r.file === 'filtro.mjs' && r.root === root);
  assert.equal(left.assignmentId, a.assignmentId);
  assert.equal(left.output.id, right.original.id);
  assert.equal(left.after, right.before);
  const archived = product(f, left.name + '.data');
  assert.equal(read(archived), green);
  put(archived, original);
  observe('cópia');
  put(archived, green);
  function publish(rows) {
    const { value, version } = run.read();
    run.save({ ...value, journal: rows }, version);
  }
  publish([...journal.filter(r => r.batch !== left.batch), ...journal.filter(r => r.batch === left.batch)]);
  observe('ordem');
  publish(journal.map(r => r === left ? { ...r, output: { ...r.output, id: left.original.id } } : r));
  observe('elo');
  publish(journal.map(r => r === left ? { ...r, after: right.after, output: { ...r.output, hash: right.after } } : r));
  observe('hash');
  publish(journal.filter(r => r.batch !== left.batch));
  observe('lacuna');
  f.mock.replies[a.assignmentId].evidence += ' divergente';
  for (let i = 0; i < 2; i++) {
    const r = collect(f, a);
    assert.deepEqual([r.code, r.body?.status, r.body?.error], [1, 'invalid', inconclusive]);
    const [saved] = phase(f, 'GREEN');
    assert.equal(saved.resultDigest, a.resultDigest);
    assert.ok(saved.conflictDigest && saved.executionProof.invalidated && !saved.valid);
  }
  assert.equal(f.run('promote').code, 1);
  assert.ok(!f.state().delivery);
  assert.equal(f.starts().length, mode === 'shared' ? 9 : 6);
  if (mode === 'shared') assert.ok(phase(f, 'validate')[0].stale);
  if (mode === 'worktree') assert.deepEqual(inventory(f.root), baseline);
  return { first, replay, outcomes };
}

// A CLI da fixture é síncrona. Executar as duas integrações independentes
// em paralelo com os ensaios curtos, cada uma em seu próprio alvo descartável.
if (isMainThread) {
  describe('Q133 A', { concurrency: true }, () => {
    for (const mode of ['worktree', 'shared']) {
      test('V11-AC21/22 · GREEN histórico de A após C na mesma fonte / ' + mode, async () => {
        // No Windows, só a thread principal resolve Path e PATH sem distinguir caixa.
        const env = { ...process.env };
        if (process.platform === 'win32') {
          delete env.Path;
          env.PATH = process.env.PATH;
        }
        const worker = new Worker(new URL(import.meta.url), { workerData: mode, env });
        let result;
        worker.once('message', value => { result = value; });
        const [code] = await once(worker, 'exit');
        assert.equal(code, 0);
        const { first, replay, outcomes } = result;
        assert.deepEqual({ replay, outcomes }, { replay: first, outcomes: Object.fromEntries(
          ['conteúdo', 'identidade', 'cópia', 'ordem', 'elo', 'hash', 'lacuna']
            .map(label => [label, [1, 'completed', inconclusive]])) });
      });
    }
    describe('Sessões', { concurrency: false }, sessionTests);
    describe('Checkpoint', { concurrency: false }, checkpointTests);
    describe('Propostas', { concurrency: false }, proposalTests);
  });
} else {
  const cleanup = [];
  try {
    const f = fixture({ after: fn => cleanup.push(fn) }, 2);
    parentPort.postMessage(history(f, workerData));
  } finally {
    for (const fn of cleanup.reverse()) await fn();
  }
}
