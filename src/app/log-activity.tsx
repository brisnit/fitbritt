import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Choices, Field, goBack, LinkText, Page, Row, Section, Txt } from '../components/ui';
import { addDays, relativeDay, toKey } from '../domain/dates';
import { ACTIVITIES, activityDef, durationText, isActivityType, PLACES } from '../domain/rhythm';
import type { ActivityPlace, ActivityType, Comfort, Effort } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

const KM_PER_MI = 1.609344;

/** Log a walk, a ride, a swim or anything else in a couple of taps. Details are optional, and it works offline. */
export default function LogActivity() {
  const params = useLocalSearchParams<{ type?: string; date?: string; minutes?: string }>();
  const { s, actions, attempt } = useApp();
  const today = toKey(new Date());
  const metric = sel.prefs(s).units === 'metric';
  const [type, setType] = useState<ActivityType | null>(isActivityType(params.type) ? params.type : null);
  const [date, setDate] = useState(params.date && params.date <= today ? params.date : today);
  const [minutes, setMinutes] = useState<number | null>(params.minutes ? Number(params.minutes) || null : null);
  const [custom, setCustom] = useState('');
  const [distance, setDistance] = useState('');
  const [effort, setEffort] = useState<Effort | null>(null);
  const [comfort, setComfort] = useState<Comfort | null>(null);
  const [place, setPlace] = useState<ActivityPlace | null>(null);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [more, setMore] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
  const recent = [...s.activities].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  const save = () => attempt(async () => {
    if (!type) throw new Error('Pick what you did.');
    const mins = minutes === -1 ? Number(custom) || null : minutes;
    const d = distance.trim() ? Number(distance.replace(',', '.')) : null;
    if (d !== null && !Number.isFinite(d)) throw new Error('Enter the distance as a number.');
    await actions.logActivity({
      date, type, title: title || undefined, minutes: mins, distanceKm: d === null ? null : Math.round((metric ? d : d * KM_PER_MI) * 100) / 100,
      effort, comfort, place: place ?? activityDef(type).place, note,
    });
    goBack();
  });

  return (
    <Page modal title="Log an activity" subtitle="Only what you did is needed. The rest is optional.">
      <Section title="What">
        <Choices options={ACTIVITIES.map((a) => ({ id: a.type, label: a.label }))} value={type} onChange={setType} />
        {type === 'custom' && <Field label="What was it?" value={title} onChangeText={setTitle} maxLength={80} placeholder="Gardening" />}
      </Section>
      <Section title="When">
        <Choices options={days.map((d) => ({ id: d, label: relativeDay(d, today) }))} value={date} onChange={setDate} />
      </Section>
      <Section title="How long (optional)">
        <Choices options={[...[10, 15, 20, 30, 45, 60, 90].map((m) => ({ id: m, label: `${m} min` })), { id: -1, label: 'Custom' }]} value={minutes} onChange={(m) => setMinutes(m === minutes ? null : m)} />
        {minutes === -1 && <Field label="Minutes" value={custom} onChangeText={setCustom} keyboardType="number-pad" maxLength={3} />}
      </Section>
      {more ? (
        <>
          <Section title="More (all optional)">
            <Field label={`Distance (${metric ? 'km' : 'miles'})`} value={distance} onChangeText={setDistance} keyboardType="decimal-pad" maxLength={6} />
            <Txt v="strong">Effort</Txt>
            <Choices options={[{ id: 'easy', label: 'Easy' }, { id: 'moderate', label: 'Moderate' }, { id: 'hard', label: 'Hard' }]} value={effort} onChange={(e) => setEffort(e === effort ? null : e)} />
            <Txt v="strong">Comfort</Txt>
            <Choices options={[{ id: 'comfortable', label: 'Comfortable' }, { id: 'okay', label: 'Okay' }, { id: 'uncomfortable', label: 'Uncomfortable' }]} value={comfort} onChange={(c) => setComfort(c === comfort ? null : c)} />
            <Txt v="strong">Where</Txt>
            <Choices options={PLACES} value={place ?? (type ? activityDef(type).place : null)} onChange={setPlace} />
            <Field label="Note" value={note} onChangeText={setNote} maxLength={280} multiline />
          </Section>
        </>
      ) : <LinkText title="Add distance, effort, comfort or a note" onPress={() => setMore(true)} />}
      <Button big title="Save" disabled={!type} onPress={save} />
      <Txt v="small" color="muted">Saved on this device, so it works offline. A walk or a swim counts as an active day. Only a guided workout, strength training or a kettlebell workout counts as strength, and only the gym counts as a gym visit.</Txt>
      {recent.length > 0 && (
        <Section title="Recent" gap={0}>
          {recent.map((a, i) => (
            <View key={a.id}>
              <Row title={a.title} detail={[relativeDay(a.date, today), durationText(a.minutes)].filter(Boolean).join(' · ')} last={i === recent.length - 1}
                right={<LinkText title="Remove" onPress={() => attempt(() => actions.deleteActivity(a.id))} />} />
            </View>
          ))}
        </Section>
      )}
      <View style={{ height: space.l }} />
    </Page>
  );
}
