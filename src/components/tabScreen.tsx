import { useRouter, useScrollToTop } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/app';
import { profile } from '../state/selectors';
import { GUTTER, radius, space, useTheme } from '../theme';
import { Wordmark } from './brand';
import { Press, Txt } from './ui';

export function Avatar() {
  const { c } = useTheme();
  const { s } = useApp();
  const router = useRouter();
  return (
    <Press label="Profile and settings" onPress={() => router.push('/profile')} style={{ width: 44, height: 44, borderRadius: radius.full, backgroundColor: c.raised, alignItems: 'center', justifyContent: 'center' }}>
      <Txt v="heading" maxFontSizeMultiplier={1}>{(profile(s).firstName[0] ?? 'F').toUpperCase()}</Txt>
    </Press>
  );
}

/** Shell for the five main tabs. `pinned` stays reachable above the tab bar. A new `topKey` scrolls back to the top. */
export function TabScreen({ title, children, pinned, topKey }: { title?: string; children: ReactNode; pinned?: ReactNode; topKey?: string }) {
  const { c } = useTheme();
  const { demo } = useApp();
  const insets = useSafeAreaInsets();
  const ref = useRef<ScrollViewInstance>(null);
  useScrollToTop(ref);
  useEffect(() => { if (topKey) ref.current?.scrollTo({ y: 0, animated: true }); }, [topKey]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <ScrollView ref={ref} contentContainerStyle={{ paddingHorizontal: GUTTER, paddingBottom: space.xxxl }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60 }}>
          {title ? <Txt v="display" accessibilityRole="header">{title}</Txt> : <Wordmark height={20} />}
          <Avatar />
        </View>
        {demo && <Txt v="caption" color="warmText">Demo mode. This is made-up data.</Txt>}
        {children}
      </ScrollView>
      {pinned && <View style={{ paddingHorizontal: GUTTER, paddingVertical: space.s }}>{pinned}</View>}
    </View>
  );
}
