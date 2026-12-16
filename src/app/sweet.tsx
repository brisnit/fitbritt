import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { MealRow } from '../components/mealRow';
import { Button, Page, Panel, Section, Segments, Txt } from '../components/ui';
import { SWEET_LINES } from '../content/meals';
import { restrictionFor } from '../domain/food';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

export default function Sweet() {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const [view, setView] = useState<'all' | 'light' | 'saved'>('all');
  const date = actions.todayKey();
  const rules = sel.foodRules(s);
  const planned = sel.mealById(s)(s.plans.find((p) => p.date === date && p.slot === 'sweet')?.mealId ?? '');
  const had = s.mealLogs.some((l) => l.date === date && l.slot === 'sweet' && l.mealId === planned?.id);
  const sweets = sel.allMeals(s).filter((m) => m.slots.includes('sweet') && !restrictionFor(m, rules))
    .filter((m) => view === 'all' || (view === 'light' ? m.moods.includes('light') : s.favorites.some((f) => f.mealId === m.id)));
  return (
    <Page title="Something sweet" subtitle={SWEET_LINES[Number(date.slice(-2)) % SWEET_LINES.length]}>
      {planned && (
        <Panel style={{ marginTop: space.l }}>
          <MealRow meal={planned} note={had ? 'Enjoyed' : 'Planned for tonight'} last onPress={() => router.push(`/meal/${planned.id}?date=${date}&slot=sweet`)} />
          {!had && <View style={{ flexDirection: 'row', gap: space.s }}>
            <Button style={{ flex: 1 }} title="Had it" onPress={() => attempt(() => actions.logMeal({ slot: 'sweet', mealId: planned.id, label: planned.name }))} />
            <Button style={{ flex: 1 }} kind="secondary" title="Clear" onPress={() => attempt(() => actions.setPlan(date, 'sweet', null))} />
          </View>}
        </Panel>
      )}
      <View style={{ marginTop: space.l }}><Segments options={[{ id: 'all', label: 'Everything' }, { id: 'light', label: 'Lighter' }, { id: 'saved', label: 'Favorites' }]} value={view} onChange={setView} /></View>
      <Section gap={0}>
        {sweets.map((m, i) => <MealRow key={m.id} meal={m} note={m.portions[0].label} last={i === sweets.length - 1} onPress={() => router.push(`/meal/${m.id}?date=${date}&slot=sweet`)} />)}
        {!sweets.length && <Txt color="muted">{view === 'saved' ? 'Tap the heart on any dessert to keep it here.' : 'Nothing here fits your food needs. You can add your own in All meals.'}</Txt>}
      </Section>
    </Page>
  );
}
