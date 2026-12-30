import type { PluginTheme } from '@getpaseo/plugin'
import type { Action, Coordination, Coverage, Fact, Job, Phase, ProductionRow, Reason, Role, Span, Stage, Status, Summary } from '../shared/contract'

export function layoutFor(width: number, fontScale: number, compact: boolean): 'compact' | 'medium' | 'wide' {
  const available = width / Math.max(1, fontScale)
  return compact || available < 700 ? 'compact' : available < 1100 ? 'medium' : 'wide'
}

export function monitorTheme(theme: PluginTheme) {
  return { colors: theme.colors, gap: 8, target: 48, title: 22, body: 16, meta: 14 } as const
}

export const phases: Record<Phase, string> = {
  preparation: 'Preparação', implementation: 'Implementação', integration: 'Integração',
  review: 'Revisão', validation: 'Validação', promotion: 'Promoção', closed: 'Encerramento',
  unknown: 'Estado não reconhecido',
}
export const stages: Record<Stage, string> = {
  draft: 'Rascunho', requirements: 'Requisitos', architecture: 'Arquitetura', RED: 'Testes RED',
  accept: 'Aceite dos testes', GREEN: 'Implementação GREEN', integration: 'Integração',
  'review-technical': 'Revisão técnica', 'review-requirements': 'Revisão de requisitos',
  validate: 'Validação', promote: 'Promoção', unknown: 'Etapa não reconhecida',
}
export const roles: Record<Role | Coordination['role'], string> = {
  operator: 'Operador',
  owner: 'Responsável', coordinator: 'Coordenador', reviewer: 'Revisor', developer: 'Desenvolvedor',
  validator: 'Validador', architect: 'Arquiteto', author: 'Autor', unknown: 'Papel não reconhecido',
}
const coordinatedStages: Record<Coordination['stage'], string> = {
  planning: 'Planejamento', implementation: 'Implementação', review: 'Revisão', validation: 'Validação',
  delivery: 'Entrega', release: 'Publicação da versão', deployment: 'Implantação', closure: 'Encerramento',
}
export function currentStage(s: Summary) {
  return s.coordination ? coordinatedStages[s.coordination.stage] : phases[s.phase]
}

export function pendingLabels(row: ProductionRow | undefined, until: string | null) {
  return (row?.pendingCoordination ?? []).map(({ stage, role, status, at }) => {
    const label = status === 'failed' ? 'Falha' : 'Aguardando'
    const origin = [coordinatedStages[stage], roles[role], label].join(' · ')
    if (!at) return origin + ' · início sem confirmação'
    if (row?.summary.group === 'closed') return origin + ' no encerramento · início em ' + stamp(at)
    return origin + (until && Date.parse(until) >= Date.parse(at) ? ' há ' + elapsed(at, until) : ' · início em ' + stamp(at))
  })
}

export function coordinationLabel(c: Coordination, next?: Action) {
  const label = { running: 'Em andamento', waiting: 'Aguardando', failed: 'Falha', passed: 'Etapa concluída' }
  const closed = next?.verb === 'blocked' && next.reason === 'correction' ? 'Encerrada · impedimento pendente' : 'Encerrada'
  const result = c.stage === 'closure' && c.status === 'passed' ? closed : label[c.status]
  return ['Coordenação externa', roles[c.role], result].join(' · ')
}
// A atividade mais recente pode pertencer a outra etapa. No encerramento
// a própria legenda já indica a pendência.
export function coordinationWarning(s: Summary) {
  if (s.coordination && s.group !== 'closed' && [s.next, ...s.reasons].some(a =>
    a.verb === 'blocked' && a.role === 'coordinator' && !a.slice && a.reason === 'correction')) {
    return 'Impedimento pendente na coordenação externa'
  }
}
export const reasons: Record<Reason, string> = {
  requirement: 'Requisito pendente', review: 'Revisão', promotion: 'Promoção', dependency: 'Dependência',
  capacity: 'Vaga', resource: 'Recurso compartilhado', proof: 'Prova', correction: 'Correção',
  revalidation: 'Revalidação', conflict: 'Conflito', absence: 'Ausência confirmada',
  uncertain: 'Vínculo incerto', missing: 'Marco ausente', clock: 'Relógio inconsistente',
  gap: 'Lacuna de histórico', legacy: 'Registro antigo', ineligible: 'Sem base comparável',
  unknown: 'Causa desconhecida',
}
export const status: Record<Status, string> = {
  pending: '○ Pendente', waiting: '○ Aguardando', ready: '◇ Pronta', reserved: '◷ Reserva de vaga',
  reconciling: '? Reconciliação em curso', active: '▶ Em execução', completed: '✓ Conclusão coletada',
  absent: '− Ausência confirmada', failed: '! Falha', invalid: '! Prova inválida', refuted: '× Refutada',
  blocked: '⊘ Bloqueada', redReview: '◷ Aguarda aceite dos testes', green: '◇ Implementação GREEN',
  proved: '✓ Prova aprovada', stale: '↩ Exige revalidação', integrated: '✓ Integrada',
  unknown: '? Estado não reconhecido',
}
export const proofs: Record<Job['proof'], string> = {
  passed: 'Prova aprovada', failed: 'Prova falhou', invalid: 'Prova inválida',
  pending: 'Prova pendente', unknown: 'Prova desconhecida',
}
export const coverage: Record<Coverage, string> = {
  full: 'Cobertura completa', partial: 'Cobertura parcial', legacy: 'Resumo antigo',
  unknown: 'Cobertura desconhecida',
}
export const facts: Record<Fact['type'], string> = {
  open: 'Abertura', phase: 'Mudança de fase', attempt: 'Tentativa', failure: 'Falha',
  resolved: 'Resolução registrada', decision: 'Decisão', wait: 'Espera iniciada', resume: 'Retomada',
  reentry: 'Reentrada', refute: 'Refutação', integration: 'Integração', finish: 'Encerramento',
  waveSelected: 'Seleção da onda', waveIntegrated: 'Integração da onda', unknown: 'Evento não reconhecido',
}
export const kinds: Record<Span['kind'], string> = {
  dependency: 'Dependência', human: 'Pausa humana', operational: 'Espera operacional',
  execution: 'Execução', correction: 'Correção',
}
const instructions: Record<Action['verb'], string> = {
  answer: 'Responder ao requisito',
  accept: 'Avaliar o aceite dos testes antes da implementação',
  promote: 'Decidir sobre a promoção para concluir a entrega',
  resume: 'Rever a condição para retomar o trabalho', next: 'Verificar a próxima etapa disponível',
  request: 'Solicitar a próxima atividade', retry: 'Avaliar nova tentativa',
  blocked: 'Resolver o bloqueio antes de prosseguir', done: 'Fluxo encerrado',
  unknown: 'Próxima ação não reconhecida',
}
export function actionRole(a: Action) {
  return a.verb === 'done' && a.role === 'unknown' ? '' : roles[a.role]
}
export function describe(a: Action) {
  return [a.slice ? 'Fatia ' + a.slice : 'Demanda', actionRole(a),
    instructions[a.verb],
    a.reason && reasons[a.reason]].filter(Boolean).join(' · ')
}

export function tone(colors: PluginTheme['colors'], state: Status) {
  switch (state) {
    case 'active': return colors.accent
    case 'integrated': case 'proved': return colors.statusSuccess
    case 'refuted': case 'invalid': case 'failed': return colors.statusDanger
    case 'reserved': case 'blocked': case 'redReview': case 'reconciling': case 'stale':
      return colors.statusWarning
    default: return colors.foreground
  }
}

export function stamp(t: string | null) {
  if (!t) return 'sem horário'
  const [date, time] = t.split('T')
  return date.split('-').reverse().join('/') + ' ' + time.slice(0, 8) + ' UTC'
}

export function duration(ms: number | null) {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return 'indisponível'
  if (ms < 1000) return ms + ' ms'
  const seconds = Math.floor(ms / 1000)
  return [Math.floor(seconds / 3600) && Math.floor(seconds / 3600) + ' h',
    Math.floor(seconds / 60) % 60 && Math.floor(seconds / 60) % 60 + ' min',
    seconds % 60 && seconds % 60 + ' s'].filter(Boolean).join(' ')
}

export function elapsed(from: string | null, to: string | null) {
  return duration(from && to ? Date.parse(to) - Date.parse(from) : null)
}
