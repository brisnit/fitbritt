import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choices, Field, goBack, MultiChoices, Page, Panel, Section, Segments, TimeRow, ToggleRow, Txt } from '../components/ui';
import { formatDate, toKey, weekday, WEEKDAYS } from '../domain/dates';
import { restWords } from '../domain/rest';
import { activity, ACTIVITIES, DAY_KINDS, DAY_STATUS, DURATIONS, PLACES, TIME_MODES } from '../domain/rhythm';
import type { ActivityType, DayKind, PlannedActivity, RhythmDay } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

const TYPES: { id: ActivityType | 'choose'; label: string }[] = [{ id: 'choose', label: 'Decide on the day' }, ...ACTIVITIES.map((a) => ({ id: a.type, label: a.label }))];

/** Change one day: just this date, or every week. The rest of the week and the workout rotation stay put. */
export default function RhythmDayEditor() {
  const { date = toKey(new Date()) } = useLocalSearchParams<{ date?: string }>();
  const { s, actions, attempt } = useApp();
  const card = sel.rhythmDay(s, date);
  const [draft, setDraft] = useState<RhythmDay>(card.day);
  const [scope, setScope] = useState<'date' | 'always'>('date');
  const name = WEEKDAYS[weekday(date)];
  const today = toKey(new Date());
  const words = restWords(sel.restSettings(s));

  const setKind = (kind: DayKind) => setDraft((d) => ({
    ...d, kind,
    activities: kind === 'rest' ? [] : d.activities.length ? d.activities
      : [activity(kind === 'strength' ? { type: 'strength', title: 'Strength', time: 'specific', start: sel.prefs(s).workoutTime, minutes: 60, places: ['gym'] } : { type: 'choose', title: 'Whatever fits' })],
  }));
  const update = (i: number, patch: Partial<PlannedActivity>) => setDraft((d) => ({ ...d, activities: d.activities.map((a, j) => (j === i ? { ...a, ...patch } : a)) }));
  const remove = (i: number) => setDraft((d) => ({ ...d, activities: d.activities.filter((_, j) => j !== i) }));
  const add = () => setDraft((d) => ({ ...d, activities: [...d.activities, activity({ type: 'walk', title: 'Walking', optional: true })] }));

  const save = () => attempt(async () => {
    if (scope === 'always') await actions.setRhythmDay(weekday(date), draft);
    else await actions.setDayOverride(date, draft, 'rescheduled');
    goBack();
  });

  return (
    <Page modal title={formatDate(date)} subtitle={card.status === 'shabbat' ? words.name : DAY_STATUS[card.status]}>
      {card.status === 'shabbat' && <Panel><Txt>This day is inside {words.name}. Nothing is scheduled and exercise reminders stay quiet, whatever this day holds.</Txt></Panel>}
      <Section title="This day is">
        <Segments options={DAY_KINDS} value={draft.kind} onChange={setKind} />
        {draft.kind === 'rest' && <Txt v="small" color="muted">An intentional rest day. It never counts against your week.</Txt>}
        {draft.kind === 'flexible' && <Txt v="small" color="muted">You’ll pick what fits on the day, and FitBritt asks in the morning.</Txt>}
      </Section>

      {draft.activities.map((a, i) => (
        <Section key={a.id} title={i === 0 ? 'Activity' : `Optional activity ${i}`}>
          <Choices options={draft.kind === 'strength' && i === 0 ? TYPES.filter((t) => t.id === 'strength' || t.id === 'kettlebell') : TYPES} value={a.type} onChange={(type) => update(i, { type, title: type === 'choose' ? 'Whatever fits' : ACTIVITIES.find((x) => x.type === type)!.label })} />
          <Field label="Name" value={a.title} onChangeText={(title) => update(i, { title })} maxLength={80} />
          {a.type === 'strength' && (
            <>
              <Txt v="strong">Workout</Txt>
              <Choices options={[{ id: 'next', label: 'Next in the rotation' }, ...s.templates.map((t) => ({ id: t.id, label: `${t.name}: ${t.focus}` }))]} value={a.templateId ?? 'next'} onChange={(id) => update(i, { templateId: id === 'next' ? null : id })} />
            </>
          )}
          <Txt v="strong">When</Txt>
          <Choices options={TIME_MODES} value={a.time} onChange={(time) => update(i, { time, start: time === 'specific' || time === 'window' ? a.start ?? sel.prefs(s).workoutTime : null, end: time === 'window' ? a.end ?? (a.start ?? sel.prefs(s).workoutTime) + 120 : null })} />
          {(a.time === 'specific' || a.time === 'window') && <TimeRow label={a.time === 'window' ? 'From' : 'Start'} value={a.start ?? 360} onChange={(start) => update(i, { start })} />}
          {a.time === 'window' && <TimeRow label="Until" value={a.end ?? 480} onChange={(end) => update(i, { end })} />}
          <Txt v="strong">About how long</Txt>
          <Choices options={[{ id: 0, label: 'Not set' }, ...DURATIONS.map((m) => ({ id: m, label: `${m} min` })), { id: 90, label: '90 min' }]} value={a.minutes ?? 0} onChange={(m) => update(i, { minutes: m || null })} />
          <Txt v="strong">Where</Txt>
          <MultiChoices options={PLACES} value={a.places} onChange={(places) => update(i, { places })} />
          <ToggleRow title="Remind me" value={a.remind} onChange={(remind) => update(i, { remind })} />
          <ToggleRow title="Optional" detail="Nice if it happens. No reminder pressure." value={a.optional} onChange={(optional) => update(i, { optional })} last />
          <Field label="Easier alternative (optional)" value={a.alternative ?? ''} onChangeText={(alternative) => update(i, { alternative })} maxLength={120} placeholder="A 10-minute walk" />
          {i > 0 && <Button kind="quiet" title="Remove this activity" onPress={() => remove(i)} />}
        </Section>
      ))}
      {draft.kind !== 'rest' && draft.activities.length < 4 && <Button kind="secondary" title="Add another activity" onPress={add} />}

      <Section title="Change">
        <Choices options={[{ id: 'date' as const, label: date === today ? 'Today only' : 'This week only' }, { id: 'always' as const, label: `Every ${name}` }]} value={scope} onChange={setScope} />
        <Txt v="small" color="muted">{scope === 'date' ? `Only ${formatDate(date)} changes. Your usual ${name} and the workout rotation stay the same.` : `Every ${name} from now on. Days you’ve already changed keep their changes.`}</Txt>
      </Section>
      <Button big title="Save" onPress={save} />
      <View style={{ gap: space.s }}>
        {card.override && <Button kind="secondary" title={`Back to the usual ${name}`} onPress={() => attempt(async () => { await actions.clearDayOverride(date); goBack(); })} />}
        {card.status !== 'deferred' && draft.kind !== 'rest' && <Button kind="quiet" title="Defer this day" onPress={() => attempt(async () => { await actions.setDayOverride(date, card.usual, 'deferred'); goBack(); })} />}
      </View>
    </Page>
  );
}
