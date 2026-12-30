import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Platform, Pressable, Text, View, useWindowDimensions, type FlatList as NativeList } from 'react-native'
import { FlatList, Icon, TextInput } from '@getpaseo/plugin/client/ui'
import { isOpen, type Portfolio, type ProductionRow as Row, type ProductionTask as Task } from '../shared/contract'
import { normalize, type Desk as NavigationDesk, type Section } from '../shared/model'
import { indicators } from './indicators'
import type { UI } from './Views'
import { coordinationLabel, coordinationWarning, pendingLabels, coverage, currentStage, duration, elapsed, roles, stages, stamp } from './theme'
import {
  accepted, activeJobs, attention, count, deadline, demandMatch, future, groupProjects, identity, inPeriod, inQueue,
  matches, owner, phase, plan, rank, ratio, taskMatch, taskState, taskWaves, title, unstarted, median, blockingTask,
  actionText, dispatchHold, dispatchable, directImpact, hasProductionFields,
} from './production'

type Item = { id: string, render: () => ReactNode }
type Desk = NavigationDesk & { initialRoute?: Row['initialRoute'], returnIndex?: number }
const row = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 } as const
const column = { flexGrow: 1, flexBasis: 200, minWidth: 0, gap: 4 } as const
const headings: Record<Section, string> = {
  projects: 'Projetos', demands: 'Demandas', tasks: 'Tarefas', task: 'Tarefa', people: 'Agentes',
  board: 'Etapas', metrics: 'Indicadores',
}
const nav = [['projects', 'Projetos', 'Layers'], ['demands', 'Operação', 'ListChecks'],
  ['people', 'Agentes', 'Users'], ['metrics', 'Indicadores', 'ChartColumn']] as const
const states = { planned: 'Prontidão desconhecida', waiting: 'Aguardando', ready: 'Pronta', reserved: 'Reservada',
  running: 'Em execução', blocked: 'Intervenção', done: 'Concluída', reopened: 'Reaberta' }
const groups = { decision: 'Decisão', blocked: 'Bloqueio', normal: 'Em andamento', closed: 'Encerrada', unknown: 'Sem confirmação' }
const unique = (values: string[]) => [...new Set(values)].sort()
const join = (...values: (string | null | undefined | false)[]) => values.filter(Boolean).join(' · ')
function labelFor(r: Row, detailed = true) {
  const { coordination, next, group, outcome } = r.summary
  const stage = detailed && currentStage(r.summary)
  if (coordination && !attention(r)) {
    return join(coordinationLabel(coordination, next), stage, detailed && 'geração ' + coordination.generation)
  }
  const status = dispatchHold(r) ? groups.blocked : attention(r) ? groups[group] :
    unstarted(r) ? 'Backlog' : outcome === 'delivered' ? 'Entregue' :
      outcome === 'adverse' ? 'Encerrada sem entrega' : groups[group]
  return join(status, stage, (!detailed || isOpen(r.summary)) && owner(r))
}

function taskStatus(r: Row, t: Task) {
  const hold = t.state === 'ready' && dispatchHold(r)
  return hold ? join('Pronta tecnicamente', hold) : states[t.state]
}

type Options = { id?: string, icon?: string, selected?: boolean, expanded?: boolean,
  wide?: boolean, caption?: string, accent?: string, plain?: boolean,
  figure?: { value: number, basis: number, labelWidth: number } }
function Action({ ui, label, press, options: o, hold }: {
  ui: UI, label: string, press: () => void, options: Options, hold?: () => () => void
}) {
  const [focus, setFocus] = useState(false)
  const release = useRef<(() => void) | null>(null)
  function finish() {
    release.current?.()
    release.current = null
  }
  // Uma invalidação ou desmontagem pode impedir a entrega de onPressOut.
  const canHold = !!hold
  useLayoutEffect(() => finish, [canHold])
  const c = ui.colors
  const active = o.selected
  const color = active ? c.accentForeground : c.foreground
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    aria-pressed={Platform.OS === 'web' ? active : undefined} aria-expanded={o.expanded}
    accessibilityState={{ selected: o.selected, expanded: o.expanded }} focusable
    ref={node => { if (o.id) ui.bind(o.id, node) }} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
    onPressIn={hold && (() => { release.current = hold() })} onPressOut={hold && finish}
    onPress={() => { finish(); press() }} style={({ pressed }) => ({
      minHeight: 48, minWidth: 48, maxWidth: '100%', paddingHorizontal: o.plain ? 4 : 10, paddingVertical: 8,
      borderRadius: 12, borderWidth: 2, borderColor: focus ? c.foreground : active ? c.accent : o.plain ? 'transparent' : c.border,
      backgroundColor: active ? c.accent : pressed ? c.surface2 : o.plain ? 'transparent' : c.surface0,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      ...(o.wide ? { flexGrow: 1, flexBasis: o.figure?.basis ?? 116 } : {}),
      ...(o.figure && { flexWrap: 'wrap' as const }),
    })}>
    {o.icon && <Icon name={o.icon} size={18} color={active ? color : o.accent ?? color} />}
    <Text style={{ color, fontWeight: '600', fontSize: o.figure ? ui.meta : ui.body, flexShrink: 1, fontVariant: ['tabular-nums'],
      ...(o.figure && { flexBasis: o.figure.labelWidth, flexGrow: 1, textAlign: 'center' as const }) }}>
      {o.caption ?? label}
    </Text>
    {o.figure !== undefined && <Text style={{ fontVariant: ['tabular-nums'], fontWeight: '700',
      color: c.foreground, fontSize: 24 }}>{o.figure.value}</Text>}
  </Pressable>
}

// Concilie as páginas antes dos filtros. Só a referência física e a geração
// confirmadas pela sucessora retiram a edição anterior das contagens.
export function currentEditions(portfolio: Portfolio, showHistory: boolean, changes: ReadonlySet<string> = new Set()) {
  const history = new Map<string, Row[]>()
  if (!portfolio.rows.some(r => r.replaces)) return { ...portfolio, history, changes }
  const index = new Map(portfolio.rows.map(r => [identity(r.target), r]))
  const previous = new Map<Row, Row>()
  for (const r of portfolio.rows) {
    if (!r.replaces) continue
    const old = index.get(identity(r.replaces.target))
    if (old && old.generation === r.replaces.generation && old.summary.coverage !== 'legacy') previous.set(r, old)
  }
  const replaced = new Set(previous.values())
  const rows = portfolio.rows.filter(r => !replaced.has(r))
  if (showHistory) for (const current of rows) {
    const chain = new Set<Row>()
    for (let old = previous.get(current); old && !chain.has(old); old = previous.get(old)) chain.add(old)
    if (chain.size) history.set(identity(current.target), [...chain])
  }
  return { ...portfolio, rows, history, changes }
}
type Editions = ReturnType<typeof currentEditions>
const sameCut = (old: Row, now?: Row) => now && identity(old.target) === identity(now.target) &&
  old.generation === now.generation && old.summary.alias === now.summary.alias

// Agrupe as publicações durante o toque. Avançar uma geração não substitui
// a edição. A saída do filtro também não significa perda de autorização.
function duringPress(held: Editions, incoming: Editions): Editions | null {
  if (held === incoming) return held
  const names = new Map(incoming.projects.map(p => [p.project, p.projectName]))
  if (held.projects.some(p => names.get(p.project) !== p.projectName)) return null
  for (const [id, chain] of held.history) {
    const allowed = incoming.history.get(id)
    if (chain.some((old, i) => !sameCut(old, allowed?.[i]))) return null
  }
  const current = new Map(incoming.rows.map(r => [identity(r.target), r]))
  let rows: Row[] | undefined
  for (const [index, old] of held.rows.entries()) {
    const r = current.get(identity(old.target))
    if (!r || r.generation < old.generation || r.summary.alias !== old.summary.alias ||
        r.summary.coverage !== old.summary.coverage) return null
    if (!old.jobs.length || old === r) continue
    // Uma execução pode perder o vínculo sem mudança de geração. Retire
    // esse vínculo de imediato sem mover as demais linhas da carteira.
    const active = new Map(activeJobs(r).map(j => [j.key, j]))
    const jobs = old.jobs.filter(j => {
      const now = active.get(j.key)
      return now && now.started === j.started && now.role === j.role && now.provider === j.provider && now.model === j.model
    })
    const allowed = new Set(jobs.map(j => j.key))
    const agents = new Map(r.tasks.map(t => [t.id, t.agent]))
    const lost = (t: Task) => t.agent && (!allowed.has(t.agent) || agents.get(t.id) !== t.agent)
    if (jobs.length === old.jobs.length && !old.tasks.some(lost)) continue
    rows ??= held.rows.slice()
    rows[index] = { ...old, jobs, tasks: old.tasks.map(t => lost(t) ? { ...t, agent: null } : t) }
  }
  return rows ? { ...held, rows } : held
}

// O recorte e os atalhos acessíveis partem dos mesmos objetos.
export function Production({ ui, data: portfolio, notice }: { ui: UI, data: Portfolio, notice?: string }) {
  const { state: s, colors: c, layout } = ui
  const { fontScale } = useWindowDimensions()
  const loc = s.location
  const d: Desk = loc.desk ?? { section: s.workspace ? 'demands' : 'projects' }
  const { section } = d
  const sortable = section === 'projects' || section === 'demands'
  // O último lote também troca o cabeçalho. Não mova o controle sob o dedo.
  const confirmed = !notice && !s.suspended && !ui.catalogStale
  const incoming = useMemo(() => currentEditions(portfolio, confirmed, ui.changedRows), [portfolio, confirmed, ui.changedRows])
  const [held, hold] = useState<{ data: Editions, section: Section, token: symbol } | null>(null)
  const streaming = useRef(ui.streaming)
  // onPress pode chegar depois de onPressOut, inclusive para um controle
  // que saiu do filtro. Confira o destino na carteira atual sem filtros.
  const latest = useRef<Editions | null>(incoming)
  useLayoutEffect(() => {
    latest.current = incoming
    return () => { latest.current = null }
  }, [incoming])
  function canOpen(project?: string, demand?: string) {
    const current = latest.current
    return current && (!project || current.projects.some(p => p.project === project)) &&
      (!demand || current.rows.some(r => identity(r.target) === demand))
  }
  const available = sortable && confirmed && !incoming.unavailable &&
    !(streaming.current && !ui.streaming)
  const retained = useMemo(() => available && held?.section === section ? duringPress(held.data, incoming) : null,
    [available, held, section, incoming])
  const data = retained ?? incoming
  useLayoutEffect(() => {
    streaming.current = ui.streaming
    if (held && held.data !== retained) hold(retained ? { ...held, data: retained } : null)
  }, [ui.streaming, held, retained])
  const holdBatch = available ? () => {
    const token = Symbol()
    hold({ data, section, token })
    return () => hold(active => active?.token === token ? null : active)
  } : undefined
  const compact = layout === 'compact'
  const query = normalize(loc.search.trim())
  const all = useMemo(() => groupProjects(data), [data])
  const project = d.project ? all.get(d.project) : undefined
  const projectName = (r: Row) => all.get(r.target.project)?.name ?? r.projectName
  const label = (r: Row) => join(projectName(r), r.summary.alias, r.title)
  const scope = d.project ? project?.rows ?? [] : data.rows
  const demand = scope.find(r => identity(r.target) === d.demand)
  const partial = data.partial || !!data.cursor || !!data.unavailable
  const list = useRef<NativeList<Item>>(null)
  const offset = useRef(loc.scroll)
  const root = s.stack.length === 0
  // O mesmo acionador pode disparar novamente antes da renderização da tela anterior.
  const backStack = useRef<typeof s.stack | null>(s.stack)
  useLayoutEffect(() => {
    backStack.current = s.stack
    return () => { backStack.current = null }
  }, [s.stack])
  function back() {
    if (backStack.current !== s.stack) return
    backStack.current = null
    ui.dispatch({ type: 'back' })
  }
  const viewport = section + '.' + s.stack.length
  const working = section === 'tasks' || section === 'demands' || section === 'board'
  const selected = working || section === 'task' ? 'demands' : section
  const [editing, edit] = useState(false)
  const entries: Item[] = []
  function entry(id: string, render: () => ReactNode) { entries.push({ id, render }) }
  const controls: string[][] = []
  const origin = (id: string) => {
    const index = controls.findIndex(row => row.includes(id))
    const desk: Desk = { ...d, returnIndex: index >= 0 ? index : undefined }
    ui.move({ ...(index >= 0 || d.returnIndex !== undefined ? { desk } : {}), focus: id, scroll: offset.current })
  }
  function go(desk: Desk, id: string) {
    if (!canOpen(desk.project, desk.demand)) return
    origin(id)
    ui.move({ desk, view: 'catalog', scroll: 0, focus: null, search: '' }, true)
  }
  function update(patch: Partial<Desk>, search = loc.search) {
    ui.move({ desk: { ...d, ...patch }, search, scroll: 0, focus: null })
  }
  function clear() {
    ui.focus(section === 'projects' ? 'filter.all' : 'filters')
    ui.move({ desk: { section, project: d.project }, search: '', scroll: 0, focus: null })
  }
  function open(r: Row, id: string, from?: Row) {
    const key = identity((from ?? r).target)
    if (!canOpen(r.target.project, key)) return
    if (from && !latest.current?.history.get(key)?.some(old => sameCut(r, old))) return
    origin(id)
    ui.dispatch({ type: 'choose', target: r.target })
  }
  const action = (text: string, onPress: () => void, options: Options = {}) =>
    <Action key={options.id ?? text} ui={ui} label={text} press={onPress} options={options} hold={holdBatch} />
  const link = (text: string, desk: Desk, id: string, opts: Options = {}) =>
    action(text, () => go(desk, id), { id, ...opts })
  const line = (text: string, color = c.foreground, size = ui.body as number, bold = false) =>
    <Text accessibilityRole={size >= 22 ? 'header' : undefined} style={{ color, fontSize: size, flexShrink: 1,
      fontWeight: bold ? '700' : '400', fontVariant: ['tabular-nums'] }}>{text}</Text>
  const meta = (text: string) => line(text, c.foregroundMuted, 14)
  const heading = (text: string) => line(text, c.foreground, 22, true)
  const tone = (r: Row) => r.summary.group === 'blocked' || dispatchHold(r) || r.summary.outcome === 'adverse' ? c.statusDanger :
    r.summary.group === 'decision' ? c.statusWarning : r.summary.outcome === 'delivered' ? c.statusSuccess : c.accent
  const card = (body: ReactNode, signal?: string) =>
    <View style={{ borderWidth: 1, borderRadius: 16, padding: compact ? 12 : 16, gap: 8,
      borderColor: c.border, backgroundColor: c.surface1, minWidth: 0,
      ...(signal ? { borderLeftWidth: 4, borderLeftColor: signal } : {}) }}>{body}</View>
  const tag = (text: string, color: string) => <View style={{ ...row, gap: 6 }}>
    <View style={{ height: 8, width: 8, borderRadius: 4, backgroundColor: color }} />
    {line(text, c.foreground, 14, true)}
  </View>
  const track = (value: number, total: number) => total > 0 && <View style={{ height: 6, borderRadius: 4, backgroundColor: c.surface2 }}>
    <View style={{ width: `${ratio(value, total)}%`, height: 6, borderRadius: 4, backgroundColor: c.statusSuccess }} />
  </View>
  const taskLink = (r: Row, task: Task, prefix = '') => {
    const id = identity(r.target) + '.' + task.id
    return link(join(prefix, task.title, taskStatus(r, task), r.summary.alias),
      { section: 'task', project: r.target.project, demand: identity(r.target), task: task.id }, id,
      { caption: task.title, icon: 'ChevronRight' })
  }
  function demandLink(r: Row, prefix = '', id = identity(r.target)) {
    return r.summary.coverage === 'legacy' ? meta('Registro antigo · somente resumo') :
      action(join(prefix, label(r)), () => open(r, id), { id, caption: prefix || title(r), icon: 'ArrowUpRight' })
  }
  const compare = (a: Row, b: Row) => rank(a, b, data.checkedAt, d.order)
  const order = useRef<{ key: string, ids: string[] }>({ key: '', ids: [] })
  // As posições provisórias valem só até o fim da paginação inicial.
  const [revision, reapply] = useState(0)
  const key = sortable
    ? JSON.stringify([viewport, { ...d, expanded: undefined, options: undefined }, query, !!data.cursor, revision])
    : JSON.stringify([viewport, d, query])
  function stable<T>(items: T[], getId: (item: T) => string) {
    if (key !== order.current.key) return items
    const index = new Map(order.current.ids.map((id, i) => [id, i]))
    return items.sort((a, b) => (index.get(getId(a)) ?? Infinity) - (index.get(getId(b)) ?? Infinity))
  }
  let ordered: string[] = []
  const [removed, setRemoved] = useState<Desk>()
  // A FlatList monta só parte dos cartões. A ausência só é comprovada
  // pelo recorte inteiro, depois da paginação e da revalidação.
  useEffect(() => {
    const id = loc.focus
    if (!id || d.returnIndex === undefined || controls.some(row => row.includes(id))) {
      if (removed) setRemoved(undefined)
      return
    }
    if (!confirmed || partial || ui.busy) return
    const neighbor = controls[Math.min(d.returnIndex, controls.length - 1)]?.[0]
    if (ui.redirectFocus(id, neighbor ?? 'filters')) setRemoved(d)
  })
  const { changes } = data
  useLayoutEffect(() => {
    order.current = { key, ids: ordered }
  })
  useLayoutEffect(() => {
    offset.current = loc.scroll
    list.current?.scrollToOffset({ offset: loc.scroll, animated: false })
  }, [viewport, loc.scroll, loc.search, d.filter, d.order, d.project])
  const population = scope.filter(r => (!d.kind || d.kind === r.summary.kind) &&
    (!d.initialRoute || d.initialRoute === r.initialRoute) && (!d.demand || identity(r.target) === d.demand))
  const source = population.filter(r => inPeriod(r, d))
  const projectList = [...all.values()]
  const details = (r: Row) => {
    const task = blockingTask(r)
    const hold = dispatchHold(r)
    const warning = coordinationWarning(r.summary)
    return <>
      {tag(labelFor(r), tone(r))}
      {r.summary.coordination && attention(r) && line(join(coordinationLabel(r.summary.coordination, r.summary.next), 'geração ' + r.summary.coordination.generation))}
      {warning && line(warning, c.statusWarning)}
      {pendingLabels(r, data.checkedAt).map(label => <React.Fragment key={label}>{line(label, c.statusWarning)}</React.Fragment>)}
      {(!r.summary.coordination || attention(r)) && line(actionText(r.summary.next, hold))}
      {task && line(join(task.title, task.reason))}
      {meta(join(deadline(r, data.checkedAt), isOpen(r.summary) && r.summary.waitingSince && 'Espera ' + elapsed(r.summary.waitingSince, data.checkedAt),
        !hold && r.summary.impact !== null && attention(r) && (hasProductionFields(r)
          ? count(r.summary.impact, 'sucessora') + (r.summary.impact === 1 ? ' diretamente liberável' : ' diretamente liberáveis')
          : 'Impacto ' + r.summary.impact)))}
    </>
  }
  function demandCard(r: Row) {
    return card(<>
      {meta(join(projectName(r), r.summary.alias, r.summary.kind === 'drill' ? 'Ensaio' : r.summary.kind === 'real' ? 'Execução real' : 'Tipo desconhecido',
        changes.has(identity(r.target)) && 'Atualizada'))}
      {r.summary.coverage === 'legacy' && heading(title(r))}
      {demandLink(r)}
      {details(r)}
      {meta(join(plan(r), r.started === null && 'Início desconhecido', r.summary.coverage !== 'full' && coverage[r.summary.coverage]))}
      {r.complete && track(accepted(r), r.tasks.length)}
      <View style={row}>
        {link('Tarefas · ' + r.tasks.length + ' · ' + r.summary.alias, { section: 'tasks', demand: identity(r.target),
          project: r.target.project }, 'tasks.' + identity(r.target), { caption: 'Tarefas · ' + r.tasks.length })}
        {meta('Abertura ' + stamp(r.summary.opened))}
        {data.history.get(identity(r.target))?.map(old => {
          const id = 'previous.' + identity(r.target) + '.' + identity(old.target)
          return action('Edição anterior · ' + old.summary.alias, () => open(old, id, r), { id, icon: 'ArrowUpRight' })
        })}
      </View>
    </>, tone(r))
  }
  const tasks = source.flatMap(r => r.tasks.map(task => ({ r, task })))
  const jobs = source.flatMap(r => activeJobs(r).map(job => ({ r, job })))
  let total = ''
  let distribution: string | undefined
  let summary: ReactNode
  let filters: ReactNode
  let empty = 'Nenhum registro neste recorte.'
  // Um filtro secundário ativo continua visível ao recolher as opções.
  const choice = (text: string, filter?: string, secondary = false) =>
    (!secondary || !compact || d.options || d.filter === filter) &&
      action(text, () => update({ filter }), { id: 'filter.' + (filter ?? 'all'), selected: d.filter === filter })
  const options = (text: string, field: 'role' | 'phase' | 'agent' | 'wave' | 'kind' | 'project' | 'demand' | 'initialRoute',
      items: string[], name = (value: string) => value) => items.length > 0 && <View style={{ gap: 4 }}>
    {meta(text)}
    <View style={row}>
      {action('Todos · ' + text, () => field === 'project' ? go({ section }, 'project.all') : update({ [field]: undefined }),
        { id: field + '.all', selected: !d[field], caption: 'Todos' })}
      {items.map(id => action(name(id), () => field === 'project'
        ? go({ section, project: id }, 'project.' + id)
        : update({ [field]: id }), { id: field + '.' + id, selected: d[field] === id }))}
    </View>
  </View>
  const chips = (pairs: [string, Desk['order']][]) => pairs.map(([text, value]) =>
    action(text, () => {
      if (sortable && d.order === value) reapply(n => n + 1)
      else update({ order: value })
    }, { selected: d.order === value }))
  const kindFilter = options('Classe', 'kind', ['real', 'drill'], id => id === 'real' ? 'Execução real' : 'Ensaio')
  const routeFilter = d.options && scope.some(r => r.initialRoute) &&
    options('Rota', 'initialRoute', ['short', 'full'], id => id === 'short' ? 'Curta' : 'Completa')
  if (section === 'projects') {
    const ready = tasks.filter(({ r, task }) => dispatchable(r, task))
    const shortcuts = [
      ['Pendências', source.filter(attention).length, 'demands', 'attention', 'CircleAlert', c.statusWarning],
      ['Demandas abertas', source.filter(r => isOpen(r.summary)).length, 'demands', 'open', 'Layers', c.accent],
      ['Agentes ativos', jobs.length, 'people', undefined, 'Users', c.accent],
      ['Tarefas prontas', ready.length, 'tasks', 'ready', 'ListChecks', c.statusSuccess],
    ] as const
    // A linha quebra pela largura útil do painel. Reservar seis em para a
    // palavra mais longa e 15 dp por algarismo tabular de 24 sp, na mesma escala.
    const scale = Math.max(1, fontScale)
    const digits = Math.max(...shortcuts.map(([, n]) => String(n).length))
    const labelWidth = Math.ceil(6 * ui.meta * scale)
    const basis = 24 + 18 + 2 * row.gap + labelWidth + Math.ceil(15 * digits * scale)
    summary = !partial && <View style={row}>
      {shortcuts.map(([name, n, section, filter, icon, accent]) =>
        link(name + ' · ' + n, { section, filter }, name,
          { wide: true, icon, accent, figure: { value: n, basis, labelWidth }, caption: name }))}
    </View>
    filters = <View style={row}>
      {choice('Todos')}{choice('Atenção', 'attention')}
      {compact && action('Ordenar e filtrar', () => ui.move({ desk: { ...d, options: !d.options } }), { expanded: !!d.options })}
      {(!compact || d.options) && <>
        {choice('Com prontas', 'ready')}{choice('Pedidos na fila', 'backlog')}
        {chips([['Prioridade', undefined], ['Nome A–Z', 'name'], ['Volume', 'volume'], ['Prazo', 'deadline'], ['Espera', 'wait']])}
      </>}
    </View>
    const cards = projectList.filter(p => matches(query, p.name)).flatMap(p => {
      // O destaque explica a inclusão no filtro. Os atalhos continuam sendo do projeto inteiro.
      const candidates = p.rows.filter(r => !d.filter || (d.filter === 'ready'
        ? r.tasks.some(t => dispatchable(r, t)) : d.filter === 'backlog' ? unstarted(r) : attention(r)))
      if (d.filter && !candidates.length) return []
      return [{ ...p, lead: candidates.sort(compare)[0], tasks: p.rows.flatMap(r => r.tasks),
        jobs: p.rows.flatMap(activeJobs) }]
    })
    cards.sort((a, b) => {
      const byName = normalize(a.name).localeCompare(normalize(b.name))
      if (d.order === 'name') return byName
      if (d.order === 'volume') return b.tasks.length - a.tasks.length || byName
      return a.lead && b.lead ? compare(a.lead, b.lead) : a.lead ? -1 : b.lead ? 1 : byName
    })
    stable(cards, p => p.id)
    ordered = cards.map(p => p.id)
    total = count(cards.length, 'projeto')
    empty = query || d.filter ? 'Nenhum projeto corresponde à busca.' : 'Nenhum projeto disponível neste host.'
    cards.forEach(p => entry(p.id, () => {
      const { lead, id, name } = p
      const expanded = d.expanded === id
      const toggle = () => {
        if (canOpen(id)) ui.move({ desk: { ...d, expanded: expanded ? undefined : id } })
      }
      const shortcut = (unit: string, section: 'demands' | 'tasks' | 'people', n: number, filter?: string) => {
        const caption = unit + ' ' + (partial && !n ? '—' : n)
        return link(join(caption, name), { section, project: id, filter }, [id, section, filter].join('.'), { caption, wide: true })
      }
      return card(<>
        {compact ? <>
          <View style={row}>
            {action(name, toggle,
              { id, expanded, plain: true, icon: expanded ? 'ChevronUp' : 'ChevronDown' })}
            {lead && tag(labelFor(lead, false), tone(lead))}
            {p.rows.some(r => changes.has(identity(r.target))) && meta('Mudou')}
          </View>
          {lead ? meta(join(title(lead), dispatchHold(lead), p.jobs.length > 0 && count(p.jobs.length, 'agente'),
            lead.deadline && deadline(lead, data.checkedAt))) : meta(partial ? 'Consulta incompleta' : 'Sem demandas registradas')}
          <View style={row}>
            {shortcut('Demandas', 'demands', p.rows.length)}
            {shortcut('Tarefas', 'tasks', p.tasks.length)}
          </View>
        </> :
        <View style={{ ...row, alignItems: 'center' }}>
          <View style={{ ...column, flexBasis: 180 }}>
            <View style={row}>
              {action(name, toggle,
                { id, expanded, plain: true, icon: expanded ? 'ChevronUp' : 'ChevronDown' })}
              {p.rows.some(r => changes.has(identity(r.target))) && tag('Mudou', c.accent)}
            </View>
            {meta(p.jobs.length ? join(count(p.jobs.length, 'agente'), ...unique(p.jobs.map(j => roles[j.role]))) : 'Sem agente confirmado')}
          </View>
          <View style={{ ...column, flexBasis: 280 }}>
            {lead ? <>
              {tag(labelFor(lead, false), tone(lead))}
              {line(title(lead), c.foreground, 16, true)}
              {meta(join(currentStage(lead.summary), lead.deadline && deadline(lead, data.checkedAt),
                dispatchHold(lead) || (attention(lead) && !lead.summary.coordination && actionText(lead.summary.next))))}
            </> : meta(partial ? 'Consulta incompleta' : 'Sem demandas registradas')}
          </View>
          <View style={{ ...row, flexBasis: 268, flexGrow: 1 }}>
            {shortcut('Demandas', 'demands', p.rows.length)}
            {shortcut('Tarefas', 'tasks', p.tasks.length)}
          </View>
        </View>}
        {expanded && <>
          {lead && details(lead)}
          {lead && attention(lead) && demandLink(lead, 'Examinar pendência')}
          <View style={row}>
            {shortcut('Backlog de demandas', 'demands', p.rows.filter(unstarted).length, 'backlog')}
            {shortcut('Backlog de tarefas', 'tasks', p.rows.filter(r => isOpen(r.summary))
              .reduce((n, r) => n + r.tasks.filter(future).length, 0), 'backlog')}
            {shortcut('Concluídas', 'tasks', p.tasks.filter(t => t.state === 'done').length, 'done')}
            {shortcut('Entregues', 'demands', p.rows.filter(r => r.summary.outcome === 'delivered').length, 'delivered')}
            {shortcut('Agentes', 'people', p.jobs.length)}
          </View>
          {meta('Somente demandas registradas na Fábrica · previsão exige ciclos comparáveis no detalhe.')}
        </>}
      </>, lead && tone(lead))
    }))
  } else if (section === 'demands' || section === 'board') {
    const items = stable(source.filter(r => demandMatch(r, d, query)).sort(compare), r => identity(r.target))
    ordered = items.map(r => identity(r.target))
    for (const r of items) {
      if (section === 'board' && d.collapsed?.includes(phase(r))) continue
      const id = identity(r.target)
      controls.push(r.summary.coverage === 'legacy' ? ['tasks.' + id] : [id, 'tasks.' + id])
    }
    total = count(items.length, 'demanda')
    empty = 'Nenhuma demanda neste recorte.'
    filters = <>
      <View style={row}>
        {choice('Todas')}{choice('Abertas', 'open', true)}{choice('Atenção', 'attention')}{choice('Decisões', 'decision', true)}
        {choice('Backlog', 'backlog')}{choice('Entregues', 'delivered', true)}{choice('Sem entrega', 'undelivered', true)}
        {choice('Administrativas', 'administrative', true)}{choice('Adversas', 'adverse', true)}
      </View>
      {d.options && <>
        {options('Fase', 'phase', unique(scope.map(phase)))}
        {options('Papel', 'role', unique(scope.map(owner).filter(Boolean)))}
        {kindFilter}
        {routeFilter}
        <View style={row}>{chips([['Prioridade', undefined], ['Espera', 'wait'], ['Prazo', 'deadline'], ['Nome A–Z', 'name']])}</View>
      </>}
    </>
    if (section === 'demands') {
      items.forEach(r => entry(identity(r.target), () => demandCard(r)))
    } else {
      const stages = unique(items.map(phase)).map(name => {
        const rows = items.filter(r => phase(r) === name)
        const first = rows.filter(r => isOpen(r.summary)).map(r => r.summary.waitingSince).filter((v): v is string => !!v).sort()[0]
        return { name, rows, first }
      })
      const flow = ['Backlog', 'Planejamento', 'Preparação', 'Implementação', 'Integração', 'Revisão', 'Validação', 'Promoção', 'Entrega', 'Publicação da versão', 'Implantação', 'Encerramento']
      stages.sort((a, b) => flow.indexOf(a.name) - flow.indexOf(b.name))
      function lane({ name, rows, first }: typeof stages[number]) {
        const closed = d.collapsed?.includes(name)
        return <View key={name} style={{ ...column, alignSelf: 'flex-start', gap: 8 }}>
          {action(name + ' · ' + rows.length, () => ui.move({ desk: { ...d, collapsed: closed
            ? d.collapsed?.filter(f => f !== name) : [...(d.collapsed ?? []), name] } }),
            { expanded: !closed, icon: closed ? 'ChevronDown' : 'ChevronUp' })}
          {meta('Bloqueios ' + rows.filter(r => isOpen(r.summary) && (r.summary.group === 'blocked' || dispatchHold(r))).length + ' · maior espera ' + elapsed(first ?? null, data.checkedAt))}
          {!closed && rows.map(r => <View key={identity(r.target)}>{demandCard(r)}</View>)}
        </View>
      }
      const columns = compact ? 1 : layout === 'wide' ? 3 : 2
      if (compact) filters = <>{filters}<View style={row}>{stages.map(({ name }, i) =>
        action('Ir para ' + name, () => {
          ui.move({ desk: { ...d, collapsed: d.collapsed?.filter(f => f !== name) } })
          list.current?.scrollToIndex({ index: i, animated: false })
        }))}</View></>
      stages.filter((_, i) => i % columns === 0).forEach((_, i) => {
        const group = stages.slice(i * columns, (i + 1) * columns)
        entry(group[0].name, () => <View style={{ ...row, alignItems: 'flex-start' }}>{group.map(lane)}</View>)
      })
    }
  } else if (section === 'tasks') {
    const agents = new Map<string, string>()
    const waves = new Map<string, string>()
    for (const { r, job } of jobs) {
      const key = identity(r.target) + '.'
      agents.set(key + job.key, join(label(r), job.key, roles[job.role]))
    }
    for (const { r, task } of tasks) for (const wave of taskWaves(r, task))
      waves.set(identity(r.target) + '.' + wave, join(label(r), 'Onda ' + wave.slice(1)))
    const items = tasks.filter(({ r, task }) => taskMatch(r, task, d, query))
    for (const { r, task } of items) controls.push([identity(r.target) + '.' + task.id])
    total = count(items.length, 'tarefa')
    if (!d.filter && !partial && items.length) {
      const open = items.filter(x => isOpen(x.r.summary))
      const blocked = open.filter(x => x.task.state === 'blocked').length
      const done = items.filter(x => x.task.state === 'done').length
      const reserved = open.filter(x => x.task.state === 'reserved').length
      const reopened = open.filter(x => x.task.state === 'reopened').length
      const historical = items.filter(x => !isOpen(x.r.summary) && x.task.state !== 'done').length
      distribution = join(open.filter(x => x.task.state === 'running').length + ' em execução',
        blocked + (blocked === 1 ? ' intervenção' : ' intervenções'),
        open.filter(x => future(x.task)).length + ' em backlog', count(done, 'concluída'),
        reserved > 0 && count(reserved, 'reservada'), reopened > 0 && count(reopened, 'reaberta'),
        historical > 0 && count(historical, 'histórica'))
    }
    filters = <>
      <View style={row}>
        {choice('Todas')}{choice('Em execução', 'running')}{choice('Intervenção', 'blocked')}{choice('Backlog', 'backlog')}
        {(['ready', 'waiting', 'done', 'planned', 'reserved', 'reopened'] as const).map(k => choice(taskState[k], k, true))}
      </View>
      {d.options && <>
        {options('Demanda', 'demand', scope.map(r => identity(r.target)), id => label(scope.find(r => identity(r.target) === id)!))}
        {options('Fase da tarefa', 'phase', unique(tasks.map(x => x.task.phase)))}
        {options('Papel', 'role', unique(tasks.map(x => x.task.role)))}
        {options('Agente', 'agent', [...agents.keys()], id => agents.get(id)!)}
        {options('Onda conhecida', 'wave', [...waves.keys()], id => waves.get(id)!)}
        {kindFilter}
      </>}
    </>
    empty = demand && !demand.tasks.length ? 'Sem tarefas confirmadas para esta demanda.' : 'Nenhuma tarefa neste recorte.'
    const columns = compact ? 1 : layout === 'wide' ? 3 : 2
    items.filter((_, i) => i % columns === 0).forEach((_, i) => {
      const slice = items.slice(i * columns, (i + 1) * columns)
      entry(identity(slice[0].r.target) + '.' + slice[0].task.id, () =>
        <View style={{ ...row, alignItems: 'stretch' }}>{slice.map(({ r, task: t }) => {
          const color = t.state === 'blocked' ? c.statusDanger : t.state === 'done' ? c.statusSuccess :
            t.state === 'running' ? c.accent : t.state === 'ready' ? c.statusWarning : c.border
          return <View key={identity(r.target) + '.' + t.id} style={column}>
            {card(<>
              {meta(label(r))}
              {isOpen(r.summary) ? tag(join(taskStatus(r, t), t.agent), color)
                : tag(join('Demanda encerrada', 'Último estado', states[t.state]), c.foregroundMuted)}
              {taskLink(r, t)}
              {line(join(t.phase, t.role))}
              {t.reason && meta(t.reason)}
            </>, color)}
          </View>
        })}</View>)
    })
  } else if (section === 'task') {
    const r = demand
    const t = r?.tasks.find(t => t.id === d.task)
    empty = 'Tarefa indisponível nesta edição. Volte à lista para conferir o plano.'
    if (r && t) {
      const hold = dispatchHold(r)
      const byId = new Map(r.tasks.map(x => [x.id, x]))
      const parents = (x: Task) => x.dependsOn.flatMap(id => byId.get(id) ?? [])
      const successors = r.tasks.filter(x => x.dependsOn.includes(t.id))
      const pending = (x: Task) => parents(x).filter(p => p.id !== t.id && p.state !== 'done')
      const waiting = successors.filter(x => x.state === 'waiting' && !pending(x).length)
      const impact = directImpact(r, t, waiting)
      entry('task', () => card(<>
        {meta(label(r))}
        {heading(t.title)}
        {isOpen(r.summary) ? tag(join(taskStatus(r, t), t.role, t.agent), t.state === 'blocked' || (hold && t.state === 'ready') ? c.statusDanger : c.accent)
          : tag(join('Demanda encerrada', 'Último estado', states[t.state], t.role), c.foregroundMuted)}
        {t.reason && line(t.reason)}
        {meta(join('Fase da tarefa · ' + t.phase, 'Demanda · ' + phase(r)))}
        {t.criteria && t.accepted !== null ? <>
          {line(t.accepted + ' de ' + t.criteria + ' critérios aceitos · ' + ratio(t.accepted, t.criteria) + '%', c.foreground, 16, true)}
          {track(t.accepted, t.criteria)}
          {t.state !== 'done' && meta('Aceite formal da tarefa pendente.')}
        </> : meta(t.state === 'done' ? 'Aceite confirmado' : 'Sem divisão comprovada em critérios')}
        {demandLink(r, 'Abrir demanda')}
      </>, tone(r)))
      entry('before', () => card(<>
        {heading('Depende de')}
        {!t.dependsOn.length && meta(r.complete ? 'Sem predecessoras.' : 'Relações não confirmadas.')}
        {parents(t).map(p => <View key={p.id} style={row}>{taskLink(r, p)}{line(taskStatus(r, p))}</View>)}
      </>))
      entry('after', () => card(<>
        {heading('Tarefas sucessoras')}
        {!successors.length && meta(r.complete ? 'Sem sucessoras diretas.' : 'Relações não confirmadas.')}
        {successors.map(x => {
          const other = pending(x)
          return <View key={x.id} style={{ gap: 4 }}>
            {taskLink(r, x)}
            {line(join(other.length ? 'Ainda depende de ' + other.map(p => p.title).join(' e ') : taskStatus(r, x), x.reason))}
          </View>
        })}
        {!!successors.length && isOpen(r.summary) && t.state !== 'done' && meta(
          hold ? 'Novos despachos impedidos · ' + hold :
          !r.complete ? 'Grafo parcial · condições restantes desconhecidas.' :
          impact === null ? 'Impacto direto sem confirmação do motor.' :
          impact + ' sem outra predecessora pendente ou condição registrada. Só o motor confirma prontidão.')}
      </>))
    }
  } else if (section === 'people') {
    const visible = jobs.filter(({ r, job }) => matches(query, label(r), job.key, job.provider, job.model ?? null, roles[job.role], stages[job.stage]))
    total = count(visible.length, 'agente') + (visible.length === 1 ? ' ativo' : ' ativos')
    empty = 'Nenhuma execução com início confirmado neste recorte.'
    visible.forEach(({ r, job }) => {
      const id = identity(r.target) + '.' + job.key
      const task = r.tasks.find(t => t.agent === job.key)
      entry(id, () => card(<>
        {meta(join(projectName(r), r.summary.alias, job.key, 'Tentativa ' + job.attempt))}
        {heading(title(r))}
        {tag(join(roles[job.role], job.provider, stages[job.stage], job.wave), c.accent)}
        {meta('Modelo observado · ' + (job.model ?? 'indisponível'))}
        {line(join(task?.title, 'Tempo observado ' + elapsed(job.started, data.checkedAt)))}
        {meta(join('Capacidade da demanda ' + (r.capacity ?? '—'), 'Saldo de tentativas ' + (r.remaining ?? '—')))}
        <View style={row}>
          {action(join('Ver execução', label(r), job.key), () => {
            origin(id)
            ui.dispatch({ type: 'choose', target: r.target, job: job.key, generation: r.generation })
          }, { id, icon: 'ArrowUpRight', caption: 'Ver execução' })}
          {task && taskLink(r, task)}
        </View>
      </>, c.accent))
    })
    summary = meta('Execuções ativas com início confirmado por demanda. Reservas, reconciliações e tentativas encerradas ficam no detalhe.')
  } else {
    const end = Date.parse(data.checkedAt) + 1
    const days = d.days
    const period = (value?: number) => update({ days: value,
      since: value ? new Date(end - value * 86400000).toISOString() : undefined,
      until: value ? new Date(end).toISOString() : undefined })
    filters = <>
      <View style={row}>
        {action('Todo o período', () => period(), { selected: !days })}
        {[7, 30, 90].map(n => action(n + ' dias', () => period(n), { selected: n === days }))}
      </View>
      {kindFilter}
      {routeFilter}
    </>
    const included = projectList.filter(p => (!d.project || d.project === p.id) && matches(query, p.name))
    const ids = new Set(included.map(p => p.id))
    const cases = source.filter(r => ids.has(r.target.project))
    const deliveries = population.filter(r => ids.has(r.target.project) && r.summary.outcome === 'delivered')
    const excluded = deliveries.filter(r => !r.deliveredAt).length
    const previous = d.since && d.until ? { ...d, until: d.since,
      since: new Date(2 * Date.parse(d.since) - Date.parse(d.until)).toISOString() } : null
    const confirmed = !partial && !ui.catalogStale && !ui.portfolioError
    const comparable = previous && confirmed && !excluded
    const prior = comparable ? deliveries.filter(r => inPeriod(r, previous)) : []
    const combined = confirmed ? indicators(cases) : null
    total = count(included.length, 'projeto') + ' · ' + count(cases.length, 'demanda')
    summary = <>
      {line('Entregas por recibo · filas na posição atual', c.foreground, 16, true)}
      {meta(d.since && d.until ? 'De ' + stamp(d.since) + ' até antes de ' + stamp(d.until) +
        ' · ' + excluded + ' sem data fora da janela' : 'Todo o período · ' + excluded + ' entregas sem data confirmada.')}
      {comparable && <View style={row}>
        {tag('Entregues · ' + cases.filter(r => r.summary.outcome === 'delivered').length, c.accent)}
        {line('Período anterior · ' + count(prior.length, 'entrega'))}
      </View>}
      {days && !comparable && meta('Comparação indisponível com cobertura parcial ou recibos sem data.')}
      {combined?.lines.map(text => <View key={text}>{line(text)}</View>)}
      {!confirmed && meta('Indicadores aguardando confirmação da amostra.')}
      {meta('Pausa humana não mede esforço. Autonomia exige decisões observadas, inclusive aceites obrigatórios.')}
      {ui.busy && line('Conferindo a amostra…')}
    </>
    const measured = new Map(ui.measures?.map(m => [m.id, m]))
    included.forEach(group => {
      const sample = cases.filter(r => r.target.project === group.id)
      const groupMetrics = combined && included.length > 1 ? indicators(sample) : combined
      const plans = sample.filter(r => r.complete && r.tasks.length)
      const n = plans.reduce((sum, r) => sum + r.tasks.length, 0)
      const done = plans.reduce((sum, r) => sum + accepted(r), 0)
      const waiting = sample.filter(r => isOpen(r.summary) && r.summary.waitingSince && Date.parse(r.summary.waitingSince) <= Date.parse(data.checkedAt))
      const times = waiting.map(r => Date.parse(data.checkedAt) - Date.parse(r.summary.waitingSince!)).sort((a, b) => a - b)
      const observed = sample.flatMap(r => measured.get(identity(r.target)) ?? [])
      const cycles = observed.flatMap(m => m.cycle ?? [])
      const closedWaits = observed.flatMap(m => m.wait)
      const corrected = observed.filter(m => m.corrections !== null)
      const passed = observed.filter(m => m.firstPass !== null)
      const human = observed.flatMap(m => m.human)
      const metric = (name: string, filter: string) => {
        const length = sample.filter(r => inQueue(r, filter)).length
        return link(join(group.name, name, String(length)), { section: 'demands', project: group.id, filter,
          initialRoute: d.initialRoute, kind: d.kind, since: d.since, until: d.until, days }, group.id + '.' + filter, { caption: name + ' · ' + length, wide: true })
      }
      entry(group.id, () => card(<>
        {heading(group.name)}
        {meta(count(sample.length, 'demanda') + ' · ' + count(plans.length, 'plano') + ' com base completa')}
        <View style={row}>
          {metric('Abertas', 'open')}
          {metric('Entregues', 'delivered')}
          {metric('Pendências', 'attention')}
          {metric('Sem entrega', 'undelivered')}
        </View>
        {meta('Encerradas sem entrega por tipo')}
        <View style={row}>
          {metric('Administrativas', 'administrative')}
          {metric('Adversas', 'adverse')}
        </View>
        {comparable && meta('Período anterior · ' + count(prior.filter(r => r.target.project === group.id).length, 'entrega'))}
        {included.length > 1 && groupMetrics?.lines.filter(text => !text.includes('indisponível'))
          .map(text => <View key={text}>{line(text)}</View>)}
        {n > 0 && <>
          {line(done + ' de ' + n + ' tarefas aceitas · ' + ratio(done, n) + '%')}
          {track(done, n)}
          {meta('Soma das tarefas dos planos completos. ' + (sample.length - plans.length) + ' demandas fora da base.')}
        </>}
        {line('Espera aberta · mediana ' + duration(median(times)) + ' · ' + count(times.length, 'demanda'))}
        {observed.length > 0 && <>
          {line('Ciclo de entregas · mediana ' + duration(median(cycles)) + ' · ' + count(cycles.length, 'entrega'))}
          {line('Esperas concluídas · mediana ' + duration(median(closedWaits)) + ' · ' + count(closedWaits.length, 'intervalo'))}
          {line('Pausas humanas · mediana ' + duration(median(human)) + ' · ' + count(human.length, 'intervalo'))}
          {meta('Sobreposições da mesma natureza unidas por demanda. ' + observed.filter(m => m.partial).length + ' com histórico parcial.')}
          {line('Ambos os pareceres na primeira tentativa · ' + (passed.length ?
            passed.filter(m => m.firstPass).length + ' de ' + passed.length : 'sem base completa'))}
          {line('Entregas com correção · ' + (corrected.length ?
            corrected.filter(m => m.corrections).length + ' de ' + corrected.length : 'sem base completa'))}
          {meta('Histórico consultado em ' + observed.length + ' de ' + sample.length + ' demandas. Cada medida exclui casos sem base confirmada.')}
        </>}
        {sample.some(r => r.summary.coverage !== 'legacy') && !ui.catalogStale && !ui.busy && !partial &&
          action('Conferir tempos e qualidade · ' + group.name, () =>
            ui.dispatch({ type: 'sample', ids: sample.map(r => identity(r.target)) }),
          { caption: 'Conferir tempos e qualidade', icon: 'Clock' })}
        {!!sample.length && action('Amostra · ' + group.name, () => ui.move({ desk: { ...d, expanded: d.expanded === group.id ? undefined : group.id } }),
          { expanded: d.expanded === group.id, icon: 'List', caption: d.expanded === group.id ? 'Recolher amostra' : 'Ver amostra' })}
        {d.expanded === group.id && sample.map(r => {
          const m = measured.get(identity(r.target))
          return <View key={identity(r.target)} style={{ gap: 4 }}>
          {demandLink(r)}
          {groupMetrics?.contributors.get(identity(r.target))?.map((text, index) => <View key={index}>{meta(text)}</View>)}
          {meta(join(labelFor(r), plan(r), 'Abertura ' + stamp(r.summary.opened),
            waiting.includes(r) && 'Espera ' + elapsed(r.summary.waitingSince, data.checkedAt)))}
          {m && meta(join('Ciclo ' + duration(m.cycle), 'Esperas ' + (m.wait.map(duration).join(', ') || 'sem intervalo confirmado'),
            m.firstPass !== null && (m.firstPass ? 'Pareceres na primeira tentativa' : 'Parecer inicial recusado'),
            m.corrections !== null && 'Correções ' + m.corrections))}
        </View>})}
      </>))
    })
  }
  const missing = !!((d.project && !project) || (d.demand && !demand))
  const scopeName = project?.name ?? (s.workspace ? projectList[0]?.name : undefined)
  const filtersActive = !!(d.role || d.phase || d.agent || d.wave || d.kind || d.initialRoute || d.filter || d.demand || d.days || query)
  const menu = section !== 'task' && <View style={{ gap: 8 }}>
    {working && <View style={row}>
      {(['demands', 'tasks', 'board'] as const).map(next =>
        action(next === 'demands' ? 'Fila' : headings[next], () => {
          if (next === section) return
          const switchUnit = section === 'tasks' || next === 'tasks'
          if (switchUnit) go({ section: next, project: d.project }, 'switch.' + next)
          else update({ section: next })
        }, { selected: section === next, id: 'switch.' + next, wide: !compact }))}
    </View>}
    <View style={row}>
      <TextInput accessibilityLabel={'Buscar ' + headings[section].toLowerCase()} value={loc.search}
        placeholder={section === 'projects' || section === 'metrics' ? 'Buscar projeto' : 'Buscar por nome ou papel'}
        placeholderTextColor={c.foregroundMuted} onChangeText={search => update({}, search)}
        onFocus={() => edit(true)} onBlur={() => edit(false)}
        style={{ minHeight: 48, minWidth: 48, flexBasis: compact ? 140 : 176, flexGrow: 1, fontSize: 16, color: c.foreground,
          borderColor: editing ? c.accent : c.border, backgroundColor: c.surface1, borderWidth: 2, paddingHorizontal: 12, borderRadius: 12 }} />
      {section !== 'projects' && action('Filtros', () => ui.move({ desk: { ...d, options: !d.options } }),
        { id: 'filters', expanded: !!d.options, icon: 'SlidersHorizontal' })}
      {filtersActive && action('Limpar filtros', clear, { icon: 'X' })}
    </View>
    {d.options && section !== 'projects' && options('Projeto', 'project', projectList.map(p => p.id), id => all.get(id)!.name)}
    {filters}
    {removed === d && <Text accessibilityLiveRegion="polite" aria-live="polite"
      style={{ fontSize: ui.body, color: c.foreground }}>
      {section === 'tasks' ? 'A tarefa saiu deste recorte.' : 'A demanda saiu deste recorte.'}
    </Text>}
    <Text accessibilityLiveRegion="polite" aria-live="polite" style={{ fontSize: 16, fontWeight: '600', color: c.foreground }}>
      {join(total, partial && 'leitura parcial', d.days && d.days > 0 ? 'Recibos em ' + d.days + ' dias' : undefined,
        d.initialRoute && (d.initialRoute === 'short' ? 'Rota curta' : 'Rota completa'))}
    </Text>
    {distribution && <Text accessibilityLiveRegion="polite" aria-live="polite"
      style={{ fontSize: ui.meta, color: c.foregroundMuted }}>{distribution}</Text>}
  </View>
  return <FlatList key={viewport} ref={list} style={{ flex: 1 }} data={missing ? [] : entries}
    keyExtractor={item => item.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
    initialNumToRender={8} windowSize={7} contentContainerStyle={{ padding: compact ? 12 : 20, gap: 12, paddingBottom: 40 }}
    onScroll={e => { offset.current = Math.max(0, Math.round(e.nativeEvent.contentOffset.y)) }}
    onMomentumScrollEnd={() => ui.move({ scroll: offset.current })}
    onScrollEndDrag={() => ui.move({ scroll: offset.current })}
    onScrollToIndexFailed={({ averageItemLength, index }) => list.current?.scrollToOffset({ offset: averageItemLength * index, animated: false })}
    ListHeaderComponent={<View style={{ gap: 12 }}>
      <View style={row}>
        {!root && action('Voltar', back, { icon: 'ArrowLeft' })}
        {nav.map(([section, name, icon]) => action(name, () => go({ section }, 'nav.' + section),
          { id: 'nav.' + section, selected: selected === section, plain: true, icon: compact ? undefined : icon }))}
        {s.workspace && action('Todos os projetos', () => ui.dispatch({ type: 'all' }), { icon: 'Layers' })}
      </View>
      <View style={row}>
        <View style={column}>
          {heading(join(headings[section], scopeName))}
          {demand && section !== 'task' && line(title(demand))}
          {meta(join(ui.catalogStale ? 'Última confirmação' : ui.streaming ? 'Ao vivo' : 'Consulta periódica', stamp(data.checkedAt)))}
        </View>
        {action('Atualizar', () => ui.dispatch({ type: 'refresh' }), { icon: 'RefreshCw' })}
      </View>
      {(partial || notice || ui.catalogStale) && <View accessibilityRole="alert">
        {line(join(notice, ui.catalogStale && 'Última leitura desatualizada',
          partial && 'Cobertura parcial · totais ainda não confirmados',
          data.unavailable > 0 && count(data.unavailable, 'leitura') + ' sem confirmação'), c.statusWarning)}
      </View>}
      {summary}
      {menu}
    </View>}
    ListEmptyComponent={card(meta(missing ? 'A seleção não está disponível nesta leitura. Volte para conferir o projeto.' :
      partial ? 'Aguardando confirmação dos registros.' : empty))}
    renderItem={({ item }) => <>{item.render()}</>} />
}
