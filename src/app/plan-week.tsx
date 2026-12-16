import { useRouter } from 'expo-router';
import { Shuffle } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, IconButton, Page, Press, Section, Segments, Txt } from '../components/ui';
import { addDays, daysBetween, formatDate, weekStart } from '../domain/dates';
import { MAIN_SLOTS } from '../domain/food';
import { confirm, useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space, useTheme } from '../theme';

export default function PlanWeek() {
  const { c } = useTheme();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const today = actions.todayKey();
  const thisWeek = weekStart(today);
  const [which, setWhich] = useState<'this' | 'next'>(daysBetween(thisWeek, today) >= 5 ? 'next' : 'this');
  const start = which === 'this' ? today : addDays(thisWeek, 7);
  const days = Array.from({ length: which === 'this' ? 7 - daysBetween(thisWeek, today) : 7 }, (_, i) => addDays(start, i));
  const byId = sel.mealById(s);
  const count = s.plans.filter((p) => days.includes(p.date) && MAIN_SLOTS.includes(p.slot)).length;
  return (
    <Page title="Plan my week" subtitle={sel.simplerWeek(s, start) ? 'Last week was a lot, so these lean quick and easy.' : 'Fill it in one tap, then swap anything you don’t feel like.'} footer={<>
      {count < days.length * 3 && <Button title={count ? 'Fill in the rest' : 'Plan it for me'} onPress={() => attempt(() => actions.planMeals(start, days.length))} />}
      <Button kind={count < days.length * 3 ? 'secondary' : 'primary'} title="Make the grocery list" disabled={!count} onPress={() => attempt(async () => { await actions.buildGroceries(start); router.push(`/grocery?week=${weekStart(start)}`); })} />
    </>}>
      <View style={{ marginTop: space.l }}><Segments options={[{ id: 'this', label: 'This week' }, { id: 'next', label: 'Next week' }]} value={which} onChange={setWhich} /></View>
      {days.map((date) => (
        <Section key={date} title={formatDate(date, 'medium')} gap={0}>
          {MAIN_SLOTS.map((slot) => {
            const meal = byId(s.plans.find((p) => p.date === date && p.slot === slot)?.mealId ?? '');
            return (
              <View key={slot} style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: c.line }}>
                <Press label={`${slot}, ${meal?.name ?? 'choose a meal'}`} onPress={() => router.push(meal ? `/meal/${meal.id}?date=${date}&slot=${slot}` : `/library?slot=${slot}&date=${date}`)} style={{ flex: 1, minHeight: 60, justifyContent: 'center', paddingVertical: space.s }}>
                  <Txt v="strong" color={meal ? 'text' : 'muted'}>{meal?.name ?? 'Choose a meal'}</Txt><Txt v="caption" color="muted">{slot[0].toUpperCase() + slot.slice(1)}{meal ? `, ${meal.minutes} min` : ''}</Txt>
                </Press>
                <IconButton icon={Shuffle} color="muted" label={`Show another ${slot}`} onPress={() => attempt(() => actions.swapMeal(date, slot))} />
              </View>
            );
          })}
        </Section>
      ))}
      {count > 0 && <Button style={{ marginTop: space.xl }} kind="quiet" title="Start this plan over" onPress={async () => { if (await confirm('Replace these meals?', 'You’ll get a fresh set. Anything you already ate stays.', 'Replace')) void attempt(() => actions.planMeals(start, days.length, true)); }} />}
    </Page>
  );
}
