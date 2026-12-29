import { View } from 'react-native'
import { Box, Button, Copy, Sheet, row } from './ui'
import {
  changes, displayChoice, field, format, origin, paths, reset, risks, section, sections, title, value, type Patch, type Recovery, type Snapshot,
} from './model'
import { diagnostic, type Project } from './useProject'

function effect(path: string) {
  if (path === 'autonomy') return 'Uma redução vale no próximo controle. Aumentos respeitam a autorização da abertura.'
  if (path === 'parallelism.workspace') return 'Uma troca de ambiente pode impedir o próximo envio.'
  if (/restrictions|profiles.*strategy/.test(path)) return 'Alterar a elegibilidade ou reduzir limites pode bloquear o próximo controle.'
  if (/prefer|aliases|fixed|Target/.test(path)) return 'Novas escolhas na próxima abertura. As concessões continuam sujeitas a verificação.'
  return 'Vale na próxima abertura. Demandas em curso mantêm o agendamento e a faixa originais.'
}
function RuleSources({ snapshot, path }: { snapshot: Snapshot, path: string }) {
  const key = path === 'parallelism.default' ? 'capacity' : path.includes('restrictions.') ? path.split('.').at(-1) : ''
  if (!key) return null
  const personal = field(snapshot.base.restrictions, key)
  const root = field(snapshot.rootRestrictions, key)
  const numeric = [personal, root].filter((v): v is number => typeof v === 'number')
  const bound = key === 'minQualityClass' ? Math.max(...numeric) : Math.min(...numeric)
  return <>
    {personal !== undefined && <Copy kind="muted">Pessoal · {format(personal)}</Copy>}
    {root !== undefined && <Copy kind="muted">Raiz · {format(root)}</Copy>}
    {Number.isFinite(bound) && <Copy>Limite obrigatório · {format(bound)}</Copy>}
  </>
}

export function Capacity({ snapshot }: { snapshot: Snapshot }) {
  const requested = snapshot.requestedDefault ?? value(snapshot, snapshot.patch, 'parallelism.default')
  return <Box>
    <Copy kind="heading">Vagas por risco</Copy>
    <Copy>Solicitadas · {format(requested)}</Copy>
    <Copy kind="muted">Teto do projeto · {snapshot.config.restrictions.capacity}</Copy>
    {(['low', 'high'] as const).map(key => {
      const result = snapshot.risks[key]
      const capacity = field(snapshot.config, 'profiles.' + key + '.restrictions.capacity')
      return <View key={key} style={{ gap: 4 }}>
        <Copy kind="bold">{risks[key]} · {result.error ?? (result.initialCapacity + ' de ' + result.ceiling)}</Copy>
        {capacity !== undefined && <Copy kind="muted">Teto do perfil · {format(capacity)}</Copy>}
      </View>
    })}
    <Copy kind="muted">O motor calcula as vagas iniciais e o teto de cada risco. A demanda pode impor outros limites.</Copy>
  </Box>
}

export function Differences({ saved, after, before = saved.patch, edit, compare, go }: {
  saved: Snapshot, before?: Patch, after: Patch, edit?: (draft: Patch) => void, compare?: boolean, go?: (path: string) => void,
}) {
  const items = compare ? paths(after) : changes(before, after)
  if (compare && saved.legacyPrefer && after.prefer === undefined) items.push('prefer')
  return <>
    {!items.length && <Copy kind="muted">{compare ? 'Todos os ajustes seguem o padrão pessoal.' : 'Nenhuma alteração.'}</Copy>}
    {items.map(path => {
      const left = compare ? field(saved.base, path) : value(saved, before, path)
      const right = value(saved, after, path)
      return <Box key={path} tone={path === 'autonomy' ? 'statusWarning' : undefined}>
        <Copy kind="label">{sections[section(path)]}</Copy>
        <Copy kind="bold">{title(path)}</Copy>
        <Copy>{displayChoice(saved, before, left)} → {displayChoice(saved, after, right)}</Copy>
        <Copy kind="muted">{compare ? 'Padrão pessoal' : origin(saved, before, path)} → {origin(saved, after, path)}</Copy>
        <RuleSources snapshot={saved} path={path} />
        <Copy kind="muted">{effect(path)}</Copy>
        {edit && <View style={row}>
          <Button plain text="Usar padrão" name={'Usar padrão em ' + title(path)}
            onPress={() => edit(reset(saved, after, path))} />
          {go && <Button plain text="Editar" name={'Editar ' + title(path)} onPress={() => go(path)} />}
        </View>}
      </Box>
    })}
  </>
}

const warnings: Record<string, string> = {
  PROJECT_GRANT_REQUIRED: 'Há destinos locais suspensos. Confira as referências e retire as linhas ou solicite renovação.',
  PROJECT_LINKED_SCOPE: 'O motor consultou apenas as demandas da pasta atual. O impacto nas outras worktrees vinculadas não foi verificado. A próxima ação nelas pode ser bloqueada.',
  PROJECT_MOVED: 'Mesma pasta em novo local. O vínculo manterá as restrições e as escolhas deste projeto.',
  PROJECT_RESET: 'O documento anterior ficará separado. Esta pasta usará o padrão pessoal.',
  PROJECT_REVIEW_REQUIRED: 'Ampliação suspensa porque a origem mudou. Revise as autorizações.',
  PROJECT_PREFERENCE_UNAVAILABLE: 'Uma preferência ficou indisponível. Confira os destinos por atividade.',
  PROJECT_CAPACITY_LIMITED: 'O pedido salvo supera o novo teto. O motor usa a capacidade permitida.',
  WORKTREE_BASE_MISMATCH: 'A raiz não oferece a worktree necessária. Confira o Git ou escolha pasta compartilhada.',
  PROJECT_FIXED_PREFERENCE_CONFLICT_LOW: 'Baixo risco fixo rejeita planos com preferência própria.',
  PROJECT_FIXED_PREFERENCE_CONFLICT_HIGH: 'Alto risco fixo rejeita planos com preferência própria.',
}
export function Warnings({ snapshot }: { snapshot: Pick<Snapshot, 'warnings' | 'impacts'> }) {
  return <>
    {snapshot.warnings.map(code => <Box key={code} tone="statusWarning"><Copy live>{warnings[code] ?? code}</Copy></Box>)}
    {snapshot.impacts.map(run => <Box key={run.runId} tone={run.veto ? 'statusWarning' : undefined}>
      <Copy kind="bold">{run.runId} · {run.route}</Copy>
      <Copy>{run.veto ? 'Bloqueio no próximo controle · ' + title(run.reason ?? 'Política incompatível') :
        !['v3', 'v4'].includes(run.route) ? 'Demanda legada. Ajustes novos podem ficar sem efeito.' :
          'Sem bloqueio previsto' + (run.autonomy ? ' · ' + format(run.autonomy) : '')}</Copy>
    </Box>)}
  </>
}
function RecoveryChanges({ recovery }: { recovery: Recovery }) {
  const { previousPatch, nextPatch, after } = recovery
  const fields = [...new Set([...paths(previousPatch), ...paths(nextPatch)])]
  const delta = changes(previousPatch, nextPatch)
  return <>
    <Copy kind="heading">Ajustes do projeto</Copy>
    {!fields.length && <Copy kind="muted">Nenhuma exceção local.</Copy>}
    {fields.map(path => {
      const previous = field(previousPatch, path)
      const next = field(nextPatch, path)
      const changed = delta.includes(path)
      const status = !changed ? 'Mantido' : next === undefined ? 'Removido' : 'Alterado'
      const resulting = after ? value(after, nextPatch, path) : next
      return <Box key={path} tone={changed ? 'statusWarning' : undefined}>
        <Copy kind="bold">{status} · {title(path)}</Copy>
        <Copy>{format(previous)}{changed ? ' → ' + (resulting === undefined ? 'Padrão pessoal' : format(resulting)) : ''}</Copy>
        {after && <RuleSources snapshot={after} path={path} />}
      </Box>
    })}
    {after && <Capacity snapshot={after} />}
    <Copy kind="heading">Demandas na pasta atual</Copy>
    <Warnings snapshot={recovery} />
    {recovery.impacts.some(item => item.veto) && <Copy live>{diagnostic('ACTIVE_CONFLICT')}</Copy>}
  </>
}

export function Pending({ project }: { project: Project }) {
  const { pending, check, busy, offline, error } = project
  if (!pending) return null
  return <Box tone="statusWarning">
    <Copy live>{busy ? 'Aguardando resposta do host…' : 'Confirmação incerta. Consulte o comprovante antes de seguir.'}</Copy>
    <Copy kind="muted">{pending}</Copy>
    {!busy && <Button text="Consultar operação" onPress={check} />}
    {error && !offline && <Copy>{diagnostic(error)}</Copy>}
  </Box>
}
export function Confirmation({ project }: { project: Project }) {
  const { recovery, snapshot: saved, review, conflict, draft, busy, pending, offline, cancel, confirm } = project
  if (pending && !busy) return null
  if (recovery) {
    const detach = recovery.kind === 'detach'
    const ready = !!recovery.previousPatch && !!recovery.nextPatch && Array.isArray(recovery.impacts) && !!recovery.previewId
    return <Sheet title={detach ? 'Retirar documento' : 'Recuperar vínculo'} close={cancel}>
      <Copy kind="heading">{recovery.project}{recovery.host ? ' · ' + recovery.host : ''}</Copy>
      <Copy>Identidade anterior · {recovery.previous}</Copy>
      <Copy>{detach ? 'O projeto volta a usar o cadastro pessoal, inclusive a preferência legada. As exceções saem da política ativa.' :
        'Revise a identidade da pasta. Uma substituição começa com o padrão, sem receber aumentos anteriores.'}</Copy>
      {ready ? <RecoveryChanges recovery={recovery} /> :
        <Copy live>Prévia incompleta. Atualize o editor e consulte novamente.</Copy>}
      <Button text="Cancelar" onPress={cancel} disabled={busy} />
      <Button primary text={detach ? 'Confirmar retirada' : 'Confirmar vínculo'} onPress={confirm}
        disabled={busy || offline || !ready || recovery.impacts.some(item => item.veto)} />
    </Sheet>
  }
  if (!saved) return null
  if (conflict) return <Box tone="statusWarning">
    <Copy kind="heading" live>Conflito de edição</Copy>
    <Copy>O projeto mudou em outro dispositivo ou o padrão pessoal foi atualizado.</Copy>
    <Copy kind="bold">Mudanças externas</Copy>
    <Differences saved={saved} after={conflict.patch} />
    {changes(saved.base, conflict.base).map(path => <Copy key={path}>{title(path)} · {format(field(saved.base, path))}
      {' → '}{format(field(conflict.base, path))}</Copy>)}
    <Copy kind="bold">Suas propostas sobre a versão atual</Copy>
    {changes(saved.patch, draft).map(path =>
      <Copy key={path}>{title(path)} · {format(value(conflict, conflict.patch, path))} → {format(value(conflict, draft, path))}</Copy>)}
    <Button text="Usar versão atual" onPress={() => project.resolve(false)} />
    <Button text="Reaplicar minhas alterações" primary onPress={() => project.resolve(true)} />
  </Box>
  if (!review) return null
  return <Sheet title="Revisar alterações" close={cancel}>
    <Copy kind="heading">{saved.project} · {saved.host}</Copy>
    <Copy>Somente neste projeto e nas worktrees vinculadas. Nenhum trabalho será enviado ao aplicar.</Copy>
    {changes(saved.patch, draft).includes('localTargets') && <Box tone="statusWarning">
      <Copy kind="bold">Alteração no cadastro compartilhado</Copy>
      <Copy>Os destinos ficam disponíveis para as contas com acesso ao projeto, conforme os limites do host. O cadastro não concede autonomia para executar.</Copy>
    </Box>}
    {review.expansions.map(path => <Box key={path} tone="statusWarning">
      <Copy kind="bold">Ampliação · {title(path)}</Copy>
      <Copy>Herdado · {format(field(saved.base, path))}</Copy>
      <Copy>Proposto · {displayChoice(saved, draft, field(review.config, path))}</Copy>
    </Box>)}
    {!!changes(saved.patch, draft).length && <Differences saved={saved} after={draft} />}
    <Copy kind="heading">Próximas demandas</Copy>
    <Capacity snapshot={review} />
    <Copy kind="heading">Demandas na pasta atual</Copy>
    {!review.impacts.length && <Copy kind="muted">Nenhuma demanda aberta nesta pasta.</Copy>}
    <Warnings snapshot={review} />
    <Button text="Voltar e editar" onPress={cancel} disabled={busy} />
    <Button text={'Aplicar ao projeto ' + saved.project} primary disabled={busy || offline || !review.previewId} onPress={confirm} />
  </Sheet>
}
