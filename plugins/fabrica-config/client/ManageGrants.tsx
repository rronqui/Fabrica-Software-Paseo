import { useEffect, useRef, useState } from 'react'
import { useRpc } from '@getpaseo/plugin/client'
import { configGrants, type GrantsData, type GrantsRequest } from '../shared/contract'
import { Box, Button, Copy, HelpLabel, NumberField, Sheet } from './ui'
import { changes, format, localTargets } from './model'
import { diagnostic } from './useProject'
import { accessLost } from './useCatalog'
import type { Form } from './fields'

type List = Extract<GrantsData,{op:'list'}>
type Review = Extract<GrantsData,{op:'preview'|'renew'}>

export function ManageGrants({ form }: { form: Form }) {
  const [revision, openFor] = useState<string>()
  const open = revision === form.saved.revision
  // A folha pertence à revisão. O botão permanece montado para receber o foco.
  return <>
    <Button text="Gerenciar autorizações" expanded={open} onPress={() => openFor(form.saved.revision)} />
    {open && <GrantSheet form={form} dismiss={() => openFor(undefined)} />}
  </>
}

function GrantSheet({ form, dismiss }: { form: Form, dismiss: () => void }) {
  const rpc = useRpc(configGrants)
  const [rows, list] = useState<List['rows']>()
  const [review, preview] = useState<Review>()
  const [days, duration] = useState(30)
  const [error, fail] = useState<string>()
  const [busy, wait] = useState(false)
  const active = useRef(false)
  const locked = useRef(false)
  const { saved, draft } = form
  const dirty = !!changes(saved.patch,draft).length
  const scope = { version:1 as const, workspaceId:form.workspaceId, revision:saved.revision }
  useEffect(() => {
    active.current = true
    void run({ ...scope, op: 'list' })
    return () => { active.current = false }
  }, [])
  const validDays = Number.isSafeInteger(days) && days > 0 && Number.isFinite(new Date(Date.now()+days*86400000).getTime())
  function close() {
    if (locked.current) return
    dismiss()
  }
  async function run(input: GrantsRequest | {op:'confirm',previewId:string}) {
    if (locked.current || (dirty && input.op !== 'list')) return
    locked.current = true
    wait(true)
    fail(undefined)
    try {
      if (input.op === 'confirm') {
        if (await form.confirmGrant?.(input.previewId,undefined,true)) dismiss()
        else if (active.current) preview(undefined)
        return
      }
      const result = await rpc(input)
      if (!active.current) return
      if (!result.ok) {
        if (input.op === 'list' && result.error === 'PROJECT_OWNER_REQUIRED') {
          fail('Somente o proprietário pode gerenciar as autorizações deste projeto.')
          return
        }
        throw Error(result.error)
      }
      const { data } = result
      if (data.sessionId !== saved.sessionId) return form.deny()
      if (data.op !== input.op || (data.op !== 'revoke' && data.revision !== saved.revision)) throw Error('CONFLICT')
      if (data.op === 'list') list(data.rows)
      else if (data.op === 'revoke') {
        dismiss()
        form.revoked?.(data.revision)
      } else preview(data)
    } catch (reason) {
      if (!active.current) return
      if (accessLost(reason)) return form.deny()
      preview(undefined)
      fail(diagnostic(reason instanceof Error && /^[A-Z_]+$/.test(reason.message) ? reason.message : 'OFFLINE'))
    } finally {
      locked.current = false
      if (active.current) wait(false)
    }
  }
  const target = review?.target
  const renewing = review?.op === 'renew'
  const used = target && localTargets(saved.patch).some(t => t.id === target.id)
  return <Sheet title={'Autorizações em ' + saved.project} close={close}>
      <Copy>Somente as autorizações da sua conta neste projeto e nas worktrees vinculadas.</Copy>
      {dirty && <Copy live>Aplique ou descarte o rascunho antes de renovar ou revogar.</Copy>}
      {busy && <Copy live>Conferindo autorizações…</Copy>}
      {(error || form.grantError) && <Copy live>{error ?? form.grantError}</Copy>}
      {review && target ? <Box tone={renewing ? 'accent' : 'statusWarning'}>
        <Copy kind="heading">{renewing ? 'Renovar autorização?' : 'Revogar autorização?'}</Copy>
        <Copy>{target.provider} · {target.model} · {target.effort} · {target.service}</Copy>
        <Copy>Modo {target.mode} · Qualidade {target.qualityClass} · {target.allowedData.join(', ')}</Copy>
        {target.cost && <Copy>{format(target.cost.amount)} {target.cost.currency} / {target.cost.unit}</Copy>}
        <Copy>Validade · {new Date(review.expiresAt).toLocaleString('pt-BR')}</Copy>
        {renewing ? <Copy>Ao confirmar, o destino poderá voltar a ser usado de acordo com as regras do projeto.</Copy> :
          <Copy>A revogação vale imediatamente. Você poderá renovar a autorização se o modelo continuar disponível.</Copy>}
        {used && !renewing && <Copy live>Este destino está cadastrado. A revogação pode bloquear atividades e demandas em andamento. Para evitar interrupções, troque o destino nas atividades antes de revogar.</Copy>}
        <Button text={renewing ? 'Confirmar renovação' : 'Confirmar revogação'} disabled={dirty || busy}
          onPress={() => run(renewing ? {op:'confirm',previewId:review.previewId} :
            {...scope,op:'revoke',previewId:review.previewId})} />
        <Button plain text="Voltar à lista" disabled={busy} onPress={() => preview(undefined)} />
      </Box> : <>
        {rows?.length === 0 && <Copy>Nenhuma autorização nesta conta para este projeto.</Copy>}
        {rows?.some(item => !item.active) && <>
          <HelpLabel name="Dias para renovar" hint="Esse prazo começa agora e vale apenas para a autorização que você confirmar." />
          <NumberField name="Dias para renovar" value={days} change={duration} />
          {!validDays && <Copy live>Informe uma quantidade inteira de dias a partir de 1.</Copy>}
        </>}
        {rows?.map(({target:t,expiresAt,active,revokedAt}) => <Box key={t.id}>
          <Copy kind="bold">{t.provider} · {t.model} · {t.effort} · {t.service}</Copy>
          <Copy>{active ? 'Válida até' : revokedAt ? 'Revogada em' : 'Vencida em'} {new Date(revokedAt ?? expiresAt).toLocaleString('pt-BR')}</Copy>
          <Button text={active ? 'Revisar revogação' : 'Revisar renovação'} disabled={busy || dirty || !active && !validDays}
            onPress={() => run(active ? {...scope,op:'preview',id:t.id} : {...scope,op:'renew',id:t.id,days})} />
        </Box>)}
      </>}
      <Button plain text="Cancelar" disabled={busy} onPress={close} />
    </Sheet>
}
