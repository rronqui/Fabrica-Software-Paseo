import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useRpc } from '@getpaseo/plugin/client'
import { configLocalTargets, type CatalogTarget, type LocalRequest } from '../shared/contract'
import { Box, Button, Copy, HelpLabel, Select, row } from './ui'
import { draftTargets, format, localTargets, put, type GrantSelection } from './model'
import { Grant } from './Grant'
import { diagnostic } from './useProject'
import { accessLost } from './useCatalog'
import type { Form } from './fields'

export type Row = Extract<LocalRequest, { op: 'prepare' }>['rows'][number]
export type Entry = Row & { label: string }
type Prepared = Row & { provider: string, reservations: CatalogTarget[] }

export function Enrollment({ form, generation, entries, change, selection, close }: {
  form: Form, generation: string, entries: Entry[], change?: (rows: Entry[]) => void,
  selection?: GrantSelection, close?: () => void,
}) {
  const prepare = useRpc(configLocalTargets)
  const [prepared, display] = useState<Prepared[]>()
  const [owner, authorize] = useState(false)
  const [selected, select] = useState<CatalogTarget[]>([])
  const [busy, wait] = useState(false)
  const [error, fail] = useState<string>()
  const active = useRef(false)
  const locked = useRef(false)
  const { saved, draft } = form
  useEffect(() => {
    active.current = true
    if (selection) void check()
    return () => { active.current = false }
  }, [])
  const known = draftTargets(saved, draft)
  async function check() {
    if (locked.current) return
    locked.current = true
    wait(true)
    fail(undefined)
    try {
      const result = await prepare({ op: 'prepare', version: 1, generation, workspaceId: form.workspaceId,
        revision: saved.revision, rows: entries.map(({label,...row}) => row) })
      if (!active.current) return
      if (!result.ok) throw Error(result.error)
      if (result.data.sessionId !== saved.sessionId) return form.deny()
      if (result.data.op !== 'prepare' || result.data.revision !== saved.revision) throw Error('CONFLICT')
      authorize(!!result.data.canGrant)
      display(result.data.rows)
      select([])
    } catch (reason) {
      if (!active.current) return
      if (accessLost(reason)) return form.deny()
      fail(diagnostic(reason instanceof Error && /^[A-Z_]+$/.test(reason.message) ? reason.message : 'OFFLINE'))
    } finally {
      locked.current = false
      if (active.current) wait(false)
    }
  }
  function update(id: string, change?: CatalogTarget) {
    const next = selected.filter(t => t.id !== id)
    select(change ? [...next,change] : next)
  }
  const count = selected.length
  const permission = (item: Prepared, index: number) => {
    if (!owner || !form.confirmGrant) return <Copy>Sem concessão para esta combinação. Peça ao proprietário que autorize o uso neste projeto.</Copy>
    if (entries.length > 1) return <Copy>Para autorizar uma nova combinação, abra o modelo pela atividade ou prepare apenas uma linha.</Copy>
    const { label, ...entry } = entries[index]
    return <Grant form={form} generation={generation} entry={entry} provider={item.provider}
      selection={selection} close={close ?? (() => change?.([]))} />
  }
  if (selection) {
    const item = prepared?.[0]
    if (!item) return error ? <>
      <Copy live>{error}</Copy>
      <Button text="Tentar novamente" disabled={busy} onPress={check} />
    </> : <Copy live>Conferindo autorizações…</Copy>
    if (!item.reservations.length) return permission(item,0)
    return <>{item.reservations.map(t => <Box key={t.id}>
      <Copy>Serviço {t.service} · Qualidade {t.qualityClass} · {format(t.allowedData)}</Copy>
      {t.cost && <Copy>Preço · {format(t.cost.amount)} {t.cost.currency} / {t.cost.unit}</Copy>}
      {known.some(candidate => candidate.id === t.id) ? <Copy>Já cadastrado. Confira os destinos disponíveis para este modelo.</Copy> :
        !t.allowedData.includes(selection.dataClass) ? <Copy>A autorização não cobre a classe {selection.dataClass}. Em Avançado, confira a classe da simulação.</Copy> :
        <Button primary text={'Usar ' + t.service + ' no rascunho'} onPress={() => {
          form.granted?.(t,saved.revision,selection)
          close?.()
        }} />}
    </Box>)}</>
  }
  return <Box tone="accent">
    <Copy kind="heading">Cadastrar no projeto · {entries.length} de 50</Copy>
    <Copy kind="muted">Cadastrar compartilha o destino com o projeto. Escolha as atividades depois, em cada perfil.</Copy>
    {entries.map((entry,i) => <View style={row} key={i}>
      <Copy>{entry.label} · {entry.effort} · {entry.mode}{entry.service ? ' · ' + entry.service : ''}</Copy>
      <Button plain text={'Retirar linha ' + (i+1)} disabled={busy} onPress={() => change?.(entries.filter(e => e !== entry))} />
    </View>)}
    <Button text="Preparar cadastro" onPress={check} disabled={busy} />
    {busy && <Copy live>Conferindo concessões…</Copy>}
    {error && <Copy live>{error}</Copy>}
    {prepared?.map((item,i) => <View key={i} style={{gap:8}}>
      <Copy kind="bold">{item.provider} · {item.model} · {item.effort} · {item.mode}</Copy>
      {!item.reservations.length && permission(item,i)}
      {item.reservations.map(bound => {
        const id = bound.id
        const chosen = selected.find(t => t.id === id)
        const exists = known.some(t => t.id === id)
        return <Box key={id}>
          <Copy kind="bold">{bound.service} · {id}</Copy>
          <Copy>Qualidade atestada · {bound.qualityClass}</Copy>
          <Copy>Dados autorizados · {format(bound.allowedData)}</Copy>
          <Copy>Preço · {bound.cost ? format(bound.cost.amount) + ' ' + bound.cost.currency + ' / ' + bound.cost.unit : 'Não informado'}</Copy>
          <Button text={exists ? 'Já cadastrado' : 'Incluir ' + bound.service} disabled={exists || !chosen && count >= 50}
            selected={!!chosen} onPress={() => update(id,chosen ? undefined : bound)} />
          {chosen && <>
            <HelpLabel name="Classes de dados" context={'Dados de ' + bound.service} hint="Só as classes selecionadas poderão usar este destino." />
            <Select name={'Dados de ' + id} value={chosen.allowedData} options={bound.allowedData} multi
              choose={values => update(id,{...chosen,allowedData:values as string[]})} />
            {!chosen.allowedData.length && <Copy live>Selecione pelo menos uma classe de dados.</Copy>}
            {bound.cost && <Button text="Declarar preço atestado" selected={!!chosen.cost} help="Permite comparar o preço com o teto de custo."
              onPress={() => update(id,{...chosen,cost:chosen.cost ? undefined : bound.cost})} />}
          </>}
        </Box>
      })}
    </View>)}
    {prepared?.some(item => item.reservations.length > 0) && <Button primary text={'Cadastrar no rascunho · ' + count}
      disabled={!count || selected.some(t => !t.allowedData.length) || busy}
      onPress={() => {
        form.edit(put(draft,'localTargets',[...localTargets(draft),...selected]))
        change?.([])
      }} />}
  </Box>
}
