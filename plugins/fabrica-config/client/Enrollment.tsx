import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useRpc } from '@getpaseo/plugin/client'
import { configLocalTargets, type CatalogTarget, type LocalRequest } from '../shared/contract'
import { Box, Button, Copy, Select, row } from './ui'
import { draftTargets, format, localTargets, put } from './model'
import { diagnostic } from './useProject'
import { accessLost } from './useCatalog'
import type { Form } from './fields'

export type Row = Extract<LocalRequest, { op: 'prepare' }>['rows'][number]
export type Entry = Row & { label: string }
type Prepared = Row & { provider: string, reservations: CatalogTarget[] }

export function Enrollment({ form, generation, entries, change }: {
  form: Form, generation: string, entries: Entry[], change: (rows: Entry[]) => void,
}) {
  const prepare = useRpc(configLocalTargets)
  const [prepared, display] = useState<Prepared[]>()
  const [selected, select] = useState<CatalogTarget[]>([])
  const [busy, wait] = useState(false)
  const [error, fail] = useState<string>()
  const active = useRef(false)
  const locked = useRef(false)
  const { saved, draft } = form
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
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
  return <Box tone="accent">
    <Copy kind="heading">Cadastrar no projeto · {entries.length} de 50</Copy>
    <Copy kind="muted">A reserva vem do operador. Cadastrar compartilha o destino com o projeto. O uso em cada perfil exige outra escolha.</Copy>
    {entries.map((entry,i) => <View style={row} key={i}>
      <Copy>{entry.label} · {entry.effort} · {entry.mode}{entry.service ? ' · ' + entry.service : ''}</Copy>
      <Button plain text={'Retirar linha ' + (i+1)} disabled={busy} onPress={() => change(entries.filter(e => e !== entry))} />
    </View>)}
    <Button text="Preparar cadastro" onPress={check} disabled={busy} />
    {busy && <Copy live>Conferindo concessões…</Copy>}
    {error && <Copy live>{error}</Copy>}
    {prepared?.map((item,i) => <View key={i} style={{gap:8}}>
      <Copy kind="bold">{item.provider} · {item.model} · {item.effort} · {item.mode}</Copy>
      {!item.reservations.length && <Copy>Sem concessão para esta conta e serviço. Solicite uma reserva ao operador com fabrica config grant. Esta linha não será gravada.</Copy>}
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
            <Select name={'Dados de ' + id} value={chosen.allowedData} options={bound.allowedData} multi
              choose={values => update(id,{...chosen,allowedData:values as string[]})} />
            {!chosen.allowedData.length && <Copy live>Selecione pelo menos uma classe de dados.</Copy>}
            {bound.cost && <Button text="Declarar preço atestado" selected={!!chosen.cost}
              onPress={() => update(id,{...chosen,cost:chosen.cost ? undefined : bound.cost})} />}
          </>}
        </Box>
      })}
    </View>)}
    {prepared && <Button primary text={'Cadastrar no rascunho · ' + count}
      disabled={!count || selected.some(t => !t.allowedData.length) || busy}
      onPress={() => {
        form.edit(put(draft,'localTargets',[...localTargets(draft),...selected]))
        change([])
      }} />}
  </Box>
}
