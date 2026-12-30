import { isDeepStrictEqual as same } from 'node:util';
import { digest } from './factory-config.mjs';
import { liveVetoReason } from './factory-state.mjs';
import { outstandingCoordination, productionView } from './production.mjs';
import { readGates } from './validation.mjs';
import { hasExecutionProof, executionKey } from './execution-identity.mjs';
import { active } from './factory-scheduler.mjs';
import { reportView } from './factory-wave.mjs';
import { monitorRowPoints, productionRef } from './monitor-history.mjs';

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
  let rank = 0;
  for (const key of ready) {
    nodes.get(key).rank = rank++;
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
function evidence(cut, generation, state, gaps, trace) {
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
    // Mesmas posições dos eventos de tentativa, retirada e revalidação no histórico.
    if (trace && !state.production) for (const [j, job] of value.jobs.entries()) {
      const old = prior?.jobs[j];
      if (job.stale && !old?.stale || job.revalidated && !old?.revalidated)
        attempts[j].result = points.job(j);
      else if (job.state !== old?.state || job.valid !== old?.valid || job.acceptanceDigest !== old?.acceptanceDigest)
        attempts[j].result = native.get(job.assignmentId) ?? points.job(j);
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
  return { opened, at: lastTime, selected, attempts, changes, byJob, phase, finish, since, facts, withdrawn,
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
  const role = verb === 'accept' ? 'reviewer' : ['answer', 'promote'].includes(verb) ? 'owner' :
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

function project(cut, { alias, generation = cut.snapshot.version, evidence: trace }) {
  const { snapshot, frames, transitions, coverage } = cut;
  const tip = snapshot.version;
  check(typeof alias === 'string' && /^D[1-9][0-9]{0,30}$/.test(alias));
  check(Number.isSafeInteger(tip) && tip > 0 && Array.isArray(frames) && Array.isArray(transitions));
  if (coverage === 'legacy') {
    check(frames.length === 1 && same(frames[0], snapshot) && !transitions.length && cut.edition === null);
    if (generation !== tip) fail('MISSING');
    return { frame: legacyFrame(frames[0], alias) };
  }
  check(coverage === 'full' && typeof cut.edition === 'string' && cut.edition.length && frames.length === tip && transitions.length === tip);
  if (!Number.isSafeInteger(generation) || generation < 1 || generation > tip) fail('MISSING');
  const selected = frames[generation - 1];
  if (generation === tip) check(same(selected, snapshot));
  const state = selected.value;
  const gaps = new Set();
  const marks = evidence(cut, generation, state, gaps, trace);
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
  const frame = { generation, at: marks.at,
    summary: summary(alias, state, view, slices, batch, layout.nodes, marks, gaps),
    route: layout.route, stages: layout.stages, waves, slices, jobs: batch.jobs,
    capacity: view.capacity, occupied: state.jobs.filter(active).length, active: batch.active,
    remaining: view.remaining, integrated: slices.filter(s => s.state === 'integrated').length,
    total: slices.length, gaps: [...gaps] };
  const veto = liveVetoReason(state);
  if (veto && frame.summary.group !== 'closed') {
    const next = action('blocked', 'ineligible');
    frame.summary = { ...frame.summary, group: 'blocked', next, reasons: [next, ...frame.summary.reasons],
      impact: null, waitingSince: frame.summary.coverage === 'full' ? frame.at : null };
  }
  return { frame, marks, veto };
}

export function projectMonitor(cut, options) {
  try {
    return project(cut, options).frame;
  } catch (error) {
    // Não propagar detalhes de exceções do motor, do recibo ou do formato privado.
    fail(error?.code === 'MISSING' ? 'MISSING' : 'INVALID');
  }
}

const phaseNames = { preparation: 'Preparação', implementation: 'Implementação', integration: 'Integração',
  review: 'Revisão', validation: 'Validação', promotion: 'Promoção', delivery: 'Entrega' };
const roleNames = { developer: 'Desenvolvimento', reviewer: 'Revisão', coordinator: 'Coordenação',
  operator: 'Operação', architect: 'Arquitetura', author: 'Autoria', validator: 'Validação', owner: 'Responsável' };
const reasonNames = { dependency: 'Aguardando predecessoras', capacity: 'Aguardando vaga', resource: 'Recurso ocupado',
  proof: 'Prova recusada', review: 'Aguardando parecer', correction: 'Correção solicitada',
  revalidation: 'Prova a revalidar', conflict: 'Conflito na integração', requirement: 'Decisão pendente',
  uncertain: 'Confirmação pendente', absence: 'Execução ausente', unknown: 'Motivo não confirmado' };

// Prioridade da carteira. Uma ação só elimina a última pendência direta.
// O alcance transitivo permanece disponível em monitorImpact e no quadro v1.
function directImpact(tasks, summary, eligible) {
  // Mesmo desempate de blockingTask na carteira. A decisão de requisito
  // precede uma falha paralela, depois vale a ordem das tarefas no plano.
  const { next, group } = summary;
  let cause = next.slice;
  if (!cause && group === 'decision') {
    if (next.reason === 'requirement')
      cause = tasks.find(t => t.state === 'blocked' && t.reason === reasonNames.requirement)?.id;
  } else if (!cause) {
    cause = tasks.find(t => t.state === 'blocked')?.id ??
      tasks.find(t => ['running', 'reserved', 'reopened'].includes(t.state))?.id;
  }
  if (!cause) return 0;
  const done = new Set(tasks.filter(t => t.state === 'done').map(t => t.id));
  let count = 0;
  for (const task of tasks) {
    if (task.state !== 'waiting' || (eligible && !eligible.has(task.id))) continue;
    const missing = task.dependsOn.filter(key => !done.has(key));
    if (missing.length === 1 && missing[0] === cause) count++;
  }
  return count;
}

function manualProduction(cut, row, production, includeEvidence) {
  const { plan, tasks, started } = productionView(production, row.generation);
  const keys = new Map([...tasks.keys()].map(key => [key, productionRef(cut.edition, 'task', key)]));
  const publicTasks = [...tasks.values()].map(({ spec, state, reason, accepted }) => ({
    id: keys.get(spec.id), title: spec.title, phase: phaseNames[spec.phase], role: roleNames[spec.role],
    state, dependsOn: spec.dependsOn.map(id => keys.get(id)), reason: reasonNames[reason] ?? null,
    agent: null, accepted: spec.criteria.length ? accepted.size : null, criteria: spec.criteria.length || null,
  }));
  if (includeEvidence) {
    row.evidence = [];
    for (const { spec, accepted, proof } of tasks.values()) {
      const task = keys.get(spec.id);
      for (const criterion of spec.criteria) {
        row.evidence.push({ task, criterion: productionRef(cut.edition, 'criterion', spec.id, criterion),
          proof: productionRef(cut.edition, 'proof', spec.id, accepted.get(criterion)) });
      }
      row.evidence.push({ task, criterion: null, proof: productionRef(cut.edition, 'proof', spec.id, proof) });
    }
  }
  const blocked = [...tasks.values()].filter(t => t.state === 'blocked');
  if (row.summary.group !== 'closed') {
    if (blocked.length) {
      const marks = new Map();
      for (const e of production.events) {
        if (e.type !== 'block') continue;
        const i = e.generation - 1;
        marks.set(e.task, monitorRowPoints(cut.transitions[i], cut.frames[i].value).production);
      }
      const reasons = blocked.map(t => action(t.reason === 'requirement' ? 'answer' : 'blocked',
        t.reason, null, marks.get(t.spec.id)));
      const decision = reasons.find(a => a.verb === 'answer');
      const waits = (decision ? [decision] : reasons)
        .map(a => utc(cut.transitions[a.point.generation - 1].at)).filter(Boolean);
      const waitingSince = row.summary.opened && row.summary.coverage === 'full' ? waits.sort()[0] ?? null : null;
      if (row.veto) row.summary.reasons.push(...reasons);
      else row.summary = { ...row.summary, group: decision ? 'decision' : 'blocked',
        next: decision ?? reasons[0], reasons, waitingSince };
    }
    row.summary.impact = !row.veto && plan.status === 'confirmed' ? directImpact(publicTasks, row.summary) : null;
  }
  return { ...row, title: plan.title ?? null, deadline: plan.deadline ?? null, planVersion: plan.revision,
    complete: plan.status === 'confirmed', started, tasks: publicTasks, capacity: null, remaining: null };
}

function nativeChanges(state, raw) {
  if (!Array.isArray(raw.delta)) return null;
  const allowed = new Set(raw.writes);
  if (raw.proposalDir) {
    // Na árvore compartilhada só o diário comprova aplicação da proposta.
    // Toda escrita direta da tentativa é externa, mesmo em arquivo previsto.
    const applied = state.journal.filter(r => r.assignmentId === raw.assignmentId &&
      r.status === 'COMMITTED' && !r.intent && allowed.has(r.file));
    return { authorized: new Set(applied.map(r => r.file)).size, outside: raw.delta.length };
  }
  const authorized = raw.delta.filter(file => allowed.has(file)).length;
  return { authorized, outside: raw.delta.length - authorized };
}

function nativeEvidence(edition, state, marks, tasks, latest, nodes) {
  const evidence = [];
  const revision = value => productionRef(edition, 'revision', 'native', value);
  const proof = (stage, value) => productionRef(edition, 'proof', stage, value);
  function missing(stage) {
    return { stage, status: 'missing', job: null, point: null, proof: null, revision: null, changes: null };
  }
  function step(stage, slice = '') {
    const entry = latest.get(slice + ':' + (stage === 'security' ? 'validate' : stage));
    if (!entry) return missing(stage);
    const { job, raw, point } = entry;
    const invalid = job.proof === 'invalid' || (!slice && raw.revision !== state.current.digest);
    let status = 'missing';
    if (job.proof === 'passed') {
      if (stage === 'RED') status = raw.acceptance?.proofDigest === raw.proofDigest ? 'accepted' : 'produced';
      else status = slice || (raw.result.status === 'PASS' && raw.output === raw.revision) ? 'accepted' : 'rejected';
    } else if (job.proof === 'failed') status = 'rejected';
    if (stage === 'security') {
      // Um parecer válido pode reprovar a validação por outro controle.
      if (!raw.valid && raw.diagnostic?.failureKind !== 'QUALITY_BLOCKED') return missing(stage);
      let gate;
      try { gate = readGates(raw.result).security; } catch { return missing(stage); }
      if (!gate?.evidence?.trim()) return missing(stage);
      if (gate.status === 'FAIL') status = 'rejected';
      else if (gate.status === 'NA') status = 'na';
      else if (gate.status === 'PASS') status = 'accepted';
      else return missing(stage);
    }
    const source = raw.proofDigest ?? raw.resultDigest ?? raw.diagnostic?.evidenceDigest ?? raw.responseDigest;
    if (invalid && source) status = 'invalid';
    return { stage, status, job: job.key, point, revision: revision(raw.proof?.revision ?? raw.revision),
      proof: status === 'missing' ? null : proof(stage, source), changes: slice ? nativeChanges(state, raw) : null };
  }
  const receipt = state.delivery && digest(state.delivery);
  const promote = missing('promote');
  if (receipt && !marks.withdrawn.has(receipt)) {
    const event = marks.facts.find(({ fact }) => fact.type === 'decision' && fact.id === receipt);
    if (event) Object.assign(promote, { status: 'accepted', point: event.point,
      revision: revision(state.delivery.revision), proof: proof('promote', receipt) });
  }
  const controls = [step('review-technical'), step('review-requirements'), step('security'), step('validate'), promote];
  const global = { P1: 'draft', P2: 'requirements', P3: 'architecture', R1: 'review-technical',
    R2: 'review-requirements', V1: 'validate', E1: 'promote' };
  for (const { id, state: status } of tasks) {
    const done = status === 'done';
    const unit = { task: id, criterion: null, proof: null };
    evidence.push(unit);
    if (!nodes.has(id)) {
      const stage = global[id];
      if (done) unit.proof = proof(stage, id === 'E1' ? receipt : latest.get(':' + stage).raw.resultDigest);
      continue;
    }
    const { order } = nodes.get(id);
    const spec = state.routing.graph[order];
    const green = latest.get(id + ':GREEN')?.raw;
    const wave = state.waves.findLast(w => w.integrated && w.proofDigest &&
      (w.ids.includes(spec.id) || green?.revalidated?.wave === w.id));
    const integration = missing('integration');
    if (wave) Object.assign(integration, { status: done ? 'accepted' : 'invalid',
      point: marks.changes[order], revision: revision(wave.proof.revision), proof: proof('integration', wave.proofDigest) });
    const test = step('RED', id), implementation = step('GREEN', id);
    unit.trace = [test, implementation, integration, ...controls];
    if (done) unit.proof = integration.proof;
    for (const n of spec.criteria) {
      const criterion = productionRef(edition, 'criterion', id, n);
      evidence.push({ task: id, criterion, criterionNumber: n,
        proof: done ? proof(criterion, [test.proof, implementation.proof, unit.proof]) : null });
    }
  }
  return evidence;
}

// Mesmos limites do rótulo de consumo (metricLabel). Omitir o identificador
// inteiro se não puder ser publicado, sem alterar a grafia observada.
function publicModel(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 120 && value.trim() === value &&
    !/[\p{Cc}\u2028-\u202e\u2066-\u2069\\/:@]|www\.|[a-z0-9_-]{40,}/iu.test(value);
}

function nativeProduction(frame, state, row, edition, marks) {
  const tasks = [], jobs = [], latest = new Map(), byKey = new Map();
  // Uma fatia já pertence à onda antes da primeira tentativa. A relação
  // também permanece no quadro depois que a execução termina.
  const waves = new Map();
  for (const wave of frame.waves) for (const key of wave.slices) {
    if (!waves.has(key)) waves.set(key, []);
    waves.get(key).push(wave.key);
  }
  for (const [index, job] of frame.jobs.entries()) {
    const raw = state.jobs[index];
    latest.set([job.slice, job.stage].join(':'), { job, raw, point: marks?.attempts[index].result });
    byKey.set(job.key, job);
    if (job.state !== 'active' || !job.started) continue;
    // projectJobs exige prova correlacionada. Para uma sessão ativa, collect
    // só grava essa prova após conferir a configuração exata da tentativa.
    const model = raw.choice?.model;
    jobs.push(job.provider && publicModel(model) ? { ...job, model } : job);
  }
  const running = new Set(jobs.map(j => j.key));
  const result = new Map(), eligible = new Set();
  function add(id, title, phase, role, dependsOn, status, reason, job, criteria = null) {
    if (job && running.has(job.key)) status = 'running';
    else if (job?.state === 'reserved') status = 'reserved';
    else if (job?.state === 'reconciling') { status = 'waiting'; reason = 'uncertain'; }
    else if (status !== 'reopened' && dependsOn.some(key => !result.get(key))) {
      // Uma dependência pode ocultar outro impedimento na tarefa futura.
      if (status !== 'blocked' && (!reason || reason === 'dependency') &&
          (id === 'E1' || frame.remaining > 0)) eligible.add(id);
      status = 'waiting';
      reason = 'dependency';
    }
    result.set(id, status === 'done');
    tasks.push({ id, title, phase: phaseNames[phase], role: roleNames[role], dependsOn, state: status,
      reason: reasonNames[reason] ?? null, agent: status === 'running' ? job.key : null,
      ...(waves.has(id) ? { waves: waves.get(id) } : {}),
      accepted: criteria ? (status === 'done' ? criteria : 0) : null, criteria });
  }
  function global(id, stage, title, phase, role, dependsOn) {
    const { job, raw } = latest.get(':' + stage) ?? {};
    const prepared = phase === 'preparation';
    const current = prepared || (raw?.revision === state.current.digest && raw.output === state.current.digest);
    const passed = job?.proof === 'passed' && current && (prepared || raw.result?.status === 'PASS');
    const failed = job?.proof === 'failed' || job?.state === 'absent';
    const status = passed ? 'done' : failed ? 'blocked' : job?.proof === 'invalid' ? 'reopened' : 'planned';
    add(id, title, phase, role, dependsOn, status, job?.reason, job);
  }
  const full = state.routing.route === 'full';
  if (full) {
    global('P1', 'draft', 'Preparar especificação', 'preparation', 'author', []);
    global('P2', 'requirements', 'Conferir requisitos', 'preparation', 'reviewer', ['P1']);
    global('P3', 'architecture', 'Conferir arquitetura', 'preparation', 'architect', ['P1']);
  }
  const parents = new Set(frame.slices.flatMap(s => s.dependsOn));
  // O plano aceita referências para frente. Verificar as predecessoras na
  // ordem topológica já conferida pela projeção v1, mantendo os aliases.
  const nodes = indexes.get(frame.slices);
  const ordered = [...frame.slices].sort((a, b) => nodes.get(a.key).rank - nodes.get(b.key).rank);
  for (const slice of ordered) {
    const spec = state.routing.graph[nodes.get(slice.key).order];
    const red = latest.get(slice.key + ':RED'), green = latest.get(slice.key + ':GREEN');
    const last = byKey.get(slice.jobs.at(-1));
    const integrated = slice.state === 'integrated' && red?.job.proof === 'passed' &&
      green?.job.proof === 'passed' && red.raw.acceptance?.proofDigest === red.raw.proofDigest &&
      state.waves.some(w => w.integrated && w.proofDigest && w.ids.includes(spec.id));
    const status = integrated ? 'done' : slice.state === 'stale' ? 'reopened' :
      ['ready', 'waiting', 'blocked'].includes(slice.state) ? slice.state :
      slice.state === 'redReview' ? 'blocked' : slice.state === 'proved' ? 'waiting' : 'planned';
    const dependsOn = full && !slice.dependsOn.length ? ['P2', 'P3'] : slice.dependsOn;
    add(slice.key, 'Frente ' + slice.key, 'implementation', roleNames[last?.role] ? last.role : 'developer', dependsOn, status,
      slice.reason, last, spec.criteria?.length || null);
  }
  const leaves = frame.slices.filter(s => !parents.has(s.key)).map(s => s.key);
  global('R1', 'review-technical', 'Revisão técnica', 'review', 'reviewer', leaves);
  global('R2', 'review-requirements', 'Revisão de requisitos', 'review', 'reviewer', leaves);
  global('V1', 'validate', 'Validação', 'validation', 'validator', ['R1', 'R2']);
  add('E1', 'Entrega', 'promotion', 'coordinator', ['V1'], state.delivery ? 'done' : 'planned');
  const started = frame.jobs.some(j => j.started || ['completed', 'failed'].includes(j.state)) ? true :
    frame.jobs.some(j => ['reconciling', 'invalid', 'refuted', 'unknown'].includes(j.state)) ? null : false;
  if (row.summary.outcome === 'open' && !row.veto)
    row.summary.impact = directImpact(tasks, row.summary, eligible);
  if (marks) row.evidence = nativeEvidence(edition, state, marks, tasks, latest, nodes);
  return { ...row, planVersion: 1, complete: true, started, tasks, jobs };
}

// Reutilizar os marcos já deduplicados do corte. Não consultar o histórico
// paginado, a configuração ou sessões externas para completar uma amostra.
function productionMetrics(cut, state, frame, marks, receipt) {
  const { opened, at, facts, withdrawn } = marks;
  if (!opened || !at || frame.gaps.includes('clock') || state.coordination || state.production) return;
  const waits = [], pending = new Map();
  const accepted = new Set(state.jobs.map(j => j.acceptanceDigest).filter(Boolean));
  let complete = !!receipt && !withdrawn.size && !state.jobs.some(j => j.previousAssignmentId);
  let interventions = 0, humanPauseMs = 0, human = null;
  for (const { fact, point } of facts) {
    if (withdrawn.has(fact.id)) continue;
    const { type, kind, waitId } = fact;
    if (type === 'decision' && point.generation > 1) {
      // Respostas, aceites obrigatórios e promoção durante a espera humana.
      // Um pedido de repetição também pode partir da recuperação automática.
      if (human && (!fact.assignmentId || accepted.has(fact.id) || fact.id === receipt)) interventions++;
      else complete = false;
    }
    if (type !== 'wait' && type !== 'resume') continue;
    if (kind !== 'human' && kind !== 'operational') continue;
    if (type === 'wait') {
      if (kind === 'human') human = waitId;
      const phase = cut.frames[point.generation - 1].value.phase;
      pending.set(waitId, { phase, kind, start: fact.at });
      continue;
    }
    const span = pending.get(waitId);
    pending.delete(waitId);
    if (kind === 'human') human = null;
    if (!span || span.kind !== kind || !phases.includes(span.phase)) {
      complete = false;
      continue;
    }
    // O registro da promoção pode chegar após o fim local confirmado.
    const end = kind === 'human' && marks.finish?.generation === point.generation &&
      state.finished < fact.at ? state.finished : fact.at;
    if (span.start < opened || end > (state.finished ?? at) || span.start > end) {
      complete = false;
      continue;
    }
    if (span.start === end) continue;
    waits.push({ ...span, end, coverage: 'full' });
    if (kind === 'human') humanPauseMs += Date.parse(end) - Date.parse(span.start);
  }
  const metrics = {};
  if (waits.length) metrics.waits = waits;
  if (humanPauseMs && !human && !withdrawn.size) metrics.humanPauseMs = humanPauseMs;
  if (complete && interventions && !human)
    metrics.decisions = { coverage: 'full', interventions };
  if (Object.keys(metrics).length) return metrics;
}

// Mesmo corte e envelope temporal de v1. O servidor vincula projeto, alvo e
// autorização das sessões antes de enviar a linha ao cliente.
export function projectProduction(cut, options) {
  try {
    const { frame, marks, veto } = project(cut, options);
    const { summary, generation, at, capacity, remaining } = frame;
    const row = { summary, generation, at, title: null, deadline: null, planVersion: null, complete: false,
      started: null, tasks: [], jobs: [], capacity, remaining,
      deliveredAt: null, initialRoute: null, initialLimit: null, veto: veto ?? null };
    if (cut.coverage === 'legacy') return row;
    const state = cut.frames[generation - 1].value;
    const opening = cut.frames[0].value.routing;
    row.initialRoute = opening.route;
    row.initialLimit = opening.limit ?? null;
    if (opening.rule === 2) row.initialAutonomy = opening.autonomy;
    const receipt = state.delivery && digest(state.delivery);
    if (receipt && !marks.withdrawn.has(receipt))
      row.deliveredAt = utc(marks.facts.find(({ fact }) => fact.type === 'decision' && fact.id === receipt)?.fact.at);
    const metrics = productionMetrics(cut, state, frame, marks, row.deliveredAt && receipt);
    if (metrics) row.metrics = metrics;
    if (!state.production && !summary.coordination)
      return nativeProduction(frame, state, row, cut.edition, options.evidence ? marks : null);
    const result = state.production ? manualProduction(cut, row, state.production, options.evidence)
      : { ...row, capacity: null, remaining: null };
    if (!summary.coordination) return result;
    const closed = summary.group === 'closed';
    const pendingWork = closed && result.tasks.some(task => ['blocked', 'reserved', 'running'].includes(task.state));
    const pending = outstandingCoordination(cut.frames, generation);
    if (!pendingWork && !pending.length) return result;
    if (pending.length) {
      result.pendingCoordination = pending.sort((a, b) => a.generation - b.generation).map(event => {
        const since = marks.since(event);
        const safe = summary.coverage === 'full' && summary.opened && since && since >= summary.opened && since <= at;
        return { ...event, at: safe ? since : null };
      });
    }
    const next = action('blocked', 'correction');
    // Preservar a prioridade do veto ou da tarefa e a atividade externa mais recente.
    if (!closed && (result.veto || result.tasks.some(task => task.state === 'blocked')))
      result.summary.reasons.push(next);
    else result.summary = { ...summary, group: closed ? 'closed' : 'blocked', next, reasons: [next], impact: null };
    // Comparar bloqueios simultâneos no mesmo corte. Uma decisão humana
    // conserva o relógio da decisão e o encerramento não tem espera em curso.
    const oldest = result.pendingCoordination?.[0].at;
    if (result.summary.group === 'blocked' && oldest &&
        (!result.summary.waitingSince || oldest < result.summary.waitingSince))
      result.summary.waitingSince = oldest;
    return result;
  } catch (error) { fail(error?.code === 'MISSING' ? 'MISSING' : 'INVALID'); }
}
