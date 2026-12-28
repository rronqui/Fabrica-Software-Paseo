import { useContext, useState } from 'react'
import { View } from 'react-native'
import { Box, Button, Copy, Input, NumberField, Select, Sheet, Theme, between, row } from './ui'
import {
  activities, changes, field, format, issue, norm, origin, paths, presets, put, risks, title, value,
  type Hypothesis, type Patch, type Risk, type Simulation, type Tier,
} from './model'
import { type Form } from './fields'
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
          <Copy kind="bold" live>Vagas iniciais · {Number.isFinite(requested) ? requested : '—'} de {capacity}</Copy>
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

export function Catalog({ form, project }: { form: Form, project: Project }) {
  const [search, filter] = useState('')
  const { saved } = form
  const targets = (project.catalog ?? saved.base.targets).filter(target =>
    norm(Object.values(target).join(' ')).includes(norm(search)))
  const [limit, more] = useState(10)
  return <>
    <Copy kind="heading">Destinos do cadastro</Copy>
    <Copy kind="muted">O operador mantém identidade, preço, qualidade e dados autorizados. O cadastro não confirma a oferta ao vivo.</Copy>
    <Input name="Buscar destinos" text={search} change={text => { filter(text); more(10) }} />
    {!targets.length && <Copy>Nenhum destino encontrado.</Copy>}
    {targets.slice(0, limit).map(t => <Box key={t.id}>
      <Copy kind="bold">{t.model} · {t.effort}</Copy>
      <Copy>{t.provider} · {t.service} · {t.mode}</Copy>
      <Copy>Qualidade {t.qualityClass} · {format(t.allowedData)}</Copy>
      <Copy kind="muted">{(['low', 'high'] as const).filter(key =>
        saved.risks[key].eligibility.some(item => item.targets.includes(t.id))).map(key => risks[key]).join(' · ') ||
        'Fora da seleção automática na leitura'}</Copy>
      {form.advanced && <>
        <Copy kind="muted">{t.id} · {t.adapter} · {t.authority}</Copy>
        <Copy>Preço · {t.cost ? format(t.cost.amount) + ' ' + t.cost.currency + ' / ' + t.cost.unit : 'Não informado'}</Copy>
      </>}
    </Box>)}
    {limit < targets.length && <Button text="Ver mais destinos" onPress={() => more(limit + 10)} />}
    <Copy kind="heading">Escolhas do projeto</Copy>
  </>
}

export function Assignments({ form, risk }: { form: Form, risk: Risk }) {
  const [target, setTarget] = useState('')
  const { saved, draft } = form
  const projection = saved.risks[risk]
  const prefix = 'profiles.' + risk + '.'
  const fixed = value(saved, draft, prefix + 'strategy') === 'fixed'
  const keys = projection.eligibility.filter(item => item.targets.includes(target)).map(item => item.assignment)
  return <Box>
    <Copy kind="heading">Alterar em lote</Copy>
    <Copy kind="muted">Escolha um destino para as atividades compatíveis na última leitura. O motor revalida o conjunto na revisão.</Copy>
    <Select name="Destino em lote" value={target || undefined} choose={id => setTarget(String(id))}
      options={[...new Set(projection.eligibility.flatMap(item => item.targets))]} />
    {!!target && <Copy>{keys.map(k => activities[k]).join(' · ')}</Copy>}
    <Button text="Usar nas atividades compatíveis" disabled={!keys.length}
      onPress={() => form.edit(keys.reduce((next, key) =>
        put(next, prefix + (fixed ? 'fixed' : 'prefer') + 'ByAssignment.' + key, target), draft))} />
  </Box>
}

export function Simulator({ form, project }: { form: Form, project: Project }) {
  const { colors } = useContext(Theme)
  const { saved, draft } = form
  const classes = [...new Set(saved.base.targets.flatMap(t => t.allowedData))]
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
    <Copy kind="heading">Simulador</Copy>
    {!!plans.length && <Select name="Plano local" value={runId || 'Sem plano'} options={['Sem plano', ...plans]}
      choose={id => select(String(id))} />}
    {runId ? <Copy kind="muted">Simula o plano registrado nesta demanda com os ajustes do rascunho. Nenhum trabalho será enviado.</Copy> : <>
    <Copy kind="muted">Hipótese estrutural, sem plano ou envio. A primeira onda depende das tarefas reais.</Copy>
    <Copy kind="bold">Fatias de trabalho</Copy>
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
      {!!runId && <>
        <Copy>{result.sliceCount} fatias · {result.route === 'short' ? 'Rota curta' : 'Rota completa'} · {risks[result.risk]}</Copy>
        <Copy>Autonomia · {format(result.autonomy)}</Copy>
        <Copy live>Primeira onda · {result.firstWave?.join(', ') || 'Sem atividades disponíveis'}</Copy>
      </>}
      {result.eligibility?.map(item => <View key={item.assignment + '/' + (item.sliceId ?? '')} style={{ gap: 4 }}>
        <Copy>{activities[item.assignment]}{item.sliceId ? ' · ' + item.sliceId : ''}</Copy>
        <Copy kind="muted">{format(item.targets)}{item.preferred ? ' · Prefere ' + item.preferred : ''}</Copy>
      </View>)}
    </>}
    <Copy kind="heading">Diagnóstico</Copy>
    {error && <Copy live>Impede aplicar · {error.message}</Copy>}
    <Warnings snapshot={example ?? saved} />
    {!error && !example && <Copy kind="muted">O motor confere os dois riscos na simulação e na revisão.</Copy>}
  </>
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
