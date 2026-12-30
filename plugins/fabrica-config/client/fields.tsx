import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { Box, Button, Copy, HelpLabel, Input, NumberField, Select, between, row } from './ui'
import { TargetPicker } from './Catalog'
import {
  activities, displayChoice, draftTargets, field, format, issue, label, limits, norm, origin, providerScope, put, record, reset, riskOf, selectors,
  title, value, type Aliases, type Patch, type Snapshot, type Target, type Tier, type GrantSelection,
} from './model'

export type Form = {
  granted?: (target: Target, revision: string, selection?: GrantSelection) => void,
  confirmGrant?: (previewId: string, selection?: GrantSelection, renew?: boolean) => Promise<boolean>,
  revoked?: (revision: string) => void,
  grantError?: string,
  workspaceId: string, deny: () => void,
  saved: Snapshot, draft: Patch, edit: (draft: Patch) => void, advanced: boolean, focus?: string,
}
const help: Record<string, string> = {
  autonomy: 'Manual espera sua decisão. Avançar segue etapas autorizadas. Recuperar também permite corrigir falhas.',
  'parallelism.default': 'Quantas tarefas podem começar ao mesmo tempo.',
  'parallelism.workspace': 'Escolha se as tarefas usam a mesma pasta ou cópias de trabalho separadas pelo Git.',
  'parallelism.mode': 'Adaptativo ajusta as vagas conforme o trabalho avança. Estático mantém as vagas e desliga a otimização.',
  'parallelism.increaseAfter': 'Quantas integrações seguidas precisam dar certo para liberar mais uma vaga.',
  'parallelism.decreaseFactor': 'Quanto das vagas manter em caso de sobrecarga. Com 0,5 ficam disponíveis metade das vagas.',
  'optimization.mode': 'Observar guarda o histórico. A aplicação automática ajusta as vagas após pelo menos cinco casos comparáveis.',
  prefer: 'Modelo preferido quando a demanda e a atividade não tiverem uma escolha própria.',
  aliases: 'Dê um nome curto a um modelo já cadastrado para facilitar sua identificação.',
  'sizing.tiers': 'Para cada tamanho de demanda, defina até quantas partes ela pode ter e quantas tarefas podem ser atribuídas.',
  maxCost: 'Exclui modelos sem preço conhecido ou acima do valor informado. A cobrança total pode ser maior.',
  strategy: 'Equilibrada permite alternativas. Fixa exige o modelo definido para cada atividade e rejeita planos com preferência própria.',
  defaultTarget: 'Modelo usado nas atividades sem uma escolha própria.',
  capacity: 'Máximo de tarefas que podem trabalhar ao mesmo tempo.',
  limit: 'Total de atribuições permitido na demanda, incluindo novas tentativas.',
  allowedProviders: 'Use vários provedores juntos. Autorize um modelo de cada um e escolha por atividade.',
  allowedTargets: 'Escolha quais combinações de modelo e esforço podem receber tarefas.',
  allowedData: 'Limita os tipos de informação que podem ser enviados aos modelos.',
  minQualityClass: 'Exclui modelos classificados abaixo deste nível. O nível 3 é o mais alto.',
  maxQualityClass: 'Exclui modelos classificados acima deste nível.',
  localTargets: 'Combinações cadastradas apenas neste projeto.',
  provider: 'Quem fornece o modelo usado na tarefa.',
  model: 'Qual modelo deve executar o trabalho.',
  service: 'Distingue contratos diferentes para o mesmo modelo.',
  effort: 'Quanto esforço o modelo dedica à resposta. Um esforço maior pode aumentar o tempo e o custo.',
  mode: 'Como o agente pode agir durante a tarefa.',
  qualityClass: 'Nível de qualidade declarado para a combinação, de 1 a 3.',
  authority: 'Host do Paseo responsável por executar a tarefa.',
  adapter: 'Integração usada para enviar a tarefa ao provedor.',
}
const modes: Record<string, string[]> = {
  autonomy: ['manual', 'advance', 'recover'], 'parallelism.workspace': ['shared', 'worktree'],
  'parallelism.mode': ['adaptive', 'static'], 'optimization.mode': ['off', 'observe', 'auto'],
  strategy: ['balanced', 'fixed'], minQualityClass: ['1', '2', '3'], maxQualityClass: ['1', '2', '3'],
}
const common = ['autonomy', 'parallelism.default', 'restrictions.capacity']
const advanced = ['parallelism.workspace', 'parallelism.mode', 'parallelism.increaseAfter', 'parallelism.decreaseFactor']

export function fields(form: Form, page: number, risk: string, all = false) {
  const path = 'profiles.' + risk + '.'
  const fixed = value(form.saved, form.draft, path + 'strategy') === 'fixed'
  const adaptive = value(form.saved, form.draft, 'parallelism.mode') === 'adaptive'
  const more = all || form.advanced
  const rules = Object.keys(limits).map(key => 'restrictions.' + key)
  if (page === 0) return ['autonomy', 'restrictions.capacity']
  if (page === 1) return ['prefer', ...rules.filter(key => key.includes('.allowed')), ...(more ? ['aliases'] : [])]
  if (page === 2) return [path + 'strategy', ...(fixed ? [path + 'defaultTarget'] : []),
    ...rules.filter(key => more || /allowedTargets|minQualityClass/.test(key)).map(key => path + key),
    ...Object.keys(activities).map(key => path + (fixed ? 'fixed' : 'prefer') + 'ByAssignment.' + key)]
  if (page === 3) return [...common, 'optimization.mode', ...(more ? advanced.filter((_, i) => i < 2 || adaptive) : [])]
  if (page === 4) return ['sizing.tiers', ...rules.filter(key => !/allowed|capacity/.test(key))]
  return []
}
export function search(form: Form, query: string) {
  return [1, 2, 3, 4].flatMap(page => (page === 2 ? ['low', 'high'] : ['low'])
    .flatMap(risk => fields(form, page, risk, true))).concat('localTargets').filter(path =>
      norm([path, title(path), help[path] ?? help[path.split('.').at(-1)!],
        path === 'parallelism.default' ? 'paralelismo capacidade' : '',
        path === 'parallelism.decreaseFactor' ? 'saturação' : '',
        path === 'aliases' ? 'alias' : '', path === 'prefer' || path.includes('ByAssignment.') ? 'provedor modelo esforço' : ''].join(' '))
        .includes(norm(query)))
}
function Tiers({ tiers, change, autoFocus }: { tiers: Tier[], autoFocus: boolean, change: (tiers: Tier[]) => void }) {
  const last = tiers.at(-1)
  return <>
    {tiers.map((tier, i) => {
      const update = (key: keyof Tier, n: number) =>
        change(tiers.map((t, j) => i === j ? { ...t, [key]: n } : t))
      return <View key={i} style={{ gap: 8 }}>
        <Copy kind="bold">Faixa {i + 1} · De {(tiers[i - 1]?.upTo ?? 0) + 1} até</Copy>
        <NumberField name={'Última fatia da faixa ' + (i + 1)} value={tier.upTo} autoFocus={i === 0 && autoFocus}
          change={n => update('upTo', n)} />
        <Copy>Limite de atribuições</Copy>
        <NumberField name={'Orçamento da faixa ' + (i + 1)} value={tier.limit} change={n => update('limit', n)} />
        {tiers.length > 1 && <Button plain text={'Remover faixa ' + (i + 1)}
          onPress={() => change(tiers.filter((_, j) => j !== i))} />}
      </View>
    })}
    <Button text="Adicionar faixa" icon="Plus" onPress={() =>
      change([...tiers, { upTo: (last?.upTo ?? 0) + 1, limit: last?.limit ?? 1 }])} />
  </>
}
function AliasEditor({ saved, aliases, change, autoFocus, ids }: {
  saved: Snapshot, autoFocus: boolean, aliases: Aliases, change: (aliases: Aliases) => void, ids: string[],
}) {
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const invalid = !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,100}$/.test(name) ||
    ['constructor', 'prototype', ...ids].includes(name) || Object.hasOwn(saved.base.aliases ?? {}, name)
  return <>
    {Object.entries(aliases).map(([key, id]) => <View key={key} style={between}>
      <Copy>{key} → {id}</Copy>
      <Button plain text={'Remover ' + key} onPress={() => {
        const next = { ...aliases }
        delete next[key]
        change(next)
      }} />
    </View>)}
    <Input name="Apelido" autoFocus={autoFocus} text={name} change={setName} />
    {name && invalid ? <Copy live>Nome inválido ou reservado pelo cadastro.</Copy> : null}
    <Select name="Destino do apelido" options={ids} value={target || undefined} choose={id => setTarget(String(id))} />
    <Button text="Salvar no rascunho" disabled={invalid || !target}
      onPress={() => { change({ ...aliases, [name]: target }); setName(''); setTarget('') }} />
  </>
}
function Preference({ current, targets, change, form, autoFocus }: {
  current: Patch, autoFocus: boolean, targets: Target[], change: (selected?: Patch) => void, form: Form,
}) {
  const keys = Object.keys(selectors).filter(key => key !== 'target')
  return <>
    <TargetPicker name="Destino preferido" autoFocus={autoFocus} form={form} field="general"
      current={current.target ?? (Object.keys(current).length ? current : undefined)}
      choose={target => change({ target })} />
    {form.advanced && <>
      <Copy kind="muted">Ou escolha critérios. A lista seguinte depende das escolhas anteriores.</Copy>
      {keys.map((key, i) => {
        const candidates = targets.filter(t => keys.slice(0, i).every(k =>
          current[k] == null || t[k as keyof Target] === current[k]))
        const options = [...new Set(candidates.filter(t => t[key as keyof Target] != null).map(t => String(t[key as keyof Target])))]
        return <View key={key} style={{ gap: 6 }}>
          <HelpLabel name={selectors[key]} hint={help[key]} />
          <Select name={selectors[key]} options={['', ...options]} names={{ '': 'Qualquer' }} value={current[key] ?? ''}
            choose={choice => {
              const next = Object.fromEntries(keys.slice(0, i).filter(k => current[k] != null).map(k => [k, current[k]]))
              if (choice) next[key] = key === 'qualityClass' ? Number(choice) : choice
              change(Object.keys(next).length ? next : undefined)
            }} />
        </View>
      })}
    </>}
  </>
}
export function Setting({ form, path }: { form: Form, path: string }) {
  const { saved, draft, edit } = form
  const key = path.split('.').at(-1)!
  const risk = riskOf(path)
  const name = title(path)
  const initial = field(saved.base, path)
  const chosen = field(draft, path)
  const current = value(saved, draft, path)
  const targets = draftTargets(saved,draft)
  const local = draft.aliases as Aliases ?? {}
  const ids = targets.map(t => t.id)
  const rule = field(saved.base, 'restrictions.' + key)
  const root = field(saved.rootRestrictions, key)
  const autoFocus = form.focus === path
  const assignment = risk && saved.risks[risk]?.eligibility?.find(row => row.assignment === key)
  const activity = Object.hasOwn(activities, key)
  const error = issue(saved, draft)
  function change(choice: unknown) {
    let next = put(draft, path, choice)
    if (path === 'parallelism.mode' && value(saved, next, path) === 'static') {
      next = put(put(next, 'parallelism.increaseAfter'), 'parallelism.decreaseFactor')
      next = put(next, 'optimization.mode', 'off')
    }
    if (key === 'strategy') {
      const prefix = 'profiles.' + risk + '.'
      for (const other of value(saved, next, path) === 'fixed' ? ['preferByAssignment'] : ['defaultTarget', 'fixedByAssignment'])
        next = put(next, prefix + other)
    }
    edit(next)
  }
  const restorable = chosen !== undefined || path === 'prefer' && !!saved.legacyPrefer
  const optional = activity || key === 'defaultTarget' || risk && path.includes('.restrictions.') && key !== 'allowedTargets'
    || key === 'increaseAfter' || key === 'decreaseFactor'
  let control: ReactNode
  if (path === 'sizing.tiers') control = <Tiers autoFocus={autoFocus} tiers={current as Tier[]} change={change} />
  else if (path === 'aliases') control = <AliasEditor autoFocus={autoFocus} saved={saved} aliases={local} change={change} ids={ids} />
  else if (path === 'prefer') {
    const { allowed } = providerScope(saved,draft)
    control = <Preference autoFocus={autoFocus} targets={targets.filter(t => allowed.includes(t.provider))}
      current={record(current) ? current : {}} form={form} change={change} />
  }
  else if (activity || key === 'defaultTarget') control = <TargetPicker form={form} risk={risk}
    name={name} current={current} autoFocus={autoFocus} choose={change} assignment={activity ? key : undefined}
    field={activity ? path.includes('fixedByAssignment') ? 'fixed' : 'prefer' : 'default'} />
  else if (key === 'allowedProviders') control = <TargetPicker form={form} risk={risk} field="restriction"
    name={name} current={providerScope(saved,draft,risk).allowed} autoFocus={autoFocus} choose={change} />
  else if (key.startsWith('allowed')) {
    const options = key === 'allowedData' ? [...new Set(targets.flatMap(t => t.allowedData))] :
        ids
    control = <Select name={name} options={[...new Set([...options,...(Array.isArray(current) ? current : [])])]} multi
      names={key === 'allowedTargets' ? Object.fromEntries(ids.map(id => [id, displayChoice(saved, draft, id)])) : undefined}
      autoFocus={autoFocus} value={current} choose={change} />
  } else if (modes[path] || modes[key]) {
    const disabled: Record<string, string> = {}
    if (!saved.worktree) disabled.worktree = 'Este projeto não tem suporte Git disponível.'
    if (path === 'optimization.mode' && value(saved, draft, 'parallelism.mode') === 'static')
      disabled.observe = disabled.auto = 'Exige paralelismo adaptativo.'
    control = <Select name={name} options={modes[path] ?? modes[key]} value={current} autoFocus={autoFocus}
      choose={choice => change(key.endsWith('QualityClass') ? Number(choice) : choice)} disabled={disabled} />
  } else {
    const factor = key === 'decreaseFactor'
    control = <NumberField name={name} value={current as number} change={change} autoFocus={autoFocus}
      step={factor ? 0.1 : 1} min={key === 'maxCost' ? 0 : factor ? 0.01 : 1}
      max={factor ? 0.99 : path === 'parallelism.default' ? Number(value(saved, draft, 'restrictions.capacity')) :
        key === 'capacity' ? saved.base.restrictions.capacity : undefined} />
  }
  return <Box tone={error?.path === path ? 'statusDanger' : chosen !== undefined ? 'accent' : undefined}>
    <HelpLabel name={label(path)} context={name} trailing={origin(saved, draft, path)}
      hint={activity ? (path.includes('fixedByAssignment') ? 'Esta atividade exige o modelo escolhido. Sem uma escolha, vale o modelo fixo padrão.' :
        'Esta atividade prioriza o modelo escolhido. Se ele não puder ser usado, o motor procura uma alternativa permitida.') : help[path] ?? help[key]} />
    {control}
    {error?.path === path && <Copy live>{error.message}</Copy>}
    {assignment && form.advanced && <Copy kind="muted">Opções na última leitura · {displayChoice(saved, draft, assignment.targets)}</Copy>}
    {path.includes('restrictions.') && (rule !== undefined || root !== undefined) &&
      <Copy kind="muted">{[rule !== undefined && 'Limite pessoal · ' + format(rule),
        root !== undefined && 'Regra da raiz · ' + format(root)].filter(Boolean).join('  /  ')}</Copy>}
    {path === 'prefer' && <Copy kind="muted">Geral · {format(saved.base.prefer)}</Copy>}
    {restorable && <View style={row}>
      <Copy kind="muted">Padrão · {format(initial)}</Copy>
      <Button plain text="Usar padrão" name={'Usar padrão em ' + name}
        onPress={() => path === 'prefer' ? edit(reset(saved, draft, path)) : change(undefined)} />
      {path === 'prefer' && saved.legacyPrefer && chosen !== undefined &&
        <Button plain text="Voltar à preferência anterior" onPress={() => change(undefined)} />}
    </View>}
    {optional && current !== undefined && (!activity || form.advanced) && <Button plain text={activity ? 'Remover escolha' : 'Sem regra'} name={'Remover regra de ' + name}
      onPress={() => change(null)} />}
  </Box>
}
