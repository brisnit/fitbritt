import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

let enabled = true;
export const setHaptics = (on: boolean) => { enabled = on; };

export function haptic(kind: 'light' | 'medium' | 'select' | 'success'): void {
  if (!enabled || Platform.OS === 'web') return;
  const run = kind === 'success' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    : kind === 'select' ? Haptics.selectionAsync()
    : Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  run.catch(() => undefined); // Some devices have no haptics. Nothing to recover.
}
