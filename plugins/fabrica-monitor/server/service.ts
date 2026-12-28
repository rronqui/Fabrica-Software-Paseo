import { createHmac } from 'node:crypto'
import { realpathSync, statSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import type { PluginHandlerContext, PluginSubscriptionContext } from '@getpaseo/plugin/server'
import type { ZodType } from 'zod'
import type { Cut, Stamp } from './reader.js'
import {
  CatalogInputSchema, CatalogSchema, CodeSchema, DestinationSchema, DetailInputSchema, DetailSchema,
  HistoryInputSchema, LiveSchema, NavigateInputSchema, PageSchema, ReadInputSchema, ReplayInputSchema,
  ReplayPageSchema, RowSchema,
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
  watch: (directory: string, notify: Close) => Close
  schedule: (ms: number, task: Close) => Close
}
export type Service = {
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
type Access = { projects: Project[], sign: Sign }
type Source = { project: Project, id: string, ids: string[], stamp: Stamp }
type Selection = Source & { access: Access, target: Target, cut: Cut, alias: string }
type Cache = { stamp: Stamp, live: Live, samples: string | null }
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
      return failure(error)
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
    for (const [workspaceId, directory] of entries) {
      if (!key) fail('DENIED')
      if (selector !== undefined && selector !== workspaceId) continue
      try {
        const ws = await api.ref(workspaceId).refresh()
        if (!ws || ws.id !== workspaceId || ws.workspaceDirectory !== directory) continue
        const { root, device, inode } = physical(directory)
        projects.push({
          project: sign('project', root, device, inode), root, id: ws.id,
          name: projectName(ws.projectDisplayName),
        })
      } catch {
        // Uma referência não confirmada não autoriza nem mesmo contagens.
      }
    }
    if (selector !== undefined && !projects.length) fail('DENIED')
    const current = scope(context)
    if (!key || current.id !== id || current.session !== session) fail('DENIED')
    projects.sort((a, b) => a.project < b.project ? -1 : a.project > b.project ? 1 : 0)
    return { projects, sign }
  }

  function assertRoot(project: Project, sign: Sign) {
    const { root, device, inode } = physical(project.root)
    if (sign('project', root, device, inode) !== project.project) fail('DENIED')
  }

  function resolve(access: Access, target: Target): Source {
    const project = access.projects.find(p => p.project === target.project)
    if (!project) fail('DENIED')
    assertRoot(project, access.sign)
    const ids = reader.listRunIds(project.root)
    const matches = ids.filter(id => access.sign('run', project.project, id) === target.run)
    if (matches.length !== 1) fail('DENIED')
    const id = matches[0]
    const stamp = reader.monitorStamp(project.root, id)
    if (!stamp) fail('MISSING')
    return { project, ids, id, stamp }
  }

  // O mesmo prefixo pode exigir várias passagens pela primeira cadeia.
  // Variar o cursor sem revelar progresso interno nem guardar sessões.
  function cursorFor(sign: Sign, prefix: string, at: number, nonce: string) {
    return nonce + sign('after', prefix, at, nonce).slice(0, 35)
  }

  // O cursor vincula todo o prefixo ao chamador, à consulta e às publicações.
  // Só a continuação reaproveita linhas já verificadas pelo mesmo cliente.
  function *entries(access: Access, input: CatalogInput) {
    const seen = new Set<string>()
    const { sign } = access
    const now = minute()
    let prefix = sign('catalog', input.workspaceId ?? null, input.filter)
    const matches = (value: string) => [now, now - 1].some(t =>
      cursorFor(sign, value, t, input.cursor?.slice(0, 8) ?? '') === input.cursor)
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
        if (single && include && summary.outcome === 'open' && summary.coverage !== 'legacy') first = frame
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
    const rows: Row[] = []
    let unavailable = 0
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
    return { rows, cursor, partial: partial || unavailable > 0, unavailable, checkedAt: now,
      ...(query.cursor ? { verifiedPrefix: query.cursor } : {}),
      ...(progressive && cursor ? { progressive: true as const } : {}),
      ...(opening ? { initial: opening } : {}) }
  })

  // Manter a referência física e a edição separadas. Mesmo um cache válido
  // passa pelas duas enumerações, incluindo as batidas sem publicação nova.
  async function confirm(context: Context, target: Target, source: Source, cut?: Cut) {
    const access = await authorize(context)
    const current = resolve(access, target)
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
    if (s.ids.length <= 5 || frame.summary.kind !== 'real' || frame.summary.outcome !== 'open') return null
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
    for (const id of s.ids) {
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

  function read(input: ReadInput, context: Context, observation?: Observation) {
    return run(LiveSchema, async () => {
      const { target } = checked(ReadInputSchema, input, 'INCOMPATIBLE')
      const access = await authorize(context)
      if (observation?.closed()) fail('DENIED')
      const source = resolve(access, target)
      const { stamp } = source
      const previous = observation?.cached
      if (previous) {
        if (previous.stamp.identity !== stamp.identity || previous.stamp.directory !== stamp.directory ||
            stamp.generation < previous.stamp.generation) fail('EXPIRED')
        if (!observation?.recovering && sameStamp(previous.stamp, stamp)) {
          await confirm(context, target, source)
          return { ...previous.live, checkedAt: checkedAt() }
        }
      } else observation?.watch(stamp)
      const s = select(access, source, target)
      const frame = reader.projectMonitor(s.cut, { alias: s.alias })
      const samples = sampleKey(s, frame)
      const prediction = samples === null ? null :
        previous?.samples === samples ? previous.live.estimate : estimate(s)
      await confirm(context, target, source, s.cut)
      const live = checked(LiveSchema, { target, frame, checkedAt: checkedAt(), estimate: prediction })
      if (observation && !observation.closed()) observation.cached = { live, stamp, samples }
      return live
    })
  }

  const detail: Service['detail'] = (input, context) => run(DetailSchema, async () => {
    const { target, generation, slice, job, window } = checked(DetailInputSchema, input, 'INCOMPATIBLE')
    return withRun(target, context, ({ cut, alias }) => {
      const frame = reader.projectMonitor(cut, { alias, generation })
      if (job && !frame.jobs.some(j => j.key === job && (!slice || j.slice === slice))) fail('MISSING')
      return {
        live: { target, frame, checkedAt: checkedAt(), estimate: null },
        impact: slice ? reader.monitorImpact(frame, slice) : null,
        timing: reader.monitorTiming(cut, generation, window),
        balance: reader.monitorBalance(cut, generation, window),
      }
    })
  })

  const events: Service['events'] = (input, context) => run(PageSchema, async () => {
    const { target, through, after, filters, cursor } = checked(HistoryInputSchema, input, 'INCOMPATIBLE')
    return withRun(target, context, s => {
      const prefix = prefixOf(s, through)
      const token = (offset: number, at: number) => s.access.sign('events',
        target.project, target.run, target.edition, after, through, prefix,
        filters?.phase ?? null, filters?.job ?? null, filters?.slice ?? null, filters?.incident ?? null, offset, at)
      let offset = 0
      if (cursor) {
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
      const page = reader.monitorHistory(s.cut, { after, through, filters, offset, limit: 50 })
      if (cursor && !page.events.length) fail('EXPIRED')
      return {
        target, through, events: page.events, coverage: page.coverage,
        cursor: page.nextOffset === null ? null : token(page.nextOffset, minute()),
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
      if (!attempt || row?.state !== 'active' || attempt.state !== 'active' ||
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
      const confirmed = row.started ?? frame.at
      if (!agent || created == null || !confirmed ||
          !(Date.parse(attempt.started) <= created && created <= Date.parse(confirmed)) ||
          agent.id !== attempt.executionId || agent.cwd !== attempt.cwd ||
          agent.workspaceId !== attempt.workspaceId || agent.archivedAt != null ||
          !['running', 'idle', 'initializing'].includes(agent.status) ||
          (row.provider && row.provider !== agent.provider) ||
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
      for (const cancel of [cancelBatch, cancelTick, cancelWatch]) {
        try { cancel?.() } catch { /* Liberar também os demais recursos. */ }
      }
      cancelBatch = cancelTick = cancelWatch = undefined
    }

    function tick() {
      if (closed) return
      cancelTick = deps.schedule(5000, tick)
      void reconcile(true)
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
          const prior = observation.cached?.stamp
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
          if (renew || !prior || !sameStamp(prior, observation.cached?.stamp ?? null)) {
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
      await reconcile(true)
    } catch { close() }
    return close
  }

  function dispose() {
    key = ''
    for (const close of active) close()
    for (const resume of waiting.splice(0)) resume()
  }

  return { catalog, read, detail, events, replay, navigate, subscribe, dispose }
}
