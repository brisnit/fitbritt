import { Tabs } from 'expo-router';
import { ChartNoAxesColumnIncreasing, Dumbbell, MessageCircle, Sun, Utensils, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press, Txt } from '../../components/ui';
import { useTheme } from '../../theme';

const TABS: { name: string; label: string; icon: LucideIcon }[] = [
  { name: 'index', label: 'Today', icon: Sun }, { name: 'workout', label: 'Workout', icon: Dumbbell }, { name: 'food', label: 'Food', icon: Utensils },
  { name: 'progress', label: 'Progress', icon: ChartNoAxesColumnIncreasing }, { name: 'coach', label: 'Coach', icon: MessageCircle },
];

type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

function TabBar({ state, emitter, navigateToTab }: BarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.bg, borderTopWidth: 1, borderTopColor: c.line, paddingBottom: Math.max(insets.bottom - 6, 6), paddingTop: 6, paddingHorizontal: 6 }}>
      {state.routes.map((route, i) => {
        const tab = TABS.find((t) => t.name === route.name);
        if (!tab) return null;
        const on = state.index === i;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!on && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Press key={route.key} role="tab" feel="select" selected={on} label={tab.label} onPress={onPress} style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            <View style={{ width: 52, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : 'transparent' }}>
              <tab.icon size={22} color={on ? c.onAccent : c.muted} strokeWidth={on ? 2.5 : 2} />
            </View>
            <Txt v="caption" color={on ? 'text' : 'muted'} maxFontSizeMultiplier={1.2} numberOfLines={1}>{tab.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  const { c } = useTheme();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: c.bg } }}>
      {TABS.map((t) => <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />)}
    </Tabs>
  );
}
