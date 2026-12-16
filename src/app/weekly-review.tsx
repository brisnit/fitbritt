import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { WeekBar } from '../components/weekBar';
import { Button, Choices, LinkText, Page, Section, Txt } from '../components/ui';
import { addDays, formatDate, weekStart } from '../domain/dates';
import { reviewLines, shouldSimplify, type IdeaId } from '../domain/review';
import type { WeekFeeling } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

const FEELINGS: { id: WeekFeeling; label: string }[] = [{ id: 'great', label: 'Great' }, { id: 'good', label: 'Pretty good' }, { id: 'difficult', label: 'Difficult' }, { id: 'overwhelming', label: 'Overwhelming' }];
const LINKS: Partial<Record<IdeaId, [string, string]>> = { 'plan-dinners': ['Plan next week', '/plan-week'], 'evening-sweet': ['Pick something sweet', '/sweet'], breakfast: ['Find a grab-and-go breakfast', '/library?slot=breakfast'] };

export default function WeeklyReview() {
  const params = useLocalSearchParams<{ week?: string }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const today = actions.todayKey();
  const [week, setWeek] = useState(params.week ?? weekStart(today));
  const r = sel.review(s, week, today);
  const saved = s.reviews.find((x) => x.weekStart === week);
  const link = LINKS[r.ideaId];
  const name = sel.profile(s).firstName;
  return (
    <Page title={r.headline} subtitle={`${week === weekStart(today) ? 'This week' : 'Week of ' + formatDate(week, 'short')}${name ? `, ${name}` : ''}`}>
      <View style={{ marginTop: space.xl, gap: space.s }}>
        {r.target > 0 && <View style={{ marginBottom: space.s }}><WeekBar done={r.visits} total={r.target} height={18} label={`${r.visits} of ${r.target} gym visits`} /></View>}
        {reviewLines(r).map((x) => <Txt key={x} v="title">{x}</Txt>)}
      </View>
      <Section title="What worked" gap={space.s}><Txt>{r.worked}</Txt></Section>
      <Section title="What could be easier" gap={space.s}><Txt>{r.easier}</Txt></Section>
      <Section title="One idea for next week" gap={space.s}><Txt v="title" color="accentText">{r.idea}</Txt>{link && <Button kind="secondary" title={link[0]} onPress={() => router.push(link[1] as '/sweet')} />}</Section>
      <Section title="How did this week feel?">
        <Choices options={FEELINGS} value={saved?.feeling ?? null} onChange={(f) => attempt(() => actions.saveReview(week, f))} />
        {saved?.feeling && <Txt color="muted" accessibilityLiveRegion="polite">{shouldSimplify(saved.feeling) ? 'Thanks for being honest. Next week leans lighter: quicker meals and short workouts by default.' : 'Good to hear. Next week stays the same.'}</Txt>}
      </Section>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.xl }}>
        <LinkText title="Earlier week" onPress={() => setWeek(addDays(week, -7))} />
        {week < weekStart(today) && <LinkText title="Later week" onPress={() => setWeek(addDays(week, 7))} />}
      </View>
    </Page>
  );
}
