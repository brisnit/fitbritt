import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, toKey, weekStart } from '../domain/dates';
import { describeTime, restWords, type RestPeriod } from '../domain/rest';
import { dayName } from '../domain/rhythm';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { radius, space, useTheme } from '../theme';
import { Button, Field, LinkText, Txt } from './ui';

/**
 * Today, during a weekly rest: fewer things, more room, no motion. Everything else is still one tap away.
 * Nothing here suggests making anything up, and an open workout is never cut short.
 */
export function RestToday({ period, onShowAll }: { period: RestPeriod; onShowAll: () => void }) {
  const { s, actions, attempt } = useApp();
  const { c } = useTheme();
  const router = useRouter();
  const rest = sel.restSettings(s);
  const words = restWords(rest);
  const today = toKey(new Date());
  const week = sel.thisWeek(s, today);
  const from = weekStart(today);
  const wins = s.milestones.filter((m) => m.achievedOn && m.achievedOn >= from && m.kind === 'personal').slice(0, 3);
  const notes = s.restNotes.filter((n) => n.date === today);
  const active = sel.activeSession(s);
  const [gratitude, setGratitude] = useState('');
  const [reflecting, setReflecting] = useState(false);
  const [reflection, setReflection] = useState('');
  // The first planned thing after rest ends. Never an evening workout the moment it's over.
  const after = toKey(period.end);
  const next = Array.from({ length: 7 }, (_, i) => sel.rhythmDay(s, addDays(after, i + 1))).find((d) => d.day.kind !== 'rest' && d.status !== 'rest');

  // Only what happened. During rest nothing is counted as missing.
  const parts = [
    week.activeDays ? (week.activeDays === 1 ? '1 active day' : `${week.activeDays} active days`) : '',
    week.strength ? (week.strength === 1 ? '1 strength session' : `${week.strength} strength sessions`) : '',
  ].filter(Boolean);
  const done = parts.length ? `${parts.join(' and ')}. Well done.` : 'A week is more than its workouts. Rest well.';
  const quiet = { backgroundColor: c.surface, borderRadius: radius.l, padding: space.xl, gap: space.m };
  return (
    <View style={{ gap: space.xxl, paddingTop: space.l, paddingBottom: space.xxl }}>
      <View style={{ gap: space.l }}>
        <Txt v="caption" color="muted" style={{ letterSpacing: 1 }}>{words.name.toUpperCase()} · UNTIL {describeTime(period.end).toUpperCase()}</Txt>
        <Txt v="display" accessibilityRole="header">{words.greeting(sel.profile(s).firstName)}</Txt>
        {words.lines.map((l) => <Txt key={l} v="heading" color="muted">{l}</Txt>)}
      </View>

      {active && (
        <View style={quiet}>
          <Txt v="strong">Your workout is still open.</Txt>
          <Txt color="muted">Finish whenever you like. Nothing is cut short.</Txt>
          <Button kind="secondary" title="Go to my workout" onPress={() => router.push('/session')} />
        </View>
      )}

      <View style={quiet}>
        <Txt v="caption" color="muted" style={{ letterSpacing: 0.5 }}>THIS WEEK</Txt>
        <Txt v="heading">{done}</Txt>
        {wins.map((w) => <Txt key={w.id} color="muted">{w.title}</Txt>)}
      </View>

      <View style={quiet}>
        <Txt v="caption" color="muted" style={{ letterSpacing: 0.5 }}>A MOMENT OF GRATITUDE</Txt>
        {notes.filter((n) => n.kind === 'gratitude').map((n) => <Txt key={n.id}>{n.text}</Txt>)}
        <Field label="Something you’re grateful for" value={gratitude} onChangeText={setGratitude} maxLength={500} multiline placeholder="Optional" />
        {!!gratitude.trim() && <Button kind="secondary" title="Keep it" onPress={() => attempt(async () => { await actions.addRestNote('gratitude', gratitude); setGratitude(''); })} />}
        {notes.filter((n) => n.kind === 'reflection').map((n) => <Txt key={n.id} color="muted">{n.text}</Txt>)}
        {reflecting
          ? <><Field label="A reflection" value={reflection} onChangeText={setReflection} maxLength={500} multiline /><Button kind="secondary" title="Keep it" disabled={!reflection.trim()} onPress={() => attempt(async () => { await actions.addRestNote('reflection', reflection); setReflection(''); setReflecting(false); })} /></>
          : <LinkText title="Add an optional reflection" onPress={() => setReflecting(true)} />}
      </View>

      {next && (
        <View style={{ gap: space.xs }}>
          <Txt v="caption" color="muted" style={{ letterSpacing: 0.5 }}>NEXT</Txt>
          <Txt>{dayName(next.date)}: {next.day.activities[0]?.title ?? next.day.label}</Txt>
        </View>
      )}

      <LinkText title="Show the full Today screen" onPress={onShowAll} />
    </View>
  );
}
