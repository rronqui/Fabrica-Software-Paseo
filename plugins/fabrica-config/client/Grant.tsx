import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useRpc } from '@getpaseo/plugin/client'
import { configGrant, type GrantData } from '../shared/contract'
import { Box, Button, Copy, HelpLabel, Input, NumberField, Select, row } from './ui'
import { draftTargets, format, value, type GrantSelection } from './model'
import { diagnostic } from './useProject'
import { accessLost } from './useCatalog'
import type { Form } from './fields'
import type { Row } from './Enrollment'

const validId = (name: string) => /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$/.test(name) &&
  !['constructor','prototype'].includes(name)

export function Grant({ form, generation, entry, provider, selection, close }: {
  form: Form, generation: string, entry: Row, provider: string, selection?: GrantSelection, close: () => void,
}) {
  const request = useRpc(configGrant)
  const { saved, draft } = form
  const targets = draftTargets(saved,draft)
  const classes = [...new Set(targets.flatMap(t => t.allowedData))]
  const [allowedData, allow] = useState([selection?.dataClass ?? saved.risks.low.dataClass ?? classes[0]])
  const [service, change] = useState(entry.service ?? targets.find(t => t.provider === provider)?.service ??
    (validId(provider) ? provider : 'paseo'))
  const [qualityClass, quality] = useState<number>()
  const rules = ['restrictions.', ...(selection?.risk ? ['profiles.' + selection.risk + '.restrictions.'] : [])]
  const min = Math.max(1, ...rules.map(p => Number(value(saved,draft,p+'minQualityClass') ?? 1)))
  const max = Math.min(3, ...rules.map(p => Number(value(saved,draft,p+'maxQualityClass') ?? 3)))
  const blocked = selection && !allowedData.includes(selection.dataClass)
    ? 'Inclua a classe de dados usada nesta atividade (' + selection.dataClass + ').'
    : qualityClass && (qualityClass < min || qualityClass > max)
      ? 'Qualidade incompatível com o perfil. Confira os limites em Atividades e risco.' : undefined
  const [days, duration] = useState(30)
  const [price, setPrice] = useState('')
  const [unit, setUnit] = useState('')
  const [currency, setCurrency] = useState('')
  const amount = Number(price.replace(',','.'))
  const validPrice = !price || /^\d+([,.]\d+)?$/.test(price) && Number.isFinite(amount) &&
    /^[A-Z]{3}$/.test(currency) && validId(unit)
  const [advanced, expand] = useState(false)
  const [preview, review] = useState<Extract<GrantData,{op:'preview'}>>()
  const [error, fail] = useState<string>()
  const [busy, wait] = useState(false)
  const active = useRef(false)
  const locked = useRef(false)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])

  async function submit() {
    if (!qualityClass || blocked || locked.current || !form.confirmGrant) return
    locked.current = true
    wait(true)
    fail(undefined)
    try {
      if (preview) {
        if (await form.confirmGrant(preview.previewId,selection)) close()
        else if (active.current) review(undefined)
        return
      }
      const result = await request({ op:'preview', version:1, workspaceId:form.workspaceId, revision:saved.revision,
        generation, ...entry, service, qualityClass, allowedData, days,
        ...(price && {cost:{amount,unit,currency}}) })
      if (!active.current) return
      if (!result.ok) throw Error(result.error)
      if (result.data.sessionId !== saved.sessionId) return form.deny()
      if (result.data.op !== 'preview' || !result.data.previewId || result.data.revision !== saved.revision)
        throw Error('CONFLICT')
      review(result.data)
    } catch (reason) {
      if (!active.current) return
      if (accessLost(reason)) return form.deny()
      const code = reason instanceof Error && /^[A-Z_]+$/.test(reason.message) ? reason.message : 'OFFLINE'
      fail(diagnostic(code))
    } finally {
      locked.current = false
      if (active.current) wait(false)
    }
  }
  if (preview) {
    const t = preview.target
    return <Box tone="accent">
      <Copy kind="heading">Autorizar em {saved.project}?</Copy>
      <Copy>{t.provider} · {t.model} · {t.effort}</Copy>
      <Copy>Serviço {t.service} · Modo {t.mode} · Qualidade {t.qualityClass}</Copy>
      <Copy>Dados · {t.allowedData.join(', ')}</Copy>
      <Copy>Preço · {t.cost ? format(t.cost.amount) + ' ' + t.cost.currency + ' / ' + t.cost.unit : 'Não informado'}</Copy>
      <Copy>Válida até {new Date(preview.expiresAt).toLocaleString('pt-BR')}</Copy>
      <Copy>A autorização vale imediatamente para sua conta neste projeto e nas worktrees vinculadas. Os outros projetos e o padrão pessoal permanecem iguais.</Copy>
      <Copy>O cadastro e a escolha ficam no rascunho até você revisar e aplicar.</Copy>
      <Button primary text="Confirmar autorização" disabled={busy} onPress={submit} />
      <Button plain text="Voltar e ajustar" disabled={busy} onPress={() => review(undefined)} />
      {error && <Copy live>{error}</Copy>}
    </Box>
  }
  if (busy) return <Copy live>Preparando a revisão da autorização…</Copy>
  const validDays = Number.isSafeInteger(days) && days > 0 && Number.isFinite(new Date(Date.now()+days*86400000).getTime())
  return <Box>
    <Copy kind="heading">Autorizar neste projeto</Copy>
    <HelpLabel name="Qualidade declarada" hint="A classe precisa atender aos limites da atividade. A classe 3 é a mais alta." />
    <View style={row}>
      {[1,2,3].map(n => <Button key={n} name={'Qualidade ' + n} text={String(n)} style={{ flex: 1, minWidth: 64 }} disabled={busy}
        selected={n === qualityClass} onPress={() => quality(n)} />)}
    </View>
    <HelpLabel name="Classes de dados permitidas" hint="Apenas tarefas com essas classes de dados poderão usar a combinação." />
    <Select name="Dados permitidos" multi options={classes} value={allowedData} choose={v => allow(v as string[])} />
    {!allowedData.length && <Copy live>Escolha pelo menos uma classe de dados.</Copy>}
    <Button plain text={advanced ? 'Ocultar ajustes' : 'Serviço, validade e preço'}
      help={service + (validDays ? ' · ' + days + (days === 1 ? ' dia' : ' dias') : '')}
      expanded={advanced} onPress={() => expand(!advanced)} />
    {advanced && <>
      <HelpLabel name="Serviço" hint="O serviço distingue ofertas do mesmo modelo e esforço." />
      <Input name="Serviço" text={service} change={change} />
      {!validId(service) && <Copy live>Comece por uma letra ou número. Use até 101 letras, números, pontos, hífens ou sublinhados.</Copy>}
      <HelpLabel name="Validade em dias" hint="Depois desse prazo será preciso renovar a autorização." />
      <NumberField name="Validade em dias" value={days} change={duration} />
      {!validDays && <Copy live>Use um número inteiro de dias a partir de 1.</Copy>}
      <HelpLabel name="Preço por unidade (opcional)" hint="Declare o preço comprovado para comparar a oferta com o teto de custo." />
      <Input name="Preço por unidade" numeric text={price} placeholder="Não informado" change={setPrice} />
      {!!price && <>
        <HelpLabel name="Moeda" hint="Só é possível comparar preços na mesma moeda." />
        <Input name="Moeda" text={currency} placeholder="Ex. USD" change={s => setCurrency(s.toUpperCase())} />
        <HelpLabel name="Unidade de cobrança" hint="Use a mesma unidade das outras ofertas para comparar os preços." />
        <Input name="Unidade de cobrança" text={unit} placeholder="Ex. token" change={setUnit} />
        {!validPrice && <Copy live>Informe um preço a partir de zero, uma moeda de três letras e uma unidade sem espaços.</Copy>}
      </>}
    </>}
    {!advanced && (!validId(service) || !validDays || !validPrice) && <Copy live>Revise serviço, validade e preço.</Copy>}
    {blocked && <Copy live>{blocked}</Copy>}
    <Button primary text="Revisar autorização" disabled={busy || !!blocked || !qualityClass || !validId(service) || !validDays || !validPrice || !allowedData.length}
      onPress={submit} />
    {(error || form.grantError) && <Copy live>{error ?? form.grantError}</Copy>}
  </Box>
}
