import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { AccessibilityInfo, BackHandler, Modal as NativeModal, Pressable, ScrollView, StatusBar, Text, TextInput, View, type ViewStyle } from 'react-native'
import type { PluginTheme } from '@getpaseo/plugin'
import { Icon, Modal } from '@getpaseo/plugin/client/ui'
import { format, norm } from './model'

export const Theme = createContext<PluginTheme>(null!)
export const row: ViewStyle = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }
export const between: ViewStyle = { ...row, justifyContent: 'space-between' }

export function HelpLabel({ name, hint, context, trailing }: {
  name: string, hint: string, context?: string, trailing?: string,
}) {
  const [open, setOpen] = useState(false)
  return <View style={{ gap: 4 }}>
    <View style={between}>
      <View style={{ ...row, flex: 1, flexWrap: 'nowrap' }}>
        <Copy kind="bold">{name}</Copy>
        <Button text="ⓘ" plain name={'Ajuda sobre ' + (context ?? name)}
          expanded={open} onPress={() => setOpen(!open)} />
      </View>
      {trailing && <Copy kind="muted">{trailing}</Copy>}
    </View>
    {open && <Copy live kind="muted">{hint}</Copy>}
  </View>
}

type TextKind = 'title' | 'heading' | 'bold' | 'muted' | 'small' | 'label'
export function Copy({ children, kind, color, live }: {
  children: ReactNode, kind?: TextKind, color?: string, live?: boolean,
}) {
  const { colors, fontSize: size } = useContext(Theme)
  const heading = kind === 'title' || kind === 'heading'
  const muted = kind === 'muted' || kind === 'label'
  return <Text accessibilityRole={heading ? 'header' : undefined} accessibilityLiveRegion={live ? 'polite' : undefined}
    style={{
      flexShrink: 1, color: color ?? (muted ? colors.foregroundMuted : colors.foreground),
      fontSize: kind === 'title' ? size?.['2xl'] ?? 24 : heading ? size?.lg ?? 18 :
        muted || kind === 'small' ? size?.sm ?? 13 : size?.base ?? 15,
      fontWeight: heading || kind === 'bold' || kind === 'label' ? '600' : '400',
      ...(kind === 'label' ? { letterSpacing: 0.7, textTransform: 'uppercase' } : {}),
    }}>{children}</Text>
}
export function Box({ children, tone, style }: {
  children: ReactNode, tone?: 'statusWarning' | 'statusDanger' | 'accent' | 'statusSuccess', style?: ViewStyle,
}) {
  const { colors } = useContext(Theme)
  return <View style={[{ padding: 14, gap: 12, borderRadius: 14, borderWidth: 1, backgroundColor: colors.surface1,
    borderColor: colors.border, ...(tone && { borderLeftWidth: 4, borderLeftColor: colors[tone] }) }, style]}>
    {children}
  </View>
}

type ButtonProps = {
  text: string, onPress: () => void, name?: string, icon?: string, disabled?: boolean, selected?: boolean,
  primary?: boolean, plain?: boolean, help?: string, style?: ViewStyle, autoFocus?: boolean, expanded?: boolean,
}
export function Button({ text, name, icon, onPress, disabled, selected, primary, plain, help, style, autoFocus, expanded }: ButtonProps) {
  const { colors } = useContext(Theme)
  const [focus, setFocus] = useState(false)
  const ref = useRef<View>(null)
  const android = useContext(AndroidSheet)
  const wasOpen = useRef(expanded)
  useEffect(() => {
    const restore = wasOpen.current && expanded === false
    wasOpen.current = expanded
    if (!restore || disabled) return
    // O TalkBack restaura a janela anterior ao fechar o Modal. Aguarde essa troca
    // e indique o botão na exploração por toque, independente do foco do teclado.
    const timer = setTimeout(() => {
      const button = ref.current
      if (!button) return
      button.focus()
      if (android) AccessibilityInfo?.sendAccessibilityEvent?.(button, 'viewHoverEnter')
    }, android && NativeModal ? 160 : 0)
    return () => clearTimeout(timer)
  }, [expanded, disabled, android])
  useEffect(() => { if (autoFocus) ref.current?.focus() }, [autoFocus])
  const strong = primary && !disabled
  const color = strong ? colors.accentForeground : disabled ? colors.foregroundMuted : colors.foreground
  return <Pressable ref={ref} focusable={!disabled} accessibilityRole="button" accessibilityLabel={name ?? text} accessibilityHint={help}
    accessibilityState={{ disabled: !!disabled, selected, expanded }} disabled={disabled}
    onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onPress={onPress}
    style={({ pressed }) => [{
      minWidth: 48, minHeight: 48, maxWidth: '100%', paddingVertical: 9, paddingHorizontal: 11,
      borderWidth: 2, borderRadius: 10, justifyContent: 'center', gap: 5,
      backgroundColor: strong ? colors.accent : selected || pressed ? colors.surface2 : plain ? 'transparent' : colors.surface1,
      borderColor: focus ? colors.foreground : selected || strong ? colors.accent : plain ? 'transparent' : colors.border,
      opacity: pressed ? 0.8 : 1,
    }, style]}>
    <View style={{ ...row, flexWrap: 'nowrap', justifyContent: help || plain ? 'flex-start' : 'center' }}>
      {icon && <Icon name={icon} size={18} color={color} />}
      <Copy kind={strong || selected || help ? 'bold' : undefined} color={color}>{text}</Copy>
      {selected && <Icon name="Check" color={color} size={16} />}
    </View>
    {help && <Copy kind="muted">{help}</Copy>}
  </Pressable>
}
export function Input({ name, text, change, numeric, autoFocus, placeholder }: {
  name: string, text: string, change: (value: string) => void, numeric?: boolean, autoFocus?: boolean, placeholder?: string,
}) {
  const { colors, fontSize } = useContext(Theme)
  const [focus, setFocus] = useState(false)
  const ref = useRef<TextInput>(null)
  useEffect(() => { if (autoFocus) ref.current?.focus() }, [autoFocus])
  return <TextInput accessibilityLabel={name} autoCorrect={false} autoCapitalize="none" ref={ref}
    value={text} onChangeText={change} placeholder={placeholder ?? name} placeholderTextColor={colors.foregroundMuted}
    onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} keyboardType={numeric ? 'decimal-pad' : 'default'}
    style={{ minWidth: 48, minHeight: 48, maxWidth: '100%', flexGrow: 1, flexBasis: numeric ? 84 : 'auto',
      borderRadius: 10, borderWidth: 2, borderColor: focus ? colors.accent : colors.border,
      fontSize: fontSize?.base ?? 15, color: colors.foreground, backgroundColor: colors.surface0, padding: 10,
      ...(numeric && { textAlign: 'center', fontVariant: ['tabular-nums'] }) }} />
}

export function NumberField({ name, value, change, min = 1, max, step = 1, autoFocus }: {
  name: string, value?: number, change: (value: number) => void, min?: number, max?: number, step?: number, autoFocus?: boolean,
}) {
  const [input, setInput] = useState<string>()
  const numeric = (s: string) => /^\d+([.,]\d*)?$/.test(s) ? Number(s.replace(',', '.')) : NaN
  const text = input !== undefined && Object.is(numeric(input), value) ? input :
    value === undefined || !Number.isFinite(value) ? '' : format(value)
  const adjust = (delta: number) => {
    setInput(undefined)
    const next = Number.isFinite(value) ? Number(((value as number) + delta).toFixed(8)) : min
    change(Math.max(min, Math.min(max ?? Number.MAX_SAFE_INTEGER, next)))
  }
  return <View style={row}>
    <Button text="−" name={'Diminuir ' + name} disabled={value !== undefined && value <= min}
      onPress={() => adjust(-step)} />
    <Input name={name} text={text} placeholder="—" numeric autoFocus={autoFocus}
      change={s => { setInput(s); change(numeric(s)) }} />
    <Button text="+" name={'Aumentar ' + name} disabled={value !== undefined && max !== undefined && value >= max}
      onPress={() => adjust(step)} />
  </View>
}
type SheetProps = { title: string, close: () => void, children: ReactNode }
const AndroidSheet = createContext<((sheet?: SheetProps) => void) | null>(null)

export function AndroidPanel({ children }: { children: ReactNode }) {
  const [sheet, show] = useState<SheetProps>()
  const { colors } = useContext(Theme)
  // Sem janela nativa, cada nível retira o anterior da tela e do TalkBack.
  // Mantê-lo montado conserva a edição e o foco de retorno, inclusive no simulador.
  const hidden = !!sheet && !NativeModal
  const page = sheet && <AndroidPanel key={sheet.title}>
    <ScrollView style={{ flex: 1, backgroundColor: colors.surface0 }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: 14, padding: 16 }}>
      <View style={between}>
        <Copy kind="heading" live>{sheet.title}</Copy>
        <Button plain autoFocus text="Fechar" name={'Fechar ' + sheet.title} onPress={sheet.close} />
      </View>
      {sheet.children}
    </ScrollView>
  </AndroidPanel>
  return <AndroidSheet.Provider value={show}>
    <View style={{ flex: 1, display: hidden ? 'none' : 'flex' }} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}>
      {children}
    </View>
    {sheet && NativeModal ? <NativeModal visible onRequestClose={sheet.close}>
      {/* No Android de ponta a ponta a janela ocupa também as barras do sistema. */}
      <View style={{ flex: 1, backgroundColor: colors.surface0, paddingTop: StatusBar?.currentHeight ?? 32, paddingBottom: 48 }}>
        {page}
      </View>
    </NativeModal> : page}
  </AndroidSheet.Provider>
}

export function Sheet(props: SheetProps) {
  const { title, close, children } = props
  const show = useContext(AndroidSheet)
  const theme = useContext(Theme)
  useLayoutEffect(() => {
    if (!show) return
    show(props)
    return () => show(undefined)
  }, [show, props])
  const dismiss = useRef(close)
  dismiss.current = close
  useEffect(() => {
    if (!show || NativeModal) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { dismiss.current(); return true })
    return () => subscription.remove()
  }, [show])
  if (show) return null
  return <Modal open title={title} onOpenChange={open => { if (!open) close() }}>
    <Modal.Content contentContainerStyle={{ gap: 14, padding: 16 }}>
      <Theme.Provider value={theme}>{children}</Theme.Provider>
    </Modal.Content>
  </Modal>
}

export function Select({ name, value, options, choose, multi, autoFocus, names, disabled }: {
  name: string, value: unknown, options: readonly string[], choose: (choice: string | string[]) => void,
  multi?: boolean, autoFocus?: boolean, names?: Record<string, string>, disabled?: Record<string, string>,
}) {
  const [open, show] = useState(false)
  const [search, filter] = useState('')
  const selected = (Array.isArray(value) ? value : value == null ? [] : [String(value)]) as string[]
  const [choices, setChoices] = useState(selected)
  const title = (id: string) => names?.[id] ?? format(id)
  const visible = options.filter(item => norm(item + ' ' + title(item)).includes(norm(search)))
  function close() { show(false) }
  return <>
    <Button text={selected.length ? selected.map(title).join(', ') : 'Selecionar'} name={name + ' · ' + format(value)}
      icon="ChevronDown" autoFocus={autoFocus} expanded={open}
      onPress={() => { filter(''); setChoices(selected); show(true) }} />
    {open && <Sheet title={name} close={close}>
      {options.length > 8 && <Input name="Buscar opção" text={search} change={filter} />}
      {!visible.length && <Copy>Nenhuma opção disponível.</Copy>}
      {visible.map(id => <Button key={id} text={title(id)} selected={choices.includes(id)}
        help={disabled?.[id]} disabled={!!disabled?.[id]} onPress={() => {
          if (!multi) { choose(id); close() }
          else setChoices(choices.includes(id) ? choices.filter(item => item !== id) : [...choices, id])
        }} />)}
      {multi && <Button primary text="Usar seleção" onPress={() => { choose(choices); close() }} />}
      <Button text="Cancelar" plain onPress={close} />
    </Sheet>}
  </>
}
