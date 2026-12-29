import { useContext, useState } from 'react'
import { View } from 'react-native'
import { Box, Button, Copy, HelpLabel, Input, NumberField, Select, Sheet, Theme, between, row } from './ui'
import {
  activities, changes, displayChoice, draftTargets, field, format, issue, origin, paths, presets, put, risks, title, value,
  type Hypothesis, type Patch, type Risk, type Simulation, type Tier,
} from './model'
import { type Form } from './fields'
import { TargetPicker, reason } from './Catalog'
import { Differences, Warnings } from './Compare'
import { diagnostic, type Project } from './useProject'

export function Overview({ form, customize }: { form: Form, customize: () => void }) {
  const { draft, saved, edit } = form
  const start = 'parallelism.default'
  const capacity = Number(value(saved, draft, 'restrictions.capacity'))
  const requested = Number(value(saved, draft, start))
  const [proposal, propose] = useState<{ name: string, draft: Patch }>()
  const candidate = proposal?.draft
  const suggestions = presets(saved, draft)
  const count = paths(draft).length
  const get = (path: string) => format(value(saved, draft, path))
  const strategy = get('profiles.low.strategy') === get('profiles.high.strategy')
    ? [['Estratégia', get('profiles.low.strategy')]]
    : [['Baixo risco', get('profiles.low.strategy')], ['Alto risco', get('profiles.high.strategy')]]
  const profile = !count ? 'Equilibrado' : suggestions.slice(1, 5).find(s =>
    s.draft && !s.blocked && !changes(draft, s.draft).length)?.name ?? 'Personalizado'
  return <>
    <Box tone="accent" style={{ padding: 18, gap: 14 }}>
      <Copy kind="label">{changes(saved.patch, draft).length ? 'Em edição' : 'Perfil do projeto'}</Copy>
      <Copy kind="title">{profile}</Copy>
      <Copy>{count ? count + (count === 1 ? ' ajuste local' : ' ajustes locais') :
        saved.legacyPrefer ? 'Usa a preferência anterior do cadastro pessoal.' : 'Segue o padrão pessoal.'}</Copy>
      <View style={{ ...row, gap: 16 }}>
        {[['Autonomia', get('autonomy')], ...strategy].map(([name, text]) =>
          <View key={name} style={{ gap: 4, flexGrow: 1, flexBasis: 102, flexShrink: 1 }}>
            <Copy kind="muted">{name}</Copy><Copy kind="bold" live>{text}</Copy>
          </View>)}
      </View>
      <View style={between}>
        <View style={{ flexGrow: 1, gap: 4 }}>
          <HelpLabel name={'Vagas iniciais · ' + (Number.isFinite(requested) ? requested : '—') + ' de ' + capacity}
            context="Vagas iniciais" hint="Quantas tarefas podem começar ao mesmo tempo." />
          <Copy kind="muted">{origin(saved, draft, start)}</Copy>
        </View>
        <View style={{ flexBasis: 264, flexGrow: 1, flexShrink: 1, maxWidth: '100%' }}>
          <NumberField name="Vagas iniciais" value={requested} max={capacity}
            change={n => edit(put(draft, start, n))} />
        </View>
      </View>
      {field(draft, start) !== undefined && <Button text="Usar padrão" name="Usar padrão em Vagas iniciais"
        plain onPress={() => edit(put(draft, start))} />}
    </Box>
    <Copy kind="heading">Perfis rápidos</Copy>
    <View style={{ ...row, alignItems: 'stretch' }}>
      {suggestions.map(s => <Button key={s.name} text={s.name} icon={s.icon} selected={s.name === profile}
        style={{ flexBasis: '30%', minWidth: 175, maxWidth: '100%', flexGrow: 1, flexShrink: 1 }} help={s.blocked || s.help} disabled={!!s.blocked}
        expanded={s.draft ? proposal?.name === s.name : undefined}
        onPress={() => s.draft ? propose({ name: s.name, draft: s.draft }) : customize()} />)}
    </View>
    {candidate && <Sheet title="Conferir sugestão" close={() => propose(undefined)}>
      <Copy>Confira as mudanças e os campos que voltarão a acompanhar o padrão.</Copy>
      <Differences saved={saved} before={draft} after={candidate} />
      <Button plain text="Cancelar" onPress={() => propose(undefined)} />
      <Button primary text="Usar no rascunho" onPress={() => { form.edit(candidate); propose(undefined) }} />
    </Sheet>}
    <Copy kind="heading">Ajustes essenciais</Copy>
  </>
}

export function Assignments({ form, risk }: { form: Form, risk: Risk }) {
  const [batch, set] = useState<{id:string, keys:string[], exclusions?:Record<string,string>, draft:Patch}>()
  const { saved, draft } = form
  const prefix = 'profiles.' + risk + '.'
  const fixed = value(saved, draft, prefix + 'strategy') === 'fixed'
  const current = batch?.draft === draft ? batch : undefined
  const keys = current?.keys ?? []
  const field = prefix + (fixed ? 'fixed' : 'prefer') + 'ByAssignment.'
  return <Box>
    <Copy kind="heading">Alterar em lote</Copy>
    <Copy kind="muted">O motor confere cada atividade com os ajustes do rascunho.</Copy>
    <TargetPicker name="Destino em lote" form={form} field={fixed ? 'fixed' : 'prefer'} risk={risk} current={current?.id}
      choose={(id,keys,exclusions) => set({id,keys,exclusions,draft})} />
    {current && <>
      <Copy kind="bold">{keys.length} atividades incluídas</Copy>
      {Object.entries(activities).map(([key,name]) => <Copy key={key}>
          {name} · {keys.includes(key) ? displayChoice(saved,draft,value(saved,draft,field + key)) + ' → ' + displayChoice(saved,draft,current.id) :
          'Excluída · ' + reason(current.exclusions?.[key] ?? 'PROJECT_RESTRICTION_DENIED')}
      </Copy>)}
    </>}
    <Button text="Usar nas atividades compatíveis" disabled={!keys.length}
      onPress={() => current && form.edit(keys.reduce((next, key) => put(next,field+key,current.id),draft))} />
  </Box>
}
export function Simulator({ form, project }: { form: Form, project: Project }) {
  const { colors } = useContext(Theme)
  const { saved, draft } = form
  const classes = [...new Set(draftTargets(saved,draft).flatMap(t => t.allowedData))]
  const showTarget = (item: unknown) => displayChoice(saved, draft, item)
  const [input, set] = useState<Hypothesis>({ slices: 10, route: 'full', risk: 'low',
    dataClass: saved.risks.low.dataClass ?? classes[0] })
  const [selected, select] = useState('')
  const plans = saved.plans ?? []
  const runId = plans.includes(selected) ? selected : ''
  const [submitted, submit] = useState<Simulation>()
  const { slices, route, risk, dataClass } = input
  const matches = runId ? submitted && 'runId' in submitted && submitted.runId === runId : submitted === input
  const example = matches && !project.busy && !project.error ? project.example : undefined
  const result = example?.simulation
  const tiers = value(saved, draft, 'sizing.tiers') as Tier[]
  const minimum = result?.minimum ?? 2 * slices + (route === 'full' ? 6 : 3)
  const ceiling = Number(value(saved, draft, 'restrictions.limit'))
  const tier = tiers.find(t => slices <= t.upTo)
  const limit = result?.limit ?? (tier ? Math.min(tier.limit, ceiling || tier.limit) : undefined)
  const valid = !!runId || Number.isSafeInteger(slices) && slices > 0 && slices <= 512
  const error = issue(saved, draft)
  return <>
    <HelpLabel name="Simulador" hint="Escolha um plano ou simule uma demanda. A rota define as etapas, o risco escolhe o perfil e o tipo de dados filtra os modelos permitidos. Nenhuma tarefa será enviada." />
    {!!plans.length && <Select name="Plano local" value={runId || 'Sem plano'} options={['Sem plano', ...plans]}
      choose={id => select(String(id))} />}
    {runId ? <Copy kind="muted">Simula o plano registrado nesta demanda com os ajustes do rascunho. Nenhum trabalho será enviado.</Copy> : <>
    <HelpLabel name="Fatias de trabalho" hint="Quantidade de partes da demanda usada para estimar o trabalho. A simulação não altera o projeto." />
    <NumberField name="Fatias de trabalho" value={slices} change={n => set({ ...input, slices: n })} max={512} />
    <Select name="Rota" value={route} options={['full', 'short']} names={{ full: 'Rota completa', short: 'Rota curta' }}
      choose={id => set({ ...input, route: id as Hypothesis['route'] })} />
    <Select name="Risco" value={risk} options={Object.keys(risks)} names={risks}
      choose={id => set({ ...input, risk: id as Risk })} />
    <Select name="Dados" value={dataClass} options={classes} choose={id => set({ ...input, dataClass: String(id) })} />
    </>}
    {(!runId || result && !result.error) && (!valid ? <Copy live>Use de 1 a 512 fatias.</Copy> : <>
      <View style={between}><Copy>Atribuições mínimas</Copy><Copy kind="bold" live>{minimum} / {limit ?? '—'}</Copy></View>
      <View style={{ height: 8, backgroundColor: colors.surface2, borderRadius: 4, flexDirection: 'row' }}>
        <View style={{ height: 8, borderRadius: 4, flex: limit ? Math.min(1, minimum / limit) : 0,
          backgroundColor: !limit || limit < minimum ? colors.statusWarning : colors.accent }} />
      </View>
      <Copy live>{!limit ? 'Aviso · Sem faixa aplicável' : minimum > limit ? 'Aviso · Orçamento insuficiente' :
        (limit - minimum) + ' atribuições livres'}</Copy>
    </>)}
    <Button text="Simular no motor" icon="ChartNoAxesColumn" disabled={project.busy || project.offline || !valid || !!error}
      onPress={() => {
        const request = runId ? { runId } : input
        submit(request)
        void project.reviewChanges(request)
      }} />
    {project.error && <Copy live>{diagnostic(project.error)}</Copy>}
    {result?.error && <Copy live>Aviso da simulação · {result.error}</Copy>}
    {result && !result.error && <>
      <Copy kind="bold" live>{result.initialCapacity} vagas iniciais de {result.ceiling}</Copy>
      <Copy kind="muted">{result.at ? (result.partial ? 'Previsão parcial' : 'Previsão') + ' · ' + new Date(result.at).toLocaleTimeString() : 'Previsão estrutural'} · O despacho confere a oferta atual e os limites antes de executar.</Copy>
      <Copy kind="muted">Prioridade na estratégia equilibrada · demanda, atividade, projeto, preferência pessoal e padrão.</Copy>
      {!!runId && <>
        <Copy>{result.sliceCount} fatias · {result.route === 'short' ? 'Rota curta' : 'Rota completa'} · {risks[result.risk]}</Copy>
        <Copy>Autonomia · {format(result.autonomy)}</Copy>
        <Copy live>Primeira onda · {result.firstWave?.join(', ') || 'Sem atividades disponíveis'}</Copy>
      </>}
      {result.eligibility?.map(item => <View key={item.assignment + '/' + (item.sliceId ?? '')} style={{ gap: 4 }}>
        <Copy>{activities[item.assignment]}{item.sliceId ? ' · ' + item.sliceId : ''}</Copy>
        <Copy kind="muted">Elegíveis · {showTarget(item.targets)}{item.preferred ? ' · Prefere ' + showTarget(item.preferred) : ''}</Copy>
        {item.selected !== undefined && <>
          {result.previous && <Copy>Salvo · {showTarget(result.previous.find(row => row.assignment === item.assignment && row.sliceId === item.sliceId)?.selected ?? result.previousError ?? 'Sem escolha comprovada')}</Copy>}
          <Copy>Previsão · {showTarget(item.selected ?? 'Sem escolha comprovada')}{item.reason ? ' · ' + forecastReason(item.reason) : ''}</Copy>
          {item.cost && <Copy>Custo declarado · {item.cost.amount} {item.cost.currency} / {item.cost.unit}</Copy>}
          {item.blockers?.map(row => <Copy kind="muted" key={row}>Impedimento · {row}</Copy>)}
          <Copy kind="muted">Alternativas · {showTarget(item.alternatives ?? [])}</Copy>
        </>}
      </View>)}
    </>}
    <Copy kind="heading">Diagnóstico</Copy>
    {error && <Copy live>Impede aplicar · {error.message}</Copy>}
    <Warnings snapshot={example ?? saved} />
    {!error && !example && <Copy kind="muted">O motor confere os dois riscos na simulação e na revisão.</Copy>}
  </>
}
function forecastReason(code?:string) {
  const reasons:Record<string,string>={FIXED:'Regra fixa',PREFERENCE:'Preferência',
    demand:'Preferência da demanda',personalAssignment:'Preferência da atividade',
    personalProject:'Preferência do projeto',personalGlobal:'Preferência pessoal',defaults:'Padrão',
    LOW_COST:'Menor custo',APPROVED_ORDER:'Ordem aprovada',HIGH_QUALITY:'Qualidade',CLASS_FIT:'Classe adequada',
    ROUTING_NO_ELIGIBLE:'Sem destino disponível',ROUTING_EXACT_UNSATISFIED:'Regra exata sem opção'}
  return code ? reasons[code] ?? code : ''
}
export function History({ project }: { project: Project }) {
  return <>
    <Copy kind="muted">Até 20 revisões. Restaurar substitui o rascunho e exige nova revisão.</Copy>
    {project.history?.map(item => <Box key={item.revision}>
      <Copy kind="bold">Revisão {item.revision}</Copy>
      <Copy>{new Date(item.at).toLocaleString('pt-BR')}</Copy>
      <Copy kind="muted">{item.fields.map(title).join(' · ') || 'Padrão do projeto'}</Copy>
      <Button text={'Restaurar revisão ' + item.revision} disabled={project.busy || project.offline}
        onPress={() => { void project.reviewChanges(undefined, item.revision) }} />
    </Box>)}
    {project.history?.length === 0 && <Copy>Nenhuma revisão disponível.</Copy>}
    <Button text="Consultar histórico" onPress={project.loadHistory} disabled={project.busy} />
    <Copy kind="heading">Recuperação</Copy>
    <Copy kind="muted">Retirar o documento desativa as exceções e restaura a consulta à preferência legada.</Copy>
    <Button text="Revisar retirada do documento" expanded={project.recovery?.kind === 'detach'} disabled={project.busy || project.offline}
      onPress={() => project.recover('detach')} />
  </>
}
