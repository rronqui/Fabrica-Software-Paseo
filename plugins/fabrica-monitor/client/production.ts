import { isOpen, type Action, type Detail, type Live, type Portfolio, type ProductionRow, type ProductionTask, type Target } from '../shared/contract'
import { normalize, type Desk } from '../shared/model'
import { actionRole, currentStage, describe, roles, stamp } from './theme'

export const identity = (t: Target) => [t.project, t.run, t.edition].join('.')

// A geração observada na carteira não equivale à leitura do detalhe.
export type PortfolioChanges = {
  complete: boolean, changed: Set<string>
  readings: Map<string, { target: Target, generation: number, seen?: number, confirmed?: number }>
}
export function portfolioChanges(prior: PortfolioChanges | undefined, data: Portfolio,
  retained: (target: Target) => boolean): PortfolioChanges {
  // Uma consulta parcial não comprova a ausência das outras demandas.
  const pending = data.partial || data.cursor || data.unavailable ? prior : undefined
  const readings = new Map(pending?.readings)
  const changed = new Set(pending?.changed)
  for (const [id, entry] of readings) {
    if (retained(entry.target)) continue
    readings.delete(id)
    changed.delete(id)
  }
  for (const { target, generation } of data.rows) {
    const id = identity(target)
    const before = prior?.readings.get(id)
    const seen = before?.seen
    readings.set(id, { target, generation, seen })
    const updated = seen !== undefined ? generation > seen :
      before ? prior?.changed.has(id) || generation > before.generation : prior?.complete
    if (updated) changed.add(id)
    else changed.delete(id)
  }
  const complete = !!prior?.complete || (!data.cursor && !data.partial && !data.unavailable)
  return { readings, changed, complete }
}
export const taskState = {
  planned: 'Prontidão desconhecida', waiting: 'Aguardando', ready: 'Prontas', reserved: 'Reservadas',
  running: 'Em execução', blocked: 'Intervenção', done: 'Concluídas', reopened: 'Reabertas',
}
export const future = (task: ProductionTask) => ['planned', 'waiting', 'ready'].includes(task.state)
export const attention = (r: ProductionRow) => isOpen(r.summary) &&
  (['blocked', 'decision'].includes(r.summary.group) || !!dispatchHold(r))
export const unstarted = (r: ProductionRow) => isOpen(r.summary) && r.started === false
export const hasProductionFields = (r: ProductionRow) =>
  'initialRoute' in r || 'deliveredAt' in r || 'initialLimit' in r || 'veto' in r

// A carteira anterior não pode devolver um vínculo retirado pelo canal individual.
export function linkedJob(live: Live, key: string, portfolio?: Portfolio, stale?: boolean) {
  const job = live.frame.jobs.find(j => j.key === key)
  if (job?.state !== 'active' || !job.started) return false
  // Só a linha individual V2 confirma o vínculo sem um rótulo público de provedor.
  if (!job.provider && !live.row) return false
  if (!live.row && !portfolio) return true // catálogo v1, com autorização final em monitor.navigate
  const source = live.row ?? (!stale && portfolio?.rows.find(r =>
    identity(r.target) === identity(live.target) && r.generation === live.frame.generation))
  return !!source && isOpen(source.summary) && source.jobs.some(j => j.key === key && j.state === 'active' &&
    j.started === job.started && j.attempt === job.attempt && j.provider === job.provider)
}
export const title = (r: ProductionRow) => r.title || [r.projectName, r.summary.alias, stamp(r.summary.opened), currentStage(r.summary)].join(' · ')
export function blockingTask(r: ProductionRow) {
  if (!isOpen(r.summary) || dispatchHold(r)) return
  const { group, next } = r.summary
  if (next.slice) return r.tasks.find(t => t.id === next.slice && t.state === 'blocked')
  // No plano manual a ação não tem chave de fatia. Não atribuir a decisão a outra falha.
  if (group === 'decision') return next.reason === 'requirement'
    ? r.tasks.find(t => t.state === 'blocked' && t.reason === 'Decisão pendente') : undefined
  return r.tasks.find(t => t.state === 'blocked')
}
export function owner(r: ProductionRow) {
  // O papel da tarefa e a autoria do registro podem divergir de quem resolve o impedimento.
  const { coordination, next } = r.summary
  return coordination && !attention(r) ? roles[coordination.role] : actionRole(next)
}

// A projeção manual não tem orçamento de tentativas nem vagas. Em um plano
// confirmado, waiting já distingue uma dependência de um bloqueio próprio.
export function directImpact(r: ProductionRow, task: ProductionTask, waiting: ProductionTask[]) {
  if (r.capacity === null && r.remaining === null) return waiting.length
  if (!hasProductionFields(r)) return waiting.filter(t => !t.reason).length

  // Na projeção nativa uma dependência pode ocultar outra restrição. Só
  // a ação priorizada traz a contagem do motor com essa verificação.
  const { next, group, impact } = r.summary
  const cause = next.slice ?? blockingTask(r)?.id ?? (group !== 'decision'
    ? r.tasks.find(t => ['running', 'reserved', 'reopened'].includes(t.state))?.id : undefined)
  if (task.id === cause) return impact
  if (!waiting.length || (r.remaining === 0 && waiting.every(t => t.id !== 'E1'))) return 0
  return null
}

export function vetoReason(veto: ProductionRow['veto']) {
  // Um cliente ligado ao servidor anterior pode receber somente a marca de ausência.
  switch (veto) {
    case 'limit': return 'limite de execução'
    case 'capacity': return 'capacidade de execução'
    case 'workspace': return 'restrição do espaço de trabalho'
    case 'targets': return 'restrição de alvos'
    case 'policy': return 'política de execução'
  }
}

// O veto restringe novos despachos no corte. O plano continua descrevendo
// as dependências técnicas e as tentativas que já começaram.
export function dispatchHold(r: Pick<ProductionRow, 'summary' | 'veto'>) {
  if (!isOpen(r.summary)) return
  const cause = vetoReason(r.veto)
  if (cause) return 'Veto · ' + cause
  if (r.summary.next.verb === 'blocked' && r.summary.next.reason === 'ineligible') return 'Despacho impedido'
}
export const dispatchable = (r: ProductionRow, t: ProductionTask) =>
  t.state === 'ready' && isOpen(r.summary) && !dispatchHold(r)

export function actionText(action: Action, hold?: string) {
  if (action.verb === 'blocked' && action.reason === 'ineligible') {
    return describe({ ...action, reason: null }) + ' · ' + (hold ?? 'Despacho impedido')
  }
  if (hold && ['next', 'request', 'retry', 'resume'].includes(action.verb)) {
    return describe({ ...action, verb: 'blocked' }) + ' · ' + hold
  }
  return describe(action)
}

export const activeJobs = (r: ProductionRow) => isOpen(r.summary) ? r.jobs.filter(j => j.state === 'active' && j.started) : []
export const phase = (r: ProductionRow) => unstarted(r) ? 'Backlog' : currentStage(r.summary)
export const accepted = (r: ProductionRow) => r.tasks.filter(t => t.state === 'done').length
export const ratio = (n: number, total: number) => Math.floor(100 * n / total)
export const count = (n: number, unit: string) => n + ' ' + unit + (n === 1 ? '' : 's')
export const matches = (query: string, ...fields: (string | null)[]) =>
  !query || fields.some(value => value && normalize(value).includes(query))
export function plan(r: ProductionRow) {
  if (!r.complete || !r.tasks.length) return r.tasks.length ? 'Plano parcial · sem percentual' : 'Sem tarefas confirmadas'
  const n = accepted(r)
  return n + ' de ' + r.tasks.length + ' tarefas aceitas · ' + ratio(n, r.tasks.length) + '%' +
    (r.planVersion !== null ? ' · plano v' + r.planVersion : '')
}
export function deadline(r: ProductionRow, now: string) {
  if (!r.deadline) return 'Sem prazo confirmado'
  return (isOpen(r.summary) && Date.parse(r.deadline) < Date.parse(now) ? 'Prazo vencido · ' : 'Prazo · ') + stamp(r.deadline)
}
export function priority(r: ProductionRow) {
  const s = r.summary
  if (s.group === 'closed' || s.outcome === 'delivered' || s.outcome === 'adverse') return 5
  if (dispatchHold(r)) return 2
  if (s.group === 'blocked' && (
    r.pendingCoordination?.some(event => event.stage === 'review') ||
    [s.next, ...s.reasons].some(a => ['proof', 'promotion', 'review', 'revalidation'].includes(a.reason ?? ''))
  )) return 0
  if (s.group === 'decision') return 1
  if (s.group === 'blocked') return 2
  if (s.coverage !== 'full' || s.group === 'unknown') return 3
  return isOpen(s) ? 4 : 5
}
function time(value: string | null) {
  return value ? Date.parse(value) : Infinity
}
export function rank(a: ProductionRow, b: ProductionRow, now: string, order?: Desk['order']) {
  const wait = time(a.summary.waitingSince) - time(b.summary.waitingSince)
  const due = time(a.deadline) - time(b.deadline)
  const late = (r: ProductionRow) => Number(isOpen(r.summary) && time(r.deadline) < Date.parse(now))
  if (order === 'wait' && wait) return wait
  if (order === 'deadline' && due) return due
  if (order === 'name') return normalize(title(a)).localeCompare(normalize(title(b)))
  return priority(a) - priority(b) || late(b) - late(a) || (b.summary.impact ?? -1) - (a.summary.impact ?? -1) ||
    wait || identity(a.target).localeCompare(identity(b.target))
}

export function inPeriod(r: ProductionRow, desk: Desk) {
  // Pendências, backlog e encerramentos sem recibo são fotografias do corte.
  if (!desk.since || r.summary.outcome !== 'delivered') return true
  return !!r.deliveredAt && time(r.deliveredAt) >= time(desk.since) && time(r.deliveredAt) < time(desk.until ?? null)
}
// O encerramento administrativo fecha a fila sem mudar o resultado nativo.
// Use o mesmo recorte nos atalhos, nas linhas da fila e nos gastos observados.
export function inQueue(r: ProductionRow, filter?: string) {
  const s = r.summary
  if (!filter) return true
  if (filter === 'open') return isOpen(s)
  if (filter === 'attention') return attention(r)
  if (filter === 'backlog') return unstarted(r)
  if (filter === 'decision') return isOpen(s) && s.group === 'decision'
  const administrative = s.outcome === 'open' && s.group === 'closed' &&
    s.coordination?.stage === 'closure' && s.coordination.status === 'passed'
  if (filter === 'administrative') return administrative
  if (filter === 'undelivered') return administrative || s.outcome === 'adverse'
  return filter === s.outcome
}
export function demandMatch(r: ProductionRow, d: Desk, query: string) {
  const s = r.summary
  return inQueue(r, d.filter) && (!d.phase || d.phase === phase(r)) && (!d.role || d.role === owner(r)) &&
    matches(query, title(r), r.projectName, s.alias, owner(r), phase(r), ...[s.next, ...s.reasons].map(a => actionText(a, dispatchHold(r))))
}
export function taskWaves(r: ProductionRow, task: ProductionTask): string[] {
  if (task.waves) return task.waves
  // Em respostas antigas só a tentativa ativa da própria fatia informa a onda.
  if (!task.agent || !isOpen(r.summary)) return []
  const wave = r.jobs.find(j => j.key === task.agent && j.slice === task.id)?.wave
  return wave ? [wave] : []
}
export function taskMatch(r: ProductionRow, task: ProductionTask, d: Desk, query: string) {
  if (!isOpen(r.summary) && ((d.filter && d.filter !== 'done') || d.agent)) return false
  if (d.filter === 'ready' && !dispatchable(r, task)) return false
  const job = d.agent && task.agent ? r.jobs.find(j => j.key === task.agent) : undefined
  return (!d.filter || d.filter === task.state || (d.filter === 'backlog' && future(task))) &&
    (!d.phase || d.phase === task.phase) && (!d.role || d.role === task.role) &&
    (!d.agent || (!!job && d.agent === identity(r.target) + '.' + job.key)) &&
    (!d.wave || taskWaves(r, task).some(wave => d.wave === identity(r.target) + '.' + wave)) &&
    matches(query, task.title, task.role, task.phase, task.agent, r.projectName, title(r), r.summary.alias)
}

// Referências são opacas. Evitar colisões de títulos e aliases em projetos distintos.
export function groupProjects(data: Portfolio) {
  const groups = new Map<string, { id: string, name: string, rows: ProductionRow[] }>()
  function add(id: string, name: string) {
    if (!groups.has(id)) groups.set(id, { id, name, rows: [] })
    return groups.get(id)!
  }
  for (const p of data.projects) add(p.project, p.projectName)
  for (const r of data.rows) add(r.target.project, r.projectName).rows.push(r)
  const names = new Map<string, string[]>()
  for (const { id, name } of groups.values()) names.set(name, [...(names.get(name) ?? []), id])
  for (const group of groups.values()) {
    const ids = names.get(group.name)!
    if (ids.length > 1) {
      let size = 4
      while (size < group.id.length && ids.some(id => id !== group.id && id.slice(0, size) === group.id.slice(0, size))) size++
      group.name += ' · ' + (size <= 8 ? group.id.slice(0, size) : String(ids.slice().sort().indexOf(group.id) + 1))
    }
  }
  return groups
}

export function median(values: number[]) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  return (sorted[Math.floor(sorted.length / 2)] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2
}

// Janelas concluídas do mesmo tipo não contam duas vezes o mesmo minuto.
// Manter só as medidas, nunca réplicas dos quadros de outras demandas.
export function measure({ timing, live, balance }: Detail) {
  function intervals(kind: 'human' | 'operational' | 'dependency') {
    const periods: { from: number, to: number }[] = []
    for (const span of timing.spans.filter(i => i.kind === kind && i.coverage === 'full' && i.ms !== null)
      .sort((a, b) => time(a.start) - time(b.start))) {
      if (!span.start || !span.end) continue
      const from = time(span.start), to = time(span.end)
      const last = periods.at(-1)
      if (last && from < last.to) last.to = Math.max(last.to, to)
      else periods.push({ from, to })
    }
    return periods.map(p => p.to - p.from)
  }
  const human = intervals('human')
  const wait = [...human, ...intervals('operational'), ...intervals('dependency')]
  const delivered = balance?.receipt && balance.coverage === 'full'
  const reviews = live.frame.jobs.filter(j => ['review-technical', 'review-requirements'].includes(j.stage))
  const first = reviews.filter(j => !j.previous)
  const complete = delivered && live.frame.summary.coverage === 'full'
  return {
    id: identity(live.target), generation: live.frame.generation, wait, human,
    cycle: balance?.receipt && timing.coverage === 'full' ? timing.elapsedMs : null,
    corrections: complete ? balance.corrections.length : null,
    firstPass: complete && first.length === 2 && new Set(first.map(j => j.stage)).size === 2 &&
      first.every(j => j.proof === 'passed' || j.proof === 'failed') ? first.every(j => j.proof === 'passed') : null,
    partial: timing.coverage !== 'full',
  }
}
export type Measure = ReturnType<typeof measure>
