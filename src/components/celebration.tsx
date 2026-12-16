import { useEffect } from 'react';
import { Modal, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { milestoneTitle } from '../domain/milestones';
import { haptic } from '../services/haptics';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space, useTheme } from '../theme';
import { SYMBOL_BITS } from './brand';
import { Button, Txt } from './ui';

/** New milestones, shown once. Weight ones stay quiet while weight is hidden. */
export function Celebration() {
  const { c } = useTheme();
  const { s, actions, attempt } = useApp();
  const p = sel.prefs(s);
  const fresh = s.milestones.filter((m) => m.achievedOn && !m.celebrated && !(p.hideWeight && m.kind.startsWith('weight')));
  const show = fresh.length > 0;
  useEffect(() => { if (show) haptic('success'); }, [show]);
  if (!show) return null;
  const close = () => { void attempt(() => actions.celebrate(fresh.map((m) => m.id))); };
  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: space.xl, gap: space.l }}>
        <View style={{ width: 150, height: 150 }}>
          {SYMBOL_BITS.map(([x, y], i) => (
            <Animated.View key={i} entering={ZoomIn.delay(i * 90).duration(260)} style={{ position: 'absolute', left: x * 52, top: y * 52, width: 44, height: 44, borderRadius: 6, backgroundColor: i === 5 ? c.accent : c.text }} />
          ))}
        </View>
        <Animated.View entering={FadeIn.delay(560).duration(400)} style={{ gap: space.s }}>
          {fresh.map((m) => <Txt key={m.id} v="hero">{milestoneTitle(m, p.units)}</Txt>)}
          <Txt color="muted">That’s yours now, whatever tomorrow looks like.</Txt>
        </Animated.View>
        <Button title="Keep going" onPress={close} />
      </View>
    </Modal>
  );
}
