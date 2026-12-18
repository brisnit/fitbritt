import { ArrowRight, Gauge, Maximize2, Pause, Play, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { DEMOS, STILLS, demoKind } from '../content/media';
import type { Exercise } from '../domain/types';
import { demoSource, stillsSource } from '../services/demoSource';
import { radius, space, useTheme } from '../theme';
import { BodyMap } from './bodyMap';
import { DemoPlayer } from './demoPlayer';
import { Button, Press, Txt } from './ui';

/** Always charcoal, in light mode too, so every demonstration sits in the same frame. */
export const CHARCOAL = '#191D19';
const LIME = '#C5F467';

/** True when a real demonstration of this exact exercise exists: a video, or start and finish drawings. */
export const hasDemo = (id: string) => demoKind(id) !== null;
/** How the library labels it: "Video", "Illustrated", or nothing. */
export const demoLabel = (id: string) => { const k = demoKind(id); return k === 'video' ? 'Video' : k === 'stills' ? 'Illustrated' : null; };

/**
 * The movement demonstration: a muted clip that loops one full repetition, tap to pause, with replay,
 * slow motion and full screen. Reduce Motion starts it paused. With no clip, or if it can't load,
 * it shows the muscle diagram instead and says so plainly.
 */
export function Demo({ exercise, compact = false }: { exercise: Exercise; compact?: boolean }) {
  return demoKind(exercise.id) === 'stills' ? <StillsDemo exercise={exercise} compact={compact} /> : <VideoDemo exercise={exercise} compact={compact} />;
}

function VideoDemo({ exercise, compact }: { exercise: Exercise; compact: boolean }) {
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
        <Credit what="Video" info={info} />
      </View>
    </View>
  );
}

/**
 * Start and finish drawings side by side, numbered in order, at the same scale so the change between them is the
 * movement. They're two fixed positions, not an animation, so they suit Reduce Motion as they are.
 */
function StillsDemo({ exercise, compact }: { exercise: Exercise; compact: boolean }) {
  const source = stillsSource(exercise.id);
  const info = STILLS[exercise.id];
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  if (!source || !info || failed) return <Fallback exercise={exercise} failed={failed} compact={compact} what="drawings" onRetry={() => { setFailed(false); setAttempt(attempt + 1); }} />;

  const panels = [{ n: 1, label: 'Start', src: source.start, alt: info.startAlt }, { n: 2, label: 'Finish', src: source.finish, alt: info.finishAlt }];
  return (
    <View style={{ gap: space.s }}>
      <View style={{ flexDirection: 'row', gap: space.xs, padding: space.xs, borderRadius: radius.l, overflow: 'hidden', backgroundColor: CHARCOAL }}>
        {panels.map((p) => (
          <View key={`${p.label}${attempt}`} style={{ flex: 1, aspectRatio: 1 }}>
            <Image source={p.src} accessible accessibilityRole="image" accessibilityLabel={p.alt} resizeMode="contain" style={{ width: '100%', height: '100%' }} onError={() => setFailed(true)} />
            <View pointerEvents="none" style={{ position: 'absolute', top: space.xs, left: space.xs, flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: LIME, borderRadius: radius.s, paddingHorizontal: space.s, paddingVertical: 2 }}>
              <Txt v="caption" style={{ color: '#101210' }}>{p.n}  {p.label}</Txt>
            </View>
          </View>
        ))}
        <View pointerEvents="none" style={{ position: 'absolute', top: '50%', left: '50%', width: 32, height: 32, marginLeft: -16, marginTop: -16, borderRadius: radius.full, backgroundColor: LIME, alignItems: 'center', justifyContent: 'center' }}>
          <ArrowRight size={18} color="#101210" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs }}>
        <Txt v="caption" color="muted" style={{ flexGrow: 1, flexBasis: 160 }}>Start and finish positions. Move smoothly from one to the other, then back.</Txt>
        <Credit what="Drawings" info={info} />
      </View>
    </View>
  );
}

/** The licence credit, linking to the original. Required by the licences, so it's always shown. */
function Credit({ what, info }: { what: 'Video' | 'Drawings'; info: { author: string; site: string; license: string; sourceUrl: string } }) {
  const by = info.author === info.site ? info.author : `${info.author}, ${info.site}`;
  return (
    <Press onPress={() => void Linking.openURL(info.sourceUrl)} role="link" label={`${what} by ${info.author}${info.author === info.site ? '' : ` from ${info.site}`}, licensed ${info.license}. Opens the original.`} style={{ flexGrow: 1, flexBasis: 120, minHeight: 44, justifyContent: 'center' }}>
      <Txt v="caption" color="muted" style={{ textAlign: 'right' }}>{what}: {by} · {info.license}</Txt>
    </Press>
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

function Fallback({ exercise, failed, compact, onRetry, what = 'clip' }: { exercise: Exercise; failed: boolean; compact: boolean; onRetry: () => void; what?: 'clip' | 'drawings' }) {
  return (
    <View style={{ borderRadius: radius.l, backgroundColor: CHARCOAL, padding: space.l, gap: space.m }} accessibilityLabel={failed ? 'The demonstration couldn’t load. Showing the muscle diagram instead.' : 'No demonstration yet. Showing the muscle diagram instead.'}>
      <View style={{ alignSelf: 'flex-start', borderRadius: radius.s, borderWidth: 1, borderColor: LIME, paddingHorizontal: space.s, paddingVertical: 2 }}>
        <Txt v="caption" style={{ color: LIME }}>{failed ? 'Demonstration unavailable' : 'No demonstration yet'}</Txt>
      </View>
      {!compact && <BodyMap primary={exercise.primary} secondary={exercise.secondary} />}
      <Txt v="small" style={{ color: '#A4ADA2' }}>
        {failed ? `The ${what} couldn’t load, probably because you’re offline and ${what === 'clip' ? 'it isn’t' : 'they aren’t'} downloaded. The form tips below still apply.` : 'There’s no licensed video or drawing of this exact movement yet, so here’s what it works. Follow the form tips below.'}
      </Txt>
      {failed && <Button kind="secondary" title="Try again" onPress={onRetry} />}
    </View>
  );
}
