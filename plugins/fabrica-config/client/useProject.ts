import { useLayoutEffect, useRef, useState } from 'react'
import { useRpc } from '@getpaseo/plugin/client'
import {
  configRead, configPreview, configApply, configOptions, configStatus, configHistory, configRebind, configDetach,
} from '../shared/contract'
import { changes, reapply, type HistoryItem, type Patch, type Recovery, type Simulation, type Snapshot, type Target } from './model'

type State = {
  snapshot?: Snapshot, draft: Patch, conflict?: Snapshot, review?: Snapshot, example?: Snapshot,
  comparison?: Snapshot, history?: HistoryItem[], catalog?: Target[], recovery?: Recovery & { kind: 'rebind' | 'detach' },
  error?: string, notice?: string, busy?: boolean, offline?: boolean, pending?: string, pendingSession?: string,
}
const empty = (): State => ({ draft: {} })
const loaded = (snapshot: Snapshot): State => ({ snapshot, draft: snapshot.patch })
const messages: Record<string, string> = {
  ACTIVE_CONFLICT: 'Uma demanda aberta ainda depende destas regras. Confira os bloqueios antes de continuar.',
  INCOMPATIBLE: 'Instalação incompatível. Confira o perfil e a versão da Fábrica neste host.',
  PROJECT_RESTRICTION_DENIED: 'A escolha supera uma regra do cadastro pessoal ou da raiz. Reduza o limite ou a seleção.',
  ROUTING_POLICY_EMPTY: 'As restrições não deixam destinos elegíveis. Confira riscos, dados e qualidade.',
  CONFIG_INVALID: 'Cadastro inválido. Confira o padrão pessoal e os limites do projeto.',
  CONFIG_REQUIRED: 'O operador precisa cadastrar o padrão pessoal da Fábrica neste host.',
  CONFIG_UNREADABLE: 'O host não conseguiu ler o cadastro pessoal.',
  RECOVERY_REQUIRED: 'Há uma recuperação pendente. Revise o vínculo e confira o histórico antes de continuar.',
  PROJECT_BINDING_CHANGED: 'A pasta mudou. Confira a identidade antes de recuperar o vínculo.',
  CONFLICT: 'A configuração mudou. Compare os valores e revise outra vez.',
  BUSY: 'O host está concluindo outra operação. Aguarde e revise novamente.',
  ROUTING_REFERENCE_INVALID: 'Confira os destinos, aliases e atividades que ainda os utilizam.',
  OFFLINE: 'Sem conexão. Última leitura preservada. Reconecte e revise antes de aplicar.',
  DENIED: 'Sem acesso. Verifique a gestão do host e o acesso ao projeto no Paseo.',
}
export function diagnostic(code: string) {
  if (Object.hasOwn(messages, code)) return messages[code]
  if (/DENIED|AUTH|PERMISSION|FORBIDDEN/.test(code)) return messages.DENIED
  if (/VERSION/.test(code)) return 'Versão incompatível. Atualize a Fábrica e o editor no host.'
  if (/CATALOG/.test(code)) return 'Catálogo indisponível. Confira o acesso aos provedores e tente novamente.'
  return 'Não foi possível concluir. Confira os ajustes e tente novamente. ' + code
}

// Identificador de repetição da operação, sem função de autorização.
function operationId() {
  return globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const n = Math.floor(Math.random() * 16)
    return (c === 'x' ? n : (n & 3) | 8).toString(16)
  })
}

function failure(reason: unknown) {
  const message = reason instanceof Error ? reason.message : String(reason)
  return /denied|unauthori|forbidden|permission|unauthenticated|access revoked|daemon\.manage/i.test(message)
    ? 'DENIED' : 'OFFLINE'
}

export function useProject(workspaceId: string, visible: boolean) {
  const [state, render] = useState<State>(empty)
  const current = useRef(state)
  const guard = useRef({ active: false, request: 0, reading: false })
  const read = useRpc(configRead)
  const preview = useRpc(configPreview)
  const apply = useRpc(configApply)
  const history = useRpc(configHistory)
  const options = useRpc(configOptions)
  const status = useRpc(configStatus)
  const rebind = useRpc(configRebind)
  const detach = useRpc(configDetach)

  function set(next: State) {
    current.current = next
    render(next)
  }
  function update(delta: Partial<State>) { set({ ...current.current, ...delta }) }
  function fail(code: string, isRead = false) {
    if (isRead && (code === 'PROJECT_BINDING_CHANGED' || code === 'RECOVERY_REQUIRED') &&
      (current.current.recovery?.kind === 'rebind' || current.current.pending)) return
    const blocked = (isRead && code !== 'OFFLINE') || code === 'DENIED' ||
      /AUTH|PERMISSION|FORBIDDEN|BINDING|WORKSPACE|ACCESS_DENIED/.test(code)
    if (blocked) set({ ...empty(), error: code })
    else update({ busy: false, review: undefined, recovery: undefined, error: code, offline: code === 'OFFLINE' })
  }

  async function refresh() {
    const session = guard.current
    const saved = current.current
    if (!session.active || session.reading || saved.busy) return
    session.reading = true
    const epoch = session.request
    const valid = () => session.active && session.request === epoch
    try {
      let result = await read({ workspaceId, ...(saved.snapshot && !saved.pending && !saved.offline
        ? { ifRevision: saved.snapshot.revision } : {}) })
      if (!valid()) return
      if (!result.ok) return fail(result.error, true)
      if (saved.snapshot && result.data.sessionId !== saved.snapshot.sessionId) {
        set(empty())
        if (result.data.unchanged) {
          result = await read({ workspaceId })
          if (!valid()) return
          if (!result.ok) return fail(result.error, true)
        }
      }
      if (result.data.unchanged) return
      const data = result.data as Snapshot
      const latest = current.current
      // Uma releitura do novo vínculo não prova que esta operação específica foi aplicada.
      if (latest.pending && latest.pendingSession === data.sessionId) {
        if (latest.offline) update({ offline: false, error: undefined })
      } else if (!latest.snapshot || latest.snapshot.project !== data.project || latest.snapshot.host !== data.host) {
        set(loaded(data))
      } else if (latest.snapshot.revision === data.revision) {
        update({ offline: false, error: latest.offline ? undefined : latest.error })
      } else if (changes(latest.snapshot.patch, latest.draft).length) {
        update({ conflict: data, review: undefined, recovery: undefined, example: undefined, offline: false, error: undefined })
      } else set({ ...loaded(data), notice: 'Configuração atualizada pelo host.' })
    } catch (reason) {
      if (valid()) fail(failure(reason))
    } finally { session.reading = false }
  }

  useLayoutEffect(() => {
    if (!visible) return
    const session = { active: true, request: 0, reading: false }
    guard.current = session
    update({ busy: false, review: undefined, recovery: undefined })
    void refresh()
    const timer = setInterval(refresh, 2000)
    return () => { session.active = false; clearInterval(timer) }
  }, [visible, workspaceId])

  // Uma ação usa a montagem e a revisão que a originaram. A trava é síncrona inclusive no duplo toque.
  async function run<T extends Patch>(task: () => ReturnType<typeof read>,
    done: (data: T) => void, operation?: string) {
    const session = guard.current
    if (!session.active || current.current !== state || state.busy) return
    const request = ++session.request
    const valid = () => session.active && session.request === request
    update({ busy: true, error: undefined, notice: undefined, pending: operation ?? state.pending,
      pendingSession: operation ? state.snapshot?.sessionId ?? state.recovery?.sessionId : state.pendingSession })
    try {
      const result = await task()
      if (!valid()) return
      update({ busy: false, pending: operation ? undefined : state.pending })
      if (result.ok && state.snapshot && result.data.sessionId !== state.snapshot.sessionId) {
        set(empty())
        void refresh()
      } else if (result.ok) done(result.data as T)
      else {
        fail(result.error)
        if (/CONFLICT|STALE/.test(result.error)) void refresh()
      }
    } catch (reason) {
      if (valid()) fail(failure(reason))
    }
  }
  function edit(draft: Patch) {
    if (!guard.current.active || current.current.busy || current.current.pending) return
    if (current.current.snapshot !== state.snapshot || current.current.conflict) return
    update({ draft, review: undefined, comparison: undefined, example: undefined, notice: undefined, error: state.offline ? 'OFFLINE' : undefined })
  }
  const revision = state.snapshot?.revision
  function review(simulation?: Simulation, restore?: number) {
    if (!revision || state.offline || state.pending || state.conflict) return
    return run<Snapshot>(() => preview({ workspaceId, revision, ...(restore === undefined ? { patch: state.draft } : { restore }),
      ...(simulation ? { simulation } : {}) }), data => {
      if (simulation) update({ example: data })
      else if (restore !== undefined) update({ draft: data.patch, comparison: data, example: undefined, notice: 'Revisão carregada no rascunho.' })
      else update({ review: data, comparison: data })
    })
  }
  function confirm() {
    if (state.offline || state.pending || state.conflict) return
    const id = state.recovery?.retryOperationId ?? operationId()
    if (state.recovery) {
      const receipt = state.recovery
      const rpc = receipt.kind === 'rebind' ? rebind : detach
      return run(() => rpc({ workspaceId, revision: receipt.revision, confirm: true, previewId: receipt.previewId,
        operationId: id }), () => { set(empty()); void refresh() }, id)
    }
    const previewId = state.review?.previewId
    if (!revision || !previewId) return
    return run<Snapshot>(() => apply({ workspaceId, revision, previewId, operationId: id }),
      data => set({ ...loaded(data), notice: 'Alterações aplicadas ao projeto.' }), id)
  }
  return {
    ...state, refresh, edit, reviewChanges: review, confirm,
    compare: () => {
      if (!revision || state.offline || state.pending || state.conflict) return
      return run<Snapshot>(() => preview({ workspaceId, revision, patch: state.draft }),
        data => update({ comparison: data }))
    },
    cancel: () => { if (!state.busy) update({ review: undefined, recovery: undefined }) },
    resolve(keep: boolean) {
      if (current.current !== state || !guard.current.active) return
      if (state.conflict && state.snapshot) set({ ...loaded(state.conflict), draft: keep
        ? reapply(state.snapshot.patch, state.draft, state.conflict.patch) : state.conflict.patch })
    },
    loadHistory: () => run<{ history: HistoryItem[] }>(() => history({ workspaceId }), data => update({ history: data.history })),
    loadOptions: () => run<{ targets: Target[] }>(() => options({ workspaceId }), data => update({ catalog: data.targets })),
    recover: (kind: 'rebind' | 'detach') => run<Recovery>(() => (kind === 'rebind' ? rebind : detach)({ workspaceId }),
      data => update({ recovery: { ...data, kind } })),
    check: () => run<{ applied: boolean }>(() => status({ workspaceId, operationId: state.pending }), data => {
      if (data.applied) set(empty())
      else update({ pending: undefined, notice: 'Sem confirmação. Confira a leitura e revise outra vez.' })
      void refresh()
    }),
  }
}
export type Project = ReturnType<typeof useProject>
