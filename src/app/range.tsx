import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Page, Row, Section, ToggleRow, Txt } from '../components/ui';
import { KNEE_RANGES, RANGE_PREFS } from '../domain/library';
import { MOVEMENTS } from '../domain/movement';
import type { RangePref } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

/**
 * Train within my range. Every choice here is the user's own and stays until they change it:
 * FitBritt never lifts a restriction by itself, after weight loss or anything else.
 */
export default function Range() {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const h = sel.health(s);
  const library = sel.library(s);
  const outside = library.filter((e) => sel.check(s, e).range).length;
  const toggle = (p: RangePref, on: boolean) => attempt(() => actions.updateHealth({ rangePrefs: on ? [...h.rangePrefs, p] : h.rangePrefs.filter((x) => x !== p) }));
  const approved = sel.approvedExercises(s);

  return (
    <Page modal title="Train within my range" subtitle="Tell FitBritt what suits your body today. Recommendations, swaps, collections and search all follow it.">
      <Txt v="small" color="muted" style={{ marginTop: space.m }}>
        {outside ? `${outside} of ${library.length} exercises are set aside right now. You can still look them up, and each one says why it doesn’t fit.` : `All ${library.length} exercises fit these settings.`}
      </Txt>
      <Section title="Knee range of motion" gap={0}>
        {KNEE_RANGES.map((k, i) => (
          <Row key={k.id} title={k.label} detail={k.detail} done={h.kneeRange === k.id} last={i === KNEE_RANGES.length - 1}
            onPress={() => attempt(() => actions.updateHealth({ kneeRange: h.kneeRange === k.id ? null : k.id }))} />
        ))}
      </Section>
      <Section title="Preferences" gap={0}>
        {RANGE_PREFS.map((p, i) => (
          <ToggleRow key={p.id} title={p.label} value={h.rangePrefs.includes(p.id)} onChange={(on) => toggle(p.id, on)} last={i === RANGE_PREFS.length - 1}
            detail={p.id === 'clinician-only' ? `${approved.length} marked as approved by your clinician. Mark them on each exercise’s page.` : undefined} />
        ))}
      </Section>
      <Section title="The seven movements" gap={0}>
        <Txt v="small" color="muted" style={{ marginBottom: space.s }}>How your settings affect each movement. Open one to find a supported, seated or simpler option, defer it, or save it to discuss with your physical therapist. Workouts never include a deferred or restricted movement just to complete the set.</Txt>
        {MOVEMENTS.map((m, i) => {
          const fit = sel.suitableFor(s, m.id).length;
          const plan = sel.movementPlan(s);
          const detail = plan.deferred.includes(m.id) ? 'Deferred by you' : fit ? `${fit} ${fit === 1 ? 'option fits' : 'options fit'} your settings` : 'Restricted by your settings for now';
          return <Row key={m.id} title={m.label} detail={[detail, plan.discuss.includes(m.id) ? 'To discuss with your physical therapist' : null, plan.later.includes(m.id) ? 'Saved for later' : null].filter(Boolean).join(' · ')} onPress={() => router.push(`/movement/${m.id}`)} last={i === MOVEMENTS.length - 1} />;
        })}
      </Section>
      <View style={{ marginTop: space.xl, gap: space.s }}>
        <Txt v="small" color="muted">These settings only ever change when you change them. Getting stronger or losing weight doesn’t unlock anything automatically.</Txt>
        <Txt v="small" color="muted">This isn’t medical advice. If a clinician has given you limits, follow theirs.</Txt>
        <Row title="Health and safety" detail="Conditions, joints and clinician notes" onPress={() => router.push('/health')} last />
      </View>
    </Page>
  );
}
