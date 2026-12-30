import React, { useState } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import type { LayoutRectangle } from 'react-native'
import { FlatList } from '@getpaseo/plugin/client/ui'
import type { PluginTheme } from '@getpaseo/plugin'
import type { Frame, Key, Slice } from '../shared/contract'
import { layoutFor, monitorTheme, reasons, stages, status, tone } from './theme'

type FlowProps = {
  frame: Frame
  hold?: string
  selected: Key | null
  layout: ReturnType<typeof layoutFor>
  theme: PluginTheme
  compare: boolean
  onSelect: (slice: Key) => void
}
type Graph = FlowProps & { bind?: (id: string, node: View | null) => void }
type Layer = Slice[]
type Bounds = Record<string, LayoutRectangle>

function layers(slices: Slice[]): Layer[] {
  const depth = new Map<Key, number>()
  const result: Layer[] = []
  let pending = slices
  while (pending.length) {
    const next = pending.filter(s => s.dependsOn.every(key => depth.has(key)))
    if (!next.length) return [slices]
    for (const s of next) depth.set(s.key, result.length)
    result.push(next)
    pending = pending.filter(s => !depth.has(s.key))
  }
  return result
}

export function sliceStatus(slice: Slice, hold?: string) {
  return slice.state === 'ready' && hold ? 'Pronta tecnicamente · ' + hold : status[slice.state]
}

function Node({ graph, slice, measure }: {
  graph: Graph, slice: Slice, measure?: (rect: LayoutRectangle) => void
}) {
  const { colors, gap, body, meta, target } = monitorTheme(graph.theme)
  const [focused, setFocus] = useState(false)
  const selected = graph.selected === slice.key
  const waves = graph.frame.waves.filter(w => w.slices.includes(slice.key)).map(w => w.key)
  const jobs = graph.frame.jobs.filter(j => j.slice === slice.key)
  const relation = slice.dependsOn.length ? 'Depende de ' + slice.dependsOn.join(' e ') : 'Sem predecessores'
  const plan = relation + (graph.compare && slice.stages.length ? ' · ' + slice.stages.map(s => stages[s]).join(' → ') : '')
  const actual = [sliceStatus(slice, graph.hold), slice.reason && reasons[slice.reason],
    waves.join(' · '), ...jobs.filter(j => graph.compare || j.state === 'active').map(j =>
      [j.previous && j.previous + ' ↩', j.key, stages[j.stage], status[j.state],
        j.reason ? reasons[j.reason] : j.previous ? 'Causa desconhecida' : null].filter(Boolean).join(' ')),
  ].filter(Boolean).join(' · ')
  const title = 'Fatia ' + slice.key
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }}
    aria-pressed={Platform.OS === 'web' ? selected : undefined}
    accessibilityLabel={[title, graph.compare ? 'Plano' : '', plan, graph.compare ? 'Realizado' : '', actual].join(' ')}
    accessibilityHint="Abre condições, tentativas e impacto"
    ref={node => graph.bind?.(slice.key, node)}
    onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
    onLayout={measure ? e => measure(e.nativeEvent.layout) : undefined}
    onPress={() => graph.onSelect(slice.key)}
    style={({ pressed }) => ({
      gap, padding: 12, minHeight: target, minWidth: target, borderRadius: 12, borderWidth: 2,
      borderColor: focused ? colors.foreground : selected ? colors.accent : colors.border,
      backgroundColor: pressed || selected ? colors.surface2 : colors.surface1,
    })}>
    <Text style={{ color: colors.foreground, fontWeight: '700', fontSize: body }}>
      {title}{selected ? ' · Selecionada' : ''}
    </Text>
    <Text style={{ color: colors.foregroundMuted, fontSize: meta }}>{graph.compare ? 'Plano · ' : ''}{plan}</Text>
    <Text style={{ color: graph.hold && slice.state === 'ready' ? colors.statusWarning : tone(colors, slice.state),
      fontSize: body }}>{graph.compare ? 'Realizado · ' : ''}{actual}</Text>
    {slice.impact !== null && slice.impact > 0 &&
      <Text style={{ color: colors.foregroundMuted, fontSize: meta }}>Dependentes pendentes · {slice.impact}</Text>}
  </Pressable>
}

// Posicionar cada cotovelo no espaço entre colunas. A altura dos cartões é livre.
function Connectors({ left, right, boxes, graph }: {
  left: Layer, right: Layer, boxes: Bounds, graph: Graph
}) {
  const { colors } = graph.theme
  const edges = right.flatMap(child => left.filter(parent => child.dependsOn.includes(parent.key))
    .map(parent => ({ parent: parent.key, child: child.key })))
  return <View style={{ width: 32 }} pointerEvents="none" accessible={false}>
    {edges.map(({ parent, child }, i) => {
      const a = boxes[parent], b = boxes[child]
      const y = a ? a.y + a.height / 2 : 24
      const end = b ? b.y + b.height / 2 : 24
      const x = 6 + 18 * (i + 1) / (edges.length + 1)
      const backgroundColor = graph.selected === parent || graph.selected === child ? colors.accent : colors.foregroundMuted
      return <React.Fragment key={parent + '-' + child}>
        <View style={{ position: 'absolute', top: y, left: 0, width: x + 2, height: 2, backgroundColor }} />
        <View style={{ position: 'absolute', top: Math.min(y, end), left: x, width: 2,
          height: Math.abs(end - y) + 2, backgroundColor }} />
        <View style={{ position: 'absolute', top: end, left: x, right: 0, height: 2, backgroundColor }} />
      </React.Fragment>
    })}
  </View>
}

function Diagram({ graph, columns }: { graph: Graph, columns: Layer[] }) {
  const [bounds, setBounds] = useState<Bounds>({})
  return <View style={{ flexDirection: 'row' }}>
    {columns.map((column, i) => <React.Fragment key={i}>
      {i > 0 && <Connectors left={columns[i - 1]} right={column} graph={graph} boxes={bounds} />}
      <View style={{ flex: 1, gap: 12, justifyContent: 'center' }}>
        {column.map(slice => <Node key={slice.key} graph={graph} slice={slice}
          measure={rect => setBounds(prev => {
            const old = prev[slice.key]
            return old && old.y === rect.y && old.height === rect.height ? prev : { ...prev, [slice.key]: rect }
          })} />)}
      </View>
    </React.Fragment>)}
  </View>
}

export type Entry = { id: string, render: () => React.ReactElement }

// A lista externa também usa estas linhas, sem aninhar listas verticais no painel.
export function flowEntries(graph: Graph, expanded: boolean): Entry[] {
  const { frame, layout, theme, selected, compare } = graph
  const { colors, meta } = monitorTheme(theme)
  const slices = frame.slices.filter(s => expanded || compare || s.state !== 'integrated' || selected === s.key)
  if (!slices.length) return []
  if (layout !== 'compact' && slices.length <= 12) {
    const columns = layers(slices)
    const depths = new Map(columns.flatMap((column, i) => column.map(s => [s.key, i] as const)))
    // Arestas longas não atravessam cartões. Usar a sequência textual nesses casos.
    if (columns.length <= 3 && columns.every((group, i) =>
      group.every(s => s.dependsOn.every(key => depths.get(key) === i - 1)))) {
      return [{ id: 'diagram', render: () => <Diagram graph={graph} columns={columns} /> }]
    }
  }
  const groups = new Map<string, Slice[]>()
  const membership = new Map<Key, string>()
  for (const wave of frame.waves) {
    groups.set(wave.key, [])
    for (const key of wave.slices) membership.set(key, wave.key)
  }
  groups.set('', [])
  for (const slice of slices) groups.get(membership.get(slice.key) ?? '')?.push(slice)
  const entries: Entry[] = []
  // No Android a lista pode chamar render depois do laço. Cada entrada
  // precisa conservar a mesma fatia e onda usadas para definir sua chave.
  groups.forEach((group, wave) => {
    if (!group.length) return
    entries.push({ id: 'group-' + wave, render: () =>
      <Text accessibilityRole="header" style={{ fontSize: meta, color: colors.foregroundMuted, fontWeight: '600' }}>
        {wave ? 'Onda ' + wave.slice(1) : 'Sem onda registrada'} · {group.map(s => s.key).join(' + ')}
      </Text> })
    group.forEach(slice => entries.push({ id: slice.key, render: () =>
      <View style={{ paddingLeft: 8, borderLeftWidth: 2, borderColor: colors.foregroundMuted }}>
        <Node graph={graph} slice={slice} />
      </View> }))
  })
  return entries
}

export function Flow(props: FlowProps): React.ReactElement {
  const rows = flowEntries(props, true)
  return <FlatList data={rows} keyExtractor={row => row.id} renderItem={({ item }) => item.render()}
    contentContainerStyle={{ gap: 8 }}
    ListEmptyComponent={<Text style={{ color: props.theme.colors.foreground }}>Sem fatias neste corte</Text>} />
}
