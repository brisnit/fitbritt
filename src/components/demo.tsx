import { Gauge, Maximize2, Pause, Play, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { DEMOS, LICENSE } from '../content/media';
import type { Exercise } from '../domain/types';
import { demoSource } from '../services/demoSource';
import { radius, space, useTheme } from '../theme';
import { BodyMap } from './bodyMap';
import { DemoPlayer } from './demoPlayer';
import { Button, Press, Txt } from './ui';

/** Always charcoal, in light mode too, so every demonstration sits in the same frame. */
export const CHARCOAL = '#191D19';
const LIME = '#C5F467';

/** True when a real clip of this exact exercise exists. */
export const hasDemo = (id: string) => !!DEMOS[id];

/**
 * The movement demonstration: a muted clip that loops one full repetition, tap to pause, with replay,
 * slow motion and full screen. Reduce Motion starts it paused. With no clip, or if it can't load,
 * it shows the muscle diagram instead and says so plainly.
 */
export function Demo({ exercise, compact = false }: { exercise: Exercise; compact?: boolean }) {
  const reduced = useReducedMotion();
  const source = demoSource(exercise.id);
  const info = DEMOS[exercise.id];
  const [playing, setPlaying] = useState(!reduced);
  const [slow, setSlow] = useState(false);
  const [restart, setRestart] = useState(0);
  const [full, setFull] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  if (!source || !info || failed) return <Fallback exercise={exercise} failed={failed} compact={compact} onRetry={() => { setFailed(false); setAttempt(attempt + 1); }} />;

  return (
    <View style={{ gap: space.s }}>
      <View style={{ aspectRatio: compact ? 16 / 10 : 4 / 3, borderRadius: radius.l, overflow: 'hidden', backgroundColor: CHARCOAL }}>
        <Press onPress={() => setPlaying(!playing)} label={playing ? 'Pause the demonstration' : 'Play the demonstration'} feel="select" style={{ flex: 1 }}>
          <View style={{ flex: 1 }} pointerEvents="none">
            <DemoPlayer key={attempt} source={source} playing={playing} rate={slow ? 0.5 : 1} restart={restart} fullscreen={full} alt={info.alt} onError={() => setFailed(true)} />
          </View>
          {!playing && (
            <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(16,18,16,0.35)' }}>
              <View style={{ width: 64, height: 64, borderRadius: radius.full, backgroundColor: LIME, alignItems: 'center', justifyContent: 'center' }}><Play size={28} color="#101210" fill="#101210" /></View>
              {reduced && <Txt v="caption" style={{ color: '#F7F8F4', marginTop: space.s }}>Paused for Reduce Motion. Tap to play.</Txt>}
            </View>
          )}
          {slow && playing && <View pointerEvents="none" style={{ position: 'absolute', top: space.m, left: space.m, backgroundColor: LIME, borderRadius: radius.s, paddingHorizontal: space.s, paddingVertical: 2 }}><Txt v="caption" style={{ color: '#101210' }}>Half speed</Txt></View>}
        </Press>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs }}>
        <Control icon={playing ? Pause : Play} label={playing ? 'Pause' : 'Play'} onPress={() => setPlaying(!playing)} />
        <Control icon={RotateCcw} label="Replay from the start" onPress={() => { setPlaying(true); setRestart(restart + 1); }} />
        <Control icon={Gauge} label={slow ? 'Back to normal speed' : 'Slow motion'} on={slow} onPress={() => setSlow(!slow)} />
        <Control icon={Maximize2} label="Full screen" onPress={() => setFull(full + 1)} />
        <Press onPress={() => void Linking.openURL(info.sourceUrl)} role="link" label={`Video by ${info.author} from wger, licensed ${LICENSE.name}. Opens the original.`} style={{ flexGrow: 1, flexBasis: 120, minHeight: 44, justifyContent: 'center' }}>
          <Txt v="caption" color="muted" style={{ textAlign: 'right' }}>Video: {info.author}, wger · {LICENSE.name}</Txt>
        </Press>
      </View>
    </View>
  );
}

function Control({ icon: Icon, label, onPress, on }: { icon: typeof Play; label: string; onPress: () => void; on?: boolean }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} label={label} selected={on} feel="select" style={{ width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.accent : c.raised }}>
      <Icon size={20} color={on ? c.onAccent : c.text} />
    </Press>
  );
}

function Fallback({ exercise, failed, compact, onRetry }: { exercise: Exercise; failed: boolean; compact: boolean; onRetry: () => void }) {
  return (
    <View style={{ borderRadius: radius.l, backgroundColor: CHARCOAL, padding: space.l, gap: space.m }} accessibilityLabel={failed ? 'The demonstration couldn’t load. Showing the muscle diagram instead.' : 'No video demonstration yet. Showing the muscle diagram instead.'}>
      <View style={{ alignSelf: 'flex-start', borderRadius: radius.s, borderWidth: 1, borderColor: LIME, paddingHorizontal: space.s, paddingVertical: 2 }}>
        <Txt v="caption" style={{ color: LIME }}>{failed ? 'Demonstration unavailable' : 'No video demonstration yet'}</Txt>
      </View>
      {!compact && <BodyMap primary={exercise.primary} secondary={exercise.secondary} />}
      <Txt v="small" style={{ color: '#A4ADA2' }}>
        {failed ? 'The clip couldn’t load, probably because you’re offline and it isn’t downloaded. The form tips below still apply.' : 'There’s no licensed clip of this exact movement yet, so here’s what it works. Follow the form tips below.'}
      </Txt>
      {failed && <Button kind="secondary" title="Try again" onPress={onRetry} />}
    </View>
  );
}
