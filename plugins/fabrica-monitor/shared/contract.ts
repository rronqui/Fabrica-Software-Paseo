import { defineRpc, defineSubscription } from '@getpaseo/plugin'
import { z } from 'zod'

export const NSchema = z.int().nonnegative()
export const GSchema = z.int().positive()
export const TSchema = z.iso.datetime().refine(value => Number.isFinite(Date.parse(value)))
export const RefSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
const sliceKey = z.string().max(32).regex(/^[A-Z]+$/)
const jobKey = z.string().max(32).regex(/^J[1-9][0-9]*$/)
const waveKey = z.string().max(32).regex(/^W[1-9][0-9]*$/)
const demandKey = z.string().max(32).regex(/^D[1-9][0-9]*$/)
export const KeySchema = z.union([sliceKey, jobKey, waveKey, demandKey])
export type N = z.infer<typeof NSchema>
export type G = z.infer<typeof GSchema>
export type T = z.infer<typeof TSchema>
export type Ref = z.infer<typeof RefSchema>
export type Key = z.infer<typeof KeySchema>

export const CoverageSchema = z.enum(['full', 'partial', 'legacy', 'unknown'])
export const PhaseSchema = z.enum([
  'preparation', 'implementation', 'integration', 'review', 'validation', 'promotion', 'closed', 'unknown',
])
export const StageSchema = z.enum([
  'draft', 'requirements', 'architecture', 'RED', 'accept', 'GREEN', 'integration',
  'review-technical', 'review-requirements', 'validate', 'promote', 'unknown',
])
export const RoleSchema = z.enum([
  'owner', 'coordinator', 'reviewer', 'author', 'developer', 'architect', 'validator', 'unknown',
])
export const StatusSchema = z.enum([
  'pending', 'waiting', 'ready', 'reserved', 'reconciling', 'active', 'completed', 'absent',
  'failed', 'invalid', 'refuted', 'blocked', 'redReview', 'green', 'proved', 'stale', 'integrated', 'unknown',
])
export const ReasonSchema = z.enum([
  'requirement', 'review', 'promotion', 'dependency', 'capacity', 'resource', 'proof',
  'correction', 'revalidation', 'conflict', 'absence', 'uncertain', 'missing', 'clock',
  'gap', 'legacy', 'ineligible', 'unknown',
])
export type Coverage = z.infer<typeof CoverageSchema>
export type Phase = z.infer<typeof PhaseSchema>
export type Stage = z.infer<typeof StageSchema>
export type Role = z.infer<typeof RoleSchema>
export type Status = z.infer<typeof StatusSchema>
export type Reason = z.infer<typeof ReasonSchema>

const unique = (values: readonly unknown[]) => new Set(values).size === values.length
const ordered = (a: T | null, b: T | null) => a === null || b === null || Date.parse(a) <= Date.parse(b)
const sliceList = z.array(sliceKey).refine(unique)
export const PointSchema = z.strictObject({ generation: GSchema, position: NSchema })
export type Point = z.infer<typeof PointSchema>
const before = (a: Point, b: Point) =>
  a.generation < b.generation || (a.generation === b.generation && a.position < b.position)

export const ActionSchema = z.strictObject({
  verb: z.enum(['answer', 'accept', 'promote', 'resume', 'next', 'request', 'retry', 'blocked', 'done', 'unknown']),
  role: RoleSchema, slice: sliceKey.nullable(), reason: ReasonSchema.nullable(), point: PointSchema.nullable(),
})
export type Action = z.infer<typeof ActionSchema>

export const JobSchema = z.strictObject({
  key: jobKey, slice: sliceKey.nullable(), stage: StageSchema, role: RoleSchema,
  provider: z.enum(['codex', 'opencode']).nullable(), attempt: NSchema, wave: waveKey.nullable(),
  state: StatusSchema, previous: jobKey.nullable(), reason: ReasonSchema.nullable(),
  reserved: TSchema.nullable(), started: TSchema.nullable(), ended: TSchema.nullable(),
  proof: z.enum(['pending', 'passed', 'failed', 'invalid', 'unknown']), point: PointSchema.nullable(),
}).refine(j => j.previous !== j.key && ordered(j.reserved, j.started) &&
  ordered(j.started, j.ended) && ordered(j.reserved, j.ended))
export type Job = z.infer<typeof JobSchema>

export const SliceSchema = z.strictObject({
  key: sliceKey, dependsOn: sliceList, state: StatusSchema, reason: ReasonSchema.nullable(),
  impact: NSchema.nullable(), stages: z.array(StageSchema).refine(unique),
  jobs: z.array(jobKey).refine(unique), point: PointSchema.nullable(),
}).refine(s => !s.dependsOn.includes(s.key))
export type Slice = z.infer<typeof SliceSchema>

export const WaveSchema = z.strictObject({
  key: waveKey, stage: StageSchema, slices: sliceList, integrated: z.boolean(), point: PointSchema.nullable(),
})
export type Wave = z.infer<typeof WaveSchema>

export const WindowSchema = z.union([
  z.strictObject({ from: TSchema, to: TSchema }).refine(w => Date.parse(w.from) < Date.parse(w.to)),
  z.strictObject({ wave: waveKey }),
])
export type Window = z.infer<typeof WindowSchema>

export const WaveWindowSchema = z.strictObject({
  wave: waveKey, from: TSchema.nullable(), to: TSchema.nullable(), selected: PointSchema.nullable(),
  integrated: PointSchema.nullable(), coverage: CoverageSchema, gaps: z.array(ReasonSchema),
}).refine(w => ordered(w.from, w.to) && (!w.from || w.selected !== null) && (!w.to || w.integrated !== null) &&
  (!w.selected || !w.integrated || before(w.selected, w.integrated)) &&
  (w.coverage !== 'full' || (w.from !== null && w.to !== null && w.gaps.length === 0)))
export type WaveWindow = z.infer<typeof WaveWindowSchema>

const CoordinationSchema = z.strictObject({
  stage: z.enum(['planning', 'implementation', 'review', 'validation', 'delivery', 'release', 'deployment', 'closure']),
  role: z.enum(['coordinator', 'developer', 'reviewer', 'validator', 'operator']),
  status: z.enum(['running', 'waiting', 'passed', 'failed']),
  generation: GSchema,
})
export type Coordination = z.infer<typeof CoordinationSchema>

export const SummarySchema = z.strictObject({
  alias: demandKey, kind: z.enum(['real', 'drill', 'unknown']), opened: TSchema.nullable(), phase: PhaseSchema,
  outcome: z.enum(['open', 'delivered', 'adverse', 'unknown']),
  group: z.enum(['decision', 'blocked', 'normal', 'closed', 'unknown']),
  impact: NSchema.nullable(), waitingSince: TSchema.nullable(), next: ActionSchema,
  reasons: z.array(ActionSchema), coverage: CoverageSchema, coordination: CoordinationSchema.optional(),
}).refine(s => ordered(s.opened, s.waitingSince))
export type Summary = z.infer<typeof SummarySchema>

export function isOpen(summary: Summary) {
  return summary.coverage !== 'legacy' && (summary.coordination ? summary.group !== 'closed' : summary.outcome === 'open')
}

const coordinationInCut = ({ summary, generation }: { summary: Summary, generation: G }) =>
  !summary.coordination || (summary.coverage !== 'legacy' && summary.coordination.generation <= generation)

const frameFields = z.strictObject({
  generation: GSchema, at: TSchema.nullable(), summary: SummarySchema,
  route: z.array(PhaseSchema).refine(unique), stages: z.array(StageSchema).refine(unique),
  waves: z.array(WaveSchema), slices: z.array(SliceSchema), jobs: z.array(JobSchema),
  capacity: NSchema.nullable(), occupied: NSchema.nullable(), active: NSchema.nullable(),
  remaining: NSchema.nullable(), integrated: NSchema.nullable(), total: NSchema.nullable(),
  gaps: z.array(ReasonSchema),
})

// Remoção iterativa das raízes para não depender da profundidade da pilha do dispositivo.
function isDag(slices: Slice[]) {
  const degree = new Map(slices.map(s => [s.key, s.dependsOn.length]))
  const children = new Map(slices.map(s => [s.key, new Array<Key>()]))
  const ready = slices.filter(s => !s.dependsOn.length).map(s => s.key)
  for (const s of slices) {
    for (const parent of s.dependsOn) {
      const list = children.get(parent)
      if (!list) return false
      list.push(s.key)
    }
  }
  for (const key of ready) {
    for (const child of children.get(key) ?? []) {
      const left = (degree.get(child) ?? 0) - 1
      degree.set(child, left)
      if (!left) ready.push(child)
    }
  }
  return ready.length === slices.length
}

function consistentFrame(f: z.infer<typeof frameFields>) {
  const slices = new Map(f.slices.map(s => [s.key, new Set(s.jobs)]))
  const jobs = new Map(f.jobs.map(j => [j.key, j]))
  const waves = new Map(f.waves.map(w => [w.key, new Set(w.slices)]))
  if (slices.size !== f.slices.length || jobs.size !== f.jobs.length ||
      waves.size !== f.waves.length || !isDag(f.slices)) return false

  const inCut = (point: Point | null) => point === null || point.generation <= f.generation
  const hasSlice = (key: Key | null) => key === null || slices.has(key)
  if (![f.summary.next, ...f.summary.reasons].every(a => hasSlice(a.slice) && inCut(a.point))) return false
  if (!f.waves.every(w => inCut(w.point) && w.slices.every(hasSlice))) return false
  for (const s of f.slices) {
    if (!inCut(s.point) || s.jobs.some(key => jobs.get(key)?.slice !== s.key)) return false
  }
  for (const j of f.jobs) {
    if (!inCut(j.point) || (j.slice && !slices.get(j.slice)?.has(j.key))) return false
    if (j.wave && (!waves.has(j.wave) || (j.slice && !waves.get(j.wave)?.has(j.slice)))) return false
    if (j.previous) {
      const previous = jobs.get(j.previous)
      if (!previous || previous.slice !== j.slice || previous.stage !== j.stage ||
          previous.attempt + 1 !== j.attempt) return false
    }
  }

  // Saturação pode baixar a capacidade sem encerrar reservas anteriores.
  // O saldo pertence ao orçamento de despachos. Agentes ativos podem ser deduplicados.
  const integrated = f.slices.filter(s => s.state === 'integrated').length
  const occupied = f.jobs.filter(j => ['reserved', 'reconciling', 'active'].includes(j.state)).length
  const active = f.jobs.filter(j => j.state === 'active').length
  return (f.total === null || f.total === slices.size) &&
    (f.integrated === null || f.integrated === integrated) &&
    (f.occupied === null || f.occupied === occupied) &&
    (f.active === null || (f.active <= active && (active === 0 || f.active > 0)))
}

export const FrameSchema = frameFields.refine(coordinationInCut).refine(consistentFrame)
export type Frame = z.infer<typeof FrameSchema>

export const FactSchema = z.strictObject({
  point: PointSchema, at: TSchema.nullable(),
  type: z.enum(['open', 'phase', 'attempt', 'failure', 'resolved', 'decision', 'wait', 'resume',
    'reentry', 'refute', 'integration', 'finish', 'waveSelected', 'waveIntegrated', 'unknown']),
  wave: waveKey.optional(), slice: sliceKey.nullable(), job: jobKey.nullable(),
  reason: ReasonSchema.nullable(), related: PointSchema.nullable(),
}).refine(f => (f.type === 'waveSelected' || f.type === 'waveIntegrated') === (f.wave !== undefined) &&
  (!f.related || before(f.related, f.point)))
export type Fact = z.infer<typeof FactSchema>

export const SpanSchema = z.strictObject({
  kind: z.enum(['execution', 'human', 'operational', 'dependency', 'correction']),
  slice: sliceKey.nullable(), job: jobKey.nullable(), start: TSchema.nullable(), end: TSchema.nullable(),
  from: PointSchema.nullable(), to: PointSchema.nullable(), ms: NSchema.nullable(),
  leftClipped: z.boolean(), rightClipped: z.boolean(), coverage: CoverageSchema,
}).refine(s => {
  if (s.from && s.to && before(s.to, s.from)) return false
  if ((s.leftClipped || s.rightClipped) && s.coverage !== 'partial') return false
  if (s.end === null && s.to !== null) return false
  if (s.start === null) return s.ms === null
  if (s.end === null) return true
  const duration = Date.parse(s.end) - Date.parse(s.start)
  return duration > 0 && (s.ms === null || s.ms === duration)
})
export type Span = z.infer<typeof SpanSchema>

export const EstimateSchema = z.strictObject({
  medianMs: z.number().finite(), minMs: NSchema, maxMs: NSchema, count: GSchema.min(5),
}).refine(e => e.minMs <= e.medianMs && e.medianMs <= e.maxMs)
export type Estimate = z.infer<typeof EstimateSchema>

const longest = z.array(SpanSchema).refine(spans => unique(spans.map(s => s.kind)) &&
  spans.every(s => s.kind !== 'execution' && s.start !== null && s.end !== null &&
    s.from !== null && s.to !== null && s.ms !== null))
const open = z.array(SpanSchema).refine(spans => spans.every(s => s.end === null && s.to === null))

export const TimingSchema = z.strictObject({
  spans: z.array(SpanSchema), elapsedMs: NSchema.nullable(), unionMs: NSchema.nullable(),
  effortMs: NSchema.nullable(), longest, open, coverage: CoverageSchema, gaps: z.array(ReasonSchema),
}).refine(t => t.unionMs === null || ((t.effortMs === null || t.unionMs <= t.effortMs) &&
  (t.elapsedMs === null || t.unionMs <= t.elapsedMs)))
export type Timing = z.infer<typeof TimingSchema>

export const WaveBalanceSchema = z.strictObject({
  window: WaveWindowSchema, longest, open, coverage: CoverageSchema,
}).refine(b => b.longest.every(s => b.window.from !== null && b.window.to !== null &&
  ordered(b.window.from, s.start) && ordered(s.end, b.window.to)))
export type WaveBalance = z.infer<typeof WaveBalanceSchema>

export const CorrectionSchema = z.strictObject({
  before: jobKey, after: jobKey, reason: ReasonSchema.nullable(), point: PointSchema,
}).refine(c => c.before !== c.after)
export type Correction = z.infer<typeof CorrectionSchema>
export const BalanceSchema = z.strictObject({
  waves: z.array(WaveBalanceSchema), outcome: z.enum(['delivered', 'adverse']), receipt: PointSchema.nullable(),
  decisions: z.array(PointSchema), corrections: z.array(CorrectionSchema), longest,
  question: z.enum(['dependency', 'wait', 'correction', 'coverage']), coverage: CoverageSchema,
}).refine(b => (b.outcome === 'delivered') === (b.receipt !== null) && unique(b.waves.map(w => w.window.wave)))
export type Balance = z.infer<typeof BalanceSchema>

export const FiltersSchema = z.strictObject({
  phase: PhaseSchema.optional(), job: jobKey.optional(), slice: sliceKey.optional(), incident: ReasonSchema.optional(),
})
export type Filters = z.infer<typeof FiltersSchema>

export const TargetSchema = z.strictObject({ project: RefSchema, run: RefSchema, edition: RefSchema })
export type Target = z.infer<typeof TargetSchema>
const visible = z.string().min(1).regex(/^[^\u0000-\u001f\u007f-\u009f\u2028\u2029]+$/)
  .refine(value => value.trim().length > 0)
const sdkId = visible.max(512)
const projectName = visible.max(160).refine(name =>
  !/[\\/]/.test(name) && !/^[a-z]:/i.test(name) && name !== '.' && name !== '..')

export const RowSchema = z.strictObject({
  target: TargetSchema, projectName, summary: SummarySchema, generation: GSchema, at: TSchema.nullable(),
}).refine(coordinationInCut).refine(row => [row.summary.next, ...row.summary.reasons].every(a =>
  a.point === null || a.point.generation <= row.generation))
export type Row = z.infer<typeof RowSchema>
export const LiveSchema = z.strictObject({
  target: TargetSchema, frame: FrameSchema, checkedAt: TSchema, estimate: EstimateSchema.nullable(),
}).refine(live => live.estimate === null || (!live.frame.summary.coordination && isOpen(live.frame.summary)))
export type Live = z.infer<typeof LiveSchema>

export const CatalogSchema = z.strictObject({
  rows: z.array(RowSchema), cursor: RefSchema.nullable(), partial: z.boolean(),
  unavailable: NSchema, checkedAt: TSchema, initial: LiveSchema.optional(),
  verifiedPrefix: RefSchema.optional(), progressive: z.literal(true).optional(),
}).refine(c => new Set(c.rows.map(r => r.target.project)).size <= 20 &&
  unique(c.rows.map(r => r.target.project + r.target.run)))
export type Catalog = z.infer<typeof CatalogSchema>

export const PageSchema = z.strictObject({
  target: TargetSchema, through: GSchema, events: z.array(FactSchema).max(50),
  cursor: RefSchema.nullable(), coverage: CoverageSchema,
}).refine(p => (p.cursor === null || p.events.length === 50) && p.events.every((f, i) =>
  f.point.generation <= p.through && (i === 0 || before(p.events[i - 1].point, f.point))))
export type Page = z.infer<typeof PageSchema>

const aligned = ({ first, through }: { first: G, through: G }) =>
  first <= through && (first - 1) % 50 === 0

export const ReplayPageSchema = z.strictObject({
  target: TargetSchema, through: GSchema, first: GSchema, prefix: RefSchema, checkedAt: TSchema,
  frames: z.array(FrameSchema).max(50), cursor: RefSchema.nullable(), coverage: CoverageSchema,
  reused: z.boolean(),
}).refine(p => aligned(p) && p.coverage !== 'legacy' &&
  (p.cursor !== null) === (p.through - p.first >= 50) &&
  p.frames.length === (p.reused ? 0 : Math.min(50, p.through - p.first + 1)) &&
  p.frames.every((f, i) => f.generation === p.first + i && f.summary.coverage !== 'legacy'))
export type ReplayPage = z.infer<typeof ReplayPageSchema>

export const ImpactSchema = z.strictObject({
  predecessors: sliceList, successors: sliceList, missing: sliceList, pending: sliceList,
}).refine(i => {
  const parents = new Set(i.predecessors)
  return i.missing.every(key => parents.has(key)) && i.successors.every(key => !parents.has(key))
})
export type Impact = z.infer<typeof ImpactSchema>

export const DetailSchema = z.strictObject({
  live: LiveSchema, timing: TimingSchema, balance: BalanceSchema.nullable(), impact: ImpactSchema.nullable(),
}).refine(({ live, timing, balance, impact }) => {
  const f = live.frame
  if (live.estimate || f.summary.coverage === 'legacy') return false
  const slices = new Set(f.slices.map(s => s.key))
  const jobs = new Set(f.jobs.map(j => j.key))
  const waves = new Set(f.waves.map(w => w.key))
  const inCut = (p: Point | null) => !p || p.generation <= f.generation
  const spanValid = (s: Span) => (!s.slice || slices.has(s.slice)) && (!s.job || jobs.has(s.job)) &&
    inCut(s.from) && inCut(s.to)
  if (impact && !Object.values(impact).every(keys => keys.every(k => slices.has(k)))) return false
  if (!timing.spans.every(spanValid) || !timing.longest.every(spanValid) || !timing.open.every(spanValid)) return false
  return !balance || (balance.outcome === f.summary.outcome && inCut(balance.receipt) &&
    balance.decisions.every(inCut) && balance.longest.every(spanValid) &&
    balance.corrections.every(c => jobs.has(c.before) && jobs.has(c.after) && inCut(c.point)) &&
    balance.waves.every(w => waves.has(w.window.wave) && inCut(w.window.selected) &&
      inCut(w.window.integrated) && w.longest.every(spanValid) && w.open.every(spanValid)))
})
export type Detail = z.infer<typeof DetailSchema>

export const CodeSchema = z.enum([
  'MISSING', 'INVALID', 'DENIED', 'UNAVAILABLE', 'UNSTABLE', 'INCOMPATIBLE', 'EXPIRED', 'UNLINKED',
])
export type Code = z.infer<typeof CodeSchema>
const version = z.literal(1)
const error = z.strictObject({ version, ok: z.literal(false), code: CodeSchema })
export type Reply<D> = { version: 1, ok: true, data: D } | z.infer<typeof error>
function reply<S extends z.ZodType>(data: S) {
  return z.discriminatedUnion('ok', [z.strictObject({ version, ok: z.literal(true), data }), error])
}

export const CatalogInputSchema = z.strictObject({
  version, workspaceId: sdkId.optional(), filter: z.enum(['all', 'attention']), cursor: RefSchema.optional(),
})
export type CatalogInput = z.infer<typeof CatalogInputSchema>
export const ReadInputSchema = z.strictObject({ version, target: TargetSchema })
export type ReadInput = z.infer<typeof ReadInputSchema>
export const DetailInputSchema = ReadInputSchema.extend({
  generation: GSchema, slice: sliceKey.optional(), job: jobKey.optional(), window: WindowSchema.optional(),
})
export type DetailInput = z.infer<typeof DetailInputSchema>
export const HistoryInputSchema = ReadInputSchema.extend({
  after: NSchema, through: GSchema, filters: FiltersSchema.optional(), cursor: RefSchema.optional(),
}).refine(i => i.after <= i.through)
export type HistoryInput = z.infer<typeof HistoryInputSchema>
export const ReplayInputSchema = ReadInputSchema.extend({
  through: GSchema, first: GSchema, cursor: RefSchema.optional(), prefix: RefSchema.optional(),
}).refine(aligned).refine(i => i.first !== 1 || i.cursor === undefined)
export type ReplayInput = z.infer<typeof ReplayInputSchema>
export const NavigateInputSchema = ReadInputSchema.extend({
  generation: GSchema, gesture: z.literal(true), job: jobKey.optional(),
})
export type NavigateInput = z.infer<typeof NavigateInputSchema>
export const DestinationSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('agent'), agentId: sdkId }),
  z.strictObject({ kind: z.literal('workspace'), workspaceId: sdkId }),
])
export type Destination = z.infer<typeof DestinationSchema>

export const CatalogReplySchema = reply(CatalogSchema)
export const LiveReplySchema = reply(LiveSchema)
export const DetailReplySchema = reply(DetailSchema)
export const PageReplySchema = reply(PageSchema)
export const ReplayPageReplySchema = reply(ReplayPageSchema)
export const DestinationReplySchema = reply(DestinationSchema)
export type CatalogReply = z.infer<typeof CatalogReplySchema>
export type LiveReply = z.infer<typeof LiveReplySchema>
export type DetailReply = z.infer<typeof DetailReplySchema>
export type PageReply = z.infer<typeof PageReplySchema>
export type ReplayPageReply = z.infer<typeof ReplayPageReplySchema>
export type DestinationReply = z.infer<typeof DestinationReplySchema>

// O SDK local propaga campos adicionais das definições. A autorização cabe ao handler.
const catalogDefinition = {
  name: 'monitor.catalog', input: CatalogInputSchema, output: CatalogReplySchema, permissions: ['workspace.read'],
}
const readDefinition = {
  name: 'monitor.read', input: ReadInputSchema, output: LiveReplySchema, permissions: ['workspace.read'],
}
const detailDefinition = {
  name: 'monitor.detail', input: DetailInputSchema, output: DetailReplySchema, permissions: ['workspace.read'],
}
const eventsDefinition = {
  name: 'monitor.events', input: HistoryInputSchema, output: PageReplySchema, permissions: ['workspace.read'],
}
const replayDefinition = {
  name: 'monitor.replay', input: ReplayInputSchema, output: ReplayPageReplySchema, permissions: ['workspace.read'],
}
const navigateDefinition = {
  name: 'monitor.navigate', input: NavigateInputSchema, output: DestinationReplySchema, permissions: ['workspace.read'],
}
const watchDefinition = {
  name: 'monitor.watch', input: ReadInputSchema, event: LiveReplySchema, permissions: ['workspace.read'],
}
export const monitorCatalog = defineRpc(catalogDefinition)
export const monitorRead = defineRpc(readDefinition)
export const monitorDetail = defineRpc(detailDefinition)
export const monitorEvents = defineRpc(eventsDefinition)
export const monitorReplay = defineRpc(replayDefinition)
export const monitorNavigate = defineRpc(navigateDefinition)
export const monitorWatch = defineSubscription(watchDefinition)
