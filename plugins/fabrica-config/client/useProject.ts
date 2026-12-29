import { useLayoutEffect, useRef, useState } from 'react'
import { useRpc } from '@getpaseo/plugin/client'
import {
  configRead, configPreview, configApply, configLocalTargets, configStatus, configHistory, configRebind, configDetach, configGrant,
} from '../shared/contract'
import { changes, reapply, grantDraft, type GrantSelection, type Target, type HistoryItem, type Patch, type Recovery, type Simulation, type Snapshot } from './model'

type State = {
  snapshot?: Snapshot, draft: Patch, conflict?: Snapshot, review?: Snapshot, example?: Snapshot,
  comparison?: Snapshot, history?: HistoryItem[], recovery?: Recovery & { kind: 'rebind' | 'detach' },
  error?: string, invalidTarget?: string, notice?: string, unconfirmed?: boolean,
  busy?: boolean, offline?: boolean, pending?: string, pendingSession?: string,
}
const empty = (): State => ({ draft: {} })
const loaded = (snapshot: Snapshot): State => ({ snapshot, draft: snapshot.patch })
const messages: Record<string, string> = {
  PROJECT_GRANT_REQUIRED: 'A autorização venceu ou foi retirada. Abra Modelos e dados para revisar o acesso.',
  PROJECT_GRANT_RESTRICTED: 'Uma regra obrigatória impede esta combinação. Confira os limites de dados, custo e qualidade.',
  PROJECT_GRANT_CONFLICT: 'A autorização mudou. Consulte as opções novamente antes de confirmar.',
  PROJECT_GRANT_INVALID: 'Confira o serviço, a qualidade, os dados permitidos e a validade.',
  PROJECT_TARGET_EXISTS: 'Esta combinação já está cadastrada. Selecione o modelo na lista do projeto.',
  PROJECT_GRANT_LIMIT: 'Escolha até 50 combinações por revisão.',
  CATALOG_CHANGED: 'A oferta mudou. Mantivemos o rascunho. Confira os destinos e revise novamente.',
  CATALOG_TIMEOUT: 'A consulta não terminou no prazo de até oito segundos. Tente atualizar novamente.',
  CATALOG_BUSY: 'Não houve tempo ou vaga para consultar estes detalhes. Tente atualizar novamente.',
  CATALOG_RATE_LIMIT: 'Espere dez segundos antes de atualizar o mesmo provedor.',
  CATALOG_TOO_LARGE: 'A oferta excede o limite de leitura. Refine a busca ou consulte o operador.',
  CATALOG_STALE: 'A coleta do provedor está antiga. Solicite atualização.',
  CATALOG_EFFORT: 'O provedor não confirmou como controla o esforço.',
  CATALOG_MODE: 'O modo não foi comprovado no despacho.',
  CATALOG_MODEL: 'Modelo não comprovado para execução.',
  CATALOG_UNSELECTABLE: 'O provedor não permite selecionar este modelo.',
  CATALOG_DUPLICATE: 'A oferta é ambígua. Peça ao operador para verificar as duplicatas.',
  CATALOG_AUTHORITY: 'O destino pertence a outro host.',
  CATALOG_INVALID: 'O provedor devolveu dados incompatíveis.',
  ROUTING_COST_BASIS: 'Preços ausentes ou unidades incompatíveis com o teto.',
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
  const grantNotice = useRef<{ revision: string, message: string } | undefined>(undefined)
  const read = useRpc(configRead)
  const preview = useRpc(configPreview)
  const apply = useRpc(configApply)
  const history = useRpc(configHistory)
  const local = useRpc(configLocalTargets)
  const grant = useRpc(configGrant)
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
      } else {
        const notice = grantNotice.current
        grantNotice.current = undefined
        set({ ...loaded(data), notice: notice?.revision === data.revision ? notice.message : 'Configuração atualizada pelo host.' })
      }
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
  async function run<T extends Patch>(task: () => Promise<{ok:true,data:Patch}|{ok:false,error:string,invalidTarget?:string}>,
    done: (data: T) => void, operation?: string) {
    const session = guard.current
    if (!session.active || current.current !== state || state.busy) return
    const request = ++session.request
    const valid = () => session.active && session.request === request
    update({ busy: true, error: undefined, invalidTarget: undefined, notice: undefined, unconfirmed: false, pending: operation ?? state.pending,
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
        if (result.error === 'CATALOG_CHANGED' && result.invalidTarget) update({ invalidTarget: result.invalidTarget })
        if (/CONFLICT|STALE/.test(result.error)) void refresh()
      }
    } catch (reason) {
      if (valid()) fail(failure(reason))
    }
  }
  function edit(draft: Patch) {
    if (!guard.current.active || current.current.busy || current.current.pending) return
    if (current.current.snapshot !== state.snapshot || current.current.conflict) return
    update({ draft, review: undefined, comparison: undefined, example: undefined, invalidTarget: undefined,
      notice: undefined, error: state.offline ? 'OFFLINE' : undefined })
  }
  const revision = state.snapshot?.revision
  function granted(target: Target, nextRevision: string, selection?: GrantSelection) {
    const latest = current.current
    if (!guard.current.active || !latest.snapshot || latest.snapshot !== state.snapshot ||
        latest.conflict || latest.pending || latest.busy || latest.offline) return false
    const draft = grantDraft(latest.snapshot, latest.draft, target, selection)
    const batch = selection && !selection.assignment && ['fixed','prefer'].includes(selection.field)
    update({ snapshot: { ...latest.snapshot, revision: nextRevision }, draft, review: undefined, comparison: undefined,
      invalidTarget: undefined, example: undefined, error: undefined,
      notice: batch ? 'Modelo incluído. Escolha as atividades no lote antes de revisar.' :
        'Escolha no rascunho. Revise as alterações para aplicá-las ao projeto.' })
    return true
  }
  function grantChanged(revision: string, message: string) {
    if (current.current.snapshot?.sessionId !== state.snapshot?.sessionId) return
    if (current.current.snapshot?.revision === revision) return update({ notice: message })
    grantNotice.current = { revision, message }
    void refresh()
  }
  async function confirmGrant(previewId: string, selection?: GrantSelection, renew = false) {
    if (!revision || state.offline || state.pending || state.conflict) return false
    if (renew && state.snapshot && changes(state.snapshot.patch, state.draft).length) return false
    let accepted = false
    await run<{ target: Target, revision: string }>(() => grant({ op: 'confirm', version: 1,
      workspaceId, revision, previewId }), data => {
      if (renew) {
        accepted = true
        grantChanged(data.revision, 'Autorização renovada neste projeto.')
      } else accepted = granted(data.target, data.revision, selection)
    })
    return accepted
  }
  const registration = state.snapshot && changes(state.snapshot.patch, state.draft).includes('localTargets')
  function proposal(revision: string, simulation?: Simulation) {
    const input = { workspaceId, revision, patch: state.draft, ...(simulation ? { simulation } : {}) }
    return registration ? local({ ...input, version: 1, op: 'review' }) : preview(input)
  }
  function review(simulation?: Simulation, restore?: number) {
    if (!revision || state.offline || state.pending || state.conflict) return
    if (restore !== undefined) return run<{patch: Patch}>(() => history({ workspaceId, revision, restore }),
      data => update({ draft: data.patch, comparison: undefined, example: undefined, review: undefined,
        notice: 'Revisão carregada no rascunho. Confira os destinos e as concessões antes de aplicar.' }))
    return run<Snapshot>(() => proposal(revision, simulation), data => {
      if (simulation) update({ example: data })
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
    const input = { workspaceId, revision, previewId, operationId: id }
    return run<Snapshot>(() => registration ? local({ ...input, version: 1, op: 'commit' }) : apply(input),
      data => set({ ...loaded(data), notice: 'Alterações aplicadas ao projeto.' }), id)
  }
  function check() {
    if (!state.pending) return
    const session = guard.current
    const valid = (id: string) => session.active && id === state.pendingSession && current.current.pending === state.pending
    const denied = { ok: false as const, error: 'DENIED' }
    return run<{applied: boolean, latest: Snapshot, entries: HistoryItem[]}>(async () => {
      const receipt = await status({ workspaceId, operationId: state.pending })
      if (!receipt.ok) return receipt
      if (!valid(receipt.data.sessionId)) return denied
      if (receipt.data.applied === true) return receipt
      // Um comprovante ausente não demonstra que a gravação falhou. Manter o
      // bloqueio até conferir o histórico e a política da mesma sessão.
      const log = await history({ workspaceId })
      if (!log.ok) return log
      if (!valid(log.data.sessionId)) return denied
      if (!Array.isArray(log.data.history)) return { ok: false, error: 'RECOVERY_REQUIRED' }
      const latest = await read({ workspaceId })
      if (!latest.ok) return latest
      if (!valid(latest.data.sessionId)) return denied
      if (!latest.data.revision || !latest.data.patch) return { ok: false, error: 'RECOVERY_REQUIRED' }
      return { ok: true, data: { sessionId: latest.data.sessionId, latest: latest.data, entries: log.data.history } }
    }, ({applied, latest, entries}) => {
      if (applied) {
        set(empty())
        void refresh()
        return
      }
      const matches = !changes(latest.patch, state.draft).length
      const notice = 'Sem comprovante da operação. Revisão atual ' + latest.revision.slice(0,8) +
        (entries.length ? ' · Última revisão no histórico ' + entries[0].revision : ' · Histórico vazio') +
        (matches ? '. Os valores salvos coincidem com o rascunho.' : '. Compare os valores antes de revisar novamente.')
      if (!state.snapshot || matches) set({ ...loaded(latest), notice, unconfirmed: true, history: entries })
      else update({ pending: undefined, pendingSession: undefined, offline: false, history: entries, notice, unconfirmed: true,
        review: undefined, comparison: undefined, example: undefined,
        conflict: revision === latest.revision ? undefined : latest })
    })
  }
  return {
    ...state, refresh, edit, reviewChanges: review, confirm, workspaceId, check, granted, confirmGrant,
    revoked: (revision: string) => grantChanged(revision, 'Autorização revogada neste projeto.'),
    deny: () => {
      if (current.current.snapshot !== state.snapshot) return
      ++guard.current.request
      fail('DENIED')
    },
    compare: () => {
      if (!revision || state.offline || state.pending || state.conflict) return
      return run<Snapshot>(() => proposal(revision),
        data => update({ comparison: data }))
    },
    cancel: () => { if (!state.busy) update({ review: undefined, recovery: undefined }) },
    resolve(keep: boolean) {
      if (current.current !== state || !guard.current.active) return
      if (state.conflict && state.snapshot) set({ ...loaded(state.conflict), draft: keep
        ? reapply(state.snapshot.patch, state.draft, state.conflict.patch) : state.conflict.patch })
    },
    loadHistory: () => run<{ history: HistoryItem[] }>(() => history({ workspaceId }), data => update({ history: data.history })),
    recover: (kind: 'rebind' | 'detach') => run<Recovery>(() => (kind === 'rebind' ? rebind : detach)({ workspaceId }),
      data => update({ recovery: { ...data, kind } })),
  }
}
export type Project = ReturnType<typeof useProject>
