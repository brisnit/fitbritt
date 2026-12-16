import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Modal, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { milestoneTitle } from '../domain/milestones';
import { activeHold } from '../domain/safety';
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
  // iOS can't open this while a sheet is still closing over Today, so wait until Today has settled.
  const [settled, setSettled] = useState(false);
  useFocusEffect(useCallback(() => {
    const t = setTimeout(() => setSettled(true), 700);
    return () => { clearTimeout(t); setSettled(false); };
  }, []));
  const fresh = s.milestones.filter((m) => m.achievedOn && !m.celebrated && !(p.hideWeight && m.kind.startsWith('weight')));
  // Not while exercise is paused for a symptom. It can wait until they feel well.
  const show = settled && fresh.length > 0 && !activeHold([...s.holds]);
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
