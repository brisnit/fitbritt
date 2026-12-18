import { useRouter } from 'expo-router';
import { Moon, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { DayGlyph } from '../components/activityIcon';
import { Button, Page, Press, Row, Section, Segments, Stepper, Txt } from '../components/ui';
import { WeekSummary } from '../components/weekSummary';
import { addDays, formatDate, toKey, weekStart } from '../domain/dates';
import { restWords } from '../domain/rest';
import { DAY_STATUS, dayCard, durationText, placeText, SIX_DAY_TAGLINE, sixDayPreset, timeText, type DayCard } from '../domain/rhythm';
import type { RhythmDay } from '../domain/types';
import { confirm, useApp, useNow } from '../state/app';
import * as sel from '../state/selectors';
import { radius, space, useTheme } from '../theme';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function summary(d: RhythmDay): string {
  const a = d.activities[0];
  if (d.kind === 'rest' || !a) return '';
  return [timeText(a), durationText(a.minutes), placeText(a.places)].filter(Boolean).join(' · ');
}

/** My Weekly Rhythm: seven days, each with its own plan, and one week at a time to adjust. */
export default function Rhythm() {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const now = useNow();
  const today = toKey(now);
  const r = sel.rhythm(s);
  const [which, setWhich] = useState<'this' | 'next'>('this');
  const start = addDays(weekStart(today), which === 'next' ? 7 : 0);
  const input = sel.weekInput(s, start);
  const cards = Array.from({ length: 7 }, (_, i) => dayCard(addDays(start, i), input));
  const words = restWords(sel.restSettings(s));

  const usePreset = () => attempt(async () => {
    const ok = await confirm('Use the six-day rhythm?', 'Monday, Wednesday and Friday become your strength days at 6:00 AM, with flexible movement on Sunday, Tuesday and Thursday and rest on Saturday. Your workouts, history and settings stay exactly as they are.', 'Use it');
    if (ok) await actions.activateSixDay();
  });

  if (!r.enabled) {
    const preset = sixDayPreset(s.templates.map((t) => ({ id: t.id, focus: t.focus })));
    return (
      <Page title="My Weekly Rhythm" subtitle={SIX_DAY_TAGLINE.join(' ')}>
        <Txt color="muted">Give every day of the week its own plan. The three strength days stay the foundation, and the other days are yours to decide.</Txt>
        <Section title="The six-day rhythm" gap={0}>
          {preset.map((d, i) => <Row key={DAYS[i]} title={`${DAYS[i]}: ${d.activities[0]?.title ?? d.label}`} detail={i === 6 ? 'Intentional rest day. Shabbat, if you turn on Shabbat Mode.' : summary(d) || d.label} last={i === 6} />)}
        </Section>
        <Button big title="Use the six-day rhythm" onPress={usePreset} />
        <Button kind="secondary" title="Start from my current gym days" onPress={() => attempt(() => actions.enableRhythm())} />
        <Txt v="small" color="muted">Nothing gets harder because you’re active more days. Your workouts, history and settings stay as they are.</Txt>
      </Page>
    );
  }

  return (
    <Page title="My Weekly Rhythm" subtitle={SIX_DAY_TAGLINE.join(' ')}>
      <WeekSummary link={false} />
      <Segments options={[{ id: 'this', label: 'This week' }, { id: 'next', label: 'Next week' }]} value={which} onChange={setWhich} />
      <View style={{ gap: space.s }}>
        {cards.map((c) => <DayCardView key={c.date} card={c} today={today} restWord={words.short} onPress={() => router.push(`/rhythm-day?date=${c.date}`)} />)}
      </View>
      <Section title="Goals" gap={0}>
        <Stepper label="Active days a week" value={String(r.activeTarget)} onMinus={() => attempt(() => actions.setActiveTarget(r.activeTarget - 1))} onPlus={() => attempt(() => actions.setActiveTarget(r.activeTarget + 1))} />
        <Stepper label="Strength sessions a week" value={String(sel.prefs(s).weeklyTarget)} onMinus={() => attempt(() => actions.updatePrefs({ weeklyTarget: Math.max(0, sel.prefs(s).weeklyTarget - 1) }))} onPlus={() => attempt(() => actions.updatePrefs({ weeklyTarget: Math.min(7, sel.prefs(s).weeklyTarget + 1) }))} />
        <Txt v="small" color="muted">A rest day you take lowers that week’s active-day goal, so rest never shows up as falling short.</Txt>
      </Section>
      <Section gap={0}>
        <Row icon={Plus} title="Log an activity" detail="A walk, a ride, a swim, anything. Earlier days too." onPress={() => router.push('/log-activity')} />
        <Row icon={Moon} title={sel.restSettings(s).wording === 'shabbat' ? 'Shabbat Mode' : 'Weekly rest'} detail={sel.restSettings(s).enabled ? 'On' : 'Off'} onPress={() => router.push('/rest')} last />
      </Section>
      <Button kind="secondary" title="Go back to the six-day preset" onPress={usePreset} />
      <Button kind="quiet" title="Turn off My Weekly Rhythm" onPress={() => attempt(async () => { if (await confirm('Turn off My Weekly Rhythm?', 'Your gym days stay as they are, and nothing you logged is removed. You can turn it back on any time.', 'Turn off')) await actions.disableRhythm(); })} />
    </Page>
  );
}

function DayCardView({ card, today, restWord, onPress }: { card: DayCard; today: string; restWord: string; onPress: () => void }) {
  const { c } = useTheme();
  const isToday = card.date === today;
  const a = card.day.activities[0];
  const title = card.status === 'shabbat' ? restWord : card.day.kind === 'rest' ? card.day.label : a?.title ?? card.day.label;
  const status = card.status === 'shabbat' ? restWord : DAY_STATUS[card.status];
  const strong = card.status === 'completed';
  const detail = card.status === 'completed' ? card.done.join(', ') : summary(card.day);
  return (
    <Press onPress={onPress} label={`${formatDate(card.date)}. ${title}. ${detail}. ${status}. Edit`} style={{
      flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.m, borderRadius: radius.l, backgroundColor: c.surface,
      borderWidth: isToday ? 1.5 : 0, borderColor: c.accentText,
    }}>
      <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: strong ? c.accent : c.raised }}>
        <DayGlyph day={card.day} size={22} color={strong ? c.onAccent : c.accentText} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt v="caption" color={isToday ? 'accentText' : 'muted'}>{isToday ? 'TODAY' : formatDate(card.date, 'medium').toUpperCase()}</Txt>
        <Txt v="strong">{title}</Txt>
        {!!detail && <Txt v="small" color="muted">{detail}</Txt>}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4, maxWidth: 110 }}>
        <Txt v="caption" color={strong ? 'accentText' : 'muted'} style={{ textAlign: 'right' }}>{status}</Txt>
        <Txt v="caption" color="accentText">Edit</Txt>
      </View>
    </Press>
  );
}
