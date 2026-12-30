import type { Coordination, Coverage, Fact, Filters, G, Key, Live, N, Role, Row, Target, Window } from './contract'

export type Section = 'projects' | 'demands' | 'tasks' | 'board' | 'task' | 'people' | 'metrics'
// Só a navegação fica na memória da sessão. Revalidar o conteúdo a cada retorno.
export type Desk = {
  section: Section
  project?: string
  demand?: string
  task?: string
  filter?: string
  phase?: string
  role?: string
  agent?: string
  wave?: string
  kind?: string
  order?: 'name' | 'volume' | 'wait' | 'deadline'
  expanded?: string
  options?: boolean
  collapsed?: string[]
  days?: number
  since?: string
  until?: string
}
export type View = 'process' | 'agents' | 'time' | 'quality' | 'changes' | 'impact' | 'balance' | 'catalog'
export type Location = {
  view: View
  desk?: Desk
  returnTarget?: Target
  slice: Key | null
  job: Key | null
  focus: string | null
  scroll: N
  search: string
  attention: boolean
  filters: Filters
  flow?: { query: string, expanded: boolean }
  compare: boolean
  scale: 'minute' | 'hour' | 'day'
  display: 'gantt' | 'list'
  detail: boolean
  window?: Window
}

type Origin = {
  workspace: string | null
  target: Target
  location: Location
  stack: Location[]
  seen: N | null
  generation: G
}

export type State = {
  host: string | null
  workspace: string | null
  target: Target | null
  epoch: N
  location: Location
  stack: Location[]
  latest: Live | null
  shown: Live | null
  mode: 'live' | 'paused' | 'replay'
  connected: boolean
  confirmed: N | null
  seen: N | null
  playing: boolean
  rate: 1 | 2 | 4
  // Metadados locais da instância. Nunca guardar páginas ou quadros de outra demanda.
  origins?: Origin[]
  suspended?: boolean
}

export type Event =
  | { type: 'context', host: string | null, workspace: string | null, target: Target | null }
  | { type: 'receive', epoch: N, value: Live, now: N }
  | { type: 'disconnect' | 'revoke' | 'pause' | 'now' | 'back' | 'suspend' | 'resume' | 'play' | 'stop' }
  | { type: 'seen', complete: boolean }
  | { type: 'move', patch: Partial<Location>, push: boolean }
  | { type: 'replay', epoch: N, value: Live }
  | { type: 'rate', rate: 1 | 2 | 4 }

export function initialState(host: string | null, workspace: string | null): State {
  return {
    host, workspace, target: null, epoch: 0,
    location: {
      view: workspace === null ? 'catalog' : 'process', slice: null, job: null, focus: null,
      scroll: 0, search: '', attention: false, filters: {}, compare: false, scale: 'minute',
      display: 'list', detail: false,
    },
    stack: [], latest: null, shown: null, mode: 'live', connected: false, confirmed: null,
    seen: null, playing: false, rate: 1,
  }
}

export function freshness(state: State, now: N): 'empty' | 'offline' | 'stale' | 'live' {
  if (!state.latest) return 'empty'
  if (state.confirmed === null) return 'offline'
  if (now - state.confirmed >= 15000) return 'stale'
  return state.connected && now >= state.confirmed && !state.suspended ? 'live' : 'offline'
}

const sameRun = (a: Target, b: Target) => a.project === b.project && a.run === b.run
const sameTarget = (a: Target, b: Target) => sameRun(a, b) && a.edition === b.edition

function marker(s: State) {
  if (!s.connected || s.suspended || s.mode !== 'live' || s.location.view === 'catalog' ||
      !s.shown || s.shown.frame.summary.coverage !== 'full' ||
      s.shown.frame.generation !== s.latest?.frame.generation) return s.seen
  return s.shown.frame.generation
}

function switchContext(s: State, event: Extract<Event, { type: 'context' }>): State {
  const { host, workspace, target } = event
  const next = { ...initialState(host, workspace), epoch: s.epoch + 1, target: host ? target : null }
  if (host === null || host !== s.host) return next

  const origins = [...(s.origins ?? [])]
  if (s.target && s.latest && s.latest.frame.summary.coverage !== 'legacy') {
    origins.push({
      workspace: s.workspace, target: s.target, location: s.location, stack: s.stack,
      seen: marker(s), generation: s.latest.frame.generation,
    })
  }
  // Uma edição substituída não pode voltar a servir de referência nem em outra área do host.
  next.origins = origins.filter(o => !target || !sameRun(o.target, target) || sameTarget(o.target, target))
  if (workspace === s.workspace && s.location.view === 'catalog' && !s.target) {
    next.location = { ...next.location, search: s.location.search, attention: s.location.attention }
  }
  return next
}

function receive(s: State, { value, epoch, now }: Extract<Event, { type: 'receive' }>): State {
  if (s.suspended || epoch !== s.epoch || !s.host || !s.target || !sameTarget(s.target, value.target) ||
      value.frame.summary.coverage === 'legacy' || (s.confirmed !== null && now < s.confirmed) ||
      (s.latest && value.frame.generation < s.latest.frame.generation)) return s

  const result: State = {
    ...s, latest: value, shown: s.mode === 'live' ? value : s.shown, connected: true, confirmed: now,
  }
  if (s.latest === null) {
    const origin = s.origins?.find(o => o.workspace === s.workspace && sameTarget(o.target, value.target))
    if (origin) {
      if (origin.generation > value.frame.generation) return s
      result.location = origin.location
      result.stack = origin.stack
      result.seen = origin.seen
      result.origins = s.origins?.filter(o => o !== origin)
    }
  }
  return result
}

export function reduceMonitor(s: State, event: Event): State {
  switch (event.type) {
    case 'context':
      return switchContext(s, event)
    case 'revoke':
      return { ...initialState(s.host, s.workspace), epoch: s.epoch + 1 }
    case 'receive':
      return receive(s, event)
    case 'disconnect':
      return { ...s, connected: false, playing: false }
    case 'suspend':
      return {
        ...s, epoch: s.epoch + 1, seen: marker(s), suspended: true, connected: false, playing: false,
      }
    case 'resume':
      return { ...s, epoch: s.epoch + 1, suspended: false, connected: false, playing: false }
    case 'seen':
      return event.complete ? { ...s, seen: marker(s) } : s
    case 'move':
      return {
        ...s, location: { ...s.location, ...event.patch },
        stack: event.push ? [...s.stack, s.location] : s.stack,
      }
    case 'back':
      return s.stack.length
        ? { ...s, location: s.stack[s.stack.length - 1], stack: s.stack.slice(0, -1) }
        : s
    case 'pause':
      return s.shown ? { ...s, mode: 'paused', playing: false } : s
    case 'replay': {
      const { value, epoch } = event
      if (s.suspended || !s.connected || !s.latest || !s.target || epoch !== s.epoch ||
          !sameTarget(s.target, value.target) || value.frame.generation > s.latest.frame.generation ||
          value.frame.summary.coverage === 'legacy' || value.estimate !== null) return s
      return { ...s, mode: 'replay', shown: value }
    }
    case 'now':
      return { ...s, mode: 'live', shown: s.latest, playing: false }
    case 'play':
      return s.shown && s.connected && !s.suspended ? { ...s, playing: true } : s
    case 'stop':
      return { ...s, playing: false }
    case 'rate':
      return { ...s, rate: event.rate }
  }
}

const priority = { decision: 0, blocked: 1, normal: 2, closed: 3, unknown: 4 }
const labels: Record<Role | Coordination['role'], string> = {
  operator: 'operador',
  owner: 'responsável', coordinator: 'coordenador', reviewer: 'revisor', author: 'autor',
  developer: 'desenvolvedor', architect: 'arquiteto', validator: 'validador', unknown: 'não reconhecido',
}
export const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function compareRows(a: Row, b: Row) {
  const x = a.summary
  const y = b.summary
  const group = priority[x.group] - priority[y.group]
  if (group) return group
  if (x.impact !== y.impact) return (y.impact ?? -1) - (x.impact ?? -1)
  if (x.waitingSince !== y.waitingSince) {
    if (x.waitingSince === null) return 1
    if (y.waitingSince === null) return -1
    const elapsed = Date.parse(x.waitingSince) - Date.parse(y.waitingSince)
    if (elapsed) return elapsed
  }
  return x.alias < y.alias ? -1 : x.alias > y.alias ? 1 : 0
}

export function rankRows(rows: Row[], search: string, attention: boolean): Row[] {
  const query = normalize(search.trim())
  const distinct = new Map<string, Row>()
  for (const row of rows) {
    const { project, run, edition } = row.target
    const key = JSON.stringify([project, run])
    const prior = distinct.get(key)
    if (!prior || prior.target.edition !== edition || prior.generation < row.generation) distinct.set(key, row)
  }
  return [...distinct.values()].filter(({ projectName, summary: s }) => {
    if (attention && s.group !== 'decision' && s.group !== 'blocked') return false
    return !query || normalize(projectName).includes(query) || normalize(s.alias).includes(query) ||
      (s.coordination ? [s.coordination] : [s.next, ...s.reasons])
        .some(action => normalize(labels[action.role]).includes(query))
  }).sort(compareRows)
}

export function changes(events: Fact[], after: N, through: G, coverage: Coverage):
    { events: Fact[], partial: boolean } {
  const known = new Map<string, Fact>()
  for (const event of events) {
    const { generation, position } = event.point
    if (generation <= after || generation > through) continue
    const identity = generation + ':' + position
    if (!known.has(identity)) known.set(identity, event)
  }
  const ordered = [...known.values()].sort((a, b) =>
    a.point.generation - b.point.generation || a.point.position - b.point.position)
  return { events: ordered, partial: coverage !== 'full' }
}
