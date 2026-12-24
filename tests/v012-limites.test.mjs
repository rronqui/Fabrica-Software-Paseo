import assert from 'node:assert/strict';
import { mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { openRun } from '../core/store.mjs';
import { reopen } from './v011-authorization.test.mjs';
import { fixture, project, put } from './v011-config.test.mjs';
import { accept, assertion, green, phase, propose } from './v011-integration.test.mjs';

const snapshot = f => openRun(f.root, f.runId).read();
const configure = f => put(f.configFile, { ...f.config, autonomy: 'recover' });

function success({ code, body }, action) {
  assert.deepEqual([code, body.action, body.status, body.error], [0, action, 'ok', null]);
  return body.result;
}

// Carregar o dublê antes da CLI no processo separado da fixture offline.
function launch(f, setup) {
  put(join(f.dir, 'bin/factory.mjs'), setup + '\nawait import("' +
    new URL('../bin/factory.mjs', import.meta.url).href + '");');
  f.mock.dist = f.dir;
  try { return f.run('resume'); }
  finally { delete f.mock.dist; }
}

function drive(f, mode) {
  return launch(f, 'import { simulate } from "' + new URL('./v012-conducao.test.mjs', import.meta.url).href +
    '"; simulate("' + mode + '");');
}

// O transporte demora 20 s na segunda listagem. Na última, ou a lista vem
// vazia e a espera consome o saldo, ou o vínculo chega exatamente no teto.
function clock(cp, fs, timers, custom, sync, late) {
  const { trace } = JSON.parse(fs.readFileSync('offline.json'));
  const record = event => fs.appendFileSync(trace, JSON.stringify(event) + '\n');
  let elapsed = 0, polls = 0;
  Object.defineProperty(performance, 'now', { value: () => elapsed });
  process.hrtime.bigint = () => BigInt(elapsed) * 1000000n;
  timers.setTimeout = async ms => {
    elapsed += ms;
    record({ op: 'despertar', elapsed });
  };
  const execute = cp.execFile[custom];
  cp.execFile[custom] = async (file, args, options) => {
    const command = args[args.indexOf('--json') + 1];
    record({ op: 'consulta', command, elapsed, timeout: options.timeout });
    if (elapsed >= 120000) throw Error('resposta perdida');
    const response = await execute(file, args, options);
    if (command !== 'ls') return response;
    if (++polls === 2) elapsed += 20000;
    if (late && elapsed === 110000) {
      elapsed += 10000;
      return response;
    }
    return { ...response, stdout: '[]' };
  };
  sync();
}

function uncertain(t, late) {
  const f = fixture(t);
  configure(f);
  f.begin();
  f.wave('next');
  const [original] = f.state().jobs;
  const result = success(launch(f, [
    "import cp from 'node:child_process'; import fs from 'node:fs';",
    "import timers from 'node:timers/promises'; import { promisify } from 'node:util';",
    "import { syncBuiltinESMExports } from 'node:module';",
    '(' + clock.toString() + ')(cp, fs, timers, promisify.custom, syncBuiltinESMExports, ' + late + ');',
  ].join('\n')), 'resume');
  assert.deepEqual([result.runId, result.status, result.reason, result.nextAction],
    [f.runId, 'waiting_execution', 'EXECUTION_UNCERTAIN', 'resume']);
  const [job] = f.state().jobs;
  assert.deepEqual([job.assignmentId, job.correlation, job.executionId, f.wave().occupied, result.remaining, f.starts().length],
    [original.assignmentId, original.correlation, original.executionId, 1, 19, 1]);
  assert.ok(result.pending.some(p => p.kind === 'attempt' && p.id === original.assignmentId));
  const calls = f.calls();
  const queries = calls.filter(c => c.op === 'consulta');
  return {
    polls: queries.filter(c => c.command === 'ls').map(c => c.elapsed),
    lastWake: calls.findLast(c => c.op === 'despertar')?.elapsed,
    expired: queries.filter(c => c.elapsed >= 120000).map(c => c.command),
    overBudget: queries.some(c => c.elapsed === 110000 && !(c.timeout > 0 && c.timeout <= 10000)),
  };
}

test('O prazo contínuo de incerteza impede outra coleta após o limite', t => {
  const polls = [0, 1000, 23000, 27000, 35000, 50000, 65000, 80000, 95000, 110000];
  const expected = { polls, expired: [], overBudget: false };
  assert.deepEqual([uncertain(t, false), uncertain(t, true)],
    [{ ...expected, lastWake: 120000 }, { ...expected, lastWake: 110000 }]);
});

function refusal({ code, body }, reason) {
  const { result } = body;
  assert.deepEqual([code, body.action, body.status, body.error, result.status, result.reason],
    [1, 'resume', 'blocked', reason, 'blocked', reason]);
  assert.ok(result.owner && result.nextAction);
}

test('A falha terminal recusa a condução sem confundir a consulta com a execução', t => {
  const f = fixture(t);
  configure(f);
  f.begin();
  f.wave('next');
  const active = success(f.run('report'), 'report');
  assert.deepEqual([active.status, active.nextAction], ['waiting_execution', 'wave resume']);
  const cancelled = drive(f, 'cancelar');
  assert.deepEqual([cancelled.code, cancelled.body.result.status], [130, 'interrupted']);
  f.mock.dist = project;
  assert.equal(success(f.run('report'), 'report').status, 'interrupted');
  delete f.mock.dist;

  for (const attempt of [1, 2, 3]) {
    const job = phase(f, 'RED').at(-1);
    assert.equal(job.executionAttempt, attempt);
    f.reply(job, 'BLOCKED');
    if (attempt < 3) {
      assert.equal(f.wave('resume').nextAction, 'request');
      assert.equal(f.run('request', 'RED', 'slice', 'Rever o teste').code, 0);
    }
  }
  // O próprio condutor coleta a resposta da última tentativa.
  f.mock.dist = project;
  const stopped = f.run('resume');
  const tip = snapshot(f);
  assert.ok(tip.value.finished && tip.value.metrics.terminalFailure);
  const report = success(f.run('report'), 'report');
  assert.deepEqual([report.generation, report.status, report.window.finished],
    [tip.version, 'blocked', tip.value.finished]);
  const again = f.run('resume');
  assert.equal(snapshot(f).version, tip.version);
  assert.equal(f.starts().length, 3);
  for (const call of [stopped, again]) refusal(call, 'ROUTING_DISPATCH_LIMIT');
});

function transfer(t) {
  const f = fixture(t);
  mkdirSync(join(f.root, '.git'));
  f.config.parallelism.workspace = 'worktree';
  configure(f);
  f.begin();
  Object.assign(f.mock, { git: true, gitExe: join(f.dir, 'git-offline'), sources: f.plan.sources });
  const advance = () => success(reopen(f, () => drive(f, 'normal')), 'resume');
  const red = advance();
  assert.equal(red.nextAction, 'accept');
  reopen(f, () => accept(f, red.slices));
  assert.equal(advance().nextAction, 'promote');

  const copy = join(f.runDir, 'base/filtro.mjs'), held = join(f.dir, 'original.mjs');
  assert.equal(reopen(f, () => f.run('promote'), null, { destination: { copy, held } }).code, 1);
  renameSync(held, copy);
  const before = snapshot(f);
  const pause = success(reopen(f, () => f.run('resume')), 'resume');
  assert.deepEqual([pause.status, pause.nextAction], ['waiting_decision', 'wave resume']);
  const report = success(reopen(f, () => f.run('report')), 'report');
  assert.deepEqual([report.generation, report.phase, report.nextAction], [before.version, 'promotion', 'wave resume']);
  assert.ok(report.pending.some(p => p.kind === 'file') && !report.pending.some(p => p.kind === 'attempt'));
  assert.equal(snapshot(f).version, before.version);
  assert.ok(!f.state().delivery);
  return report.status;
}

test('O relatório distingue conflito sem restauração de transferência que aguarda decisão', t => {
  const pending = transfer(t);
  const f = fixture(t, 2);
  configure(f);
  f.begin();
  f.wave('next');
  // Em shared, filtro é provado antes de aplicar ordem. Só o TAP conjunto
  // detecta que a segunda mudança quebra a compatibilidade da primeira.
  for (const j of phase(f, 'RED')) {
    const extra = j.sliceId === 'filtro' ?
      "\nimport { value as other } from './ordem.mjs';\ntest('compatibilidade', () => assert.equal(other, 0));" : '';
    propose(f, j, assertion(f, j.sliceId) + extra);
  }
  accept(f, f.wave('resume').slices.slice(0, 2));
  f.wave('next');
  for (const j of phase(f, 'GREEN')) propose(f, j, green);
  f.wave('resume', 'INTEGRATION_CONFLICT');
  const tip = snapshot(f);
  const { jobs, waves, finished } = tip.value;
  assert.ok(finished && waves[0].conflict && jobs.length === 4);
  assert.ok(jobs.every(j => j.valid && !j.diagnostic));
  assert.deepEqual(phase(f, 'GREEN').map(j => j.proof.exitCode), [0, 0]);

  f.mock.dist = project;
  const stopped = f.run('resume');
  const calls = f.calls().length;
  const report = success(f.run('report'), 'report');
  assert.deepEqual([report.generation, report.status, report.window.finished], [tip.version, 'blocked', finished]);
  const metadata = { from: report.window.started, to: report.window.cutoff, target: 'demo',
    source: 'motor', observer: 'equipe', runId: 'ensaio01' };
  const exported = f.run('report', '--f9', put(join(f.dir, 'metadados.json'), metadata));
  assert.equal(exported.code, 0);
  const balance = f.cli('balance', put(join(f.dir, 'balanco.json'), exported.body));
  assert.equal(balance.code, 0);
  assert.equal(f.calls().length, calls);
  assert.equal(snapshot(f).version, tip.version);
  const { recoveryMs } = report.metrics;
  const [incident] = report.incidents;
  assert.deepEqual({ pending, incidents: report.incidents.length, coverage: recoveryMs.coverage,
    value: recoveryMs.value, restored: incident?.restored, exported: exported.body.records[0].incident,
    balance: balance.body.drills[0].recoveryMs },
  { pending: 'waiting_decision', incidents: 1, coverage: 'pending', value: null, restored: null,
    exported: { failed: incident?.failed, restored: null }, balance: 'PENDING' });
  assert.ok([finished, tip.value.transition.at].includes(incident.failed));
  assert.ok(!incident.assignmentId && !incident.sliceId);
  assert.deepEqual(report.rework, []);
  refusal(stopped, 'INTEGRATION_CONFLICT');
});
