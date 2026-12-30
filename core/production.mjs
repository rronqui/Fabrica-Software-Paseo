import { realpathSync } from 'node:fs';
import { isDeepStrictEqual as same } from 'node:util';
import { digest, positive, text } from './factory-config.mjs';
import { exclusive } from './factory-journal.mjs';
import { fields, hash, id, list } from './routing-schema.mjs';
import { openRun } from './store.mjs';
import { confirmMonitorRun, readMonitorRun } from './monitor-reader.mjs';

// Cada etapa responde pela própria pendência no corte. Retomar resolve uma
// espera, mas uma falha exige aprovação mesmo depois de outra espera.
export function outstandingCoordination(frames, generation) {
  const pending = new Map();
  for (const { version, value } of frames) {
    if (version > generation) break;
    const event = value.coordination;
    if (event?.generation !== version) continue;
    const { stage, role, status } = event;
    const previous = pending.get(stage)?.status;
    if (status === 'passed' || (status === 'running' && previous === 'waiting'))
      pending.delete(stage);
    // Uma falha substitui a espera. Repetir o estado não reinicia seu relógio.
    else if ((status === 'failed' && previous !== 'failed') || (status === 'waiting' && !previous))
      pending.set(stage, { stage, role, status, generation: version });
  }
  return [...pending.values()];
}

export function outstandingStages(frames, generation) {
  return outstandingCoordination(frames, generation).map(event => event.stage);
}

function check(value) {
  if (!value) throw Error('PRODUCTION_INVALID');
}

const title = s => text(s) && s.trim() === s && s.length <= 120 &&
  !/[\\/\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/.test(s) &&
  !/(?:https?:|www\.|^[a-z]:|[\w.-]+@[\w.-]+|[a-z0-9_-]{40,})/i.test(s);
const utc = s => typeof s === 'string' && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s;
const phases = ['preparation', 'implementation', 'integration', 'review', 'validation', 'promotion', 'delivery'];
const roles = ['owner', 'coordinator', 'author', 'developer', 'reviewer', 'validator', 'architect', 'operator'];
const reasons = ['proof', 'dependency', 'review', 'resource', 'capacity', 'requirement', 'conflict', 'uncertain'];
const definition = t => fields(t, { id, title, phase: v => phases.includes(v), role: v => roles.includes(v),
  dependsOn: list(id, true), criteria: list(id, true) });
const common = () => ({ type: id, generation: positive, revision: positive });
const proofRef = ref => fields(ref, { task: id, proof: hash }, { criterion: id });

function declare(plan, previous, started) {
  fields(plan, { ...common(), previous: v => v === (previous?.revision ?? null),
    status: v => ['pending', 'partial', 'confirmed'].includes(v), tasks: list(definition, true, t => t.id) },
  { key: id, title, deadline: utc, authorization: hash, reason: text,
    revalidated: list(proofRef, true, ref => JSON.stringify([ref.task, ref.criterion])) });
  check(plan.revision === (previous?.revision ?? 0) + 1);
  check(plan.status === 'pending' ? !plan.tasks.length : plan.tasks.length);
  if (previous || plan.status === 'confirmed') check(plan.authorization && plan.reason);
  if (started) check(plan.status === 'confirmed');

  const tasks = new Map(plan.tasks.map(spec => [spec.id, { spec, state: 'planned', reason: null,
    accepted: new Map(), proof: null, children: [] }]));
  const ready = [], degree = new Map();
  for (const [key, task] of tasks) {
    degree.set(key, task.spec.dependsOn.length);
    if (!degree.get(key)) ready.push(key);
    for (const parent of task.spec.dependsOn) {
      check(tasks.has(parent));
      tasks.get(parent).children.push(key);
    }
  }
  for (const key of ready) for (const child of tasks.get(key).children) {
    degree.set(child, degree.get(child) - 1);
    if (!degree.get(child)) ready.push(child);
  }
  check(ready.length === tasks.size);
  return tasks;
}

const free = (tasks, task) => task.spec.dependsOn.every(key => tasks.get(key).state === 'done');
const pending = task => ['blocked', 'reserved', 'running'].includes(task.state);

function carry(tasks, prior, refs, status, publishing) {
  // A revisão pode mudar a definição. Retirar o ID exige resolver o trabalho
  // antes da nova publicação, sem invalidar revisões já registradas.
  if (publishing) for (const [id, old] of prior) check(!pending(old) || tasks.has(id));
  for (const { task: key, criterion, proof } of refs) {
    const task = tasks.get(key), old = prior.get(key);
    check(task && old);
    if (criterion) {
      check(task.spec.criteria.includes(criterion) && old.accepted.get(criterion) === proof);
      task.accepted.set(criterion, proof);
    } else {
      check(old.proof === proof);
      task.state = 'done';
      task.proof = proof;
    }
  }
  for (const task of tasks.values()) {
    if (task.proof) check(task.accepted.size === task.spec.criteria.length);
    if (task.proof || task.accepted.size) check(free(tasks, task));
    const old = prior.get(task.spec.id);
    if (!old || old.proof) continue;
    const unchanged = same(old.spec, task.spec) && free(tasks, task);
    // Pendências pertencem à tarefa. A prontidão depende também da base.
    if (pending(old) || (unchanged && (old.state !== 'ready' || status === 'confirmed'))) {
      task.state = old.state;
      task.reason = old.reason;
      if (old.state === 'running' && (!unchanged || old.legacyRestart)) task.legacyRestart = true;
    }
  }
}

function invalidate(tasks, task, proof) {
  if (task.proof !== proof) {
    const entry = [...task.accepted].find(([, value]) => value === proof);
    check(entry);
    task.accepted.delete(entry[0]);
    if (!task.proof) return;
  }
  // Nenhum aceite dependente sobrevive à retirada da sua base.
  const affected = new Set([task]);
  for (const current of affected) {
    if (current !== task) current.accepted.clear();
    if (current.state === 'running') current.legacyRestart = true;
    if (!pending(current)) {
      current.state = current.proof ? 'reopened' : 'planned';
      current.reason = current.proof ? 'revalidation' : null;
      current.proof = null;
    }
    for (const child of current.children) affected.add(tasks.get(child));
  }
}

function apply(tasks, event, publishing) {
  const { type, proof, criterion } = event;
  const extra = type === 'block' ? { reason: v => reasons.includes(v) } :
    type === 'accept' || type === 'invalidate' ? { proof: hash } : {};
  fields(event, { ...common(), task: id, ...extra }, { key: id, ...(type === 'accept' && { criterion: id }) });
  const task = tasks.get(event.task);
  check(task);
  if (type === 'invalidate') return invalidate(tasks, task, proof);
  check(!task.proof && free(tasks, task));
  task.reason = null;
  if (type === 'accept') {
    check(task.state === 'running');
    if (criterion) {
      check(task.spec.criteria.includes(criterion) && !task.accepted.has(criterion) &&
        ![...task.accepted.values()].includes(proof));
      task.accepted.set(criterion, proof);
    } else {
      check(task.accepted.size === task.spec.criteria.length && ![...task.accepted.values()].includes(proof));
      task.proof = proof;
      task.state = 'done';
    }
  } else if (type === 'block') {
    task.state = 'blocked';
    task.reason = event.reason;
  } else {
    // O leitor anterior perdia o início com a base e permitia um novo
    // evento após a recomposição. Aceitar esse histórico apenas na leitura.
    check((task.state !== 'running' || !publishing && task.legacyRestart) && ['start', 'ready', 'reserve'].includes(type));
    task.state = type === 'start' ? 'running' : type === 'reserve' ? 'reserved' : 'ready';
  }
  delete task.legacyRestart;
}

// A relação é privada. Só a projeção converte chaves e motivos em valores públicos.
export function productionView(production, generation, publishing = false) {
  fields(production, { version: v => v === 1, mode: v => v === 'manual', events: Array.isArray });
  const keys = new Set();
  let plan, tasks = new Map(), started = false, last = 1;
  for (const event of production.events) {
    check(event.generation > last && event.generation <= generation);
    last = event.generation;
    if (event.key !== undefined) {
      check(!keys.has(event.key));
      keys.add(event.key);
    }
    const incoming = publishing && event.generation === generation;
    if (event.type === 'plan') {
      const next = declare(event, plan, started);
      carry(next, tasks, event.revalidated ?? [], event.status, incoming);
      plan = event;
      tasks = next;
    } else {
      check(plan?.status === 'confirmed' && event.revision === plan.revision);
      apply(tasks, event, incoming);
      if (event.type === 'start') started = true;
    }
  }
  check(plan);
  for (const task of tasks.values()) {
    if (!free(tasks, task) && task.state === 'planned') {
      task.state = 'waiting';
      task.reason = 'dependency';
    }
  }
  return { plan, started, tasks };
}

function eligible(state) {
  return state.routing.rule === 2 && state.routing.autonomy === 'manual' && !state.jobs.length &&
    !state.waves.length && !state.pending.length && !state.delivery && !state.finished;
}
const closed = state => state.coordination?.stage === 'closure' && state.coordination.status === 'passed';

export function verifyProductionStep(before, state) {
  const prior = before?.production?.events ?? [];
  const current = state.production;
  check(before && current && eligible(state) && current.version === 1 && current.mode === 'manual');
  const events = current.events;
  check(events.length && same(events.slice(0, prior.length), prior));
  if (events.length !== prior.length) {
    check(!closed(before) && events.length === prior.length + 1 && events.at(-1).generation === state.generation);
    productionView(current, state.generation);
  } else check(same(before.production, current));
}

export async function appendProduction(root, runId, event) {
  try {
    root = realpathSync(root);
    const cut = readMonitorRun(root, runId);
    const state = cut.snapshot.value;
    if (cut.coverage !== 'full' || !eligible(state)) throw Error('NATIVE_EXECUTION');
    check(event && typeof event === 'object' && !Array.isArray(event) && !Object.hasOwn(event, 'generation') &&
      same(event, JSON.parse(JSON.stringify(event))));
    const events = state.production?.events ?? [];
    for (const { generation, ...old } of events) {
      if (same(old, event)) return { generation };
      if (event.key !== undefined && old.key === event.key) throw Error('EVENT_CONFLICT');
    }
    if (closed(state)) throw Error('RUN_CLOSED');
    const generation = cut.snapshot.version + 1;
    const production = { version: 1, mode: 'manual', events: [...events, { ...event, generation }] };
    productionView(production, generation, true);
    const integrity = await exclusive(openRun(root, runId), ctx => {
      if (!confirmMonitorRun(root, runId, cut)) throw Error('REGISTRATION_CHANGED');
      ctx.state.production = production;
      ctx.save();
      return ctx.state.integrity;
    }, false, cut.snapshot).catch(() => { throw Error('REGISTRATION_CHANGED'); });
    if (readMonitorRun(root, runId).frames[generation - 1]?.value.integrity !== integrity)
      throw Error('REGISTRATION_CHANGED');
    return { generation };
  } catch (error) {
    const allowed = ['EVENT_CONFLICT', 'RUN_CLOSED', 'NATIVE_EXECUTION', 'REGISTRATION_CHANGED'];
    throw Error(allowed.includes(error?.message) ? error.message : 'PRODUCTION_INVALID');
  }
}
