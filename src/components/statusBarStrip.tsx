import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { palettes } from '../theme';

/** On iPhone a web app's clock and battery are always white, so the light theme needs something dark behind them. */
export function StatusBarStrip() {
  const { top } = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: top, backgroundColor: palettes.dark.bg }} />;
}
