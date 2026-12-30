import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { AppState, Platform, Text } from 'react-native'
import {
  useRpc, useSubscription, useWorkspaceLayout,
  type PluginScreenProps, type PluginWorkspacePanelProps, type PluginWorkspaceRowBadgeItemProps,
  type PluginWorkspaceLayout,
} from '@getpaseo/plugin/client'
import { WorkspaceRowBadge } from '@getpaseo/plugin/client/ui'
import {
  isOpen, monitorCatalog, monitorRead, monitorWatch, monitorEvents, monitorReplay, monitorDetail, monitorNavigate,
  monitorPortfolio, monitorPortfolioWatch, type Portfolio, type PortfolioReply, type ProductionRow,
  type Catalog, type Code, type Fact, type Point, type HistoryInput, type LiveReply, type ReplayPage, type Reply, type Row, type Target,
} from '../shared/contract'
import { changes, freshness, initialState, rankRows, reduceMonitor, type Location, type State } from '../shared/model'
import { Views, type Intent, type ViewProps } from './Views'
import { currentEditions } from './Portfolio'
import { hasProductionFields, identity, linkedJob, measure, portfolioChanges, type Measure, type PortfolioChanges } from './production'

type Surface = PluginWorkspacePanelProps | PluginScreenProps
type Snapshot = Omit<ViewProps, 'theme' | 'compact' | 'dispatch'> & {
  hint?: string, catalogCheckedAt?: string, catalogStale?: boolean, catalogUnavailable?: number, catalogMore?: boolean,
  rescan?: Pick<State, 'location' | 'stack'> & {
    projects: string[], rows: Map<string, Pick<Row, 'target' | 'generation'>>
  }
}
type Session = ReturnType<typeof createSession>
type Position = { target: Target, generation: number, through: number, prefix?: string }
type Saved = { state: State, selected: Target | null, positions: Position[], visit?: PortfolioChanges }
const same = (a: Target, b: Target) =>
  a.project === b.project && a.run === b.run && a.edition === b.edition
const valid = (id: string) => !!id?.trim() && id.length <= 512 && !/[\u0000-\u001f\u007f-\u009f]/.test(id)
const active = (row: Row) => isOpen(row.summary)
const clock = () => Math.floor(performance.now())
const ttl = 15000
// A reconciliação de 750 ms não publica quadros idênticos. A batida de 5 s
// confirma o canal mesmo sem mudança. Dê margem antes de consultar por RPC.
const watchGrace = 7500
const direct = (s: State) => !!s.latest?.row && s.location.view !== 'catalog'

// Uma sessão por contribuição, sem estado de módulo, parâmetros de URL ou dados da aba.
function positionOnly(origin: Saved, target: Target | null, interrupted = false): Saved {
  const { host, workspace, origins } = origin.state
  return {
    selected: target, positions: origin.positions.filter(p => target && same(p.target, target)),
    visit: interrupted ? origin.visit : undefined,
    state: { ...initialState(host, workspace),
      origins: origins?.filter(o => target && same(o.target, target)).map(o => ({
        ...o, stack: [], location: { ...o.location, desk: undefined, returnTarget: undefined, search: '', flow: undefined },
      })) },
  }
}

// Guardar somente a origem de leitura. Quadros precisam de nova autorização ao remontar.
export function createSession(layout?: (workspace: string) => PluginWorkspaceLayout) {
  const saved = new Map<string | null | symbol, Saved>()
  const pages = new Map<ReplayPage, symbol>()
  const clearBadges = new Set<() => void>()
  // O Android distribui Voltar a todas as telas montadas. Uma publicação
  // automática não transfere a navegação entre o painel e a tela global.
  let backOrder: symbol[] = []
  const observers = new Set<(lost: boolean, interrupted?: boolean) => void>()
  let workspaces: Set<string> | undefined
  let unavailable = false
  let host: string | null = null
  // A instância estável de layout entrega a escolha uma única vez, sem reter o ID do destino.
  let pending: WeakMap<PluginWorkspaceLayout, Target> | undefined
  let disposed = false
  const allowed = (id: string | null) => !disposed && (id === null || !workspaces || workspaces.has(id))

  function forget() {
    pending = undefined
    saved.clear()
    pages.clear()
    for (const clear of clearBadges) clear()
  }
  return {
    saved, pages, clearBadges, forget, allowed, observers,
    activate(slot: symbol) {
      if (Platform.OS === 'android') backOrder = [...backOrder.filter(id => id !== slot), slot]
    },
    deactivate(slot: symbol) { backOrder = backOrder.filter(id => id !== slot) },
    handlesBack: (slot: symbol) => backOrder[backOrder.length - 1] === slot,
    waitingForProjects: () => unavailable,
    reconcile(ids: Set<string>, interrupted = false) {
      const lost = !!workspaces && [...workspaces].some(id => !ids.has(id))
      unavailable = interrupted
      workspaces = ids
      for (const [key, origin] of saved) {
        const scope = origin.state.workspace
        if (scope !== null && !interrupted) {
          if (!allowed(scope)) saved.delete(key)
        } else if (interrupted || lost || !ids.size) {
          // Uma lista menor não identifica qual destino global perdeu acesso.
          // Só a posição opaca pode aguardar a nova carteira autorizada.
          const target = origin.selected
          if (interrupted) saved.set(key, positionOnly(origin, target, true))
          else if (!target || !ids.size) saved.delete(key)
          else saved.set(key, positionOnly(origin, target))
        }
      }
      if (lost || interrupted) pending = undefined
      // A interrupção suspende a tela. A retomada só exibe dados após nova autorização.
      for (const check of [...observers]) check(lost || !ids.size, interrupted)
    },
    enter(id: string | null) {
      if (host !== null && host !== id) {
        backOrder = []
        forget()
      }
      host = id
    },
    current: (id: string | null) => !disposed && id === host && id !== null,
    deliver(workspace: string, target: Target) {
      if (!layout || !allowed(workspace)) return false
      pending = undefined
      try {
        const destination = layout(workspace)
        pending = new WeakMap([[destination, target]])
        destination.open({ panelId: 'fabrica' })
        return true
      } catch { return false }
    },
    take(workspace: string | null) {
      if (!pending || !workspace || !layout) return
      const target = pending.get(layout(workspace))
      if (target) pending = undefined
      return target
    },
    dispose() {
      disposed = true
      backOrder = []
      for (const check of observers) check(true)
      observers.clear()
      forget()
      clearBadges.clear()
    },
  }
}

function useQueries() {
  return {
    catalog: useRpc(monitorCatalog), read: useRpc(monitorRead), detail: useRpc(monitorDetail),
    events: useRpc(monitorEvents), replay: useRpc(monitorReplay), navigate: useRpc(monitorNavigate),
    portfolio: useRpc(monitorPortfolio),
  }
}
type Queries = ReturnType<typeof useQueries>
type Operation = keyof Queries | 'gap' | 'record' | 'inspect' | 'sample'

function failure(error: unknown): Code {
  return error instanceof Error && error.name === 'ZodError' ? 'INCOMPATIBLE' : 'UNAVAILABLE'
}

function controller(host: string | null, workspace: string | null, session: Session) {
  let state = initialState(host, workspace)
  let snapshot: Snapshot = {
    state, rows: [], events: [], detail: null, busy: false, partial: false, error: null, now: clock(),
  }
  let surface: Surface
  let rpc: Queries
  let visible = false
  let openingProjects = false
  let interested = false
  let legacy = false
  let scan = 0
  let nextScan: ReturnType<typeof setTimeout> | undefined
  let scanTimeout: ReturnType<typeof setTimeout> | undefined
  let scanning = false
  let batch: ReturnType<typeof collector> | undefined
  const production = () => interested && !legacy
  let fallback = false
  let watchLive = false
  let silent = false
  let watchTimer: ReturnType<typeof setTimeout> | undefined
  let polling: ReturnType<typeof setInterval> | undefined
  let liveTimer: ReturnType<typeof setTimeout> | undefined
  let catalogTimer: ReturnType<typeof setTimeout> | undefined
  let catalogPages: Catalog[] = []
  let catalogDeadline = 0
  let liveDeadline = 0
  let history: HistoryInput | null = null
  let gaps = false
  let historyMissing = false
  let desired: Target | undefined
  let positions: Position[] = []
  // A pilha de navegação não é a referência de leitura. A sessão guarda
  // apenas chaves opacas e gerações desta superfície ao suspendê-la.
  let visit: PortfolioChanges | undefined
  // Cada tela montada pode suspender em uma posição distinta no mesmo host.
  const slot = Symbol()
  // O Android pode entregar a posição final depois de encerrar o arraste.
  // A leitura pertence à localização que recebeu o evento, sem render por pixel.
  const offsets = new WeakMap<State['location'], number>()
  let timelineFocus: Position | undefined
  let sequence: { through: number, prefix?: string, head: number } | undefined
  const owner = Symbol()
  const listeners = new Set<() => void>()
  const pending = new Map<Operation, { timer: ReturnType<typeof setTimeout> }>()
  const current = () => visible && session.current(host) && session.allowed(workspace) && surface.host.id === host
  const listing = () => !state.target || state.location.view === 'catalog'
  const time = () => Math.max(clock(), snapshot.now)

  // O detalhe e a carteira avançam separadamente. O histórico e o marcador
  // de leitura do usuário não reduzem a geração já confirmada desta edição.
  function confirmedGeneration(target: Target) {
    const entry = visit?.readings.get(identity(target))
    return entry ? Math.max(entry.generation, entry.confirmed ?? 0) : 0
  }

  function rememberReading() {
    if (!visit || !state.target || state.seen === null) return
    const id = identity(state.target)
    const entry = visit.readings.get(id)
    if (!entry || (entry.seen !== undefined && entry.seen >= state.seen)) return
    entry.seen = state.seen
    if (visit.changed.has(id) && entry.generation <= state.seen) {
      visit.changed = new Set(visit.changed)
      visit.changed.delete(id)
    }
  }

  // Uma troca de edição confirmada no panorama também invalida o painel
  // oculto. Somente uma lista completa no escopo certo comprova remoção.
  function reconcileOrigins(retain: (target: Target, scope?: string | null) => boolean) {
    for (const saved of session.saved.values()) {
      const id = saved.state.workspace
      const keep = ({ target }: { target: Target }) => retain(target, id)
      if (saved.selected && !retain(saved.selected, id)) saved.selected = null
      saved.positions = saved.positions.filter(keep)
      saved.state = { ...saved.state, origins: saved.state.origins?.filter(keep) }
      if (saved.visit) for (const [key, entry] of saved.visit.readings) {
        if (keep(entry)) continue
        saved.visit.readings.delete(key)
        saved.visit.changed.delete(key)
      }
    }
  }

  function currentPosition() {
    const { target } = state
    return target ? positions.find(p => same(p.target, target)) : undefined
  }

  function claimTimelineFocus() {
    const point = timelineFocus
    timelineFocus = undefined
    return !!point && current() && AppState.currentState === 'active' && freshness(state, time()) === 'live' &&
      !snapshot.error && !snapshot.record && state.location.view === 'time' && !state.location.detail &&
      state.mode === 'replay' && !state.playing && state.shown?.frame.generation === point.generation &&
      same(point.target, state.shown.target)
  }

  function update(patch: Partial<Snapshot> = {}) {
    const replayThrough = state.mode === 'replay' ? sequence?.through ?? currentPosition()?.through : undefined
    snapshot = { ...snapshot, ...patch, state, replayThrough, busy: pending.size > 0,
      changedRows: visit?.changed,
      restoreTimelineFocus: timelineFocus && state.mode === 'replay' && state.shown ? claimTimelineFocus : undefined,
      historyMore: !!history?.cursor || historyMissing }
    for (const listener of listeners) listener()
  }

  function cancel(kind: Operation) {
    if (kind === 'detail') cancel('inspect')
    clearTimeout(pending.get(kind)?.timer)
    pending.delete(kind)
  }

  function cancelAll() {
    for (const kind of pending.keys()) cancel(kind)
  }

  function retry(enabled: boolean) {
    if (!enabled) {
      clearInterval(polling)
      polling = undefined
    } else if (polling === undefined && current() && !listing()) {
      polling = setInterval(read, 2000)
    }
  }

  function discardReplay() {
    cancel('replay')
    sequence = undefined
    for (const [page, token] of session.pages) if (token === owner) session.pages.delete(page)
    state = reduceMonitor(state, { type: 'stop' })
  }

  function reset() {
    cancelAll()
    snapshot = { ...snapshot, record: undefined, awaitingConfirmation: false }
    watchLive = false
    retry(false)
    clearTimeout(watchTimer)
    silent = false
    clearTimeout(liveTimer)
    if (!production()) {
      clearTimeout(catalogTimer)
      catalogDeadline = 0
    }
    liveDeadline = 0
    catalogPages = []
    discardReplay()
    history = null
    gaps = false
    historyMissing = false
    fallback = false
  }

  function stopPortfolio() {
    scan++
    scanning = false
    clearTimeout(nextScan)
    nextScan = undefined
    clearTimeout(scanTimeout)
  }

  function releasePortfolio() {
    stopPortfolio()
    batch = undefined
    clearTimeout(catalogTimer)
    catalogDeadline = 0
  }

  // A lista e sua posição ficam no cliente. A remontagem do canal solicita
  // a primeira página. Se ele não publicar, retome a consulta periódica.
  function resumePortfolio() {
    if (!snapshot.portfolio || !production()) return
    update({ streaming: false, catalogStale: true })
    if (snapshot.portfolio.cursor || typeof useSubscription !== 'function') void refreshPortfolio()
    else nextScan = setTimeout(fallbackPortfolio, 5000)
  }

  const emptyCatalog = {
    rows: [], portfolio: undefined, portfolioError: undefined, measures: undefined, streaming: false, rescan: undefined,
    catalogCheckedAt: undefined, catalogStale: false, catalogUnavailable: 0, catalogMore: false,
  }

  function revoke(code: Code | null, rescan?: Snapshot['rescan']) {
    if (!rescan) visit = undefined
    timelineFocus = undefined
    releasePortfolio()
    reset()
    positions = []
    desired = undefined
    state = reduceMonitor(state, { type: 'revoke' })
    update({ ...emptyCatalog, rescan, events: [], detail: null, partial: false, error: code, hint: undefined })
  }

  function checkWorkspace(lost: boolean, interrupted = false) {
    if (interrupted) {
      if (visible) hide(true)
      session.observers.add(checkWorkspace)
      return
    }
    if (!session.allowed(workspace) || (!workspace && lost)) {
      session.saved.delete(slot)
      visible = true
      revoke('DENIED')
    } else if (!visible) reveal()
  }

  function fail(code: Code) {
    if (code === 'DENIED' || code === 'EXPIRED' || code === 'INCOMPATIBLE' || code === 'MISSING') {
      session.forget()
      return revoke(code)
    }
    if (code === 'UNAVAILABLE' || code === 'UNSTABLE' || code === 'INVALID') {
      discardReplay()
      state = reduceMonitor(state, { type: 'disconnect' })
      retry(true)
      // Mudar de aba limpa o aviso local, mas não reconfirma a ponta da demanda.
      return update({ error: code, awaitingConfirmation: code === 'UNSTABLE' && watchLive })
    }
    update({ error: code })
  }

  // O prazo da confirmação alcança até um gesto iniciado imediatamente antes dele.
  function expireLive() {
    const { confirmed } = state
    if (!liveDeadline || confirmed === null) return
    liveDeadline = 0
    clearTimeout(liveTimer)
    cancelAll()
    discardReplay()
    state = reduceMonitor(state, { type: 'disconnect' })
    retry(true)
    update({ now: Math.max(time(), confirmed + ttl), awaitingConfirmation: false })
  }

  function expireCatalog() {
    if (!catalogDeadline) return
    catalogDeadline = 0
    clearTimeout(catalogTimer)
    cancel('navigate')
    cancel('catalog')
    update({ catalogStale: true, streaming: false })
  }

  function checkDeadlines() {
    if (liveDeadline && clock() >= liveDeadline) expireLive()
    if (catalogDeadline && clock() >= catalogDeadline) expireCatalog()
  }

  // Cada tentativa tem prazo próprio, inclusive antes da primeira confirmação.
  async function request<T>(kind: Operation, call: (valid: () => boolean) => Promise<Reply<T>>,
      accept: (data: T) => void) {
    if (!current()) return
    checkDeadlines()
    const { epoch, target } = state
    const deadline = clock() + ttl
    cancel(kind)
    function timeout() {
      if (pending.get(kind) !== ticket) return
      cancel(kind)
      if (current()) fail('UNAVAILABLE')
    }
    const ticket = { timer: setTimeout(timeout, ttl) }
    pending.set(kind, ticket)
    update()
    const relevant = () => {
      if (!current() || state.epoch !== epoch || state.target !== target || pending.get(kind) !== ticket) return false
      checkDeadlines()
      if (clock() >= deadline) timeout()
      return pending.get(kind) === ticket
    }
    let reply: Reply<T>
    try {
      reply = await call(relevant)
    } catch (error) {
      if (relevant()) {
        cancel(kind)
        fail(failure(error))
      }
      return
    }
    if (!relevant()) return
    cancel(kind)
    if (!reply.ok) return fail(reply.code)
    accept(reply.data)
    update()
  }

  // Uma leitura inicial por RPC. A assinatura envia páginas em sequência,
  // sem exigir outra varredura por evento. Só o fim do lote substitui a carteira.
  function collector(streaming: boolean, failed: (code: Code) => void) {
    const started = clock()
    const ids = new Set<string>()
    const projects = new Map<string, Portfolio['projects'][number]>()
    const rows = new Map<string, ProductionRow>()
    const { portfolio: previous, rescan } = snapshot
    const pendingRows = rescan?.rows ?? new Map(previous?.rows.map(r => [r.target.run + '.' + r.target.project, r]))
    let checkedAt = ''
    let unavailable = 0
    return (page: Portfolio) => {
      if (clock() - started >= ttl) return failed('UNAVAILABLE')
      if (!checkedAt || Date.parse(page.checkedAt) < Date.parse(checkedAt)) checkedAt = page.checkedAt
      unavailable += page.unavailable
      // Um projeto pode atravessar páginas. Preserve a referência durante o toque nesta varredura.
      for (const p of page.projects) {
        if (projects.get(p.project)?.projectName !== p.projectName) projects.set(p.project, p)
      }
      for (const r of page.rows) {
        const key = r.target.run + '.' + r.target.project
        const former = rows.get(key)
        if (former && (!same(former.target, r.target) || former.generation !== r.generation)) return failed('EXPIRED')
        const old = pendingRows.get(key)
        if (rescan && old && !same(old.target, r.target)) return failed('EXPIRED')
        if ((old && same(old.target, r.target) && old.generation > r.generation) ||
            confirmedGeneration(r.target) > r.generation) return failed('UNSTABLE')
        rows.set(key, r)
      }
      const cursor = page.cursor
      if (cursor && ids.has(cursor)) return failed('EXPIRED')
      if (cursor) ids.add(cursor)
      const partial = !!cursor || page.partial || unavailable > 0
      const portfolio: Portfolio = { rows: [...rows.values()], projects: [...projects.values()], partial, cursor, checkedAt, unavailable }
      const retained = (target: Target, scope = workspace) => {
        const found = rows.get(target.run + '.' + target.project)
        return found ? same(found.target, target) : partial || (workspace !== null && scope !== workspace)
      }
      reconcileOrigins(retained)
      if (cursor) {
        if (!previous && !rescan) {
          visit = portfolioChanges(visit, portfolio, retained)
          update({ portfolio, rows: portfolio.rows, catalogCheckedAt: checkedAt })
        }
        return
      }
      if (rescan) {
        // As referências de projeto incluem o chamador e a raiz física. A
        // busca só volta após conferir o lote inteiro e o destino da pilha.
        const ids = new Set(portfolio.rows.map(r => identity(r.target)))
        if (partial || rescan.projects.some(id => !projects.has(id)) ||
            [...rescan.stack, rescan.location].some(loc =>
              (loc.returnTarget && !retained(loc.returnTarget)) ||
              (loc.desk?.demand && !ids.has(loc.desk.demand)))) return failed('EXPIRED')
        state = { ...state, location: rescan.location, stack: rescan.stack }
      }
      positions = positions.filter(p => retained(p.target))
      const target = desired ?? state.target
      if (target && !retained(target)) return failed('EXPIRED')
      const fresh = target && rows.get(target.run + '.' + target.project)
      if (state.origins) state = { ...state, origins: state.origins.filter(o => retained(o.target)) }
      clearTimeout(catalogTimer)
      catalogDeadline = started + ttl
      catalogTimer = setTimeout(expireCatalog, Math.max(0, catalogDeadline - clock()))
      const generations = new Map(portfolio.rows.map(r => [identity(r.target), r.generation]))
      const measures = snapshot.measures?.filter(m => generations.get(m.id) === m.generation)
      visit = portfolioChanges(visit, portfolio, retained)
      update({ portfolio, rescan: undefined, measures, streaming, rows: portfolio.rows, catalogCheckedAt: checkedAt, catalogStale: false,
        portfolioError: undefined, ...(listing() ? { error: null } : {}) })
      if (desired && fresh && fresh.summary.coverage !== 'legacy') select(fresh.target)
      else if (fresh && state.target && fresh.generation > (state.latest?.frame.generation ?? 0)) read()
    }
  }

  function retryPortfolio(code: Code, continuation = false) {
    stopPortfolio()
    batch = undefined
    if (code === 'DENIED' || code === 'MISSING' || code === 'INVALID' || code === 'INCOMPATIBLE') {
      session.forget()
      revoke(code)
      return
    }
    // Só o transporte conhece a expiração de uma continuação. Um conflito
    // no coletor ou a perda de um vínculo continuam revogando a seleção.
    const { portfolio, rescan } = snapshot
    if (code === 'EXPIRED' && continuation && desired && !state.target) {
      // Expirou o cursor, não a edição. Repita do início sem usar o lote parcial.
      update({ ...emptyCatalog, portfolioError: code })
    } else if (code === 'EXPIRED' && continuation && !state.target && !desired &&
        (rescan || (portfolio?.projects.length && !portfolio.partial))) {
      if (!rescan && portfolio) revoke(null, {
        location: state.location, stack: state.stack, projects: portfolio.projects.map(p => p.project),
        rows: new Map(portfolio.rows.map(({ target, generation }) => [target.run + '.' + target.project, { target, generation }])),
      })
    } else if (code === 'EXPIRED') revoke(code)
    else update({ ...(snapshot.portfolio?.cursor ? emptyCatalog : {}), streaming: false,
      catalogStale: true, portfolioError: code })
    nextScan = setTimeout(refreshPortfolio, 2000)
  }

  const observing = () => current() && production() && !direct(state) && (snapshot.portfolio || snapshot.rescan)
  function portfolioPage(reply: PortfolioReply) {
    if (!observing()) return
    if (!reply.ok) {
      const continuation = !!batch
      batch = undefined
      if (reply.code === 'INCOMPATIBLE') return fallbackPortfolio()
      return retryPortfolio(reply.code, continuation)
    }
    stopPortfolio()
    batch ??= collector(true, retryPortfolio)
    batch(reply.data)
    if (!reply.data.cursor) batch = undefined
    if (observing() && !nextScan) nextScan = setTimeout(fallbackPortfolio, 5000)
  }

  function fallbackPortfolio() {
    if (!observing()) return
    if (batch) return retryPortfolio('UNAVAILABLE')
    update({ streaming: false })
    void refreshPortfolio()
  }

  async function refreshPortfolio() {
    if (!current() || !production() || direct(state) || scanning || batch) return
    clearTimeout(nextScan)
    scanning = true
    const token = ++scan
    const previous = snapshot.portfolio || snapshot.rescan
    const valid = () => token === scan && current() && production()
    const retryScan = (code: Code) => { if (valid()) retryPortfolio(code) }
    const consume = collector(false, retryScan)
    let cursor: string | null = null
    scanTimeout = setTimeout(() => retryScan('UNAVAILABLE'), ttl)
    try {
      do {
        const reply = await rpc.portfolio({
          version: 1, ...(workspace ? { filter: 'workspace' as const, workspaceId: workspace } : { filter: 'all' as const }),
          ...(cursor ? { cursor } : {}),
        })
        if (!valid()) return
        if (!reply.ok) {
          if (reply.code === 'INCOMPATIBLE' && !previous && !cursor) {
            stopPortfolio()
            legacy = true
            update({ ...emptyCatalog, portfolioError: undefined, hint: 'Panorama indisponível nesta versão · catálogo v1' })
            return catalog(false, true)
          }
          return retryPortfolio(reply.code, !!cursor)
        }
        cursor = reply.data.cursor
        consume(reply.data)
        if (!valid()) return
      } while (cursor)
      if (!valid()) return
      clearTimeout(scanTimeout)
      scanning = false
      nextScan = setTimeout(refreshPortfolio, 2000)
    } catch (e) {
      if (!valid()) return
      if (!previous && !cursor && e instanceof Error && /^(?:unknown|unregistered) (?:plugin )?rpc[: ]+monitor\.portfolio$/i.test(e.message)) {
        stopPortfolio()
        legacy = true
        update({ hint: 'Host anterior · catálogo v1' })
        return catalog(false, true)
      }
      retryScan(failure(e) === 'INCOMPATIBLE' ? 'INVALID' : 'UNAVAILABLE')
    }
  }

  function catalog(more = false, initial = false) {
    if (production()) {
      if (listing() && state.location.view !== 'catalog') state = { ...state, location: { ...state.location, view: 'catalog' } }
      update()
      void refreshPortfolio()
      return
    }
    const prefix = more ? catalogPages : []
    let receivedAt = 0
    if (more && (!prefix.at(-1)?.cursor || pending.has('catalog'))) return
    cancel('navigate')
    const fetchPage = (after?: string | null) => rpc.catalog({
      version: 1, filter: 'all', ...(workspace ? { workspaceId: workspace } : {}),
      ...(after ? { cursor: after } : {}),
    })
    void request<Catalog[]>('catalog', async relevant => {
      let previous = prefix
      // O cursor pode girar na virada do minuto. Refazer a continuação uma
      // única vez e reautorizar todo o prefixo após cada espera.
      for (let attempt = 0; attempt < 2; attempt++) {
        if (!relevant()) return { version: 1, ok: false, code: 'EXPIRED' }
        const next = await fetchPage(previous.at(-1)?.cursor)
        if (!next.ok) return next
        receivedAt = clock()
        if (next.data.verifiedPrefix) {
          if (next.data.verifiedPrefix !== previous.at(-1)?.cursor ||
              next.data.cursor === next.data.verifiedPrefix) return { version: 1, ok: false, code: 'EXPIRED' }
          const checkedAt = next.data.checkedAt
          return { version: 1, ok: true, data: [...previous.map(p => ({ ...p, checkedAt })), next.data] }
        }
        const pages: Catalog[] = []
        let rotated = false
        for (const prior of previous) {
          if (!relevant()) return { version: 1, ok: false, code: 'EXPIRED' }
          const fresh = await fetchPage(pages.at(-1)?.cursor)
          if (!fresh.ok) return fresh
          const page = fresh.data
          pages.push(page)
          if (!page.cursor || prior.rows.length !== page.rows.length ||
              prior.rows.some((row, i) => !same(row.target, page.rows[i].target) ||
                row.generation !== page.rows[i].generation)) {
            return { version: 1, ok: true, data: pages }
          }
          rotated ||= prior.cursor !== page.cursor
        }
        if (!rotated) return { version: 1, ok: true, data: [...pages, next.data] }
        previous = pages
      }
      return { version: 1, ok: true, data: previous }
    }, pages => {
      const rows = rankRows(pages.flatMap(page => page.rows), '', false)
      const last = pages[pages.length - 1]
      const unavailable = pages.reduce((total, page) => total + page.unavailable, 0)
      const partial = unavailable > 0 || last.partial || !!last.cursor
      // Uma lista parcial pode omitir a demanda, mas uma nova edição já invalida a anterior.
      const retain = (target: Target, scope = workspace) => {
        const row = rows.find(r => r.target.project === target.project && r.target.run === target.run)
        // Só o catálogo global completo comprova uma ausência fora do próprio workspace.
        return row ? same(row.target, target) : partial || (workspace !== null && scope !== workspace)
      }
      if ((state.target && !retain(state.target)) || (desired && !retain(desired))) return fail('EXPIRED')
      positions = positions.filter(p => retain(p.target))
      if (state.origins) state = { ...state, origins: state.origins.filter(o => retain(o.target)) }
      reconcileOrigins(retain)
      const opening = !partial && rows.length === 1 && last.initial &&
        last.initial.frame.generation === rows[0].generation && last.initial.checkedAt === last.checkedAt
        ? last.initial : undefined
      catalogPages = pages.map(({ initial: _, ...page }) => page)
      clearTimeout(catalogTimer)
      catalogDeadline = receivedAt + ttl
      catalogTimer = setTimeout(expireCatalog, Math.max(0, catalogDeadline - clock()))
      const checkedAt = pages.reduce((a, p) => Date.parse(p.checkedAt) < Date.parse(a) ? p.checkedAt : a, last.checkedAt)
      update({ rows, partial, error: null, catalogCheckedAt: checkedAt, catalogStale: false,
        catalogUnavailable: unavailable, catalogMore: !!last.cursor })
      if (last.progressive && last.cursor && current()) return catalog(true, initial)
      if (!workspace) return
      if (desired) {
        const selected = rows.find(row => desired && same(row.target, desired))
        if (selected && selected.summary.coverage !== 'legacy') return select(selected.target, opening)
        if (!partial) return fail('EXPIRED')
        return
      }
      const candidates = rows.filter(active)
      if (initial && !state.target && !partial && candidates.length === 1) return select(candidates[0].target, opening)
      if (!state.target) state = { ...state, location: { ...state.location, view: 'catalog' } }
    })
  }

  function select(target: Target, initial?: import('../shared/contract').Live, job?: string) {
    if (timelineFocus && !same(target, timelineFocus.target)) timelineFocus = undefined
    desired = undefined
    if (state.target && same(target, state.target)) {
      if (listing()) leaveCatalog()
      else read()
      return
    }
    reset()
    const origin = state.location
    const stack = state.stack
    if (state.target && listing()) state = reduceMonitor(state, { type: 'back' })
    state = reduceMonitor(state, { type: 'context', host, workspace, target })
    if (production()) {
      state = { ...state, stack: [...stack, origin], location: { ...state.location, view: job ? 'agents' : 'process',
        job: job ?? null, search: '', attention: false } }
    } else if (origin.view === 'catalog') {
      state = { ...state, stack: [origin], location: { ...state.location, search: '', attention: false } }
    }
    update({ events: [], detail: null, error: null, partial: false, hint: undefined })
    if (initial && same(initial.target, target)) receive({ version: 1, ok: true, data: initial })
    else read()
  }

  function read() {
    const target = state.target
    if (!current() || !target || listing() || pending.has('read')) return
    void request('read', () => rpc.read({ version: 1, target, ...productionFields(target) }),
      live => receive({ version: 1, ok: true, data: live }))
  }

  function receive(reply: LiveReply, pushed = false) {
    if (!current() || listing()) return
    if (!reply.ok) return fail(reply.code)
    checkDeadlines()
    const live = reply.data
    if (!state.target || !same(live.target, state.target)) return fail('EXPIRED')
    const reconnect = !state.connected
    const wasDirect = direct(state)
    const old = state.latest?.frame.generation
    const generation = live.frame.generation
    const confirmed = confirmedGeneration(live.target)
    if (generation < confirmed) {
      if (old === undefined || old < confirmed) fail('UNSTABLE')
      return
    }
    const now = time()
    const next = reduceMonitor(state, { type: 'receive', epoch: state.epoch, value: live, now })
    if (next === state) return
    // Só o quadro reautorizado da mesma edição pode retomar o intervalo.
    const entry = visit?.readings.get(identity(live.target))
    if (entry) entry.confirmed = generation
    const seen = entry?.seen
    if (seen !== undefined && seen <= generation && next.seen === null) next.seen = seen
    const saved = old === undefined || (reconnect && !sequence) ? currentPosition() : undefined
    // A confirmação autoriza a ponta, mas só a página histórica libera o quadro.
    if (saved) {
      if (saved.through > generation) return fail('EXPIRED')
      sequence = { through: saved.through, prefix: saved.prefix, head: generation }
      state = { ...next, mode: 'replay', shown: null, playing: false }
    } else state = next
    if (pushed) {
      // Uma leitura iniciada antes desta publicação não pode sobrescrever
      // a linha nem restaurar um vínculo retirado na mesma geração.
      cancel('read')
      silent = false
    }
    if (direct(state)) {
      if (!wasDirect) releasePortfolio()
      if (pushed || !wasDirect) {
        clearTimeout(watchTimer)
        watchTimer = setTimeout(() => {
          if (!current() || !direct(state)) return
          silent = true
          retry(true)
          read()
        }, watchGrace)
      }
    } else if (wasDirect) {
      clearTimeout(watchTimer)
      silent = false
      resumePortfolio()
    }
    retry(fallback || silent)
    clearTimeout(liveTimer)
    liveDeadline = clock() + ttl
    liveTimer = setTimeout(expireLive, ttl)
    const changed = old !== generation
    const lostRelation = changed && pending.has('inspect') && state.mode === 'live'
    if (changed) cancel('navigate')
    const clearDetail = saved || (changed && state.mode === 'live')
    if (clearDetail) {
      cancel('detail')
      cancel('events')
      history = null
    }
    update({ now, awaitingConfirmation: false, ...(clearDetail ? { detail: null, partial: false, events: [] } : {}),
      error: lostRelation ? 'UNSTABLE' :
      !changed && snapshot.error === 'UNLINKED' ? snapshot.error : null })
    if (saved) return replay(saved.generation)
    if (!state.shown) return
    if ((changed || reconnect) && state.mode === 'live') loadView()
    if (old !== undefined && generation > old + 1 && (!wantsEvents() || state.mode !== 'live')) {
      const target = live.target
      void request('gap', () => rpc.events({ version: 1, target, after: old, through: generation }), page => {
        if (!same(page.target, target) || page.through !== generation) return fail('EXPIRED')
        if (state.mode !== 'live' || state.latest?.frame.generation !== generation || wantsEvents()) return
        const result = changes([...snapshot.events, ...page.events], 0, generation, page.coverage)
        update({ events: result.events, partial: !!page.cursor || result.partial })
      })
    }
  }

  // Os servidores antigos rejeitam campos extras. A carteira nova inclui as chaves mesmo sem valor.
  function productionFields(target: Target) {
    const row = snapshot.portfolio?.rows.find(r => same(r.target, target))
    return row && hasProductionFields(row) ? { production: true as const } : {}
  }

  // O replay traz somente o quadro v1. Consultar a ação manual ou o veto
  // ao parar em uma geração, sem buscar evidências a cada quadro animado.
  function historicalProduction() {
    return state.mode !== 'live' && !state.playing && !state.shown?.row &&
      state.target && productionFields(state.target).production
  }

  function wantsEvents() {
    const { detail, view } = state.location
    return detail || view === 'changes' || view === 'time' || view === 'impact'
  }

  function events(more = false) {
    const { target, shown, location: loc } = state
    if (!target || !shown || (more && pending.has('events'))) return
    if (more && !history?.cursor) {
      if (!historyMissing) return
      more = false
    }
    const through = shown.frame.generation
    const after = loc.view === 'changes' && !loc.detail && state.seen !== null && state.seen <= through
      ? state.seen : 0
    const query: HistoryInput = more && history ? history : {
      version: 1, target, after, through, ...productionFields(target),
      ...(loc.view === 'time' && !loc.detail ? { filters: loc.filters } : {}),
    }
    if (!more) {
      gaps = false
      history = null
      historyMissing = false
      update({ events: [], partial: true })
    }
    void request('events', () => rpc.events(query), page => {
      if (!same(page.target, target) || page.through !== through) return fail('EXPIRED')
      if (state.shown?.frame.generation !== through) return
      const list = more ? [...snapshot.events, ...page.events] : page.events
      const result = changes(list, query.after, through, page.coverage)
      historyMissing = false
      gaps ||= result.partial
      history = page.cursor ? { ...query, cursor: page.cursor } : null
      update({ events: result.events, partial: !!history || gaps })
    })
  }

  function detail(loc: Location, inspect = false) {
    const { target, shown } = state
    if (!target || !shown) return
    const { generation, slices, jobs, waves } = shown.frame
    const { window } = loc
    // O replay pode anteceder a seleção. Limitar só a consulta e manter a origem para a volta.
    const slice = loc.slice && slices.find(s => s.key === loc.slice)?.key
    const job = loc.job && jobs.find(j => j.key === loc.job && (!loc.slice || j.slice === loc.slice))?.key
    const includeWindow = window && (!('wave' in window) || waves.some(w => w.key === window.wave))
    cancel('detail')
    void request(inspect ? 'inspect' : 'detail', () => rpc.detail({
      version: 1, target, generation, ...(slice ? { slice } : {}), ...(job ? { job } : {}),
      ...(includeWindow ? { window } : {}),
      ...(loc.view === 'quality' || loc.view === 'time' || historicalProduction() ? productionFields(target) : {}),
    }), data => {
      if (state.shown?.frame.generation !== generation) return
      if (!same(data.live.target, target) || data.live.frame.generation !== generation) return fail('EXPIRED')
      // A troca de aba descarta tempos e provas, mas não a decisão do quadro fixo.
      if (state.mode !== 'live' && !state.shown.row && data.live.row) {
        state = { ...state, shown: { ...state.shown, row: data.live.row } }
      }
      if (inspect) {
        state = reduceMonitor(state, { type: 'move', patch: loc, push: true })
        events()
      }
      update({ detail: data, error: !inspect && snapshot.error === 'UNSTABLE' ? 'UNSTABLE' : null })
    })
  }

  function loadView() {
    const loc = state.location
    if (loc.detail || loc.compare || ['impact', 'time', 'balance'].includes(loc.view) || historicalProduction() ||
        (loc.view === 'quality' && state.target && productionFields(state.target).production)) detail(loc)
    if (wantsEvents()) events()
  }

  function navigate(row?: Row) {
    const target = row?.target ?? state.target
    const generation = row?.generation ?? state.shown?.frame.generation
    const job = row ? null : state.location.job
    const navigation = surface.navigation
    if (!host || !navigation || !target || !generation) return fail('UNLINKED')
    if (!row && (!job || !state.location.detail || state.mode !== 'live' ||
        freshness(state, time()) !== 'live' || !state.shown || !isOpen(state.shown.frame.summary) ||
        !linkedJob(state.shown, job, snapshot.portfolio, snapshot.catalogStale))) return fail('UNLINKED')
    void request('navigate', () => rpc.navigate({
      version: 1, target, generation, gesture: true, ...(job ? { job } : {}),
    }), destination => {
      const nav = surface.navigation
      if (!nav || surface.host.id !== host) return fail('UNLINKED')
      try {
        if (row) {
          const current = state.shown?.row ?? snapshot.rows.find(r => same(r.target, row.target))
          if (destination.kind !== 'workspace' || !current || !same(current.target, row.target) ||
              current.generation !== row.generation) return fail('UNLINKED')
          const { workspaceId } = destination
          if (!session.allowed(workspaceId)) return fail('DENIED')
          if (!session.deliver(workspaceId, target)) {
            update({ hint: 'No projeto de destino, abra a aba Fábrica.' })
          }
          nav.openWorkspace({ workspaceId, serverId: host })
        } else {
          if (destination.kind !== 'agent' || !job || state.location.job !== job || !state.location.detail ||
              state.shown?.frame.generation !== generation || state.mode !== 'live' ||
              !linkedJob(state.shown, job, snapshot.portfolio, snapshot.catalogStale) ||
              freshness(state, time()) !== 'live') return fail('UNLINKED')
          nav.openAgent({ agentId: destination.agentId, serverId: host })
        }
      } catch { fail('UNLINKED') }
    })
  }

  // O símbolo delimita a montagem. reset elimina suas páginas antes de cada
  // troca de época, seleção ou edição. A ordem de inserção é a ordem de uso.
  function cached(first: number) {
    for (const [page, token] of session.pages) {
      if (token === owner && page.first === first && page.through === sequence?.through &&
          page.prefix === sequence.prefix && state.target && same(page.target, state.target)) return page
    }
  }

  function replay(generation: number, position?: number, fromRecord = false) {
    const { latest, target, epoch } = state
    if (!latest || !target || freshness(state, time()) !== 'live') return
    const head = latest.frame.generation
    const through = sequence?.through ?? head
    if (generation < 1 || generation > through) {
      state = reduceMonitor(state, { type: 'stop' })
      return update()
    }
    const first = 1 + 50 * Math.floor((generation - 1) / 50)
    const saved = cached(first)
    const previous = state.shown?.frame.generation
    const cursor = previous === first - 1 && position === undefined ? cached(first - 50)?.cursor : null
    const prefix = sequence?.prefix
    cancel('navigate')
    cancel('detail')
    cancel('replay')

    function show(page: ReplayPage) {
      const frame = page.frames[generation - first]
      if (!frame || frame.generation !== generation) return fail('INVALID')
      session.pages.delete(page)
      session.pages.set(page, owner)
      if (session.pages.size > 8) {
        const oldest = session.pages.keys().next().value
        if (oldest) session.pages.delete(oldest)
      }
      sequence = { through, prefix: page.prefix, head }
      positions = positions.filter(p => !same(p.target, page.target))
      positions.push({ target: page.target, generation, through, prefix: page.prefix })
      state = reduceMonitor(state, {
        type: 'replay', epoch, value: { target: page.target, frame, checkedAt: page.checkedAt, estimate: null },
      })
      if (position !== undefined) {
        state = reduceMonitor(state, {
          type: 'move', push: fromRecord && (state.location.view !== 'time' || state.location.detail),
          patch: fromRecord
            ? { view: 'time', detail: false, scroll: 0, focus: 'time' }
            : { focus: 'point-' + generation + '.' + position },
        })
      }
      if (generation === through) state = reduceMonitor(state, { type: 'stop' })
      cancel('events')
      history = null
      historyMissing = wantsEvents()
      update({ detail: null, partial: page.coverage !== 'full' || historyMissing, error: null })
      // Manter a consulta de eventos sob o controle de “Carregar mais”.
      if (historicalProduction()) detail(state.location)
    }

    if (saved && sequence?.head === head) return show(saved)
    void request('replay', () => rpc.replay({
      version: 1, target, first, through, ...(cursor ? { cursor } : {}),
      ...(saved ? { prefix: saved.prefix } : {}),
    }), page => {
      if (freshness(state, time()) !== 'live') {
        state = reduceMonitor(state, { type: 'stop' })
        return
      }
      if (!same(target, page.target) || page.first !== first || page.through !== through ||
          (prefix && page.prefix !== prefix)) return fail('EXPIRED')
      if (page.reused && (!saved || cached(first) !== saved || saved.prefix !== page.prefix)) return fail('EXPIRED')
      if (state.latest?.frame.generation !== head) {
        // A ponta avançou durante a espera. Reconferir sem ampliar o corte.
        sequence = { through, prefix: page.prefix, head }
        return replay(generation, position, fromRecord)
      }
      if (page.reused && saved) {
        session.pages.delete(saved)
        show({ ...page, frames: saved.frames })
      } else show(page)
    })
  }

  function leaveCatalog() {
    reset()
    state = reduceMonitor(state, { type: 'back' })
    if (listing()) state = { ...state, location: initialState(host, workspace).location }
    state = reduceMonitor(state, { type: 'resume' })
    update({ events: [], detail: null, partial: false, error: null })
    read()
  }

  function move(action: Extract<Intent, { type: 'move' }> | { type: 'back' }) {
    const origin = state
    const before = state.location
    const wasListing = listing()
    cancel('navigate')
    if (production() && (wasListing || (action.type === 'move' && action.patch.view === 'catalog') ||
        (action.type === 'back' && state.stack.at(-1)?.view === 'catalog'))) {
      if (!wasListing) {
        reset()
        const clean = reduceMonitor(reduceMonitor(state, { type: 'disconnect' }), { type: 'context', host, workspace, target: null })
        state = { ...clean, location: { ...before, returnTarget: origin.target ?? undefined }, stack: origin.stack,
          origins: clean.origins?.filter(o => !origin.target || !same(o.target, origin.target)) }
      }
      state = reduceMonitor(state, action)
      if (direct(origin) && listing()) resumePortfolio()
      const target = state.location.returnTarget
      if (target && state.location.view !== 'catalog') {
        if (!snapshot.rows.some(r => same(r.target, target))) return fail('EXPIRED')
        state = { ...state, target, epoch: state.epoch + 1 }
        read()
      }
      update({ events: [], detail: null, partial: false, error: null })
      return
    }
    if (wasListing && action.type === 'back' && state.target) return leaveCatalog()
    state = reduceMonitor(state, action)
    const loc = state.location
    if (listing()) {
      if (!wasListing) {
        reset()
        // Abrir Demandas desliga o canal sem marcar a ponta como vista.
        const detached = reduceMonitor(origin, { type: 'disconnect' })
        const clean = reduceMonitor(detached, { type: 'context', host, workspace, target: null })
        state = { ...clean, target: state.target, location: loc, stack: state.stack }
        update({ ...emptyCatalog, detail: null, events: [], partial: false })
        catalog()
      } else update()
      return
    }
    if (action.type === 'back' || loc.view !== before.view || loc.detail !== before.detail ||
        loc.compare !== before.compare || loc.window !== before.window || (action.type === 'move' && action.patch.view !== undefined)) {
      cancel('detail')
      cancel('events')
      // Sem quadro, a restauração pertence à demanda e independe da aba.
      if (state.shown) cancel('replay')
      history = null
      update({ detail: null, events: [], partial: false, error: null })
      loadView()
    } else if (loc.filters !== before.filters && loc.view === 'time') events()
    update()
  }

  // O registro é uma consulta pontual. A origem, inclusive janela e rolagem, permanece montada.
  function openRecord(point: Point) {
    const { target, shown } = state
    if (!target || !shown || point.generation > shown.frame.generation) return
    cancel('replay')
    state = reduceMonitor(state, { type: 'stop' })
    const through = point.generation
    void request<Fact>('record', async valid => {
      const cursors = new Set<string>()
      let cursor: HistoryInput['cursor']
      while (valid()) {
        const page = await rpc.events({ version: 1, target, after: through - 1, through,
          ...productionFields(target), ...(cursor ? { cursor } : {}) })
        if (!page.ok) return page
        if (!same(page.data.target, target) || page.data.through !== through) break
        const fact = page.data.events.find(f => f.point.generation === through && f.point.position === point.position)
        if (fact) return { version: 1, ok: true, data: fact }
        if (!page.data.cursor || cursors.has(page.data.cursor)) break
        cursor = page.data.cursor
        cursors.add(cursor)
      }
      return { version: 1, ok: false, code: 'UNLINKED' }
    }, record => update({ record, error: null }))
  }

  // Só aprofundar o recorte solicitado. Uma consulta por vez, cancelável
  // quando a pessoa muda de recorte, sem carregar o histórico do host inteiro.
  function sample(ids: string[]) {
    if (!snapshot.portfolio || state.location.desk?.section !== 'metrics' || snapshot.catalogStale) return
    const selected = new Set(ids)
    const requested = snapshot.portfolio.rows.filter(r => selected.has(identity(r.target)) && r.summary.coverage !== 'legacy')
    void request<Measure[]>('sample', async valid => {
      const result: Measure[] = []
      for (const { target, generation } of requested) {
        if (!valid()) break
        const reply = await rpc.detail({ version: 1, target, generation })
        if (!reply.ok) return reply
        if (!same(target, reply.data.live.target) || generation !== reply.data.live.frame.generation) {
          return { version: 1, ok: false, code: 'EXPIRED' }
        }
        result.push(measure(reply.data))
      }
      return { version: 1, ok: true, data: result }
    }, result => {
      const generations = new Map(snapshot.rows.map(r => [identity(r.target), r.generation]))
      const current = result.filter(m => generations.get(m.id) === m.generation)
      update({ measures: [...(snapshot.measures ?? []).filter(m => !selected.has(m.id)), ...current],
        hint: current.length < result.length ? 'A amostra mudou durante a leitura. Confira as exclusões.' : undefined })
    })
  }

  function dispatch(action: Intent) {
    if (!current() || snapshot.rescan) return
    timelineFocus = undefined
    checkDeadlines()
    openingProjects = false
    cancel('record')
    const fromRecord = !!snapshot.record
    if (fromRecord) {
      update({ record: undefined })
      if (action.type === 'back') return
    }
    if (!state.shown && state.mode === 'replay' &&
        ['inspect', 'jump', 'now', 'pause', 'stop'].includes(action.type)) return
    switch (action.type) {
      case 'sample': return sample(action.ids)
      case 'all':
        openingProjects = true
        try {
          surface.openScreen({ screenId: 'projetos' })
        } catch {
          openingProjects = false
          fail('UNLINKED')
        }
        return
      case 'choose': {
        const row = snapshot.rows.find(r => same(r.target, action.target))
        if (!row || row.summary.coverage === 'legacy') return
        // A escolha tem precedência sobre o lote em trânsito. Mesmo antes
        // do fim da consulta inicial, a origem explícita é a lista visível.
        cancel('catalog')
        if (!workspace && !production()) return navigate(row)
        if (!state.target) state = { ...state, location: { ...state.location, view: 'catalog' } }
        if (action.job) {
          const confirmed = snapshot.portfolio?.rows.find(r => same(r.target, action.target))
          if (!confirmed || !isOpen(confirmed.summary) || confirmed.generation !== action.generation ||
              !confirmed.jobs.some(j => j.key === action.job && j.state === 'active' && j.started)) {
            return update({ hint: 'Execução alterada. Confira a lista atualizada.' })
          }
        }
        return select(row.target, undefined, action.job)
      }
      case 'openAgent': return navigate()
      case 'workspace': {
        const row = state.shown?.row ?? snapshot.rows.find(r => state.target && same(state.target, r.target))
        if (row && state.mode === 'live' && row.generation === state.shown?.frame.generation) navigate(row)
        else fail('UNLINKED')
        return
      }
      case 'refresh':
        update({ error: null, hint: undefined })
        if (listing()) return catalog(false, !state.target)
        read()
        if (state.shown && state.connected) loadView()
        return
      case 'more': return listing() ? catalog(true) : events(true)
      case 'move':
        if (action.patch.desk || action.patch.search !== undefined) cancel('sample')
        return move(action)
      case 'back':
        cancel('sample')
        return move({ type: 'back' })
      case 'inspect':
        cancel('navigate')
        cancel('replay')
        return detail({ ...state.location, job: action.job, slice: action.slice, detail: true }, true)
      case 'jump': return action.record ? openRecord(action.point) : replay(action.point.generation, action.point.position, fromRecord)
      case 'previous':
      case 'next':
        if (state.shown) replay(state.shown.frame.generation + (action.type === 'next' ? 1 : -1))
        return
      case 'now':
        cancel('events')
        cancel('detail')
        cancel('navigate')
        discardReplay()
        positions = positions.filter(p => !state.target || !same(p.target, state.target))
        state = reduceMonitor(state, action)
        update({ detail: null, events: [], partial: false })
        loadView()
        return
      case 'seen':
        if (snapshot.partial || snapshot.error || snapshot.busy || state.location.view !== 'changes' ||
            freshness(state, time()) !== 'live') return
        break
      case 'pause':
        if (state.target && state.shown && state.latest && state.mode === 'live') {
          positions = positions.filter(p => !state.target || !same(p.target, state.target))
          positions.push({ target: state.target, generation: state.shown.frame.generation,
            through: state.latest.frame.generation })
        }
        cancel('replay')
        cancel('navigate')
        break
      case 'stop':
        cancel('replay')
        cancel('navigate')
        break
      case 'play':
        if (sequence && state.shown && state.shown.frame.generation >= sequence.through) return
        break
      case 'rate': break
      default: return // Eventos de transporte não são gestos da interface.
    }
    state = reduceMonitor(state, action)
    if (action.type === 'seen') rememberReading()
    update()
    if ((action.type === 'pause' || action.type === 'stop') && historicalProduction() &&
        !snapshot.detail?.live.row && !pending.has('detail')) detail(state.location)
  }

  function hide(interrupted = false) {
    session.observers.delete(checkWorkspace)
    session.deactivate(slot)
    if (!visible) return
    // O Android não informa o último foco do TalkBack. Ao retomar um corte
    // pausado, use o controle estável do Histórico, após reconfirmar o quadro.
    timelineFocus = Platform.OS === 'android' && (interrupted || AppState.currentState === 'background') &&
      state.mode !== 'live' && !state.playing && state.shown && !snapshot.record &&
      state.location.view === 'time' && !state.location.detail ? currentPosition() : undefined
    const scroll = offsets.get(state.location)
    if (scroll !== undefined && scroll !== state.location.scroll)
      state = reduceMonitor(state, { type: 'move', patch: { scroll }, push: false })
    visible = false
    releasePortfolio()
    const readingRecord = !!snapshot.record
    reset()
    // A visita ao catálogo não consome novidades. Suspender o aplicativo ainda marca a leitura.
    if (readingRecord || (openingProjects && AppState.currentState === 'active') || freshness(state, time()) === 'stale' ||
        (state.location.view === 'changes' && snapshot.partial))
      state = reduceMonitor(state, { type: 'disconnect' })
    openingProjects = false
    state = reduceMonitor(state, { type: 'suspend' })
    rememberReading()
    const selected = listing() ? null : state.target
    const clean = reduceMonitor(state, { type: 'context', host, workspace, target: null })
    if (listing()) {
      clean.location = state.location
      if (production()) clean.stack = state.stack
    }
    if (session.current(host) && (interrupted || session.allowed(workspace))) {
      const origin = { state: clean, selected: desired ?? selected, positions, visit }
      if (interrupted) {
        if (origin.selected || visit) session.saved.set(slot, positionOnly(origin, origin.selected, true))
      } else session.saved.set(slot, origin)
    }
    positions = []
    visit = undefined
    desired = undefined
    state = { ...initialState(host, workspace), epoch: clean.epoch, suspended: true }
    update({ ...emptyCatalog, detail: null, events: [], partial: false, error: null, hint: undefined })
  }

  function reveal() {
    legacy = false
    session.enter(host)
    session.observers.add(checkWorkspace)
    if (workspace && session.waitingForProjects()) return
    visible = true
    if (!session.allowed(workspace)) return revoke('DENIED')
    if (!current()) return
    session.activate(slot)
    const key = session.saved.has(slot) ? slot : workspace
    const saved = session.saved.get(key)
    session.saved.delete(key)
    if (saved) {
      state = saved.state
      positions = saved.positions
      visit = saved.visit
    } else state = reduceMonitor(state, { type: 'resume' })
    desired = session.take(workspace) ?? saved?.selected ?? undefined
    update()
    catalog(false, state.location.view !== 'catalog')
  }

  return {
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => { listeners.delete(fn) }
    },
    get: () => snapshot,
    observePortfolio() {
      interested = true
      return () => { interested = false; releasePortfolio() }
    },
    bind(props: Surface, queries: Queries) { surface = props; rpc = queries },
    reveal, hide, dispatch, portfolioPage, fallbackPortfolio,
    rememberScroll(location: State['location'], y: number) {
      if (visible && location === state.location) offsets.set(location, y)
    },
    handlesBack: () => current() && !snapshot.rescan && session.handlesBack(slot),
    interact(action: Intent) {
      if (!current() || snapshot.rescan) return
      session.activate(slot)
      dispatch(action)
    },
    detach() {
      // Só uma desmontagem real oferece a posição a uma nova montagem.
      hide()
      const origin = session.saved.get(slot)
      session.saved.delete(slot)
      if (origin && session.current(host) && session.allowed(workspace)) session.saved.set(workspace, origin)
    },
    retarget() {
      if (!current()) return
      const target = session.take(workspace)
      if (!target) return
      timelineFocus = undefined
      releasePortfolio()
      reset()
      desired = target
      state = reduceMonitor(state, { type: 'context', host, workspace, target: null })
      update({ ...emptyCatalog, detail: null, events: [], partial: false, error: null })
      catalog()
    },
    status(epoch: number, status: 'live' | 'connecting' | 'closed' | 'error') {
      if (!current() || epoch !== state.epoch || listing()) return
      fallback = status === 'closed' || status === 'error'
      if (fallback) {
        discardReplay()
        state = reduceMonitor(state, { type: 'disconnect' })
        retry(true)
      }
      // O canal pode continuar ativo enquanto a leitura perdeu a confirmação.
      watchLive = status === 'live'
      if (fallback || (!watchLive && snapshot.awaitingConfirmation)) update({ awaitingConfirmation: false })
      if (watchLive) {
        if (state.connected) retry(silent)
        else if (state.latest) read()
      }
    },
    push(epoch: number, reply: LiveReply) {
      if (epoch === state.epoch && (!fallback || !reply.ok)) receive(reply, true)
    },
  }
}

type Controller = ReturnType<typeof controller>

function PortfolioChannel({ control, workspace }: { control: Controller, workspace: string | null }) {
  const input = useMemo(() => workspace
    ? { version: 1 as const, filter: 'workspace' as const, workspaceId: workspace }
    : { version: 1 as const, filter: 'all' as const }, [workspace])
  // A instância do controlador sobrevive à suspensão. O receptor, porém,
  // pertence a esta montagem e não pode alimentar a assinatura seguinte.
  const attached = useRef(false)
  useLayoutEffect(() => {
    attached.current = true
    return () => { attached.current = false }
  }, [])
  const receive = useMemo(() => (value: PortfolioReply) => {
    if (attached.current) control.portfolioPage(value)
  }, [control])
  const { status } = useSubscription(monitorPortfolioWatch, input, receive)
  useEffect(() => {
    if (status === 'error' || status === 'closed') control.fallbackPortfolio()
  }, [status, control])
  return null
}
type WatchProps = { control: Controller, target: Target, epoch: number, production: boolean }

function Watch({ control, target, epoch, production }: WatchProps) {
  const input = useMemo(() => ({ version: 1 as const, target, ...(production && { production: true as const }) }),
    [target, production])
  const receive = useMemo(() => (reply: LiveReply) => control.push(epoch, reply), [control, epoch])
  const { status } = useSubscription(monitorWatch, input, receive)
  useStatus(control, epoch, status)
  return null
}

function useStatus(control: Controller, epoch: number, status: 'connecting' | 'live' | 'closed' | 'error') {
  useEffect(() => {
    control.status(epoch, status)
  }, [control, epoch, status])
}

function Poll({ control, epoch }: WatchProps) {
  useStatus(control, epoch, 'closed')
  return null
}

function useForeground() {
  const [active, setActive] = useState(() => AppState.currentState === 'active')
  useEffect(() => {
    const events = AppState.addEventListener('change', value => setActive(value === 'active'))
    setActive(AppState.currentState === 'active')
    return () => events.remove()
  }, [])
  return active
}

type Props = Surface & { session?: Session }

export function Monitor(props: Props) {
  const session = useMemo(() => props.session ?? createSession(), [props.session])
  const foreground = useForeground()
  if ('workspaceId' in props && valid(props.workspaceId)) {
    return <Panel panel={props} foreground={foreground} session={session} />
  }
  return <Content surface={props} visible={foreground} session={session} />
}

function Panel({ panel, foreground, session }: {
  panel: PluginWorkspacePanelProps, foreground: boolean, session: Session
}) {
  const shown = useWorkspaceLayout(panel.workspaceId, layout =>
    layout.focusedTabId === panel.tab.id || layout.panes.some(p => p.activeTabId === panel.tab.id))
  return <Content surface={panel} visible={foreground && shown} session={session} />
}

function Content({ surface, visible, session }: { surface: Surface, visible: boolean, session: Session }) {
  const workspace = 'workspaceId' in surface ? surface.workspaceId : null
  const revision = 'revision' in surface ? surface.revision : 0
  const host = valid(surface.host.id) && (workspace === null || valid(workspace)) ? surface.host.id : null
  const control = useMemo(() => controller(host, workspace, session), [host, workspace, session])
  // O app pode voltar ao primeiro plano antes de o Android devolver o
  // foco à janela. Só o anúncio ao leitor precisa aguardar essa devolução.
  const [windowFocused, setWindowFocused] = useState(true)
  useEffect(() => {
    if (Platform.OS !== 'android') return
    const blur = AppState.addEventListener('blur', () => setWindowFocused(false))
    const focus = AppState.addEventListener('focus', () => setWindowFocused(true))
    return () => { blur.remove(); focus.remove() }
  }, [])
  const queries = useQueries()
  const { hint, rescan, ...view } = useSyncExternalStore(control.subscribe, control.get, control.get)
  const { state } = view
  const { epoch, target, playing, rate, shown } = state
  const watching = visible && host && target && !state.suspended && state.location.view !== 'catalog'
  const { location } = state
  const beforeAttempt = watching && state.connected && state.mode === 'replay' && !playing && !view.record &&
    location.view === 'time' && !location.detail && location.job && shown &&
    !shown.frame.jobs.some(j => j.key === location.job) ? shown.row : undefined
  const running = beforeAttempt?.tasks.filter(t => t.state === 'running') ?? []
  const Channel = typeof useSubscription === 'function' ? Watch : Poll
  useLayoutEffect(() => { control.bind(surface, queries) })
  useLayoutEffect(() => {
    if (!visible) return
    control.reveal()
    return control.hide
  }, [control, visible])
  useLayoutEffect(() => control.detach, [control])
  useLayoutEffect(() => { control.retarget() }, [control, revision])
  useEffect(() => {
    if (!watching || !playing || !shown || view.busy) return
    const timer = setTimeout(() => control.dispatch({ type: 'next' }), 1000 / rate)
    return () => clearTimeout(timer)
  }, [control, watching, playing, shown, rate, view.busy])
  return <>
    {visible && host && !direct(state) && (rescan || (view.portfolio && !view.portfolio.cursor)) && typeof useSubscription === 'function' &&
      <PortfolioChannel control={control} workspace={workspace} />}
    {watching && target && <Channel key={epoch} control={control} target={target} epoch={epoch}
      production={!!view.portfolio?.rows.some(r => same(r.target, target) && hasProductionFields(r))} />}
    {hint && <Text accessibilityRole="alert" style={{ color: surface.theme.colors.foreground }}>{hint}</Text>}
    {beforeAttempt && <Text style={{ color: surface.theme.colors.foreground, paddingHorizontal: 12, paddingVertical: 6 }}>
      {location.job} não consta na geração {beforeAttempt.generation}.
      {running.length > 0 && ' Em execução na demanda nesse corte · ' + running[0].title +
        (running.length > 1 ? ' e mais ' + (running.length - 1) : '')}
    </Text>}
    <Views {...view} rememberScroll={control.rememberScroll} handlesBack={control.handlesBack} restoreTimelineFocus={windowFocused ? view.restoreTimelineFocus : undefined}
      observePortfolio={control.observePortfolio} events={state.mode === 'replay' && shown
      ? view.events.filter(event => event.point.generation <= shown.frame.generation) : view.events} now={Math.max(view.now, clock())} theme={surface.theme} compact={surface.layout.compact}
      dispatch={action => {
        if (action.type === 'back' || action.type === 'seen') {
          // Uma mesma árvore pode entregar a ativação do botão mais de uma vez.
          const current = control.get()
          if (current.state.stack !== state.stack || current.state.epoch !== state.epoch ||
              current.state.location.view !== location.view || current.state.location.detail !== location.detail ||
              current.record !== view.record) return
          // Uma ativação tardia não confirma a geração seguinte.
          if (action.type === 'seen' && current.state.shown?.frame.generation !== shown?.frame.generation) return
        }
        control.interact(action)
      }} />
  </>
}

type BadgeProps = PluginWorkspaceRowBadgeItemProps & { session?: Session }

export function Badge(props: BadgeProps) {
  const activeApp = useForeground()
  const { workspaceId, host, session } = props
  if (!activeApp || !valid(host.id) || !valid(workspaceId)) return null
  return <Status key={JSON.stringify([host.id, workspaceId])} workspace={workspaceId} session={session} />
}

function Status({ workspace, session }: { workspace: string, session?: Session }) {
  const portfolio = useRpc(monitorPortfolio)
  const catalog = useRpc(monitorCatalog)
  const [row, setRow] = useState<Row | null>(null)
  useEffect(() => {
    let closed = false
    let timer: ReturnType<typeof setTimeout> | undefined
    function clear() {
      closed = true
      clearTimeout(timer)
      setRow(null)
    }
    if (session && !session.allowed(workspace)) return
    function checkWorkspace() {
      if (session && !session.allowed(workspace)) clear()
    }
    session?.observers.add(checkWorkspace)
    session?.clearBadges.add(clear)
    timer = setTimeout(clear, ttl)
    const current = () => !closed && (!session || session.allowed(workspace))
    async function loadBadge() {
      const latest = await portfolio({ version: 1, workspaceId: workspace, filter: 'workspace' })
      if (!current()) return
      const reply = !latest.ok && latest.code === 'INCOMPATIBLE'
        ? await catalog({ version: 1, workspaceId: workspace, filter: 'all' })
        : latest
      if (!current() || !reply.ok || reply.data.partial || reply.data.cursor || reply.data.unavailable) return
      const rows = latest.ok ? currentEditions(latest.data, false).rows : reply.data.rows
      const candidates = rows.filter(active)
      if (candidates.length !== 1 || candidates[0].summary.coverage !== 'full') return
      clearTimeout(timer)
      setRow(candidates[0])
      timer = setTimeout(clear, ttl)
    }
    void loadBadge().catch(clear)
    return () => {
      closed = true
      session?.observers.delete(checkWorkspace)
      session?.clearBadges.delete(clear)
      clearTimeout(timer)
    }
  }, [portfolio, catalog, workspace, session])
  if (!row) return null
  const group = row.summary.group
  if (group === 'decision') return <WorkspaceRowBadge icon="Clock" tone="warning" label="Decisão" />
  if (group === 'blocked') return <WorkspaceRowBadge icon="Ban" tone="danger" label="Bloqueio" />
  if (group === 'normal') return <WorkspaceRowBadge icon="Activity" tone="info" label="Em andamento" />
  return null
}
