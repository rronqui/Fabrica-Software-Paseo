import type { ProductionRow as Observation, ProductionUsageEntry as Usage } from '../shared/contract'
import { count, identity, inQueue, median, ratio } from './production'
import { duration, stamp } from './theme'

function reviewIntervals(row: Observation) {
  const groups = new Map<string, { start: number, end: number }[]>()
  for (const span of row.metrics?.waits ?? []) {
    if (span.phase !== 'review' || span.coverage !== 'full' || !span.start || !span.end) continue
    const start = Date.parse(span.start), end = Date.parse(span.end)
    if (!(start <= end) || (row.deliveredAt && end > Date.parse(row.deliveredAt)) ||
        (row.summary.opened && start < Date.parse(row.summary.opened))) continue
    const list = groups.get(span.kind) ?? []
    list.push({ start, end })
    groups.set(span.kind, list)
  }
  return [...groups.values()].flatMap(list => {
    const merged: typeof list = []
    for (const span of list.sort((a, b) => a.start - b.start)) {
      const previous = merged.at(-1)
      if (previous && span.start < previous.end) previous.end = Math.max(span.end, previous.end)
      else merged.push(span)
    }
    return merged
  })
}

function decision(row: Observation) {
  const base = row.metrics?.decisions
  return base?.coverage === 'full' ? base.interventions : null
}

function money(currency: string, amount: number) {
  const symbol = currency === 'USD' ? 'US$' : currency === 'BRL' ? 'R$' : currency
  return symbol + ' ' + amount.toFixed(2).replace('.', ',')
}

// A mesma observação pode vir repetida. Um vínculo contraditório não sustenta um total.
function ledger(rows: Observation[]) {
  const unique = new Map<string, { row: Observation, entry: Usage }>()
  const conflicts = new Set<Observation>()
  for (const row of rows) {
    const usage = row.metrics?.usage
    if (usage?.coverage !== 'full') continue
    for (const entry of usage.entries) {
      const key = JSON.stringify([entry.source, entry.currency, entry.session, entry.attempt])
      const old = unique.get(key)
      if (!old) unique.set(key, { row, entry })
      else if (old.row !== row || JSON.stringify(old.entry) !== JSON.stringify(entry)) {
        conflicts.add(old.row)
        conflicts.add(row)
      }
    }
  }
  return [...unique.values()].filter(item => !conflicts.has(item.row))
}

function cache(entries: Usage[]) {
  const groups = new Map<string, { eligible: number, reused: number, samples: number }>()
  for (const e of entries) {
    if (!e.convention || e.eligible == null || e.eligible <= 0 || e.reused == null ||
        e.reused < 0 || e.reused > e.eligible) continue
    const item = groups.get(e.convention) ?? { eligible: 0, reused: 0, samples: 0 }
    item.eligible += e.eligible
    item.reused += e.reused
    item.samples++
    groups.set(e.convention, item)
  }
  return [...groups].map(([name, g]) => 'Cache · ' + name + ' · ' + ratio(g.reused, g.eligible) +
    '% · ' + g.reused + ' de ' + g.eligible + ' tokens elegíveis · ' + count(g.samples, 'registro'))
}

export function indicators(rows: Observation[]) {
  const deliveries = rows.filter(r => inQueue(r, 'delivered'))
  const intervals = deliveries.flatMap(reviewIntervals)
  const lines: string[] = []
  if (intervals.length) lines.push('Espera na revisão · mediana ' +
    duration(median(intervals.map(s => s.end - s.start))) + ' · ' + count(intervals.length, 'intervalo'))
  if (deliveries.length) {
    const known = deliveries.map(decision).filter(n => n != null)
    const excluded = deliveries.length - known.length
    lines.push('Sem intervenção humana · ' + (known.length
      ? known.filter(n => n === 0).length + ' de ' + known.length : 'indisponível') +
      ' · ' + excluded + (excluded === 1 ? ' excluída' : ' excluídas'))
  }
  const records = ledger(rows)
  // A numeração identifica a sessão apenas nesta amostra, sem publicar a referência de origem.
  const sessions = new Map<string, number>()
  for (const { entry } of records) {
    if (!sessions.has(entry.session)) sessions.set(entry.session, sessions.size + 1)
  }
  const sessionLabel = (entry: Usage) => 'Sessão ' + sessions.get(entry.session)
  const byDemand = new Map<Observation, Usage[]>()
  const amounts = new Map<string, Map<Observation, number>>()
  for (const { row, entry } of records) {
    const entries = byDemand.get(row) ?? []
    entries.push(entry)
    byDemand.set(row, entries)
    const byRow = amounts.get(entry.currency) ?? new Map<Observation, number>()
    byRow.set(row, (byRow.get(row) ?? 0) + entry.amount)
    amounts.set(entry.currency, byRow)
  }
  let observed = false
  for (const [currency, byRow] of amounts) {
    const sum = (items: Observation[]) => items.reduce((n, r) => n + (byRow.get(r) ?? 0), 0)
    const covered = deliveries.filter(r => byRow.has(r))
    if (covered.length) {
      observed = true
      const total = sum(covered)
      lines.push('Custo confirmado · ' + money(currency, total) + ' · ' +
        money(currency, total / covered.length) + ' por entrega · ' + covered.length + ' de ' + deliveries.length)
    }
    for (const [filter, label] of [['open', 'Abertas'], ['administrative', 'Sem entrega · administrativas'],
      ['adverse', 'Sem entrega · adversas']]) {
      const group = rows.filter(r => byRow.has(r) && inQueue(r, filter))
      if (group.length) lines.push(label + ' · gasto observado ' + money(currency, sum(group)))
    }
  }
  if (!observed) lines.push('Custo por entrega indisponível · sem amostra integral confirmada.')
  const rates = cache(records.map(r => r.entry))
  lines.push(...(rates.length ? rates : ['Cache indisponível · sem base elegível confirmada.']))
  const contributors = new Map<string, string[]>()
  for (const row of rows) {
    const details: string[] = []
    const metrics = row.metrics
    if (row.deliveredAt) details.push('Recibo · ' + stamp(row.deliveredAt))
    if (row.initialRoute) details.push('Rota ' + (row.initialRoute === 'short' ? 'curta' : 'completa'))
    for (const span of reviewIntervals(row)) details.push('Revisão · ' +
      stamp(new Date(span.start).toISOString()) + ' até ' + stamp(new Date(span.end).toISOString()))
    const value = decision(row)
    if (metrics?.decisions) details.push(value == null ? 'Intervenções sem cobertura completa' : 'Intervenções · ' + value)
    if (metrics?.humanPauseMs != null) details.push('Pausa humana · ' + duration(metrics.humanPauseMs))
    if (metrics?.humanEffortMs != null) details.push('Esforço humano medido · ' + duration(metrics.humanEffortMs))
    const entries = byDemand.get(row) ?? []
    if (metrics?.usage && !entries.length) details.push('Consumo sem cobertura confirmada')
    const totals = new Map<string, { session: string, currency: string, amount: number }>()
    for (const e of entries) {
      const key = sessionLabel(e) + ' · ' + e.currency
      const total = totals.get(key) ?? { session: sessionLabel(e), currency: e.currency, amount: 0 }
      total.amount += e.amount
      totals.set(key, total)
    }
    for (const { session, currency, amount } of totals.values()) {
      details.push(session + ' · ' + money(currency, amount))
    }
    for (const e of entries) details.push([sessionLabel(e), e.model, 'Tentativa ' + e.attempt,
      money(e.currency, e.amount),
      e.input != null && 'Entrada ' + e.input, e.output != null && 'Saída ' + e.output,
    ].filter(Boolean).join(' · '))
    details.push(...cache(entries))
    contributors.set(identity(row.target), details)
  }
  return { lines, contributors }
}
