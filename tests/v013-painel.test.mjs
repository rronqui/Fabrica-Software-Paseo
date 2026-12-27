import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { lstatSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { progressDestination } from '../adapters/progress.mjs';
import { digest, sha } from '../core/factory-config.mjs';
import { estimateRemaining } from '../core/factory-report.mjs';
import { view } from '../core/factory-wave.mjs';
import * as projection from '../core/progress-projection.mjs';
import { openRun } from '../core/store.mjs';
import { fixture } from './v011-config.test.mjs';
import { green, propose, reviewAndValidate, sharedGreen } from './v011-integration.test.mjs';

const secret = 'sigilo-794';
const marker = 'c90261dbef47a08a1395e206b73fa84e';
const title = 'Coordenação ' + secret;
const at = seconds => new Date(Date.UTC(2026, 10, 1, 0, 0, seconds)).toISOString();
const phase = { type: 'phase', phase: 'implementation', integrated: 0 };

function identity(path) {
  const { dev, ino } = lstatSync(path, { bigint: true });
  return [String(dev), String(ino)];
}

function row(generation, seconds, ...facts) {
  return { generation, at: at(seconds), facts: facts.map(fact => ({
    id: fact.type === 'open' ? 'open' : fact.type + '-' + generation,
    source: 'local', at: at(seconds), ...fact,
  })) };
}

const opening = row(1, 0, { type: 'open' }, { ...phase, phase: 'preparation' });

// Leitor em memória para variar o conteúdo confirmado sem editar checkpoints.
function wave(root, count = 3, change = () => {}) {
  const graph = Array.from({ length: count }, (_, i) => ({
    id: secret + '-' + i, dependsOn: i < 2 ? [] : [secret + '-0'],
    sources: [secret + '.mjs'], reads: [secret + '.md'],
  }));
  const jobs = graph.slice(0, 2).map(({ id }, i) => ({
    assignmentId: 'job-' + id, sliceId: id, routingKey: 'GREEN', phase: 'GREEN',
    state: i ? 'unknown' : 'active', prompt: secret, executionId: 'exec-' + id,
    error: 'ENOENT ' + secret, result: { evidence: secret }, retryReason: { reason: secret },
  }));
  const value = {
    root, rootId: identity(root), runId: 'demanda-' + secret, baseline: { digest: digest(root) },
    phase: 'implementation', generation: 2, transition: row(2, 5, phase), waves: [],
    pending: [], jobs, limit: 100, scheduler: { capacity: 4, ceiling: 6 },
    alignment: { status: 'READY', goal: secret, questions: [secret], decisions: [] },
    slices: graph.map(({ id }, i) => ({ id, state: i < 2 ? 'green' : 'waiting', reason: null })),
    routing: { version: 3, rule: 2, kind: 'real', dataClass: 'internal', risk: 'high',
      graph, ceiling: 6, parallelism: { workspace: 'shared' },
      eligibility: graph.flatMap(({ id }) => ['RED', 'GREEN'].map(assignment => ({ assignment, sliceId: id }))) },
  };
  change(value);
  value.routing.digest = digest(value.routing);
  value.integrity = sha(JSON.stringify(value));
  const snapshot = { version: 2, value };
  let tip = structuredClone(snapshot);
  const run = {
    projectRoot: root, runId: value.runId, read: () => structuredClone(tip),
    confirm(n) { assert.equal(n, tip.version); },
    transitions(s) {
      assert.deepEqual(s, tip);
      return structuredClone([opening, tip.value.transition]);
    },
  };
  return { run, snapshot, replace(next) { tip = structuredClone(next); } };
}

function expectedEdition(run, snapshot) {
  const { rootId, runId, routing, baseline } = snapshot.value;
  return digest([rootId, runId, routing.digest, baseline.digest, run.transitions(snapshot)[0]]);
}

function project({ run, snapshot }, estimate) {
  const edition = expectedEdition(run, snapshot);
  const summary = projection.confirmedSummary(run, snapshot);
  const current = view(snapshot);
  const result = projection.factoryProjection(snapshot, summary, current, estimate, { edition });
  return { edition, summary, current, result };
}

function short(result, snapshot) {
  assert.deepEqual(Object.keys(result).sort(), ['detail', 'generation']);
  assert.ok(Object.isFrozen(result));
  assert.equal(result.generation, snapshot.version);
  const { detail } = result;
  assert.equal(typeof detail, 'string');
  assert.ok(detail.length > 0 && detail.length <= 190, 'a linha deve caber no detalhe visível');
  assert.doesNotMatch(detail, /[\p{Cc}\p{Zl}\p{Zp}]|…|\.\.\.|ENOENT|[a-f0-9]{32}/u);
  for (const text of [secret, marker, snapshot.value.root, snapshot.value.runId])
    assert.ok(!detail.includes(text), 'conteúdo privado na projeção');
  return detail;
}

function cycle(snapshot, seconds) {
  const transitions = [opening, row(2, 5, phase), row(3, 7, { ...phase, integrated: 1 }),
    row(4, 9, phase), row(5, 5 + seconds, { ...phase, phase: 'closed', integrated: 3 }, { type: 'finish' })];
  const transition = transitions.at(-1);
  const value = structuredClone(snapshot.value);
  Object.assign(value, { runId: 'ciclo-' + seconds, phase: 'closed', generation: 5, transition,
    jobs: [], delivery: { revision: digest(seconds) }, finished: transition.at });
  for (const slice of value.slices) slice.state = 'integrated';
  return { version: 5, value, transitions };
}

function sample(snapshot) {
  const cycles = [41, 11, 32, 23].map(seconds => cycle(snapshot, seconds));
  const excluded = [
    structuredClone(cycles[0]),
    ...[60, 70, 80, 90, 100].map(seconds => cycle(snapshot, seconds)),
  ];
  excluded[1].value.routing.kind = 'drill';
  excluded[2].value.routing.dataClass = 'synthetic';
  excluded[3].value.refutation = { reason: secret };
  excluded[4].value.transition.facts.pop();
  excluded[5].value.routing.parallelism.workspace = 'worktree';
  assert.equal(estimateRemaining(snapshot, cycles), undefined);
  for (const extra of excluded) assert.equal(estimateRemaining(snapshot, [...cycles, extra]), undefined);
  const estimate = estimateRemaining(snapshot, [...cycles, ...excluded, cycle(snapshot, 57)]);
  assert.deepEqual(estimate, { medianMs: 32000, minMs: 11000, maxMs: 57000, count: 5 });
  return estimate;
}

function metrics(detail) {
  assert.match(detail, /impl/i);
  assert.match(detail, /\b2\s*\/\s*4\b/);
  assert.match(detail, /teto\D{0,5}6\b/i);
  assert.match(detail, /saldo\D{0,5}98\b/i);
  assert.match(detail, /coord/i);
  assert.match(detail, /wave resume|acompan|reconciliar|retom|monitor/i);
}

function mixed(detail) {
  metrics(detail);
  assert.match(detail, /\bA\b.{0,14}GREEN/i);
  assert.match(detail, /\bA\b.{0,18}(exec|ativ|andamento|rodando)/i);
  assert.match(detail, /\bB\b.{0,16}(incert|reconc)/i);
  assert.match(detail, /\bC\b.{0,12}(aguard|esper|dep|→|->).{0,6}\bA\b/i);
}

function decisions(t, root) {
  for (const [action, role, advance, change] of [
    ['answer', /requisit/i, /answer|respond/i, s => { s.alignment.status = 'BLOCKED'; }],
    ['accept', /revisor.*indep/i, /accept|aceit|avali/i, s => {
      s.slices[0].state = 'redReview';
      s.jobs.push({ routingKey: 'RED', sliceId: s.slices[0].id, state: 'completed',
        proofDigest: digest(secret), assignmentId: secret });
    }],
    ['request', /coord/i, /request|corre/i, s => {
      Object.assign(s.slices[0], { state: 'blocked', reason: 'PROOF_FAILED' });
    }],
    ['blocked', /coord/i, /refut|bloq/i, s => { s.refutation = { reason: secret }; }],
  ]) {
    const source = wave(root, 3, s => {
      s.jobs = [];
      s.slices[0].state = s.slices[1].state = 'ready';
      change(s);
    });
    const { current, result } = project(source);
    assert.equal(current.nextAction, action);
    const detail = short(result, source.snapshot);
    assert.match(detail, role);
    assert.match(detail, advance);
    assert.match(detail, /0\s*\/\s*4\b/);
    assert.match(detail, new RegExp('saldo\\D{0,5}' + current.remaining + '\\b', 'i'));
  }

  // Recibo efetivo na raiz descartável, com os agentes simulados da suíte local.
  const f = fixture(t);
  const [job] = sharedGreen(f);
  propose(f, job, green);
  assert.equal(f.wave('resume').phase, 'review');
  reviewAndValidate(f, 2);
  assert.equal(f.wave('resume').nextAction, 'promote');
  const run = openRun(f.root, f.runId);
  const before = run.read();
  const pending = project({ run, snapshot: before });
  assert.equal(pending.current.nextAction, 'promote');
  const decision = short(pending.result, before);
  assert.match(decision, /operador/i);
  assert.match(decision, /promov|promote|autoriz/i);
  assert.equal(f.run('promote').code, 0);
  const after = run.read();
  const done = project({ run, snapshot: after });
  assert.equal(done.edition, pending.edition);
  assert.equal(done.current.nextAction, 'done');
  assert.match(short(done.result, after), /termin|conclu|encerr|finaliz/i);
}

test('O detalhe acompanha fase, dependências, saldo, responsáveis e estimativas válidas sem expor dados privados', t => {
  const { root } = fixture(t);
  const source = wave(root);
  const estimate = sample(source.snapshot);
  const timed = short(project(source, estimate).result, source.snapshot);
  mixed(timed);
  assert.match(timed, /estim|prev/i);
  assert.match(timed, /ao vivo/i);
  assert.match(timed, /med\w*\D{0,6}32(?!\d)/i);
  assert.match(timed, /\b11(?!\d).*\b57(?!\d)/);
  assert.match(timed, /\d\s*s\b/i);
  assert.match(timed, /5\s*cic|n\s*[:=]?\s*5\b|ciclos?\D{0,4}5\b|amostra\D{0,4}5\b/i);
  const plain = short(project(source).result, source.snapshot);
  mixed(plain);
  assert.doesNotMatch(plain, /estim|prev|mediana|ao vivo/i);
  for (const invalid of [{ ...estimate, count: 4 }, { ...estimate, maxMs: 20000 }])
    assert.equal(project(source, invalid).result.detail, plain);
  for (const change of [s => { s.routing.kind = 'drill'; }, s => { s.routing.dataClass = 'synthetic'; },
    s => { s.refutation = { reason: secret }; }]) {
    const other = wave(root, 3, change);
    assert.doesNotMatch(short(project(other, estimate).result, other.snapshot), /estim|prev|mediana|ao vivo/i);
  }
  const many = wave(root, 39);
  const detail = short(project(many).result, many.snapshot);
  metrics(detail);
  assert.match(detail, /\b37\b/);
  assert.match(detail, /depend|aguard|esper|pend/i);
  assert.match(detail, /incert|reconc/i);
  assert.match(detail, /exec|ativ|GREEN/i);
  assert.match(detail, /\b1\b/, 'contagem de atividade ou incerteza');
  decisions(t, root);
});

function reserve(source, panelRoot, ticket = 'T01') {
  const { run, snapshot } = source;
  const { root, rootId, runId } = snapshot.value;
  return { version: 2, root, rootId, runId, panelRoot, panelRootId: identity(panelRoot),
    title, ticket, marker, edition: expectedEdition(run, snapshot) };
}

const name = 'Fábrica [' + marker + ']';
const line = '  T01  Working  15m  ' + name;
const header = root => 'Worktree: ' + root + '\n' + title + '\n';
const update = (binding, result) => ['ticket', 'update', binding.ticket, '--detail', result.detail];

function transport(show) {
  const calls = [];
  async function send(file, args, options) {
    calls.push({ file, args, options });
    return { stdout: args[0] === 'show' ? await show() : '' };
  }
  return { calls, send, args: () => calls.map(c => c.args) };
}

async function positive(binding, result, staged, duration = true) {
  const other = staged ? 'T01' : 'T02';
  const lines = ['Worktree: ' + binding.panelRoot];
  if (staged) lines.push('Question mode: Work around, set by the user in Paseo.');
  lines.push('', title, '0 of 2 tickets done', '', 'Tickets',
    '  ' + other + '  Working  15m  Outra demanda', '      Progress: ' + result.detail,
    staged ? '  T02  Working, Etapa stage  15m  ' + name : line);
  if (!duration) {
    lines[lines.indexOf('0 of 2 tickets done')] = '0 of 2 etapas done';
    for (let i = 0; i < lines.length; i++) lines[i] = lines[i].replace('  15m  ', '  ');
  }
  let visible = 'anterior';
  const mock = transport(() => [...lines, '      Progress: ' + visible + ', reported just now', '']
    .join(staged ? '\r\n' : '\n'));
  const destination = progressDestination(binding, mock.send);
  const publish = () => destination.upsert(result);
  assert.equal(await publish(), undefined, 'a reserva confirmada deve permitir o envio');
  const expected = [['show'], update(binding, result)];
  assert.deepEqual(mock.args(), expected);
  visible = result.detail.replaceAll(' ', '   ');
  assert.equal(await publish(), undefined);
  assert.deepEqual(mock.args(), [...expected, ['show']], 'reler o detalhe do ticket certo sem repetir');
  lines[lines.length - 1] = lines.at(-1).replace(marker, 'a'.repeat(32));
  visible = 'substituído';
  assert.equal(await publish(), 'PROGRESS_UNAVAILABLE');
  assert.deepEqual(mock.args(), [...expected, ['show'], ['show']], 'revalidar a reserva em cada envio');
  for (const { file, options } of mock.calls) {
    assert.match(file, /paseo-progress$/);
    assert.equal(options.cwd, binding.panelRoot);
    assert.equal(options.shell, false);
    assert.equal(options.windowsHide, true);
    assert.equal(options.encoding, 'utf8');
    assert.ok(options.signal instanceof AbortSignal);
    assert.ok(Number.isFinite(options.timeout) && options.timeout > 0 && options.timeout <= 3000);
  }
}

async function refuse(binding, result, show, label) {
  const mock = transport(show);
  const status = await progressDestination(binding, mock.send).upsert(result);
  assert.ok([undefined, 'PROGRESS_UNAVAILABLE'].includes(status), label);
  assert.ok(mock.calls.length <= 1, label);
  for (const call of mock.calls) assert.deepEqual(call.args, ['show'], label);
  return mock.args();
}

async function invalidPanels(binding, result, otherRoot) {
  const start = header(binding.panelRoot);
  const valid = start + line;
  const cases = [
    header(otherRoot) + line, valid + '\nWorktree: ' + otherRoot,
    valid.replace(title, title + ' extra'), valid.replace(title, 'outro\n' + title),
    valid.replace('  15m  ', '  inválida  '), valid.replace('Working  15m  ', 'Done  '),
    valid.replace('Working  15m  ' + name, 'Working, ' + name + ' stage  Outra'),
    valid.replace('T01', 'T010'), valid.replace('Working', 'Done'),
    valid.replace('Working', 'Unknown'), valid.replace('Working', 'Done, Etapa stage'), valid.replace(name, 'reutilizado'),
    valid.replace(name, 'outra ' + name), valid + ' extra',
    valid.replace(marker, 'b'.repeat(32)), valid.replace(name, 'outra\n      Progress: ' + name),
    valid.replace('Working  15m  ' + name, 'Working, ' + name + ' stage  15m  Outra'),
    valid + '\n  T01  Working  15m  Outra', valid + '\n' + line.replace('T01', 'T02'),
    valid + '\n      Progress: ' + marker,
    valid + '\n      Progress: um\n      Progress: dois',
    start + 'All tickets done', start, valid.slice(0, -1), valid.slice(0, -8) + '…', '',
  ];
  for (const [i, stdout] of cases.entries()) {
    const calls = await refuse(binding, result, () => stdout, 'painel inválido ' + i);
    assert.deepEqual(calls, [['show']]);
  }
  for (const patch of [
    { version: 3 }, { extra: true }, { edition: 'open' }, { edition: digest('outra') },
    { rootId: binding.panelRootId }, { panelRootId: binding.rootId },
    { root: binding.panelRoot, rootId: binding.panelRootId }, { runId: 'outra' },
    { marker: marker.toUpperCase() }, { ticket: 'T01\n' }, { title: title + ' ' },
  ]) {
    const changed = { ...binding, ...patch };
    await refuse(changed, result, () => valid.replace(marker, changed.marker), Object.keys(patch).join(','));
  }
}

async function origins(source, binding) {
  const { run, snapshot } = source;
  const { edition, result, summary, current } = project(source);
  const { root, runId, panelRoot } = binding;
  const show = () => header(panelRoot) + line;
  assert.equal(typeof projection.progressEdition, 'function');
  assert.equal(JSON.stringify(summary).includes(edition), false);
  assert.equal(projection.progressEdition(run, snapshot), edition);
  const noOpening = { ...run, transitions: () => [row(1, 0), snapshot.value.transition] };
  assert.throws(() => projection.progressEdition(noOpening, snapshot));
  assert.throws(() => projection.progressEdition({ ...run, confirm() { throw Error(secret); } }, snapshot));
  const make = (s, sum, v, key) => projection.factoryProjection(s, sum, v, undefined, { edition: key });
  assert.throws(() => make(snapshot, { ...summary }, current, edition));
  assert.throws(() => make(structuredClone(snapshot), summary, current, edition));
  assert.throws(() => make(snapshot, summary, { ...current, generation: 3 }, edition));
  assert.throws(() => make(snapshot, summary, current, digest('outra')));
  assert.throws(() => make(snapshot, summary, current, 'open'));
  const guard = projection.projectionGuard;
  const confirm = guard(result, root, runId, edition);
  assert.equal(typeof confirm, 'function');
  assert.doesNotThrow(confirm);
  assert.throws(() => guard(result, root, runId));
  assert.throws(() => guard(result, panelRoot, runId, edition));
  assert.throws(() => guard(result, root, 'outra', edition));
  assert.throws(() => guard(result, root, runId, digest('outra')));
  assert.throws(() => guard({ ...result }, root, runId, edition));
  const legacy = projection.factoryProjection(snapshot, summary, current);
  assert.throws(() => guard(legacy, root, runId, edition));
  await refuse(binding, legacy, show, 'formato explícito na reserva automática');
  await refuse({ root, runId, title, ticket: 'T01' }, result, () => header(root) + line, 'reserva sem edição');
  await refuse(binding, { ...result }, show, 'visão copiada');

  // A ponta substituta tem a mesma abertura e o mesmo número de geração.
  const replacement = wave(root, 3, s => { s.jobs[1].state = 'active'; });
  assert.equal(expectedEdition(replacement.run, replacement.snapshot), edition);
  assert.notEqual(snapshot.value.integrity, replacement.snapshot.value.integrity);
  const calls = await refuse(binding, result, () => {
    source.replace(replacement.snapshot);
    return show();
  }, 'conteúdo trocado durante show');
  assert.deepEqual(calls, [['show']]);
  assert.throws(confirm);
}

function replaceDirectory(path) {
  renameSync(path, path + '-anterior');
  mkdirSync(path);
}

// A primeira escrita fica suspensa em outro processo. A segunda só pode ler
// quando a escrita terminar, inclusive com outra demanda no mesmo destino.
const publisher = `
  import { once } from 'node:events';
  import { openRun } from './core/store.mjs';
  import { view } from './core/factory-wave.mjs';
  import { confirmedSummary, factoryProjection } from './core/progress-projection.mjs';
  import { progressDestination } from './adapters/progress.mjs';
  const [binding] = await once(process, 'message');
  const run = openRun(binding.root, binding.runId);
  const s = run.read();
  const result = factoryProjection(s, confirmedSummary(run, s), view(s), undefined, { edition: binding.edition });
  async function send(file, args, options) {
    const reply = once(process, 'message');
    process.send({ args, cwd: options.cwd });
    return (await reply)[0];
  }
  const status = await progressDestination(binding, send).upsert(result);
  process.disconnect();
  if (status !== undefined) process.exitCode = 1;
`;

async function concurrent(t, panelRoot) {
  const f = fixture(t);
  f.begin();
  const run = openRun(f.root, f.runId);
  const source = { run, snapshot: run.read() };
  const binding = reserve(source, panelRoot);
  const { result, edition } = project(source);
  assert.equal(projection.progressEdition(run, source.snapshot), edition);
  const child = spawn(process.execPath, ['--input-type=module', '-e', publisher], {
    cwd: new URL('../', import.meta.url), env: f.env, windowsHide: true,
    stdio: ['ignore', 'ignore', 'inherit', 'ipc'], timeout: 8000,
  });
  const closed = once(child, 'close');
  const receive = () => Promise.race([once(child, 'message').then(([m]) => m), closed]);
  const stdout = header(panelRoot) + line;
  try {
    const read = receive();
    child.send(binding);
    assert.deepEqual(await read, { args: ['show'], cwd: panelRoot });
    const write = receive();
    child.send({ stdout });
    assert.deepEqual(await write, { args: update(binding, result), cwd: panelRoot });
    const duplicate = transport(() => stdout + '\n      Progress: ' + result.detail + ', reported just now');
    const other = wave(fixture(t).root);
    const next = { ...reserve(other, panelRoot), marker: 'e'.repeat(32) };
    const different = transport(() => stdout.replace(marker, next.marker));
    const second = progressDestination(binding, duplicate.send).upsert(result);
    const third = progressDestination(next, different.send).upsert(project(other).result);
    await delay(100);
    const early = [duplicate.args(), different.args()];
    child.send({ stdout: '' });
    const outcomes = await Promise.all([second, third, closed]);
    assert.deepEqual(early, [[], []]);
    assert.deepEqual(outcomes, [undefined, undefined, [0, null]]);
    assert.deepEqual(duplicate.args(), [['show']]);
    assert.deepEqual(different.args(), [['show'], update(next, project(other).result)]);
  } finally {
    if (child.connected) child.kill();
    await closed;
  }
  let occupancy;
  const stale = await refuse(binding, result, () => {
    occupancy = f.wave('next').occupied;
    return stdout;
  }, 'geração superada durante show');
  assert.deepEqual(stale, [['show']]);
  assert.equal(occupancy, 1);
  const advanced = run.read();
  assert.ok(advanced.version > source.snapshot.version);
  assert.equal(projection.progressEdition(run, advanced), edition);
  assert.throws(() => projection.progressEdition(run, source.snapshot));
}

test('Somente o ticket comprovadamente vinculado à demanda no painel do coordenador recebe a projeção', async t => {
  const { root, home } = fixture(t);
  const source = wave(root);
  const { result } = project(source);
  const binding = reserve(source, home);
  await positive(binding, result, false);
  await positive(reserve(source, root, 'T02'), result, true);
  await positive(binding, result, false, false);
  await positive(reserve(source, root, 'T02'), result, true, false);
  await invalidPanels(binding, result, root);
  await origins(source, binding);
  await concurrent(t, home);

  for (const which of ['root', 'panelRoot']) {
    const f = fixture(t);
    const current = wave(f.root);
    const target = reserve(current, f.home);
    const calls = await refuse(target, project(current).result, () => {
      replaceDirectory(target[which]);
      return header(f.home) + line;
    }, 'troca física de ' + which);
    assert.deepEqual(calls, [['show']]);
    assert.notDeepEqual(identity(target[which]), target[which + 'Id']);
  }
});

test('Contagem de etapas e estados dos tickets protegem a reserva do painel', async t => {
  const { root, home } = fixture(t);
  const source = wave(root);
  const { result } = project(source);
  const binding = reserve(source, home);
  const check = (label, rows, expected) => t.test(label, async () => {
    const mock = transport(() => header(home) + rows.join('\n'));
    const status = await progressDestination(binding, mock.send).upsert(result);
    const calls = expected === 'atualizar' ? [['show'], update(binding, result)] : [['show']];
    assert.deepEqual(mock.args(), calls);
    assert.equal(status, expected === 'recusar' ? 'PROGRESS_UNAVAILABLE' : undefined);
  });
  const simple = '0 of 2 etapas done';
  const stuck = simple + ', 1 stuck';
  const blocked = '  T02  Blocked  Outra demanda';
  const waiting = '  T02  Waiting for T01  Outra demanda';
  const staged = '  T01  Working, Etapa stage  ' + name;
  for (const [count, target, neighbor] of [
    [simple, line, blocked], [stuck, line, blocked],
    [simple, line, waiting], ['0 of 2 tickets done, 1 stuck', staged, waiting],
  ]) {
    const label = count + ' / ' + neighbor.trim();
    const start = [count, target];
    await check(label + ' / detalhe anterior', [...start, '      Progress: anterior', neighbor], 'atualizar');
    await check(label + ' / detalhe igual', [...start, '      Progress: ' + result.detail, neighbor], 'manter');
  }
  for (const count of [simple, stuck, '0 of 2 tickets done, 1 stuck', simple + ', ?']) {
    await check(count + ' / linha ausente', [count, line], 'recusar');
    await check(count + ' / linha cortada', [count, line, '  T02  W'], 'recusar');
  }
  for (const count of ['0 of 1 ticket done', '0 of 1 etapa done'])
    await check(count, [count, line], 'atualizar');
  for (const tail of ['  T02  Working', '  T02  Working  15m  ', '  T02  Done  '])
    await check('sem nome em ' + tail, [simple, staged, tail], 'recusar');

  for (const count of [simple + '\n' + stuck, '0 of 2 etapas do', stuck.slice(0, -1), simple + ', ?',
    '-1 of 2 etapas done', '2 of 2 etapas done', '1 of 2 etapas done, 2 stuck', simple + ', 9007199254740992 stuck'])
    await check('contador inválido ' + count, [count, line, blocked], 'recusar');
  await check('contador deslocado', [line, stuck, blocked], 'recusar');
  await check('destino em espera', [simple, line.replace('Working', 'Waiting for T02'), blocked], 'recusar');
  await check('referência incompleta', [simple, line, waiting.replace('for T01', 'for T')], 'recusar');
  await check('referência ausente', [simple, line, waiting.replace('T01', 'T03')], 'recusar');
  await check('espera circular própria', [simple, line, waiting.replace('T01', 'T02')], 'recusar');
  await check('ID repetido', [simple, line, blocked, waiting], 'recusar');
  await check('marca ambígua', [simple, line, waiting.replace('Outra demanda', name)], 'recusar');

  const others = Array.from({ length: 28 }, (_, i) =>
    '  T' + String(i + 2).padStart(2, '0') + '  ' + (i < 25 ? 'Done' : 'Working') + '  Outra demanda');
  for (const count of ['25 of 29 etapas done', '25 of 29 etapas done, 1 stuck']) {
    const rows = ['Impactos e memória · plano aprovado', count, 'Now: Conferência', '86% done', 'Tickets', line, ...others];
    await check(count + ' / 29 linhas', rows, 'atualizar');
    await check(count + ' / 28 linhas', rows.slice(0, -1), 'recusar');
  }
});
