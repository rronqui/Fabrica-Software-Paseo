import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { openRun } from '../core/store.mjs';
import { view } from '../core/factory-wave.mjs';
import * as projection from '../core/progress-projection.mjs';
import * as reports from '../core/factory-report.mjs';
import { fixture } from './v011-config.test.mjs';
import { green, propose, reviewAndValidate, sharedGreen } from './v011-integration.test.mjs';

const url = new URL('../adapters/progress.mjs', import.meta.url);
const { progressDestination } = existsSync(url) ? await import(url.href) : {};
const at = seconds => new Date(Date.UTC(2026, 11, 1, 0, 0, seconds)).toISOString();
const marker = 'marcador-privado';
const binding = ({ root, runId }) => ({ root, runId, title: 'Revisão local', ticket: 'T01' });

function project(snapshot, estimate, run = { confirm(n) { assert.equal(n, snapshot.version); } }) {
  const current = view(snapshot);
  const summary = projection.confirmedSummary(run, snapshot);
  return projection.factoryProjection?.(snapshot, summary, current, estimate);
}

// Só o transporte é simulado. O adaptador interpreta a saída e monta os argumentos.
function panel(target, windows = false) {
  const header = windows ? [
    'Worktree: ' + target.root,
    'Question mode: Work around, set by the user in Paseo\'s Settings. For each question, do what "question ask" prints.',
    '', target.title, '0 of 1 ticket done', 'Last updated Dec 24, 12:30 PM (just now)',
    '0% of estimated work done, 0m of 3m', '', 'Tickets', '  T01  Working  3m  Conferência do detalhe'
  ].join('\n') : 'Worktree: ' + target.root + '\n' + target.title + '\nT01  Working, Ensaio';
  const p = { calls: [], writes: [], visible: 'inicial', header };
  async function execute(file, args, options) {
    p.calls.push({ file, args, options });
    if (args[0] === 'show') {
      if (p.offline) throw Error(marker);
      const detail = windows ? '      Progress: ' + p.visible + ', reported just now' : '  Progress: ' + p.visible;
      return { stdout: p.header + '\n' + detail + '\n' };
    }
    p.entered?.resolve();
    await p.delay;
    p.writes.push(args);
    p.visible = args[4];
    if (p.lost) throw Error(marker);
    return { stdout: '' };
  }
  p.execute = execute;
  p.connect = () => progressDestination?.(target, execute);
  return p;
}

function wave({ root, runId }, version, second = 'unknown') {
  const graph = ['A', 'B', 'C'].map(id => ({ id, dependsOn: id === 'C' ? ['A'] : [] }));
  const jobs = ['A', 'B'].map((sliceId, i) => ({ sliceId, assignmentId: 'job' + i,
    routingKey: 'GREEN', phase: 'GREEN', state: i ? second : 'active', prompt: marker,
    retryReason: { reason: marker }, result: { evidence: marker } }));
  const transition = { generation: version, at: at(version), facts: [] };
  return { version, value: { root, runId, transition, phase: 'implementation', jobs, pending: [], limit: 10,
    alignment: { status: 'READY', goal: marker }, scheduler: { capacity: 2, ceiling: 3 },
    slices: graph.map(({ id }) => ({ id, state: id === 'C' ? 'waiting' : 'green', reason: null })),
    routing: { version: 3, rule: 2, risk: 'high', graph, ceiling: 3, kind: 'real', dataClass: 'internal',
      parallelism: { workspace: 'shared' }, eligibility: graph.map(s => ({ assignment: 'GREEN', sliceId: s.id })) } } };
}

function forecast(snapshot) {
  const phase = { type: 'phase', phase: 'implementation', integrated: 0 };
  const row = (generation, time, ...facts) => ({ generation, at: at(time),
    facts: facts.map(f => ({ id: f.type + generation, at: at(time), source: 'local', ...f })) });
  const transitions = [row(1, 0, { type: 'open' }, phase), snapshot.value.transition];
  const read = () => {
    const report = reports.factoryReport(snapshot, transitions, view(snapshot));
    return [report, reports.exportF9(report, { from: at(0), to: at(60), target: 'demo',
      source: 'motor', observer: 'equipe', runId: 'ciclo' })];
  };
  const before = read();
  function cycle(seconds) {
    const history = [row(1, 0, { type: 'open' }, { ...phase, phase: 'preparation' }),
      row(2, 5, phase), row(3, 6, { ...phase, integrated: 1 }), row(4, 7, phase),
      row(5, 5 + seconds, { ...phase, phase: 'closed', integrated: 3 }, { type: 'finish' })];
    const transition = history.at(-1);
    const value = structuredClone(snapshot.value);
    Object.assign(value, { runId: 'r' + seconds, transition, phase: 'closed', jobs: [],
      finished: transition.at, delivery: { revision: 'a'.repeat(64) } });
    value.slices.forEach(s => { s.state = 'integrated'; });
    return { version: history.length, value, transitions: history };
  }
  const cycles = [40, 10, 30, 20].map(cycle);
  assert.ok(reports.estimateRemaining(snapshot, cycles) == null);
  const drill = cycle(60), other = cycle(70), partial = cycle(80), refuted = cycle(90), different = cycle(100);
  drill.value.routing.kind = 'drill';
  other.value.routing.parallelism.workspace = 'worktree';
  partial.value.transition.facts.pop();
  refuted.value.refutation = { reason: marker };
  for (const row of different.transitions.slice(1, 4)) row.facts[0].integrated = 1;
  cycles.push(structuredClone(cycles[0]), drill, other, partial, refuted, different);
  assert.ok(reports.estimateRemaining(snapshot, cycles) == null);
  cycles.push(cycle(50));
  const estimate = reports.estimateRemaining(snapshot, cycles);
  assert.deepEqual(estimate, { medianMs: 30000, minMs: 10000, maxMs: 50000, count: 5 });
  assert.deepEqual(read(), before);
  return estimate;
}

test('A projeção por fatia atualiza somente o destino confirmado e descarta duplicatas', async t => {
  const target = binding(fixture(t, 2));
  const snapshot = wave(target, 2);
  const first = project(snapshot);
  const p = panel(target), destination = p.connect();
  await destination?.upsert(first);
  assert.equal(p.writes.length, 1, 'o ticket confirmado deve receber a visão da onda');
  assert.deepEqual(p.calls.map(c => c.args), [['show'], ['ticket', 'update', 'T01', '--detail', p.visible]]);
  for (const { file, options } of p.calls) {
    assert.match(file, /paseo-progress$/);
    assert.equal(options.cwd, target.root);
    assert.ok(!options.shell && Number.isFinite(options.timeout) && options.timeout > 0);
  }
  assert.match(p.visible, /GREEN/i);
  assert.match(p.visible, /\bA\b.*(execu|ativ|active)/i);
  assert.match(p.visible, /\bB\b.*(reconcil|incert|uncertain)/i);
  assert.match(p.visible, /\bC\b.*\bA\b/);
  assert.match(p.visible, /2\s*\/\s*2/);
  assert.match(p.visible, /teto\D*3/i);
  assert.match(p.visible, /saldo\D*8/i);
  assert.doesNotMatch(p.visible, /estimativa/i);
  assert.ok(!p.visible.includes(marker) && !p.visible.includes(target.root) && !p.visible.includes(target.title));
  await destination.upsert(project(wave(target, 3)));
  await p.connect().upsert(first);
  assert.equal(p.writes.length, 1);

  const cli = panel(target, true);
  await cli.connect().upsert(first);
  assert.deepEqual(cli.writes, [['ticket', 'update', 'T01', '--detail', p.visible]]);
  await cli.connect().upsert(first);
  assert.deepEqual(cli.calls.map(c => c.args[0]), ['show', 'ticket', 'show'],
    'a reconexão deve reconhecer o detalhe apesar do horário da CLI');

  for (const header of [p.header.replace(target.root, target.root + '-outro'),
    p.header.replace(target.title, target.title + ' B'), p.header.replace('T01', 'T010'),
    p.header + '\nT01  Working, Outro']) {
    const wrong = panel(target);
    wrong.header = header;
    await wrong.connect().upsert(project(wave(target, 4, 'active')));
    assert.equal(wrong.writes.length, 0);
  }
  const foreign = panel({ ...target, runId: 'outra' });
  await foreign.connect().upsert(first);
  assert.equal(foreign.writes.length, 0);

  const estimate = forecast(snapshot);
  const next = project(wave(target, 4, 'active'), estimate);
  const latest = project(wave(target, 5, 'unknown'), estimate);
  const gate = Promise.withResolvers();
  p.entered = Promise.withResolvers();
  p.delay = gate.promise;
  const slow = destination.upsert(next);
  await Promise.race([slow, p.entered.promise]);
  assert.equal(p.calls.at(-1).args[0], 'ticket');
  p.delay = undefined;
  const fast = destination.upsert(latest);
  await new Promise(resolve => setImmediate(resolve));
  gate.resolve();
  await Promise.all([slow, fast]);
  assert.equal(p.writes.length, 3);
  assert.notEqual(p.writes[1][4], p.writes[2][4]);
  assert.match(p.visible, /\bB\b.*(reconcil|incert|uncertain)/i);
  assert.match(p.visible, /estimativa/i);
  assert.match(p.visible, /\b5\b/);
  await destination.upsert(next);
  assert.equal(p.writes.length, 3);
});

test('Falha do painel preserva os efeitos e a reconstrução da última visão confirmada', async t => {
  const f = fixture(t);
  const [job] = sharedGreen(f);
  const run = openRun(f.root, f.runId);
  const original = run.read();
  const p = panel(binding(f));
  p.offline = true;
  const current = project(original, undefined, run);
  const warning = await p.connect()?.upsert(current);
  p.offline = false;
  p.lost = true;
  const rebuilt = project(run.read(), undefined, run);
  const lost = await p.connect()?.upsert(rebuilt);
  assert.equal(p.writes.length, 1, 'a retomada deve reconstruir o detalhe após indisponibilidade');
  assert.deepEqual(rebuilt, current);
  assert.match(p.visible, /GREEN/i);
  assert.ok(warning != null && lost != null, 'avisar sobre falha e confirmação incerta');
  assert.ok(!JSON.stringify([warning, lost]).includes(marker));
  assert.equal(p.calls.filter(c => c.args[0] === 'show').length, 2);
  p.lost = false;
  await p.connect().upsert(project(run.read(), undefined, run));
  assert.equal(p.writes.length, 1, 'resposta perdida com detalhe já visível');
  assert.deepEqual(run.read(), original);

  function deliver(f, job) {
    propose(f, job, green);
    assert.equal(f.wave('resume').phase, 'review');
    reviewAndValidate(f, 2);
    assert.equal(f.wave('resume').nextAction, 'promote');
    assert.equal(f.run('promote').code, 0);
    const state = f.state();
    return [f.starts().length, state.jobs.map(j => j.routingKey), state.limit - state.jobs.length,
      state.delivery.revision];
  }
  const control = fixture(t);
  const effects = deliver(f, job);
  assert.deepEqual(effects, deliver(control, sharedGreen(control)[0]));
  const delivered = run.read();
  await p.connect().upsert(project(delivered, undefined, run));
  assert.equal(p.writes.length, 2);
  assert.match(p.visible, /closed|entreg|conclu|encerr/i);
  assert.deepEqual(run.read(), delivered);
});

// O filho mantém sua própria fila e lê o mesmo checkpoint. Só as chamadas
// do transporte chegam por IPC ao painel simulado no processo do teste.
const publisher = `
  import { once } from 'node:events';
  import { openRun } from './core/store.mjs';
  import { view } from './core/factory-wave.mjs';
  import { confirmedSummary, factoryProjection } from './core/progress-projection.mjs';
  import { progressDestination } from './adapters/progress.mjs';

  const target = JSON.parse(process.argv[1]);
  const run = openRun(target.root, target.runId);
  const snapshot = run.read();
  const current = factoryProjection(snapshot, confirmedSummary(run, snapshot), view(snapshot));
  async function transport(file, args) {
    const reply = once(process, 'message');
    process.send({ file, args });
    return (await reply)[0];
  }
  const warning = await progressDestination(target, transport).upsert(current);
  process.disconnect();
  if (warning) process.exitCode = 1;
`;

test('Duas invocações do Progress preservam a visão recente sem repetir uma atualização', async t => {
  const f = fixture(t);
  f.begin();
  const target = binding(f);
  const run = openRun(f.root, f.runId);
  const initial = project(run.read(), undefined, run);
  const results = [];

  for (const advance of [false, true]) {
    const p = panel(target, true);
    const gate = Promise.withResolvers();
    p.entered = Promise.withResolvers();
    p.delay = gate.promise;
    const child = spawn(process.execPath, ['--input-type=module', '-e', publisher, JSON.stringify(target)], {
      cwd: new URL('../', import.meta.url), env: f.env, windowsHide: true, timeout: 8000,
      stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
    });
    const closed = once(child, 'close');
    child.on('message', async ({ file, args }) => {
      const reply = await p.execute(file, args);
      if (child.connected) child.send(reply);
    });
    try {
      await Promise.race([p.entered.promise, closed]);
      assert.deepEqual(p.calls.at(-1)?.args, ['ticket', 'update', target.ticket, '--detail', initial.detail]);
      // O primeiro envio já passou pela confirmação, mas ainda não ficou visível.
      p.delay = undefined;
      if (advance) assert.equal(f.wave('next').occupied, 1);
      const snapshot = run.read();
      const current = project(snapshot, undefined, run);
      assert.equal(current.detail !== initial.detail, advance);
      const second = p.connect().upsert(current);
      await new Promise(resolve => setImmediate(resolve));
      const callsBeforeRelease = p.calls.map(c => c.args[0]);
      gate.resolve();
      assert.equal(await second, undefined);
      assert.deepEqual(await closed, [0, null]);
      assert.deepEqual(run.read(), snapshot);
      results.push({ callsBeforeRelease, visible: p.visible, updates: p.writes.map(args => args[4]) });
    } finally {
      gate.resolve();
      await closed;
    }
  }
  const latest = project(run.read(), undefined, run);
  assert.deepEqual(results, [
    { callsBeforeRelease: ['show', 'ticket'], visible: initial.detail, updates: [initial.detail] },
    { callsBeforeRelease: ['show', 'ticket'], visible: latest.detail, updates: [initial.detail, latest.detail] },
  ]);
});
