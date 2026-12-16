import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { DatePicker } from '../components/datePicker';
import { Button, Choices, LinkText, Page, Panel, Section, Stepper, Txt, goBack } from '../components/ui';
import { formatDate, relativeDay } from '../domain/dates';
import type { WorkoutSession } from '../domain/types';
import { countsAsVisit, MAX_MINUTES, WORKOUT_KINDS } from '../domain/workoutSchedule';
import { confirm, useApp } from '../state/app';
import { space } from '../theme';

const KINDS = WORKOUT_KINDS.map((id) => ({ id, label: id }));
const LENGTHS = [15, 30, 45, 60, 90].map((id) => ({ id, label: `${id} min` }));

/** Logs a workout, or edits one with `?id=`. `?date=` starts on a day picked in the calendar. */
export default function LogVisit() {
  const { id, date } = useLocalSearchParams<{ id?: string; date?: string }>();
  const { s } = useApp();
  const editing = s.sessions.find((x) => x.id === id && countsAsVisit(x));
  return <WorkoutForm key={editing?.id ?? 'new'} editing={editing} startDate={date} />;
}

function WorkoutForm({ editing, startDate }: { editing?: WorkoutSession; startDate?: string }) {
  const { s, actions, attempt } = useApp();
  const today = actions.todayKey();
  const [name, setName] = useState(editing?.name ?? WORKOUT_KINDS[0]);
  const [minutes, setMinutes] = useState(editing ? editing.minutes : 30);
  const [date, setDate] = useState(editing?.date ?? (startDate && startDate <= today ? startDate : today));
  const [busy, setBusy] = useState(false);
  const logged = s.sessions.filter(countsAsVisit);
  const others = logged.filter((x) => x.date === date && x.id !== editing?.id);
  const guided = editing && editing.mode !== 'visit';
  const day = relativeDay(date, today);

  const save = async () => {
    if (busy) return;
    setBusy(true);
    const entry = { id: editing?.id, date, minutes, name };
    let result: 'saved' | 'duplicate' | null = null;
    await attempt(async () => { result = await actions.logVisit(entry); });
    if (result === 'duplicate' && await confirm('Already logged', `You have a workout like this on ${formatDate(date)}. Save this one too?`, 'Save both')) {
      await attempt(async () => { result = await actions.logVisit({ ...entry, again: true }); });
    }
    setBusy(false);
    if (result === 'saved') goBack();
  };
  const remove = async () => {
    if (await confirm('Remove this workout?', 'It comes off your week, your calendar and your history.', 'Remove', true) && await attempt(() => actions.deleteSession(editing!.id))) goBack();
  };

  return (
    <Page modal title={editing ? 'Edit workout' : 'Log a workout'} subtitle={guided ? editing.name : 'Any length counts.'} footer={
      <>
        <Button title={editing ? 'Save changes' : 'Save workout'} disabled={busy} onPress={save} />
        {editing && <Button kind="quiet" title="Remove this workout" disabled={busy} onPress={remove} />}
      </>
    }>
      <Section title="When">
        <DatePicker value={date} today={today} marked={new Set(logged.map((x) => x.date))} onChange={setDate} />
        {others.length > 0 && (
          <Panel>
            <Txt v="strong">{day === 'Today' || day === 'Yesterday' ? day : formatDate(date)} already has {others.length === 1 ? 'a workout' : `${others.length} workouts`}</Txt>
            {others.map((x) => (
              <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
                <Txt style={{ flex: 1 }}>{x.name}{x.minutes ? `, ${x.minutes} min` : ''}</Txt>
                {!editing && <LinkText title="Edit" onPress={() => router.setParams({ id: x.id })} />}
              </View>
            ))}
            <Txt v="small" color="muted">You can add another. Each day counts once toward your weekly goal.</Txt>
          </Panel>
        )}
      </Section>
      {!guided && <Section title="What"><Choices options={KINDS} value={name} onChange={setName} /></Section>}
      <Section title="How long">
        <Choices options={LENGTHS} value={minutes} onChange={setMinutes} />
        <Stepper label="Minutes" value={minutes === null ? 'Not set' : String(minutes)} onMinus={() => setMinutes(Math.max(5, (minutes ?? 35) - 5))} onPlus={() => setMinutes(Math.min(MAX_MINUTES, (minutes ?? 25) + 5))} />
      </Section>
    </Page>
  );
}
