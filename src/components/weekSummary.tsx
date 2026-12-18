import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { describeTime, restWords } from '../domain/rest';
import { dayName } from '../domain/rhythm';
import { useApp, useNow } from '../state/app';
import * as sel from '../state/selectors';
import { toKey } from '../domain/dates';
import { space } from '../theme';
import { LinkText, Panel, Txt } from './ui';
import { WeekBar } from './weekBar';

/**
 * The week in separate goals: active days, strength sessions, gym visits and intentional rest. Several things on
 * one day are one active day. A walk is never strength, and a home workout is never a gym visit.
 */
export function WeekSummary({ link = true }: { link?: boolean }) {
  const { s } = useApp();
  const router = useRouter();
  const now = useNow();
  const today = toKey(now);
  const w = sel.thisWeek(s, today);
  const next = sel.nextStrengthDay(s, today);
  const words = restWords(sel.restSettings(s));
  const restAhead = w.rest && w.rest.start > now ? w.rest : null;
  const restDay = w.cards.find((c) => c.date > today && c.day.kind === 'rest' && !c.done.length);
  const active = `${w.activeDays} of ${w.activeTarget} active days`;
  const strength = `${w.strength} of ${w.strengthTarget} strength sessions`;
  return (
    <Panel>
      <Txt v="caption" color="muted" style={{ letterSpacing: 0.5 }}>THIS WEEK</Txt>
      <View style={{ gap: space.xs }}>
        <Txt v="title">{active}</Txt>
        <WeekBar done={w.activeDays} total={w.activeTarget} label={active} />
      </View>
      <View style={{ gap: space.xs }}>
        <Txt v="strong">{strength}</Txt>
        <WeekBar done={w.strength} total={w.strengthTarget} height={8} label={strength} />
      </View>
      <Txt v="small" color="muted">{w.gymVisits === 1 ? '1 gym visit' : `${w.gymVisits} gym visits`}{w.restDays.length ? ` · ${w.restDays.length === 1 ? '1 day' : `${w.restDays.length} days`} of intentional rest` : ''}</Txt>
      {next && <Txt v="small"><Txt v="small" color="muted">Next up: </Txt>{dayName(next.date)}, {next.day.activities[0]?.title ?? next.day.label}</Txt>}
      {restAhead
        ? <Txt v="small" color="muted">{words.begins} {describeTime(restAhead.start, false)}.</Txt>
        : restDay && <Txt v="small" color="muted">{dayName(restDay.date)} is a rest day. Rest is part of the rhythm.</Txt>}
      {link && <LinkText title="My Weekly Rhythm" onPress={() => router.push('/rhythm')} />}
    </Panel>
  );
}
