import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, Heart } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { FullnessAsk } from '../../components/fullness';
import { MealArt, mealTime } from '../../components/mealRow';
import { PortionList } from '../../components/plate';
import { Button, IconButton, Page, Section, Txt } from '../../components/ui';
import { ingredient } from '../../content/ingredients';
import { addDays, minutesOfDay, relativeDay } from '../../domain/dates';
import { formatQty, restrictionFor, slotForTime } from '../../domain/food';
import type { MealSlot } from '../../domain/types';
import { confirm, useApp } from '../../state/app';
import * as sel from '../../state/selectors';
import { space } from '../../theme';

export default function MealDetail() {
  const params = useLocalSearchParams<{ id: string; date?: string; slot?: MealSlot }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const today = actions.todayKey();
  const date = params.date ?? today;
  const [fallback] = useState(() => slotForTime(minutesOfDay(new Date()), sel.prefs(s)));
  const meal = sel.mealById(s)(params.id);
  if (!meal) return <Page title="That meal isn’t here any more">{null}</Page>;
  const slot: MealSlot = params.slot ?? (meal.slots.includes(fallback) ? fallback : meal.slots[0]);
  const log = s.mealLogs.find((l) => l.date === date && l.slot === slot && l.mealId === meal.id);
  const fav = s.favorites.some((f) => f.mealId === meal.id);
  const planned = s.plans.some((p) => p.date === date && p.slot === slot && p.mealId === meal.id);
  const warning = restrictionFor(meal, sel.foodRules(s));
  const isToday = date === today;

  return (
    <Page title={meal.name} subtitle={`${mealTime(meal)}. ${isToday ? '' : `${relativeDay(date, today)}. `}${slot === 'sweet' ? 'Something sweet' : slot[0].toUpperCase() + slot.slice(1)}`}
      right={<IconButton icon={Heart} label={fav ? 'Remove from favorites' : 'Save to favorites'} color={fav ? 'accentText' : 'text'} onPress={() => attempt(() => actions.toggleFavorite(meal.id))} />}
      footer={log ? <FullnessAsk log={log} /> : <>
        {isToday ? <Button big title="Ate this" onPress={() => attempt(() => actions.logMeal({ date, slot, mealId: meal.id, label: meal.name }))} /> : !planned && <Button title={`Plan it for ${relativeDay(date, today).toLowerCase()}`} onPress={() => attempt(async () => { await actions.setPlan(date, slot, meal.id); router.back(); })} />}
        <View style={{ flexDirection: 'row', gap: space.s }}>
          {planned ? <Button style={{ flex: 1 }} kind="secondary" title="Something else" onPress={() => attempt(async () => { const next = await actions.swapMeal(date, slot); if (next) router.setParams({ id: next.id, date, slot }); })} />
            : isToday && <Button style={{ flex: 1 }} kind="secondary" title="Plan for today" onPress={() => attempt(async () => { await actions.setPlan(date, slot, meal.id); router.back(); })} />}
          {isToday && <Button style={{ flex: 1 }} kind="secondary" title="Ate other" onPress={() => router.push(`/log-food?slot=${slot}`)} />}
        </View>
      </>}>
      <View style={{ alignItems: 'center', marginTop: space.l }}><MealArt meal={meal} size={240} /></View>
      {warning && <Txt v="strong" color="warmText" center style={{ marginTop: space.m }}>{warning}</Txt>}
      <Section title="What’s on the plate"><PortionList portions={meal.portions} /></Section>
      {!meal.eatOut && meal.ingredients.length > 0 && <Section title="Ingredients" gap={space.s}>{meal.ingredients.map((x) => (
        <View key={x.id} style={{ flexDirection: 'row', gap: space.m }}><Txt style={{ flex: 1 }}>{ingredient(x.id)?.name ?? x.id}</Txt><Txt color="muted">{formatQty(x.qty, x.unit)}</Txt></View>
      ))}</Section>}
      {meal.steps.length > 0 && <Section title={meal.eatOut ? 'How to order' : 'How to make it'}>{meal.steps.map((x, i) => <View key={i} style={{ flexDirection: 'row', gap: space.m }}><Txt v="heading" color="muted" style={{ width: 20 }}>{i + 1}</Txt><Txt style={{ flex: 1 }}>{x}</Txt></View>)}</Section>}
      {meal.swaps.length > 0 && <Section title="Easy swaps">{meal.swaps.map((x) => <Txt key={x}>{x}</Txt>)}</Section>}
      <Section>
        {isToday && <Button kind="secondary" title="Have it again tomorrow" onPress={() => attempt(async () => { await actions.setPlan(addDays(today, 1), slot, meal.id); router.back(); })} />}
        {meal.custom && <>
          <Button kind="secondary" icon={Camera} title="Edit this meal" onPress={() => router.push(`/meal-edit?id=${meal.id}`)} />
          <Button kind="quiet" title="Delete this meal" onPress={async () => { if (await confirm('Delete this meal?', 'Days you already logged it stay in your history.', 'Delete', true) && await attempt(() => actions.deleteCustomMeal(meal.id))) router.back(); }} />
        </>}
      </Section>
    </Page>
  );
}
