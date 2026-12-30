import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { useRpc } from '@getpaseo/plugin/client'
import { Box, Button, Copy, HelpLabel, Input, Select, Sheet, between, row } from './ui'
import { activities, draftTargets, field, format, grantDraft, localTargets, norm, paths, providerScope, put, risks, title,
  type Aliases, type Patch, type Risk, type Target } from './model'
import { diagnostic } from './useProject'
import { accessLost, useCatalog } from './useCatalog'
import { Enrollment, type Entry } from './Enrollment'
import { ManageGrants } from './ManageGrants'
import type { Form } from './fields'
import { configCatalog, type CatalogData, type CatalogModel, type CatalogRequest } from '../shared/contract'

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
function references(draft: Patch, id: string) {
  return paths(draft).filter(path => {
    if (path === 'aliases') return Object.values(draft.aliases as Aliases).includes(id)
    if (path === 'prefer') return field(draft,'prefer.target') === id
    const choice = field(draft,path)
    return path.endsWith('.allowedTargets') ? Array.isArray(choice) && choice.includes(id) :
      /ByAssignment\.|\.defaultTarget$/.test(path) && choice === id
  }).map(title)
}
function age(time: string | null) {
  if (!time || !Number.isFinite(Date.parse(time))) return 'horário desconhecido'
  const minutes = Math.floor((Date.now() - Date.parse(time))/60000)
  return minutes < -1 ? 'verifique o relógio' : minutes <= 0 ? 'agora' : 'há ' + minutes + ' min'
}

export function TargetPicker(props: PickerProps) {
  const [open, show] = useState(false)
  const { current, name, form } = props
  const target = draftTargets(form.saved,form.draft).find(t => t.id === current)
  const display = target ? [target.provider,target.model,effortName(target),target.service].join(' · ') : format(current)
  const close = () => show(false)
  return <>
    <Button text={current == null ? 'Escolher provedor, modelo e esforço' : display} name={name + ' · ' + (target?.id.startsWith('local-') ? display : format(current))}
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
  const [mode, selectMode] = useState(keepMode ? initial.mode : model.defaultMode ?? '')
  const [service, suggest] = useState(initial?.service ?? '')
  useEffect(() => { choose({effort,mode,service}) }, [effort,mode,service])
  const valid = !service || /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$/.test(service) && !['constructor','prototype'].includes(service)
  return <Box>
    <Copy kind="heading">{model.label}</Copy>
    <Copy>{model.provider} · {model.id}</Copy>
    {!!model.issue && <Copy>{reason(model.issue)}</Copy>}
    {!!initial?.effort && !keepEffort && <Copy live>O esforço anterior não está disponível neste modelo.</Copy>}
    {!!initial?.mode && !keepMode && <Copy live>O modo anterior não está disponível neste provedor.</Copy>}
    <HelpLabel name="Esforço" hint="Um esforço maior pode aumentar o tempo e o custo da resposta." />
    {model.efforts.length ? <Select name="Esforço anunciado" value={effort || undefined} options={model.efforts}
      choose={v => selectEffort(String(v))} /> : <Copy>{reason('CATALOG_EFFORT')}</Copy>}
    <HelpLabel name="Modo" hint="O envio usa o modo padrão confirmado pelo provedor." />
    {model.modes.length ? <Select name="Modo anunciado" value={mode || undefined} options={model.modes}
      choose={v => selectMode(String(v))} /> : <Copy>{reason('CATALOG_MODE')}</Copy>}
    {!!mode && mode !== model.defaultMode && <Copy>{reason('CATALOG_MODE')}</Copy>}
    <HelpLabel name="Serviço" hint="Preencha para buscar apenas as autorizações desse serviço." />
    <Input name="Sugerir serviço (opcional)" text={service} change={suggest} />
    {!valid && <Copy>Use letras, números, ponto, hífen ou sublinhado.</Copy>}
    <Button text="Adicionar combinação" disabled={!!model.issue || !valid || !effort || !mode ||
      mode !== model.defaultMode || count >= 50}
      onPress={() => add({model:model.ref,label:model.provider + ' · ' + model.id,effort,mode,...(service && {service})})} />
  </Box>
}

export function Catalog({ form, picker, close }: { form: Form, picker?: PickerProps, close?: () => void }) {
  const { saved, draft } = form
  const verify = useRpc(configCatalog)
  const [checking, check] = useState('')
  const [blocked, warn] = useState<{id:string,message:string}>()
  const [expanded, expand] = useState(false)
  const managing = picker?.field === 'restriction'
  const [explore, browse] = useState(managing)
  const [adding, addProvider] = useState(managing)
  const [text, type] = useState('')
  const [search, filter] = useState('')
  const [provider, focus] = useState('')
  const [detail, open] = useState<{generation:string, model:string}>()
  const [selection, selectFields] = useState<Selection>()
  const [effort, pickEffort] = useState('')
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
  const { allowed, known, permits, projectAllows } = providerScope(saved,draft,picker?.risk)
  const risk = picker?.risk ?? scope
  const classes = [...new Set(targets.flatMap(t => t.allowedData))]
  const dataClass = group || saved.risks[risk].dataClass || classes[0]
  const context = { risk, dataClass, route, patch: draft, field: picker?.field ?? 'general' as const,
    ...(picker?.assignment && { assignments: [picker.assignment] }) }
  const input = { version: 1 as const, workspaceId: form.workspaceId, revision: saved.revision }
  const cursor = pages.at(-1)
  function reset() { listPage([]); servicePage([]); focus(''); open(undefined); constrain({}); update(undefined); pickEffort(''); addProvider(managing) }
  function tab(all: boolean) { reset(); browse(all); type(''); filter('') }
  function selectProvider(ref: string) {
    focus(ref)
    listPage([])
    constrain({})
    pickEffort('')
    type('')
    filter('')
  }
  useEffect(() => {
    if (text === search) return
    const timer = setTimeout(() => { page([]); filter(text) },250)
    return () => clearTimeout(timer)
  },[text,search])
  const aliases = {...saved.base.aliases,...draft.aliases as Aliases}
  let current = typeof picker?.current === 'string' ? picker.current : undefined
  for (let i=0; current && i<32 && Object.hasOwn(aliases,current); i++) current=aliases[current]
  const query: CatalogRequest = detail ? { ...input,op:'detail',...context,...detail,cursor } :
    explore ? { ...input,op:'browse',search,cursor,provider:provider || undefined,...conditions,
      ...(picker && {providers:adding ? (provider ? undefined : []) : allowed}) } :
      { ...input,op:'choices',...context,search,cursor,current }
  const { data, busy, error, notice, refresh } = useCatalog(form,query,reset,!!cart)
  const listKey = JSON.stringify([data?.generation,query])
  const pending = useRef<Target | undefined>(undefined)
  useEffect(() => () => { pending.current = undefined }, [listKey,effort,text])
  const limit = revealed === listKey ? 30 : 5
  const entries = cart?.entries ?? []
  const stale = !!data && !!cart && data.generation !== cart.generation
  const intent = picker && {risk:managing ? picker.risk : risk,field:picker.field ?? 'general' as const,assignment:picker.assignment,dataClass}
  async function include(target: Target) {
    if (!intent || !form.granted || pending.current) return
    pending.current = target
    check(target.id)
    warn(undefined)
    try {
      const patch = grantDraft(saved,draft,target,intent)
      const result = await verify({...input,op:'choices',...context,patch,current:target.id})
      if (pending.current !== target) return
      if (!result.ok) throw Error(result.error)
      if (result.data.sessionId !== saved.sessionId) return form.deny()
      if (result.data.op !== 'choices' || result.data.generation !== data?.generation) throw Error('CATALOG_CHANGED')
      const option = result.data.choices.find(row => row.id === target.id)
      if (!option?.available) throw Error(option?.reasons[0] ?? 'PROJECT_RESTRICTION_DENIED')
      form.granted(target,saved.revision,intent)
      close?.()
    } catch (err) {
      if (pending.current !== target) return
      if (accessLost(err)) return form.deny()
      const code = err instanceof Error && /^[A-Z_]+$/.test(err.message) ? err.message : 'OFFLINE'
      warn({id:target.id,message:'Não foi possível incluir. ' + reason(code)})
    } finally {
      if (pending.current === target) pending.current = undefined
      check('')
    }
  }
  function select(choice: Choice) {
    if (!choice.available || !picker || busy || text !== search) return
    picker.choose(choice.id,choice.assignments,choice.exclusions)
    close?.()
  }
  const catalog = new Map(targets.map(t => [t.id,t]))
  const model = data?.op === 'detail' ? data.model : undefined
  const guided = picker && model ? {
    model:model.ref, label:model.label, mode:model.defaultMode ?? '',
    effort:effort || (model.efforts.length === 1 ? model.efforts[0] : ''),
  } : undefined
  const results = data && 'choices' in data ? data.choices.filter(c => {
    if (!detail) return true
    const target = catalog.get(c.id)
    if (guided) return guided.effort === target?.effort && guided.mode === target.mode
    return (!selection?.effort || selection.effort === target?.effort) &&
      (!selection?.mode || selection.mode === target?.mode) &&
      (!selection?.service || selection.service === target?.service)
  }) : []
  const changed = picker && picker.current !== undefined && picker.field === 'general' &&
    typeof picker.current === 'object'
  if (picker && adding && !provider) {
    // A ausência na oferta não impede uma restrição. Nunca ofereça inclusão por esse caminho.
    const advertised = data?.providers ?? []
    const missing = managing ? allowed.filter(id => !advertised.some(p => p.id === id)) : []
    const rows = [...advertised, ...missing.map(id => ({ id, label:id, ref:'', count:0, status:'unavailable' as const }))]
    return <>
      <Copy kind="bold">{managing ? 'Provedores permitidos' : 'Adicionar provedor'}</Copy>
      <Copy kind="muted">Para adicionar um provedor novo, escolha um modelo e o esforço. As demais escolhas serão mantidas.</Copy>
      {busy && <Copy live>Consultando o Paseo…</Copy>}
      {error && <Copy live>{diagnostic(error)}</Copy>}
      {rows.map(p => {
        const selected = allowed.includes(p.id)
        const canToggle = managing && known.includes(p.id)
        const used = selected && targets.filter(t => t.provider === p.id)
          .flatMap(t => references(draft,t.id)).filter(name => !picker.risk || name.startsWith(risks[picker.risk]))
        if (used && !picker.risk) {
          for (const key of ['low','high']) {
            const path = 'profiles.' + key + '.restrictions.allowedProviders'
            const explicit = field(draft,path)
            if (Array.isArray(explicit) && explicit.includes(p.id)) used.push(title(path))
          }
        }
        const blocked = !permits(p.id) ? 'Bloqueado pela regra da pasta.' :
          picker.risk && !projectAllows(p.id) ? 'Habilite em Modelos e dados antes de usar no perfil.' :
          selected && allowed.length === 1 ? 'Mantenha pelo menos um provedor.' :
          used && used.length ? 'Altere primeiro · ' + used.join(', ') :
          !selected && p.status !== 'ready' ? statuses[p.status] : undefined
        if (!managing && selected) return null
        const permitted = p.status === 'ready' ? 'Permitido' : 'Permitido · Sem oferta confirmada'
        return <Button key={p.id} text={p.label} selected={selected} disabled={!!blocked || (!selected && busy)}
          help={blocked ?? (selected ? permitted + ' · Toque para retirar' : canToggle ? 'Incluir no rascunho' : p.count + ' modelos · Escolher combinação')}
          onPress={() => {
            if (!canToggle) { selectProvider(p.ref); return }
            const path = (picker.risk ? 'profiles.' + picker.risk + '.' : '') + 'restrictions.allowedProviders'
            form.edit(put(draft,path,selected ? allowed.filter(id => id !== p.id) : [...allowed,p.id]))
            close?.()
          }} />
      })}
      <Button plain text="Atualizar" disabled={busy} onPress={() => refresh()} />
      {!managing && <Button plain text="Voltar aos permitidos" onPress={() => tab(true)} />}
    </>
  }
  return <>
    {!picker && form.advanced && <ManageGrants form={form} />}
    {picker ? !detail && <Button primary={!explore} text={adding ? 'Voltar aos provedores' : explore ? 'Voltar aos cadastrados' : 'Trocar provedor, modelo ou esforço'}
      onPress={() => tab(adding || !explore)} /> : <View style={row}>
      <Button text="Disponíveis para este projeto" selected={!explore} onPress={() => tab(false)} />
      <Button text="Explorar Paseo" selected={explore} onPress={() => tab(true)} />
    </View>}
    {changed && <Copy>Escolher um destino substituirá os critérios gerais.</Copy>}
    {picker?.field === 'general' && !form.advanced && <Copy kind="muted">Perfil de baixo risco. Para mudar o perfil, use Avançado.</Copy>}
    {picker && data?.op === 'browse' && <>
      <HelpLabel name="Provedor" hint="Escolha quem receberá a tarefa para ver os modelos oferecidos." />
      {adding ? <Copy kind="bold">{data.providers.find(p => p.ref === provider)?.label}</Copy> : <View style={row}>
        {allowed.length > 1 && <Button text="Todos" selected={!provider} onPress={() => selectProvider('')} />}
        {data.providers.filter(p => allowed.includes(p.id)).map(p => <Button key={p.ref} text={p.label} selected={provider === p.ref}
          disabled={p.status !== 'ready'} help={p.status !== 'ready' ? statuses[p.status] : undefined}
          onPress={() => selectProvider(p.ref)} />)}
        {data.providers.some(p => !allowed.includes(p.id)) &&
          <Button plain text="Adicionar provedor" onPress={() => { selectProvider(''); addProvider(true) }} />}
      </View>}
      <HelpLabel name="Modelo" hint="O modelo executa a tarefa e define as opções de esforço." />
    </>}
    {!detail && <Input name="Buscar destinos" text={text} change={s => type(s.slice(0,100))}
      placeholder={explore ? 'Filtrar por modelo ou provedor' : 'Buscar modelo, serviço ou apelido'} />}
    {(!picker || form.advanced) && <Copy kind="muted">Simulação · {risks[risk]} · {dataClass} · {route === 'full' ? 'Rota completa' : 'Rota curta'}</Copy>}
    {form.advanced && <View style={row}>
      <HelpLabel name="Simular com outros critérios"
        hint="O risco escolhe o perfil. A classe limita os dados aceitos. A rota define as atividades consideradas." />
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
        {(!picker || form.advanced || data.providers.some(p => p.issue && (provider ? p.ref === provider : allowed.includes(p.id)))) && <Button plain text={expanded ? 'Ocultar provedores' : provider
          ? data.providers.find(p => p.ref === provider)?.label ?? 'Provedores'
          : 'Provedores · ' + data.providers.filter(p => p.status === 'ready').length + ' de ' + data.providers.length}
          selected={expanded} onPress={() => expand(!expanded)} />}
      </View>
      {expanded && explore && !picker && <Button text="Todos os provedores" selected={!provider} onPress={() => { focus(''); page([]); constrain({}) }} />}
      {expanded && data.providers.filter(p => !picker || (provider ? p.ref === provider : allowed.includes(p.id))).map(p => <View key={p.id} style={{gap:4}}>
        <View style={between}>
          {explore && !picker ? <Button text={p.label} selected={provider === p.ref} disabled={p.status !== 'ready'}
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
        <HelpLabel name="Filtros de oferta" hint="Mostram apenas modelos que oferecem o esforço e o modo selecionados." />
        {(['effort','mode'] as const).map(key => <Select key={key} name={key === 'mode' ? 'Filtrar modo' : 'Filtrar esforço'}
          value={conditions[key] ?? ''} names={{'':key === 'mode' ? 'Todos os modos' : 'Todos os esforços'}} options={['',...new Set(data.models.flatMap(m =>
            key === 'mode' ? m.modes : m.efforts))]} choose={v => {
              constrain({...conditions,[key]:v || undefined}); page([])
            }} />)}
      </View>}
      {data.models.slice(0,limit).map(m => picker ? <Button key={m.ref} text={m.label}
        name={'Escolher ' + m.provider + ' · ' + m.id} disabled={!!m.issue || busy || text !== search}
        help={[m.provider,m.id !== m.label && m.id,m.issue && reason(m.issue)].filter(Boolean).join(' · ')}
        onPress={() => { pickEffort(''); open({generation:data.generation,model:m.ref}) }} /> : <Box key={m.ref}>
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
    {guided && model && data && picker && <>
      <Copy kind="heading">{model.provider} · {model.label}</Copy>
      <Copy kind="muted">O envio usa o modo padrão do provedor · {guided.mode || 'Não confirmado'}</Copy>
      <HelpLabel name="Esforço" hint="Um esforço maior pode aumentar o tempo e o custo da resposta." />
      <View style={row}>{model.efforts.map(e => <Button key={e} text={e} selected={guided.effort === e}
        onPress={() => pickEffort(e)} />)}</View>
      {model.issue ? <Copy live>{reason(model.issue)}</Copy> : !!guided.effort && !!guided.mode && !results.length &&
        <Enrollment key={JSON.stringify([saved.revision, data.generation, guided, dataClass])}
          form={form} generation={data.generation} entries={[guided]} close={close}
          selection={intent} />}
    </>}
    {!picker && data?.op === 'detail' && <Combination key={data.model.ref} model={data.model} count={entries.length} choose={selectFields} previous={selection}
      add={entry => {
        if (!entries.some(row => JSON.stringify(row) === JSON.stringify(entry)))
          update({generation:data.generation,entries:[...entries,entry]})
      }} />}
    {data && !detail && data.total === 0 && <Copy>Nenhuma opção encontrada. Confira o filtro e o cadastro do projeto.</Copy>}
    {!!cart && (stale ? <Button text="Oferta alterada · Refazer lote" onPress={reset} /> :
      <Enrollment key={JSON.stringify([saved.revision,cart])} form={form} generation={cart.generation} entries={entries}
        change={rows => { update(rows.length ? {...cart,entries:rows} : undefined); if (!rows.length) open(undefined) }} />)}
    {!picker && data?.op === 'detail' && !results.length && <Copy>{data.total ? 'Nenhum cadastro compatível nesta página. Confira os filtros ou as demais páginas.' : 'Sem cadastro para esta oferta. Prepare uma combinação para consultar a concessão.'}</Copy>}
    {results.map(choice => {
      const t = catalog.get(choice.id)
      if (!t) return null
      const selected = current === t.id
      const providers = field(saved.base, 'restrictions.allowedProviders')
      const excluded = Array.isArray(providers) && !providers.includes(t.provider) &&
        saved.base.targets.some(item => item.id === t.id)
      const names = Object.keys(aliases).filter(key => aliases[key] === t.id)
      return <Box key={t.id} tone={selected ? 'accent' : undefined}>
        <Copy kind="bold">{t.model} · {effortName(t)}</Copy>
        <Copy>{t.provider} · {t.mode} · {t.service}</Copy>
        {(!picker || form.advanced) && <Copy kind="muted">Coleta · {age(data?.providers.find(p => p.id === t.provider)?.fetchedAt ?? null)}</Copy>}
        {(!t.id.startsWith('local-') || form.advanced) && <Copy kind="muted">{t.id}{names.length ? ' · ' + names.join(', ') : ''}</Copy>}
        <Copy>Qualidade {t.qualityClass} · {t.allowedData.join(', ')}</Copy>
        <Copy>{t.cost ? format(t.cost.amount) + ' ' + t.cost.currency + ' / ' + t.cost.unit : 'Preço não informado'}</Copy>
        <Copy>{choice.available ? 'Disponível' : 'Bloqueado'}{selected ? ' · Atual' : ''}</Copy>
        {choice.reasons.map(code => <Copy key={code} kind="muted">{reason(code)}</Copy>)}
        {picker?.risk && form.granted && choice.reasons.length === 1 && choice.reasons[0] === 'PROJECT_RESTRICTION_DENIED' && (excluded ?
          <Copy>O cadastro pessoal não permite este provedor para o modelo herdado. Escolha outra combinação.</Copy> :
          <Button text="Verificar e incluir no perfil" disabled={!!checking || busy}
            help="Adiciona o destino às listas do rascunho se as regras do projeto permitirem."
            onPress={() => include(t)} />)}
        {blocked?.id === t.id && <Copy live>{blocked.message}</Copy>}
        {!picker?.assignment && choice.assignments.length > 0 && <Copy kind="muted">{choice.assignments.map(k => activities[k]).join(' · ')}</Copy>}
        {picker && !managing && <Button primary text={'Escolher ' + (t.id.startsWith('local-') ? t.model + ' · ' + effortName(t) + ' · ' + t.service : t.id)} disabled={!choice.available || busy || text !== search}
          onPress={() => select(choice)} />}
      </Box>
    })}
    {data && <View style={row}>
      {pages.length > 0 && <Button text="Página anterior" disabled={busy} onPress={() => page(pages.slice(0,-1))} />}
      {data.nextCursor && <Button text="Próxima página" disabled={busy} onPress={() => page([...pages,data.nextCursor!])} />}
    </View>}
    {!picker && <>
      {localTargets(draft).map(t => {
        const used = references(draft,t.id)
        const suspended = !saved.config.targets.some(target => target.id === t.id) &&
          localTargets(saved.patch).some(target => target.id === t.id)
        return <Box key={t.id}>
          <Copy>Local · {t.provider} · {t.model} · {effortName(t)} · {t.service}</Copy>
          {suspended && <Copy>Destino suspenso. Para renovar, abra Avançado e Gerenciar autorizações.</Copy>}
          {!!used.length && <Copy>Antes de retirar, troque ou remova as referências em {used.join(', ')}.</Copy>}
          <Button text={'Retirar ' + t.model + ' · ' + effortName(t)} disabled={!!used.length} onPress={() => {
            const remaining = localTargets(draft).filter(other => other.id !== t.id)
            form.edit(put(draft,'localTargets',remaining.length ? remaining : undefined))
          }} />
        </Box>
      })}
      <Copy kind="heading">Escolhas do projeto</Copy>
    </>}
  </>
}
