import { isDeepStrictEqual as same } from 'node:util';
import { digest } from './factory-config.mjs';
import { liveVetoReason } from './factory-state.mjs';
import { estimateRemaining, factoryReport } from './factory-report.mjs';
import { reportView } from './factory-wave.mjs';

function fail(code = 'INVALID') {
  throw Object.assign(new Error(code), { code });
}

const natural = n => Number.isSafeInteger(n) && n >= 0;
const iso = ms => new Date(ms).toISOString();
const time = s => typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(s)
  && Number.isFinite(Date.parse(s)) && iso(Date.parse(s)).slice(0, 19) === s.slice(0, 19) ? s : null;
const phases = new Set(['preparation', 'implementation', 'integration', 'review', 'validation', 'promotion', 'closed']);
const pauses = new Set(['operational', 'human']);
const byPoint = (a, b) => a.generation - b.generation || a.position - b.position;
const usable = j => j?.executionId && !j.refuted && !j.executionProof?.invalidated;

function alias(i) {
  let key = '';
  do {
    key = String.fromCharCode(65 + i % 26) + key;
    i = Math.floor(i / 26) - 1;
  } while (i >= 0);
  return key;
}

// O leitor já autenticou a cadeia. Não consultar o estado da ponta para
// interpretar uma geração anterior, nem reler o diretório de trabalho.
function prefix(cut, g) {
  if (cut?.coverage === 'legacy') fail('INCOMPATIBLE');
  const tip = cut?.snapshot?.version;
  if (cut?.coverage !== 'full' || !natural(tip) || !tip || !cut.edition ||
      !Array.isArray(cut.frames) || !Array.isArray(cut.transitions) ||
      cut.frames.length !== tip || cut.transitions.length !== tip) fail();
  if (!natural(g) || !g || g > tip) fail('MISSING');
  const snapshot = cut.frames[g - 1];
  if (g === tip && !same(snapshot, cut.snapshot)) fail();
  const transitions = cut.transitions.slice(0, g);
  const state = snapshot?.value;
  if (!state?.routing || !Array.isArray(state.routing.graph)) fail();
  for (let i = 0; i < g; i++) {
    const frame = cut.frames[i], s = frame?.value, t = transitions[i];
    if (frame?.version !== i + 1 || s?.generation !== i + 1 || t?.generation !== i + 1 ||
        !Array.isArray(t.facts) || !same(s.transition, t) || ![3,4].includes(s.routing?.version) ||
        s.routing.rule !== 2 || s.runId !== state.runId || s.routing.digest !== state.routing.digest ||
        !same(s.rootId, state.rootId) || s.root !== state.root) fail();
  }
  try {
    const report = factoryReport(snapshot, transitions, reportView(snapshot));
    return { snapshot, transitions, report, state };
  } catch {
    fail();
  }
}

function factType(f) {
  switch (f.type) {
    case 'open': case 'phase': case 'finish': case 'refute': case 'decision':
    case 'wait': case 'resume': return f.type;
    case 'failure': return f.confirmation ? 'attempt' : 'failure';
    case 'restore': return 'resolved';
    case 'active': case 'gap': case 'end': return 'attempt';
    default: return 'unknown';
  }
}

function reasonFor(f) {
  switch (f.type) {
    case 'failure':
      switch (f.classification?.cause) {
        case 'absent': return 'absence';
        case 'conflict': return 'conflict';
        case 'assertion': case 'invalid_test': return 'proof';
        case 'tool': return 'resource';
        default: return 'uncertain';
      }
    case 'gap': case 'interrupt': return 'gap';
    case 'refute': return 'conflict';
    case 'restore': return 'correction';
    default: return null;
  }
}

function event(point, at, type, owner, reason = null, related = null) {
  return { point, at: time(at), type, slice: owner?.slice ?? null, job: owner?.job ?? null, reason, related };
}

// Associação por identidade, inclusive quando a página começa depois da
// abertura. O esclarecimento de uma falha não abre um segundo incidente.
function nativeFacts(index, row) {
  const { jobs, seen, ids, incidents, failures, withdrawn, emit, facts, gaps } = index;
  for (const [position, f] of row.facts.entries()) {
    const key = JSON.stringify([f.type, f.id]);
    if (seen.has(key)) continue;
    seen.add(key);
    const point = { generation: row.generation, position };
    const owner = jobs.get(f.assignmentId);
    const type = factType(f);
    let related = null;
    if (f.type === 'failure') {
      if (f.confirmation) related = failures.get(f.assignmentId)?.point ?? null;
      else failures.set(f.assignmentId, { point, f });
      incidents.set(f.incidentId, failures.get(f.assignmentId));
    } else if (f.type === 'restore') {
      const incident = incidents.get(f.incidentId);
      const job = owner?.value;
      if (!incident || !job?.valid || job.revision !== f.revision || job.refuted ||
          withdrawn.has(incident.f.id) || withdrawn.has(f.id) ||
          withdrawn.has(f.incidentId) || !index.report.incidents.some(i =>
            i.failed === incident.f.at && i.restored === f.at)) {
        gaps.add('gap');
        continue;
      }
      if (incident.restored) continue;
      incident.restored = point;
      related = incident.point;
    } else if (f.type === 'refute') {
      related = ids.get(f.refId) ?? null;
      gaps.add('gap');
    } else if (f.type === 'wait') {
      if (!pauses.has(f.kind) || index.waits.has(f.waitId)) gaps.add('gap');
      index.waits.set(f.waitId, { point, kind: f.kind });
    } else if (f.type === 'resume') {
      const start = index.waits.get(f.waitId);
      if (start && start.kind === f.kind) related = start.point;
      else gaps.add('gap');
      index.waits.delete(f.waitId);
    }
    if (!time(f.at) || f.type === 'gap' || type === 'unknown') gaps.add('gap');
    const e = event(point, f.at, type, pauses.has(f.kind) ? null : owner, reasonFor(f), related);
    emit(e);
    facts.push({ f, point });
    ids.set(f.id, point);
    if (owner) owner.last = point;
    if (type === 'decision' && !withdrawn.has(f.id)) {
      index.decisions.push(point);
      if (f.id === index.receiptId) index.receipt = point;
    }
  }
}

// Endereços estáveis na geração. Os lugares sem evento não contam para a paginação.
export function monitorRowPoints(row, state) {
  const start = row.facts.length;
  const slices = start + 2 * state.waves.length;
  const production = slices + state.slices.length + state.jobs.length;
  const point = position => ({ generation: row.generation, position });
  return {
    wave: (i, integrated = false) => point(start + 2 * i + Number(integrated)),
    slice: i => point(slices + i),
    job: i => point(slices + state.slices.length + i),
    production: point(production),
    veto: point(production + 1),
  };
}

// O mesmo vínculo serve ao histórico e ao detalhe de uma edição. Não
// publicar chaves internas, o motivo livre do plano ou o digest da prova.
export function productionRef(edition, kind, task, value) {
  if (kind === 'task') return digest([kind, edition, task]);
  return value == null ? null : digest([kind, edition, task, value]);
}

function productionFact(index, state, row) {
  const e = state.production?.events.at(-1);
  if (!e || e.generation !== row.generation) return;
  const { edition, accepts } = index.production;
  const point = monitorRowPoints(row, state).production;
  const task = e.task ? productionRef(edition, 'task', e.task) : null;
  const proof = productionRef(edition, 'proof', e.task, e.proof);
  let criterion = productionRef(edition, 'criterion', e.task, e.criterion);
  let related = null;
  if (e.type === 'plan') {
    index.production.total = e.tasks.length;
    const retained = new Set((e.revalidated ?? []).map(r => productionRef(edition, 'proof', r.task, r.proof)));
    for (const key of accepts.keys()) if (!retained.has(key)) accepts.delete(key);
  } else if (e.type === 'accept') {
    accepts.set(proof, { point, criterion });
  } else if (e.type === 'invalidate') {
    const prior = accepts.get(proof);
    if (!prior) fail();
    ({ point: related, criterion } = prior);
    accepts.delete(proof);
  }
  const type = { plan: 'phase', ready: 'phase', reserve: 'attempt', start: 'attempt',
    block: 'wait', accept: 'decision', invalidate: 'refute' }[e.type];
  const reason = e.type === 'block' ? e.reason : e.type === 'invalidate' ? 'revalidation' : null;
  index.emit({ ...event(point, row.at, type, null, reason, related),
    production: { type: e.type, revision: e.revision, total: index.production.total, task, criterion, proof,
      ...(e.type === 'plan' && { status: e.status }) } });
}

function waveMarks(index, s, row, defect, points) {
  const { waves, emit, gaps } = index;
  if (s.waves.length < waves.length) fail();
  let release = null;
  for (const [i, w] of s.waves.entries()) {
    const wave = 'W' + (i + 1);
    let record = waves[i];
    if (!record) {
      if (waves.some(r => r.id === w.id)) fail();
      const point = points.wave(i);
      const window = { wave, from: defect ? null : row.at, to: null, selected: point,
        integrated: null, coverage: 'partial', gaps: [] };
      record = { id: w.id, ids: w.ids, window };
      waves.push(record);
      emit({ ...event(point, window.from, 'waveSelected'), wave });
    }
    const { window } = record;
    if (w.id !== record.id || !same(w.ids, record.ids) || (window.integrated && !w.integrated)) fail();
    if (window.integrated) continue;
    if (defect && !window.gaps.includes(defect)) window.gaps.push(defect);
    if (!w.integrated) continue;
    const integrated = points.wave(i, true);
    window.integrated = integrated;
    if (!w.proof?.revision || w.proof.revision !== s.current?.digest || w.conflict ||
        !w.ids.every(id => s.slices.some(r => r.id === id && r.state === 'integrated'))) {
      if (!window.gaps.includes('gap')) window.gaps.push('gap');
      gaps.add('gap');
    }
    if (!window.gaps.length) {
      window.to = row.at;
      window.coverage = 'full';
      release = integrated;
    }
    emit({ ...event(integrated, window.to, 'waveIntegrated', null, null, window.selected), wave });
  }
  return release;
}

function changes(index, s, prior, row, defect) {
  const { jobs, emit, slices, waiting, intervals, gaps } = index;
  const points = monitorRowPoints(row, s);
  const release = waveMarks(index, s, row, defect, points);
  function add(point, type, owner, reason, related) {
    emit(event(point, row.at, type, owner, reason, related));
    return point;
  }
  // A condição depende de todos os pais, inclusive após uma reabertura
  // que deixa o descendente obsoleto em vez de devolvê-lo à fila inicial.
  const done = new Set(s.slices.filter(r => r.state === 'integrated').map(r => r.id));
  for (const [i, spec] of s.routing.graph.entries()) {
    const current = s.slices[i], old = prior?.slices[i];
    const slice = slices.get(spec.id);
    if (!slice || current?.id !== spec.id) fail();
    const held = spec.dependsOn.some(id => !done.has(id));
    const start = waiting.get(slice);
    const entered = current.state === 'integrated' && old?.state !== 'integrated';
    const stale = old?.state === 'integrated' && !done.has(spec.id);
    const point = points.slice(i);
    if (entered) add(point, 'integration', { slice }, old?.state === 'stale' ? 'revalidation' : null, release);
    else if (stale) add(point, 'refute', { slice }, 'revalidation');
    else if (held !== !!start) add(point, 'phase', { slice }, 'dependency', start?.point);
    else if (old && (current.state !== old.state || current.reason !== old.reason)) add(point, 'phase', { slice }, null);
    if (held && !start) waiting.set(slice, { point, at: defect ? null : row.at, initial: !prior });
    if (!held && start) {
      waiting.delete(slice);
      if (!release || !start.at) gaps.add('gap');
      else intervals.push({ kind: 'dependency', slice, job: null, from: start.point, to: release,
        start: start.at, end: row.at, initial: start.initial });
    }
  }
  for (const [i, j] of s.jobs.entries()) {
    const owner = jobs.get(j.assignmentId), old = prior?.jobs[i];
    if (!owner || owner.job !== 'J' + (i + 1)) fail();
    const previous = jobs.get(j.previousAssignmentId ?? j.reentryId);
    if (!old && previous) {
      const link = index.failures.get(previous.value.assignmentId)?.point ?? previous.last;
      owner.reentry = owner.last = add(points.job(i), 'reentry', owner, j.reentryId ? 'correction' : 'uncertain', link);
    } else if (j.revalidated && !old?.revalidated) {
      owner.last = add(points.job(i), 'integration', owner, 'revalidation', owner.last);
    } else if (j.stale && !old?.stale) {
      owner.last = add(points.job(i), 'refute', owner, 'revalidation', owner.last);
    } else if ((!old || j.state !== old.state || j.valid !== old.valid) &&
        owner.last?.generation !== row.generation) {
      owner.last = add(points.job(i), 'attempt', owner, j.state === 'absent' ? 'absence' : null, owner.last);
    }
  }
}

function buildIndex(cut, g, emit = () => {}, production = false) {
  const data = prefix(cut, g);
  const { state, transitions } = data;
  const slices = new Map(state.routing.graph.map(({ id }, i) => [id, alias(i)]));
  const jobs = new Map(state.jobs.map((value, i) => [value.assignmentId,
    { value, job: 'J' + (i + 1), slice: slices.get(value.sliceId) ?? null }]));
  const withdrawn = new Set();
  for (const t of transitions) {
    for (const f of t.facts) if (f.type === 'refute') withdrawn.add(f.refId);
  }
  const index = { ...data, slices, jobs, withdrawn, emit, facts: [], waves: [], intervals: [],
    decisions: [], receiptId: state.delivery ? digest(state.delivery) : null, receipt: null,
    gaps: new Set(), seen: new Set(), ids: new Map(), incidents: new Map(), failures: new Map(),
    waiting: new Map(), waits: new Map() };
  if (production) index.production = { edition: cut.edition, accepts: new Map(), total: 0 };
  let prior, clock = -Infinity;
  for (const row of transitions) {
    const s = cut.frames[row.generation - 1].value;
    const at = Date.parse(time(row.at));
    const defect = !Number.isFinite(at) ? 'gap' : at < clock ? 'clock' : null;
    if (defect) index.gaps.add(defect);
    else clock = at;
    nativeFacts(index, row);
    const refuted = row.facts.some(f => (f.type === 'phase' || f.type === 'open') && withdrawn.has(f.id));
    changes(index, s, prior, row, refuted ? 'gap' : defect);
    if (production) {
      productionFact(index, s, row);
      const veto = liveVetoReason(s);
      if (veto) emit({ ...event(monitorRowPoints(row, s).veto, row.at, 'wait', null, 'ineligible'), veto });
    }
    prior = s;
  }
  for (const [slice, start] of index.waiting) {
    index.intervals.push({ kind: 'dependency', slice, job: null, from: start.point, to: null,
      start: start.at, end: null, initial: start.initial });
  }
  for (const { f, restored } of index.failures.values()) {
    if (!restored && !withdrawn.has(f.id) && (state.finished ||
        state.jobs.some(j => j.valid && j.previousAssignmentId === f.assignmentId))) index.gaps.add('gap');
  }
  return index;
}

export function monitorHistory(cut, { after, through, limit, offset, filters = {}, production = false }) {
  if (!natural(after) || after > through || !natural(offset) || !natural(limit) || !limit || limit > 50) fail();
  const events = [];
  let skipped = 0, nextOffset = null;
  // Mesmo após completar a página, conferir as lacunas até o corte.
  const index = buildIndex(cut, through, e => {
    const g = e.point.generation;
    if (g <= after || nextOffset !== null) return;
    const phase = cut.frames[g - 1].value.phase;
    if ((filters.phase !== undefined && filters.phase !== (phases.has(phase) ? phase : 'unknown')) ||
        (filters.slice !== undefined && filters.slice !== e.slice) ||
        (filters.job !== undefined && filters.job !== e.job) ||
        (filters.incident !== undefined && filters.incident !== e.reason)) return;
    if (skipped++ < offset) return;
    if (events.length === limit) nextOffset = offset + limit;
    else events.push(e);
  }, production);
  return { events, nextOffset, coverage: index.gaps.size ? 'partial' : 'full' };
}

function findWave(index, wave) {
  if (typeof wave !== 'string' || !/^W[1-9]\d*$/.test(wave)) fail('MISSING');
  const record = index.waves[Number(wave.slice(1)) - 1];
  if (record?.window.wave !== wave) fail('MISSING');
  return record.window;
}

export function monitorWaveWindow(cut, generation, wave) {
  return findWave(buildIndex(cut, generation), wave);
}

// As amostras locais provam apenas o trecho entre observações contínuas.
// Só um fim do executor pode prolongá-lo além da última amostra.
function collectIntervals(index) {
  const { facts, withdrawn, report, intervals, jobs, gaps } = index;
  const { started, finished, cutoff } = report.window;
  const lo = Date.parse(started), hi = Date.parse(finished ?? cutoff);
  const running = new Map(), waiting = new Map();
  function record(kind, owner, start, end, partial = false) {
    const a = Date.parse(start.f.at), b = end ? Date.parse(end.f.at) : hi;
    if (!time(start.f.at) || (end && !time(end.f.at)) || !(lo <= a && a <= b && b <= hi)) {
      gaps.add(a > b ? 'clock' : 'gap');
      return;
    }
    if (end && a === b) return;
    intervals.push({ kind, slice: owner?.slice ?? null, job: owner?.job ?? null, partial,
      start: start.f.at, end: end?.f.at ?? null, from: start.point, to: end?.point ?? null });
  }
  function close(id, end) {
    const span = running.get(id);
    running.delete(id);
    if (!span) return gaps.add('gap');
    const owner = jobs.get(id);
    if (end && span.executor) record('execution', owner, span.first, end);
    else {
      gaps.add('gap');
      record('execution', owner, span.first, span.last, true);
    }
  }
  for (const entry of facts) {
    const { f, point } = entry;
    const { type, assignmentId: id, kind, waitId } = f;
    const removed = withdrawn.has(f.id);
    if (type === 'wait' || type === 'resume') {
      const prior = waiting.get(waitId);
      waiting.delete(waitId);
      if (removed || !pauses.has(kind)) gaps.add('gap');
      else if (type === 'wait' && !prior) waiting.set(waitId, entry);
      else if (type === 'resume' && prior?.f.kind === kind) {
        const row = index.transitions[point.generation - 1];
        // O registro da promoção pode ser posterior ao término confirmado.
        const promotion = finished && kind === 'human' && row.at === f.at &&
          row.facts.some(item => item.type === 'finish') && Date.parse(f.at) > hi;
        record(kind, null, prior, promotion ? { point, f: { at: finished } } : entry);
      } else gaps.add('gap');
      continue;
    }
    if (!['active', 'gap', 'end'].includes(type)) continue;
    const job = jobs.get(id)?.value, span = running.get(id);
    const at = Date.parse(f.at);
    if (removed || type === 'gap' || !usable(job) || job.revision !== f.revision ||
        !(at >= lo && at <= hi) || (span && at < Date.parse(span.last.f.at))) {
      close(id);
      continue;
    }
    const executor = f.source === 'executor';
    if (type === 'end') close(id, executor ? entry : null);
    else if (!span || (executor && !span.executor)) {
      if (span) close(id);
      running.set(id, { executor, first: entry, last: entry });
    } else span.last = entry;
  }
  for (const [id, span] of running) {
    close(id);
    if (jobs.get(id)?.value.state === 'active') record('execution', jobs.get(id), span.last, null, true);
  }
  for (const item of waiting.values()) record(item.f.kind, null, item, null);
  for (const { f, point, restored } of index.failures.values()) {
    const owner = jobs.get(f.assignmentId);
    if (withdrawn.has(f.id) || owner?.value.refuted || owner?.value.executionProof?.invalidated) continue;
    const end = restored && { point: restored,
      f: index.transitions[restored.generation - 1].facts[restored.position] };
    record('correction', owner, { f, point }, end);
  }
}

function bounds(index, selector) {
  const { window, metrics } = index.report;
  let from = Date.parse(window.started), to = Date.parse(window.finished ?? window.cutoff);
  let wave;
  if (selector !== undefined) {
    if (!selector || typeof selector !== 'object' || Array.isArray(selector)) fail();
    const keys = Object.keys(selector);
    if (keys.length === 1 && keys[0] === 'wave' && typeof selector.wave === 'string' &&
        /^W[1-9]\d*$/.test(selector.wave)) {
      wave = findWave(index, selector.wave);
      from = Date.parse(wave.from);
      if (wave.integrated || wave.gaps.length) to = Date.parse(wave.to);
    } else if (keys.length === 2 && keys.includes('from') && keys.includes('to') &&
        time(selector.from) && time(selector.to) && Date.parse(selector.from) < Date.parse(selector.to)) {
      from = Math.max(from, Date.parse(selector.from));
      to = Math.min(to, Date.parse(selector.to));
    } else fail();
  }
  const complete = !wave || !!wave.to;
  const reliable = metrics.observedMs.value !== null && from <= to;
  return { from, to, wave, complete, reliable };
}

function clip(span, from, to, stop) {
  const a = Date.parse(span.start), b = span.end ? Date.parse(span.end) : Infinity;
  const left = Math.max(a, from), right = Math.min(b, to);
  const justOpened = span.end === null && a === to && to === stop && from <= a;
  if (!(left < right) && !justOpened) return null;
  const leftClipped = a < from || !!span.initial;
  const rightClipped = (span.end === null ? stop : b) > to;
  const partial = !span.end || span.partial || leftClipped || rightClipped;
  const observed = span.kind !== 'execution' || span.end !== null;
  return { kind: span.kind, slice: span.slice, job: span.job, start: iso(left),
    end: span.end ? iso(right) : null, from: span.from, to: span.to,
    ms: observed && right > left ? right - left : null,
    leftClipped, rightClipped, coverage: partial ? 'partial' : 'full' };
}

function activeTotals(spans) {
  let union = 0, effort = 0, end = -Infinity;
  for (const span of spans) {
    if (span.kind !== 'execution') continue;
    const next = Date.parse(span.end);
    union += Math.max(0, next - Math.max(end, Date.parse(span.start)));
    end = Math.max(end, next);
    effort += span.ms;
  }
  return { union, effort };
}

function timing(index, selector) {
  const { from, to, wave, complete, reliable } = bounds(index, selector);
  const { metrics } = index.report;
  const gaps = new Set(index.gaps), spans = [], open = [];
  if (!reliable && !gaps.size) gaps.add('gap');
  if (reliable) {
    const { finished, cutoff } = index.report.window;
    const stop = Date.parse(finished ?? cutoff);
    for (const span of index.intervals) {
      if (!complete && span.end !== null) continue;
      const part = clip(span, from, to, stop);
      if (part) (part.end ? spans : open).push(part);
    }
  }
  spans.sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || byPoint(a.from, b.from));
  open.sort((a, b) => b.ms - a.ms || byPoint(a.from, b.from));
  const best = new Map();
  for (const span of spans) {
    if (span.kind === 'execution') continue;
    const previous = best.get(span.kind);
    if (!previous || span.ms > previous.ms ||
        (span.ms === previous.ms && byPoint(span.from, previous.from) < 0)) best.set(span.kind, span);
  }
  const longest = [...best.values()].sort((a, b) => b.ms - a.ms || byPoint(a.from, b.from));
  const elapsedMs = reliable && complete ? to - from : null;
  let unionMs = null, effortMs = null;
  if (elapsedMs !== null) {
    if (selector === undefined) {
      unionMs = metrics.activeMs.value;
      effortMs = metrics.effortMs.value;
    } else {
      const { union, effort } = activeTotals(spans);
      if (union || spans.some(s => pauses.has(s.kind)) || !elapsedMs) {
        unionMs = union;
        effortMs = effort;
      }
    }
  }
  const partial = gaps.size || open.length || spans.some(s => s.coverage !== 'full') ||
    (selector === undefined ? metrics.activeMs.coverage !== 'complete' : unionMs !== elapsedMs) ||
    wave?.coverage === 'partial';
  return { spans, elapsedMs, unionMs, effortMs, longest, open,
    coverage: !reliable ? 'unknown' : partial ? 'partial' : 'full', gaps: [...gaps] };
}

export function monitorTiming(cut, generation, selector) {
  const index = buildIndex(cut, generation);
  collectIntervals(index);
  return timing(index, selector);
}

// factoryReport numera tarefas e pares na ordem de progress, deduplicando
// as reentradas por tarefa. Os IDs internos ficam restritos a esta junção.
function correctionPairs(index) {
  const { report, state, jobs } = index;
  const pairs = [];
  const tasks = new Map();
  for (const { taskId, reentryIds } of state.progress ?? []) {
    if (!tasks.has(taskId)) tasks.set(taskId, new Set());
    for (const id of reentryIds ?? []) tasks.get(taskId).add(id);
  }
  const reasons = new Map(report.rework?.map(r => [r.reentryId, r.reason]));
  for (const [i, [taskId, ids]] of [...tasks].entries()) {
    for (const [j, id] of [...ids].entries()) {
      const before = jobs.get(id);
      const after = state.jobs.find(job => job.taskId === taskId && job.reentryId === id);
      const retry = jobs.get(after?.assignmentId);
      if (!before || before.value.taskId !== taskId || !retry?.reentry || before === retry) {
        index.gaps.add('gap');
        continue;
      }
      const cause = reasons.get('r' + (i + 1) + '_' + (j + 1));
      const reason = cause === 'tool' ? 'resource' : cause === 'transient' ? 'uncertain' :
        cause === 'assertion' || cause === 'invalid_test' ? 'correction' : null;
      pairs.push({ before: before.job, after: retry.job, reason, point: retry.reentry });
    }
  }
  return pairs;
}

export function monitorBalance(cut, generation, selector) {
  const index = buildIndex(cut, generation);
  if (!index.state.finished) {
    bounds(index, selector);
    return null;
  }
  const delivered = index.report.status === 'delivered';
  if (delivered && !index.receipt) fail();
  collectIntervals(index);
  const selected = timing(index, selector);
  const records = selector === undefined ? index.waves : index.waves.filter(r => r.window.wave === selector.wave);
  const waves = records.map(({ window }) => {
    const { longest, open, coverage } = selector ? selected : timing(index, { wave: window.wave });
    return { window, longest, open, coverage };
  });
  const corrections = correctionPairs(index);
  const { longest } = selected;
  const question = longest.some(s => s.kind === 'dependency') ? 'dependency' :
    corrections.length ? 'correction' : longest.length ? 'wait' : 'coverage';
  const partial = index.gaps.size || corrections.some(c => !c.reason) ||
    waves.some(r => r.coverage !== 'full') || !index.report.rework;
  return { waves, outcome: delivered ? 'delivered' : 'adverse', receipt: delivered ? index.receipt : null,
    decisions: index.decisions, corrections, longest, question,
    coverage: partial && selected.coverage === 'full' ? 'partial' : selected.coverage };
}

export function monitorEstimate(cut, cycles, mode) {
  if (mode !== 'live' || cut?.coverage !== 'full' || !Array.isArray(cycles)) return null;
  const { snapshot, state } = prefix(cut, cut.snapshot.version);
  if (state.finished || state.refutation || state.routing.kind !== 'real' ||
      state.routing.dataClass === 'synthetic') return null;
  // Reuso e invalidação pertencem à assinatura autorizada. Não reter
  // cortes, resultados ou identidades entre chamadas do servidor.
  const samples = [];
  for (const cycle of cycles) {
    if (cycle?.coverage !== 'full') continue;
    try {
      const sample = prefix(cycle, cycle.snapshot.version);
      samples.push({ ...sample.snapshot, transitions: sample.transitions });
    } catch {
      // Um candidato incompleto ou sem recibo verificável não fornece amostra.
    }
  }
  return estimateRemaining(snapshot, samples) ?? null;
}
