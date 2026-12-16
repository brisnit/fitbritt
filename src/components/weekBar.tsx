import { View } from 'react-native';
import { useTheme } from '../theme';

/** Weekly progress: one segment per workout, always exactly as wide as its container. Never red, never crossed out. */
export function WeekBar({ done, total, height = 10, label }: { done: number; total: number; height?: number; label: string }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: Math.max(total, done), now: done }} style={{ flexDirection: 'row', gap: 4, alignSelf: 'stretch' }}>
      {Array.from({ length: Math.max(total, done, 1) }, (_, i) => (
        <View key={i} style={{ flex: 1, height, borderRadius: height / 3, backgroundColor: i < done ? c.accent : c.raised, borderWidth: 1, borderColor: i < done ? c.accentText : c.line }} />
      ))}
    </View>
  );
}
