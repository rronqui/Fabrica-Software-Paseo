import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AccessibilityInfo, BackHandler, Platform, Pressable, Text, View, useWindowDimensions } from 'react-native'
import type { FlatList as NativeList } from 'react-native'
import type { PluginTheme } from '@getpaseo/plugin'
import { FlatList, Icon, ScrollView, TextInput } from '@getpaseo/plugin/client/ui'
import type {
  Action, Code, Detail, Fact, Filters, Frame, Job, Key, Live, N, Point, Reason, Row, Span, Target, Portfolio,
  ProductionStep, ProductionEvidence, ProductionRow,
} from '../shared/contract'
import { changes, freshness, rankRows } from '../shared/model'
import { isOpen } from '../shared/contract'
import type { Event, Location, State } from '../shared/model'
import { flowEntries, sliceStatus, type Entry } from './Flow'
import { Production } from './Portfolio'
import { identity, plan, accepted, ratio, title, deadline, count, vetoReason, actionText, dispatchHold, attention, linkedJob, hasProductionFields, type Measure } from './production'
import {
  coordinationLabel, coordinationWarning, pendingLabels, coverage, currentStage, describe, duration, elapsed, facts, kinds, layoutFor, monitorTheme, phases,
  proofs, reasons, roles, stages, stamp, status, tone,
} from './theme'

export type Intent = Event | { type: 'all' | 'more' | 'refresh' | 'previous' | 'next' | 'openAgent' | 'workspace' }
  | { type: 'choose', target: Target, job?: Key, generation?: N } | { type: 'jump', point: Point, record?: boolean }
  | { type: 'inspect', slice: Key | null, job: Key | null }
  | { type: 'sample', ids: string[] }

export type ViewProps = {
  observePortfolio?: () => () => void
  handlesBack?: () => boolean
  rememberScroll?: (location: Location, y: number) => void
  restoreTimelineFocus?: () => boolean
  portfolio?: Portfolio
  changedRows?: ReadonlySet<string>
  streaming?: boolean
  awaitingConfirmation?: boolean
  measures?: Measure[]
  portfolioError?: Code
  state: State, rows: Row[], detail: Detail | null, events: Fact[], partial: boolean,
  error: Code | null, busy: boolean, theme: PluginTheme, compact: boolean, now: N,
  catalogCheckedAt?: string, catalogStale?: boolean, catalogUnavailable?: number, catalogMore?: boolean,
  record?: Fact, replayThrough?: number, historyMore?: boolean,
  dispatch: (action: Intent) => void
}

type KeyEvent = { key?: string, nativeEvent?: { key?: string }, preventDefault(): void, stopPropagation(): void }
type Binding = (id: string, node: View | null) => void
export type UI = ViewProps & ReturnType<typeof monitorTheme> & {
  layout: ReturnType<typeof layoutFor>
  bind: Binding
  measureReturn?: (drag?: boolean, offset?: number) => void
  move: (patch: Partial<Location>, push?: boolean) => void
  inspect: (slice: Key | null, job?: Key | null, origin?: string, scroll?: number) => void
  focus: (id: string) => void
  redirectFocus: (from: string, to: string) => boolean
  trackTab: (id: string | null) => void
}
type Current = UI & { frame: Frame, live: Live, cut?: ProductionRow, hold?: string, actionNotice?: string,
  openRecord: (point: Point, origin: string) => void }
type Props = { ui: UI, children?: React.ReactNode }
const rowStyle = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 } as const
const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ')
const same = (a: Target, b: Target) => a.project === b.project && a.run === b.run && a.edition === b.edition
const pointId = (p: Point) => p.generation + '.' + p.position
const waveName = (id: Key) => 'Onda ' + id.slice(1)
const classes = { real: 'Execução real', drill: 'Ensaio', unknown: 'Tipo não reconhecido' }
const confirmation = { live: 'Ao vivo', stale: 'Desatualizado', offline: 'Desconectado', empty: 'Sem confirmação' }
function confirmationLabel(ui: Current, fresh: ReturnType<typeof freshness>) {
  if (fresh === 'offline' && ui.awaitingConfirmation) return 'Aguardando nova confirmação'
  if (fresh === 'live' && ui.state.mode !== 'live') return 'Quadro fixo'
  return confirmation[fresh]
}
const groups = { decision: 'Decisão', blocked: 'Bloqueio', normal: 'Acompanhamento', closed: 'Encerrada', unknown: 'Estado não reconhecido' }
const errors: Record<Code, string> = {
  MISSING: 'Registro ausente. Confira o projeto selecionado.',
  INVALID: 'Registro inválido. Não foi possível confirmar este corte.',
  DENIED: 'Sem autorização de leitura. Confira o acesso no Paseo.',
  UNAVAILABLE: 'Leitura indisponível. Confira o host e a ativação do plugin.',
  UNSTABLE: 'O registro mudou durante a consulta. Atualize a leitura.',
  INCOMPATIBLE: 'Formato incompatível. Confira a versão instalada no host.',
  EXPIRED: 'Vínculo expirado. Atualize a lista e selecione novamente.',
  UNLINKED: 'Vínculo indisponível. Confira a atividade no projeto de origem.',
}

function Line({ ui, children, heading, muted, color }: Props & { heading?: boolean, muted?: boolean, color?: string }) {
  return <Text accessibilityRole={heading ? 'header' : undefined} style={{
    color: color ?? (muted ? ui.colors.foregroundMuted : ui.colors.foreground),
    fontSize: heading ? ui.title : muted ? ui.meta : ui.body, fontWeight: heading ? '700' : '400',
    flexShrink: 1, minWidth: 0, maxWidth: '100%', fontVariant: ['tabular-nums'],
  }}>{children}</Text>
}

function Card({ ui, children, signal }: Props & { signal?: string }) {
  return <View style={{ borderWidth: 1, borderColor: ui.colors.border, borderRadius: 12,
    padding: 12, backgroundColor: ui.colors.surface1, gap: ui.gap,
    ...(signal ? { borderLeftWidth: 4, borderLeftColor: signal } : {}) }}>{children}</View>
}

type ButtonProps = {
  ui: UI, label: string, press: () => void, id?: string, selected?: boolean,
  disabled?: boolean, icon?: string, tab?: boolean, keys?: (event: KeyEvent) => void,
  expanded?: boolean, onFocus?: () => void, group?: string,
}
function Button({ ui, label, press, id, selected, disabled, icon, tab, keys, expanded, onFocus, group }: ButtonProps) {
  const [focus, setFocus] = useState(false)
  const { colors } = ui
  const color = selected ? colors.accentForeground : colors.foreground
  // O renderizador web do Paseo não traduz accessibilityState.selected.
  const keyboard = Platform.OS === 'web' && keys ? {
    onKeyDown: keys, 'aria-selected': !!selected,
    tabIndex: selected || (id === 'process' && !tabs.some(([view]) => view === ui.state.location.view))
      ? 0 as const : -1 as const,
  } : {}
  return <Pressable {...keyboard} accessibilityRole={tab ? 'tab' : 'button'}
    aria-pressed={Platform.OS === 'web' && !tab ? selected : undefined} aria-expanded={expanded}
    accessibilityState={{ selected, disabled, expanded }} accessibilityLabel={join(group, label)}
    ref={node => { if (id) ui.bind(id, node) }}
    onFocus={() => { setFocus(true); if (tab && id) ui.trackTab(id); onFocus?.() }}
    onBlur={() => { setFocus(false); if (tab) ui.trackTab(null) }}
    focusable={!disabled} disabled={disabled} onPress={press}
    style={({ pressed }) => ({
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
      minWidth: ui.target, minHeight: ui.target, maxWidth: '100%', paddingHorizontal: 10,
      paddingVertical: 8, borderRadius: 10, borderWidth: 2,
      borderColor: focus ? colors.foreground : selected ? colors.accent : colors.border,
      backgroundColor: selected ? colors.accent : pressed ? colors.surface2 : colors.surface0,
    })}>
    {icon && ui.layout !== 'compact' && <Icon name={icon} size={18} color={color} />}
    <Text style={{ color: disabled ? colors.foregroundMuted : color, fontSize: ui.body, fontWeight: '600', flexShrink: 1 }}>
      {label}
    </Text>
  </Pressable>
}

function Jump({ ui, point, label }: { ui: Current, point: Point | null, label: string }) {
  if (!point || point.generation > ui.frame.generation) return null
  // Segurança e validação podem levar ao mesmo ponto por botões diferentes.
  const id = 'point-' + pointId(point) + '-' + label
  return <Button ui={ui} icon="History" label={label + ' · ' + pointId(point)}
    id={id} press={() => ui.openRecord(point, id)} />
}

function Notice({ ui }: Props) {
  return <>
    {ui.busy && <Line ui={ui} muted>Conferindo registros…</Line>}
    {ui.error && <View accessibilityRole="alert" style={rowStyle}>
      <Line ui={ui} color={ui.colors.statusDanger}>{errors[ui.error]}</Line>
      <Button ui={ui} label="Tentar novamente" press={() => ui.dispatch({ type: 'refresh' })} />
    </View>}
    {ui.partial && <Line ui={ui} color={ui.colors.statusWarning}>Cobertura parcial · há páginas ou leituras por conferir.</Line>}
  </>
}

function returningToItem({ location, shown }: State) {
  const { view, focus } = location
  if (Platform.OS !== 'android' || !focus || !shown || (view !== 'agents' && view !== 'process')) return false
  if (view === 'process' && shown.frame.slices.some(slice => slice.key === focus)) return true
  return shown.frame.jobs.some(job => (view === 'agents' || !job.slice) &&
    (focus === job.key || focus === 'previous.' + job.key))
}

function List({ ui, entries, header, empty, more, position }: {
  position?: React.MutableRefObject<number>
  ui: UI, entries: Entry[], header: React.ReactElement, empty?: string, more?: boolean
}) {
  const list = useRef<NativeList<Entry>>(null)
  const loc = ui.state.location
  const local = useRef(loc.scroll)
  const offset = position ?? local
  // Na volta à lista, a primeira medição pode ter só o cabeçalho.
  // Guardar a posição de saída separadamente dos eventos da montagem.
  const item = returningToItem(ui.state)
  const timeline = Platform.OS === 'android' && loc.view === 'time' && !loc.detail
  // Na volta ao Histórico pausado, a janela pode limitar a rolagem
  // enquanto carrega os eventos, mesmo depois de aceitar o deslocamento.
  const replay = timeline && ui.state.mode !== 'live'
  const restore = useRef(replay ? loc.scroll : position && (item || loc.focus?.startsWith('quality.') || loc.focus?.startsWith('interval.')) ? loc.scroll : 0)
  // Em Qualidade as tarefas podem aparecer antes dos aceites. A lista
  // provisória pode confirmar a posição e recuar ao atingir seu limite.
  const quality = Platform.OS === 'android' && loc.view === 'quality' && loc.focus?.startsWith('quality.') === true
  // Comparar recarrega as esperas acima das fatias ao fechar o inspetor.
  // Uma posição confirmada sem esse conteúdo ainda pode recuar.
  const delayed = quality || item || replay
  const ready = loc.view === 'balance' ? !!ui.detail?.balance :
    !(quality || (item && loc.view === 'process' && loc.compare)) || !!ui.detail || !ui.busy
  const measured = useRef(false)
  const settling = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const settle = replay || item || (Platform.OS === 'android' && loc.view === 'balance') || (quality && !!ui.detail?.production)
  function cancelCheck() {
    clearTimeout(settling.current)
    settling.current = undefined
  }
  // No Android a lista pode confirmar o deslocamento e recuar quando
  // o relatório termina de montar. Corrigir uma só vez após estabilizar.
  function checkPosition() {
    if (!settle || !ready || loc.detail || !restore.current || ui.state.suspended) return
    cancelCheck()
    settling.current = setTimeout(() => {
      const target = restore.current
      restore.current = 0
      if (target > offset.current) list.current?.scrollToOffset({ offset: target, animated: false })
    }, 250)
  }
  useLayoutEffect(() => cancelCheck, [ready, settle, loc.view, loc.window, loc.detail, ui.state.suspended])
  const window = useRef(loc.window)
  const old = useRef(loc.view)
  const inspecting = useRef(loc.detail)
  useLayoutEffect(() => {
    if (old.current !== loc.view || window.current !== loc.window) restore.current = 0
    else if (position && !loc.detail && inspecting.current) {
      measured.current = false
      restore.current = loc.scroll
    }
    window.current = loc.window
    inspecting.current = loc.detail
    if (old.current !== loc.view || offset.current !== loc.scroll || loc.scroll > 0) {
      list.current?.scrollToOffset({ offset: loc.scroll, animated: false })
      if (!delayed || !restore.current) offset.current = loc.scroll
      old.current = loc.view
    }
  }, [loc.view, loc.detail, loc.scroll, loc.window])
  function restorePosition(height?: number) {
    if (!ready || loc.detail || !restore.current || (height !== undefined && height < restore.current) ||
        (!entries.length && !loc.compare && !replay && loc.view !== 'balance')) return
    if (height !== undefined) measured.current = true
    list.current?.scrollToOffset({ offset: restore.current, animated: false })
    // O pedido inicial ainda pode anteceder a primeira
    // medição nativa. Esperar uma medição ou rolagem para encerrar a volta.
    if (!delayed || height !== undefined) checkPosition()
  }
  // A lista pode ser medida antes da resposta e não informar outra altura.
  useEffect(() => {
    if ((loc.view === 'balance' || delayed) && ready && !measured.current) restorePosition()
  }, [ready, delayed, loc.view, loc.detail])
  function finishScroll(e?: { nativeEvent: { contentOffset: { y: number } } }) {
    const y = timeline ? e?.nativeEvent?.contentOffset?.y : undefined
    if (y !== undefined && Number.isFinite(y)) offset.current = Math.max(0, y)
    ui.move({ scroll: offset.current })
  }
  return <FlatList ref={list} style={{ flex: 1 }} data={entries} keyExtractor={entry => entry.id}
    contentContainerStyle={{ padding: ui.layout === 'compact' ? 8 : 16, gap: 12, paddingBottom: 32 }}
    keyboardShouldPersistTaps="handled" initialNumToRender={10} windowSize={7}
    onScroll={e => {
      const y = e.nativeEvent.contentOffset.y
      const next = Math.max(0, timeline ? y : Math.round(y))
      if (timeline && Number.isFinite(next)) ui.rememberScroll?.(loc, next)
      if (next !== offset.current || (delayed && next === loc.scroll)) {
        if (!delayed || ready) ui.measureReturn?.(false, next)
        checkPosition()
      }
      offset.current = next
      // A montagem sem as provas pode limitar o pedido até a próxima medição.
      if (!settle && ready && (loc.view !== 'balance' || measured.current) && offset.current >= restore.current) restore.current = 0
    }}
    onScrollBeginDrag={() => { cancelCheck(); restore.current = 0; ui.measureReturn?.(true) }}
    onContentSizeChange={(_, height) => {
      ui.measureReturn?.()
      restorePosition(height)
    }}
    onScrollEndDrag={finishScroll}
    onMomentumScrollEnd={finishScroll}
    ListHeaderComponent={<View style={{ gap: 12 }}
      onLayout={loc.view === 'balance' ? e => restorePosition(e.nativeEvent.layout.height) : undefined}>{header}</View>}
    ListEmptyComponent={empty && !ui.busy ? <Line ui={ui}>{empty}</Line> : null}
    ListFooterComponent={more && ui.partial ? <Button ui={ui} label="Carregar mais" disabled={ui.busy}
      press={() => {
        if (loc.view === 'time') ui.focus('time')
        ui.dispatch({ type: 'more' })
      }} /> : null}
    renderItem={({ item }) => item.render()} />
}

function Catalog({ ui }: Props) {
  const { catalogCheckedAt, catalogStale, catalogUnavailable = 0 } = ui
  const { attention, search } = ui.state.location
  const [pinned, pin] = useState<{ target: Target, index: number } | null>(null)
  const rows = rankRows(ui.rows, search, attention)
  if (pinned) {
    const index = rows.findIndex(r => same(r.target, pinned.target))
    if (index >= 0) rows.splice(pinned.index, 0, ...rows.splice(index, 1))
  }
  const entries = rows.map(({ target, projectName, summary: s, generation, at }, index) => {
    const id = target.project + '.' + target.run + '.' + target.edition
    const old = s.coverage === 'legacy'
    const open = s.group === 'blocked' ? 'Ver bloqueio' : s.group === 'decision' ? 'Ver decisão' : 'Ver demanda'
    return { id, render: () => <Card ui={ui} signal={attentionColor(ui, s.group)}>
      <Line ui={ui} heading>{projectName} · {s.alias}</Line>
      <Line ui={ui} muted>{join(classes[s.kind], 'Abertura ' + stamp(s.opened), coverage[s.coverage])}</Line>
      <Line ui={ui}>{join(!s.coordination && groups[s.group], currentStage(s), 'Geração ' + generation, stamp(at))}</Line>
      {s.coordination ? <Line ui={ui}>{coordinationLabel(s.coordination, s.next)}</Line> : <>
        {[...new Set([s.next, ...s.reasons].map(a => actionText(a, dispatchHold({ summary: s }))))].map(text =>
          <Line key={text} ui={ui}>{text}</Line>)}
        <Line ui={ui} muted>Impacto · {s.impact ?? 'desconhecido'}{s.waitingSince ? ' · Espera observada ' + elapsed(s.waitingSince, at) : ''}</Line>
      </>}
      {old ? <Line ui={ui}>Somente resumo datado · sem navegação ou reprodução</Line> :
        <Button ui={ui} id={id} label={join(open, projectName, s.alias)} onFocus={() => pin({ target, index })}
          press={() => { ui.move({ focus: id }); ui.dispatch({ type: 'choose', target }) }} />}
    </Card> }
  })
  return <List ui={ui} entries={entries} empty={search || attention ? 'Nenhuma demanda corresponde à busca.' : 'Nenhuma demanda disponível.'}
    more={ui.catalogMore ?? true} header={<>
      <Line ui={ui} heading>{ui.state.workspace ? 'Demandas do projeto' : 'Todos os projetos'}</Line>
      {catalogCheckedAt && <Line ui={ui} muted>Última confirmação · {stamp(catalogCheckedAt)}</Line>}
      {catalogStale && <View accessibilityRole="alert" accessibilityLiveRegion="polite">
        <Line ui={ui} color={ui.colors.statusWarning}>Catálogo desatualizado</Line>
      </View>}
      {catalogUnavailable > 0 && <Line ui={ui} color={ui.colors.statusWarning}>
        {catalogUnavailable === 1 ? '1 leitura indisponível' : catalogUnavailable + ' leituras indisponíveis'}
      </Line>}
      <Notice ui={ui} />
      <View style={rowStyle}>
        {ui.state.target && ui.state.stack.length > 0 &&
          <Button ui={ui} label="Voltar à demanda" press={() => ui.dispatch({ type: 'back' })} />}
        {ui.state.workspace && <Button ui={ui} label="Todos os projetos" press={() => ui.dispatch({ type: 'all' })} />}
        <Button ui={ui} icon="RefreshCw" label="Atualizar lista" press={() => { pin(null); ui.dispatch({ type: 'refresh' }) }} />
        {[false, true].map(value => <Button ui={ui} key={String(value)} label={value ? 'Atenção' : 'Todas'}
          selected={attention === value} press={() => { pin(null); ui.move({ attention: value, scroll: 0 }) }} />)}
      </View>
      <TextInput accessibilityLabel="Procurar projeto, demanda ou papel" value={search}
        placeholder="Projeto, demanda ou papel" placeholderTextColor={ui.colors.foregroundMuted}
        onChangeText={value => { pin(null); ui.move({ search: value, scroll: 0 }) }}
        style={{ borderWidth: 1, borderRadius: 10, borderColor: ui.colors.border, padding: 12,
          color: ui.colors.foreground, backgroundColor: ui.colors.surface1, fontSize: ui.body, minHeight: ui.target }} />
      <Line ui={ui}>{rows.length} de {rankRows(ui.rows, '', false).length} demandas verificadas</Line>
    </>} />
}

function attentionColor(ui: UI, group: Row['summary']['group']) {
  return group === 'decision' ? ui.colors.statusWarning : group === 'blocked' ? ui.colors.statusDanger : undefined
}

const oldTabs = [['process', 'Processo', 'Workflow'], ['agents', 'Agentes', 'Users'], ['time', 'Tempo', 'Clock']] as const
const tabs = [['process', 'Fluxo', 'Workflow'], ['agents', 'Agentes', 'Users'],
  ['quality', 'Qualidade', 'ShieldCheck'], ['time', 'Histórico', 'Clock']] as const
function Tabs({ ui }: Props) {
  const items = ui.portfolio ? tabs : oldTabs
  const loc = ui.state.location
  function activate(i: number) {
    const view = items[i][0]
    if (ui.portfolio && view === loc.view) return
    if (!ui.portfolio) ui.focus(view)
    if (ui.portfolio && items.some(([id]) => id === loc.view)) ui.move({ focus: loc.view })
    ui.move({ view, scroll: 0, focus: view, detail: false }, true)
  }
  function keys(e: KeyEvent, i: number) {
    const key = e.key ?? e.nativeEvent?.key
    if (key === 'ArrowRight' || key === 'ArrowDown') i = (i + 1) % items.length
    else if (key === 'ArrowLeft' || key === 'ArrowUp') i = (i + items.length - 1) % items.length
    else if (key === 'Home') i = 0
    else if (key === 'End') i = items.length - 1
    else if (key !== 'Enter' && key !== ' ') return
    e.preventDefault()
    e.stopPropagation()
    activate(i)
  }
  return <View accessibilityRole="tablist" accessibilityLabel="Visões" style={rowStyle}>
    {items.map(([view, label, icon], i) => <Button ui={ui} label={label} key={view} id={view} icon={icon}
      tab selected={view === loc.view} keys={e => keys(e, i)} press={() => activate(i)} />)}
  </View>
}

function Dependents({ ui, slice }: { ui: Current, slice: Key | null }) {
  if (!slice) return null
  const affected = ui.frame.slices.filter(row => row.dependsOn.includes(slice) && row.state !== 'integrated')
  if (!affected.length) return null
  return <Line ui={ui} muted>{affected.map(row => 'Fatia ' + row.key + ' depende de ' + slice).join(' · ')}</Line>
}

function ActionLine({ ui, action }: { ui: Current, action: Action }) {
  if (ui.actionNotice) return <Line ui={ui} muted>{ui.actionNotice}</Line>
  return <View style={rowStyle}>
    <Line ui={ui}>{actionText(action, ui.hold)}</Line>
    <Dependents ui={ui} slice={action.slice} />
    {action.slice && <Button ui={ui} label={'Ver fatia ' + action.slice} press={() => ui.inspect(action.slice)} />}
    <Jump ui={ui} point={action.point} label="Ver registro" />
  </View>
}

function Overview({ ui, expanded }: { ui: Current, expanded: boolean }) {
  const { frame: f, state: s, live, colors } = ui
  const summary = f.summary
  const { coordination } = summary
  const warning = coordinationWarning(summary)
  const { cut } = ui
  const project = cut ?? ui.rows.find(r => same(r.target, live.target))
  const production = s.mode === 'live' ? cut : undefined
  const veto = vetoReason(ui.detail?.veto ?? cut?.veto)
  const openList = (section: 'demands' | 'tasks') => {
    ui.move({ focus: section })
    ui.move({ view: 'catalog', desk: { section, project: live.target.project,
      demand: section === 'tasks' ? identity(live.target) : undefined }, scroll: 0, focus: null, search: '' }, true)
  }
  const loc = s.location
  const openReport = (view: 'changes' | 'balance') => {
    if (view === loc.view && !loc.window) return
    ui.move({ focus: view })
    ui.move({ view, focus: null, scroll: 0, detail: false, ...(view === 'balance' && { window: undefined }) }, true)
  }
  const fresh = freshness(s, ui.now)
  const current = s.mode === 'live' && fresh === 'live' && !ui.error
  const estimate = current && summary.kind === 'real' && summary.outcome === 'open' && summary.coverage === 'full'
    ? live.estimate : null
  const untilDeadline = estimate && production?.deadline && production.generation === s.latest?.frame.generation &&
    (live.row || (!ui.catalogStale && !ui.portfolioError))
    ? Date.parse(production.deadline) - Date.parse(live.checkedAt) : null
  const autonomy = { manual: 'Manual', advance: 'Avanço automático', recover: 'Avanço e recuperação' }
  const newer = (s.latest?.frame.generation ?? f.generation) - f.generation
  const lastWave = f.waves[f.waves.length - 1]
  const phaseIndex = f.route.indexOf(summary.phase)
  const open = isOpen(summary)
  const active = open ? f.jobs.filter(j => j.state === 'active') : []
  const [info, showInfo] = useState(false)
  const attention = open ? f.jobs.filter(j => j.state === 'reserved' || j.state === 'reconciling') : []
  const mode = s.mode === 'paused' ? 'Visualização pausada' : s.mode === 'replay' ? 'Reprodução histórica' : 'Agora'
  const closed = summary.outcome === 'delivered' || summary.outcome === 'adverse'
  const actionLabels = new Set([actionText(summary.next, ui.hold)])
  const local = ui.actionNotice ? [] : summary.reasons.filter(a => {
    if (a.verb === 'next' && (ui.hold || summary.group === 'decision')) return false
    const label = actionText(a, ui.hold)
    if (actionLabels.has(label)) return false
    actionLabels.add(label)
    return true
  })
  return <>
    <View style={rowStyle}>
      {s.stack.length > 0 && !loc.detail && <Button ui={ui} label="Voltar" icon="ArrowLeft" press={() => ui.dispatch({ type: 'back' })} />}
      <Line ui={ui} heading>{join(project?.projectName, summary.alias)}</Line>
      {ui.portfolio && !s.workspace && !!production
        ? <Button ui={ui} label="Abrir no projeto" icon="ExternalLink" press={() => ui.dispatch({ type: 'workspace' })} />
        : <Button ui={ui} label="Todos os projetos" icon="Layers" press={() => ui.dispatch({ type: 'all' })} />}
      <Button ui={ui} id="demands" label="Demandas" press={() => ui.portfolio ? openList('demands') :
        ui.move({ view: 'catalog', detail: false, scroll: 0 }, true)} />
    </View>
    {veto && <Line ui={ui} color={colors.statusWarning}>
      Último veto confirmado · {veto} · tentativa não iniciada
    </Line>}
    {production && <View style={{ gap: 8 }}>
      <Line ui={ui} heading>{title(production)}</Line>
      {isOpen(production.summary) && production.tasks.filter(t => t.state === 'blocked' || t.state === 'reopened').map(t =>
        <Line key={t.id} ui={ui} color={colors.statusDanger}>{join(t.title, t.reason ?? 'Intervenção', t.role)}</Line>)}
      {isOpen(production.summary) && production.tasks.some(t => t.state === 'running') && <Line ui={ui}>
        Tarefas em execução · {production.tasks.filter(t => t.state === 'running').map(t => t.title).join(' · ')}
      </Line>}
      <Line ui={ui}>{plan(production)}</Line>
      {production.complete && production.tasks.length > 0 && <View style={{ height: 6, borderRadius: 4, backgroundColor: colors.surface2 }}>
        <View style={{ height: 6, borderRadius: 4, backgroundColor: colors.statusSuccess,
          width: `${ratio(accepted(production), production.tasks.length)}%` }} />
      </View>}
      <View style={rowStyle}>
        <Button ui={ui} id="tasks" label={'Tarefas da demanda · ' + production.tasks.length} icon="ListChecks" press={() => openList('tasks')} />
        <Line ui={ui} muted>{deadline(production, live.checkedAt)}</Line>
      </View>
    </View>}
    {ui.portfolio && !production && s.mode === 'live' && <Line ui={ui} muted>Plano aguardando confirmação da mesma geração.</Line>}
    {ui.portfolio && !s.latest?.row && (ui.portfolioError || ui.catalogStale) &&
      <Line ui={ui} color={colors.statusWarning}>Panorama desatualizado · confira a última leitura do projeto.</Line>}
    <Notice ui={ui} />
    <Card ui={ui} signal={attentionColor(ui, summary.group) ?? colors.accent}>
      <View accessibilityLiveRegion="polite" style={rowStyle}>
        <Line ui={ui} heading>{join(mode, currentStage(summary), !coordination && lastWave && waveName(lastWave.key))}</Line>
        {coordination && <Line ui={ui}>{coordinationLabel(coordination, summary.next)}</Line>}
        {warning && <Line ui={ui} color={colors.statusWarning}>{warning}</Line>}
        {pendingLabels(cut, s.mode === 'live' ? live.checkedAt : f.at).map(label =>
          <Line key={label} ui={ui} color={colors.statusWarning}>{label}</Line>)}
        <View style={Platform.OS === 'android' && s.mode !== 'live' ? { width: '100%' } : undefined}>
          <Line ui={ui} color={current ? colors.statusSuccess : colors.statusWarning}>
            {confirmationLabel(ui, fresh)}
            {newer > 0 ? ' · ' + newer + (newer === 1 ? ' nova geração' : ' novas gerações') : ''}
          </Line>
        </View>
      </View>
      {!!(active.length || attention.length) && <View style={rowStyle}>
        {[...active, ...attention].map(j => <View key={j.key} style={{
          paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: colors.surface2,
          borderLeftWidth: 3, borderLeftColor: tone(colors, j.state), maxWidth: '100%',
        }}>
          <Line ui={ui}>{join(j.slice ? 'Fatia ' + j.slice : j.key, stages[j.stage], status[j.state])}</Line>
          {j.state === 'active' && <Line ui={ui} muted>{join(roles[j.role], j.started && j.provider)}</Line>}
        </View>)}
      </View>}
      {(!coordination || ui.hold || summary.group === 'decision' ||
        (summary.group === 'blocked' && (summary.next.verb === 'blocked' || ui.actionNotice))) && <>
        <ActionLine ui={ui} action={summary.next} />
        {local.map((action, i) => <ActionLine key={i} ui={ui} action={action} />)}
      </>}
      {summary.outcome === 'adverse' && <Line ui={ui} color={colors.statusDanger}>Término adverso · sem entrega</Line>}
      {summary.outcome === 'delivered' && <Line ui={ui} color={colors.statusSuccess}>Entrega local registrada</Line>}
      <View style={rowStyle}>
        {(!coordination || info) && <>
          {coordination && <Line ui={ui} heading>Atividade do motor</Line>}
          {open && <Line ui={ui}>Tentativas em execução · {f.active ?? '—'}   Vagas ocupadas · {f.occupied ?? '—'} de {f.capacity ?? '—'}   Tentativas restantes · {f.remaining ?? '—'}</Line>}
          <Line ui={ui}>{f.integrated ?? '—'} de {f.total ?? '—'} fatias integradas</Line>
        </>}
        <Line ui={ui} muted>Geração {f.generation} · {stamp(f.at)}</Line>
      </View>
      {f.slices.some(x => x.state === 'stale' || x.reason === 'revalidation') &&
        <Line ui={ui}>Uma revalidação pode reduzir a contagem de integrações.</Line>}
      {summary.coverage !== 'full' && <Line ui={ui}>{join(coverage[summary.coverage], ...f.gaps.map(reason => reasons[reason]))}</Line>}
      <Line ui={ui} muted>{join(classes[summary.kind], 'Última confirmação · ' + stamp(s.latest?.checkedAt ?? null))}</Line>
      {info && <>
        {cut?.initialRoute && <Line ui={ui}>Rota inicial · {cut.initialRoute === 'short' ? 'Curta' : 'Completa'}</Line>}
        {cut?.initialLimit != null && <Line ui={ui}>Limite inicial · {cut.initialLimit}</Line>}
        <Line ui={ui}>Autonomia inicial · {cut?.initialAutonomy ? autonomy[cut.initialAutonomy] : 'Não informada'}</Line>
        <Line ui={ui}>Decorrido até o corte · {elapsed(summary.opened, f.at)}</Line>
        <Line ui={ui} muted>{join('Abertura ' + stamp(summary.opened), coverage[summary.coverage])}</Line>
        {!coordination && !!f.stages.length && <Line ui={ui}>Etapas previstas · {f.stages.map(stage => stages[stage]).join(' → ')}</Line>}
      </>}
      {s.mode === 'paused' && <Line ui={ui}>Somente a leitura foi pausada. A execução continua independente.</Line>}
      {estimate ? <Line ui={ui}>Histórico restante · mediana {duration(estimate.medianMs)} · mínimo {duration(estimate.minMs)} · máximo {duration(estimate.maxMs)} · {estimate.count} ciclos comparáveis</Line>
        : !closed && !coordination && info && <Line ui={ui} muted>Sem estimativa válida para esta leitura.</Line>}
      {estimate && untilDeadline !== null && untilDeadline >= 0 && estimate.maxMs > untilDeadline &&
        <Line ui={ui} color={colors.statusWarning}>{estimate.minMs > untilDeadline
          ? 'Risco de atraso · até o tempo mínimo estimado ultrapassa o prazo.'
          : 'Risco de atraso · parte da faixa estimada ultrapassa o prazo.'}</Line>}
      <View style={rowStyle}>
        {s.mode === 'live' ? <Button ui={ui} icon="Pause" label="Pausar a visualização" press={() => {
          if (loc.view === 'time') ui.focus('timeline-now')
          ui.dispatch({ type: 'pause' })
        }} />
          : loc.view !== 'time' && <Button ui={ui} label="Voltar ao agora" icon="RotateCcw" press={() => ui.dispatch({ type: 'now' })} />}
        {fresh !== 'live' && <Button ui={ui} label="Atualizar" press={() => ui.dispatch({ type: 'refresh' })} />}
        <Button ui={ui} id="changes" label="O que mudou" selected={loc.view === 'changes'}
          press={() => openReport('changes')} />
        <Button ui={ui} label={info ? 'Ocultar dados' : 'Dados do ciclo'} expanded={info} press={() => showInfo(!info)} />
        {closed && <Button ui={ui} id="balance" label="Balanço" selected={loc.view === 'balance'}
          press={() => openReport('balance')} />}
      </View>
    </Card>
    {!coordination && (ui.layout !== 'compact' || expanded) && <View style={rowStyle}>
      {f.route.map((phase, i) => <View key={phase} style={{ borderBottomWidth: 3, paddingVertical: 8,
        borderColor: i === phaseIndex ? colors.accent : colors.border }}>
        <Line ui={ui} muted={i !== phaseIndex}>{i === phaseIndex ? '▶ ' : ''}{i + 1} · {phases[phase]}</Line>
      </View>)}
    </View>}
    <Tabs ui={ui} />
  </>
}

function JobCard({ ui, job, detail = false }: { ui: Current, job: Job, detail?: boolean }) {
  const { frame, state } = ui
  const prev = frame.jobs.find(j => j.key === job.previous)
  const previousId = (detail ? 'detail.previous.' : 'previous.') + job.key
  const executor = job.started ? job.provider : null
  const title = join(job.key, job.slice ? 'Fatia ' + job.slice : 'Global', stages[job.stage], roles[job.role], executor)
  const linked = job.state === 'active' && linkedJob(ui.live, job.key, ui.portfolio, ui.catalogStale)
  const canOpen = linked && isOpen(frame.summary)
    && state.mode === 'live' && freshness(state, ui.now) === 'live' && !ui.error
  const model = canOpen && executor && ui.cut?.jobs.find(j => j.key === job.key && j.started === job.started &&
    j.provider === executor && j.attempt === job.attempt && j.state === 'active')?.model
  return <Card ui={ui} signal={tone(ui.colors, job.state)}>
    {!detail ? <Button ui={ui} id={job.key} label={title} selected={state.location.job === job.key}
      press={() => ui.inspect(job.slice, job.key)} /> : <Line ui={ui} heading>{title}</Line>}
    <Line ui={ui}>{join(!isOpen(frame.summary) && 'Último estado', status[job.state], proofs[job.proof], job.reason && reasons[job.reason])}</Line>
    <Line ui={ui} muted>{join('Tentativa ' + job.attempt, job.wave && waveName(job.wave),
      !executor && (linked ? 'Executor confirmado' : 'Sem executor confirmado'))}</Line>
    <Line ui={ui} muted>{'Modelo observado · ' + (model || 'indisponível')}</Line>
    {prev && <Button ui={ui} id={previousId} label={join('↩ Tentativa anterior ' + prev.key, status[prev.state],
      prev.reason ? reasons[prev.reason] : 'Causa desconhecida')} press={() => ui.inspect(prev.slice, prev.key, previousId)} />}
    {detail && <>
      <Line ui={ui}>Reserva · {stamp(job.reserved)}{'\n'}Início · {stamp(job.started)}{'\n'}Fim · {stamp(job.ended)}</Line>
      <Line ui={ui}>{job.ended ? 'Duração' : 'Observado até o corte'} · {elapsed(job.started, job.ended ?? frame.at)}</Line>
      <Jump ui={ui} point={job.point} label="Evidência da tentativa" />
      {canOpen ? <Button ui={ui} icon="ExternalLink" label="Abrir agente" press={() => ui.dispatch({ type: 'openAgent' })} />
        : <Line ui={ui} muted>Navegação indisponível sem vínculo atual confirmado.</Line>}
    </>}
  </Card>
}

function CutStatus({ ui }: { ui: Current }) {
  const { state, now } = ui
  const fresh = freshness(state, now)
  const mode = state.mode === 'paused' ? 'Visualização pausada' : state.mode === 'replay' ? 'Reprodução histórica' : null
  return <Line ui={ui} muted>{join(mode, confirmationLabel(ui, fresh),
    'Última confirmação · ' + stamp(state.latest?.checkedAt ?? null))}</Line>
}

function Inspector({ ui }: { ui: Current }) {
  const { frame, state, detail } = ui
  const loc = state.location
  const slice = frame.slices.find(s => s.key === loc.slice)
  const job = frame.jobs.find(j => j.key === loc.job && j.slice === loc.slice)
  const impact = detail?.impact
  const previous = impact?.predecessors ?? slice?.dependsOn ?? []
  const next = impact?.successors ?? (slice ? frame.slices.filter(s => s.dependsOn.includes(slice.key)).map(s => s.key) : [])
  function link(key: Key) {
    const item = frame.slices.find(s => s.key === key)
    if (!item) return null
    const attempts = frame.jobs.filter(j => j.slice === key)
    const latest = attempts[attempts.length - 1]
    return <Button key={key} ui={ui} id={'relation-' + key} label={join('Fatia ' + key, sliceStatus(item, ui.hold), latest && proofs[latest.proof],
      impact?.missing.includes(key) && 'Integração pendente')} press={() => ui.inspect(key)} />
  }
  const relevant = ui.events.filter(f => f.point.generation <= frame.generation &&
    (job ? f.job === job.key : slice && f.slice === slice.key))
  return <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 32 }}
    keyboardShouldPersistTaps="handled">
    <Button ui={ui} id="close" icon="ArrowLeft" label="Voltar ao contexto" press={() => ui.dispatch({ type: 'back' })} />
    <Notice ui={ui} />
    <Line ui={ui} muted>{join(frame.summary.alias, currentStage(frame.summary), 'Geração ' + frame.generation)}</Line>
    <CutStatus ui={ui} />
    {((loc.slice && !slice) || (loc.job && !job)) && <Line ui={ui}>Atividade indisponível neste corte.</Line>}
    {job && <JobCard ui={ui} job={job} detail />}
    {slice && <>
      <Line ui={ui} heading>Fatia {slice.key}</Line>
      <Line ui={ui}>{join(sliceStatus(slice, ui.hold), slice.reason && reasons[slice.reason])}</Line>
      <Line ui={ui} muted>{slice.stages.map(s => stages[s]).join(' → ')}</Line>
      <Jump ui={ui} point={slice.point} label="Ver evidência da fatia" />
      <Line ui={ui} heading>Dependências</Line>
      {previous.length ? previous.map(link) : <Line ui={ui}>Sem predecessores.</Line>}
      {!!impact?.missing.length && <Line ui={ui}>Falta integrar {impact.missing.join(' e ')}. O início também depende das condições do motor.</Line>}
      <Line ui={ui} heading>Trabalhos dependentes</Line>
      {next.length ? next.map(link) : <Line ui={ui}>Sem sucessores diretos.</Line>}
      <Line ui={ui}>Dependentes distintos pendentes · {impact?.pending.length ?? slice.impact ?? 'desconhecido'}</Line>
      {impact && impact.pending.filter(k => !next.includes(k)).map(link)}
      {!impact && <Line ui={ui} muted>Impacto detalhado indisponível neste corte.</Line>}
      {frame.jobs.filter(j => j.slice === slice.key && j.key !== job?.key).map(other =>
        <JobCard ui={ui} key={other.key} job={other} />)}
    </>}
    <Line ui={ui} heading>{frame.summary.coordination ? 'Condição do motor' : 'Próxima condição'}</Line>
    <Line ui={ui}>{ui.actionNotice ?? actionText(ui.hold || frame.summary.group === 'decision' ? frame.summary.next :
      frame.summary.reasons.find(a => a.slice === slice?.key) ?? frame.summary.next, ui.hold)}</Line>
    {relevant.slice(-5).map(f => <Jump ui={ui} key={pointId(f.point)} point={f.point} label={join(facts[f.type], stamp(f.at))} />)}
    <Button ui={ui} id="inspect-time" label="Ver no tempo" press={() => {
      ui.move({ focus: 'inspect-time' })
      ui.move({ view: 'time', detail: false, scroll: 0, focus: 'time',
        filters: { slice: slice?.key, job: job?.key } }, true)
    }} />
  </ScrollView>
}

function factLabel(f: Fact) {
  const veto = vetoReason(f.veto)
  if (veto) return join('Veto confirmado', veto)
  const p = f.production
  if (!p) return facts[f.type]
  if (p.type === 'accept') return p.criterion ? 'Aceite do critério' : 'Aceite da tarefa'
  if (p.type === 'invalidate') return p.criterion ? 'Invalidação do critério' : 'Invalidação da tarefa'
  if (p.type === 'plan') return p.status
    ? { pending: 'Plano pendente', partial: 'Plano parcial', confirmed: 'Plano confirmado' }[p.status]
    : 'Plano registrado'
  return { ready: 'Tarefa pronta', reserve: 'Reserva da tarefa',
    start: 'Início da tarefa', block: 'Bloqueio da tarefa' }[p.type]
}

function ProductionFact({ ui, fact }: { ui: Current, fact: Fact }) {
  const p = fact.production
  if (!p) return null
  const plan = ui.detail?.production
  const task = plan?.planVersion === p.revision && plan.tasks.find(t => t.id === p.task)
  const criteria = plan?.evidence.filter(e => e.task === p.task && e.criterion !== null)
  const index = criteria?.findIndex(e => e.criterion === p.criterion) ?? -1
  return <>
    <Line ui={ui}>{join('Plano · revisão ' + p.revision, count(p.total, 'tarefa'), task && task.title,
      task && index >= 0 && 'Critério ' + (index + 1))}</Line>
    {fact.related && <Line ui={ui}>Aceite de origem · {pointId(fact.related)}</Line>}
  </>
}

function historyRows(ui: Current, history: Fact[]): Entry[] {
  const resolved = new Set(history.flatMap(f => f.type === 'resolved' && f.related ? [pointId(f.related)] : []))
  return history.map(f => ({
    id: 'fact-' + pointId(f.point),
    render: () => <Card ui={ui} signal={f.type === 'failure' ? ui.colors.statusDanger : undefined}>
      <Jump ui={ui} point={f.point} label={join(factLabel(f), f.wave, f.slice && 'Fatia ' + f.slice, f.job, stamp(f.at))} />
      <ProductionFact ui={ui} fact={f} />
      {f.reason && !f.veto && <Line ui={ui} muted>{reasons[f.reason]}</Line>}
      {f.related && <Jump ui={ui} point={f.related} label="Ver fato de origem" />}
      {f.type === 'failure' && (resolved.has(pointId(f.point))
        ? <Line ui={ui}>Falha resolvida neste intervalo.</Line>
        : <>
          <Line ui={ui}>Sem resolução comprovada neste intervalo.</Line>
          <Dependents ui={ui} slice={f.slice} />
        </>)}
    </Card>,
  }))
}

function Changes({ ui }: { ui: Current }) {
  const { state, frame } = ui
  const seen = state.seen !== null && state.seen <= frame.generation ? state.seen : null
  const page = changes(ui.events, seen ?? 0, frame.generation, frame.summary.coverage)
  const project = ui.rows.find(r => same(r.target, ui.live.target))
  const failures = page.events.filter(e => e.type === 'failure')
  const fixes = new Set(page.events.flatMap(e => e.type === 'resolved' && e.related ? [pointId(e.related)] : []))
  const pending = failures.filter(e => !fixes.has(pointId(e.point)))
  const complete = !ui.partial && !page.partial && !ui.error && !ui.busy
  const canMark = complete && state.mode === 'live' && freshness(state, ui.now) === 'live' &&
    frame.generation === state.latest?.frame.generation
  return <List ui={ui} entries={historyRows(ui, page.events)} more={ui.historyMore ?? !ui.portfolio}
    empty={!complete ? 'Histórico incompleto.' : frame.summary.coordination
      ? 'Sem eventos do motor no intervalo.' : 'Sem eventos registrados no intervalo.'}
    header={<>
      <View style={rowStyle}>
        <Button ui={ui} label="Voltar" icon="ArrowLeft" press={() => ui.dispatch({ type: 'back' })} />
        <Line ui={ui} heading>{join(project?.projectName, frame.summary.alias, currentStage(frame.summary))}</Line>
        <Button ui={ui} label="Todos os projetos" press={() => ui.dispatch({ type: 'all' })} />
      </View>
      <Notice ui={ui} />
      <CutStatus ui={ui} />
      {state.mode !== 'live' && <Button ui={ui} label="Voltar ao agora" press={() => ui.dispatch({ type: 'now' })} />}
      <Line ui={ui} heading>{seen === null ? 'Histórico datado' : 'O que mudou'}</Line>
      <Line ui={ui}>{seen === null ? 'Desde a abertura' : 'Após a geração ' + seen} até {frame.generation} · {stamp(frame.at)}</Line>
      {!complete && <Line ui={ui}>Histórico parcial · podem faltar fatos e resoluções.</Line>}
      {!!failures.length && <Card ui={ui}>
        <Line ui={ui} heading>Falhas no intervalo · {failures.length}</Line>
        {[...pending, ...failures.filter(e => fixes.has(pointId(e.point)))].slice(0, 4).map(e => {
          const fixed = fixes.has(pointId(e.point))
          return <View key={pointId(e.point)}>
            <Line ui={ui}>{join(e.slice && 'Fatia ' + e.slice, fixed ? 'Resolvida' : 'Sem resolução comprovada', pointId(e.point))}</Line>
            {!fixed && <Dependents ui={ui} slice={e.slice} />}
          </View>
        })}
        {failures.length > 4 && <Line ui={ui} muted>Consulte as demais na lista de registros.</Line>}
      </Card>}
      {frame.summary.coordination ? <>
        <Line ui={ui}>{coordinationLabel(frame.summary.coordination, frame.summary.next)}</Line>
        <Button ui={ui} label="Ver etapas por geração em Tempo"
          press={() => ui.move({ view: 'time', scroll: 0 }, true)} />
      </> : <ActionLine ui={ui} action={frame.summary.next} />}
      {canMark && <Button ui={ui} label="Marcar como visto" press={() => ui.dispatch({ type: 'seen', complete: true })} />}
    </>} />
}

function Player({ ui }: { ui: Current }) {
  const { state: s, frame: f } = ui
  const last = ui.replayThrough ?? s.latest?.frame.generation ?? f.generation
  return <Card ui={ui}>
    <Line ui={ui} heading>Reprodução · {f.generation} de {last}</Line>
    <Line ui={ui} muted>{stamp(f.at)} · A reprodução não altera a execução.</Line>
    <View style={rowStyle}>
      <Button ui={ui} label="Anterior" disabled={f.generation <= 1 || !s.connected}
        press={() => ui.dispatch({ type: 'previous' })} />
      <Button ui={ui} label={s.playing ? 'Parar reprodução' : 'Reproduzir'}
        disabled={!s.connected || (!s.playing && ui.replayThrough !== undefined && f.generation >= last)}
        press={() => ui.dispatch({ type: s.playing ? 'stop' : 'play' })} />
      <Button ui={ui} label="Próximo" disabled={f.generation >= last || !s.connected}
        press={() => ui.dispatch({ type: 'next' })} />
      <Button ui={ui} label={'Velocidade ' + s.rate + '×'}
        press={() => ui.dispatch({ type: 'rate', rate: s.rate === 1 ? 2 : s.rate === 2 ? 4 : 1 })} />
      <Button ui={ui} id="timeline-now" label="Voltar ao agora" press={() => ui.dispatch({ type: 'now' })} />
    </View>
  </Card>
}

const scaleLabels = { minute: 'Minuto', hour: 'Hora', day: 'Dia' }
const units = { minute: 60000, hour: 3600000, day: 86400000 }
type Axis = { start: number, length: number }
function axisFor(ui: Current, spans: Span[]): Axis | null {
  const step = units[ui.state.location.scale]
  let first = Infinity, last = -Infinity
  for (const s of spans) {
    if (!s.start || s.ms === null) continue
    first = Math.min(first, Date.parse(s.start))
    last = Math.max(last, s.end ? Date.parse(s.end) : Date.parse(s.start) + s.ms)
  }
  if (!(first < last)) return null
  const start = Math.floor(first / step) * step
  return { start, length: Math.ceil(last / step) * step - start }
}

function Interval({ ui, span: s, axis }: { ui: Current, span: Span, axis?: Axis | null }) {
  const origin = ['interval', s.kind, s.slice, s.job, s.from && pointId(s.from), s.start].join('.')
  const length = s.ms
  const open = !s.end
  const bar = axis && s.start && length !== null && <View accessible={false}
    style={{ height: 12, borderRadius: 6, backgroundColor: ui.colors.surface2 }}>
    <View style={{ height: 12, borderRadius: 6, position: 'absolute',
      left: `${100 * (Date.parse(s.start) - axis.start) / axis.length}%`,
      width: `${100 * length / axis.length}%`,
      backgroundColor: s.kind === 'execution' ? ui.colors.accent : ui.colors.statusWarning }} />
  </View>
  return <Card ui={ui}>
    <Line ui={ui}>{join(kinds[s.kind], s.slice && 'Fatia ' + s.slice, s.job, open && 'Em curso', duration(length))}</Line>
    {bar}
    {(s.slice || s.job) && <Button ui={ui} id={origin} label={join('Inspecionar', s.slice && 'Fatia ' + s.slice, s.job)}
      press={() => ui.inspect(s.slice, s.job, origin)} />}
    <Line ui={ui} muted>{stamp(s.start)} → {open ? 'fim em aberto' : stamp(s.end)}</Line>
    <Line ui={ui} muted>{join(coverage[s.coverage], s.leftClipped && 'Início recortado',
      s.rightClipped && 'Fim recortado', open && 'Somente o tempo observado')}</Line>
    <View style={rowStyle}>
      <Jump ui={ui} point={s.from} label="Início original" />
      <Jump ui={ui} point={s.to} label="Fim original" />
    </View>
  </Card>
}

function Ranking({ ui, longest, open }: { ui: Current, longest: Span[], open: Span[] }) {
  const order = (a: Span, b: Span) => (b.ms ?? -1) - (a.ms ?? -1)
  return <>
    <Line ui={ui} heading>Maior espera fechada por grupo</Line>
    {!longest.length && <Line ui={ui}>Sem intervalo fechado comprovado.</Line>}
    {[...longest].sort(order).map(s => <Interval key={s.kind} ui={ui} span={s} />)}
    {!!open.length && <>
      <Line ui={ui} heading>Em curso</Line>
      {[...open].sort(order).map((s, i) => <Interval key={i} ui={ui} span={s} />)}
    </>}
    <Line ui={ui} muted>As esperas podem se sobrepor. Dependência e pausa humana são medidas separadamente.</Line>
  </>
}

function FilterBar({ ui }: { ui: Current }) {
  const { frame: f, state: { location: loc } } = ui
  const [show, toggle] = useState(false)
  const filters = loc.filters
  const incident = (reason: Reason) => reason === 'ineligible' ? 'Despacho impedido' : reasons[reason]
  function option(field: keyof Filters, value: string, label: string) {
    const selected = filters[field] === value
    const next: Filters = { ...filters, [field]: value }
    if (selected) delete next[field]
    const group = field === 'incident' ? 'Incidente' : field === 'phase' ? 'Fase' : undefined
    return <Button key={field + value} ui={ui} label={label} group={group} selected={selected}
      press={() => ui.move({ filters: next })} />
  }
  return <>
    <View style={rowStyle}>
      <Button ui={ui} label="Lista" selected={loc.display === 'list'} press={() => ui.move({ display: 'list' })} />
      <Button ui={ui} label="Gantt" selected={loc.display === 'gantt'} press={() => ui.move({ display: 'gantt' })} />
      {(['minute', 'hour', 'day'] as const).map(scale => <Button key={scale} ui={ui} label={scaleLabels[scale]}
        selected={loc.scale === scale} press={() => ui.move({ scale })} />)}
    </View>
    <View style={rowStyle}>
      <Button ui={ui} label="Filtros" expanded={show} press={() => toggle(!show)} />
      <Button ui={ui} label="Limpar filtros" press={() => ui.move({ filters: {} })} />
      {(show || f.slices.length <= 8 ? f.slices : f.slices.filter(s => s.key === filters.slice))
        .map(s => option('slice', s.key, 'Fatia ' + s.key))}
    </View>
    {show && <>
      <Line ui={ui}>Fase do evento</Line>
      <View style={rowStyle}>{f.route.map(p => option('phase', p, phases[p]))}</View>
      <Line ui={ui}>Agente ou tentativa</Line>
      <View style={rowStyle}>{f.jobs.map(j => option('job', j.key, join(j.key, j.started && j.provider)))}</View>
      <Line ui={ui}>Incidente</Line>
      <View style={rowStyle}>{(Object.keys(reasons) as Reason[]).map(r => option('incident', r, incident(r)))}</View>
    </>}
    <Line ui={ui} muted>{join(filters.phase && 'Fase · ' + phases[filters.phase], filters.job,
      filters.slice && 'Fatia ' + filters.slice, filters.incident && 'Incidente · ' + incident(filters.incident)) || 'Sem filtros'}</Line>
  </>
}

function Timeline({ ui, overview, position }: { ui: Current, overview: React.ReactElement, position: React.MutableRefObject<number> }) {
  const { frame, state: { location: loc } } = ui
  const timing = ui.detail?.timing
  const { slice, job, incident, phase } = loc.filters
  const history = changes(ui.events, 0, frame.generation, frame.summary.coverage)
  // O filtro de fase é aplicado pelo leitor no corte do evento. O DTO não infere fase pela hora.
  const events = history.events.filter(e => (!slice || e.slice === slice) && (!job || e.job === job) &&
    (!incident || e.reason === incident))
  const points = new Set(events.map(f => pointId(f.point)))
  const spans = (timing ? [...timing.spans, ...timing.open] : []).filter(s => (!slice || s.slice === slice) && (!job || s.job === job) &&
    (!(incident || phase) || (s.from && points.has(pointId(s.from))) || (s.to && points.has(pointId(s.to)))))
    .sort((a, b) => (a.start ? Date.parse(a.start) : Infinity) - (b.start ? Date.parse(b.start) : Infinity))
  const axis = loc.display === 'gantt' ? axisFor(ui, spans) : null
  const entries: Entry[] = spans.map((s, i) => ({ id: 'span-' + i, render: () => <Interval ui={ui} span={s} axis={axis} /> }))
  entries.push({ id: 'events', render: () => <Line ui={ui} heading>Eventos · {events.length}</Line> })
  entries.push(...historyRows(ui, events))
  return <List ui={ui} position={position} entries={entries} more={ui.historyMore ?? !ui.portfolio} header={<>
    {overview}
    <Player ui={ui} />
    {timing ? <Card ui={ui}>
      <Line ui={ui} heading>Tempo da janela</Line>
      <Line ui={ui}>{join(coverage[timing.coverage], ...timing.gaps.map(r => reasons[r]))}</Line>
      <Line ui={ui}>Decorrido · {duration(timing.elapsedMs)}</Line>
      <Line ui={ui}>Execução sem sobreposição · {duration(timing.unionMs)}</Line>
      <Line ui={ui}>Esforço somado · {duration(timing.effortMs)}</Line>
    </Card> : !ui.busy && <Button ui={ui} label="Consultar tempos do corte" press={() => {
      ui.move({ view: 'time' })
      ui.focus('time')
    }} />}
    {(loc.slice || loc.job) && <Button ui={ui} id="timeline-selection"
      label={join('Ver seleção', loc.slice && 'Fatia ' + loc.slice, loc.job)}
      press={() => ui.inspect(loc.slice, loc.job, 'timeline-selection')} />}
    <FilterBar ui={ui} />
    {(phase || incident) && <Line ui={ui} muted>Intervalos com marco entre os eventos filtrados. Os totais são da janela inteira.</Line>}
    {axis && <Line ui={ui} muted>Gantt · {stamp(new Date(axis.start).toISOString())} → {stamp(new Date(axis.start + axis.length).toISOString())}</Line>}
    {!spans.length && <Line ui={ui}>Sem intervalos comprovados nesta seleção.</Line>}
  </>} />
}

const questions = {
  dependency: 'Que dependência poderíamos antecipar mantendo as verificações?',
  wait: 'Qual espera vale investigar antes do próximo ciclo?',
  correction: 'Que verificação poderia ter identificado a correção mais cedo?',
  coverage: 'Que marco faltou registrar para medir o próximo ciclo?',
}

function Balance({ ui }: { ui: Current }) {
  const report = ui.detail?.balance
  if (!report) return <Line ui={ui}>Balanço indisponível neste corte.</Line>
  const window = ui.state.location.window
  const wave = window && 'wave' in window ? window.wave : null
  const scoped = report.waves.find(w => w.window.wave === wave)
  const range = scoped?.window
  const valid = !wave || (range?.from && range.to && range.selected && range.integrated && !range.gaps.length)
  return <>
    <Line ui={ui} heading>Balanço · {report.outcome === 'adverse' ? 'Término adverso' : 'Entrega local registrada'}</Line>
    <Line ui={ui}>{coverage[report.coverage]}</Line>
    <View style={rowStyle}>
      <Button ui={ui} label="Ciclo completo" selected={!window}
        press={() => ui.move({ view: 'balance', window: undefined }, true)} />
      {ui.frame.waves.map(w => <Button ui={ui} label={waveName(w.key)} key={w.key} selected={w.key === wave}
        press={() => ui.move({ view: 'balance', window: { wave: w.key } }, true)} />)}
    </View>
    {range && <>
      <Line ui={ui}>{join(coverage[range.coverage], ...range.gaps.map(r => reasons[r]))}</Line>
      <Jump ui={ui} label={'Seleção · ' + stamp(range.from)} point={range.selected} />
      <Jump ui={ui} label={'Integração · ' + stamp(range.to)} point={range.integrated} />
    </>}
    {valid ? <Ranking ui={ui} longest={scoped?.longest ?? report.longest} open={scoped?.open ?? ui.detail?.timing.open ?? []} />
      : <Line ui={ui}>Janela incompleta · duração indisponível sem marcos confiáveis.</Line>}
    <Jump ui={ui} point={report.receipt} label="Ver recibo da entrega local" />
    <Line ui={ui} heading>Decisões e correções do ciclo</Line>
    {report.decisions.map(p => <Jump ui={ui} key={pointId(p)} point={p} label="Decisão" />)}
    {report.corrections.map(c => <Jump ui={ui} key={c.after} point={c.point}
      label={join('Correção ' + c.before + ' → ' + c.after, c.reason ? reasons[c.reason] : 'Causa desconhecida')} />)}
    <Line ui={ui}>Ship e retrospectiva · sem registro vinculado</Line>
    <Line ui={ui} heading>Para a retrospectiva</Line>
    <Line ui={ui}>{questions[report.question]}</Line>
  </>
}

const proofStatus: Record<ProductionStep['status'], string> = {
  missing: 'Prova ausente', produced: 'Prova produzida', accepted: 'Prova aceita',
  rejected: 'Prova recusada', invalid: 'Prova invalidada', na: 'Não se aplica',
}

function SliceProofs({ ui, title, trace }: { ui: Current, title: string, trace: ProductionStep[] }) {
  const integration = trace.find(step => step.stage === 'integration')?.revision
  return <View style={{ gap: ui.gap }}>
    <Line ui={ui} heading>Provas da fatia</Line>
    {trace.map(({ stage, status, changes, job, point, revision }) => {
      const name = stage === 'security' ? 'Segurança' : stage === 'promote' ? 'Recibo de entrega' : stages[stage]
      const failed = status === 'rejected' || status === 'invalid'
      const comparable = stage !== 'integration' && !!integration && !!revision
      return <View key={stage} style={{ borderTopWidth: 1, borderColor: ui.colors.border, paddingTop: 8, gap: 6 }}>
        <Line ui={ui} color={failed ? ui.colors.statusDanger : undefined}>
          {join(name, proofStatus[status], job)}
        </Line>
        {changes && <Line ui={ui} color={changes.outside ? ui.colors.statusDanger : undefined}>
          {changes.authorized} {changes.authorized === 1 ? 'alteração autorizada' : 'alterações autorizadas'} · {changes.outside} fora do escopo
        </Line>}
        {comparable && <Line ui={ui} muted>{revision === integration
          ? 'Mesma revisão da integração' : 'Revisão diferente da integração'}</Line>}
        <Jump ui={ui} point={point} label={join(title, name)} />
      </View>
    })}
  </View>
}

function Quality({ ui, overview }: { ui: Current, overview: React.ReactElement }) {
  const { frame } = ui
  const position = useRef(ui.state.location.scroll)
  const inspect: UI['inspect'] = (slice, job, origin) => ui.inspect(slice, job, origin, position.current)
  const current = ui.state.mode === 'live' ? ui.cut : undefined
  const production = ui.detail?.production
  const tasks = production?.tasks ?? current?.tasks ?? []
  const evidence = new Map<string, ProductionEvidence[]>()
  for (const item of production?.evidence ?? []) {
    const list = evidence.get(item.task) ?? []
    list.push(item)
    evidence.set(item.task, list)
  }
  const jobs = new Map(frame.jobs.map(j => [j.key, j]))
  const entries = frame.jobs.map(job => ({ id: job.key, render: () => {
    const chain = [job]
    let prev = job.previous && jobs.get(job.previous)
    while (prev && job.reason && job.reason !== 'unknown' && prev.reason === job.reason && prev.state === 'failed' &&
        prev.proof !== 'passed' && prev.ended) {
      chain.push(prev)
      prev = prev.previous && jobs.get(prev.previous)
    }
    return <View style={{ gap: 8 }}>
      <JobCard ui={{ ...ui, inspect }} job={job} />
      {chain.length >= 3 && job.ended && job.state === 'failed' && job.proof !== 'passed' &&
        !frame.jobs.some(j => j.previous === job.key && j.state === 'failed' && j.reason === job.reason) &&
        <Line ui={ui} color={ui.colors.statusWarning}>{chain.length} falhas com o mesmo motivo registrado · {chain.reverse().map(j => j.key).join(' → ')}</Line>}
      <Jump ui={ui} point={job.point} label={'Evidência de ' + job.key} />
    </View>
  } }))
  const criteria: Entry[] = tasks.map(t => ({ id: 'task.' + t.id, render: () => {
    const items = evidence.get(t.id) ?? []
    const unit = items.find(e => e.criterion === null)
    const checks = items.filter(e => e.criterion !== null)
      .sort((a, b) => (a.criterionNumber ?? 0) - (b.criterionNumber ?? 0))
    return <Card ui={ui} signal={t.state === 'done' ? ui.colors.statusSuccess : undefined}>
      <Line ui={ui} heading>{t.title}</Line>
      <Line ui={ui} muted>{join(t.phase, t.role, t.reason)}</Line>
      <Line ui={ui}>{t.criteria && t.accepted !== null ? t.accepted + ' de ' + t.criteria + ' critérios aceitos' :
        'Sem divisão comprovada em critérios'} · {t.state === 'done' ? 'Aceite vigente' :
        t.state === 'reopened' ? 'Reaberta' : 'Aceite pendente'}</Line>
      {checks.map((e, i) => <Line ui={ui} key={e.criterion}>
        Critério {e.criterionNumber ?? i + 1} · {e.proof ? 'Prova vigente' : 'Sem prova válida'}
      </Line>)}
      {unit && <Line ui={ui}>Aceite da tarefa · {unit.proof ? 'Prova vigente' : 'Pendente'}</Line>}
      {unit?.trace && <SliceProofs ui={ui} title={t.title} trace={unit.trace} />}
      {current && <Button ui={ui} id={'quality.' + t.id} label={'Examinar tarefa · ' + t.title} press={() => {
        ui.move({ focus: 'quality.' + t.id, scroll: position.current })
        ui.move({ view: 'catalog', scroll: 0, focus: null, search: '', desk: {
          section: 'task', project: current.target.project, demand: identity(current.target), task: t.id,
        } }, true)
      }} />}
    </Card>
  } }))
  return <List ui={ui} position={position} entries={[...criteria, ...entries]} empty="Sem provas de tentativas neste corte." header={<>
    {overview}
    <Card ui={ui}>
      <Line ui={ui} heading>Provas e controles</Line>
      {production && <Line ui={ui}>{join('Plano · revisão ' + production.planVersion, count(tasks.length, 'tarefa'),
        !production.complete && 'Cobertura parcial')}</Line>}
      {ui.state.mode !== 'live' && !production && !ui.busy && <Line ui={ui} muted>Plano indisponível nesta geração.</Line>}
      <Line ui={ui}>{frame.summary.outcome === 'delivered' ? 'Entrega local registrada' : 'Sem recibo confirmado'}</Line>
      {frame.stages.map(stage => {
        const items = frame.jobs.filter(j => j.stage === stage)
        return <Line ui={ui} key={stage}>{stages[stage]} · {items.length ? countProofs(items) : 'Sem prova de tentativa registrada'}</Line>
      })}
      <Line ui={ui} muted>A prova de uma tentativa não confirma a integração. Confira os controles da revisão e o recibo separadamente.</Line>
    </Card>
  </>} />
}

function countProofs(jobs: Job[]) {
  return jobs.filter(j => j.proof === 'passed').length + ' de ' + jobs.length + ' tentativas com prova aprovada'
}

function Workspace({ ui }: { ui: Current }) {
  const [legend, explain] = useState(false)
  const { frame, state, layout } = ui
  const loc = state.location
  const query = loc.flow?.query ?? ''
  const [expanded, expand] = useState(loc.flow?.expanded ?? false)
  const position = useRef(loc.scroll)
  const inspect: UI['inspect'] = (slice, job, origin) => ui.inspect(slice, job, origin, position.current)
  const overview = <Overview ui={ui} expanded={expanded} />
  if (loc.view === 'quality') return <Quality ui={ui} overview={overview} />
  if (loc.view === 'changes') return <Changes ui={ui} />
  if (loc.view === 'time') return <Timeline ui={{ ...ui, inspect }} position={position} overview={overview} />
  if (loc.view === 'balance') return <List ui={ui} position={position} entries={[]} header={<>{overview}<Balance ui={{ ...ui, inspect }} /></>} />
  const agents = loc.view === 'agents'
  const jobs = frame.jobs.filter(j => agents || !j.slice)
  if (agents && loc.job) jobs.sort((a, b) => Number(b.key === loc.job) - Number(a.key === loc.job))
  const entries: Entry[] = jobs.map(job => ({ id: job.key, render: () => <JobCard ui={{ ...ui, inspect }} job={job} /> }))
  const hidden = frame.slices.length > 12 && !expanded && !loc.compare && !query.trim()
  const visible = query.trim() ? { ...frame, slices: frame.slices.filter(s =>
    s.key.toLowerCase().includes(query.trim().toLowerCase())) } : frame
  if (!agents) entries.push(...flowEntries({
    frame: visible, hold: ui.hold, selected: loc.slice, layout, theme: ui.theme, bind: ui.bind,
    compare: loc.compare, onSelect: key => inspect(key),
  }, !hidden))
  return <List ui={ui} position={position} entries={entries} empty={agents ? 'Nenhuma tentativa registrada.' : 'Sem fatias visíveis.'}
    header={<>
      {overview}
      <View style={rowStyle}>
        <Line ui={ui} heading>{agents ? 'Agentes e tentativas' : loc.compare ? 'Plano e execução'
          : frame.summary.coordination ? 'Fatias do motor' : 'Fluxo da etapa'}</Line>
        {!agents && <>
          <Button ui={ui} label={expanded ? 'Recolher fluxo' : 'Fluxo completo'} expanded={expanded}
            press={() => {
              expand(!expanded)
              ui.move({ flow: { query, expanded: !expanded } })
            }} />
          <Button ui={ui} label={loc.compare ? 'Ver fluxo' : 'Comparar'} selected={loc.compare}
            press={() => ui.move({ compare: !loc.compare })} />
        </>}
        <Button ui={ui} label="Legenda" expanded={legend} press={() => explain(!legend)} />
      </View>
      {legend && <Card ui={ui}>
        <Line ui={ui}>○ Aguarda condições · ◷ Reserva ocupa vaga e consome tentativa antes da confirmação.</Line>
        <Line ui={ui}>? Reconciliação indica incerteza · ▶ Execução confirmada · ! Falha exige análise.</Line>
        <Line ui={ui}>✓ Conclusão ainda pode exigir prova e integração · ↩ Retorno para correção ou revalidação.</Line>
      </Card>}
      {agents && loc.job && !jobs.some(j => j.key === loc.job) &&
        <Line ui={ui} color={ui.colors.statusWarning}>A tentativa selecionada não aparece neste corte.</Line>}
      {agents && <Line ui={ui} muted>Chamadas de ferramentas · fonte indisponível</Line>}
      {agents && <Line ui={ui} muted>{frame.summary.coordination
        ? 'O papel informado pela coordenação fica separado das tentativas e vagas do motor.'
        : 'Vagas incluem reservas. Apenas execuções confirmadas entram nos ativos.'}</Line>}
      {!agents && <>
        {loc.compare && <>
          <Line ui={ui}>O plano define dependências e etapas. Sem datas planejadas, o desvio de prazo é desconhecido.</Line>
          <Button ui={ui} id="compare-time" label="Consultar esperas em Tempo" press={() => {
            ui.move({ focus: 'compare-time' })
            ui.move({ view: 'time', detail: false, scroll: 0, focus: 'time' }, true)
          }} />
          {ui.detail && <Ranking ui={{ ...ui, inspect }} longest={ui.detail.timing.longest} open={ui.detail.timing.open} />}
        </>}
        {(frame.slices.length > 12 || query.length > 0) && <TextInput accessibilityLabel="Procurar fatia" value={query}
          placeholder="Procurar fatia" placeholderTextColor={ui.colors.foregroundMuted}
          onChangeText={value => ui.move({ flow: { query: value, expanded } })}
          style={{ minHeight: ui.target, padding: 12, color: ui.colors.foreground,
            fontSize: ui.body, borderRadius: 8, borderColor: ui.colors.border, borderWidth: 1 }} />}
        {hidden && <Line ui={ui} muted>Use Fluxo completo para expandir as integradas.</Line>}
        {(expanded || frame.waves.length <= 4) && frame.waves.map(w =>
          <Line ui={ui} key={w.key} muted>{join(waveName(w.key), stages[w.stage], w.slices.join(' + '),
            w.integrated && 'Integração registrada')}</Line>)}
      </>}
    </>} />
}

export function Views(props: ViewProps): React.ReactElement {
  useLayoutEffect(() => props.observePortfolio?.(), [props.observePortfolio])
  const { state: s, dispatch, theme, compact, error } = props
  const { width, fontScale } = useWindowDimensions()
  const [panel, measure] = useState<number | null>(null)
  const layout = layoutFor(panel ?? width, fontScale, compact)
  const loc = s.location
  const hasDetail = loc.detail || loc.view === 'impact'
  const canReturn = !!props.record || hasDetail || s.stack.length > 0
  const inPortfolio = !!props.portfolio
  const refs = useRef(new Map<string, View>())
  const previousRecord = useRef<Fact | undefined>(undefined)
  const recordOrigin = useRef<ReturnType<typeof focusOrigin> | null>(null)
  const openingFrame = useRef<number | null>(null)
  const previous = useRef({ detail: false, depth: 0 })
  const pending = useRef<{ id: string, desk?: Location['desk'] } | null>(null)
  function focus(id: string) {
    const node = refs.current.get(id)
    pending.current = node ? null : { id, desk: loc.view === 'catalog' ? loc.desk : undefined }
    node?.focus()
  }
  // O foco de teclado não transfere o cursor do TalkBack. Repor o foco de
  // leitura depois de montar a origem, apenas enquanto a rota continua válida.
  const depth = useRef(s.stack.length)
  const catalog = !s.target && loc.view === 'catalog' && inPortfolio
  const catalogReady = catalog && !props.catalogStale && !props.portfolioError
  function focusOrigin(id: string) {
    return { id, focus: loc.focus, target: s.target, epoch: s.epoch, view: loc.view, detail: hasDetail,
      host: s.host, workspace: s.workspace }
  }
  function sameOrigin(origin: ReturnType<typeof focusOrigin>) {
    return (origin.target ? !!s.target && same(origin.target, s.target) : catalog) &&
      origin.host === s.host && origin.workspace === s.workspace && origin.epoch === s.epoch &&
      origin.focus === loc.focus && origin.view === loc.view && origin.detail === hasDetail
  }
  const reading = useRef<ReturnType<typeof focusOrigin> | null>(null)
  const restoredOffset = useRef(0)
  const touches = useRef(0)
  const onBind = useRef<((id: string, measured?: boolean) => void) | null>(null)
  // A lista confirmou que o item saiu do recorte. Só substitua a solicitação
  // ainda pendente, inclusive se o leitor estiver aguardando uma resposta.
  function redirectFocus(from: string, to: string) {
    if (pending.current?.id !== from || pending.current.desk !== loc.desk || loc.focus !== from) return false
    focus(to)
    if (reading.current?.id === from) {
      reading.current.id = to
      if (refs.current.has(to)) onBind.current?.(to)
    }
    return true
  }
  useLayoutEffect(() => {
    const returning = depth.current > s.stack.length
    depth.current = s.stack.length
    const claim = props.restoreTimelineFocus
    if (Platform.OS !== 'android' || !AccessibilityInfo?.sendAccessibilityEvent ||
        !AccessibilityInfo.isScreenReaderEnabled) return
    // O registro apenas oculta a origem, sem empilhar outra rota. Dois
    // botões da mesma aba podem abrir o mesmo ponto.
    if (previousRecord.current && !props.record && openingFrame.current === null) {
      reading.current = recordOrigin.current
    } else if (returning && loc.focus && (s.target || catalog)) {
      restoredOffset.current = 0
      reading.current = focusOrigin(loc.focus)
    }
    const request = reading.current
    if (s.suspended || error || props.record || claim || (request && !sameOrigin(request))) reading.current = null
    const destination = () => claim ? 'timeline-now' : reading.current?.id
    if (!destination() || s.suspended || error === 'DENIED' || (!claim && (props.busy || (catalog ? !catalogReady : !s.shown)))) return
    let active = true
    let timer: ReturnType<typeof setTimeout> | undefined
    // As provas alteram a altura dos cartões. Aguardar a estabilização da
    // lista para o leitor não anunciar o elemento que ocupava a posição anterior.
    const delayed = !claim && (loc.view === 'quality' || returningToItem(s))
    const touch = touches.current
    function announce(node: View) {
      if (!active || touch !== touches.current || !(claim ? claim() : reading.current === request)) return
      reading.current = null
      onBind.current = null
      AccessibilityInfo.sendAccessibilityEvent(node, 'focus')
    }
    // A janela pode ganhar foco antes de posicionar o botão do Histórico.
    // Aguarde duas medidas válidas iguais, sem repetir o anúncio.
    let previousRect = ''
    let waitedForReader = false
    let attempts = 0
    function locate(key: string) {
      if (!active || touch !== touches.current) return
      const node = refs.current.get(key)
      if (!node) return
      if (typeof node.measureInWindow !== 'function') return announce(node)
      node.measureInWindow((x, y, width, height) => {
        if (!active || touch !== touches.current) return
        const rect = width > 0 && height > 0 && x >= 0 && y >= 0 && refs.current.get(key) === node
          ? [x, y, width, height].join(',') : ''
        if (rect && rect === previousRect) return announce(node)
        // No Android a geometria já pode estar disponível enquanto o leitor
        // ainda escolhe o foco inicial da janela. Espere só na primeira
        // medida válida e reconfirme o alvo antes do único anúncio.
        const delay = rect && !waitedForReader ? 900 : 120
        if (rect) waitedForReader = true
        previousRect = rect
        if (++attempts < 15) timer = setTimeout(() => locate(key), delay)
      })
    }
    function schedule(key: string, measured = false) {
      if (key !== destination() || (timer !== undefined && !measured)) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (claim) return locate(key)
        timer = undefined
        const node = refs.current.get(key)
        if (node) announce(node)
      // A confirmação nativa de rolagem pode vir depois da primeira medição.
      // Se a lista encolheu e não alcança mais a posição, aguarde a acomodação.
      }, !delayed ? 100 : restoredOffset.current >= loc.scroll ? 250 : 1000)
    }
    void AccessibilityInfo.isScreenReaderEnabled().then(enabled => {
      if (!active) return
      if (!enabled) { reading.current = null; return }
      onBind.current = schedule
      const id = destination()
      if (id && refs.current.has(id)) schedule(id)
    }, () => { if (active) reading.current = null })
    return () => { active = false; onBind.current = null; clearTimeout(timer) }
  }, [props.restoreTimelineFocus, s.stack.length, loc.focus, loc.view, hasDetail, s.epoch, s.suspended,
    error, props.record, props.busy, !!s.shown, s.host, s.workspace, catalog, catalogReady])
  // O quadro confirmado substitui a árvore de espera. Só devolva o foco
  // quando o usuário permaneceu nas abas da mesma demanda.
  const waitingTab = useRef<{ id: string, epoch: number, target: Target } | null>(null)
  const waiting = !s.shown && s.mode === 'replay'
  function trackTab(id: string | null) {
    waitingTab.current = waiting && id && s.target ? { id, epoch: s.epoch, target: s.target } : null
  }
  useLayoutEffect(() => {
    const tab = waitingTab.current
    if (!tab || waiting) return
    waitingTab.current = null
    if (!hasDetail && s.shown && tab.epoch === s.epoch && same(tab.target, s.shown.target)) focus(tab.id)
  }, [waiting, s.epoch, hasDetail])
  const bind: Binding = (id, node) => {
    if (node) {
      refs.current.set(id, node)
      onBind.current?.(id)
      if (pending.current?.desk && pending.current.desk !== loc.desk) pending.current = null
      if (id === pending.current?.id) focus(id)
    } else refs.current.delete(id)
  }
  function back() {
    if (!canReturn) return false
    dispatch({ type: 'back' })
    return true
  }
  useEffect(() => {
    if (Platform.OS !== 'android' || !canReturn) return
    let active = true
    const subscription = BackHandler.addEventListener('hardwareBackPress', () =>
      active && props.handlesBack?.() !== false && back())
    return () => { active = false; subscription.remove() }
  }, [dispatch, canReturn, props.handlesBack])
  useLayoutEffect(() => {
    const last = previousRecord.current
    previousRecord.current = props.record
    if (props.record) {
      openingFrame.current = null
      if (!last) focus('close-record')
      return
    }
    if (error || openingFrame.current !== s.epoch) openingFrame.current = null
    if (openingFrame.current !== null && !props.busy && s.mode === 'replay' && loc.view === 'time' && !hasDetail) {
      openingFrame.current = null
      return focus('time')
    }
    if (last && s.target && s.shown && recordOrigin.current && sameOrigin(recordOrigin.current)) {
      return focus(recordOrigin.current.id)
    }
    const old = previous.current
    if (old.depth > s.stack.length) {
      if (loc.focus) focus(loc.focus)
      else if (hasDetail) focus('close')
    } else if (hasDetail && (!old.detail || old.depth < s.stack.length)) focus('close')
    else if (!hasDetail && loc.focus && (old.detail || (old.depth < s.stack.length && loc.focus === loc.view))) focus(loc.focus)
    previous.current = { detail: hasDetail, depth: s.stack.length }
  }, [hasDetail, s.stack.length, loc.focus, props.record, s.mode, loc.view, s.epoch, props.busy, error])

  const keyboard = Platform.OS === 'web' ? {
    onKeyDown: (e: KeyEvent) => {
      if ((e.key ?? e.nativeEvent?.key) === 'Escape' && back()) {
        e.preventDefault()
        e.stopPropagation()
      }
    },
  } : {}
  function move(patch: Partial<Location>, push = false) {
    dispatch({ type: 'move', patch, push })
  }
  function inspect(slice: Key | null, job: Key | null = null, origin?: string, scroll?: number) {
    if (hasDetail && loc.slice === slice && loc.job === job) return focus('close')
    move({ focus: origin ?? job ?? (slice && hasDetail ? 'relation-' + slice : slice), ...(scroll !== undefined && { scroll }) })
    dispatch({ type: 'inspect', slice, job })
  }
  const ui: UI = { ...props, ...monitorTheme(theme), layout, move, bind, focus, redirectFocus, trackTab, inspect,
    measureReturn: (Platform.OS === 'android' && loc.view === 'quality') || returningToItem(s) ? (drag = false, offset?: number) => {
      if (offset !== undefined) restoredOffset.current = offset
      if (drag) reading.current = null
      else if (reading.current) onBind.current?.(reading.current.id, true)
    } : undefined }
  function content() {
    if (error === 'DENIED' || error === 'INCOMPATIBLE' || error === 'EXPIRED' || !s.host) {
      return <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Notice ui={{ ...ui, partial: false }} />
        {!s.host && <Line ui={ui}>Selecione um host no Paseo para consultar os projetos.</Line>}
        {s.host && <Button ui={ui} label="Todos os projetos" press={() => dispatch({ type: 'all' })} />}
      </ScrollView>
    }
    if (!s.target || loc.view === 'catalog') {
      if (props.portfolio) return <Production ui={ui} data={props.portfolio}
        notice={props.portfolioError ? errors[props.portfolioError] : error ? errors[error] : undefined} />
      if (props.portfolioError || (props.observePortfolio && !props.catalogCheckedAt)) return <View style={{ padding: 16 }}>
        <Notice ui={{ ...ui, error: props.portfolioError ?? error }} />
        {!props.portfolioError && !error && <Line ui={ui}>Conferindo projetos…</Line>}
      </View>
      return <Catalog key={s.epoch} ui={ui} />
    }
    const live = s.shown
    if (!live || !same(s.target, live.target)) return <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Notice ui={ui} />
      {ui.portfolio && s.stack.length > 0 && <Button ui={ui} label="Voltar" press={() => dispatch({ type: 'back' })} />}
      <Line ui={ui}>Aguardando um corte confirmado.</Line>
      {!live && s.mode === 'replay' && <Tabs ui={ui} />}
      <Button ui={ui} label="Todos os projetos" press={() => dispatch({ type: 'all' })} />
    </ScrollView>
    const frame = live.frame
    if (frame.summary.coverage === 'legacy') {
      return <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Line ui={ui}>Resumo antigo · {frame.summary.alias} · geração {frame.generation} · {stamp(frame.at)}</Line>
        <Line ui={ui}>{phases[frame.summary.phase]} · {describe(frame.summary.next)}</Line>
        <Button ui={ui} label="Todos os projetos" press={() => dispatch({ type: 'all' })} />
      </ScrollView>
    }
    const detail = props.detail && same(props.detail.live.target, live.target) &&
      props.detail.live.frame.generation === frame.generation ? props.detail : null
    // Live valida a linha no próprio corte. No replay, o quadro v1 ganha a
    // ação manual do detalhe consultado para esta edição e geração.
    const individual = live.row ?? detail?.live.row
    const row = individual ? undefined : ui.portfolio?.rows.find(r => same(r.target, live.target))
    const cut = individual ?? (row?.generation === frame.generation ? row : undefined)
    // O quadro chega antes do detalhe. A ponta indica suporte à produção,
    // mas não confirma a ação nem o ponto de origem de outra geração.
    const actionNotice = s.mode !== 'live' && isOpen(frame.summary) && !cut &&
      (s.latest?.row || (!detail && row && hasProductionFields(row)))
      ? 'Próxima ação sem confirmação nesta geração.' : undefined
    const shown = cut && (individual || (attention(cut) && isOpen(frame.summary)))
      ? { ...frame, summary: cut.summary } : frame
    const hold = dispatchHold({ summary: shown.summary, veto: detail?.veto ?? cut?.veto })
    const current: Current = { ...ui, live, frame: shown, detail, cut, hold, actionNotice, openRecord(point, origin) {
      recordOrigin.current = focusOrigin(origin)
      dispatch({ type: 'jump', point, record: true })
    } }
    const side = layout === 'wide' && loc.view !== 'impact'
    const fact = props.record
    return <View key={s.epoch} style={{ flex: 1 }}>
      {fact && <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Button ui={ui} label="Voltar à origem" id="close-record" press={() => dispatch({ type: 'back' })} />
        <Line ui={ui} heading>Registro · {pointId(fact.point)}</Line>
        <Line ui={ui}>{join(factLabel(fact), fact.wave, fact.slice && 'Fatia ' + fact.slice, fact.job)}</Line>
        <ProductionFact ui={current} fact={fact} />
        <Line ui={ui}>{stamp(fact.at)}</Line>
        {fact.reason && !fact.veto && <Line ui={ui}>{reasons[fact.reason]}</Line>}
        <Line ui={ui} muted>Registro histórico · não altera a execução.</Line>
        <Button ui={ui} label="Abrir quadro histórico" disabled={freshness(s, ui.now) !== 'live'}
          press={() => { openingFrame.current = s.epoch; dispatch({ type: 'jump', point: fact.point }) }} />
      </ScrollView>}
      <View style={{ flex: 1, display: fact ? 'none' : 'flex', flexDirection: side ? 'row' : 'column' }}
        importantForAccessibility={fact ? 'no-hide-descendants' : 'auto'}>
      <View style={{ flex: 1, minWidth: 0, display: hasDetail && !side ? 'none' : 'flex' }}
        importantForAccessibility={hasDetail && !side ? 'no-hide-descendants' : 'auto'}>
        <Workspace ui={current} />
      </View>
      {hasDetail && <View style={side ? { width: 320, borderLeftWidth: 1, borderColor: ui.colors.border } : { flex: 1 }}>
        <Inspector ui={current} />
      </View>}
      </View>
    </View>
  }
  return <View {...keyboard} onTouchStart={() => { touches.current++; reading.current = null }} onLayout={e => measure(e.nativeEvent.layout.width)}
    style={{ flex: 1, minWidth: 0, backgroundColor: ui.colors.surface0 }}>{content()}</View>
}
