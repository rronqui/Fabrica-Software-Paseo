import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

async function loadShared() {
  const files = ['model', 'contract', 'checks'].map(name =>
    new URL('../plugins/fabrica-monitor/shared/' + name + '.ts', import.meta.url));
  for (const file of files) {
    if (!existsSync(file)) assert.fail('Falta ' + file.pathname.split('/plugins/').at(-1));
  }

  const { build } = createRequire(new URL('../plugins/fabrica-monitor/package.json', import.meta.url))('esbuild');
  // As definições públicas do SDK e o Zod são reais. Nenhuma superfície do host é necessária.
  const mocks = {
    name: 'host-inativo',
    setup(builder) {
      builder.onResolve({ filter: /^(?:react(?:-native)?|@getpaseo\/plugin\/(?:client|server))(?:\/|$)/ },
        ({ path }) => ({ path, namespace: 'host' }));
      builder.onLoad({ filter: /.*/, namespace: 'host' }, () => ({
        contents: 'module.exports = new Proxy({}, { get() { throw Error("Acesso ao host no modelo") } })',
      }));
    },
  };
  const modules = [];
  for (const file of files) {
    const { outputFiles } = await build({
      entryPoints: [fileURLToPath(file)], bundle: true, write: false, format: 'cjs',
      platform: 'node', jsx: 'automatic', plugins: [mocks],
    });
    const mod = { exports: {} };
    const unavailable = name => assert.fail('Dependência externa inesperada: ' + name);
    new Function('module', 'exports', 'require', outputFiles[0].text)(mod, mod.exports, unavailable);
    modules.push(mod.exports);
  }
  return modules;
}

const ref = n => Buffer.alloc(32, n).toString('base64url');
const target = { project: ref(1), run: ref(2), edition: ref(3) };
const at = minute => new Date(Date.UTC(2026, 11, 27, 14, minute)).toISOString();
const point = (generation, position = 0) => ({ generation, position });
const next = { verb: 'next', role: 'coordinator', slice: null, reason: null, point: null };
const summary = {
  alias: 'D1', kind: 'real', opened: at(0), phase: 'implementation', outcome: 'open',
  group: 'normal', impact: 0, waitingSince: null, next, reasons: [], coverage: 'full',
};

function frame(generation) {
  const slice = (key, dependsOn, impact) => ({
    key, dependsOn, impact, state: dependsOn.length ? 'waiting' : 'ready',
    reason: dependsOn.length ? 'dependency' : null, stages: ['RED', 'GREEN'], jobs: [], point: null,
  });
  return {
    generation, at: at(generation), summary, route: ['preparation', 'implementation'], stages: ['RED'],
    slices: [slice('A', [], 3), slice('B', ['A'], 1), slice('C', ['A'], 1), slice('D', ['B', 'C'], 0)],
    jobs: [], waves: [], capacity: 3, occupied: 0, active: 0, remaining: 3, integrated: 0, total: 4, gaps: [],
  };
}

const live = (generation, identity = target) => ({
  target: identity, frame: frame(generation), checkedAt: at(120), estimate: null,
});

function checkCatalog({ rankRows }) {
  const review = { ...next, verb: 'accept', role: 'reviewer', reason: 'review', slice: 'B' };
  const row = (id, projectName, group, impact, waitingSince, alias = 'D' + id) => ({
    target: { ...target, run: ref(id) }, projectName, generation: 7, at: at(7),
    summary: { ...summary, alias, group, impact, waitingSince },
  });
  const decision = row(11, 'Orla', 'decision', 0, at(6));
  decision.summary.next = review;
  decision.summary.reasons = [review, { ...review, slice: 'C' }];
  const blocked = row(12, 'Núcleo', 'blocked', 3, at(1));
  const normal = row(13, 'Orla', 'normal', 3, null);
  const closed = row(14, 'Atlas', 'closed', 0, null);
  closed.summary.outcome = 'delivered';
  const unknown = row(15, 'Atlas', 'unknown', null, null);
  const rows = [unknown, normal, closed, blocked, decision];
  const original = structuredClone(rows);
  assert.deepEqual(rankRows([], '', false), []);
  assert.deepEqual(rankRows([normal], '', false), [normal]);
  assert.deepEqual(rankRows(rows, '', false), [decision, blocked, normal, closed, unknown]);
  assert.deepEqual(rankRows(rows, '', true), [decision, blocked]);
  assert.deepEqual(rankRows(rows, 'ORLA', false), [decision, normal]);
  assert.deepEqual(rankRows(rows, 'NuClEo', true), [blocked]);
  assert.deepEqual(rankRows(rows, 'revisor', true), [decision]);
  assert.deepEqual(rankRows(rows, 'd13', false), [normal]);
  assert.deepEqual(rankRows(rows, 'Atlas', true), []);
  assert.deepEqual(rankRows(rows, target.edition, false), []);
  assert.deepEqual(rows, original);

  const tied = (id, impact, since, alias) => row(id, 'Orla', 'normal', impact, since, alias);
  const ordered = [
    tied(23, 3, at(4), 'D9'), tied(29, 2, at(1), 'D1'), tied(24, 2, at(1), 'D1'),
    tied(25, 2, at(1), 'D2'), tied(26, 2, at(2), 'D1'), tied(27, 2, null, 'D1'),
    tied(28, 0, at(1), 'D1'), tied(30, null, at(0), 'D1'),
  ];
  const mixed = [7, 5, 4, 3, 1, 6, 2, 0].map(i => ordered[i]);
  assert.deepEqual(rankRows(mixed, '', false), ordered);
}

function checkChanges({ changes }) {
  const fact = (generation, position, type) => ({
    point: point(generation, position), at: at(generation), type, slice: 'B', job: null,
    reason: 'proof', related: null,
  });
  const failure = fact(4, 0, 'failure');
  const wait = fact(4, 1, 'wait');
  const resolved = { ...fact(5, 0, 'resolved'), related: failure.point };
  const facts = [resolved, fact(6, 0, 'reentry'), wait, failure, structuredClone(resolved),
    fact(3, 2, 'attempt'), structuredClone(failure)];
  const original = structuredClone(facts);
  assert.deepEqual(changes(facts, 3, 5, 'full'), { events: [failure, wait, resolved], partial: false });
  assert.deepEqual(changes(facts, 4, 5, 'full'), { events: [resolved], partial: false });
  assert.deepEqual(changes([], 5, 5, 'full'), { events: [], partial: false });
  assert.deepEqual(facts, original);
  for (const coverage of ['partial', 'unknown', 'legacy']) {
    assert.deepEqual(changes([failure], 3, 5, coverage), { events: [failure], partial: true });
    assert.deepEqual(changes([], 3, 5, coverage), { events: [], partial: true });
  }
}

function checkInteraction({ initialState, reduceMonitor, freshness }) {
  function step(state, type, fields = {}) {
    const before = structuredClone(state);
    const result = reduceMonitor(state, { type, ...fields });
    assert.deepEqual(state, before, 'Estado anterior alterado por ' + type);
    return result;
  }
  const context = (s, identity = target, host = 'h1', workspace = 'w1') =>
    step(s, 'context', { host, workspace, target: identity });
  const receive = (s, generation, now, identity = target, epoch = s.epoch) =>
    step(s, 'receive', { epoch, value: live(generation, identity), now });
  const replay = (s, generation, identity = target, epoch = s.epoch) =>
    step(s, 'replay', { epoch, value: live(generation, identity) });
  const seen = (s, complete = true) => step(s, 'seen', { complete });
  const move = (s, patch, push = true) => step(s, 'move', { patch, push });
  const start = () => initialState('h1', 'w1');
  const opened = () => receive(context(start()), 7, 100);
  const empty = s => {
    assert.equal(s.latest, null);
    assert.equal(s.shown, null);
    assert.equal(s.confirmed, null);
    assert.equal(s.seen, null);
    assert.equal(s.connected, false);
    assert.equal(s.location.slice, null);
    assert.equal(s.location.job, null);
    assert.equal(s.location.focus, null);
    assert.deepEqual(s.stack, []);
  };

  const initial = start();
  empty(initial);
  assert.equal(initial.epoch, 0);
  assert.equal(initial.mode, 'live');
  assert.equal(initial.rate, 1);
  assert.equal(initial.playing, false);
  assert.equal(initial.location.view, 'process');
  assert.equal(initial.location.scale, 'minute');
  assert.equal(initial.location.display, 'list');
  assert.deepEqual(initial.location.filters, {});
  assert.equal(initialState('h1', null).location.view, 'catalog');
  assert.equal(freshness(initial, 0), 'empty');
  assert.equal(receive(initial, 7, 100).latest, null);

  const first = opened();
  const otherClient = opened();
  assert.deepEqual(first.target, target);
  assert.deepEqual(first.latest, live(7));
  assert.deepEqual(first.shown, first.latest);
  assert.equal(first.seen, null);
  assert.equal(first.confirmed, 100);
  assert.equal(first.connected, true);
  assert.equal(freshness(first, 15099), 'live');
  assert.equal(freshness(first, 15100), 'stale');
  const heartbeat = receive(first, 7, 15101, { ...target });
  assert.equal(heartbeat.confirmed, 15101);
  assert.equal(freshness(heartbeat, 15102), 'live');
  assert.deepEqual(heartbeat.shown, first.shown);
  assert.deepEqual(receive(first, 6, 200), first);
  const down = step(first, 'disconnect');
  assert.equal(freshness(down, 101), 'offline');
  assert.equal(freshness(down, 15100), 'stale');

  const patch = {
    view: 'impact', focus: 'dependencia-D', slice: 'D', scroll: 314, search: 'nucleo',
    attention: true, filters: { phase: 'implementation', slice: 'B' }, compare: true,
    scale: 'hour', display: 'gantt', detail: true, window: { wave: 'W2' },
  };
  const origin = move(first, patch, false);
  assert.deepEqual(origin.location, { ...first.location, ...patch });
  const detail = move(origin, { view: 'changes', slice: 'B', focus: 'prova-B', scroll: 0 });
  const advanced = receive(detail, 8, 200);
  assert.deepEqual(advanced.location, detail.location);
  assert.deepEqual(advanced.stack, [origin.location]);
  const back = step(advanced, 'back');
  assert.deepEqual(back.location, origin.location);
  assert.deepEqual(back.stack, []);
  assert.deepEqual(back.shown, live(8));

  assert.equal(seen(first, false).seen, null);
  const marked = seen(first);
  assert.equal(marked.seen, 7);
  assert.equal(receive(otherClient, 8, 200).seen, null);
  const current = receive(marked, 8, 200);
  assert.equal(current.seen, 7);
  assert.equal(seen(current, false).seen, 7);
  assert.equal(seen(move(current, { view: 'catalog' })).seen, 7);
  const paused = receive(step(current, 'pause'), 9, 300);
  assert.equal(paused.mode, 'paused');
  assert.deepEqual(paused.latest, live(9));
  assert.deepEqual(paused.shown, live(8));
  const history = replay(paused, 4);
  assert.equal(history.mode, 'replay');
  assert.deepEqual(history.shown, live(4));
  assert.deepEqual(history.latest, live(9));
  assert.equal(history.confirmed, 300);
  assert.equal(seen(history).seen, 7);
  const playing = step(step(history, 'rate', { rate: 4 }), 'play');
  assert.equal(playing.rate, 4);
  assert.equal(playing.playing, true);
  assert.equal(step(playing, 'disconnect').playing, false);
  const stopped = step(receive(playing, 10, 400), 'stop');
  assert.equal(stopped.playing, false);
  assert.deepEqual(stopped.shown, live(4));
  assert.deepEqual(stopped.latest, live(10));
  assert.equal(stopped.confirmed, 400);
  assert.equal(stopped.seen, 7);
  const now = step(stopped, 'now');
  assert.equal(now.mode, 'live');
  assert.deepEqual(now.shown, live(10));
  assert.equal(seen(now).seen, 10);

  const asleep = step(current, 'suspend');
  assert.ok(asleep.epoch > current.epoch);
  assert.equal(asleep.connected, false);
  assert.deepEqual(receive(asleep, 9, 300, target, current.epoch), asleep);
  const awake = step(asleep, 'resume');
  assert.notEqual(freshness(awake, 301), 'live');
  const caughtUp = receive(awake, 11, 120300);
  assert.equal(freshness(caughtUp, 120300), 'live');
  assert.deepEqual(caughtUp.shown, live(11));
  assert.equal(caughtUp.seen, 8);

  const selected = move(seen(receive(origin, 8, 200)), { view: 'changes', slice: 'B', focus: 'prova-B', scroll: 0 });
  for (const field of ['project', 'run', 'edition']) {
    const foreign = { ...target, [field]: ref(70) };
    assert.deepEqual(receive(selected, 9, 300, foreign), selected);
    assert.deepEqual(replay(selected, 4, foreign), selected);
    const changed = context(selected, foreign);
    assert.ok(changed.epoch > selected.epoch);
    empty(changed);
    assert.deepEqual(receive(changed, 9, 300), changed);
    const validated = receive(changed, 8, 400, foreign);
    assert.deepEqual(validated.shown, live(8, foreign));
    assert.equal(validated.seen, null);
    if (field === 'run') {
      const restored = receive(context(validated), 9, 500);
      assert.deepEqual(restored.location, selected.location);
      assert.deepEqual(step(restored, 'back').location, origin.location);
      assert.equal(restored.seen, 8);
    }
  }
  empty(context(selected, target, 'h1', 'w2'));
  const switched = context(selected, target, 'h2');
  empty(switched);
  assert.ok(switched.epoch > selected.epoch);
  assert.equal(switched.location.search, '');
  assert.equal(switched.location.attention, false);
  assert.deepEqual(switched.location.filters, {});
  assert.deepEqual(receive(switched, 9, 300, target, selected.epoch), switched);
  assert.deepEqual(replay(switched, 4, target, selected.epoch), switched);
  assert.equal(receive(switched, 8, 400).seen, null);

  const denied = step(selected, 'revoke');
  empty(denied);
  assert.equal(denied.target, null);
  assert.ok(denied.epoch > selected.epoch);
  const returned = context(denied);
  assert.deepEqual(receive(returned, 9, 300, target, selected.epoch), returned);
  assert.deepEqual(replay(returned, 4, target, selected.epoch), returned);
  const newReading = receive(returned, 9, 400);
  assert.equal(newReading.seen, null);
  assert.deepEqual(newReading.stack, []);
  assert.deepEqual(otherClient.shown, live(7));
  assert.equal(otherClient.seen, null);
}

function accepts(schema, value) {
  assert.deepEqual(schema.parse(value), value);
}

function rejects(schema, value) {
  assert.equal(schema.safeParse(value).success, false, 'Aceitou ' + JSON.stringify(value).slice(0, 140));
}

const read = { version: 1, target };
const reply = data => ({ version: 1, ok: true, data });

function checkContracts(c) {
  const catalog = { rows: [], cursor: null, partial: false, unavailable: 0, checkedAt: at(9) };
  const page = { target, through: 7, events: [], cursor: null, coverage: 'full' };
  const detail = {
    live: live(7), balance: null, impact: null,
    timing: { spans: [], elapsedMs: 420000, unionMs: 0, effortMs: 0,
      longest: [], open: [], coverage: 'full', gaps: [] },
  };
  const definitions = [
    ['Catalog', 'CatalogInput', { version: 1, filter: 'all' }, 'Catalog', catalog],
    ['Read', 'ReadInput', read, 'Live', live(7)],
    ['Detail', 'DetailInput', { ...read, generation: 7, slice: 'B', window: { wave: 'W2' } }, 'Detail', detail],
    ['Events', 'HistoryInput', { ...read, after: 0, through: 7, filters: { incident: 'proof' } }, 'Page', page],
    ['Replay', 'ReplayInput', { ...read, through: 101, first: 1 }, 'ReplayPage', replayPage(1)],
    ['Navigate', 'NavigateInput', { ...read, generation: 7, gesture: true, job: 'J1' },
      'Destination', { kind: 'agent', agentId: 'agente-teste' }],
    ['Watch', 'ReadInput', read, 'Live', live(7)],
  ];
  for (const [name, inputName, input, outputName, data] of definitions) {
    const contract = c['monitor' + name];
    assert.equal(contract.name, 'monitor.' + name.toLowerCase());
    assert.deepEqual(contract.permissions, ['workspace.read']);
    for (const schema of [contract.input, c[inputName + 'Schema']]) {
      accepts(schema, input);
      rejects(schema, { ...input, version: 2 });
      rejects(schema, { ...input, path: 'privado' });
    }
    accepts(c[outputName + 'Schema'], data);
    const error = { version: 1, ok: false, code: 'DENIED' };
    for (const schema of [name === 'Watch' ? contract.event : contract.output, c[outputName + 'ReplySchema']]) {
      accepts(schema, reply(data));
      accepts(schema, error);
      rejects(schema, { ...error, message: 'privado' });
      rejects(schema, { ...error, code: 'INTERNO' });
      rejects(schema, { ...reply(data), version: 2 });
      rejects(schema, reply({ ...data, sessionId: 'privado' }));
    }
  }

  for (const bad of [ref(1).slice(1), ref(1) + '=', 'a'.repeat(42) + '/', '']) {
    rejects(c.ReadInputSchema, { ...read, target: { ...target, edition: bad } });
    rejects(c.CatalogInputSchema, { version: 1, filter: 'attention', cursor: bad });
  }
  rejects(c.ReadInputSchema, { ...read, target: { ...target, root: 'privado' } });
  rejects(c.NavigateInputSchema, { ...read, gesture: false, generation: 7 });
  rejects(c.NavigateInputSchema, { ...read, gesture: true, generation: 7, job: 'tentativa-privada' });
  rejects(c.DestinationSchema, { kind: 'agent', agentId: '', workspaceId: 'w' });
  for (const workspaceId of ['', 'x'.repeat(513), 'abc\nxyz']) {
    rejects(c.CatalogInputSchema, { version: 1, filter: 'all', workspaceId });
    rejects(c.DestinationSchema, { kind: 'workspace', workspaceId });
  }
  const row = { target, projectName: 'Núcleo', summary, generation: 7, at: at(7) };
  accepts(c.CatalogSchema, { ...catalog, rows: [row] });
  for (const projectName of ['C:\\privado', '/interno', 'nome\nprivado', 'x'.repeat(161)]) {
    rejects(c.RowSchema, { ...row, projectName });
  }
  rejects(c.HistoryInputSchema, { ...read, after: 0, through: 7, filters: { slice: 'B', id: 'privado' } });
  rejects(c.DetailInputSchema, { ...read, generation: 7, slice: 'plano-privado' });
  rejects(c.DetailInputSchema, { ...read, generation: 7, window: { wave: 'W2', from: at(1) } });
  accepts(c.WindowSchema, { from: at(9), to: at(24) });
  rejects(c.WindowSchema, { from: at(24), to: at(9) });
  const impact = { predecessors: ['A'], successors: ['D'], missing: ['A'], pending: ['D'] };
  rejects(c.DetailSchema, { ...detail, impact: { ...impact, ticket: 'privado' } });
  rejects(c.LiveSchema, { ...live(7), checkedAt: '2026-02-30T14:00:00.000Z' });
  for (const generation of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    rejects(c.PointSchema, point(generation));
  }
  accepts(c.PointSchema, point(1));
  rejects(c.PointSchema, point(1, -1));
  accepts(c.SummarySchema, { ...summary, phase: 'unknown' });
  rejects(c.SummarySchema, { ...summary, phase: 'nova' });
  const legacy = { ...row, summary: { ...summary, coverage: 'legacy' } };
  accepts(c.RowSchema, legacy);
  const job = {
    key: 'J1', slice: 'A', stage: 'RED', role: 'author', provider: 'codex', attempt: 1,
    wave: 'W1', state: 'active', previous: null, reason: null, reserved: at(3),
    started: at(4), ended: null, proof: 'pending', point: point(4),
  };
  const active = frame(7);
  active.waves.push({ key: 'W1', stage: 'RED', slices: ['A'], integrated: false, point: point(2) });
  active.jobs.push(job);
  active.slices[0].jobs.push('J1');
  active.slices[0].state = 'active';
  Object.assign(active, { active: 1, occupied: 1, remaining: 2 });
  accepts(c.FrameSchema, active);
  for (const invalid of [
    { ...job, agentId: 'privado' }, { ...job, wave: 'W9' }, { ...job, slice: 'Z' },
    { ...job, previous: 'J8' }, { ...job, started: at(2) },
  ]) rejects(c.FrameSchema, { ...active, jobs: [invalid] });
  rejects(c.FrameSchema, { ...active, jobs: [job, job] });
  const estimate = { medianMs: 900, minMs: 500, maxMs: 1200, count: 5 };
  accepts(c.LiveSchema, { ...live(7), estimate });
  rejects(c.LiveSchema, { ...live(7), estimate: { ...estimate, cost: 1 } });
  for (const mutate of [
    f => { f.summary.next.prompt = 'privado'; },
    f => { f.summary.reasons = [{ ...next, point: { ...point(1), hash: 'privado' } }]; },
    f => { f.slices[1].agentId = 'privado'; },
    f => { f.slices[1].key = 'B-privado'; },
    f => { f.slices[1].key = 'C'; },
    f => { f.slices[1].dependsOn = ['Z']; },
    f => { f.slices[0].dependsOn = ['D']; },
    f => { f.slices[0].jobs = ['J1']; },
    f => { f.active = 4; },
    f => { f.integrated = 5; },
    f => { f.occupied = -1; },
  ]) {
    const invalid = structuredClone(live(7));
    mutate(invalid.frame);
    rejects(c.LiveReplySchema, reply(invalid));
  }
}

function replayPage(first) {
  return {
    target, through: 101, first, prefix: ref(61), checkedAt: at(120),
    frames: Array.from({ length: Math.min(50, 102 - first) }, (_, i) => frame(first + i)),
    cursor: first === 101 ? null : ref(first + 1), coverage: 'full', reused: false,
  };
}

function checkReplay(c) {
  const first = replayPage(1);
  const last = replayPage(101);
  for (const page of [first, replayPage(51), last]) {
    accepts(c.ReplayPageSchema, page);
    accepts(c.ReplayPageSchema, { ...page, frames: [], reused: true });
    accepts(c.ReplayInputSchema, { ...read, through: 101, first: page.first, prefix: page.prefix });
    rejects(c.ReplayPageSchema, { ...page, reused: true });
    rejects(c.ReplayPageSchema, { ...page, frames: [] });
    for (const reused of [true, false]) {
      rejects(c.ReplayPageSchema, { ...page, reused, frames: reused ? [] : page.frames,
        cursor: page.cursor ? null : ref(55) });
    }
  }
  for (const offset of [0, 2, 50, 151]) {
    rejects(c.ReplayInputSchema, { ...read, through: 101, first: offset });
    rejects(c.ReplayPageSchema, { ...first, first: offset, frames: [], reused: true,
      cursor: offset + 49 < 101 ? ref(50) : null });
  }
  accepts(c.ReplayInputSchema, { ...read, through: 101, first: 51, cursor: first.cursor });
  rejects(c.ReplayInputSchema, { ...read, through: 101, first: 51, prefix: 'falso' });
  rejects(c.ReplayPageSchema, { ...first, prefix: 'falso' });
  const frames = first.frames;
  for (const invalid of [
    [...frames, frame(51)], frames.slice(0, 49), [frames[1], frames[0], ...frames.slice(2)],
    [frames[0], ...frames.slice(0, 49)], [...frames.slice(0, 49), frame(51)],
    [{ ...frame(1), estimate: null }, ...frames.slice(1)],
  ]) rejects(c.ReplayPageReplySchema, reply({ ...first, frames: invalid }));
  rejects(c.ReplayPageSchema, { ...last, frames: [frame(102)] });
  const privatePage = replayPage(51);
  privatePage.frames[49].slices[3].prompt = 'privado';
  rejects(c.ReplayPageSchema, privatePage);
}

// C29 verifica o transporte do recorte. O cálculo a partir do histórico cabe à fatia tempo.
function checkWave(c) {
  const selected = point(6, 2);
  const integrated = point(10, 3);
  const window = { wave: 'W2', from: at(9), to: at(24), selected, integrated, coverage: 'full', gaps: [] };
  const dependency = {
    kind: 'dependency', slice: 'D', job: null, start: at(9), end: at(24),
    from: point(5), to: integrated, ms: 900000, leftClipped: true, rightClipped: false, coverage: 'partial',
  };
  const human = {
    ...dependency, kind: 'human', slice: null, start: at(10), end: at(13), from: point(7), to: point(8),
    ms: 180000, leftClipped: false, coverage: 'full',
  };
  const wave = { window, longest: [dependency, human], open: [], coverage: 'partial' };
  const balance = {
    waves: [wave], outcome: 'delivered', receipt: point(15), decisions: [point(7)], corrections: [],
    longest: wave.longest, question: 'dependency', coverage: 'partial',
  };
  accepts(c.BalanceSchema, balance);
  accepts(c.BalanceSchema, { ...balance, outcome: 'adverse', receipt: null });
  accepts(c.WaveBalanceSchema, { ...wave, longest: [{ ...dependency, rightClipped: true, to: point(11) }] });
  accepts(c.WaveWindowSchema, { ...window, to: null, integrated: null, coverage: 'partial', gaps: ['gap'] });
  const open = { ...dependency, end: null, to: null, ms: null };
  accepts(c.WaveBalanceSchema, { ...wave, longest: [], open: [open] });
  rejects(c.WaveBalanceSchema, { ...wave, longest: [open] });
  rejects(c.WaveWindowSchema, { ...window, to: at(8) });
  rejects(c.BalanceSchema, { ...balance, waves: [{ ...wave, window: {
    ...window, selected: { ...selected, file: 'privado' },
  } }] });
  const event = { point: selected, at: at(9), type: 'waveSelected', wave: 'W2',
    slice: null, job: null, reason: null, related: null };
  accepts(c.FactSchema, event);
  accepts(c.FactSchema, { ...event, type: 'waveIntegrated', point: integrated, at: at(24) });
  const withoutWave = { ...event };
  delete withoutWave.wave;
  rejects(c.FactSchema, withoutWave);
  rejects(c.FactSchema, { ...withoutWave, type: 'waveIntegrated' });
  rejects(c.FactSchema, { ...event, type: 'phase' });
}

test('Ordena projetos e preserva contexto, foco, pausa, diferenças e validade das conexões', async () => {
  const [model, contract, checks] = await loadShared();
  checkCatalog(model);
  checkChanges(model);
  checkInteraction(model);
  checkContracts(contract);
  checkReplay(contract);
  checkWave(contract);
  assert.deepEqual(checks.default.test.include, ['shared/checks.ts']);
  assert.equal(checks.default.test.globals, true);
  assert.equal(checks.default.test.passWithNoTests, false);
});
