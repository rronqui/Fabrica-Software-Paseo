export function advanceCapacity(state, event) {
  const { parallelism: p, events = [] } = state;
  if (events.includes(event.id)) return state;
  const next = {...state, events:[...events,event.id], lastEvent:event, streak:0};
  if (p.mode === 'static') return next;
  if (event.kind === 'saturation')
    next.capacity = Math.max(1,Math.floor(state.capacity * (p.decreaseFactor ?? 0.5)));
  if (event.kind === 'integrated' && event.waiting && !event.conflict && !event.reentries) {
    next.streak = state.streak + 1;
    if (next.streak >= (p.increaseAfter ?? 2)) {
      next.capacity = Math.min(state.capacity+1,state.ceiling);
      next.streak = 0;
    }
  }
  return next;
}

export function selectWave(graph, rows, capacity) {
  const ready = graph.filter((_,i) => rows[i].state === 'ready')
    .sort((a,b) => rows[graph.indexOf(b)].wait - rows[graph.indexOf(a)].wait);
  const held = new Set(), ids = [], queued = [];
  for (const s of ready) {
    if (s.resources.some(r => held.has(r))) continue;
    if (ids.length === capacity) queued.push(s.id);
    else {
      ids.push(s.id);
      for (const r of s.resources) held.add(r);
    }
  }
  return { ids, queued };
}

export const initialRows = graph => graph.map(s => ({
  id:s.id, state:s.dependsOn.length ? 'waiting' : 'ready', reason:null, wait:0
}));
export const active = job => ['intent','unknown','active'].includes(job.state);
export const last = (state,key,id='global') => state.jobs.findLast(j => j.routingKey===key && j.sliceId===id);
export const instance = (key,id) => JSON.stringify([key,id]);
export function fits(state,key,id) {
  const reserved = new Set(state.jobs.map(j => instance(j.routingKey,j.sliceId)));
  reserved.add(instance(key,id));
  return state.jobs.length + 1 + state.routing.minimum - reserved.size <= state.limit &&
    state.jobs.filter(active).length < state.scheduler.capacity;
}
