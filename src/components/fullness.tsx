import { View } from 'react-native';
import { Check } from 'lucide-react-native';
import type { Fullness, MealLog } from '../domain/types';
import { useApp } from '../state/app';
import { space, useTheme } from '../theme';
import { Choices, LinkText, Txt } from './ui';

const OPTIONS: { id: Fullness; label: string }[] = [{ id: 'hungry', label: 'Still hungry' }, { id: 'satisfied', label: 'Satisfied' }, { id: 'full', label: 'Too full' }];
export function FullnessAsk({ log, titled }: { log: MealLog; titled?: boolean }) {
  const { c } = useTheme();
  const { actions, attempt } = useApp();
  return (
    <View style={{ gap: space.s }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>{!titled && <Check size={20} color={c.accentText} strokeWidth={3} />}<Txt v="strong" style={{ flex: 1 }}>{log.fullness ? 'Got it. That helps.' : `${titled ? '' : 'Logged. '}How was it? (optional)`}</Txt><LinkText title="Undo" onPress={() => attempt(() => actions.deleteMealLog(log.id))} /></View>
      <Choices options={OPTIONS} value={log.fullness} onChange={(f) => attempt(() => actions.setFullness(log.id, f))} />
      {log.fullness === 'hungry' && <Txt v="small" color="muted">Have a bit more. Fruit, vegetables or some protein are easy adds.</Txt>}
    </View>
  );
}
