import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, Minus, Plus, X, type LucideIcon } from 'lucide-react-native';
import { use, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, Switch, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewInstance, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatTime } from '../domain/dates';
import { haptic } from '../services/haptics';
import { GUTTER, radius, space, TOUCH, type, useTheme, type Colors, type Variant } from '../theme';
import { FormContext, FormScroll } from './formScroll';

export function Txt({ v = 'body', color = 'text', center, style, ...rest }: TextProps & { v?: Variant; color?: keyof Colors; center?: boolean }) {
  const { c } = useTheme();
  const { scale, ...font } = type[v];
  return <Text maxFontSizeMultiplier={scale} {...rest} style={[font, { color: c[color], textAlign: center ? 'center' : undefined }, style]} />;
}

const APressable = Animated.createAnimatedComponent(Pressable);

interface PressProps { onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; label?: string; hint?: string; selected?: boolean; disabled?: boolean; role?: 'button' | 'radio' | 'checkbox' | 'link' | 'tab'; feel?: 'light' | 'medium' | 'select' }
/** Every tappable surface: a small press-in, a light haptic, and a screen reader label. */
export function Press({ onPress, children, style, label, hint, selected, disabled, role = 'button', feel = 'light' }: PressProps) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <APressable
      accessibilityRole={role} accessibilityLabel={label} accessibilityHint={hint}
      accessibilityState={{ selected: role === 'checkbox' ? undefined : selected, checked: role === 'checkbox' || role === 'radio' ? !!selected : undefined, disabled }}
      disabled={disabled} onPress={() => { haptic(feel); onPress(); }}
      onPressIn={() => { scale.set(withSpring(0.97, { duration: 160 })); }} onPressOut={() => { scale.set(withSpring(1, { duration: 260 })); }}
      style={[animated, disabled && { opacity: 0.4 }, style]}
    >{children}</APressable>
  );
}

export function Button({ title, onPress, kind = 'primary', icon: Icon, disabled, big, style, hint }: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'quiet' | 'warm' | 'ink' | 'onAccent'; icon?: LucideIcon; disabled?: boolean; big?: boolean; style?: StyleProp<ViewStyle>; hint?: string;
}) {
  const { c } = useTheme();
  const bg = { primary: c.accent, secondary: c.raised, quiet: 'transparent', warm: c.warm, ink: c.onAccent, onAccent: 'rgba(16,18,16,0.1)' }[kind];
  const fg = { primary: 'onAccent', secondary: 'text', quiet: 'text', warm: 'onWarm', ink: 'accent', onAccent: 'onAccent' }[kind] as keyof Colors;
  return (
    <Press onPress={onPress} label={title} hint={hint} disabled={disabled} feel={kind === 'primary' ? 'medium' : 'light'}
      style={[{ minHeight: big ? 72 : TOUCH, borderRadius: radius.m, backgroundColor: bg, paddingHorizontal: space.l, paddingVertical: space.m, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s }, style]}>
      {Icon && <Icon size={big ? 24 : 20} color={c[fg]} strokeWidth={2.4} />}
      <Txt v={big ? 'heading' : 'strong'} color={fg} center style={{ flexShrink: 1 }}>{title}</Txt>
    </Press>
  );
}

export function IconButton({ icon: Icon, label, onPress, filled, color = 'text' }: { icon: LucideIcon; label: string; onPress: () => void; filled?: boolean; color?: keyof Colors }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} label={label} style={{ width: 48, height: 48, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: filled ? c.raised : 'transparent' }}>
      <Icon size={24} color={c[color]} />
    </Press>
  );
}

export function Chip({ label, selected, onPress, multi }: { label: string; selected?: boolean; onPress: () => void; multi?: boolean }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} label={label} selected={selected} role={multi ? 'checkbox' : 'radio'} feel="select"
      style={{ minHeight: 46, paddingHorizontal: space.l, paddingVertical: space.m - 2, borderRadius: radius.m, justifyContent: 'center', alignItems: 'center', backgroundColor: selected ? c.accent : c.raised }}>
      <Txt v="small" color={selected ? 'onAccent' : 'text'}>{label}</Txt>
    </Press>
  );
}
export const Wrap = ({ children, gap = space.s }: { children: ReactNode; gap?: number }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>{children}</View>;

export function Choices<T extends string | number>({ options, value, onChange }: { options: { id: T; label: string }[]; value: T | null; onChange: (v: T) => void }) {
  return <Wrap>{options.map((o) => <Chip key={o.id} label={o.label} selected={o.id === value} onPress={() => onChange(o.id)} />)}</Wrap>;
}
export function MultiChoices<T extends string | number>({ options, value, onChange }: { options: { id: T; label: string }[]; value: readonly T[]; onChange: (v: T[]) => void }) {
  return <Wrap>{options.map((o) => <Chip key={o.id} multi label={o.label} selected={value.includes(o.id)} onPress={() => onChange(value.includes(o.id) ? value.filter((x) => x !== o.id) : [...value, o.id])} />)}</Wrap>;
}

/** A segmented control for switching views inside one screen. */
export function Segments<T extends string>({ options, value, onChange }: { options: readonly { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.surface, borderRadius: radius.m, padding: 4 }}>
      {options.map((o) => (
        <Press key={o.id} role="tab" feel="select" label={o.label} selected={o.id === value} onPress={() => onChange(o.id)}
          style={{ flex: 1, minHeight: 44, borderRadius: radius.m - 4, alignItems: 'center', justifyContent: 'center', backgroundColor: o.id === value ? c.raised : 'transparent' }}>
          <Txt v="small" color={o.id === value ? 'text' : 'muted'} numberOfLines={1}>{o.label}</Txt>
        </Press>
      ))}
    </View>
  );
}

export function Row({ title, detail, value, icon: Icon, onPress, right, last, done }: {
  title: string; detail?: string | null; value?: string; icon?: LucideIcon; onPress?: () => void; right?: ReactNode; last?: boolean; done?: boolean;
}) {
  const { c } = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: TOUCH + 4, paddingVertical: space.m, borderBottomWidth: last ? 0 : 1, borderBottomColor: c.line }}>
      {Icon && <Icon size={22} color={done ? c.accentText : c.muted} />}
      <View style={{ flex: 1 }}>
        <Txt v="strong">{title}</Txt>
        {!!detail && <Txt v="small" color="muted">{detail}</Txt>}
      </View>
      {!!value && <Txt v="small" color="muted" style={{ maxWidth: '45%', textAlign: 'right' }}>{value}</Txt>}
      {right}
      {onPress && !right && <ChevronRight size={20} color={c.muted} />}
    </View>
  );
  return onPress ? <Press onPress={onPress} label={[title, detail, value].filter(Boolean).join(', ')}>{body}</Press> : body;
}

export function ToggleRow({ title, detail, value, onChange, last }: { title: string; detail?: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  const { c } = useTheme();
  return (
    <Row title={title} detail={detail} last={last} right={
      Platform.OS === 'web' ? (
        // The browser version of Switch draws its knob wider than the track, which looks clipped in these colors.
        <Pressable role="switch" aria-label={title} aria-checked={value} onPress={() => onChange(!value)} hitSlop={10}
          style={{ width: 56, height: 34, borderRadius: radius.full, padding: 4, alignItems: value ? 'flex-end' : 'flex-start', backgroundColor: value ? c.accent : c.raised }}>
          <View style={{ width: 26, height: 26, borderRadius: radius.full, backgroundColor: value ? c.onAccent : c.muted }} />
        </Pressable>
      ) : <Switch accessibilityLabel={title} value={value} onValueChange={(v) => { haptic('select'); onChange(v); }} trackColor={{ true: c.accent, false: c.raised }} thumbColor={value ? '#101210' : c.muted} ios_backgroundColor={c.raised} />
    } />
  );
}

export function Field({ label, error, suffix, hint, style, onFocus, onBlur, ...input }: TextInputProps & { label: string; error?: string | null; suffix?: string; hint?: string }) {
  const { c } = useTheme();
  const box = useRef<ViewInstance>(null);
  const form = use(FormContext);
  useEffect(() => { if (error) form?.showError(box.current); }, [error, form]);
  return (
    <View ref={box} style={{ gap: space.s }}>
      <Txt v="small" color="muted">{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: radius.m, borderWidth: 1.5, borderColor: error ? c.warm : c.line, paddingHorizontal: space.l }}>
        <TextInput accessibilityLabel={label} placeholderTextColor={c.muted} selectionColor={c.accentText} maxFontSizeMultiplier={1.6}
          onFocus={(e) => { form?.focus(box.current); onFocus?.(e); }} onBlur={(e) => { form?.blur(box.current); onBlur?.(e); }}
          {...input} style={[{ flex: 1, minWidth: 0, minHeight: TOUCH, color: c.text, fontFamily: type.strong.fontFamily, fontSize: 18, paddingVertical: space.m }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object), input.multiline && { minHeight: 96, textAlignVertical: 'top' }, style]} />
        {!!suffix && <Txt color="muted">{suffix}</Txt>}
      </View>
      {error ? <Txt v="small" color="warmText" accessibilityLiveRegion="polite">{error}</Txt> : hint ? <Txt v="small" color="muted">{hint}</Txt> : null}
    </View>
  );
}

/**
 * A settings field that saves itself: when you leave it, or when the screen closes while you're still in it.
 * Going back mid-edit never loses what you typed.
 */
export function SavedField({ initial, onSave, ...field }: Omit<Parameters<typeof Field>[0], 'value' | 'defaultValue' | 'onChangeText'> & { initial: string; onSave: (text: string) => void }) {
  const [text, setText] = useState(initial);
  const latest = useRef({ text: initial, saved: initial, onSave });
  useEffect(() => { latest.current.onSave = onSave; }, [onSave]);
  const commit = () => {
    const l = latest.current;
    if (l.text !== l.saved) { l.saved = l.text; l.onSave(l.text); }
  };
  useEffect(() => () => {
    const l = latest.current;
    if (l.text !== l.saved) l.onSave(l.text);
  }, []);
  return <Field {...field} value={text} onChangeText={(v) => { setText(v); latest.current.text = v; }} onBlur={commit} onSubmitEditing={commit} />;
}

export function Stepper({ label, value, onMinus, onPlus, big }: { label: string; value: string; onMinus: () => void; onPlus: () => void; big?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 64, gap: space.s }}>
      {!big && <Txt v="strong" style={{ flex: 1 }}>{label}</Txt>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, flex: big ? 1 : undefined, justifyContent: 'space-between' }}>
        <IconButton icon={Minus} filled label={`Lower ${label}, now ${value}`} onPress={onMinus} />
        <Txt v={big ? 'hero' : 'heading'} center style={{ minWidth: 88 }}>{value}</Txt>
        <IconButton icon={Plus} filled label={`Raise ${label}, now ${value}`} onPress={onPlus} />
      </View>
    </View>
  );
}
export const TimeRow = ({ label, value, onChange }: { label: string; value: number; onChange: (m: number) => void }) => (
  <Stepper label={label} value={formatTime(value)} onMinus={() => onChange((value + 1425) % 1440)} onPlus={() => onChange((value + 15) % 1440)} />
);

export const Section = ({ title, action, children, gap = space.m }: { title?: string; action?: ReactNode; children: ReactNode; gap?: number }) => (
  <View style={{ gap, marginTop: space.xxl }}>
    {title && (
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m }}>
        <Txt v="heading" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Txt>{action}
      </View>
    )}
    {children}
  </View>
);
export function Panel({ children, style, tone = 'surface' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'surface' | 'raised' }) {
  const { c } = useTheme();
  return <View style={[{ backgroundColor: c[tone], borderRadius: radius.l, padding: GUTTER, gap: space.m }, style]}>{children}</View>;
}
export const LinkText = ({ title, onPress }: { title: string; onPress: () => void }) => (
  <Press onPress={onPress} label={title} role="link" style={{ minHeight: 44, justifyContent: 'center' }}><Txt v="small" color="accentText">{title}</Txt></Press>
);
export const Rise = ({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) => (
  <Animated.View entering={FadeInDown.duration(320).delay(delay)} style={style}>{children}</Animated.View>
);

/** Screens opened straight from a reminder have nothing behind them, so they close to Today. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** A pushed page or sheet: a back or close button, a large title, scrolling content, and an optional pinned footer. */
export function Page({ title, subtitle, children, footer, modal, full, right, scroll = true }: {
  title?: string; subtitle?: string; children: ReactNode; footer?: ReactNode; modal?: boolean; full?: boolean; right?: ReactNode; scroll?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // iOS sheets already sit below the status bar. Full-screen ones don't.
  const top = modal && !full && Platform.OS === 'ios' ? space.m : insets.top + space.xs;
  const content = (
    <>
      {title && <Txt v="display" accessibilityRole="header" style={{ marginTop: space.s }}>{title}</Txt>}
      {subtitle && <Txt color="muted" style={{ marginTop: space.s }}>{subtitle}</Txt>}
      {children}
    </>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: top, paddingHorizontal: GUTTER - 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <IconButton icon={modal ? X : ChevronLeft} label={modal ? 'Close' : 'Back'} onPress={goBack} />{right}
      </View>
      {scroll
        ? <FormScroll footer={footer} footerStyle={{ borderTopWidth: 1, borderTopColor: c.line }} contentStyle={{ paddingHorizontal: GUTTER, paddingBottom: (footer ? space.xl : insets.bottom + space.xxxl) }}>{content}</FormScroll>
        : <><View style={{ flex: 1, paddingHorizontal: GUTTER }}>{content}</View>{footer && <View style={{ paddingHorizontal: GUTTER, paddingTop: space.m, paddingBottom: Math.max(insets.bottom, space.l), gap: space.s }}>{footer}</View>}</>}
    </View>
  );
}
export const Empty = ({ title, body, action }: { title: string; body: string; action?: ReactNode }) => (
  <View style={{ paddingVertical: space.xl, gap: space.s }}><Txt v="heading">{title}</Txt><Txt color="muted">{body}</Txt>{action && <View style={{ marginTop: space.m }}>{action}</View>}</View>
);
