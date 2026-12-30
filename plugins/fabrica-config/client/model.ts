export type Risk = 'low' | 'high'
export type Patch = Record<string, unknown>
export type Aliases = Record<string, string>
export type Tier = { upTo: number, limit: number }
export type Target = {
  id: string, adapter: string, authority: string, provider: string, service: string, model: string,
  effort: string | null, mode: string, qualityClass: number, allowedData: string[],
  cost?: { amount: number, currency: string, unit: string },
}
export type Config = Patch & { targets: Target[], aliases?: Aliases, restrictions: { capacity: number } }
export const localTargets = (draft: Patch) => (draft.localTargets ?? []) as Target[]
export const draftTargets = (saved: Snapshot, draft: Patch) => [...saved.base.targets, ...localTargets(draft)]
// A autorização de um destino local só amplia a oferta para a escolha.
// O motor continua verificando o ID e as restrições de cada combinação.
export function providerScope(saved: Snapshot, draft: Patch, risk?: Risk) {
  const personal = field(saved.base,'restrictions.allowedProviders')
  const root = saved.rootRestrictions?.allowedProviders
  const registered = saved.base.targets.filter(t => !Array.isArray(personal) || personal.includes(t.provider))
  const active = new Set(saved.config.targets.map(t => t.id))
  const local = localTargets(draft).filter(t => active.has(t.id) || !localTargets(saved.patch).some(old => old.id === t.id))
  const known = [...new Set([...registered,...local].map(t => t.provider))]
  const project = field(draft,'restrictions.allowedProviders')
  const profile = risk && value(saved,draft,'profiles.' + risk + '.restrictions.allowedProviders')
  const permits = (id: string) => !Array.isArray(root) || root.includes(id)
  const projectAllows = (id: string) => !Array.isArray(project) || project.includes(id)
  const allowed = known.filter(id => permits(id) && projectAllows(id) &&
    (!Array.isArray(profile) || profile.includes(id)))
  return { allowed, known, permits, projectAllows }
}
export const targetName = (t: Target) => [t.provider, t.model, t.effort, t.service].filter(Boolean).join(' · ')
export function displayChoice(saved: Snapshot, draft: Patch, item: unknown): string {
  if (Array.isArray(item)) return item.map(entry => displayChoice(saved, draft, entry)).join(', ') || 'Nenhum'
  if (record(item) && typeof item.model === 'string' && typeof item.id === 'string' && Array.isArray(item.allowedData)) {
    const target = item as Target
    return [targetName(target), 'Qualidade ' + target.qualityClass, target.allowedData.join(', '),
      target.cost && format(target.cost.amount) + ' ' + target.cost.currency + ' / ' + target.cost.unit].filter(Boolean).join(' · ')
  }
  const key = record(item) ? item.target : item
  if (typeof key === 'string' && key.startsWith('local-')) {
    const t = [...localTargets(draft), ...localTargets(saved.patch)].find(t => t.id === key)
    if (t) return targetName(t)
  }
  return format(item)
}
export type GrantSelection = {
  risk?: Risk, field: 'general'|'default'|'fixed'|'prefer'|'restriction', assignment?: string, dataClass: string,
}

// A proposta é revisada em conjunto. Não modificar o documento pessoal nem os limites da pasta.
export function grantDraft(saved: Snapshot, draft: Patch, target: Target, selection?: GrantSelection): Patch {
  const { id, provider } = target
  const inherited = saved.base.targets.some(t => t.id === id)
  let next = draft
  if (!inherited) {
    const local = localTargets(draft)
    next = put(next, 'localTargets', [...local.filter(t => t.id !== id), target])
  }
  if (!selection) return next
  const { risk, field: kind, assignment } = selection
  const include = (key: string, entry: string) => {
    const list = value(saved, next, key)
    if (Array.isArray(list) && !list.includes(entry)) next = put(next, key, [...list, entry])
  }
  // A lista pessoal de provedores é ampliada pelo motor só para este ID autorizado.
  for (const key of ['allowedProviders', 'allowedTargets']) {
    const path = 'restrictions.' + key
    if (field(next, path) !== undefined) include(path, key === 'allowedProviders' ? provider : id)
  }
  if (kind === 'general') next = put(next, 'prefer', { target: id })
  if (!risk) return next
  const prefix = 'profiles.' + risk + '.'
  include(prefix + 'restrictions.allowedTargets', id)
  include(prefix + 'restrictions.allowedProviders', provider)
  if (kind === 'default') return put(next, prefix + 'defaultTarget', id)
  if (assignment && (kind === 'fixed' || kind === 'prefer'))
    return put(next, prefix + kind + 'ByAssignment.' + assignment, id)
  return next
}
type Eligibility = { assignment: string, sliceId?: string, targets: string[], preferred?: string,
  selected?: string | null, reason?: string, alternatives?: string[], blockers?: string[], cost?: Target["cost"] }
type Projection = {
  ceiling: number, initialCapacity: number, eligibility: Eligibility[], error?: string, dataClass?: string,
  optimization?: { mode: string, sampleCount: number, recommended: number, reason?: string },
}
export type Hypothesis = { slices: number, route: 'full' | 'short', risk: Risk, dataClass: string }
export type Simulation = Hypothesis | { runId: string }
export type Snapshot = {
  project: string, host: string, sessionId: string, revision: string, base: Config, config: Config, patch: Patch,
  warnings: string[], expansions: string[], legacyPrefer?: Patch, worktree: boolean, rootRestrictions?: Patch,
  risks: Record<Risk, Projection>, previewId?: string,
  plans?: string[], requestedDefault?: number,
  simulation?: Projection & {
    previous?: Eligibility[], previousError?: string, at?: number, partial?: boolean,
    minimum: number, limit: number, margin: number, firstWave?: string[],
    route: 'short' | 'full', risk: Risk, sliceCount: number, autonomy: string,
  },
  impacts: { runId: string, route: string, veto: boolean, reason?: string, autonomy?: string }[],
}
export type HistoryItem = { revision: number, at: string, fields: string[] }
export type Recovery = { retryOperationId?: string,
  previous: string, project: string, revision: string, previewId: string, sessionId: string, host: string,
  warnings: string[], impacts: Snapshot['impacts'], previousPatch: Patch, nextPatch: Patch, after?: Snapshot,
}

export const sections = ['Visão geral', 'Modelos e dados', 'Atividades e risco', 'Execução',
  'Limites e custos', 'Comparar padrão', 'Histórico'] as const
export const sectionIcons = ['LayoutDashboard', 'Boxes', 'ListChecks', 'Workflow', 'Gauge', 'Columns2', 'History']
export const risks = { low: 'Baixo risco', high: 'Alto risco' }
export const activities: Record<string, string> = {
  draft: 'Elaboração', requirements: 'Requisitos', architecture: 'Arquitetura',
  RED: 'Teste RED', GREEN: 'Implementação GREEN', 'review-technical': 'Revisão técnica',
  'review-requirements': 'Revisão de requisitos', validate: 'Validação',
}
export const limits: Record<string, string> = {
  allowedProviders: 'Provedores permitidos', allowedTargets: 'Destinos permitidos',
  allowedData: 'Classes de dados', minQualityClass: 'Qualidade mínima', maxQualityClass: 'Qualidade máxima',
  capacity: 'Máximo de vagas', limit: 'Limite de atribuições', maxCost: 'Teto de custo',
}
export const selectors: Record<string, string> = {
  target: 'Destino', provider: 'Provedor', service: 'Serviço', model: 'Modelo', effort: 'Esforço',
  mode: 'Modo', qualityClass: 'Qualidade', authority: 'Autoridade', adapter: 'Adaptador',
}
const labels: Record<string, string> = {
  ...limits, ...activities, ...selectors,
  autonomy: 'Autonomia', default: 'Vagas iniciais', workspace: 'Ambiente de trabalho',
  'parallelism.mode': 'Paralelismo', 'optimization.mode': 'Otimização', increaseAfter: 'Sucessos para aumentar',
  decreaseFactor: 'Fator de redução', tiers: 'Faixas por tamanho', strategy: 'Estratégia',
  parallelism: 'Paralelismo', optimization: 'Otimização', profiles: 'Perfis', sizing: 'Faixas', restrictions: 'Restrições',
  aliases: 'Apelidos locais', prefer: 'Preferência do projeto', defaultTarget: 'Destino fixo padrão',
  localTargets: 'Destinos locais', allowedData: 'Classes de dados', cost: 'Preço', unit: 'Unidade', currency: 'Moeda', amount: 'Valor',
  fixedByAssignment: 'Destinos fixos', preferByAssignment: 'Preferências por atividade',
}
const choices: Record<string, string> = {
  manual: 'Manual', advance: 'Avançar', recover: 'Recuperar', shared: 'Pasta compartilhada',
  worktree: 'Worktree Git', adaptive: 'Adaptativo', static: 'Estático',
  auto: 'Aplicar automaticamente', observe: 'Observar', off: 'Desligada', balanced: 'Equilibrada', fixed: 'Fixa',
}
export function label(path: string) {
  const key = path.split('.').at(-1)!
  return labels[path] ?? labels[key] ?? key
}
export function title(path: string) {
  const risk = riskOf(path)
  return (risk ? risks[risk] + ' · ' : '') + label(path)
}
export function riskOf(path: string): Risk | undefined {
  if (path.startsWith('profiles.')) return path.split('.')[1] as Risk
}
export function section(path: string) {
  if (path.startsWith('profiles.')) return 2
  if (path === 'aliases' || path === 'prefer' || path === 'localTargets' || path.startsWith('restrictions.allowed')) return 1
  return path.startsWith('sizing.') || path.startsWith('restrictions.') && path !== 'restrictions.capacity' ? 4 : 3
}

export function record(input: unknown): input is Patch {
  return !!input && typeof input === 'object' && !Array.isArray(input)
}
export function format(value: unknown): string {
  if (value === null) return 'Sem regra local'
  if (value === undefined) return 'Não informado'
  if (Array.isArray(value)) return value.map(format).join(', ') || 'Nenhum'
  if (record(value)) {
    if ('upTo' in value) return 'Até ' + value.upTo + ' → ' + value.limit
    return Object.entries(value).map(([k, v]) => label(k) + ' ' + format(v)).join(' · ') || 'Nenhum'
  }
  if (typeof value === 'number') return String(value).replace('.', ',')
  return Object.hasOwn(choices, String(value)) ? choices[String(value)] : String(value)
}
export function norm(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
}
export function field(input: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, key) => record(node) ? node[key] : undefined, input)
}
export function put(input: Patch, path: string, value?: unknown): Patch {
  const [key, ...rest] = path.split('.')
  const output = { ...input }
  const child = input[key]
  const change = rest.length ? put(record(child) ? child : {}, rest.join('.'), value) : value
  if (change === undefined || record(change) && !Object.keys(change).length) delete output[key]
  else output[key] = change
  return output
}
// Preferências compostas e faixas são unidades de edição. Apelidos admitem pontos no ID.
export function paths(patch: Patch, prefix = ''): string[] {
  return Object.entries(patch).flatMap(([key, value]) => {
    const path = prefix + key
    return record(value) && !['aliases', 'prefer'].includes(path) ? paths(value, path + '.') : [path]
  })
}
function ordered(input: unknown): unknown {
  return record(input) ? Object.fromEntries(Object.keys(input).sort().map(key => [key, ordered(input[key])])) : input
}
export function changes(before: Patch, after: Patch) {
  return [...new Set([...paths(before), ...paths(after)])].filter(path =>
    JSON.stringify(ordered(field(before, path))) !== JSON.stringify(ordered(field(after, path))))
}
export function reapply(before: Patch, draft: Patch, current: Patch) {
  return changes(before, draft).reduce((next, path) => put(next, path, field(draft, path)), current)
}
const defaults: Patch = { autonomy: 'manual', 'parallelism.increaseAfter': 2, 'parallelism.decreaseFactor': 0.5 }
export function value(snapshot: Snapshot, patch: Patch, path: string) {
  const selected = field(patch, path)
  if (path === 'prefer') return selected === null ? snapshot.base.prefer :
    selected ?? snapshot.legacyPrefer ?? snapshot.base.prefer
  if (selected === null) return defaults[path]
  return selected ?? field(snapshot.base, path) ?? defaults[path]
}
export function origin(snapshot: Snapshot, patch: Patch, path: string) {
  if (field(patch, path) !== undefined) return 'Este projeto'
  return path === 'prefer' && snapshot.legacyPrefer ? 'Legado do cadastro pessoal' : 'Padrão pessoal'
}
export function reset(snapshot: Snapshot, patch: Patch, path: string) {
  return put(patch, path, path === 'prefer' && snapshot.legacyPrefer ? null : undefined)
}
export function issue(snapshot: Snapshot, draft: Patch): { path: string, message: string } | undefined {
  const get = (path: string) => value(snapshot, draft, path)
  const max = Number(get('restrictions.capacity'))
  const personal = snapshot.base.restrictions.capacity
  if (max > personal) return { path: 'restrictions.capacity', message: 'O teto pessoal é de ' + personal + ' vagas.' }
  if (Number(get('parallelism.default')) > max) return {
    path: 'parallelism.default', message: get('parallelism.default') + ' solicitadas · ' + max + ' permitidas. Reduza as vagas iniciais.',
  }
  for (const key of paths(draft)) {
    const n = field(draft, key)
    if (Array.isArray(n) && !n.length) return { path: key, message: 'Selecione pelo menos uma opção.' }
    if (typeof n === 'number' && (!Number.isFinite(n) || (key.endsWith('maxCost') ? n < 0 :
      key.endsWith('decreaseFactor') ? n <= 0 || n >= 1 : !Number.isSafeInteger(n) || n < 1))) {
      return { path: key, message: key.endsWith('decreaseFactor') ? 'Use um fator maior que 0 e menor que 1.' :
        key.endsWith('maxCost') ? 'Informe um valor a partir de zero.' : 'Informe um número inteiro positivo.' }
    }
  }
  for (const prefix of ['', 'profiles.low.', 'profiles.high.']) {
    const path = prefix + 'restrictions.'
    if (Number(get(path + 'minQualityClass')) > Number(get(path + 'maxQualityClass')))
      return { path: path + 'minQualityClass', message: 'A qualidade mínima supera a máxima.' }
  }
  const tiers = get('sizing.tiers') as Tier[]
  if (tiers.some(({ upTo, limit }, i) => !Number.isSafeInteger(upTo) || !Number.isSafeInteger(limit) ||
    upTo <= (tiers[i - 1]?.upTo ?? 0) || limit < (tiers[i - 1]?.limit ?? 1))) {
    return { path: 'sizing.tiers', message: 'Aumente o fim de cada faixa sem reduzir o orçamento.' }
  }
}
export function presets(snapshot: Snapshot, draft: Patch) {
  const get = (path: string) => value(snapshot, draft, path)
  const max = Number(get('restrictions.capacity'))
  // O ambiente e as obrigações de roteamento também valem para trabalhos abertos.
  const balanced = ['parallelism.default', 'parallelism.mode', 'parallelism.increaseAfter',
    'parallelism.decreaseFactor', 'optimization.mode'].reduce((next, path) => put(next, path), draft)
  const high = snapshot.base.targets.filter(target => target.effort === 'high' && target.qualityClass === 3 &&
    snapshot.risks.low?.eligibility?.every(row => row.targets.includes(target.id)) &&
    (get('profiles.low.restrictions.allowedTargets') as string[]).includes(target.id))
  const quality = put(put(put(put(put(draft, 'profiles.low.preferByAssignment'),
    'profiles.low.fixedByAssignment'), 'profiles.low.strategy', 'fixed'),
    'profiles.low.defaultTarget', high[0]?.id), 'profiles.low.restrictions.minQualityClass', 3)
  const conservative = { ...draft, autonomy: 'manual',
    parallelism: { workspace: get('parallelism.workspace'), mode: 'static', default: 1 },
    restrictions: { ...draft.restrictions as Patch, capacity: 1 }, optimization: { mode: 'off' } }
  return [
    { name: 'Equilibrado', icon: 'Scale', help: 'Retoma a operação herdada e mantém os limites.',
      draft: balanced, blocked: issue(snapshot, balanced)?.message },
    { name: 'Econômico', icon: 'Leaf', help: '2 vagas, teto de até 4. O custo total pode variar.',
      draft: put(put(draft, 'parallelism.default', 2), 'restrictions.capacity', Math.min(max, 4)),
      blocked: max < 2 && 'Exige pelo menos 2 vagas.' },
    { name: 'Desempenho', icon: 'Gauge', help: '5 vagas para atividades independentes.',
      draft: put(draft, 'parallelism.default', 5), blocked: max < 5 && 'Exige pelo menos 5 vagas.' },
    { name: 'Alta qualidade', icon: 'Gem', help: 'Qualidade 3 e High fixo em baixo risco.',
      draft: quality, blocked: (high.length !== 1 || Number(get('profiles.low.restrictions.maxQualityClass')) < 3)
        && 'Requer um único High elegível com qualidade 3.' },
    { name: 'Conservador', icon: 'Shield', help: 'Manual, 1 vaga fixa, sem otimização.', draft: conservative },
    { name: 'Personalizado', icon: 'SlidersHorizontal', help: 'Abre os ajustes avançados.' },
  ]
}
