import type {
  Balance, Coverage, Estimate, Fact, Filters, Frame, Impact, Key, ProductionDetail, ProductionRow, Timing, WaveWindow, Window,
} from '../shared/contract'

interface Attempt {
  assignmentId: string
  workspaceId: string
  executionId?: string
  choice?: { provider: string }
  adapter: string
  hostId: string
  authority: string
  runId: string
  correlation: string
  cwd: string
  started: string
  state: string
  executionProof?: {
    kind: string
    hostId: string
    workspaceId: string
    cwd: string
    assignmentId: string
    runId: string
    correlation: string
    invalidated?: unknown
  }
}

interface Transition {
  generation: number
  at: string
  facts: readonly unknown[]
}

interface Snapshot {
  version: number
  value: {
    root: string
    runId: string
    integrity?: string
    routing?: {
      plan: { replaces?: { runId: string, reference: string, generation: number } }
      replacedTip?: string
      graph: readonly unknown[]
      dataClass: string
      kind?: string
    }
    jobs?: Attempt[]
    slices?: readonly unknown[]
    waves?: readonly unknown[]
    trees?: {
      cwd: string
      workspaceId?: string
      archived?: boolean
      removed?: boolean
      owned?: boolean
      creation?: { hostId: string, authority: string }
    }[]
  }
}

export type Cut = {
  snapshot: Snapshot
  edition: string | null
  frames: Snapshot[]
  transitions: Transition[]
  coverage: 'full' | 'legacy'
}
export type Stamp = { directory: string, identity: string, generation: number, tip: string }
export type Found = { runId: string, status: 'ok' | 'legacy' | 'invalid' | 'unavailable' }

export const version: string
export function selfCheck(): boolean
export function listRunIds(root: string): string[]
export function listMonitorRuns(root: string): Found[]
export function monitorStamp(root: string, runId: string): Stamp | null
export function readMonitorRun(root: string, runId: string, yieldAfter?: () => boolean): Cut
export function confirmMonitorRun(root: string, runId: string, cut: Cut, expected?: Stamp): boolean
export function monitorReference(root: string, runId: string, cut: Cut): string
export function projectProduction(cut: Cut, options: {
  alias: Key, generation?: number, evidence?: boolean
}): Omit<ProductionRow, 'target' | 'projectName' | 'replaces'> & { evidence?: ProductionDetail['evidence'] }
export function projectMonitor(cut: Cut, options: { alias: Key, generation?: number }): Frame
export function monitorImpact(frame: Frame, slice: Key): Impact
export function monitorHistory(cut: Cut, options: {
  after: number, through: number, offset: number, limit: number, filters?: Filters, production?: boolean
}): { events: Fact[], nextOffset: number | null, coverage: Coverage }
export function monitorWaveWindow(cut: Cut, generation: number, wave: Key): WaveWindow
export function monitorTiming(cut: Cut, generation: number, window?: Window): Timing
export function monitorBalance(cut: Cut, generation: number, window?: Window): Balance | null
export function monitorEstimate(cut: Cut, cycles: Cut[], mode: 'live' | 'replay' | 'stale' | 'catalog'): Estimate | null
