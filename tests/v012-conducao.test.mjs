import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import timers from 'node:timers';
import promises from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Paseo } from '../adapters/paseo.mjs';
import { inventory, openRun } from '../core/store.mjs';
import { gateNames } from '../core/validation.mjs';
import { preload, reopen } from './v011-authorization.test.mjs';
import { fixture, hash, project, put, read } from './v011-config.test.mjs';
import { accept, assertion, green, original, phase, propose } from './v011-integration.test.mjs';

// O lançador temporário importa apenas o dublê. O arquivo principal registra os três critérios.
const main = resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const configure = (f, autonomy) => put(f.configFile, { ...f.config, autonomy });
const snapshot = f => openRun(f.root, f.runId).read();
const marker = 'marcador-privado';

function success({ code, body }, action) {
  assert.deepEqual([code, body?.action, body?.status, body?.error], [0, action, 'ok', null]);
  assert.equal(body.version, 1);
  assert.ok(Array.isArray(body.warnings));
  assert.ok(!JSON.stringify(body).includes(marker));
  return body.result;
}

function decision(result, action) {
  assert.deepEqual([result.status, result.nextAction], ['waiting_decision', action]);
  assert.ok(result.reason && result.owner && result.coverage);
}

// No filho da fixture offline, só o relógio e as respostas das sessões são simulados.
// A CLI, a exclusão, as provas TAP e o diário operam nos arquivos do alvo descartável.
export function simulate(mode) {
  const { root, sessions, trace } = JSON.parse(read('offline.json'));
  const plan = JSON.parse(read('plan.json'));
  const run = openRun(root, plan.runId);
  const runDir = join(root, '.factory/runs', plan.runId);
  const starts = () => read(sessions).trim().split('\n').map(line => JSON.parse(line)).filter(s => s.labels);
  const record = event => fs.appendFileSync(trace, JSON.stringify(event) + '\n');
  let elapsed = 0, polls = 0;
  Object.defineProperty(performance, 'now', { value: () => elapsed });
  process.hrtime.bigint = () => BigInt(elapsed) * 1000000n;
  function tick(ms) {
    record({ op: 'espera', ms, locked: fs.existsSync(join(dirname(runDir), '.integrator')) });
    elapsed += ms;
    // Simular um despertar tardio após medir a progressão até o intervalo estável.
    if (mode === 'mista' && elapsed >= 30000 && elapsed < 1200000) elapsed = 1200000;
    if (mode === 'cancelar') process.emit('SIGINT');
  }
  promises.setTimeout = async (ms, value) => { tick(ms); return value; };
  globalThis.setTimeout = timers.setTimeout = (fn, ms, ...args) =>
    setImmediate(() => { tick(ms); fn(...args); });
  syncBuiltinESMExports();

  const { find, inspect } = Paseo.prototype;
  Paseo.prototype.find = async function (query) {
    if (mode === 'incerta') {
      if (++polls % 3 === 1) return null;
      if (polls % 3 === 2) throw Error('Resposta perdida');
    }
    return find.call(this, query);
  };
  const answers = new Map();
  Paseo.prototype.inspect = async function (id, cwd) {
    const info = await inspect.call(this, id, cwd);
    if (mode === 'incerta') return { ...info, state: 'unknown' };
    if (mode === 'cancelar') return info;
    if (!answers.has(id)) {
      const { labels } = starts().find(row => row.id === id);
      const job = run.read().value.jobs.find(j => j.assignmentId === labels.assignment);
      const { assignmentId: assignment, revision, phase, sliceId } = job;
      if (mode === 'mista' && phase === 'GREEN' && elapsed <= 1200000) {
        record({ op: 'amostra', sliceId, elapsed });
        return { ...info, state: sliceId === 'filtro' ? 'active' : 'unknown' };
      }
      const reply = (_, status, fields) => answers.set(id, { assignment, revision, status, evidence: marker, ...fields });
      if (phase === 'REVIEW') reply(job, 'PASS', { findings: [] });
      else if (phase === 'VALIDATE') {
        const gates = Object.fromEntries(gateNames.map(k => [k, { status: 'PASS', evidence: 'Controle ' + k }]));
        reply(job, 'PASS', { gates, findings: [] });
      } else {
        const f = { root, runDir, plan, starts, reply };
        const bytes = phase === 'RED' ? assertion(f, sliceId) : green;
        if (job.proposalDir) propose(f, job, bytes);
        else {
          put(join(cwd, job.writes[0]), bytes);
          reply(job, phase);
        }
      }
    }
    return { ...info, state: 'completed', text: JSON.stringify(answers.get(id)) };
  };
}

function drive(f, mode, action = 'resume') {
  put(join(f.dir, 'bin/factory.mjs'), 'import { simulate } from "' + import.meta.url + '";\n' +
    'simulate(' + JSON.stringify(mode) + ');\nawait import("' + new URL('../bin/factory.mjs', import.meta.url).href + '");');
  if (f.mock.git) {
    f.env.NODE_OPTIONS = preload;
    f.mock.bound = f.state().trees.map(t => t.cwd);
  }
  f.mock.dist = f.dir;
  try { return f.cli(action, f.root, action === 'run' ? f.planFile : f.runId); }
  finally { delete f.mock.dist; delete f.env.NODE_OPTIONS; }
}

if (main) test('Run e resume preservam decisões obrigatórias e a entrega local verificável', t => {
  const f = fixture(t);
  const start = () => f.cli('run', f.root, f.planFile);
  const opened = success(start(), 'run');
  assert.deepEqual([opened.runId, opened.generation, opened.nextAction, opened.remaining],
    [f.runId, 1, 'wave next', 20]);
  const first = snapshot(f);
  configure(f, 'recover');
  assert.equal(success(f.run('resume'), 'resume').generation, 1);
  assert.match(JSON.stringify(start().body), /resume/i);
  assert.deepEqual(snapshot(f), first);
  assert.deepEqual(f.calls(), []);
  assert.equal(f.run('resume', 'extra').code, 1);
  assert.equal(f.cli('run', f.root, f.planFile, 'extra').code, 1);

  const g = fixture(t);
  const legacy = { ...g.plan, routing: { version: 1 }, capacity: 1, limit: 5, allowedProviders: ['provedor-a'] };
  put(join(dirname(g.configFile), 'routing.json'), { version: 1, targets: g.config.targets });
  for (const plan of [legacy, '{"runId":"outro",' + JSON.stringify(g.plan).slice(1)]) {
    assert.equal(g.cli('run', g.root, put(g.planFile, plan)).code, 1);
    assert.ok(!fs.existsSync(g.runDir));
    assert.ok(!fs.existsSync(join(g.root, '.factory/runs/outro')));
  }
  assert.equal(g.run('begin', put(g.planFile, legacy)).code, 0);
  assert.equal(g.run('resume').body.error, 'ROUTING_RUN_INELIGIBLE');
  assert.deepEqual(g.calls(), []);
  const veto = fixture(t);
  configure(veto, 'advance');
  veto.mock.revokeOnIntent = { ...veto.config, autonomy: 'manual' };
  const restricted = drive(veto, 'normal', 'run');
  delete veto.mock.revokeOnIntent;
  assert.equal(restricted.body.result.remaining, 19);
  assert.equal(veto.calls().filter(c => c.op === 'revoke').length, 1);
  assert.deepEqual([veto.state().jobs.length, veto.starts().length, veto.wave().remaining], [1, 0, 19]);
  transfer(t);
});

function transfer(t) {
  const f = fixture(t);
  fs.mkdirSync(join(f.root, '.git'));
  const other = { ...f.plan, runId: 'anterior' };
  assert.equal(f.cli('begin', f.root, other.runId, put(join(f.dir, 'anterior.json'), other)).code, 0);
  const prior = success(f.cli('report', f.root, other.runId), 'report');
  const question = 'Manter o filtro?';
  f.plan.demand.questions = [question];
  f.config.parallelism.workspace = 'worktree';
  configure(f, 'recover');
  decision(success(f.cli('run', f.root, put(f.planFile, f.plan)), 'run'), 'answer');
  decision(success(f.run('resume'), 'resume'), 'answer');
  assert.deepEqual(f.calls(), []);
  assert.equal(f.run('answer', put(join(f.dir, 'resposta.json'), [{ question, answer: 'Sim' }])).code, 0);

  // O backend já usado nas provas de autorização não invoca o Git real.
  Object.assign(f.mock, { git: true, gitExe: join(f.dir, 'git-offline'), sources: f.plan.sources });
  decision(success(drive(f, 'normal'), 'resume'), 'accept');
  const [row] = f.wave().slices;
  const stale = { assignmentId: row.assignmentId, proofDigest: hash('antigo'), reviewer: 'leitor', reason: 'Conferido' };
  assert.equal(reopen(f, () => f.run('accept', 'RED', row.id, put(join(f.dir, 'antiga.json'), stale))).code, 1);
  decision(success(reopen(f, () => f.run('resume')), 'resume'), 'accept');
  assert.equal(f.starts().length, 1);
  reopen(f, () => accept(f, [row]));
  decision(success(drive(f, 'normal'), 'resume'), 'promote');
  assert.deepEqual(f.state().jobs.map(j => j.routingKey).sort(),
    ['GREEN', 'RED', 'review-requirements', 'review-technical', 'validate']);
  assert.ok(!f.state().delivery);

  const copy = join(f.runDir, 'base/filtro.mjs'), held = join(f.dir, 'original.mjs');
  assert.equal(reopen(f, () => f.run('promote'), null, { destination: { copy, held } }).code, 1);
  fs.renameSync(held, copy);
  const pending = f.state();
  assert.ok(pending.pending.some(p => p.kind === 'file'));
  const pause = reopen(f, () => f.run('resume'));
  assert.equal(pause.body.result.nextAction, 'wave resume');
  assert.deepEqual(f.state().journal, pending.journal);
  assert.deepEqual(f.state().pending, pending.pending);
  assert.ok(!f.state().delivery);
  reopen(f, () => f.wave('resume'));
  const revision = inventory(f.root).digest;
  assert.equal(f.state().delivery.revision, revision);
  assert.equal(phase(f, 'validate')[0].revision, revision);
  assert.deepEqual(success(reopen(f, () => f.cli('report', f.root, other.runId)), 'report'), prior);
  followUp(f, revision);
}

function followUp(f, revision) {
  const evidence = [{ path: 'filtro.mjs', sha256: hash(green) }];
  const proposal = { id: 'P-1', target: 'product', priority: 'low', evidence,
    action: 'Documentar o filtro', success_criterion: 'Exemplo conferido' };
  const retro = { caller: 'tdd', reason: 'Revisar o produto', requested: true, opt_out: false,
    first_pilot: false, significant_failure: false, significant_rework: false, user_unblock: false, evidence,
    analysis: { status: 'COMPLETE', run_id: f.runId, delivery_revision: revision, sources: evidence,
      proposals: [proposal], findings: [], limitations: [], next_action: 'Examinar a proposta' } };
  assert.equal(reopen(f, () => f.run('retro', put(join(f.dir, 'retro.json'), retro))).code, 0);
  const before = snapshot(f);
  for (let i = 0; i < 2; i++) {
    const result = success(reopen(f, () => f.run('resume')), 'resume');
    assert.equal(result.status, 'delivered');
    const output = JSON.stringify(result);
    assert.ok(output.includes(revision));
    assert.match(output, /ship/i);
    assert.match(output, /"P-1"[^{}]*"nextAction"|"nextAction"[^{}]*"P-1"/);
  }
  assert.deepEqual(snapshot(f), before);
  assert.equal(f.starts().length, 5);
  assert.equal(success(reopen(f, () => f.run('report')), 'report').window.finished, before.value.finished);
  put(join(f.root, 'filtro.mjs'), 'edição externa');
  assert.equal(reopen(f, () => f.run('resume')).code, 1);
}

if (main) test('A espera acompanha atividade longa e limita somente incerteza sem reenvio', t => {
  const f = fixture(t, 2);
  for (const slice of f.plan.slices.slice(0, 2)) slice.resources = ['indice'];
  configure(f, 'recover');
  f.begin();
  f.mock.lost = true;
  f.wave('next', 'ROUTING_START_UNCONFIRMED');
  delete f.mock.lost;
  const [sent] = f.starts();
  const waiting = drive(f, 'incerta');
  assert.equal(waiting.body?.result?.status, 'waiting_execution');
  const result = success(waiting, 'resume');
  assert.equal(result.runId, f.runId);
  assert.ok(result.reason && result.pending.length);
  assert.match(result.nextAction, /resume/);
  const delays = f.calls().filter(c => c.op === 'espera');
  assert.ok(delays.every(c => !c.locked && c.ms > 0 && c.ms <= 15000));
  assert.equal(delays.reduce((total, c) => total + c.ms, 0), 120000);
  assert.deepEqual([f.wave().occupied, result.remaining, f.starts().length], [1, 19, 1]);
  const stopped = drive(f, 'cancelar');
  assert.deepEqual([stopped.code, stopped.body.result.status, stopped.body.result.runId],
    [130, 'interrupted', f.runId]);
  assert.equal(success(f.run('report'), 'report').status, 'interrupted');
  const [job] = f.state().jobs;
  assert.deepEqual([job.correlation, job.executionId, f.starts().length, f.wave().occupied],
    [sent.labels.correlation, sent.id, 1, 1]);
  decision(success(drive(f, 'normal'), 'resume'), 'accept');
  assert.equal(f.starts().length, 1);
  assert.deepEqual(f.state().waves[0].ids, ['filtro']);
  mixedWave(t);
});

function mixedWave(t) {
  const f = fixture(t, 2);
  configure(f, 'advance');
  Object.assign(f.plan.slices[2], { dependsOn: ['filtro'], reads: ['filtro.mjs'] });
  put(f.planFile, f.plan);
  f.env.FABRICA_PROGRESS = JSON.stringify({ root: f.root, runId: 'outra', title: marker, ticket: 'T01' });
  const started = drive(f, 'normal', 'run');
  decision(success(started, 'run'), 'accept');
  assert.ok(started.body.warnings.length, 'avisar sobre destino incompatível');
  delete f.env.FABRICA_PROGRESS;
  const rows = f.wave().slices;
  assert.deepEqual(rows.map(r => r.state), ['redReview', 'redReview', 'waiting']);
  accept(f, rows.slice(0, 2));
  const start = f.calls().length;
  decision(success(drive(f, 'mista'), 'resume'), 'accept');
  const calls = f.calls().slice(start);
  const delays = calls.filter(c => c.op === 'espera');
  assert.deepEqual(delays.slice(0, 6).map(c => c.ms), [1000, 2000, 4000, 8000, 15000, 15000]);
  assert.ok(delays.every(c => !c.locked));
  for (const id of ['filtro', 'ordem']) {
    assert.ok(calls.some(c => c.op === 'amostra' && c.sliceId === id && c.elapsed >= 1200000));
  }
  const { jobs, waves, slices } = f.state();
  assert.deepEqual(slices.map(s => s.state), ['integrated', 'integrated', 'redReview']);
  assert.deepEqual(waves.map(w => w.ids), [['filtro', 'ordem'], ['resumo']]);
  assert.equal(jobs[4].revision, waves[0].proof.revision);
  const reference = join(f.dir, 'referencia');
  for (const slice of f.plan.slices.slice(0, 2)) {
    put(join(reference, slice.tests[0]), assertion(f, slice.id));
    put(join(reference, slice.sources[0]), green);
  }
  put(join(reference, 'resumo.mjs'), original);
  const expected = inventory(reference);
  assert.equal(waves[0].proof.revision, expected.digest);
  assert.deepEqual(waves[0].proof.tests, Object.fromEntries(f.plan.slices.slice(0, 2)
    .map(({ tests: [file] }) => [file, expected.files[file]])));
  assert.ok(jobs.slice(2, 4).every(j => j.valid && j.proof.exitCode === 0));
  assert.deepEqual([f.starts().length, jobs.length, f.wave().remaining], [5, 5, 15]);
}

if (main) test('O relatório pela CLI respeita o corte confirmado e exporta F9 sem acionar sessões', t => {
  const f = fixture(t);
  configure(f, 'recover');
  f.begin();
  f.wave('next');
  const [job] = f.state().jobs;
  f.reply(job, 'BLOCKED', { evidence: marker });
  f.wave('resume');
  const tip = snapshot(f);
  const calls = f.calls();
  const report = f.run('report');
  assert.equal(report.body?.result?.generation, tip.version);
  const result = success(report, 'report');
  assert.deepEqual([result.runId, result.status, result.nextAction, result.window.cutoff,
    result.window.finished, result.metrics.localMs.value], [f.runId, 'blocked', 'request', tip.value.transition.at, null, null]);
  assert.equal(result.metrics.recoveryMs.coverage, 'pending');
  assert.deepEqual(f.calls(), calls);
  assert.deepEqual(snapshot(f), tip);

  // A revogação entre intenção e envio deixa a reentrada cobrada e ainda sem sessão.
  f.mock.revokeOnIntent = { ...f.config, autonomy: 'recover',
    restrictions: { ...f.config.restrictions, allowedTargets: ['alto'] } };
  assert.equal(f.run('request', 'RED', 'slice', marker).code, 1);
  delete f.mock.revokeOnIntent;
  const absent = phase(f, 'RED').at(-1);
  assert.equal(absent.absenceProof.kind, 'not-invoked');
  assert.equal(absent.reentryId, job.assignmentId);
  configure(f, 'advance');
  const paused = f.run('resume');
  assert.equal(paused.body.result.remaining, 18);
  assert.ok(paused.body.result.owner && paused.body.result.reason && paused.body.result.nextAction);
  assert.equal(f.starts().length, 1);
  assert.equal(f.state().jobs.length, 2);
  configure(f, 'recover');
  decision(success(drive(f, 'normal'), 'resume'), 'accept');
  const retry = phase(f, 'RED').at(-1);
  assert.deepEqual([retry.previousAssignmentId, retry.reentryId, f.starts().length, f.wave().remaining],
    [absent.assignmentId, absent.reentryId, 2, 17]);
  assert.ok(retry.retryReason.diagnostic);
  exportReport(f);
});

function exportReport(f) {
  const before = snapshot(f), calls = f.calls();
  const report = f.run('report');
  const result = success(report, 'report');
  assert.equal(result.generation, before.version);
  const metadata = { from: result.window.started, to: result.window.cutoff, target: 'demo',
    source: 'motor', observer: 'equipe', runId: 'ensaio01' };
  const exportData = data => f.run('report', '--f9', put(join(f.dir, 'metadados.json'), data));
  const exported = exportData(metadata);
  assert.equal(exported.code, 0);
  const { body } = exported;
  assert.deepEqual(Object.keys(body).sort(), ['from', 'records', 'to']);
  assert.equal(body.records.length, 1);
  const [record] = body.records;
  assert.deepEqual([record.summary.runId, record.kind, record.summary.finished], ['ensaio01', 'drill', null]);
  assert.equal(record.summary.metrics.rework.length, 1);
  assert.equal(record.summary.metrics.rework[0].reason, null);
  assert.doesNotMatch(JSON.stringify(body), /marcador-privado|[a-f0-9]{64}|SliceRED|filtro\.mjs/);
  const balance = f.cli('balance', put(join(f.dir, 'balanco.json'), body));
  assert.equal(balance.code, 0);
  assert.equal(balance.body.drills[0].rework, null);
  f.mock.dist = project;
  assert.deepEqual(f.run('report'), report);
  assert.deepEqual(exportData(metadata), exported);
  delete f.mock.dist;
  for (const invalid of [{ ...metadata, kind: 'real' }, { ...metadata, observer: '../fora' },
    '{"target":"outro",' + JSON.stringify(metadata).slice(1)]) {
    const refusal = exportData(invalid);
    assert.deepEqual([refusal.code, refusal.body.status, refusal.body.records], [1, 'blocked', undefined]);
  }
  assert.equal(f.run('report', '--f9').code, 1);
  assert.deepEqual(f.calls(), calls);
  assert.deepEqual(snapshot(f), before);
  const first = join(f.runDir, 'checkpoints/1/checkpoint.json');
  put(first, { ...JSON.parse(read(first)), checksum: hash('inválido') });
  assert.equal(f.run('report').code, 1);
}
