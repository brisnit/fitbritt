import { createContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, LayoutAnimation, Platform, ScrollView, View, type ScrollViewInstance, type StyleProp, type ViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GUTTER, space, useTheme } from '../theme';

interface Form { reveal: (view: ViewInstance | null) => void; focus: (field: ViewInstance | null) => void; blur: (field: ViewInstance | null) => void; showError: (field: ViewInstance | null) => void }
/** Fields use this to ask to be seen. It's null outside a form, where they need no help. */
export const FormContext = createContext<Form | null>(null);

/**
 * Space the keyboard takes. Android windows are edge to edge, so they don't resize for it either. Every form reaches the bottom of the screen, so the height is exactly the space to leave.
 * KeyboardAvoidingView works from its position inside its parent, which comes up short on iOS sheets.
 */
function useKeyboardHeight(bottomInset: number): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') {
      // Safari slides the whole page up instead of making room. Make room here, and put the page back.
      const view = window.visualViewport;
      if (!view) return;
      const fit = () => {
        const covered = view.scale > 1.01 ? 0 : window.innerHeight - view.height; // Zoomed in isn't a keyboard.
        const open = covered > 120;
        setHeight(open ? covered : 0);
        if (open && view.offsetTop > 0) window.scrollTo(0, 0);
      };
      view.addEventListener('resize', fit);
      return () => view.removeEventListener('resize', fit);
    }
    const ios = Platform.OS === 'ios';
    const move = (to: number, duration: number) => {
      if (ios && duration > 10) LayoutAnimation.configureNext({ duration, update: { duration, type: 'keyboard' } });
      setHeight(to);
    };
    const subs = [
      // Android leaves the navigation bar out of the height it reports.
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => move(e.endCoordinates.height + (ios ? 0 : bottomInset), e.duration)),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => move(0, e.duration)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [bottomInset]);
  return height;
}

/** Scrolling content with a pinned footer. The focused field, and the first field with a problem, always stay in view. */
export function FormScroll({ children, footer, contentStyle, footerStyle }: { children: ReactNode; footer?: ReactNode; contentStyle?: StyleProp<ViewStyle>; footerStyle?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight(insets.bottom);
  const scroll = useRef<ScrollViewInstance>(null);
  const body = useRef<ViewInstance>(null);
  const view = useRef({ top: 0, height: 0, focused: null as ViewInstance | null, erred: false });

  const form = useMemo(() => {
    const reveal = (field: ViewInstance | null) => {
      if (!field || !body.current) return;
      field.measureLayout(body.current, (_x, y, _w, height) => {
        const { top, height: visible } = view.current;
        const bottom = y + height + space.l;
        // Keep the label in sight even when the field is taller than the space left.
        if (bottom > top + visible) scroll.current?.scrollTo({ y: Math.max(0, Math.min(bottom - visible, y - space.s)), animated: true });
        else if (y < top) scroll.current?.scrollTo({ y: Math.max(0, y - space.l), animated: true });
      }, () => undefined);
    };
    return {
      reveal,
      focus: (field: ViewInstance | null) => { view.current.focused = field; setTimeout(() => { if (view.current.focused === field) reveal(field); }, 60); },
      blur: (field: ViewInstance | null) => { if (view.current.focused === field) view.current.focused = null; },
      // Several fields can report at once. They report top to bottom, so the first one wins.
      showError: (field: ViewInstance | null) => {
        if (view.current.erred) return;
        view.current.erred = true;
        setTimeout(() => { view.current.erred = false; reveal(field); }, 60);
      },
    };
  }, []);

  return (
    <FormContext value={form}>
      <View style={{ flex: 1, paddingBottom: keyboard }}>
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.select({ ios: 'interactive', android: 'on-drag', default: 'none' })}
          scrollEventThrottle={32} onScroll={(e) => { view.current.top = e.nativeEvent.contentOffset.y; }}
          onLayout={(e) => { view.current.height = e.nativeEvent.layout.height; form.reveal(view.current.focused); }}>
          <View ref={body} collapsable={false} style={[{ flexGrow: 1 }, contentStyle]}>{children}</View>
        </ScrollView>
        {footer && <View style={[{ paddingHorizontal: GUTTER, paddingTop: space.m, paddingBottom: keyboard ? space.m : Math.max(insets.bottom, space.l), gap: space.s, backgroundColor: c.bg }, footerStyle]}>{footer}</View>}
      </View>
    </FormContext>
  );
}
