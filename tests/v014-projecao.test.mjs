import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const marker = 'privado-projecao-614';
const alias = 'D17';
const keys = ['A', 'B', 'C', 'D'];
const parents = [[], ['A'], ['A'], ['B', 'C']];
const phases = ['implementation', 'integration', 'review', 'validation', 'promotion', 'closed'];
const prep = ['draft', 'requirements', 'architecture'];
const axes = ['review-technical', 'review-requirements'];
const stages = ['RED', 'accept', 'GREEN', 'integration', ...axes, 'validate', 'promote'];
const verbs = { 'wave next': 'next', 'wave resume': 'resume', 'retry-absent': 'retry' };
const byStage = (frame, stage, slice) => frame.jobs.filter(j => j.stage === stage && j.slice === slice);

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freeze(child);
  }
  return value;
}

// Oráculo de §25.3 independente do plugin. Conferir tanto as chaves como os valores,
// inclusive em ações secundárias, datas, referências e campos normalmente nulos.
function publicFrame(frame) {
  function exact(row, names) {
    assert.deepEqual(Object.keys(row).sort(), names.split(' ').sort());
  }
  function choice(value, words) {
    assert.ok(words.split(' ').includes(value), 'valor fora do catálogo público');
  }
  function date(value) {
    if (value !== null) assert.ok(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value)
      && Number.isFinite(Date.parse(value)));
  }
  function count(value) {
    assert.ok(value === null || Number.isSafeInteger(value) && value >= 0);
  }
  function point(p) {
    if (p === null) return;
    exact(p, 'generation position');
    assert.ok(Number.isSafeInteger(p.generation) && p.generation > 0 && p.generation <= frame.generation);
    assert.ok(Number.isSafeInteger(p.position) && p.position >= 0);
  }
  const reason = value => {
    if (value !== null) choice(value, 'requirement review promotion dependency capacity resource proof correction revalidation conflict absence uncertain missing clock gap legacy ineligible unknown');
  };
  const role = value => choice(value, 'owner coordinator reviewer author developer architect validator unknown');
  const stage = value => assert.ok([...prep, ...stages, 'unknown'].includes(value));
  const state = value => choice(value, 'pending waiting ready reserved reconciling active completed absent failed invalid refuted blocked redReview green proved stale integrated unknown');
  const slice = value => assert.ok(keys.includes(value));
  const phase = value => assert.ok(['preparation', ...phases, 'unknown'].includes(value));
  exact(frame, 'generation at summary route stages waves slices jobs capacity occupied active remaining integrated total gaps');
  date(frame.at);
  for (const field of ['capacity', 'occupied', 'active', 'remaining', 'integrated', 'total']) count(frame[field]);
  frame.route.forEach(phase);
  frame.stages.forEach(stage);
  frame.gaps.forEach(reason);
  const s = frame.summary;
  exact(s, 'alias kind opened phase outcome group impact waitingSince next reasons coverage');
  assert.equal(s.alias, alias);
  choice(s.kind, 'real drill unknown');
  date(s.opened);
  phase(s.phase);
  choice(s.outcome, 'open delivered adverse unknown');
  choice(s.group, 'decision blocked normal closed unknown');
  count(s.impact);
  date(s.waitingSince);
  choice(s.coverage, 'full partial legacy unknown');
  for (const a of [s.next, ...s.reasons]) {
    exact(a, 'verb role slice reason point');
    choice(a.verb, 'answer accept promote resume next request retry blocked done unknown');
    role(a.role);
    if (a.slice !== null) slice(a.slice);
    reason(a.reason);
    point(a.point);
  }
  for (const [i, w] of frame.waves.entries()) {
    assert.equal(w.key, 'W' + (i + 1));
    exact(w, 'key stage slices integrated point');
    stage(w.stage);
    w.slices.forEach(slice);
    assert.equal(typeof w.integrated, 'boolean');
    point(w.point);
  }
  for (const row of frame.slices) {
    exact(row, 'key dependsOn state reason impact stages jobs point');
    slice(row.key);
    row.dependsOn.forEach(slice);
    state(row.state);
    reason(row.reason);
    count(row.impact);
    row.stages.forEach(stage);
    assert.deepEqual(row.jobs, frame.jobs.filter(j => j.slice === row.key).map(j => j.key));
    point(row.point);
  }
  for (const [i, j] of frame.jobs.entries()) {
    assert.equal(j.key, 'J' + (i + 1));
    if (j.slice !== null) slice(j.slice);
    if (j.previous !== null) assert.ok(frame.jobs.slice(0, i).some(p => p.key === j.previous));
    assert.ok(Number.isSafeInteger(j.attempt) && j.attempt > 0);
    exact(j, 'key slice stage role provider attempt wave state previous reason reserved started ended proof point');
    stage(j.stage);
    role(j.role);
    assert.equal(j.provider, null, 'provedor sintético não pertence à lista pública');
    state(j.state);
    reason(j.reason);
    if (j.wave !== null) assert.ok(frame.waves.some(w => w.key === j.wave));
    for (const value of [j.reserved, j.started, j.ended]) date(value);
    choice(j.proof, 'pending passed failed invalid unknown');
    point(j.point);
  }
  assert.ok(!JSON.stringify(frame).includes(marker), 'sentinela privada na saída');
}

test('Projeta grafo, fases, agentes, capacidade e ações por lista positiva sem expor dados privados', async t => {
  const url = new URL('../core/monitor.mjs', import.meta.url);
  if (!existsSync(url)) assert.fail('Falta core/monitor.mjs');
  const { projectMonitor, monitorImpact } = await import(url.href);
  assert.equal(typeof projectMonitor, 'function');
  assert.equal(typeof monitorImpact, 'function');
  const { readMonitorRun, confirmMonitorRun } = await import('../core/monitor-reader.mjs');
  const { reportView } = await import('../core/factory-wave.mjs');
  const { hasExecutionProof, executionKey } = await import('../core/execution-identity.mjs');
  const { active } = await import('../core/factory-scheduler.mjs');
  const { inventory, openRun } = await import('../core/store.mjs');
  const { digest } = await import('../core/factory-config.mjs');
  const { gateNames } = await import('../core/validation.mjs');
  const { fixture, documents, put } = await import('./v011-config.test.mjs');
  const { accept, assertion, collect, green, original, propose, wrong } = await import('./v011-integration.test.mjs');
  const { reopen } = await import('./v011-authorization.test.mjs');

  // G real em diretório descartável. O adaptador offline simula somente as fronteiras.
  function graph(full) {
    const f = fixture(t, 2);
    const [b, c, d] = f.plan.slices;
    const a = { id: 'entrada', criteria: [4], dependsOn: [], resources: [], reads: [],
      tests: ['entrada.test.mjs'], sources: ['entrada.mjs'] };
    put(join(f.root, a.sources[0]), original);
    f.plan.demand.goal = marker;
    f.plan.demand.criteria[0] = 'Exportar um por nome e como padrão.';
    f.plan.demand.criteria.push('Preparar a entrada.');
    for (const row of [b, c]) {
      row.dependsOn = [a.id];
      row.reads = [...a.sources];
    }
    f.plan.slices = [a, b, c, d];
    if (full) f.full();
    return f;
  }

  // Para responder aos despachos basta a ponta da fixture local. Conferir cada
  // geração usada na montagem contra o corte íntegro antes de projetá-lo.
  const observedTips = new WeakMap();
  function checkpoint(f, generation) {
    const dir = join(f.runDir, 'checkpoints');
    const g = generation ?? Math.max(...readdirSync(dir).filter(name => /^[1-9]\d*$/.test(name)).map(Number));
    const { version, value } = JSON.parse(readFileSync(join(dir, String(g), 'checkpoint.json'), 'utf8'));
    assert.equal(version, g);
    if (!observedTips.has(f)) observedTips.set(f, new Map());
    observedTips.get(f).set(g, value.integrity);
    return { version, value };
  }
  function read(f) {
    const cut = readMonitorRun(f.root, f.runId);
    for (const [g, integrity] of observedTips.get(f) ?? [])
      assert.equal(cut.frames[g - 1].value.integrity, integrity);
    return cut;
  }
  const project = (cut, generation) => projectMonitor(cut, { alias, generation });
  function compare(f, full, cut = read(f)) {
    freeze(cut);
    const before = inventory(f.root).digest;
    const calls = f.calls().length;
    const ids = f.plan.slices.map(s => s.id);
    const key = id => id === 'global' ? null : keys[ids.indexOf(id)];
    const selected = [];
    const frames = cut.frames.map(snapshot => {
      const { value: state, version: g } = snapshot;
      const view = reportView(snapshot);
      const frame = project(cut, g);
      publicFrame(frame);
      const action = frame.summary.next;
      assert.deepEqual([frame.generation, frame.at, frame.summary.opened, frame.summary.kind,
        frame.summary.phase, action.verb, frame.summary.outcome],
      [g, cut.transitions[g - 1].at, cut.transitions[0].at, 'drill', view.phase,
        verbs[view.nextAction] ?? view.nextAction, state.delivery ? 'delivered' : state.finished ? 'adverse' : 'open']);
      assert.deepEqual(frame.route, full ? ['preparation', ...phases] : phases);
      assert.deepEqual([...frame.stages].sort(), [...(full ? prep : []), ...stages].sort());
      const confirmed = state.jobs.filter(j => j.state === 'active' && hasExecutionProof(state, j));
      assert.deepEqual([frame.capacity, frame.occupied, frame.active, frame.remaining, frame.integrated, frame.total],
        [view.capacity, state.jobs.filter(active).length, new Set(confirmed.map(executionKey)).size,
          view.remaining, view.slices.filter(s => s.state === 'integrated').length, state.routing.graph.length]);
      assert.deepEqual(frame.slices.map(s => s.key), keys);
      assert.deepEqual(frame.slices.map(s => s.dependsOn), parents);
      for (const [i, row] of frame.slices.entries()) {
        for (const stage of ['RED', 'GREEN']) assert.ok(row.stages.includes(stage));
        const native = view.slices[i].state;
        if (['waiting', 'ready', 'redReview', 'blocked', 'integrated', 'proved', 'stale'].includes(native))
          assert.equal(row.state, native);
      }
      assert.equal(frame.waves.length, state.waves.length);
      for (const [i, wave] of state.waves.entries()) {
        selected[i] ??= { generation: g, position: cut.transitions[g - 1].facts.length + 2 * i };
        const w = frame.waves[i];
        assert.deepEqual([w.key, w.stage, w.slices, w.integrated, w.point],
          ['W' + (i + 1), wave.key, wave.ids.map(key), Boolean(wave.integrated), selected[i]]);
      }
      assert.equal(frame.jobs.length, state.jobs.length);
      const prior = new Map();
      for (const [i, job] of state.jobs.entries()) {
        const j = frame.jobs[i];
        const pair = job.routingKey + '/' + job.sliceId;
        const previous = prior.get(pair);
        assert.deepEqual([j.key, j.slice, j.stage, j.attempt, j.previous],
          ['J' + (i + 1), key(job.sliceId), job.routingKey, (previous?.attempt ?? 0) + 1, previous?.key ?? null]);
        prior.set(pair, j);
        if (job.state === 'intent') assert.equal(j.state, 'reserved');
        if (job.state === 'unknown') assert.equal(j.state, 'reconciling');
        assert.equal(j.state === 'active', confirmed.includes(job));
      }
      return freeze(frame);
    });
    assert.deepEqual(projectMonitor(cut, { alias }), frames.at(-1));
    assert.throws(() => project(cut, frames.length + 1), { code: 'MISSING' });
    assert.equal(confirmMonitorRun(f.root, f.runId, cut), true);
    assert.equal(inventory(f.root).digest, before);
    assert.equal(f.calls().length, calls);
    return { cut, frames };
  }

  // Rota curta, requisito, intenção, confirmação perdida e recoleta refutada.
  const short = graph(false);
  const question = marker + '?';
  short.plan.demand.questions = [question];
  short.begin();
  const opening = project(read(short), 1);
  assert.equal(opening.slices[0].point, null, 'A fatia pronta desde a abertura ainda não tem evento próprio');
  assert.deepEqual([opening.summary.group, opening.summary.next.verb, opening.summary.next.reason,
    opening.summary.next.slice], ['decision', 'answer', 'requirement', null]);
  assert.notEqual(opening.summary.next.role, 'unknown');
  assert.equal(short.run('answer', put(join(short.dir, 'answer.json'), [{ question, answer: marker }])).code, 0);
  short.mock.lost = true;
  short.wave('next', 'ROUTING_START_UNCONFIRMED');
  delete short.mock.lost;
  const resumed = short.wave('resume');
  const observed = checkpoint(short, resumed.generation).value.jobs.at(-1);
  assert.ok(observed.executionProof);
  propose(short, observed, assertion(short, observed.sliceId));
  assert.equal(collect(short, observed).code, 0);
  const collected = checkpoint(short).version;
  const review = short.wave('resume');
  assert.equal(review.nextAction, 'accept');
  const prior = project(read(short), review.generation);
  const row = review.slices[0];
  const denied = { assignmentId: row.assignmentId, proofDigest: row.proofDigest,
    reviewer: observed.executionId, reason: marker };
  assert.equal(short.run('accept', 'RED', row.id, put(join(short.dir, 'denied.json'), denied)).code, 1);
  assert.deepEqual(projectMonitor(read(short), { alias }), prior);

  // O mesmo rótulo passa a apontar para outra sessão. A contradição só afeta a nova geração.
  const session = short.starts()[0];
  put(short.mock.sessions, JSON.stringify({ ...session, id: session.id + '-outra' }) + '\n');
  collect(short, observed);
  const { cut: brief, frames: history } = compare(short, false);
  assert.deepEqual(history[0], opening);
  assert.deepEqual(history[review.generation - 1], prior);
  assert.deepEqual(monitorImpact(freeze(opening), 'A'), {
    predecessors: [], successors: ['B', 'C'], missing: [], pending: ['B', 'C', 'D'],
  });
  assert.equal(opening.slices[0].impact, 3);
  for (const state of ['reserved', 'reconciling', 'active']) {
    const step = history.find(frame => frame.jobs[0]?.state === state);
    assert.ok(step, state);
    assert.deepEqual([step.capacity, step.occupied, step.active, step.remaining, step.jobs[0].role,
      step.summary.next.verb], [3, 1, state === 'active' ? 1 : 0, 19, 'author', 'resume']);
    if (state !== 'active') assert.equal(step.jobs[0].started, null);
  }
  const collectedFrame = history[collected - 1];
  assert.deepEqual([collectedFrame.jobs[0].state, collectedFrame.jobs[0].proof, collectedFrame.integrated,
    collectedFrame.active, collectedFrame.occupied], ['completed', 'pending', 0, 0, 0]);
  assert.equal(prior.jobs[0].proof, 'passed');
  assert.ok(brief.snapshot.value.refutation && brief.snapshot.value.finished);
  const end = history.at(-1);
  assert.deepEqual([end.summary.outcome, end.summary.next.verb, end.active], ['adverse', 'blocked', 0]);
  assert.ok(['refuted', 'invalid'].includes(end.jobs[0].state));
  assert.notEqual(end.jobs[0].proof, 'passed');

  // Rota completa. Os mesmos arquivos de prova são usados na integração e na revalidação.
  const f = graph(true);
  f.begin();
  for (const group of [['draft'], ['requirements', 'architecture']]) {
    const dispatched = f.wave('next');
    const batch = checkpoint(f, dispatched.generation).value.jobs.slice(-group.length);
    assert.deepEqual(batch.map(j => j.routingKey).sort(), [...group].sort());
    for (const job of batch) f.reply(job, 'COMPLETE', { sources: documents });
    f.wave('resume');
  }
  let concurrent, decisions, failed, released;
  for (const indices of [[0], [1, 2], [3]]) {
    const middle = indices.length === 2;
    const ids = indices.map(i => f.plan.slices[i].id);
    const redWave = f.wave('next');
    if (middle) concurrent = f.wave('resume').generation;
    const reds = checkpoint(f, middle ? concurrent : redWave.generation).value.jobs.slice(-indices.length);
    assert.deepEqual(reds.map(j => j.sliceId), ids);
    for (const job of reds) {
      const check = job.sliceId === 'resumo' ?
        "\nimport * as input from './filtro.mjs';\ntest('entrada', () => assert.equal(input.default ?? input.value, 1));" : '';
      propose(f, job, assertion(f, job.sliceId) + check);
    }
    const ready = f.wave('resume');
    if (middle) decisions = ready.generation;
    accept(f, indices.map(i => ready.slices[i]));
    const greenWave = f.wave('next');
    const greens = checkpoint(f, greenWave.generation).value.jobs.slice(-indices.length);
    for (const job of greens) propose(f, job, job.sliceId === 'ordem' ? wrong : green);
    let result = f.wave('resume');
    if (middle) {
      failed = result.generation;
      assert.deepEqual(result.slices.map(s => s.state), ['integrated', 'proved', 'blocked', 'waiting']);
      assert.equal(f.run('request', 'GREEN', 'ordem', marker).code, 0);
      propose(f, checkpoint(f).value.jobs.at(-1), green);
      result = f.wave('resume');
      released = result.generation;
    }
    for (const i of indices) assert.equal(result.slices[i].state, 'integrated');
  }

  const gates = Object.fromEntries(gateNames.map(name => [name, { status: 'PASS', evidence: marker }]));
  function validate(reject) {
    const reviewWave = f.wave('next');
    const reviewers = checkpoint(f, reviewWave.generation).value.jobs.slice(-2);
    assert.deepEqual(reviewers.map(j => j.routingKey).sort(), [...axes].sort());
    for (const job of reviewers) f.reply(job, 'PASS', { findings: [] });
    f.wave('resume');
    const validation = f.wave('next');
    const validator = checkpoint(f, validation.generation).value.jobs.at(-1);
    assert.equal(validator.routingKey, 'validate');
    if (reject) {
      const finding = { priority: 1, file_path: 'filtro.mjs', title: marker, body: marker,
        confidence: 1, line_start: 1, line_end: 1 };
      f.reply(validator, 'FAIL', { findings: [finding],
        gates: { ...gates, contract: { status: 'FAIL', origin: 'CODIGO', evidence: marker } } });
      assert.equal(collect(f, validator).code, 0);
      return reportView(checkpoint(f));
    }
    f.reply(validator, 'PASS', { findings: [], gates });
    return f.wave('resume');
  }
  const rejected = validate(true);
  assert.equal(rejected.nextAction, 'request');
  assert.equal(f.run('request', 'GREEN', 'filtro', marker).code, 0);
  const { version: reopened, value: correction } = checkpoint(f);
  propose(f, correction.jobs.at(-1), green + 'export default value;\n');
  const repaired = f.wave('resume').generation;
  const approved = validate(false);
  assert.equal(approved.nextAction, 'promote');

  // Injetar interrupção no processo local de prova, antes do recibo. Sem Git ou Paseo reais.
  const copy = join(f.runDir, 'base/filtro.mjs');
  const held = join(f.dir, 'retida.mjs');
  const approvedState = checkpoint(f, approved.generation).value;
  assert.equal(reopen(f, () => f.run('promote'), null, { destination: { copy, held } }, approvedState).code, 1);
  assert.ok(existsSync(held));
  renameSync(held, copy);
  const stopped = read(f);
  assert.ok(!stopped.snapshot.value.delivery);
  const interrupted = projectMonitor(stopped, { alias });
  assert.deepEqual([interrupted.summary.phase, interrupted.summary.outcome,
    interrupted.summary.next.verb, interrupted.summary.next.reason], ['promotion', 'open', 'promote', 'promotion']);
  assert.notEqual(interrupted.summary.next.role, 'unknown');
  assert.equal(f.run('promote').code, 0);
  const published = freeze(read(f));
  const delivered = projectMonitor(published, { alias });
  assert.deepEqual([delivered.summary.phase, delivered.summary.outcome, delivered.summary.next.verb],
    ['closed', 'delivered', 'done']);
  put(join(f.root, 'filtro.mjs'), original);
  assert.notEqual(inventory(f.root).digest, published.snapshot.value.delivery.revision);

  // Após outra revisão, reportView continua válido. Cada projeção deve usar só seu prefixo.
  // Reusar o corte da entrega. confirmMonitorRun em compare relê a cadeia após a mudança.
  const { cut, frames } = compare(f, true, published);
  const at = g => frames[g - 1];
  assert.deepEqual(frames.at(-1), delivered);
  assert.deepEqual(at(stopped.snapshot.version), interrupted);
  assert.deepEqual(frames[0].waves, []);
  assert.equal(frames[0].summary.phase, 'preparation');
  assert.equal(at(approved.generation).summary.group, 'decision');
  assert.ok(frames.some(frame => frame.summary.phase === 'review' &&
    axes.every(axis => byStage(frame, axis, null).length === 1)));
  assert.ok(frames.some(frame => frame.summary.phase === 'validation' &&
    byStage(frame, 'validate', null)[0]?.role === 'validator'));
  const parallel = at(concurrent);
  assert.deepEqual([parallel.active, parallel.occupied, parallel.capacity], [2, 2, 3]);
  assert.deepEqual(parallel.jobs.filter(j => j.state === 'active').map(j => [j.slice, j.wave]),
    [['B', 'W2'], ['C', 'W2']]);
  assert.equal(parallel.slices[3].reason, 'dependency');
  assert.deepEqual(monitorImpact(parallel, 'D'), {
    predecessors: ['B', 'C'], successors: [], missing: ['B', 'C'], pending: [],
  });
  const attention = at(decisions).summary;
  assert.deepEqual([attention.group, attention.impact, attention.next.verb, attention.next.role],
    ['decision', 1, 'accept', 'reviewer']);
  assert.deepEqual(attention.reasons.filter(a => a.verb === 'accept').map(a => a.slice).sort(), ['B', 'C']);
  assert.ok(attention.waitingSince);
  const blocked = at(failed);
  assert.equal(blocked.summary.group, 'blocked');
  assert.equal(byStage(blocked, 'GREEN', 'B')[0].proof, 'passed');
  assert.equal(byStage(blocked, 'GREEN', 'C')[0].proof, 'failed');
  assert.ok(blocked.summary.reasons.some(a => a.slice === 'C' && a.reason === 'proof'));
  assert.deepEqual(monitorImpact(blocked, 'D').missing, ['B', 'C']);
  assert.deepEqual(monitorImpact(at(released), 'D').missing, []);
  assert.equal(at(released).slices[3].state, 'ready');
  const failedC = cut.frames[failed - 1].value.jobs.at(-1);
  const incident = cut.transitions.slice(0, failed).flatMap(row => row.facts)
    .find(evt => evt.type === 'failure' && evt.assignmentId === failedC.assignmentId);
  assert.equal(incident.classification.cause, 'ambiguous');
  const attempts = byStage(at(released), 'GREEN', 'C');
  assert.equal(attempts.length, 2);
  assert.equal(attempts[1].previous, attempts[0].key);
  assert.ok([null, 'unknown', 'correction'].includes(attempts[1].reason),
    'o pedido de correção não demonstra a origem da falha');
  const changed = at(reopened);
  assert.deepEqual([at(rejected.generation).integrated, changed.integrated, at(repaired).integrated], [4, 2, 4]);
  assert.equal(changed.slices[3].state, 'stale');
  assert.ok(['revalidation', 'correction'].includes(changed.slices[3].reason));
  assert.deepEqual(monitorImpact(changed, 'D').missing, ['B']);
  assert.deepEqual(monitorImpact(changed, 'A').pending, ['B', 'D']);
  const [first, next] = byStage(changed, 'GREEN', 'B');
  assert.deepEqual([first.attempt, next.attempt, next.previous, next.role], [1, 2, first.key, 'developer']);
  assert.equal(byStage(at(repaired), 'GREEN', 'D').length, 1);
  assert.equal(at(repaired).slices[3].state, 'integrated');
  assert.equal(byStage(at(repaired), 'GREEN', 'D')[0].proof, 'passed');

  // No lote compartilhado a integração é atômica. Isolar também o seletor
  // no caso simétrico, com B já integrada e C ainda pendente.
  const partial = structuredClone(blocked);
  partial.slices[1].state = 'integrated';
  partial.integrated++;
  assert.deepEqual(monitorImpact(freeze(partial), 'D').missing, ['C']);
  assert.deepEqual(monitorImpact(blocked, 'D').missing, ['B', 'C']);

  // Injeção somente em cópias. Não aceitar o recibo pela simples presença do campo.
  function changeTip(source, change) {
    const snapshot = structuredClone(source.snapshot);
    change(snapshot.value);
    return { ...source, snapshot, frames: [...source.frames.slice(0, -1), snapshot],
      transitions: [...source.transitions.slice(0, -1), snapshot.value.transition] };
  }
  const invalid = changeTip(cut, s => { s.delivery.validator = marker; });
  assert.throws(() => projectMonitor(invalid, { alias }), { code: 'INVALID' });
  assert.throws(() => project({ ...cut, frames: cut.frames.slice(1) }, 1), { code: 'INVALID' });
  const unknown = changeTip(stopped, s => { s.slices[0].state = marker; });
  const unexpected = projectMonitor(unknown, { alias });
  publicFrame(unexpected);
  assert.equal(unexpected.slices[0].state, 'unknown');
  assert.notEqual(unexpected.summary.outcome, 'delivered');
  const future = changeTip(stopped, s => { s.routing.version = 999; });
  assert.throws(() => projectMonitor(future, { alias }), e => ['INVALID', 'INCOMPATIBLE'].includes(e.code));

  // Ausência comprovada e repetição sem inferir uma falha de implementação.
  const retry = fixture(t);
  retry.begin();
  const veto = structuredClone(retry.config);
  veto.restrictions.allowedTargets = ['alto'];
  retry.mock.revokeOnIntent = veto;
  retry.wave('next', 'ROUTING_LIVE_VETO');
  delete retry.mock.revokeOnIntent;
  const vetoed = freeze(read(retry));
  const seed = structuredClone(vetoed.frames[0].value);
  const absentJob = vetoed.snapshot.value.jobs[0];
  assert.equal(absentJob.absenceProof.kind, 'not-invoked');
  const impeded = projectMonitor(vetoed, { alias });
  publicFrame(impeded);
  assert.deepEqual([impeded.jobs[0].state, impeded.summary.next.verb, impeded.summary.next.reason,
    impeded.occupied, impeded.active], ['absent', 'blocked', 'ineligible', 0, 0]);
  // Um registro legado só comprova a ausência. O veto depende de uma causa vigente.
  const legacyAbsent = changeTip(vetoed, state => { delete state.liveVeto; });
  const absent = projectMonitor(legacyAbsent, { alias });
  publicFrame(absent);
  assert.deepEqual([absent.jobs[0].state, absent.summary.next.verb, absent.occupied, absent.active],
    ['absent', 'retry', 0, 0]);
  put(retry.configFile, retry.config);
  assert.equal(retry.run('retry-absent', absentJob.assignmentId).code, 0);
  const retried = freeze(read(retry));
  const [beforeRetry, afterRetry] = retried.snapshot.value.jobs;
  const absence = retried.transitions.flatMap(row => row.facts)
    .find(evt => evt.type === 'failure' && evt.assignmentId === absentJob.assignmentId);
  assert.equal(absence?.classification?.cause, 'absent');
  assert.equal(afterRetry.attempt, beforeRetry.attempt);
  assert.equal(afterRetry.reentryId, beforeRetry.reentryId);
  const repeated = projectMonitor(retried, { alias });
  publicFrame(repeated);
  assert.deepEqual(repeated.jobs.map(j => [j.key, j.attempt, j.previous]), [['J1', 1, null], ['J2', 2, 'J1']]);
  assert.ok([null, 'absence', 'unknown'].includes(repeated.jobs[1].reason));
  assert.equal(repeated.remaining, 18);

  // Versão 7 da regra anterior, sem inventar os seis quadros de replay.
  const id = 'anterior';
  delete seed.transition;
  const policy = seed.routing;
  delete policy.digest;
  delete policy.autonomy;
  policy.rule = 1;
  policy.plan.runId = seed.runId = id;
  policy.plan.demand.goal = seed.alignment.goal = marker;
  policy.digest = digest(policy);
  const run = openRun(retry.root, id);
  let last = run.save(seed, 0);
  while (last.version < 7) last = run.save(last.value, last.version);
  const legacy = freeze(readMonitorRun(retry.root, id));
  assert.deepEqual([legacy.coverage, legacy.edition, legacy.snapshot.version, legacy.frames.length,
    legacy.frames[0].version, legacy.transitions.length], ['legacy', null, 7, 1, 7, 0]);
  const summary = projectMonitor(legacy, { alias });
  publicFrame(summary);
  assert.deepEqual(summary, project(legacy, 7));
  assert.deepEqual([summary.generation, summary.summary.coverage, summary.at, summary.jobs,
    summary.slices, summary.waves], [7, 'legacy', null, [], [], []]);
  assert.throws(() => project(legacy, 1), { code: 'MISSING' });
  assert.throws(() => monitorImpact(summary, 'A'), { code: 'INCOMPATIBLE' });
  assert.throws(() => project({ ...legacy, frames: [{ ...legacy.frames[0], version: 1 }] }, 7),
    { code: 'INVALID' });
});
