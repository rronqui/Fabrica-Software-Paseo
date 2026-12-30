import { createHmac } from 'node:crypto'
import { realpathSync, statSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { PluginHandlerContext, PluginSubscriptionContext } from '@getpaseo/plugin/server'
import type { ZodType } from 'zod'
import type { Cut, Stamp } from './reader.js'
import {
  CatalogInputSchema, CatalogSchema, CodeSchema, DestinationSchema, DetailInputSchema, DetailSchema,
  HistoryInputSchema, LiveSchema, NavigateInputSchema, PageSchema, ReadInputSchema, ReplayInputSchema,
  ReplayPageSchema, RowSchema, isOpen,
  PortfolioInputSchema, PortfolioWatchInputSchema, PortfolioSchema, ProductionRowSchema, ResolveInputSchema, ResolvedSchema,
  type PortfolioInput, type Portfolio, type ProductionRow, type ResolveInput, type Resolved,
  type Catalog, type CatalogInput, type Code, type Destination, type Detail, type DetailInput,
  type HistoryInput, type Live, type NavigateInput, type Page, type ReadInput, type ReplayInput,
  type ReplayPage, type Reply, type Row, type Target,
} from '../shared/contract'

type Context = PluginHandlerContext
type Channel = PluginSubscriptionContext<Reply<Live>>
type Close = () => void
type Method<I, D> = (input: I, context: Context) => Promise<Reply<D>>
export type Deps = {
  reader: typeof import('./reader.js')
  now: () => number
  token: () => string
  watch: (directory: string, notify: Close, runs?: boolean) => Close
  schedule: (ms: number, task: Close) => Close
}
export type Service = {
  portfolio: Method<PortfolioInput, Portfolio>
  subscribePortfolio: (input: PortfolioInput, context: PluginSubscriptionContext<Reply<Portfolio>>) => Promise<Close>
  resolve: Method<ResolveInput, Resolved>
  catalog: Method<CatalogInput, Catalog>
  read: Method<ReadInput, Live>
  detail: Method<DetailInput, Detail>
  events: Method<HistoryInput, Page>
  replay: Method<ReplayInput, ReplayPage>
  navigate: Method<NavigateInput, Destination>
  subscribe: (input: ReadInput, context: Channel) => Promise<Close>
  dispose: Close
}

type Sign = (domain: string, ...parts: (string | number | null)[]) => string
type Project = { project: string, root: string, id: string, name: string }
type Access = { projects: Project[], sign: Sign, unavailable: Set<string> }
type Source = { project: Project, id: string, ids?: string[], stamp: Stamp }
type Selection = Source & { access: Access, target: Target, cut: Cut, alias: string }
type Predecessor = { id: string, stamp: Stamp, target: Target }
type RowGrant = Map<string, string | undefined>
type Cache = { stamp: Stamp, live: Live, samples: string | null, grant?: RowGrant, directId?: string }
type Observation = {
  cached?: Cache
  recovering: boolean
  watch: (stamp: Stamp) => void
  closed: () => boolean
}

function fail(code: Code): never {
  throw Object.assign(new Error(code), { code })
}

function failure(error: unknown): Reply<never> {
  const code = CodeSchema.safeParse(error && typeof error === 'object' && 'code' in error ? error.code : null)
  return { version: 1, ok: false, code: code.success ? code.data : 'UNAVAILABLE' }
}

function checked<T>(schema: ZodType<T>, value: unknown, code: Code = 'INVALID'): T {
  const result = schema.safeParse(value)
  if (!result.success) fail(code)
  return result.data
}

function validId(id: unknown): id is string {
  return typeof id === 'string' && !!id.trim() && id.length <= 512 &&
    !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(id)
}

function scope(context: Context) {
  const account = 'account' in context ? context.account : null
  const origin = 'origin' in context ? context.origin : null
  const id = account == null ? null : typeof account === 'object' && 'id' in account ? account.id : undefined
  const session = origin == null ? null :
    typeof origin === 'object' && 'sessionId' in origin ? origin.sessionId : undefined
  if (account != null && !validId(id)) fail('DENIED')
  if (origin != null && !validId(session)) fail('DENIED')
  return { id: id ?? null, session: session ?? null }
}

function physical(directory: string) {
  if (!isAbsolute(directory)) fail('INCOMPATIBLE')
  const root = realpathSync(directory)
  const stat = statSync(root, { bigint: true })
  if (!stat.isDirectory() || !stat.ino) fail('DENIED')
  return { root, device: String(stat.dev), inode: String(stat.ino) }
}

function projectName(value: unknown) {
  if (!validId(value) || value.length > 160 || /[\\/]|^[a-z]:|^\.\.?$/i.test(value.trim())) return 'Projeto'
  return value.trim()
}

// Não usar o ordinal da lista de runs, que muda com novas publicações.
function aliasOf(target: Target) {
  return 'D' + (Buffer.from(target.edition, 'base64url').readUInt32BE() + 1)
}

function sameStamp(a: Stamp, b: Stamp | null) {
  return b !== null && a.directory === b.directory && a.identity === b.identity &&
    a.generation === b.generation && a.tip === b.tip
}

function binding(sign: Sign, project: string, id: string, cut: Cut, stamp: Stamp): Target {
  const run = sign('run', project, id)
  if (stamp.generation !== cut.snapshot.version) fail('UNSTABLE')
  if (cut.coverage === 'legacy') return { project, run, edition: sign('legacy', run, stamp.tip) }
  if (!cut.edition) fail('INVALID')
  return { project, run, edition: sign('edition', run, stamp.identity, cut.edition) }
}

function prefixOf({ access, target, cut }: Selection, through: number) {
  const frame = cut.frames[through - 1]
  if (!frame) fail('MISSING')
  if (frame.version !== through || !frame.value.integrity) fail('INVALID')
  return access.sign('prefix', target.project, target.run, target.edition, through, frame.value.integrity)
}

// O leitor já limita as retentativas por instabilidade. A fila limita também
// cortes em memória durante a segunda consulta assíncrona ao Paseo.
export function createMonitorService(deps: Deps): Service {
  const { reader } = deps
  let key = deps.token()
  const active = new Set<Close>()
  const summaries = new Map<string, { stamp: Stamp, row: ProductionRow, prior?: Predecessor }>()
  const waiting: Close[] = []
  let slots = 4
  const checkedAt = () => new Date(deps.now()).toISOString()
  const minute = () => Math.floor(deps.now() / 60000)

  async function run<T>(schema: ZodType<T>, action: () => Promise<T>): Promise<Reply<T>> {
    if (slots) slots--
    else await new Promise<void>(resolve => waiting.push(resolve))
    try {
      if (!key) fail('DENIED')
      const data = await action()
      if (!key) fail('DENIED')
      return { version: 1, ok: true, data: checked(schema, data) }
    } catch (error) {
      const reply = failure(error)
      if (!reply.ok && reply.code === 'DENIED') summaries.clear()
      return reply
    } finally {
      const next = waiting.shift()
      if (next) next()
      else slots++
    }
  }

  async function authorize(context: Context, selector?: string): Promise<Access> {
    const api = context.paseo?.workspaces
    if (!api?.list || !api.ref || !key) fail('INCOMPATIBLE')
    const { id, session } = scope(context)
    const sign: Sign = (domain, ...parts) => {
      if (!key) fail('DENIED')
      return createHmac('sha256', key)
        .update(JSON.stringify([1, domain, id, session, ...parts]), 'utf8').digest('base64url')
    }

    const entries = new Map<string, string>()
    const seen = new Set<string>()
    let page = await api.list()
    for (;;) {
      if (!Array.isArray(page?.entries) || typeof page.pageInfo?.hasMore !== 'boolean') fail('INCOMPATIBLE')
      for (const ws of page.entries) {
        if (!validId(ws?.id) || entries.has(ws.id)) fail('DENIED')
        if (!ws.workspaceDirectory || !isAbsolute(ws.workspaceDirectory)) fail('INCOMPATIBLE')
        entries.set(ws.id, ws.workspaceDirectory)
      }
      if (!page.pageInfo.hasMore) break
      const cursor = page.pageInfo.nextCursor
      if (typeof cursor !== 'string' || !cursor.trim() || seen.has(cursor) || !page.entries.length) fail('INCOMPATIBLE')
      seen.add(cursor)
      page = await api.list({ page: { limit: 20, cursor } })
    }

    const projects: Project[] = []
    const unavailable = new Set<string>()
    for (const [workspaceId, directory] of entries) {
      if (!key) fail('DENIED')
      if (selector !== undefined && selector !== workspaceId) continue
      try {
        const ws = await api.ref(workspaceId).refresh()
        if (!ws || ws.id !== workspaceId || ws.workspaceDirectory !== directory) {
          unavailable.add(workspaceId)
          continue
        }
        const { root, device, inode } = physical(directory)
        projects.push({
          project: sign('project', root, device, inode), root, id: ws.id,
          name: projectName(ws.projectDisplayName),
        })
      } catch {
        // Contar só a falha de confirmação da origem listada, nunca seus dados.
        unavailable.add(workspaceId)
      }
    }
    if (selector !== undefined && !projects.length) fail('DENIED')
    const current = scope(context)
    if (!key || current.id !== id || current.session !== session) fail('DENIED')
    projects.sort((a, b) => a.project < b.project ? -1 : a.project > b.project ? 1 : 0)
    return { projects, sign, unavailable }
  }

  function assertRoot(project: Project, sign: Sign) {
    const { root, device, inode } = physical(project.root)
    if (sign('project', root, device, inode) !== project.project) fail('DENIED')
  }

  function resolve(access: Access, target: Target, directId?: string): Source {
    const project = access.projects.find(p => p.project === target.project)
    if (!project) fail('DENIED')
    assertRoot(project, access.sign)
    // Só a própria assinatura pode reaproveitar o ID já resolvido. Revalidar
    // o vínculo com o chamador e a publicação física mesmo sem notificação.
    const ids = directId === undefined ? reader.listRunIds(project.root) : [directId]
    const matches = ids.filter(id => access.sign('run', project.project, id) === target.run)
    if (matches.length !== 1) fail('DENIED')
    const id = matches[0]
    const stamp = reader.monitorStamp(project.root, id)
    if (!stamp) fail('MISSING')
    return { project, ids: directId === undefined ? ids : undefined, id, stamp }
  }

  // O mesmo prefixo pode exigir várias passagens pela primeira cadeia.
  // Variar o cursor sem revelar progresso interno nem guardar sessões.
  function cursorFor(sign: Sign, prefix: string, at: number, nonce: string) {
    return nonce + sign('after', prefix, at, nonce).slice(0, 43 - nonce.length)
  }

  // O cursor vincula todo o prefixo ao chamador, à consulta e às publicações.
  // Só a continuação reaproveita linhas já verificadas pelo mesmo cliente.
  function *entries(access: Access, input: CatalogInput | PortfolioInput, domain = 'catalog') {
    const seen = new Set<string>()
    const { sign } = access
    const now = minute()
    let prefix = sign(domain, input.workspaceId ?? null, input.filter)
    if (domain === 'portfolio') {
      for (const p of access.projects) prefix = sign('workspace', prefix, p.project, p.id)
    }
    for (const id of [...access.unavailable].sort()) prefix = sign('unavailable', prefix, id)
    const portfolio = domain === 'portfolio'
    const nonce = input.cursor?.slice(0, portfolio ? 16 : 8) ?? ''
    if (portfolio && nonce) {
      const elapsed = deps.now() - Buffer.from(nonce, 'base64url').readUIntBE(0, 6)
      if (elapsed < 0 || elapsed >= 15000) fail('EXPIRED')
    }
    const matches = (value: string) => (portfolio ? [0] : [now, now - 1]).some(t =>
      cursorFor(sign, value, t, nonce) === input.cursor)
    let seeking = !!input.cursor && !matches(prefix)
    for (const p of access.projects) {
      if (seen.has(p.project)) continue
      seen.add(p.project)
      assertRoot(p, sign)
      let ids: string[] = []
      let failed = false
      try { ids = reader.listRunIds(p.root) }
      catch { failed = true }
      // Mesmo um projeto vazio ou ilegível ocupa uma posição na paginação.
      for (const id of ids.length ? ids : [null]) {
        let stamp: Stamp | null = null
        if (id) {
          try { stamp = reader.monitorStamp(p.root, id) }
          catch { /* Publicação indisponível */ }
        }
        const key = sign('entry', p.project, id, Number(failed))
        const before = prefix
        prefix = sign('prefix-catalog', prefix, key, p.name, stamp?.directory ?? null,
          stamp?.identity ?? null, stamp?.generation ?? null, stamp?.tip ?? null)
        if (seeking) {
          seeking = !matches(prefix)
          continue
        }
        yield { p, key, id, failed, stamp, prefix, before, single: ids.length === 1 }
      }
    }
    if (seeking) fail('EXPIRED')
  }

  // Uma origem recuperada só na segunda consulta ainda não teve seu corte lido.
  function reconcileUnavailable(initial: Access, final: Access) {
    for (const id of initial.unavailable) final.unavailable.add(id)
    final.projects = final.projects.filter(p => !final.unavailable.has(p.id))
  }

  const catalog: Service['catalog'] = (input, context) => run(CatalogSchema, async () => {
    const query = checked(CatalogInputSchema, input, 'INCOMPATIBLE')
    const initial = await authorize(context, query.workspaceId)
    const results = new Map<string, { stamp: Stamp | null, row?: Row, failed: boolean }>()
    const projects = new Set<string>()
    let first: Live['frame'] | undefined
    let progressive = false
    // Reservar tempo para reconferir o prefixo e devolver o controle ao host.
    let until = 0
    for (const { p, id, key, stamp, failed, single } of entries(initial, query)) {
      if (projects.size >= 20 && !projects.has(p.project)) break
      if (!results.size) until = deps.now() + 1500
      else if (deps.now() >= until) { progressive = true; break }
      projects.add(p.project)
      results.set(key, { stamp, failed: failed || !!id })
      if (!id || !stamp) continue
      try {
        const cut = reader.readMonitorRun(p.root, id, () => deps.now() >= until)
        const target = binding(initial.sign, p.project, id, cut, stamp)
        const frame = reader.projectMonitor(cut, { alias: aliasOf(target) })
        const { summary, at, generation } = frame
        const row = checked(RowSchema, { target, projectName: p.name, summary, generation, at })
        if (!reader.confirmMonitorRun(p.root, id, cut)) continue
        const include = query.filter === 'all' || summary.group === 'decision' || summary.group === 'blocked'
        if (single && include && isOpen(summary)) first = frame
        results.set(key, { stamp, failed: false, ...(include ? { row } : {}) })
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'YIELD') {
          results.delete(key)
          progressive = true
          break
        }
      }
    }
    const final = await authorize(context, query.workspaceId)
    reconcileUnavailable(initial, final)
    const rows: Row[] = []
    let unavailable = query.cursor ? 0 : final.unavailable.size
    let anchor: string | null = null
    let partial = false
    for (const { p, key, prefix, before, stamp } of entries(final, query)) {
      const result = results.get(key)
      if (!result) { anchor = before; partial = true; break }
      anchor = prefix
      if (result.failed || (result.stamp && !sameStamp(result.stamp, stamp))) unavailable++
      else if (result.row) rows.push({ ...result.row, projectName: p.name })
    }
    const nonce = final.sign('nonce', query.cursor ?? null, deps.now()).slice(0, 8)
    const cursor = partial && anchor ? cursorFor(final.sign, anchor, minute(), nonce) : null
    const now = checkedAt()
    const opening = query.workspaceId && !query.cursor && !partial && !unavailable && rows.length === 1 && first
      ? { target: rows[0].target, frame: first, checkedAt: now, estimate: null } : undefined
    return { rows, cursor, partial: partial || unavailable > 0 || final.unavailable.size > 0, unavailable, checkedAt: now,
      ...(query.cursor ? { verifiedPrefix: query.cursor } : {}),
      ...(progressive && cursor ? { progressive: true as const } : {}),
      ...(opening ? { initial: opening } : {}) }
  })

  function visibleJobs(cut: Cut, row: ProductionRow, access: Access) {
    const state = cut.snapshot.value
    const allowed = new Set<string>()
    for (const job of row.jobs) {
      const attempt = state.jobs?.[Number(job.key.slice(1)) - 1]
      const proof = attempt?.executionProof
      if (!attempt || !attempt.executionId || attempt.state !== 'active' || !job.started ||
          proof?.kind !== 'correlated-v1' || proof.invalidated || proof.runId !== state.runId ||
          proof.workspaceId !== attempt.workspaceId || proof.cwd !== attempt.cwd ||
          proof.assignmentId !== attempt.assignmentId || proof.correlation !== attempt.correlation ||
          proof.hostId !== attempt.hostId) continue
      const ws = access.projects.find(p => p.id === attempt.workspaceId && p.root === attempt.cwd)
      if (!ws) continue
      if (ws.project !== row.target.project && !state.trees?.some(t => t.owned && !t.archived && !t.removed &&
          t.cwd === attempt.cwd && t.workspaceId === ws.id && t.creation?.hostId === attempt.hostId &&
          t.creation?.authority === attempt.authority)) continue
      allowed.add(job.key)
    }
    return allowed
  }

  function predecessor(p: Project, sign: Sign, cut: Cut, until: number): Predecessor | undefined {
    const routing = cut.snapshot.value.routing
    const link = routing?.plan?.replaces
    if (cut.coverage !== 'full' || !link || !routing?.replacedTip) return
    const { runId: id, generation, reference } = link
    try {
      const stamp = reader.monitorStamp(p.root, id)
      if (!stamp || stamp.tip !== routing.replacedTip || stamp.generation !== generation) return
      const prior = reader.readMonitorRun(p.root, id, () => deps.now() >= until)
      const old = prior.snapshot.value.routing
      if (prior.coverage !== 'full' || !old || old.kind !== routing.kind || old.dataClass !== routing.dataClass ||
          isDeepStrictEqual(old.graph, routing.graph) || reader.monitorReference(p.root, id, prior) !== reference) return
      const target = binding(sign, p.project, id, prior, stamp)
      if (reader.projectMonitor(prior, { alias: aliasOf(target) }).summary.group === 'closed')
        return { id, stamp, target }
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error &&
          (error.code === 'YIELD' || error.code === 'DENIED')) throw error
      // Uma publicação ausente ou divergente não comprova a substituição.
    }
  }

  const portfolio: Service['portfolio'] = (input, context) => portfolioPage(input, context)
  const portfolioPage = (input: PortfolioInput, context: Context, observe?: (access: Access) => void) => run(PortfolioSchema, async () => {
    const start = deps.now()
    const query = checked(PortfolioInputSchema, input, 'INCOMPATIBLE')
    const initial = await authorize(context, query.workspaceId)
    observe?.(initial)
    const pending = new Map<string, { stamp: Stamp | null, failed: boolean, row?: ProductionRow, prior?: Predecessor }>()
    const seen = new Set<string>()
    let until = 0
    for (const { p, key, id, stamp, failed } of entries(initial, query, 'portfolio')) {
      if (seen.size >= 20 && !seen.has(p.project)) break
      if (!pending.size) until = deps.now() + 1500
      else if (deps.now() >= until) break
      seen.add(p.project)
      pending.set(key, { stamp, failed: failed || !!id })
      if (!id || !stamp) continue
      // A marca atesta os bytes e a identidade da abertura e da ponta.
      // Só com até duas gerações isso cobre a cadeia inteira. A chave é
      // da sessão e a segunda passagem ainda reconfirma acesso e marca.
      const cached = summaries.get(key)
      if (stamp.generation <= 2 && cached && (!cached.prior || cached.prior.stamp.generation <= 2) &&
          !cached.row.jobs.length &&
          !cached.row.tasks.some(t => t.agent) && sameStamp(cached.stamp, stamp)) {
        summaries.delete(key)
        summaries.set(key, cached)
        pending.set(key, { ...cached, failed: false })
        continue
      }
      try {
        const cut = reader.readMonitorRun(p.root, id, () => deps.now() >= until)
        const target = binding(initial.sign, p.project, id, cut, stamp)
        const row = cached && sameStamp(cached.stamp, stamp) ? cached.row : checked(ProductionRowSchema, {
          ...reader.projectProduction(cut, { alias: aliasOf(target) }), target, projectName: p.name,
        })
        if (!reader.confirmMonitorRun(p.root, id, cut, stamp)) continue
        const prior = predecessor(p, initial.sign, cut, until)
        summaries.delete(key)
        if (!cut.snapshot.value.routing?.plan?.replaces || prior) summaries.set(key, { stamp, row, prior })
        if (summaries.size > 256) summaries.delete(summaries.keys().next().value!)
        const permitted = visibleJobs(cut, row, initial)
        const jobs = row.jobs.filter(job => permitted.has(job.key))
        const tasks = row.tasks.map(t => t.agent && !permitted.has(t.agent) ? { ...t, agent: null } : t)
        pending.set(key, { stamp, failed: false, prior, row: { ...row, jobs, tasks } })
      } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'DENIED') fail('DENIED')
        if (error && typeof error === 'object' && 'code' in error && error.code === 'YIELD') {
          pending.delete(key)
          break
        }
      }
    }

    const final = await authorize(context, query.workspaceId)
    if (initial.sign('viewer') !== final.sign('viewer')) fail('DENIED')
    const visible = new Map(final.projects.map(p => [p.id, p.project]))
    if (initial.projects.some(p => visible.get(p.id) !== p.project)) fail('DENIED')
    reconcileUnavailable(initial, final)
    observe?.(final)
    const projects = new Map<string, string>()
    const rows: ProductionRow[] = []
    // As duas autorizações e as páginas da mesma varredura podem ver a mesma falha.
    let unavailable = query.cursor ? 0 : final.unavailable.size
    let cursor: string | null = null
    for (const { p, key, before, stamp } of entries(final, query, 'portfolio')) {
      const result = pending.get(key)
      if (!result) {
        // A assinatura cobre o início da varredura inteira. A continuação
        // muda mesmo quando o leitor cede antes de completar a primeira linha.
        const issued = Buffer.alloc(6)
        issued.writeUIntBE(start, 0, 6)
        const origin = query.cursor?.slice(0, 8) ?? issued.toString('base64url')
        const nonce = final.sign('next-portfolio', query.cursor ?? null, start).slice(0, 8)
        cursor = cursorFor(final.sign, before, 0, origin + nonce)
        break
      }
      pending.delete(key)
      projects.set(p.project, p.name)
      if (result.failed || (result.stamp && !sameStamp(result.stamp, stamp))) unavailable++
      else if (result.row) {
        const row = { ...result.row, projectName: p.name }
        const prior = result.prior
        if (prior) {
          // A ponta da sucessora não muda quando a origem é substituída.
          // Reconfirmar a publicação após o segundo acesso, inclusive no cache.
          try {
            if (sameStamp(prior.stamp, reader.monitorStamp(p.root, prior.id)))
              row.replaces = { target: prior.target, generation: prior.stamp.generation }
          } catch { /* A sucessora continua consultável sem o vínculo. */ }
          if (!row.replaces) summaries.delete(key)
        }
        rows.push(row)
      }
    }
    if (pending.size) fail('UNSTABLE')
    if (deps.now() - start >= 15000) fail('EXPIRED')
    return { projects: [...projects].map(([project, projectName]) => ({ project, projectName })),
      rows, partial: cursor !== null || unavailable > 0 || final.unavailable.size > 0, cursor, unavailable, checkedAt: checkedAt() }
  })

  const resolveEdition: Service['resolve'] = (input, context) => run(ResolvedSchema, async () => {
    const query = checked(ResolveInputSchema, input, 'INCOMPATIBLE')
    const access = await authorize(context, query.workspaceId)
    const [project] = access.projects
    assertRoot(project, access.sign)
    const ids = reader.listRunIds(project.root)
    const stamps = new Map<string, Stamp>()
    let found: { id: string, cut: Cut, result: Resolved } | undefined
    let legacy = false
    for (const id of ids) {
      const stamp = reader.monitorStamp(project.root, id)
      if (!stamp) fail('UNSTABLE')
      stamps.set(id, stamp)
      const cut = reader.readMonitorRun(project.root, id)
      if (cut.coverage === 'legacy') { legacy = true; continue }
      if (reader.monitorReference(project.root, id, cut) !== query.reference) continue
      if (found) fail('UNLINKED')
      found = { id, cut, result: {
        target: binding(access.sign, project.project, id, cut, stamp), generation: stamp.generation,
      } }
    }
    const final = await authorize(context, query.workspaceId)
    if (final.projects[0].project !== project.project) fail('DENIED')
    assertRoot(project, final.sign)
    const current = reader.listRunIds(project.root)
    if (current.length !== ids.length || current.some((id, i) => id !== ids[i] ||
        !sameStamp(stamps.get(id)!, reader.monitorStamp(project.root, id)))) fail('UNSTABLE')
    if (!found) fail(legacy ? 'UNLINKED' : 'MISSING')
    if (found.result.generation < query.generation || !reader.confirmMonitorRun(project.root, found.id, found.cut))
      fail('UNSTABLE')
    return found.result
  })

  // Manter a referência física e a edição separadas. Mesmo um cache válido
  // passa pelas duas enumerações, incluindo as batidas sem publicação nova.
  async function confirm(context: Context, target: Target, source: Source, cut?: Cut, direct = false) {
    const access = await authorize(context)
    const current = resolve(access, target, direct ? source.id : undefined)
    if (current.id !== source.id || current.project.root !== source.project.root ||
        current.stamp.identity !== source.stamp.identity) fail('EXPIRED')
    if (!sameStamp(source.stamp, current.stamp)) fail('UNSTABLE')
    if (cut && !reader.confirmMonitorRun(current.project.root, current.id, cut)) fail('UNSTABLE')
    return access
  }

  async function withRun<T>(target: Target, context: Context,
    build: (s: Selection) => T | Promise<T>, verify?: (data: T, access: Access) => void): Promise<T> {
    const access = await authorize(context)
    const source = resolve(access, target)
    const s = select(access, source, target)
    const data = await build(s)
    const final = await confirm(context, target, source, s.cut)
    verify?.(data, final)
    return data
  }

  function select(access: Access, source: Source, target: Target): Selection {
    const { project, id, stamp } = source
    const cut = reader.readMonitorRun(project.root, id)
    if (cut.coverage !== 'full') fail('INCOMPATIBLE')
    if (binding(access.sign, project.project, id, cut, stamp).edition !== target.edition) fail('EXPIRED')
    return { ...source, target, access, cut, alias: aliasOf(target) }
  }

  // Nenhum corte histórico sobrevive à consulta. Ao avançar a ponta sem
  // mudar de marco, comparar somente os selos dos ciclos da mesma raiz.
  function sampleKey(s: Selection, frame: Live['frame']) {
    if (frame.summary.coordination || frame.summary.kind !== 'real' || !isOpen(frame.summary)) return null
    s.ids ??= reader.listRunIds(s.project.root)
    if (s.ids.length <= 5) return null
    const tips: string[] = []
    for (const id of s.ids) {
      if (id === s.id) continue
      try {
        const stamp = reader.monitorStamp(s.project.root, id)
        if (stamp) tips.push(s.access.sign('sample', id, stamp.tip))
      } catch { /* Sem publicação confirmável. */ }
    }
    if (tips.length < 5) return null
    return s.access.sign('estimate', s.target.edition, frame.summary.phase, frame.integrated, ...tips)
  }

  function estimate(s: Selection) {
    const cycles: Cut[] = []
    for (const id of s.ids ?? []) {
      if (id === s.id) continue
      try {
        const cycle = reader.readMonitorRun(s.project.root, id)
        if (cycle.coverage === 'full' && reader.confirmMonitorRun(s.project.root, id, cycle)) cycles.push(cycle)
      } catch {
        // Ciclos sem prova não participam da amostra.
      }
    }
    return reader.monitorEstimate(s.cut, cycles, 'live')
  }

  // A mesma pasta pode estar visível por outra origem sem autorizar suas sessões.
  // Conservar só os vínculos relevantes à linha, nunca a cadeia ou o acesso inteiro.
  function sameGrant(grant: RowGrant, access: Access) {
    for (const [id, project] of grant) {
      if (access.projects.find(p => p.id === id)?.project !== project) return false
    }
    return true
  }

  function directRow(s: Selection, generation?: number) {
    const { cut, target, alias, project, access } = s
    const { evidence, ...fields } = reader.projectProduction(cut, generation === undefined
      ? { alias } : { alias, generation, evidence: true })
    const row: ProductionRow = { ...fields, target, projectName: project.name }
    const grant: RowGrant = new Map([[project.id, project.project]])
    const current = row.generation === cut.snapshot.version
    if (current) {
      for (const job of row.jobs) {
        const id = cut.snapshot.value.jobs?.[Number(job.key.slice(1)) - 1]?.workspaceId
        if (id) grant.set(id, access.projects.find(p => p.id === id)?.project)
      }
    }
    const allowed = current ? visibleJobs(cut, row, access) : new Set<string>()
    row.jobs = row.jobs.filter(job => allowed.has(job.key))
    row.tasks = row.tasks.map(t => t.agent && !allowed.has(t.agent) ? { ...t, agent: null } : t)
    return { row, evidence, grant }
  }

  function read(input: ReadInput, context: Context, observation?: Observation) {
    return run(LiveSchema, async () => {
      const { target, production } = checked(ReadInputSchema, input, 'INCOMPATIBLE')
      const access = await authorize(context)
      if (observation?.closed()) fail('DENIED')
      const previous = observation?.cached
      const source = resolve(access, target, production ? previous?.directId : undefined)
      const { stamp } = source
      if (previous) {
        if (previous.live.target.edition !== target.edition || previous.stamp.identity !== stamp.identity ||
            previous.stamp.directory !== stamp.directory ||
            stamp.generation < previous.stamp.generation) fail('EXPIRED')
        if (!observation?.recovering && sameStamp(previous.stamp, stamp) &&
            (!previous.grant || (sameGrant(previous.grant, access) &&
              previous.live.row?.projectName === source.project.name))) {
          const final = await confirm(context, target, source, undefined, production)
          if (previous.grant && !sameGrant(previous.grant, final)) fail('DENIED')
          return { ...previous.live, checkedAt: checkedAt() }
        }
      } else observation?.watch(stamp)
      const s = select(access, source, target)
      const frame = reader.projectMonitor(s.cut, { alias: s.alias })
      const direct = production ? directRow(s) : undefined
      const samples = sampleKey(s, frame)
      const prediction = samples === null ? null :
        previous?.samples === samples ? previous.live.estimate : estimate(s)
      const final = await confirm(context, target, source, s.cut, production)
      if (direct && !sameGrant(direct.grant, final)) fail('DENIED')
      const live = checked(LiveSchema, { target, frame, checkedAt: checkedAt(), estimate: prediction,
        ...(direct && { row: direct.row }) })
      if (observation && !observation.closed()) observation.cached = {
        live, stamp, samples, grant: direct?.grant, directId: production ? source.id : undefined,
      }
      return live
    })
  }

  const detail: Service['detail'] = (input, context) => run(DetailSchema, async () => {
    const { target, generation, slice, job, window, production } = checked(DetailInputSchema, input, 'INCOMPATIBLE')
    let grant: RowGrant | undefined
    return withRun(target, context, s => {
      const { cut, alias } = s
      const frame = reader.projectMonitor(cut, { alias, generation })
      if (job && !frame.jobs.some(j => j.key === job && (!slice || j.slice === slice))) fail('MISSING')
      const direct = production ? directRow(s, generation) : undefined
      const row = direct?.row
      grant = direct?.grant
      return {
        ...(row?.veto && { veto: row.veto }),
        ...(direct?.evidence && row && row.planVersion !== null && { production: {
          planVersion: row.planVersion, complete: row.complete,
          tasks: row.tasks.map(t => ({ ...t, agent: null })), evidence: direct.evidence,
        } }),
        live: { target, frame, checkedAt: checkedAt(), estimate: null, ...(row && { row }) },
        impact: slice ? reader.monitorImpact(frame, slice) : null,
        timing: reader.monitorTiming(cut, generation, window),
        balance: reader.monitorBalance(cut, generation, window),
      }
    }, (_, final) => {
      if (grant && !sameGrant(grant, final)) fail('DENIED')
    })
  })

  const events: Service['events'] = (input, context) => run(PageSchema, async () => {
    const { target, through, after, filters, cursor, production } = checked(HistoryInputSchema, input, 'INCOMPATIBLE')
    return withRun(target, context, s => {
      const prefix = prefixOf(s, through)
      const token = (position: number | string, at: number) => s.access.sign(production ? 'production-events' : 'events',
        target.project, target.run, target.edition, after, through, prefix,
        filters?.phase ?? null, filters?.job ?? null, filters?.slice ?? null, filters?.incident ?? null, position, at)
      // V2 vincula o deslocamento filtrado ao último ponto público, inclusive
      // quando duas páginas começam na mesma geração. A referência mantém 43 caracteres.
      const signed = (head: string, at: number) => head + token(head, at).slice(0, 43 - head.length)
      function continuation(offset: number, last: Page['events'][number]['point']) {
        if (!production) return token(offset, minute())
        const head = Buffer.alloc(12)
        head.writeUInt32BE(offset, 0)
        head.writeUInt32BE(last.generation, 4)
        head.writeUInt32BE(last.position, 8)
        return signed(head.toString('base64url'), minute())
      }
      let offset = 0
      let previous: Page['events'][number]['point'] | undefined
      if (cursor && production) {
        const head = cursor.slice(0, 16)
        const now = minute()
        if (signed(head, now) !== cursor && signed(head, now - 1) !== cursor) fail('EXPIRED')
        const data = Buffer.from(head, 'base64url')
        offset = data.readUInt32BE(0)
        previous = { generation: data.readUInt32BE(4), position: data.readUInt32BE(8) }
      } else if (cursor) {
        // Limite estrutural do §25.4. Uma geração pode ter centenas de fatos.
        // Só o leitor decide quantos eventos sobrevivem ao filtro.
        let bound = 0
        for (let i = after; i < through; i++) {
          const state = s.cut.frames[i].value
          bound += s.cut.transitions[i].facts.length + 2 * (state.waves?.length ?? 0) +
            (state.jobs?.length ?? 0) + (state.slices?.length ?? 0)
        }
        const now = minute()
        for (let n = 50; n < bound; n += 50) {
          if (token(n, now) === cursor || token(n, now - 1) === cursor) { offset = n; break }
        }
        if (!offset) fail('EXPIRED')
      }
      const page = reader.monitorHistory(s.cut, { after, through, filters, offset, limit: 50, production })
      if (cursor && !page.events.length) fail('EXPIRED')
      const first = page.events[0]?.point
      if (previous && (first.generation < previous.generation ||
          (first.generation === previous.generation && first.position <= previous.position))) fail('EXPIRED')
      return {
        target, through, events: page.events, coverage: page.coverage,
        cursor: page.nextOffset === null ? null : continuation(page.nextOffset, page.events.at(-1)!.point),
      }
    })
  })

  const replay: Service['replay'] = (input, context) => run(ReplayPageSchema, async () => {
    const query = checked(ReplayInputSchema, input, 'INCOMPATIBLE')
    const { target, first, through, cursor } = query
    return withRun(target, context, s => {
      const prefix = prefixOf(s, through)
      const token = (position: number, at: number) => s.access.sign('replay',
        target.project, target.run, target.edition, through, prefix, position, at)
      const now = minute()
      if (cursor && token(first, now) !== cursor && token(first, now - 1) !== cursor) fail('EXPIRED')
      const reused = query.prefix !== undefined
      if (reused && query.prefix !== prefix) fail('EXPIRED')
      const last = Math.min(first + 49, through)
      const frames = reused ? [] : Array.from({ length: last - first + 1 }, (_, index) =>
        reader.projectMonitor(s.cut, { alias: s.alias, generation: first + index }))
      return {
        target, through, first, prefix, frames, reused, checkedAt: checkedAt(),
        cursor: last === through ? null : token(last + 1, minute()), coverage: s.cut.coverage,
      }
    })
  })

  const navigate: Service['navigate'] = (input, context) => run(DestinationSchema, async () => {
    const { target, generation, job } = checked(NavigateInputSchema, input, 'INCOMPATIBLE')
    let destination: Project | undefined
    return withRun<Destination>(target, context, async s => {
      if (s.cut.snapshot.version !== generation) fail('EXPIRED')
      if (!job) {
        destination = s.project
        return { kind: 'workspace', workspaceId: s.project.id }
      }
      const state = s.cut.snapshot.value
      const frame = reader.projectMonitor(s.cut, { alias: s.alias, generation })
      const index = frame.jobs.findIndex(j => j.key === job)
      const row = frame.jobs[index]
      const attempt = state.jobs?.[index]
      // O estado active da projeção já exige hasExecutionProof do motor,
      // inclusive unicidade de atribuição, correlação e chave de execução.
      if (!attempt || row?.state !== 'active' || !row.started || attempt.state !== 'active' ||
          attempt.adapter !== 'paseo' || !validId(attempt.executionId) ||
          frame.jobs.some(j => j.previous === job)) fail('UNLINKED')
      const proof = attempt.executionProof
      if (proof?.kind !== 'correlated-v1' || 'invalidated' in proof ||
          proof.runId !== s.id || proof.runId !== attempt.runId || proof.hostId !== attempt.hostId ||
          proof.workspaceId !== attempt.workspaceId || proof.cwd !== attempt.cwd ||
          proof.assignmentId !== attempt.assignmentId || proof.correlation !== attempt.correlation) fail('UNLINKED')

      destination = s.access.projects.find(p => p.id === attempt.workspaceId && p.root === attempt.cwd)
      if (!destination) fail('UNLINKED')
      if (destination.project !== target.project) {
        const trees = state.trees?.filter(t => t.owned && !t.archived && !t.removed &&
          t.workspaceId === attempt.workspaceId && t.cwd === attempt.cwd &&
          t.creation?.hostId === attempt.hostId && t.creation?.authority === attempt.authority)
        if (trees?.length !== 1) fail('UNLINKED')
      }
      const agents = context.paseo.agents
      if (!agents?.ref) fail('UNLINKED')
      const agent = await agents.ref(attempt.executionId).refresh().then(result => result?.agent, () => null)
      // Uma sessão reciclada fora do intervalo entre intenção e confirmação
      // não corresponde à tentativa, mesmo se tiver as mesmas etiquetas.
      const created = agent && Date.parse(agent.createdAt)
      const provider = attempt.choice?.provider ?? row.provider
      if (!agent || created == null ||
          !(Date.parse(attempt.started) <= created && created <= Date.parse(row.started)) ||
          agent.id !== attempt.executionId || agent.cwd !== attempt.cwd ||
          agent.workspaceId !== attempt.workspaceId || agent.archivedAt != null ||
          !['running', 'idle', 'initializing'].includes(agent.status) ||
          (provider !== null && provider !== agent.provider) ||
          agent.labels?.run !== s.id || agent.labels?.correlation !== attempt.correlation ||
          agent.labels?.assignment !== attempt.assignmentId) fail('UNLINKED')
      return { kind: 'agent', agentId: agent.id }
    }, (_, final) => {
      if (!final.projects.some(p => p.id === destination?.id && p.project === destination?.project)) fail('EXPIRED')
    })
  })

  const subscribe: Service['subscribe'] = async (input, context) => {
    const { signal } = context
    let closed = false
    let busy = false
    let pending = false
    let heartbeat = false
    let cancelWatch: Close | undefined
    let cancelTick: Close | undefined
    let cancelCheck: Close | undefined
    let cancelBatch: Close | undefined

    const observation: Observation = {
      recovering: false,
      closed: () => closed,
      watch(stamp) {
        if (closed) fail('DENIED')
        cancelWatch ??= deps.watch(stamp.directory, notify)
      },
    }

    function close() {
      if (closed) return
      closed = true
      active.delete(close)
      signal.removeEventListener('abort', close)
      observation.cached = undefined
      for (const cancel of [cancelBatch, cancelTick, cancelCheck, cancelWatch]) {
        try { cancel?.() } catch { /* Liberar também os demais recursos. */ }
      }
      cancelBatch = cancelTick = cancelCheck = cancelWatch = undefined
    }

    function tick() {
      if (closed) return
      cancelTick = deps.schedule(5000, tick)
      void reconcile(true)
    }

    function checkTip() {
      if (closed) return
      cancelCheck = deps.schedule(750, checkTip)
      void reconcile(false)
    }

    function notify() {
      if (closed || cancelBatch) return
      cancelBatch = deps.schedule(100, () => {
        cancelBatch = undefined
        void reconcile(false)
      })
    }

    async function reconcile(force: boolean) {
      if (closed) return
      pending = true
      heartbeat ||= force
      if (busy) return
      busy = true
      try {
        while (!closed && pending) {
          pending = false
          const renew = heartbeat || observation.recovering
          heartbeat = false
          const prior = observation.cached
          const result = await read(input, context, observation)
          if (closed) return
          if (!result.ok) {
            if (result.code === 'UNSTABLE' || result.code === 'UNAVAILABLE') {
              // Preservar a identidade e exigir novo corte mesmo se a ponta voltar ao selo anterior.
              observation.recovering = true
              await context.push(result)
              continue
            }
            close()
            if (!signal.aborted) await context.push(result)
            return
          }
          observation.recovering = false
          if (renew || !prior || !sameStamp(prior.stamp, observation.cached?.stamp ?? null) ||
              !isDeepStrictEqual(prior.live.row, observation.cached?.live.row)) {
            await context.push(result)
          }
        }
      } catch {
        close()
      } finally {
        busy = false
      }
    }

    if (signal.aborted || !key) return close
    active.add(close)
    signal.addEventListener('abort', close, { once: true })
    try {
      cancelTick = deps.schedule(5000, tick)
      if (input?.production) cancelCheck = deps.schedule(750, checkTip)
      await reconcile(true)
    } catch { close() }
    return close
  }

  // Um observador por pasta, sem compartilhar destinos, cursores nem respostas.
  const watching = new Map<string, { listeners: Set<Close>, stop: Close }>()
  function listen(root: string, notify: Close): Close | undefined {
    let entry = watching.get(root)
    if (!entry) {
      if (watching.size >= 32) return
      const directory = join(root, '.factory', 'runs')
      try {
        if (realpathSync(directory) !== directory) return
        const listeners = new Set<Close>()
        const stop = deps.watch(directory, () => {
          for (const next of listeners) next()
        }, true)
        entry = { listeners, stop }
        watching.set(root, entry)
      } catch { return } // Projeto ainda vazio ou sem observador. A batida reconfirma.
    }
    entry.listeners.add(notify)
    return () => {
      entry.listeners.delete(notify)
      if (!entry.listeners.size) {
        watching.delete(root)
        entry.stop()
      }
    }
  }

  const subscribePortfolio: Service['subscribePortfolio'] = async (input, context) => {
    const { signal } = context
    let closed = false, busy = false, dirty = false
    let cancel: Close | undefined
    let cursor: string | undefined
    let viewer: string | undefined
    let prior = new Set<string>()
    const sources = new Map<string, Close>()
    function close() {
      if (closed) return
      closed = true
      active.delete(close)
      signal.removeEventListener('abort', close)
      cancel?.()
      for (const stop of sources.values()) {
        try { stop() } catch { /* liberar os demais */ }
      }
      sources.clear()
    }
    function observe(access: Access) {
      if (closed) fail('DENIED')
      const current = access.sign('viewer')
      const ids = new Set(access.projects.map(p => access.sign('origin', p.project, p.id)))
      if ((viewer && current !== viewer) || [...prior].some(id => !ids.has(id))) fail('DENIED')
      viewer = current
      prior = ids
      for (const p of access.projects) {
        if (sources.has(p.root)) continue
        const stop = listen(p.root, notify)
        if (stop) sources.set(p.root, stop)
      }
    }
    function later(ms: number) {
      if (closed) return
      cancel?.()
      cancel = deps.schedule(ms, () => { cancel = undefined; void scan() })
    }
    function notify() {
      if (closed || dirty) return
      dirty = true
      if (!busy && !cursor) later(100)
    }
    async function scan() {
      if (closed || busy) return
      busy = true
      if (!cursor) dirty = false
      try {
        const reply = await portfolioPage({ ...input, cursor }, context, observe)
        if (closed) return
        await context.push(reply)
        if (closed) return
        if (!reply.ok && !['EXPIRED', 'UNSTABLE', 'UNAVAILABLE'].includes(reply.code)) return close()
        cursor = reply.ok ? reply.data.cursor ?? undefined : undefined
        later(cursor ? 1 : dirty ? 100 : 2000)
      } catch { close() }
      finally { busy = false }
    }
    if (signal.aborted || !key) return close
    if (!PortfolioWatchInputSchema.safeParse(input).success) {
      await context.push({ version: 1, ok: false, code: 'INCOMPATIBLE' })
      return close
    }
    active.add(close)
    signal.addEventListener('abort', close, { once: true })
    await scan()
    return close
  }

  function dispose() {
    key = ''
    summaries.clear()
    for (const close of active) close()
    for (const resume of waiting.splice(0)) resume()
  }

  return { catalog, portfolio, resolve: resolveEdition, read, detail, events, replay, navigate,
    subscribe, subscribePortfolio, dispose }
}
