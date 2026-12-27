import type { expect as check, test as register } from 'vitest'
import {
  BalanceSchema, CatalogReplySchema, FrameSchema, ReplayInputSchema, ReplayPageSchema,
  type Fact, type Frame, type Row,
} from './contract'
import { changes, freshness, initialState, rankRows, reduceMonitor } from './model'

export default {
  test: { include: ['shared/checks.ts'], globals: true, passWithNoTests: false },
}

// O carregador de configuração também avalia o módulo, antes de instalar as globais.
declare const test: typeof register
declare const expect: typeof check
if (typeof test === 'function' && typeof expect === 'function') {
  const project = 'A'.repeat(43)
  const target = { project, run: 'B'.repeat(43), edition: 'C'.repeat(43) }
  const at = '2026-12-27T14:09:00.000Z'
  const frame = (generation: number): Frame => ({
    generation, at,
    summary: {
      alias: 'D1', kind: 'real', opened: at, phase: 'implementation', outcome: 'open',
      group: 'normal', impact: 0, waitingSince: null, coverage: 'full', reasons: [],
      next: { verb: 'next', role: 'coordinator', slice: null, reason: null, point: null },
    },
    route: ['preparation', 'implementation'], stages: ['RED'], waves: [], jobs: [],
    slices: [{
      key: 'A', dependsOn: [], state: 'ready', reason: null, impact: 0,
      stages: ['RED', 'GREEN'], jobs: [], point: null,
    }],
    capacity: 2, occupied: 0, active: 0, remaining: 8, integrated: 0, total: 1, gaps: [],
  })

  test('valida o catálogo vazio v1 e recusa extensões em profundidade', () => {
    const data = { rows: [], cursor: null, partial: false, unavailable: 0, checkedAt: at }
    const reply = { version: 1, ok: true, data }
    expect(CatalogReplySchema.parse(reply)).toEqual(reply)
    expect(CatalogReplySchema.safeParse({ ...reply, version: 2 }).success).toBe(false)
    const value = frame(1)
    expect(FrameSchema.safeParse({ ...value, slices: [{ ...value.slices[0], path: 'extra' }] }).success).toBe(false)
    expect(FrameSchema.safeParse({ ...value, slices: [{ ...value.slices[0], dependsOn: ['B'] }] }).success).toBe(false)
  })

  test('replay confere alinhamento, quantidade, ordem, cursor, prefixo e reuso', () => {
    const input = { version: 1, target, through: 101, first: 51 }
    const frames = Array.from({ length: 50 }, (_, index) => frame(51 + index))
    const page = {
      target, through: 101, first: 51, prefix: 'D'.repeat(43), checkedAt: at,
      frames, cursor: 'E'.repeat(43), coverage: 'full', reused: false,
    }
    expect(ReplayInputSchema.parse(input)).toEqual(input)
    expect(ReplayInputSchema.safeParse({ ...input, first: 50 }).success).toBe(false)
    expect(ReplayPageSchema.parse(page)).toEqual(page)
    expect(ReplayPageSchema.safeParse({ ...page, frames: [], reused: true }).success).toBe(true)
    expect(ReplayPageSchema.safeParse({ ...page, first: 101, frames: [frame(101)], cursor: null }).success).toBe(true)
    for (const patch of [
      { frames: [] }, { frames: [...frames].reverse() }, { frames: [...frames, frame(101)] },
      { frames: [{ ...frames[0], snapshot: {} }, ...frames.slice(1)] },
      { prefix: 'inválido' }, { cursor: null }, { reused: true },
    ]) expect(ReplayPageSchema.safeParse({ ...page, ...patch }).success).toBe(false)
  })

  test('C29 preserva na onda a espera de D recortada das 14h09 às 14h24', () => {
    const end = '2026-12-27T14:24:00.000Z'
    const selected = { generation: 6, position: 2 }
    const integrated = { generation: 10, position: 3 }
    const window = { wave: 'W2', from: at, to: end, selected, integrated, coverage: 'full', gaps: [] }
    const wait = {
      kind: 'dependency', slice: 'D', job: null, from: { generation: 5, position: 1 }, to: integrated,
      start: at, end, ms: 900000, leftClipped: true, rightClipped: false, coverage: 'partial',
    }
    const wave = { window, longest: [wait], open: [], coverage: 'partial' }
    const balance = {
      waves: [wave], outcome: 'delivered', receipt: { generation: 12, position: 0 },
      decisions: [], corrections: [], longest: [wait], question: 'dependency', coverage: 'partial',
    }
    expect(BalanceSchema.parse(balance).waves[0].longest[0]).toEqual(wait)
    for (const patch of [{ end: null, to: null, ms: null }, { ms: 180000 }, { coverage: 'full' }]) {
      const invalid = { ...wave, longest: [{ ...wait, ...patch }] }
      expect(BalanceSchema.safeParse({ ...balance, waves: [invalid] }).success).toBe(false)
    }
  })

  test('ordena demandas distintas e procura somente nos nomes, aliases e papéis visíveis', () => {
    const row: Row = { target, projectName: 'Núcleo', summary: frame(1).summary, generation: 1, at }
    const decision: Row = {
      ...row, target: { ...target, run: 'F'.repeat(43) },
      summary: { ...row.summary, group: 'decision', alias: 'D2' },
    }
    expect(rankRows([row, decision, decision], 'NUCLEO', false)).toEqual([decision, row])
    expect(rankRows([row, decision], 'coordenador', true)).toEqual([decision])
    expect(rankRows([row], project, false)).toEqual([])
  })

  test('mantém lacuna e ordena abertura e resolução por ponto', () => {
    const failure: Fact = {
      type: 'failure', at, point: { generation: 2, position: 1 }, reason: 'proof',
      slice: 'A', job: null, related: null,
    }
    const resolved: Fact = {
      ...failure, type: 'resolved', point: { generation: 3, position: 0 }, related: failure.point,
    }
    expect(changes([resolved, failure, failure], 1, 3, 'partial'))
      .toEqual({ events: [failure, resolved], partial: true })
  })

  test('expira a confirmação aos 15 s e ignora respostas de um canal revogado', () => {
    const state = reduceMonitor(initialState('host', 'area'), {
      type: 'context', host: 'host', workspace: 'area', target,
    })
    const value = { target, frame: frame(4), checkedAt: at, estimate: null }
    const current = reduceMonitor(state, { type: 'receive', epoch: state.epoch, now: 100, value })
    expect(freshness(current, 15099)).toBe('live')
    expect(freshness(current, 15100)).toBe('stale')
    const denied = reduceMonitor(current, { type: 'revoke' })
    expect(reduceMonitor(denied, { type: 'receive', epoch: state.epoch, now: 200, value })).toEqual(denied)
    expect(denied.shown).toBeNull()
  })
}
