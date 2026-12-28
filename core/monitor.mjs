import { isDeepStrictEqual as same } from 'node:util';
import { hasExecutionProof, executionKey } from './execution-identity.mjs';
import { active } from './factory-scheduler.mjs';
import { reportView } from './factory-wave.mjs';
import { monitorRowPoints } from './monitor-history.mjs';

const phases = ['preparation', 'implementation', 'integration', 'review', 'validation', 'promotion', 'closed'];
const localStages = ['RED', 'accept', 'GREEN', 'integration'];
const stages = ['draft', 'requirements', 'architecture', ...localStages,
  'review-technical', 'review-requirements', 'validate', 'promote'];
const roles = new Map([
  ['spec-kit-author', 'author'], ['requirements-reader', 'reviewer'], ['architect', 'architect'],
  ['test-author', 'author'], ['backend-developer', 'developer'], ['frontend-developer', 'developer'],
  ['deep-reviewer', 'reviewer'], ['peer-reviewer', 'reviewer'], ['validator', 'validator'],
]);
const verbs = new Map([
  ['wave next', 'next'], ['wave resume', 'resume'], ['retry-absent', 'retry'],
  ...['answer', 'accept', 'promote', 'request', 'blocked', 'done'].map(v => [v, v]),
]);

function fail(code = 'INVALID') {
  throw Object.assign(new Error(code), { code });
}

function check(ok) {
  if (!ok) fail();
}

const known = (list, value) => list.includes(value) ? value : 'unknown';
const kindOf = state => known(['real', 'drill'], state.routing?.kind);
const utc = value => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value ? value : null;

function letters(index) {
  let name = '';
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26))
    name = String.fromCharCode(65 + (n - 1) % 26) + name;
  return name;
}

// Só a topologia pública é reutilizável. A edição vive no objeto de abertura do
// próprio Cut. Nenhuma busca por nome, caminho, identificador ou edição global.
const indexes = new WeakMap();

function topology(rows, identity = rows) {
  const saved = indexes.get(identity);
  if (saved && saved.size === rows.length && rows.every((r, i) => {
    const node = saved.get(r.key);
    return node?.order === i && same(node.parents, r.dependsOn);
  })) return saved;

  const nodes = new Map(rows.map(({ key, dependsOn }, order) => {
    check(typeof key === 'string' && /^[A-Z]{1,32}$/.test(key) && Array.isArray(dependsOn) &&
      new Set(dependsOn).size === dependsOn.length);
    return [key, { order, parents: [...dependsOn], children: [] }];
  }));
  check(nodes.size === rows.length);
  const byOrder = (a, b) => nodes.get(a).order - nodes.get(b).order;
  const ready = [], degree = new Map();
  for (const [key, node] of nodes) {
    for (const id of node.parents) {
      check(nodes.has(id));
      nodes.get(id).children.push(key);
    }
    if (!node.parents.length) ready.push(key);
    degree.set(key, node.parents.length);
    node.ordered = [...node.parents].sort(byOrder);
  }
  for (const key of ready) {
    for (const child of nodes.get(key).children) {
      degree.set(child, degree.get(child) - 1);
      if (!degree.get(child)) ready.push(child);
    }
  }
  check(ready.length === nodes.size);
  indexes.set(identity, nodes);
  return nodes;
}

function pendingBranch(nodes, rows, key) {
  const seen = new Set(nodes.get(key).children);
  for (const child of seen)
    for (const next of nodes.get(child).children) seen.add(next);
  return [...seen].filter(id => rows[nodes.get(id).order].state !== 'integrated')
    .sort((a, b) => nodes.get(a).order - nodes.get(b).order);
}

export function monitorImpact(frame, slice) {
  if (frame?.summary?.coverage === 'legacy') fail('INCOMPATIBLE');
  check(Array.isArray(frame?.slices));
  const rows = frame.slices;
  const nodes = topology(rows);
  const node = nodes.get(slice);
  if (!node) fail('MISSING');
  return {
    predecessors: [...node.ordered], successors: [...node.children],
    missing: node.ordered.filter(id => rows[nodes.get(id).order].state !== 'integrated'),
    pending: pendingBranch(nodes, rows, slice),
  };
}

function plan(state, opening) {
  const { graph, eligibility, route } = state.routing;
  check(['short', 'full'].includes(route) && graph.length === state.slices.length &&
    state.routing.digest === opening.routing.digest);
  const aliases = new Map(graph.map(({ id }, i) => {
    check(typeof id === 'string' && id !== 'global' && state.slices[i].id === id);
    return [id, letters(i)];
  }));
  check(aliases.size === graph.length);
  const keyOf = id => {
    check(aliases.has(id));
    return aliases.get(id);
  };
  const rows = graph.map(s => ({ key: keyOf(s.id), dependsOn: s.dependsOn.map(keyOf) }));
  const original = opening.routing.graph;
  check(graph.length === original.length && graph.every((s, i) =>
    s.id === original[i].id && same(s.dependsOn, original[i].dependsOn)));
  const nodes = topology(rows, original);
  const eligible = new Set(eligibility.map(e => JSON.stringify([e.assignment, e.sliceId])));
  const applicable = stages.slice(route === 'short' ? 3 : 0);
  for (const stage of applicable) {
    if (stage === 'accept' || stage === 'integration' || stage === 'promote') continue;
    for (const id of localStages.includes(stage) ? aliases.keys() : ['global'])
      check(eligible.has(JSON.stringify([stage, id])));
  }
  return { nodes, rows, keyOf, route: phases.slice(route === 'short' ? 1 : 0), stages: applicable };
}

// Os pontos nunca dependem da posição numa página. A reserva pertence à onda
// que existia no despacho, mesmo após reabertura da mesma fatia em outra onda.
function evidence(cut, generation, state, gaps) {
  const selected = [], attempts = [], changes = [], facts = [];
  const withdrawn = new Set(), seen = new Set();
  let lastTime = null, prior;
  for (let i = 0; i < generation; i++) {
    const { version, value } = cut.frames[i];
    const row = cut.transitions[i];
    check(version === i + 1 && value.generation === version && row.generation === version &&
      [3,4].includes(value.routing.version) && value.routing.rule === 2 && value.routing.digest === state.routing.digest &&
      same(value.transition, row) && Array.isArray(row.facts) && value.slices.length === state.slices.length);
    const at = utc(row.at);
    if (!at || lastTime && at < lastTime) gaps.add('clock');
    lastTime = at;
    const points = monitorRowPoints(row, value);
    const native = new Map();
    for (const [p, fact] of row.facts.entries()) {
      const id = JSON.stringify([fact.type, fact.id]);
      if (seen.has(id)) continue;
      seen.add(id);
      const point = { generation: version, position: p };
      facts.push({ fact, point });
      if (fact.assignmentId && fact.type !== 'restore' && !native.has(fact.assignmentId))
        native.set(fact.assignmentId, point);
      if (fact.type === 'refute') withdrawn.add(fact.refId);
    }
    check(value.waves.length >= selected.length && value.jobs.length >= attempts.length);
    for (const [w, wave] of value.waves.entries()) {
      const final = state.waves[w];
      check(wave.id === final.id && same(wave.ids, final.ids) && (!wave.integrated || final.integrated));
      selected[w] ??= points.wave(w);
    }
    for (const [s, slice] of value.slices.entries()) {
      check(slice.id === state.slices[s].id);
      const old = prior?.slices[s];
      if (!old) {
        // À abertura, só uma espera de dependência ou integração tem fato de fatia.
        changes[s] = slice.state === 'integrated' || value.routing.graph[s].dependsOn.length
          ? points.slice(s) : null;
      } else if (old.state !== slice.state || old.reason !== slice.reason) changes[s] = points.slice(s);
    }
    for (let j = attempts.length; j < value.jobs.length; j++) {
      const job = value.jobs[j];
      check(job.assignmentId === state.jobs[j].assignmentId);
      const w = job.sliceId === 'global' ? -1 :
        value.waves.findIndex(wave => !wave.integrated && wave.ids.includes(job.sliceId));
      // Uma reserva observada no mesmo corte usa o fato nativo. Reentradas têm marco próprio.
      const point = job.previousAssignmentId || job.reentryId ? points.job(j) :
        native.get(job.assignmentId) ?? points.job(j);
      attempts.push({ wave: w < 0 ? null : 'W' + (w + 1), point });
    }
    prior = value;
  }

  const byJob = new Map(), waits = new Map();
  let opened = null, phase = null, finish = null;
  for (const { fact, point } of facts) {
    if (withdrawn.has(fact.id)) { gaps.add('gap'); continue; }
    const at = utc(fact.at);
    if (!at) gaps.add('clock');
    if (fact.type === 'open') opened = at;
    if (fact.type === 'phase') phase = point;
    if (fact.type === 'finish') finish = point;
    if (fact.type === 'wait') waits.set(fact.waitId, { at, point, kind: fact.kind });
    if (fact.type === 'resume') waits.delete(fact.waitId);
    if (!fact.assignmentId) continue;
    const item = byJob.get(fact.assignmentId) ?? {};
    if (fact.type === 'active') item.started ??= at;
    if (fact.type === 'end') item.ended = at;
    if (fact.type === 'gap') gaps.add('gap');
    if (fact.type === 'failure' || fact.type === 'refute') item.incident = point;
    byJob.set(fact.assignmentId, item);
  }
  if (!opened) gaps.add('missing');
  const since = point => point ? utc(cut.transitions[point.generation - 1].at) : null;
  return { opened, at: lastTime, selected, attempts, changes, byJob, phase, finish, since,
    human: [...waits.values()].find(w => w.kind === 'human') };
}

function failureReason(code) {
  if (code === 'INTEGRATION_CONFLICT') return 'conflict';
  if (['PROOF_FAILED', 'QUALITY_BLOCKED', 'PROPOSAL_INVALID', 'INVALID_RESPONSE'].includes(code)) return 'proof';
  if (['ROUTING_IDENTITY_UNVERIFIED', 'ROUTING_COLLECTION_INCONCLUSIVE'].includes(code)) return 'uncertain';
  return 'unknown';
}

function jobStatus(job, confirmed) {
  if (job.refuted) return 'refuted';
  if (active(job)) {
    if (job.state === 'intent') return 'reserved';
    return job.state === 'active' && confirmed ? 'active' : 'reconciling';
  }
  if (job.stale) return 'stale';
  if (job.executionProof?.invalidated) return 'invalid';
  if (job.state === 'absent') return 'absent';
  if (!['completed', 'failed'].includes(job.state)) return 'unknown';
  if (!confirmed) return 'invalid';
  return job.state;
}

function proofOf(job, status) {
  if (['invalid', 'stale', 'refuted'].includes(status) || job.executionProof?.invalidated) return 'invalid';
  if (['unknown', 'absent'].includes(status)) return 'unknown';
  if (status === 'failed' || job.diagnostic || job.valid === false) return 'failed';
  if (status === 'completed' && job.valid === true && job.processed &&
      (job.sliceId === 'global' || job.proof && job.proofDigest)) return 'passed';
  return 'pending';
}

function projectJobs(state, plan, marks, gaps) {
  const latest = new Map(), agents = new Set(), perSlice = new Map();
  const jobs = state.jobs.map((job, i) => {
    const slice = job.sliceId === 'global' ? null : plan.keyOf(job.sliceId);
    const stage = known(plan.stages, job.routingKey);
    const pair = JSON.stringify([job.routingKey, slice]);
    const prior = latest.get(pair);
    check(job.previousAssignmentId === prior?.assignmentId);
    const role = roles.get(job.role) ?? 'unknown';
    const confirmed = hasExecutionProof(state.routing.parallelism?.workspace === 'worktree'
      ? { ...state, root: job.cwd } : state, job);
    const provider = confirmed && ['codex', 'opencode'].includes(job.choice?.provider) ? job.choice.provider : null;
    const status = jobStatus(job, confirmed);
    if (status === 'active') agents.add(executionKey(job));
    if ([stage, role, status].includes('unknown')) gaps.add('unknown');
    const proof = proofOf(job, status);
    const { point, wave } = marks.attempts[i];
    const events = marks.byJob.get(job.assignmentId);
    const reserved = utc(job.started);
    let started = confirmed ? events?.started ?? null : null;
    let ended = confirmed ? events?.ended ?? utc(job.ended) : null;
    if (!reserved) gaps.add('missing');
    if (started && reserved && started < reserved ||
        ended && (reserved && ended < reserved || started && ended < started)) {
      gaps.add('clock');
      started = ended = null;
    }
    let reason = null;
    if (status === 'absent' || (status === 'reconciling' && prior?.row.state === 'absent')) reason = 'absence';
    else if (['refuted', 'reconciling', 'invalid'].includes(status)) reason = 'uncertain';
    else if (status === 'stale') reason = 'revalidation';
    else if (proof === 'failed') reason = failureReason(job.diagnostic?.failureKind);
    else if (prior) reason = prior.row.state === 'absent' ? 'absence' : job.retryReason ? 'correction' : 'unknown';
    const row = { key: 'J' + (i + 1), slice, stage, role, provider,
      attempt: (prior?.row.attempt ?? 0) + 1, wave, state: status, previous: prior?.row.key ?? null,
      reason, reserved, started, ended, proof, point: events?.incident ?? point };
    latest.set(pair, { row, assignmentId: job.assignmentId });
    if (slice) {
      if (!perSlice.has(slice)) perSlice.set(slice, []);
      perSlice.get(slice).push(row);
    }
    return row;
  });
  return { jobs, perSlice, latest, active: agents.size };
}

function projectSlices(state, view, plan, batch, marks, gaps) {
  const wave = state.waves.find(w => !w.integrated);
  const held = new Set(state.routing.graph.filter(s => wave?.ids.includes(s.id)).flatMap(s => s.resources));
  const rows = plan.rows.map(({ key, dependsOn }, i) => {
    const source = view.slices[i];
    const jobs = batch.perSlice.get(key) ?? [];
    const last = jobs.at(-1);
    let status = known(['waiting', 'ready', 'green', 'redReview', 'proved', 'stale', 'blocked', 'integrated'], source.state);
    let reason = null;
    if (source.state === 'red' || source.state === 'green' && last?.stage === 'GREEN') {
      status = last?.state ?? 'unknown';
      reason = last?.reason ?? null;
    }
    if (status === 'unknown') { gaps.add('unknown'); reason = 'unknown'; }
    if (status === 'waiting') reason = 'dependency';
    if (status === 'redReview') reason = 'review';
    if (status === 'blocked') reason = failureReason(source.reason);
    if (status === 'stale') reason = source.reason ? failureReason(source.reason) :
      state.reopening?.sliceId === source.id ? 'correction' : 'revalidation';
    if (status === 'ready' && wave && !wave.ids.includes(source.id)) {
      if (wave.queued?.includes(source.id)) reason = 'capacity';
      else if (state.routing.graph[i].resources.some(r => held.has(r))) reason = 'resource';
    }
    return { key, dependsOn, state: status, reason, impact: null, stages: [...localStages],
      jobs: jobs.map(j => j.key), point: marks.changes[i] };
  });
  indexes.set(rows, plan.nodes);
  for (const row of rows) row.impact = pendingBranch(plan.nodes, rows, row.key).length;
  return rows;
}

function action(verb, reason = null, slice = null, point = null) {
  const role = verb === 'accept' ? 'reviewer' : verb === 'answer' ? 'owner' :
    ['unknown', 'done'].includes(verb) ? 'unknown' : 'coordinator';
  return { verb, role, slice, reason, point };
}

function projectCoordination(state) {
  const current = state.coordination;
  // Vincular uma pasta avança o corte, mas conserva a geração do último registro.
  if (current === undefined || state.jobs.length || state.waves.length || state.delivery || state.finished) return;
  const { stage, role, status, generation } = current;
  check(Number.isSafeInteger(generation) && generation > 0 && generation <= state.generation &&
    ['planning', 'implementation', 'review', 'validation', 'delivery', 'release', 'deployment', 'closure'].includes(stage) &&
    ['coordinator', 'developer', 'reviewer', 'validator', 'operator'].includes(role) &&
    ['running', 'waiting', 'passed', 'failed'].includes(status));
  return { stage, role, status, generation };
}

function summary(alias, state, view, slices, batch, nodes, marks, gaps) {
  const phase = known(phases, view.phase);
  const verb = verbs.get(view.nextAction) ?? 'unknown';
  const outcome = state.delivery ? 'delivered' : state.finished ? 'adverse' : 'open';
  if (phase === 'unknown' || verb === 'unknown') gaps.add('unknown');
  const reasons = [];
  if (verb === 'answer') reasons.push(action(verb, 'requirement', null, marks.human?.point ?? marks.phase));
  if (verb === 'promote') reasons.push(action(verb, 'promotion', null, marks.human?.point ?? marks.phase));
  for (const s of slices) {
    if (s.state === 'redReview' && outcome === 'open') reasons.push(action('accept', 'review', s.key, s.point));
    if (s.state === 'blocked') reasons.push(action(outcome === 'open' ? 'request' : 'blocked', s.reason, s.key, s.point));
  }
  for (const { row } of batch.latest.values()) {
    if (row.state === 'stale') continue;
    const absent = row.state === 'absent';
    if (!absent && row.proof !== 'failed' && !['invalid', 'refuted'].includes(row.state)) continue;
    if (row.slice && reasons.some(a => a.slice === row.slice && a.reason === row.reason)) continue;
    const step = outcome !== 'open' ? 'blocked' : absent ? 'retry' :
      row.slice || verb === 'request' ? 'request' : 'blocked';
    reasons.push(action(step, row.reason, row.slice, row.point));
  }
  if (verb === 'request' && !reasons.some(a => a.verb === verb)) {
    const target = slices.find(s => s.reason === 'correction');
    reasons.push(action(verb, 'correction', target?.key ?? null, target ? target.point : marks.phase));
  }
  const next = reasons.find(a => a.verb === verb) ??
    action(verb, verb === 'blocked' ? 'unknown' : null, null, marks.finish ?? marks.phase);
  const decision = reasons.some(a => ['accept', 'answer', 'promote'].includes(a.verb));
  const coordination = projectCoordination(state);
  const nativeGroup = outcome !== 'open' ? 'closed' : decision ? 'decision' :
    reasons.length || verb === 'blocked' ? 'blocked' : verb === 'unknown' ? 'unknown' : 'normal';
  // O agrupamento acompanha o registro atual. O resultado continua exigindo prova do motor.
  const group = !coordination ? nativeGroup :
    coordination.stage === 'closure' && coordination.status === 'passed' ? 'closed' :
    ['failed', 'waiting'].includes(coordination.status) ? 'blocked' : 'normal';
  const affected = new Set();
  const branches = reasons.length ? reasons.map(a => a.slice) :
    batch.jobs.filter(j => ['reserved', 'reconciling', 'active'].includes(j.state)).map(j => j.slice);
  for (const key of new Set(branches)) {
    if (key) for (const id of pendingBranch(nodes, slices, key)) affected.add(id);
  }
  const waits = reasons.filter(a => !decision || ['accept', 'answer', 'promote'].includes(a.verb))
    .map(a => marks.since(a.point)).filter(Boolean);
  let waitingSince = group === 'closed' ? null : (decision && marks.human?.at) || waits.sort()[0] || null;
  if (waitingSince && (gaps.has('clock') || !marks.opened || waitingSince < marks.opened || waitingSince > marks.at)) {
    gaps.add('clock');
    waitingSince = null;
  }
  return { alias, kind: kindOf(state), opened: marks.opened, phase, outcome, group,
    ...(coordination && { coordination }),
    impact: affected.size, waitingSince, next, reasons, coverage: gaps.size ? 'partial' : 'full' };
}

function legacyFrame(snapshot, alias) {
  const state = snapshot.value;
  const version = state.routing?.version;
  check(version === undefined || [1, 2, 3, 4].includes(version));
  const routed = [3,4].includes(version);
  if (routed) check(state.routing.rule === 1);
  const view = routed ? reportView(snapshot) : null;
  const verb = verbs.get(view?.nextAction) ?? 'unknown';
  const reason = verb === 'answer' ? 'requirement' : verb === 'promote' ? 'promotion' :
    verb === 'accept' ? 'review' : 'legacy';
  const outcome = !routed ? 'unknown' : state.delivery ? 'delivered' : state.finished ? 'adverse' : 'open';
  const group = !routed ? 'unknown' : state.finished ? 'closed' :
    ['answer', 'accept', 'promote'].includes(verb) ? 'decision' :
    ['request', 'blocked', 'retry'].includes(verb) ? 'blocked' : 'normal';
  return { generation: snapshot.version, at: null,
    summary: { alias, kind: routed ? kindOf(state) : 'unknown', opened: null,
      phase: known(phases, view?.phase), outcome, group, impact: null, waitingSince: null,
      next: action(verb, reason), reasons: [], coverage: 'legacy' },
    route: [], stages: [], waves: [], slices: [], jobs: [], capacity: null, occupied: null,
    active: null, remaining: null, integrated: null, total: null, gaps: ['legacy'] };
}

function project(cut, alias, generation) {
  const { snapshot, frames, transitions, coverage } = cut;
  const tip = snapshot.version;
  check(typeof alias === 'string' && /^D[1-9][0-9]{0,30}$/.test(alias));
  check(Number.isSafeInteger(tip) && tip > 0 && Array.isArray(frames) && Array.isArray(transitions));
  if (coverage === 'legacy') {
    check(frames.length === 1 && same(frames[0], snapshot) && !transitions.length && cut.edition === null);
    if (generation !== tip) fail('MISSING');
    return legacyFrame(frames[0], alias);
  }
  check(coverage === 'full' && typeof cut.edition === 'string' && cut.edition.length && frames.length === tip && transitions.length === tip);
  if (!Number.isSafeInteger(generation) || generation < 1 || generation > tip) fail('MISSING');
  const selected = frames[generation - 1];
  if (generation === tip) check(same(selected, snapshot));
  const state = selected.value;
  const gaps = new Set();
  const marks = evidence(cut, generation, state, gaps);
  const layout = plan(state, frames[0].value);
  // reportView confere o recibo contra a própria revisão histórica, sem
  // inventariar a árvore atual, inclusive após outra entrega no mesmo alvo.
  const view = reportView(selected);
  check(Number.isSafeInteger(view.capacity) && view.capacity > 0 &&
    Number.isSafeInteger(view.remaining) && view.remaining >= 0);
  const waves = state.waves.map((wave, i) => {
    check(wave.integrated === undefined || typeof wave.integrated === 'boolean');
    const stage = known(['RED', 'GREEN'], wave.key);
    if (stage === 'unknown') gaps.add('unknown');
    return { key: 'W' + (i + 1), stage, slices: wave.ids.map(layout.keyOf),
      integrated: wave.integrated === true, point: marks.selected[i] };
  });
  const batch = projectJobs(state, layout, marks, gaps);
  const slices = projectSlices(state, view, layout, batch, marks, gaps);
  return { generation, at: marks.at,
    summary: summary(alias, state, view, slices, batch, layout.nodes, marks, gaps),
    route: layout.route, stages: layout.stages, waves, slices, jobs: batch.jobs,
    capacity: view.capacity, occupied: state.jobs.filter(active).length, active: batch.active,
    remaining: view.remaining, integrated: slices.filter(s => s.state === 'integrated').length,
    total: slices.length, gaps: [...gaps] };
}

export function projectMonitor(cut, options) {
  try {
    return project(cut, options.alias, options.generation === undefined ? cut.snapshot.version : options.generation);
  } catch (error) {
    // Não propagar detalhes de exceções do motor, do recibo ou do formato privado.
    fail(error?.code === 'MISSING' ? 'MISSING' : 'INVALID');
  }
}
