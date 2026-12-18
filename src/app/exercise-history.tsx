import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { loadText, measureWord } from '../components/exerciseBits';
import { Choices, Page, Panel, Row, SavedField, Section, Txt } from '../components/ui';
import { formatDate } from '../domain/dates';
import { measureOf, usesWeight } from '../domain/library';
import type { ExerciseNote } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

const FEEL = { easy: 'Easy', comfortable: 'Comfortable', difficult: 'Difficult', painful: 'Painful' };

/**
 * Everything you've done on one exercise, kept apart for each machine or set of free weights,
 * because a weight on one never carries over to another.
 */
export default function ExerciseHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const ex = sel.exerciseById(s, id);
  if (!ex) return <Page modal title="Exercise not found">{null}</Page>;
  const note = sel.noteFor(s, ex.id);
  const measure = measureOf(ex);
  const results = s.results.filter((r) => r.exerciseId === ex.id && !r.skipped).sort((a, b) => b.date.localeCompare(a.date));
  const setups = [...new Set(results.map((r) => r.machineId))];
  for (const m of s.machines) if (m.exerciseId === ex.id && !m.archived && !setups.includes(m.id)) setups.push(m.id);
  const patch = (p: Partial<Omit<ExerciseNote, 'exerciseId' | 'updatedAt'>>) => attempt(() => actions.updateNote(ex.id, p));

  return (
    <Page modal title="Your history" subtitle={ex.name}>
      <Txt v="small" color="muted" style={{ marginTop: space.m }}>
        {results.length ? `Last done ${formatDate(results[0].date, 'medium')}. ${results.length} ${results.length === 1 ? 'session' : 'sessions'} in all.` : 'You haven’t done this one in a workout yet.'}
      </Txt>

      {setups.map((mid) => {
        const machine = s.machines.find((m) => m.id === mid);
        const settings = mid ? sel.settingsFor(s, mid) : null;
        const plan = mid ? sel.loadPlanFor(s, mid) : null;
        const mine = results.filter((r) => r.machineId === mid);
        const title = machine ? machine.name : usesWeight(ex) ? 'Without a saved setup' : 'Bodyweight';
        return (
          <Section key={mid ?? 'none'} title={title} gap={0}>
            {machine && <Txt v="small" color="muted">{[machine.gym, ex.equipment, settings?.count === 2 ? 'Two weights' : null, settings?.seat ? `Seat ${settings.seat}` : null, settings?.pin ? `Pin ${settings.pin}` : null].filter(Boolean).join(' · ')}</Txt>}
            {plan?.load ? <Row title="Working weight" value={loadText(plan.load, plan.unit, settings?.count)} /> : null}
            {!!machine?.notes && <Row title="Setup notes" detail={machine.notes} />}
            {mine.slice(0, 12).map((r, i) => {
              const sets = s.sets.filter((x) => x.sessionId === r.sessionId && x.exerciseId === r.exerciseId).sort((a, b) => a.setIndex - b.setIndex);
              const what = sets.length ? sets.map((x) => (x.load === null ? measureWord(measure, x.reps) : `${x.load}×${x.reps}`)).join(', ') : `${r.completedSets} of ${r.plannedSets} sets`;
              return <Row key={r.id} title={formatDate(r.date, 'medium')} detail={[what, r.feel ? FEEL[r.feel] : null].filter(Boolean).join(' · ')} value={r.load !== null ? `${r.load} ${r.unit}` : undefined} last={i === Math.min(mine.length, 12) - 1} />;
            })}
            {machine && <Row title="See this setup’s full history" onPress={() => router.push(`/machine-history?id=${machine.id}`)} last />}
          </Section>
        );
      })}

      <Section title="Your notes">
        <Panel>
          <Txt v="strong">How does it feel?</Txt>
          <Choices<'comfortable' | 'uncomfortable'> options={[{ id: 'comfortable', label: 'Comfortable' }, { id: 'uncomfortable', label: 'Uncomfortable' }]} value={note.comfort} onChange={(comfort) => patch({ comfort: note.comfort === comfort ? null : comfort })} />
          {note.comfort === 'uncomfortable' && <Txt v="small" color="muted">If it hurts, stop and use Make this work for me to find another option.</Txt>}
        </Panel>
        <SavedField label="Range of motion" initial={note.rangeNote} onSave={(rangeNote) => patch({ rangeNote })} placeholder="How far is comfortable, e.g. to a high box" multiline />
        <SavedField label="Other notes" initial={note.notes} onSave={(notes) => patch({ notes })} placeholder="Grip, setup, anything to remember" multiline />
      </Section>
      <View style={{ height: space.xl }} />
      <Txt v="small" color="muted">Weights stay with the machine or free weights you used. A machine weight is never turned into a dumbbell, kettlebell or barbell weight.</Txt>
    </Page>
  );
}
