import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { AppState, KeyboardAvoidingView, ScrollView, View, useWindowDimensions } from 'react-native'
import { useWorkspaceLayout, type PluginWorkspacePanelProps } from '@getpaseo/plugin/client'
import { Icon } from '@getpaseo/plugin/client/ui'
import { AndroidPanel, Box, Button, Copy, Input, Sheet, Theme, between, row } from './ui'
import { Capacity, Confirmation, Differences, Pending, Warnings } from './Compare'
import { fields, search, Setting } from './fields'
import { changes, displayChoice, format, issue, localTargets, paths, put, record, reset, riskOf, risks, section, sectionIcons,
  sections, title, value, type Aliases, type Patch, type Risk, type Snapshot } from './model'
import { Assignments, History, Overview, Simulator } from './sections'
import { Catalog } from './Catalog'
import { diagnostic, useProject } from './useProject'

type Props = PluginWorkspacePanelProps & {
  access: { allows: (workspaceId: string) => boolean, subscribe: (notify: () => void) => () => void },
}
export function Editor(props: Props) {
  const { workspaceId, host, theme, access, tab } = props
  const allowed = useSyncExternalStore(access.subscribe, () => access.allows(workspaceId))
  const [foreground, active] = useState(AppState.currentState === 'active')
  const shown = useWorkspaceLayout(workspaceId, layout =>
    layout.focusedTabId === tab.id || layout.panes.some(p => p.activeTabId === tab.id))
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => active(state === 'active'))
    return () => subscription.remove()
  }, [])
  const panel = workspaceId && host.id && allowed ? <Panel {...props} visible={!!shown && foreground}
    key={JSON.stringify([host.id, workspaceId, tab.id])} /> : <Copy live>{diagnostic('DENIED')}</Copy>
  return <Theme.Provider value={theme}>
    {props.layout.platform === 'android' ? <AndroidPanel>{panel}</AndroidPanel> : panel}
  </Theme.Provider>
}

function affectedField(saved: Snapshot, draft: Patch, id: string) {
  const aliases = { ...saved.base.aliases, ...draft.aliases as Aliases }
  const matches = (target: unknown) => {
    if (typeof target !== 'string') return false
    let name = target
    for (let i = 0; i < 32 && Object.hasOwn(aliases, name); i++) name = aliases[name]
    return name === id
  }
  const changed = changes(saved.patch, draft)
  const direct = changed.find(path => {
    const choice = value(saved,draft,path)
    if (path === 'prefer' && record(choice)) return matches(choice.target)
    return /ByAssignment\.|\.defaultTarget$/.test(path) && matches(choice)
  })
  if (direct) return direct
  if (changed.includes('localTargets') && localTargets(draft).some(t => t.id === id)) return 'localTargets'
  if (changed.includes('aliases') && Object.values(aliases).some(matches)) return 'aliases'
  return changed.find(path => {
    const list = value(saved,draft,path)
    return path.endsWith('.allowedTargets') && Array.isArray(list) && list.some(matches)
  }) ?? changed.find(path => path === 'prefer' || path.includes('restrictions.') || path.endsWith('.strategy')) ?? 'prefer'
}

function Panel({ theme, workspaceId, visible, tab, layout }: Props & { visible: boolean }) {
  const project = useProject(workspaceId, visible)
  const { snapshot: saved, draft, edit, error, offline, busy, conflict, pending, notice } = project
  const { colors } = theme
  const windowSize = useWindowDimensions()
  const [bounds, measure] = useState(windowSize)
  const available = bounds.width / Math.max(1, windowSize.fontScale, (theme.fontSize?.base ?? 15) / 15)
  const compact = layout.compact || available < 840
  const wide = !compact && available >= 1200
  const short = bounds.height / Math.max(1, windowSize.fontScale) < 460
  const [page, setPage] = useState(0)
  const [advanced, expand] = useState(false)
  const [risk, selectRisk] = useState<Risk>('low')
  const [modal, show] = useState<'navigation' | 'simulation' | 'discard'>()
  const [query, filter] = useState('')
  const [personal, onlyPersonal] = useState(false)
  const [focus, highlight] = useState<string>()
  const scroll = useRef<ScrollView>(null)
  const count = saved ? changes(saved.patch, draft).length : 0
  const invalid = error === 'CATALOG_CHANGED' ? project.invalidTarget : undefined
  const affected = saved && invalid ? affectedField(saved,draft,invalid) : undefined
  useEffect(() => {
    if (!affected) return
    setPage(section(affected))
    highlight(affected)
    expand(true)
    const targetRisk = riskOf(affected)
    if (targetRisk) selectRisk(targetRisk)
    show(undefined)
  }, [affected,invalid])
  useEffect(() => {
    tab.setModified?.(!!count)
    return () => tab.setModified?.(false)
  }, [tab, !!count])
  useEffect(() => { if (!visible || !saved || conflict) show(undefined) }, [visible, !!saved, conflict])
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }) }, [page, focus, !!error, !!conflict])

  if (!visible) return null
  if (!saved) return <ScrollView contentContainerStyle={{ gap: 14, padding: 18 }}>
    <Copy kind="heading">Configurar Fábrica</Copy>
    <Copy live>{error ? diagnostic(error) : 'Consultando o projeto…'}</Copy>
    {error && <Button text="Tentar novamente" onPress={project.refresh} />}
    {(error === 'PROJECT_BINDING_CHANGED' || error === 'RECOVERY_REQUIRED') && <Button text="Revisar vínculo" expanded={project.recovery?.kind === 'rebind'} disabled={busy}
      onPress={() => project.recover('rebind')} />}
    <Pending project={project} />
    <Confirmation project={project} />
  </ScrollView>

  const form = { saved, draft, edit, advanced, focus, workspaceId, deny: project.deny,
    granted: project.granted, confirmGrant: project.confirmGrant, revoked: project.revoked,
    grantError: error ? diagnostic(error) : undefined }
  const problem = issue(saved, draft)
  function go(next: number, path?: string) {
    setPage(next)
    show(undefined)
    filter('')
    onlyPersonal(false)
    highlight(path)
    if (path) {
      expand(true)
      if (riskOf(path)) selectRisk(riskOf(path)!)
    }
    if (next === 5 && count && !problem && !project.comparison) void project.compare()
    if (next === 6) void project.loadHistory()
  }
  const jump = (path: string) => go(section(path), path)
  const personalized = paths(draft)
  const results = search(form, query).filter(path => !personal || personalized.includes(path))
  const navigation = <>
    <Input name="Buscar ajustes" text={query} change={filter} />
    <Button text="Personalizados" icon="ListFilter" plain selected={personal} onPress={() => onlyPersonal(!personal)} />
    {query || personal ? <>
      {!results.length && <Copy kind="muted">Nenhum ajuste encontrado.</Copy>}
      {results.map(path => <Button key={path} plain text={title(path)} onPress={() => jump(path)} />)}
    </> : <>
      <Copy kind="label">Configurações</Copy>
      {sections.map((name, i) => <Button key={name} icon={sectionIcons[i]} selected={page === i}
        text={name} plain onPress={() => go(i)} />)}
    </>}
  </>
  const status = offline ? 'Sem conexão' : conflict ? 'Revisão alterada' : busy ? 'Consultando…' :
    count ? 'Rascunho · ' + count + (count === 1 ? ' alteração' : ' alterações') : 'Atualizado'
  const editorFields = fields(form, page, risk)
  const providerField = 'restrictions.allowedProviders'
  const selectedFields = editorFields.filter(path => path !== focus && path !== providerField)
  if (page === 2 && !advanced) selectedFields.sort((a,b) =>
    Number(b.includes('ByAssignment.')) - Number(a.includes('ByAssignment.')))
  const restore = personalized.filter(path => section(path) === page && (page !== 2 || riskOf(path) === risk))
  const suspended = saved.warnings.includes('PROJECT_REVIEW_REQUIRED')
  const actions = (!!count || suspended) && !conflict && !pending && <View style={{ ...row, justifyContent: 'flex-end', padding: 10,
    borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.surface1 }}>
    {!!count && <Button text="Descartar" expanded={modal === 'discard'} disabled={busy} onPress={() => show('discard')} plain />}
    <Button text={problem ? 'Ver impedimentos' : !count ? 'Revisar ampliação suspensa' : 'Revisar ' + count + (count === 1 ? ' alteração' : ' alterações')}
      primary expanded={invalid ? undefined : !!project.review} disabled={busy || offline}
      onPress={() => problem ? jump(problem.path) : project.reviewChanges()} />
  </View>

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface0 }}
    behavior={layout.platform === 'android' ? 'height' : undefined}
    onLayout={event => {
      const { width, height } = event.nativeEvent.layout
      if (width > 0 && height > 0) measure(prev => prev.width === width && prev.height === height ? prev : { ...prev, width, height })
    }}>
    <View style={{ ...between, paddingHorizontal: compact ? 12 : 20, paddingVertical: 10,
      borderBottomWidth: 1, borderColor: colors.border }}>
      <View style={{ ...row, flex: 1, flexWrap: 'nowrap' }}>
        <Icon name="Factory" size={22} color={colors.accent} />
        <View style={{ flexShrink: 1, gap: 2 }}>
          <Copy kind="bold">{saved.project}</Copy>
          <Copy kind="muted">{saved.host} · {saved.revision.slice(0, 8)}</Copy>
        </View>
      </View>
      {!short && <Copy kind="muted" live>{status}</Copy>}
    </View>
    <View style={{ flex: 1, flexDirection: 'row', minHeight: 0 }}>
      {!compact && !conflict && <ScrollView style={{ width: 234, flexGrow: 0, borderRightWidth: 1, borderColor: colors.border }}
        keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 14, gap: 8 }}>{navigation}</ScrollView>}
      <ScrollView ref={scroll} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ maxWidth: 820, width: '100%', alignSelf: 'center', padding: compact ? 12 : 22, gap: 16 }}>
        {short && <Copy kind="muted" live>{status}</Copy>}
        {error && <Box tone="statusDanger"><Copy live>{diagnostic(error)}</Copy>
          {affected && <Copy live>{title(affected)} · {invalid}</Copy>}
          {affected === 'localTargets' && <Button autoFocus text={'Retirar do rascunho · ' + invalid} onPress={() => {
            const remaining = localTargets(draft).filter(t => t.id !== invalid)
            edit(put(draft,'localTargets',remaining.length ? remaining : undefined))
          }} />}
          {offline && <Button text="Reconectar" onPress={project.refresh} />}</Box>}
        {notice && <Box tone={project.unconfirmed ? 'statusWarning' : 'statusSuccess'}><Copy live>{notice}</Copy></Box>}
        <Pending project={project} />
        {conflict && !pending && <Confirmation project={project} />}
        {!conflict && !pending && <>
          {!wide && <View style={between}>
            {compact && <Button text="Seções" icon="Menu" plain
              expanded={modal === 'navigation' ? true : focus ? undefined : false} onPress={() => { highlight(undefined); show('navigation') }} />}
            <Button text="Simular" icon="ChartColumn" plain expanded={invalid ? undefined : modal === 'simulation'} onPress={() => show('simulation')} />
          </View>}
          <View style={between}>
            <Copy kind="title">{page ? sections[page] : 'Configurar projeto'}</Copy>
            <View style={row}>
              <Button text="Essencial" selected={!advanced} onPress={() => { expand(false); highlight(undefined) }} />
              <Button text="Avançado" selected={advanced} onPress={() => expand(true)} />
            </View>
          </View>
          {problem && <Box tone="statusDanger">
            <Copy kind="bold" live>Impede aplicar · {title(problem.path)}</Copy>
            <Copy>{problem.message}</Copy>
            <Button text="Corrigir ajuste" onPress={() => jump(problem.path)} />
          </Box>}
          {focus && editorFields.includes(focus) && <Setting key={invalid ? 'correction-' + focus : focus} form={form} path={focus} />}
          {page === 0 && <Overview form={form} customize={() => { expand(true); go(3) }} />}
          {page === 1 && focus !== providerField && <Setting form={form} path={providerField} />}
          {page === 1 && <Catalog key={saved.sessionId} form={form} />}
          {page === 2 && <>
            <View style={row}>{(['low', 'high'] as const).map(key =>
              <Button key={key} text={risks[key]} selected={key === risk}
                onPress={() => { selectRisk(key); highlight(undefined) }} />)}</View>
            <Copy kind="muted">Escolha uma atividade para trocar provedor, modelo ou esforço.</Copy>
          </>}
          {selectedFields.map(path => <Setting key={path} form={form} path={path} />)}
          {page === 2 && <Assignments key={risk} form={form} risk={risk} />}
          {page === 3 && <Box>
            <Copy kind="heading">Capacidade na última leitura</Copy>
            {(['low', 'high'] as const).map(key => {
              const current = saved.risks[key]
              const sample = current.optimization?.sampleCount
              return <View key={key} style={{ gap: 4 }}>
                <Copy>{risks[key]} · {current.error ?? (current.initialCapacity + ' de ' + current.ceiling)}</Copy>
                {sample !== undefined && <Copy kind="muted">{sample} amostras comparáveis
                  {sample < 5 ? ' · Histórico insuficiente para aplicar automaticamente.' : ''}</Copy>}
              </View>
            })}
          </Box>}
          {page === 4 && <Box>
            <Copy kind="heading">Preços declarados</Copy>
            {saved.config.targets.map(t => <Copy key={t.id}>{displayChoice(saved,draft,t.id)} · {t.cost ?
              format(t.cost.amount) + ' ' + t.cost.currency + ' / ' + t.cost.unit : 'Não informado'}</Copy>)}
          </Box>}
          {page === 5 && <>
            <Copy kind="heading">Padrão pessoal e ajustes do projeto</Copy>
            <Differences saved={saved} after={draft} compare edit={edit} go={jump} />
            {!count ? <Capacity snapshot={saved} /> : project.comparison ?
              <Capacity snapshot={project.comparison} /> :
              <Button text="Calcular resultado do rascunho" onPress={project.compare}
                disabled={!!problem || busy || offline} />}
            <Button text="Restaurar padrão do projeto" onPress={() => edit(saved.legacyPrefer ? { prefer: null } : {})} />
            {!!count && <><Copy kind="heading">Salvo e rascunho</Copy><Differences saved={saved} after={draft} /></>}
          </>}
          {page === 6 && <History project={project} />}
          {!!restore.length && <Button text="Restaurar padrão da seção" icon="RotateCcw"
            onPress={() => edit(restore.reduce((next, path) => reset(saved, next, path), draft))} />}
          {!advanced && page > 0 && page < 4 &&
            <Button text="Mostrar opções avançadas" onPress={() => expand(true)} />}
          {page === 0 && <>
            <Copy kind="heading">Explorar configurações</Copy>
            {sections.slice(1, 5).map((name, i) => <Button key={name} text={name} icon={sectionIcons[i + 1]}
              onPress={() => go(i + 1)} />)}
            {!wide && <Warnings snapshot={saved} />}
          </>}
        </>}
        {short && actions}
      </ScrollView>
      {wide && !conflict && !pending && <ScrollView style={{ width: 330, flexGrow: 0, borderLeftWidth: 1,
        borderColor: colors.border }} contentContainerStyle={{ padding: 18, gap: 14 }}>
        <Simulator form={form} project={project} />
      </ScrollView>}
    </View>
    {!short && actions}
    {!conflict && <Confirmation project={project} />}
    {modal === 'navigation' && <Sheet title="Seções" close={() => show(undefined)}>{navigation}</Sheet>}
    {modal === 'simulation' && <Sheet title="Simular" close={() => show(undefined)}>
      <Simulator form={form} project={project} />
      <Button text="Voltar" onPress={() => show(undefined)} />
    </Sheet>}
    {modal === 'discard' && <Sheet title="Descartar rascunho?" close={() => show(undefined)}>
      <Copy>As alterações pendentes em {saved.project} serão perdidas.</Copy>
      <Button text="Continuar editando" onPress={() => show(undefined)} />
      <Button text="Descartar alterações" onPress={() => { edit(saved.patch); show(undefined) }} />
    </Sheet>}
  </KeyboardAvoidingView>
}
