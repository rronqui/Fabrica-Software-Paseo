import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Box, Button, Copy, Input, Select, Sheet, between, row } from './ui'
import { activities, draftTargets, format, localTargets, norm, put, risks,
  type Aliases, type Risk, type Target } from './model'
import { diagnostic } from './useProject'
import { useCatalog } from './useCatalog'
import { Enrollment, type Entry } from './Enrollment'
import type { Form } from './fields'
import type { CatalogData, CatalogModel, CatalogRequest } from '../shared/contract'

type Choice = Extract<CatalogData,{op:'choices'}>['choices'][number]
type Field = Extract<CatalogRequest,{op:'choices'}>['field']
type PickerProps = {
  form: Form, name: string, current: unknown, risk?: Risk, assignment?: string,
  field: Field, choose: (target: string, assignments: string[], exclusions?: Record<string,string>) => void, autoFocus?: boolean,
}
const statuses = {
  ready: 'Pronto', disabled: 'Desabilitado', unavailable: 'Indisponível',
  discovering: 'Em descoberta', invalid: 'Resposta inválida',
}
const causes: Record<string,string> = {
  SHORT_ROUTE: 'Fora da rota curta.', QUALITY_OUTSIDE: 'Qualidade fora dos limites desta atividade.', DATA_DENIED: 'A classe de dados não está autorizada.',
  EXACT_MISMATCH: 'Uma regra fixa exige outro destino.', PROJECT_RESTRICTION_DENIED: 'Requer ajustar o perfil ou conferir os limites pessoais.',
  ROUTING_REFERENCE_INVALID: 'Confira o cadastro e as referências.',
}
export const reason = (code: string) => causes[code] ?? diagnostic(code)
const effortName = (t: Target) => t.effort ?? 'Gerenciado pelo provedor'
function age(time: string | null) {
  if (!time || !Number.isFinite(Date.parse(time))) return 'horário desconhecido'
  const minutes = Math.floor((Date.now() - Date.parse(time))/60000)
  return minutes < -1 ? 'verifique o relógio' : minutes <= 0 ? 'agora' : 'há ' + minutes + ' min'
}

export function TargetPicker(props: PickerProps) {
  const [open, show] = useState(false)
  const { current, name, form } = props
  const close = () => show(false)
  return <>
    <Button text={current == null ? 'Selecionar destino' : format(current)} name={name + ' · ' + format(current)}
      icon="ChevronDown" expanded={open} autoFocus={props.autoFocus} onPress={() => show(true)} />
    {open && <Sheet title={name} close={close}>
      <Catalog key={form.saved.sessionId} form={form} picker={props} close={close} />
      <Button text="Cancelar" plain onPress={close} />
    </Sheet>}
  </>
}

type Selection = { effort:string, mode:string, service:string }
function Combination({ model, add, count, choose, previous }: {
  previous?: Selection
  model: CatalogModel, add: (entry:Entry) => void, count: number, choose: (s:Selection) => void
}) {
  const [initial] = useState(previous)
  const keepEffort = initial?.effort && model.efforts.includes(initial.effort)
  const keepMode = initial?.mode && model.modes.includes(initial.mode)
  const [effort, selectEffort] = useState(keepEffort ? initial.effort : model.efforts.length === 1 ? model.efforts[0] : '')
  const [mode, selectMode] = useState(keepMode ? initial.mode : model.modes.length === 1 ? model.modes[0] : '')
  const [service, suggest] = useState(initial?.service ?? '')
  useEffect(() => { choose({effort,mode,service}) }, [effort,mode,service])
  const valid = !service || /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$/.test(service) && !['constructor','prototype'].includes(service)
  return <Box>
    <Copy kind="heading">{model.label}</Copy>
    <Copy>{model.provider} · {model.id}</Copy>
    {!!model.issue && <Copy>{reason(model.issue)}</Copy>}
    {!!initial?.effort && !keepEffort && <Copy live>O esforço anterior não está disponível neste modelo.</Copy>}
    {!!initial?.mode && !keepMode && <Copy live>O modo anterior não está disponível neste provedor.</Copy>}
    <Copy>Esforço</Copy>
    {model.efforts.length ? <Select name="Esforço anunciado" value={effort || undefined} options={model.efforts}
      choose={v => selectEffort(String(v))} /> : <Copy>{reason('CATALOG_EFFORT')}</Copy>}
    <Copy>Modo</Copy>
    {model.modes.length ? <Select name="Modo anunciado" value={mode || undefined} options={model.modes}
      choose={v => selectMode(String(v))} /> : <Copy>{reason('CATALOG_MODE')}</Copy>}
    {!!mode && mode !== model.defaultMode && <Copy>{reason('CATALOG_MODE')}</Copy>}
    <Input name="Sugerir serviço (opcional)" text={service} change={suggest} />
    {!valid && <Copy>Use letras, números, ponto, hífen ou sublinhado.</Copy>}
    <Button text="Adicionar combinação" disabled={!!model.issue || !valid || !effort || !mode ||
      mode !== model.defaultMode || count >= 50}
      onPress={() => add({model:model.ref,label:model.provider + ' · ' + model.id,effort,mode,...(service && {service})})} />
  </Box>
}

export function Catalog({ form, picker, close }: { form: Form, picker?: PickerProps, close?: () => void }) {
  const { saved, draft } = form
  const [expanded, expand] = useState(false)
  const [explore, browse] = useState(false)
  const [text, type] = useState('')
  const [search, filter] = useState('')
  const [provider, focus] = useState('')
  const [detail, open] = useState<{generation:string, model:string}>()
  const [selection, selectFields] = useState<Selection>()
  const [revealed, reveal] = useState('')
  const [listing, listPage] = useState<string[]>([])
  const [services, servicePage] = useState<string[]>([])
  const [pages, page] = detail ? [services, servicePage] as const : [listing, listPage] as const
  const [scope, chooseScope] = useState<Risk>('low')
  const [route, changeRoute] = useState<'full'|'short'>('full')
  const [group, changeGroup] = useState('')
  const [cart, update] = useState<{generation:string, entries:Entry[]}>()
  const [conditions, constrain] = useState<{effort?:string,mode?:string}>({})
  const targets = draftTargets(saved,draft)
  const risk = picker?.risk ?? scope
  const classes = [...new Set(targets.flatMap(t => t.allowedData))]
  const dataClass = group || saved.risks[risk].dataClass || classes[0]
  const context = { risk, dataClass, route, patch: draft, field: picker?.field ?? 'general' as const,
    ...(picker?.assignment && { assignments: [picker.assignment] }) }
  const input = { version: 1 as const, workspaceId: form.workspaceId, revision: saved.revision }
  const cursor = pages.at(-1)
  function reset() { listPage([]); servicePage([]); focus(''); open(undefined); constrain({}); update(undefined) }
  function tab(all: boolean) { reset(); browse(all); type(''); filter('') }
  useEffect(() => {
    if (text === search) return
    const timer = setTimeout(() => { page([]); filter(text) },250)
    return () => clearTimeout(timer)
  },[text,search])
  const aliases = {...saved.base.aliases,...draft.aliases as Aliases}
  let current = typeof picker?.current === 'string' ? picker.current : undefined
  for (let i=0; current && i<32 && Object.hasOwn(aliases,current); i++) current=aliases[current]
  const query: CatalogRequest = detail ? { ...input,op:'detail',...context,...detail,cursor } :
    explore ? { ...input,op:'browse',search,cursor,provider:provider || undefined,...conditions } :
      { ...input,op:'choices',...context,search,cursor,current }
  const { data, busy, error, notice, refresh } = useCatalog(form,query,reset,!!cart)
  const listKey = JSON.stringify([data?.generation,query])
  const limit = revealed === listKey ? 30 : 5
  const entries = cart?.entries ?? []
  const stale = !!data && !!cart && data.generation !== cart.generation
  function select(choice: Choice) {
    if (!choice.available || !picker || busy || text !== search) return
    picker.choose(choice.id,choice.assignments,choice.exclusions)
    close?.()
  }
  const catalog = new Map(targets.map(t => [t.id,t]))
  const results = data && 'choices' in data ? data.choices.filter(c => {
    if (!detail) return true
    const target = catalog.get(c.id)
    return (!selection?.effort || selection.effort === target?.effort) &&
      (!selection?.mode || selection.mode === target?.mode) &&
      (!selection?.service || selection.service === target?.service)
  }) : []
  const changed = picker && picker.current !== undefined && picker.field === 'general' &&
    typeof picker.current === 'object'
  return <>
    <View style={row}>
      <Button text={picker ? 'Escolha rápida' : 'Disponíveis para este projeto'} selected={!explore} onPress={() => tab(false)} />
      <Button text={picker ? 'Escolha guiada' : 'Explorar Paseo'} selected={explore} onPress={() => tab(true)} />
    </View>
    {picker && <Copy>Atual · {format(picker.current)}{changed ? ' · Escolher um destino substituirá os critérios gerais.' : ''}</Copy>}
    {!detail && <Input name="Buscar destinos" text={text} change={s => type(s.slice(0,100))} autoFocus={!!picker}
      placeholder="Pesquisar" />}
    <Copy kind="muted">Simulação · {risks[risk]} · {dataClass} · {route === 'full' ? 'Rota completa' : 'Rota curta'}</Copy>
    {form.advanced && <View style={row}>
      {!picker?.risk && <Select name="Risco da simulação" value={risk} options={Object.keys(risks)} names={risks}
        choose={v => { chooseScope(v as Risk); changeGroup(''); page([]) }} />}
      <Select name="Classe da simulação" value={dataClass} options={classes} choose={v => { changeGroup(String(v)); page([]) }} />
      <Select name="Rota da simulação" value={route} options={['full','short']} names={{full:'Completa',short:'Curta'}}
        choose={v => { changeRoute(v as 'full'|'short'); page([]) }} />
    </View>}
    <View style={between}>
      <Copy kind="muted">{data ? 'Paseo consultado ' + age(data.consultedAt) : busy ? 'Consultando o Paseo…' : 'Sem leitura da oferta'}</Copy>
      <Button plain icon="RefreshCw" text="Atualizar" disabled={busy} onPress={() => refresh()} />
    </View>
    {notice && <Copy live>{notice}</Copy>}
    {error && ['UNSUPPORTED','CATALOG_TIMEOUT','CATALOG_UNAVAILABLE'].includes(error) ? <Box tone="statusWarning">
      <Copy>Somente cadastro · O host não confirmou a oferta. Confira a conexão e a versão da Fábrica.</Copy>
      {error !== 'UNSUPPORTED' && <Copy live>{diagnostic(error)}</Copy>}
      {targets.filter(t => norm([t.id,t.model,t.provider,t.service].join(' ')).includes(norm(search)))
        .map(t => <Copy key={t.id}>{t.id} · {t.model} · {t.service} · {effortName(t)}</Copy>)}
      {error === 'UNSUPPORTED' && picker?.field === 'general' && Object.entries(aliases).map(([name,id]) => <Button key={name}
        text={name} help={'Apelido do cadastro · ' + id} onPress={() => { picker.choose(name,[]); close?.() }} />)}
    </Box> : error && <Copy live>{diagnostic(error)}</Copy>}
    {data && data.state !== 'ready' && <Copy>{data.state === 'stale' ? 'Captura antiga. Atualize antes de escolher.' :
      'Oferta parcial. Confira os provedores com aviso.'}</Copy>}
    {data && !detail && <>
      <View style={between}>
        <Copy kind="label" live>{data.total} resultados · Página {pages.length + 1}</Copy>
        <Button plain text={expanded ? 'Ocultar provedores' : provider
          ? data.providers.find(p => p.ref === provider)?.label ?? 'Provedores'
          : 'Provedores · ' + data.providers.filter(p => p.status === 'ready').length + ' de ' + data.providers.length}
          selected={expanded} onPress={() => expand(!expanded)} />
      </View>
      {expanded && explore && <Button text="Todos os provedores" selected={!provider} onPress={() => { focus(''); page([]); constrain({}) }} />}
      {expanded && data.providers.map(p => <View key={p.id} style={{gap:4}}>
        <View style={between}>
          {explore ? <Button text={p.label} selected={provider === p.ref} disabled={p.status !== 'ready'}
            onPress={() => { focus(p.ref); page([]); constrain({}); expand(false) }} /> : <Copy kind="bold">{p.label}</Copy>}
          <Copy>{statuses[p.status]} · {p.count} modelos</Copy>
        </View>
        <Copy kind="muted">Coleta · {age(p.fetchedAt)}{p.issue ? ' · ' + reason(p.issue) : ''}</Copy>
        {explore && p.status !== 'disabled' && <Button plain text={'Atualizar ' + p.label} disabled={busy}
          onPress={() => refresh({generation:data.generation,provider:p.ref})} />}
      </View>)}

    </>}
    {data?.op === 'browse' && <>
      {form.advanced && <View style={row}>
        {(['effort','mode'] as const).map(key => <Select key={key} name={key === 'mode' ? 'Filtrar modo' : 'Filtrar esforço'}
          value={conditions[key] ?? ''} names={{'':'Todos'}} options={['',...new Set(data.models.flatMap(m =>
            key === 'mode' ? m.modes : m.efforts))]} choose={v => {
              constrain({...conditions,[key]:v || undefined}); page([])
            }} />)}
      </View>}
      {data.models.slice(0,limit).map(m => <Box key={m.ref}>
        <Copy kind="bold">{m.label}</Copy>
        <Copy>{m.provider} · {m.id}</Copy>
        <Copy kind="muted">Coleta · {age(data.providers.find(p => p.id === m.provider)?.fetchedAt ?? null)}</Copy>
        <Copy kind="muted">{m.efforts.length ? 'Esforços · ' + m.efforts.join(', ') : reason('CATALOG_EFFORT')}</Copy>
        <Copy kind="muted">Modos · {m.modes.join(', ') || 'Não confirmados'}</Copy>
        {m.issue && <Copy>{reason(m.issue)}</Copy>}
        <Button text="Ver detalhes" name={'Detalhes de ' + m.id} onPress={() => open({generation:data.generation,model:m.ref})} />
      </Box>)}
      {data.models.length > limit && <Button text={'Mostrar mais ' + (data.models.length-limit) +
        (data.models.length-limit === 1 ? ' modelo' : ' modelos')} onPress={() => reveal(listKey)} />}
    </>}
    {detail && <Button text="Voltar aos modelos" onPress={() => { servicePage([]); open(undefined) }} />}
    {data?.op === 'detail' && <Combination key={data.model.ref} model={data.model} count={entries.length} choose={selectFields} previous={selection}
      add={entry => {
        if (!entries.some(row => JSON.stringify(row) === JSON.stringify(entry)))
          update({generation:data.generation,entries:[...entries,entry]})
      }} />}
    {data && data.total === 0 && <Copy>Nenhuma opção encontrada. Confira o filtro e o cadastro do projeto.</Copy>}
    {!!cart && (stale ? <Button text="Oferta alterada · Refazer lote" onPress={reset} /> :
      <Enrollment key={JSON.stringify([saved.revision,cart])} form={form} generation={cart.generation} entries={entries}
        change={rows => { update(rows.length ? {...cart,entries:rows} : undefined); if (!rows.length) open(undefined) }} />)}
    {data?.op === 'detail' && !results.length && <Copy>{data.total ? 'Nenhum cadastro compatível nesta página. Confira os filtros ou as demais páginas.' : 'Sem cadastro para esta oferta. Prepare uma combinação para consultar a concessão.'}</Copy>}
    {results.map(choice => {
      const t = catalog.get(choice.id)
      if (!t) return null
      const selected = current === t.id
      const names = Object.keys(aliases).filter(key => aliases[key] === t.id)
      return <Box key={t.id} tone={selected ? 'accent' : undefined}>
        <Copy kind="bold">{t.model} · {effortName(t)}</Copy>
        <Copy>{t.provider} · {t.mode} · {t.service}</Copy>
        <Copy kind="muted">Coleta · {age(data?.providers.find(p => p.id === t.provider)?.fetchedAt ?? null)}</Copy>
        <Copy kind="muted">{t.id}{names.length ? ' · ' + names.join(', ') : ''}</Copy>
        <Copy>Qualidade {t.qualityClass} · {t.allowedData.join(', ')}</Copy>
        <Copy>{t.cost ? format(t.cost.amount) + ' ' + t.cost.currency + ' / ' + t.cost.unit : 'Preço não informado'}</Copy>
        <Copy>{choice.available ? 'Disponível' : 'Bloqueado'}{selected ? ' · Atual' : ''}</Copy>
        {choice.reasons.map(code => <Copy key={code} kind="muted">{reason(code)}</Copy>)}
        {choice.assignments.length > 0 && <Copy kind="muted">{choice.assignments.map(k => activities[k]).join(' · ')}</Copy>}
        {picker && <Button primary text={'Escolher ' + t.id} disabled={!choice.available || busy || text !== search}
          onPress={() => select(choice)} />}
      </Box>
    })}
    {data && <View style={row}>
      {pages.length > 0 && <Button text="Página anterior" disabled={busy} onPress={() => page(pages.slice(0,-1))} />}
      {data.nextCursor && <Button text="Próxima página" disabled={busy} onPress={() => page([...pages,data.nextCursor!])} />}
    </View>}
    {!picker && <>
      {localTargets(draft).map(t => <View key={t.id} style={between}>
        <Copy>Local · {t.model} · {t.service} · {t.id}</Copy>
        <Button text={'Retirar ' + t.id} onPress={() => {
          const remaining = localTargets(draft).filter(other => other.id !== t.id)
          form.edit(put(draft,'localTargets',remaining.length ? remaining : undefined))
        }} />
      </View>)}
      <Copy kind="heading">Escolhas do projeto</Copy>
    </>}
  </>
}
