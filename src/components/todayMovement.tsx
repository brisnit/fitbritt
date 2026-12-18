import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { EXERCISES } from '../content/exercises';
import { movementInfo } from '../domain/movement';
import { activityDef, DURATIONS, durationText, FLEX_CHOICES, timeText, TIME_MODES } from '../domain/rhythm';
import type { ActivityType, TimeMode } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space, useTheme } from '../theme';
import { ActivityGlyph } from './activityIcon';
import { Button, Choices, Field, LinkText, Panel, TimeRow, Txt } from './ui';

const TIMES = TIME_MODES.filter((m) => m.id !== 'window');

/** A few easy ideas that fit this person's settings. Nothing gets harder because they move more days. */
function ideas(s: Parameters<typeof sel.check>[0], type: ActivityType): string[] {
  const h = sel.health(s);
  const careful = h.kneeRange === 'very-limited' || h.rangePrefs.includes('no-balance');
  if (type === 'mobility' || type === 'stretching' || type === 'recovery') {
    const fits = EXERCISES.filter((e) => movementInfo(e).role === 'mobility' && sel.check(s, e).level !== 'blocked').slice(0, 4).map((e) => e.name);
    return fits.length ? [`Ideas that fit your settings: ${fits.join(', ')}.`] : ['Gentle movement you already know is perfect.'];
  }
  if (type === 'walk' || type === 'outdoor-walk' || type === 'treadmill') return [careful ? 'Stay near something to hold, and turn back whenever you like.' : 'An easy, conversational pace is plenty.'];
  if (type === 'peloton' || type === 'cycling') return [h.heartCondition || h.dizziness ? 'Keep it easy and conversational, and stop if anything feels off.' : 'An easy ride counts. No need to chase a number.'];
  return ['Go at whatever pace feels right today.'];
}

/** On a flexible day: decide what fits, then log it. Rest is a full answer. */
export function TodayMovement({ date }: { date: string }) {
  const { s, actions, attempt } = useApp();
  const { c } = useTheme();
  const router = useRouter();
  const card = sel.rhythmDay(s, date);
  const [choice, setChoice] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<number | 'custom' | null>(20);
  const [custom, setCustom] = useState('');
  const [time, setTime] = useState<TimeMode>('anytime');
  const [start, setStart] = useState(sel.prefs(s).wakeTime + 120);
  const [title, setTitle] = useState('');

  if (!sel.rhythm(s).enabled || card.usual.kind !== 'flexible') return null;
  if (card.done.length) {
    return <Panel style={{ marginTop: space.m }}><Txt v="caption" color="muted">TODAY’S MOVEMENT</Txt><Txt v="title">Done for today</Txt><Txt color="muted">{card.done.join(', ')}. That counts.</Txt></Panel>;
  }
  if (card.status === 'rest') {
    return (
      <Panel style={{ marginTop: space.m }}>
        <Txt v="caption" color="muted">TODAY’S MOVEMENT</Txt><Txt v="title">Resting today</Txt><Txt color="muted">Rest is part of the rhythm. It never counts against your week.</Txt>
        <LinkText title="Change my mind" onPress={() => attempt(() => actions.clearDayOverride(date))} />
      </Panel>
    );
  }
  const picked = card.override?.status === 'chosen' ? card.day.activities[0] : null;
  if (picked && picked.type !== 'choose') {
    const gym = picked.type === 'strength' && picked.places.includes('gym');
    return (
      <Panel style={{ marginTop: space.m }}>
        <Txt v="caption" color="muted">TODAY’S MOVEMENT</Txt>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}><ActivityGlyph type={picked.type} size={26} color={c.accentText} /><Txt v="title" style={{ flex: 1 }}>{picked.title}</Txt></View>
        <Txt color="muted">{[durationText(picked.minutes), timeText(picked)].filter(Boolean).join(' · ')}</Txt>
        {ideas(s, picked.type).map((x) => <Txt key={x} v="small" color="muted">{x}</Txt>)}
        {gym
          ? <Button title="Open my workout" onPress={() => router.push('/workout')} />
          : <Button title="Log it as done" onPress={() => attempt(async () => { await actions.logActivity({ date, type: picked.type as ActivityType, title: picked.title, minutes: picked.minutes, place: picked.places[0] ?? null }); })} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.l }}>
          <LinkText title="Add details" onPress={() => router.push(`/log-activity?type=${picked.type}&date=${date}${picked.minutes ? `&minutes=${picked.minutes}` : ''}`)} />
          <LinkText title="Change" onPress={() => attempt(() => actions.clearDayOverride(date))} />
        </View>
      </Panel>
    );
  }

  const selected = FLEX_CHOICES.find((c) => c.id === choice);
  const mins = minutes === 'custom' ? Number(custom) || null : minutes;
  const save = () => attempt(async () => {
    if (!selected) return;
    await actions.chooseToday(date, selected.id, mins, { time, start: time === 'specific' ? start : null, end: null }, selected.id === 'other' ? title : undefined);
  });
  return (
    <Panel style={{ marginTop: space.m }}>
      <Txt v="caption" color="muted">TODAY’S MOVEMENT</Txt>
      <Txt v="title">What feels right today?</Txt>
      <Choices options={FLEX_CHOICES.map((c) => ({ id: c.id, label: c.label }))} value={choice} onChange={(id) => {
        setChoice(id);
        if (id === 'rest') void attempt(() => actions.chooseToday(date, 'rest', null));
      }} />
      {selected && selected.type && (
        <View style={{ gap: space.m }}>
          {selected.id === 'other' && <Field label="What are you doing?" value={title} onChangeText={setTitle} maxLength={80} placeholder="Gardening" />}
          <Txt v="strong">How much time do you have?</Txt>
          <Choices options={[...DURATIONS.map((m) => ({ id: m, label: `${m} min` })), { id: 'custom' as const, label: 'Custom' }]} value={minutes} onChange={setMinutes} />
          {minutes === 'custom' && <Field label="Minutes" value={custom} onChangeText={setCustom} keyboardType="number-pad" maxLength={3} />}
          <Txt v="strong">When?</Txt>
          <Choices options={TIMES} value={time} onChange={setTime} />
          {time === 'specific' && <TimeRow label="Start" value={start} onChange={setStart} />}
          <Txt v="small" color="muted">{ideas(s, selected.type)[0]} {activityDef(selected.type).strength ? 'Same workouts as always: more active days never make them harder.' : ''}</Txt>
          <Button title={`Plan ${selected.label.toLowerCase()}`} onPress={save} />
        </View>
      )}
    </Panel>
  );
}
