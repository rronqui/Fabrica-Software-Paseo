import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { digest } from '../core/factory-config.mjs';
import { recordFailure } from '../core/factory-proof.mjs';
import { classifyFailure } from '../core/factory-recovery.mjs';
import { estimateRemaining, factoryReport } from '../core/factory-report.mjs';
import { checkpointTransition, verifyFactStep } from '../core/factory-state.mjs';
import { reportView } from '../core/factory-wave.mjs';
import { gateNames } from '../core/validation.mjs';

const at = minute => new Date(Date.UTC(2026, 11, 1, 14) + minute * 60000).toISOString();
const id = i => 'privado-' + i;
const bound = ({ assignmentId, revision }) => ({ assignmentId, revision });
const point = (generation, position) => ({ generation, position });
const wave = { wave: 'W2' };
const dependency = s => s.kind === 'dependency' && s.slice === 'D';
const report = c => factoryReport(c.snapshot, c.transitions, reportView(c.snapshot));
const sample = c => ({ ...c.snapshot, transitions: c.transitions });

function prefix(c, g) {
  const frames = c.frames.slice(0, g);
  return { ...c, snapshot: frames.at(-1), frames, transitions: c.transitions.slice(0, g) };
}

// H em memória. O motor produz e confere os fatos. Só o relógio e os
// retornos das execuções são controlados. O recibo passa pelo reportView.
function history({ split = false, clarify = true, runId = 'privado-H', finish = 42,
  adverse = false, reopen = false, withdraw = false } = {}) {
  const graph = [[], [0], [0], [1, 2]].map((parents, i) => ({
    id: id(i), dependsOn: parents.map(id), resources: [], tests: [id(i) + '.test.mjs'], sources: [id(i) + '.mjs'],
  }));
  const tests = graph.flatMap(r => r.tests), sources = graph.flatMap(r => r.sources);
  const files = [...tests, ...sources].sort();
  const hashes = Object.fromEntries(files.map(f => [f, digest(f)]));
  const revision = digest(hashes);
  const state = {
    runId, root: '/privado-raiz', rootId: ['1', '42'], phase: 'implementation',
    routing: { version: 3, rule: 2, kind: 'real', risk: 'high', route: 'short', dataClass: 'internal',
      graph, eligibility: [
        ...graph.flatMap(({ id: sliceId }) => ['RED', 'GREEN'].map(assignment => ({ assignment, sliceId }))),
        ...['review-technical', 'review-requirements', 'validate'].map(assignment => ({ assignment, sliceId: 'global' })),
      ], parallelism: { workspace: 'shared' } },
    alignment: { status: 'READY', decisions: [] }, scheduler: { capacity: 2 }, limit: 100,
    baseline: { files: {}, digest: digest({}) }, current: { files: hashes, digest: revision },
    files, tests, sources, documents: [], jobs: [], pending: [], waves: [],
    slices: graph.map(({ id }, i) => ({ id, state: i ? 'waiting' : 'ready', reason: null, wait: 0 })),
    progress: graph.map(({ id }) => ({ taskId: id, attempt: 0, reentryIds: [] })),
  };
  state.routing.digest = digest(state.routing);
  const frames = [], seen = new Map(), marks = {};
  function save(minute, extra = []) {
    const prior = frames.at(-1)?.value;
    state.generation = frames.length + 1;
    const row = checkpointTransition(prior, state, extra, seen);
    for (const f of row.facts) if (f.source === 'local') f.at = at(minute);
    row.at = at(minute);
    state.transition = row;
    for (const [key, fact] of verifyFactStep(prior, state, seen)) seen.set(key, fact);
    frames.push({ version: row.generation, value: structuredClone(state) });
    return row.generation;
  }
  function cut() {
    const transitions = frames.map(f => f.value.transition);
    const edition = digest([state.rootId, runId, state.routing.digest, state.baseline.digest, transitions[0]]);
    return { c: { frames, snapshot: frames.at(-1), transitions, edition, coverage: 'full' }, marks };
  }
  function select(indices, minute, key = 'RED') {
    state.waves.push({ id: 'wave-' + state.waves.length, ids: indices.map(id), key, capacity: 2,
      queued: [], peaks: { RED: 0, GREEN: 0 }, reentries: 0, conflict: false, saturation: false });
    return save(minute);
  }
  function integrate(minute) {
    const w = state.waves.at(-1);
    w.integrated = true;
    w.proof = { revision, tests: Object.fromEntries(tests.map(f => [f, hashes[f]])) };
    for (const row of state.slices) if (w.ids.includes(row.id)) row.state = 'integrated';
    for (const [i, row] of state.slices.entries()) {
      if (row.state === 'waiting' && graph[i].dependsOn.every(parent =>
        state.slices.some(p => p.id === parent && p.state === 'integrated'))) row.state = 'ready';
    }
    return save(minute);
  }
  function job(i, key, start, end) {
    const assignmentId = 'privado-job-' + (state.jobs.length + 1);
    const global = i === null, sliceId = global ? 'global' : id(i);
    const review = key.startsWith('review-');
    const j = { sliceId, taskId: sliceId, assignmentId, routingKey: key, revision, output: revision,
      phase: review ? 'REVIEW' : global ? 'VALIDATE' : key, started: at(start), ended: at(end),
      adapter: 'paseo', authority: 'privado', executionId: 'exec-' + assignmentId,
      executionProof: { kind: 'correlated-v1' }, responseDigest: digest(assignmentId),
      processed: true, valid: true, state: 'completed', attempt: 0, executionAttempt: 1,
      writes: global ? [] : key === 'RED' ? graph[i].tests : graph[i].sources,
      result: { assignment: assignmentId, revision, status: global ? 'PASS' : 'PROPOSED',
        evidence: 'privado-evidencia', ...(global && { findings: [] }) } };
    if (review) Object.assign(j, { role: 'peer-reviewer', axis: key.slice(7) });
    if (!global) {
      j.proof = { expected: key, tests: { [tests[i]]: hashes[tests[i]] } };
      j.proofDigest = digest(j.proof);
    }
    state.jobs.push(j);
    return j;
  }
  const activity = jobs => jobs.flatMap(j => ['active', 'end'].map(type => ({
    ...bound(j), type, id: type + '-' + j.assignmentId, source: 'executor',
    at: type === 'active' ? j.started : j.ended,
  })));
  function red(indices, minute) {
    const jobs = indices.map(i => job(i, 'RED', minute, minute + 0.25));
    for (const i of indices) state.slices[i].state = 'redReview';
    save(minute + 0.25, activity(jobs));
    for (const j of jobs) {
      j.acceptance = { proofDigest: j.proofDigest };
      j.acceptanceDigest = digest([j.assignmentId, j.acceptance]);
    }
    for (const i of indices) state.slices[i].state = 'green';
    state.waves.at(-1).key = 'GREEN';
    save(minute + 0.5);
  }
  function green(indices, start, end) {
    const jobs = indices.map(i => job(i, 'GREEN', start, end));
    for (const i of indices) state.slices[i].state = 'proved';
    save(end, activity(jobs));
    return jobs;
  }
  const pause = (type, t, waitId) => ({ type, at: at(t), id: type + '-' + waitId,
    source: 'local', kind: 'operational', waitId });
  save(0);
  save(0.25, [pause('wait', 0.25, 'fila')]);
  save(0.75, [pause('resume', 0.75, 'fila')]);
  select([0], 1);
  red([0], 2);
  green([0], 3, 5);
  integrate(6);
  const group = split ? [1] : [1, 2];
  marks.selected = select(group, 9);
  red(group, 9.5);
  const [b] = green(group, 11, 21);
  marks.tick = save(22);
  marks.integrated = integrate(24);
  if (withdraw) {
    b.executionProof.invalidated = true;
    b.refuted = state.refutation = { assignmentId: b.assignmentId, reason: 'conflict' };
    b.valid = false;
    state.finished = at(25);
    save(25);
    return cut();
  }
  if (split) {
    select([2], 25);
    if (adverse) {
      state.waves.at(-1).conflict = true;
      state.finished = at(26);
      save(26);
      return cut();
    }
    red([2], 25);
    green([2], 26, 27);
    integrate(28);
  }
  select([3], 29);
  red([3], 29);
  const failed = job(3, 'GREEN', 30, 31);
  delete failed.proof;
  const detail = { ...bound(failed), exitCode: 1, message: 'privado-falha',
    assertion: 'privado-asserção', tests: graph[3].tests };
  failed.proofFailure = { ...detail, evidenceDigest: digest(detail) };
  recordFailure(failed, 'PROOF_FAILED', 1);
  state.slices[3].state = 'blocked';
  marks.failure = save(31, activity([failed]));
  if (clarify) {
    const control = { ...bound(failed), phase: 'GREEN', sliceId: id(3), name: 'tests',
      status: 'FAIL', origin: 'CODIGO', file: sources[3], evidence: 'privado-causa' };
    const classification = classifyFailure(failed, { control });
    const { evidenceDigest } = classification;
    save(31.5, [{ ...bound(failed), type: 'failure', source: 'local', at: at(31.5),
      id: evidenceDigest, incidentId: evidenceDigest, evidenceDigest, classification }]);
  }
  function retry(i, old, t) {
    const next = job(i, 'GREEN', t, t + 1);
    const previous = old.assignmentId;
    Object.assign(next, { previousAssignmentId: previous, reentryId: previous, attempt: 1,
      executionAttempt: 2, retryReason: { reason: 'privado-motivo', diagnostic: old.diagnostic?.evidenceDigest } });
    state.progress[i].attempt++;
    state.progress[i].reentryIds.push(previous);
    state.slices[i].state = 'proved';
    return save(t + 1, activity([next]));
  }
  marks.restore = retry(3, failed, 32);
  marks.d = integrate(34);
  state.phase = 'review';
  save(35);
  const reviews = ['technical', 'requirements'].map(axis => job(null, 'review-' + axis, 35, 36));
  if (reopen) {
    const review = reviews[0];
    review.result.status = 'BLOCKED';
    review.result.findings.push({ priority: 1, file_path: sources[1] });
    recordFailure(review, 'QUALITY_BLOCKED');
    save(36, activity(reviews));
    const correction = { origin: 'request', sliceId: id(1), previousAssignmentId: b.assignmentId,
      revision, policyDigest: state.routing.digest, reason: 'privado-revisao' };
    state.phase = 'implementation';
    state.reopening = { ...correction, sliceIds: [id(1), id(3)], firstPhase: 'GREEN' };
    for (const i of [1, 3]) state.slices[i].state = 'stale';
    const d = state.jobs.findLast(j => j.sliceId === id(3));
    for (const j of [b, d, ...reviews]) j.stale = { ...correction, previousAssignmentId: j.assignmentId };
    select([1], 37, 'GREEN');
    marks.reopen = save(38);
    retry(1, b, 38);
    d.revalidated = { wave: state.waves.at(-1).id, proofDigest: d.proofDigest, correction: d.stale };
    delete d.stale;
    delete state.reopening;
    state.reviewRound = 2;
    state.slices[3].state = 'integrated';
    integrate(40);
    return cut();
  }
  save(36, activity(reviews));
  state.phase = 'validation';
  save(37);
  const validator = job(null, 'validate', 37, 38);
  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: 'privado-' + name }]));
  validator.result.gates = gates;
  save(38, activity([validator]));
  state.phase = 'promotion';
  save(39);
  marks.promotion = save(40, [{ type: 'interrupt', id: 'interrompida', at: at(40), source: 'local' }]);
  state.phase = 'closed';
  state.finished = at(finish);
  state.delivery = { status: 'APPROVED', revision, validator: validator.executionId,
    sourceDigest: validator.responseDigest, findings: [], format: 'object', gates };
  save(finish);
  return cut();
}

const key = p => p.generation + '/' + p.position;
const native = (c, p) => c.transitions[p.generation - 1].facts[p.position];
const end = c => c.snapshot.version;
function pages(read, c, { through = end(c), after = 0, limit = 50, filters } = {}) {
  const all = [];
  let offset = 0;
  for (;;) {
    const page = read(c, { through, after, limit, offset, ...(filters && { filters }) });
    assert.ok(page.events.length <= limit);
    assert.ok(['full', 'partial', 'unknown'].includes(page.coverage));
    for (const event of page.events) {
      const { generation, position } = event.point;
      assert.ok(Number.isSafeInteger(generation) && generation > after && generation <= through);
      assert.ok(Number.isSafeInteger(position) && position >= 0);
      const last = all.at(-1)?.point;
      assert.ok(!last || generation > last.generation ||
        generation === last.generation && position > last.position);
      assert.equal(Object.hasOwn(event, 'wave'), ['waveSelected', 'waveIntegrated'].includes(event.type));
      all.push(event);
    }
    if (page.nextOffset === null) break;
    assert.equal(page.events.length, limit);
    assert.equal(page.nextOffset, offset + limit);
    offset = page.nextOffset;
  }
  assert.doesNotMatch(JSON.stringify(all), /privado-/);
  return all;
}

test('Cada salto do quadro identifica o mesmo fato na comparação paginada e no histórico filtrado', async () => {
  const { projectMonitor } = await import('../core/monitor.mjs');
  const { monitorHistory } = await import('../core/monitor-history.mjs');
  const { c, marks } = history();
  const frame = generation => projectMonitor(c, { alias: 'D1', generation });
  const all = pages(monitorHistory, c);
  const byPoint = new Map(all.map(e => [key(e.point), e]));
  const review = frame(marks.selected + 1);
  const actions = review.summary.reasons.filter(a => a.verb === 'accept');
  assert.deepEqual(actions.map(a => a.slice), ['B', 'C']);
  for (const { slice, point } of actions) {
    const event = byPoint.get(key(point));
    assert.deepEqual([event?.type, event?.slice, event?.job], ['phase', slice, null], key(point));
    const filtered = pages(monitorHistory, c, { after: marks.selected, through: review.generation,
      filters: { slice }, limit: 1 });
    assert.deepEqual(filtered.find(e => key(e.point) === key(point)), event);
  }
  for (const s of frame(marks.integrated).slices.slice(1, 3)) {
    const e = byPoint.get(key(s.point));
    assert.deepEqual([e?.type, e?.slice, e?.job], ['integration', s.key, null]);
  }
  for (let g = 1; g <= end(c); g++) {
    const f = frame(g);
    for (const j of f.jobs) {
      const e = byPoint.get(key(j.point));
      assert.deepEqual([e?.job, e?.slice], [j.key, j.slice], 'Tentativa ' + j.key + ' em ' + g);
    }
    for (const s of f.slices) {
      if (s.point === null) continue;
      const e = byPoint.get(key(s.point));
      assert.deepEqual([e?.slice, e?.job], [s.key, null], 'Fatia ' + s.key + ' em ' + g);
    }
  }
});

test('Reconstrói cortes, mudanças, dependências e tempos comprovados com cobertura e estimativa elegível', async () => {
  const url = new URL('../core/monitor-history.mjs', import.meta.url);
  if (!existsSync(url)) assert.fail('Falta core/monitor-history.mjs');
  const { monitorWaveWindow: windowOf, monitorTiming: timing, monitorBalance: balance,
    monitorHistory: read, monitorEstimate: estimate } = await import(url.href);
  for (const fn of [windowOf, timing, balance, read, estimate]) assert.equal(typeof fn, 'function');

  const { c, marks: m } = history();
  const g = end(c), original = structuredClone(c);
  const oracle = report(c);
  assert.equal(oracle.status, 'delivered');
  assert.equal(oracle.rework[0].reason, 'assertion');
  const all = pages(read, c);
  const byPoint = new Map(all.map(e => [key(e.point), e]));
  assert.deepEqual(pages(read, c, { limit: 3 }), all);
  assert.deepEqual(pages(read, c, { after: m.tick - 1, through: m.tick }), []);
  assert.deepEqual(pages(read, c, { after: m.selected, through: m.integrated }),
    all.filter(e => e.point.generation > m.selected && e.point.generation <= m.integrated));
  for (const type of ['open', 'decision', 'failure', 'resolved', 'reentry', 'integration', 'finish']) {
    assert.ok(all.some(e => e.type === type), 'marco ausente ' + type);
  }
  for (const field of ['slice', 'job', 'incident']) {
    const prop = field === 'incident' ? 'reason' : field;
    const value = field === 'slice' ? 'D' : all.find(e => e[prop] != null)?.[prop];
    assert.ok(value);
    const expected = all.filter(e => e[prop] === value);
    assert.ok(expected.length);
    assert.deepEqual(pages(read, c, { limit: 1, filters: { [field]: value } }), expected);
  }
  const implementation = all.filter(e => c.frames[e.point.generation - 1].value.phase === 'implementation');
  assert.deepEqual(pages(read, c, { limit: 2, filters: { phase: 'implementation' } }), implementation);

  // Forçar a quebra dentro de uma única geração e deduplicar na seguinte.
  const many = prefix(structuredClone(c), 3);
  const pairs = Array.from({ length: 30 }, (_, i) => ['wait', 'resume'].map((type, n) => ({
    type, id: type + '-op-' + i, source: 'local', kind: 'operational', waitId: 'op-' + i,
    at: at((2 * i + n + 1) / 1000),
  }))).flat();
  many.transitions[1].facts.unshift(...pairs);
  many.transitions[2].facts.push(...structuredClone(pairs));
  const fifty = read(many, { after: 1, through: 3, offset: 0, limit: 50 });
  assert.equal(fifty.events.length, 50);
  assert.equal(fifty.events.at(-1).point.generation, 2);
  assert.equal(fifty.nextOffset, 50);
  const delta = pages(read, many, { after: 1 });
  assert.deepEqual(delta, pages(read, many, { after: 1, limit: 7 }));
  assert.deepEqual(delta.filter(e => ['wait', 'resume'].includes(e.type)).map(e => e.point),
    [...Array.from({ length: 61 }, (_, i) => point(2, i)), point(3, 0)]);
  for (const limit of [0, 51]) assert.throws(() => read(c, { after: 0, through: g, offset: 0, limit }));

  // Nenhum cálculo em um prefixo pode enxergar a decisão, prova ou fim seguinte.
  for (let n = 1; n <= g; n++) {
    const only = prefix(structuredClone(c), n);
    const r = report(only), actual = timing(c, n);
    assert.deepEqual(actual, timing(only, n));
    assert.equal(actual.elapsedMs, r.metrics.observedMs.value);
    assert.deepEqual(pages(read, c, { through: n }), pages(read, only));
    if (n < g) assert.equal(balance(c, n), null);
    if (n >= m.selected) assert.deepEqual(windowOf(c, n, 'W2'), windowOf(only, n, 'W2'));
    for (const s of [...actual.spans, ...actual.open, ...actual.longest]) {
      for (const p of [s.from, s.to]) if (p) assert.ok(p.generation <= n);
      if (s.ms !== null) assert.ok(Number.isSafeInteger(s.ms) && s.ms > 0);
    }
  }
  assert.throws(() => windowOf(c, m.selected - 1, 'W2'), { code: 'MISSING' });
  assert.throws(() => timing(c, g + 1), { code: 'MISSING' });
  assert.throws(() => timing(c, g, { from: at(24), to: at(9) }));
  assert.throws(() => timing(c, g, { ...wave, from: at(9), to: at(24) }));

  const selected = point(m.selected, c.transitions[m.selected - 1].facts.length + 2);
  const integrated = point(m.integrated, c.transitions[m.integrated - 1].facts.length + 3);
  const w = windowOf(c, g, 'W2');
  assert.deepEqual(w, { ...wave, from: at(9), to: at(24), selected, integrated, coverage: 'full', gaps: [] });
  const links = all.filter(e => e.wave === 'W2');
  assert.deepEqual(links.map(e => [e.type, e.point, e.at]),
    [['waveSelected', selected, at(9)], ['waveIntegrated', integrated, at(24)]]);
  const before = windowOf(c, m.tick, 'W2');
  assert.deepEqual([before.from, before.to, before.selected, before.integrated, before.coverage],
    [at(9), null, selected, null, 'partial']);
  function openOnly(t) {
    const pending = t.open.find(dependency);
    assert.ok(pending);
    assert.equal(pending.end, null);
    assert.equal(pending.to, null);
    assert.ok(!t.longest.some(dependency));
  }
  openOnly(timing(c, m.tick, wave));
  const total = timing(c, g), section = timing(c, g, wave);
  assert.equal(total.unionMs, oracle.metrics.activeMs.value);
  assert.equal(total.effortMs, oracle.metrics.effortMs.value);
  const concurrent = timing(c, g, { from: at(11), to: at(21) });
  assert.deepEqual([concurrent.elapsedMs, concurrent.unionMs, concurrent.effortMs], [600000, 600000, 1200000]);
  const executions = concurrent.spans.filter(s => s.kind === 'execution');
  assert.deepEqual(executions.map(s => s.slice).sort(), ['B', 'C']);
  assert.ok(executions.every(s => s.ms === 600000 && !s.leftClipped && !s.rightClipped));
  const pauses = total.spans.filter(s => ['human', 'operational'].includes(s.kind));
  assert.ok(pauses.every(s => s.slice === null && s.job === null));
  assert.deepEqual(pauses.filter(s => s.kind === 'operational').map(s => s.ms), [30000]);
  const human = total.longest.find(s => s.kind === 'human');
  assert.deepEqual([human.ms, human.start, human.end], [180000, at(39), at(42)]);
  assert.equal(native(c, human.from).waitId, native(c, human.to).waitId);
  assert.equal(native(c, human.from).type, 'wait');
  assert.equal(native(c, human.to).type, 'resume');
  assert.ok(timing(c, m.promotion).open.some(s => s.kind === 'human' && s.end === null));
  assert.ok(!section.spans.some(s => s.kind === 'human' && s.ms === 900000));
  const d = section.longest.find(dependency);
  assert.deepEqual(section.longest.filter(dependency), [d]);
  assert.deepEqual([d.start, d.end, d.ms, d.leftClipped, d.rightClipped, d.coverage],
    [at(9), at(24), 900000, true, false, 'partial']);
  const fullD = total.spans.find(dependency);
  assert.equal(fullD.ms, 1440000);
  assert.deepEqual([d.from, d.to], [fullD.from, fullD.to]);
  assert.equal(d.from.generation, 1);
  assert.equal(d.to.generation, m.integrated);
  for (const p of [d.from, d.to]) assert.ok(byPoint.has(key(p)));
  const clipped = concurrent.spans.find(dependency);
  assert.deepEqual([clipped.ms, clipped.leftClipped, clipped.rightClipped], [600000, true, true]);
  assert.ok(!timing(c, g, { from: at(24), to: at(28) }).spans.some(dependency));

  const final = balance(c, g), focused = balance(c, g, wave);
  assert.equal(final.outcome, 'delivered');
  assert.equal(final.receipt.generation, g);
  assert.ok(byPoint.has(key(final.receipt)));
  assert.ok(final.decisions.length > 0);
  for (const p of final.decisions) assert.equal(byPoint.get(key(p)).type, 'decision');
  assert.deepEqual(final.longest, total.longest);
  assert.deepEqual(final.waves.map(r => r.window.wave), ['W1', 'W2', 'W3']);
  for (const row of final.waves) {
    const name = row.window.wave;
    const { longest, open, coverage } = timing(c, g, { wave: name });
    assert.deepEqual(row, { window: windowOf(c, g, name), longest, open, coverage });
  }
  assert.deepEqual(focused.waves, [final.waves[1]]);
  assert.deepEqual(focused.longest, section.longest);
  assert.deepEqual(focused.waves[0].longest.find(dependency), d);
  const free = balance(c, g, { from: at(11), to: at(21) });
  assert.deepEqual(free.waves, []);
  assert.deepEqual(free.longest, concurrent.longest);
  assert.ok(['dependency', 'wait', 'correction', 'coverage'].includes(final.question));
  assert.doesNotMatch(JSON.stringify([final, focused, total]), /privado-/);

  // A junção não libera D apenas porque B foi integrada.
  const { c: late, marks: lm } = history({ split: true });
  openOnly(timing(late, lm.integrated, wave));
  const later = balance(late, end(late), wave).waves[0].longest.find(dependency);
  assert.deepEqual([later.ms, later.leftClipped, later.rightClipped, later.coverage],
    [900000, true, true, 'partial']);
  assert.ok(later.to.generation > lm.integrated);
  const { c: blocked } = history({ split: true, adverse: true });
  const adverse = balance(blocked, end(blocked), wave);
  assert.equal(adverse.outcome, 'adverse');
  assert.equal(adverse.receipt, null);
  openOnly(adverse.waves[0]);
  assert.ok(!adverse.longest.some(dependency));
  const { c: revised, marks: rm } = history({ reopen: true });
  const atReopen = timing(revised, rm.reopen);
  assert.deepEqual(atReopen.open.filter(dependency).map(s => [s.start, s.end, s.to]),
    [[at(37), null, null]]);
  assert.deepEqual(atReopen.longest.filter(dependency).map(s => [s.start, s.end, s.ms]),
    [[at(0), at(24), 1440000]]);
  assert.ok(atReopen.longest.every(s => s.end != null && s.to != null));
  assert.deepEqual(timing(revised, end(revised)).spans.filter(dependency).map(s => [s.start, s.end, s.ms]),
    [[at(0), at(24), 1440000], [at(37), at(40), 180000]]);
  assert.ok(pages(read, revised, { after: rm.reopen }).some(e => e.type === 'integration'));

  // A causa só aparece com a confirmação vinculada. Refazer sem esse fato
  // conserva o par, mas não autoriza atribuir a falha ao implementador.
  const { c: uncertain, marks: um } = history({ clarify: false });
  const unclear = balance(uncertain, end(uncertain));
  assert.equal(report(uncertain).rework[0].reason, null);
  const names = c.snapshot.value.jobs.map((j, i) => [j, 'J' + (i + 1)])
    .filter(([j]) => j.sliceId === id(3) && j.phase === 'GREEN').map(([, name]) => name);
  for (const result of [final, unclear]) {
    assert.equal(result.corrections.length, 1);
    const pair = result.corrections[0];
    assert.deepEqual([pair.before, pair.after], names);
    const source = result === final ? c : uncertain;
    assert.ok(pages(read, source).some(e => key(e.point) === key(pair.point)));
  }
  assert.ok(final.corrections[0].reason && final.corrections[0].reason !== 'unknown');
  assert.ok([null, 'unknown'].includes(unclear.corrections[0].reason));
  const range = { after: um.failure - 1, through: um.restore };
  const changes = pages(read, uncertain, range);
  assert.deepEqual(changes.filter(e => ['failure', 'resolved'].includes(e.type)).map(e => e.type),
    ['failure', 'resolved']);
  const missing = structuredClone(uncertain);
  const row = missing.transitions[um.restore - 1];
  row.facts = row.facts.filter(f => f.type !== 'restore');
  const gap = read(missing, { ...range, offset: 0, limit: 50 });
  assert.ok(gap.events.some(e => e.type === 'failure'));
  assert.ok(!gap.events.some(e => e.type === 'resolved'));
  assert.notEqual(gap.coverage, 'full');

  const { c: withdrawn, marks: wm } = history({ withdraw: true });
  assert.deepEqual(timing(withdrawn, wm.integrated), timing(c, m.integrated));
  const revisedTime = timing(withdrawn, end(withdrawn));
  assert.ok(pages(read, withdrawn).some(e => e.type === 'refute'));
  assert.notEqual(revisedTime.coverage, 'full');
  assert.ok(!revisedTime.spans.some(s => s.slice === 'B' && s.kind === 'execution' && s.ms === 600000));
  assert.notEqual(revisedTime.effortMs, timing(withdrawn, wm.integrated).effortMs);

  for (const change of [{ kind: 'human' }, { waitId: 'outra' }]) {
    const malformed = structuredClone(c);
    Object.assign(malformed.transitions[2].facts[0], change);
    const result = timing(malformed, g);
    assert.notEqual(result.coverage, 'full');
    assert.ok(!result.longest.some(s => s.kind === 'operational'));
  }
  const tied = prefix(structuredClone(c), 4);
  tied.transitions[2].facts.unshift({ type: 'wait', id: 'wait-outra', source: 'local',
    kind: 'operational', waitId: 'outra', at: at(0.5) });
  tied.transitions[3].facts.push({ type: 'resume', id: 'resume-outra', source: 'local',
    kind: 'operational', waitId: 'outra', at: at(1) });
  const ranked = timing(tied, 4).longest.filter(s => s.kind === 'operational');
  assert.deepEqual(ranked.map(s => [s.start, s.ms]), [[at(0.25), 30000]]);
  const removed = structuredClone(c);
  removed.transitions[3].facts.push({ type: 'refute', id: 'retirada', source: 'local',
    refId: removed.transitions[2].facts[0].id, at: at(1) });
  assert.equal(timing(removed, 3).longest.find(s => s.kind === 'operational').ms, 30000);
  assert.ok(!timing(removed, 4).longest.some(s => s.kind === 'operational'));

  for (const [time, reason] of [[null, 'gap'], [at(8), 'clock']]) {
    const broken = structuredClone(c);
    broken.transitions[m.integrated - 1].at = time;
    const invalid = windowOf(broken, g, 'W2');
    assert.equal(invalid.to, null);
    assert.notEqual(invalid.coverage, 'full');
    assert.ok(invalid.gaps.includes(reason));
    const part = timing(broken, g, wave);
    assert.equal(part.elapsedMs, null);
    assert.deepEqual(part.longest, []);
    assert.ok(!part.spans.some(s => s.end !== null && s.ms !== null));
    const limited = balance(broken, g, wave);
    assert.deepEqual(limited.longest, []);
    assert.deepEqual(limited.waves[0].longest, []);
    assert.deepEqual(limited.waves[0].window, invalid);
  }
  const brokenReceipt = structuredClone(c);
  brokenReceipt.snapshot.value.delivery.revision = digest('outra');
  assert.throws(() => reportView(brokenReceipt.snapshot));
  assert.throws(() => balance(brokenReceipt, g), { code: 'INVALID' });

  // M. O marco da implementação com A integrada começa às 14h06.
  const current = prefix(c, m.selected);
  const cycles = [50, 43, 55, 46, 48, 60].map(finish =>
    history({ runId: 'amostra-' + finish, finish }).c);
  function check(input, rows, count) {
    const expected = estimateRemaining(input.snapshot, rows.map(sample));
    assert.equal(expected?.count ?? 0, count);
    assert.deepEqual(estimate(input, rows, 'live'), expected ?? null);
  }
  const four = cycles.slice(0, 4), five = cycles.slice(0, 5);
  check(current, four, 0);
  check(current, [...four, structuredClone(four[0])], 0);
  check(current, five, 5);
  assert.deepEqual(estimate(current, five, 'live'),
    { medianMs: 42 * 60000, minMs: 37 * 60000, maxMs: 49 * 60000, count: 5 });
  check(current, cycles, 6);
  check(current, [...cycles, structuredClone(cycles[0])], 6);
  check(prefix(c, m.d), cycles, 6);
  check(c, cycles, 0);
  for (const mode of ['replay', 'stale', 'catalog']) assert.equal(estimate(current, cycles, mode), null);
  for (const change of [
    s => { s.rootId = ['1', '43']; }, s => { s.root = '/outra'; },
    s => { s.routing.kind = 'drill'; }, s => { s.routing.dataClass = 'synthetic'; },
    s => { s.routing.risk = 'low'; }, s => { s.routing.parallelism.workspace = 'worktree'; },
    s => { s.routing.rule = 1; }, s => { s.routing.version = 2; },
    s => { s.slices.pop(); }, s => { s.refutation = { reason: 'conflict' }; },
  ]) {
    const other = structuredClone(cycles[4]);
    for (const f of other.frames) change(f.value);
    check(current, [...four, other], 0);
  }
  const drill = structuredClone(current);
  for (const f of drill.frames) f.value.routing.kind = 'drill';
  check(drill, cycles, 0);
  const inconsistent = structuredClone(c);
  inconsistent.frames[m.selected - 1].version++;
  assert.throws(() => windowOf(inconsistent, g, 'W2'), { code: 'INVALID' });
  const old = c.frames[6];
  const legacy = { coverage: 'legacy', edition: null, frames: [old], transitions: [], snapshot: old };
  for (const call of [() => timing(legacy, 7), () => balance(legacy, 7), () => windowOf(legacy, 7, 'W1'),
    () => read(legacy, { after: 0, through: 7, offset: 0, limit: 50 })]) {
    assert.throws(call, { code: 'INCOMPATIBLE' });
  }
  assert.equal(estimate(legacy, cycles, 'live'), null);
  assert.deepEqual(c, original);
});
