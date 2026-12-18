import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Page, Panel, Row, Section, Txt } from '../components/ui';
import { variantsFor, type VariantKind } from '../domain/library';
import { PAIN_STEPS } from '../domain/safety';
import type { Exercise } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

const KINDS: { id: VariantKind; title: string; empty: string }[] = [
  { id: 'supported', title: 'A supported variation', empty: 'No supported version that fits right now.' },
  { id: 'seated', title: 'A seated alternative', empty: 'No seated version that fits right now.' },
  { id: 'reduced', title: 'A shorter range', empty: 'No shorter-range version that fits right now.' },
  { id: 'equipment', title: 'Different equipment', empty: 'Nothing with other equipment that fits right now.' },
];

/**
 * "Make this work for me". Every option respects Train within my range and the clinician's list.
 * Discomfort never leads to "keep going, lighter": pain goes to the stop steps.
 */
export default function Modify() {
  const { id, focus } = useLocalSearchParams<{ id: string; focus?: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const [hurt, setHurt] = useState<null | 'ask' | 'pain' | 'awkward'>(null);
  const ex = sel.exerciseById(s, id);
  if (!ex) return <Page modal title="Exercise not found">{null}</Page>;
  const note = sel.noteFor(s, ex.id);
  const state = sel.sessionState(sel.activeSession(s));
  const item = state?.phase === 'lift' && state.items[state.index].exerciseId === ex.id ? state.items[state.index] : null;
  const inWorkout = state?.items.map((i) => i.exerciseId) ?? [];
  const fits = (e: Exercise) => sel.check(s, e).level !== 'blocked' && !inWorkout.includes(e.id);
  const swaps = sel.swapsFor(s, ex, inWorkout).slice(0, 5);

  /** In a workout the choice replaces this exercise for the sets that are left. Otherwise it opens it. */
  const choose = (e: Exercise) => attempt(async () => {
    if (!item) { router.replace(`/exercise/${e.id}`); return; }
    const left = Math.max(1, item.sets - item.done.length);
    const built = sel.sessionItem(s, { exerciseId: e.id, sets: left, reps: item.reps, restSec: item.restSec });
    await actions.dispatch({ type: 'swap', item: { ...built, sets: left } });
    router.back();
  });
  const option = (e: Exercise, i: number, list: Exercise[]) => {
    const built = sel.sessionItem(s, { exerciseId: e.id, sets: 3, reps: 10, restSec: 90 });
    return <Row key={e.id} title={e.name} detail={[e.seated ? 'Seated' : e.supported ? 'Supported' : null, `Works your ${e.primary.join(' and ')}`].filter(Boolean).join('. ')}
      value={item ? (built.needsLoad ? (built.load ? `${built.load} ${built.unit}` : 'No weight yet') : 'Bodyweight') : undefined} onPress={() => choose(e)} last={i === list.length - 1} />;
  };

  if (hurt === 'pain') {
    return (
      <Page modal title="Let’s stop that one." footer={<>
        {state && <Button kind="warm" title="Stop my workout" onPress={() => router.replace('/stop-workout?symptom=pain')} />}
        <Button kind="secondary" title="Mark it as not suitable right now" onPress={() => attempt(async () => { await actions.updateNote(ex.id, { comfort: 'uncomfortable', status: 'not-now' }); router.back(); })} />
      </>}>
        <Txt style={{ marginTop: space.l }}>Pain is a reason to stop, never something to push through with a lighter weight.</Txt>
        <View style={{ marginTop: space.l }}>{PAIN_STEPS.map((x, i) => <Row key={i} title={x} last={i === PAIN_STEPS.length - 1} />)}</View>
      </Page>
    );
  }

  return (
    <Page modal title={focus === 'swap' ? 'Swap exercise' : 'Make this work for me'} subtitle={ex.name}>
      {hurt === 'ask' || hurt === 'awkward' ? (
        <Panel style={{ marginTop: space.l }}>
          <Txt v="heading">{hurt === 'awkward' ? 'Noted. Here are some swaps.' : 'What’s going on?'}</Txt>
          {hurt === 'ask' && <>
            <Button kind="warm" title="It hurts, or something feels wrong" onPress={() => setHurt('pain')} />
            <Button kind="secondary" title="It’s awkward or doesn’t suit me" onPress={() => attempt(async () => { await actions.updateNote(ex.id, { comfort: 'uncomfortable' }); setHurt('awkward'); })} />
            <Txt v="small" color="muted">For chest discomfort, dizziness, faintness or unusual shortness of breath, stop now and use Stop on the workout screen.</Txt>
          </>}
          {hurt === 'awkward' && (swaps.length ? swaps.map(option) : <Txt color="muted">No suitable swap right now. Skipping it is completely fine.</Txt>)}
        </Panel>
      ) : null}

      {focus !== 'swap' && KINDS.map((k) => {
        const list = variantsFor(ex, k.id, sel.library(s)).filter(fits);
        return <Section key={k.id} title={k.title} gap={0}>{list.length ? list.map(option) : <Txt color="muted">{k.empty}</Txt>}</Section>;
      })}

      <Section title="Replace this exercise" gap={0}>
        {swaps.length ? swaps.map(option) : <Txt color="muted">No suitable swap right now. Skipping it is completely fine.</Txt>}
      </Section>

      <View style={{ marginTop: space.xxl, gap: space.s }}>
        <Button kind="secondary" title={note.saved ? 'Saved for later' : 'Save this exercise for later'} onPress={() => attempt(() => actions.updateNote(ex.id, { saved: !note.saved }))} />
        {hurt === null && <Button kind="quiet" title="This movement is uncomfortable" onPress={() => setHurt('ask')} />}
      </View>
    </Page>
  );
}
