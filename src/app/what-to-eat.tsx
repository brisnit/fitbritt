import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { MealRow } from '../components/mealRow';
import { Button, Page, Rise, Txt } from '../components/ui';
import { minutesOfDay } from '../domain/dates';
import { recommend, slotForTime, type Feeling, type Suggestion } from '../domain/food';
import type { MealSlot, Place } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

const FEELINGS: { id: Feeling; label: string }[] = [{ id: 'savory', label: 'Savory' }, { id: 'sweet', label: 'Sweet' }, { id: 'filling', label: 'Something filling' }, { id: 'light', label: 'Something light' }, { id: 'surprise', label: 'Surprise me' }];
const TIMES: { id: number; label: string }[] = [{ id: 2, label: 'No time' }, { id: 5, label: '5 minutes' }, { id: 15, label: '15 minutes' }, { id: 30, label: '30 minutes' }, { id: 999, label: 'I want to cook' }];
const PLACES: { id: Place; label: string }[] = [{ id: 'home', label: 'Home' }, { id: 'work', label: 'Work' }, { id: 'restaurant', label: 'Restaurant' }, { id: 'drive-through', label: 'Drive-through' }, { id: 'grocery store', label: 'Grocery store' }];

export default function WhatToEat() {
  const params = useLocalSearchParams<{ slot?: MealSlot }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const [feeling, setFeeling] = useState<Feeling | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [slot] = useState<MealSlot>(() => params.slot ?? slotForTime(minutesOfDay(new Date()), sel.prefs(s)));
  const [place, setPlace] = useState<Place | null>(null);
  const [picks, setPicks] = useState<Suggestion[]>([]);
  const [seen, setSeen] = useState<string[]>([]);
  const date = actions.todayKey();

  const find = (where: Place, exclude: string[]) => {
    const ask = { feeling: feeling!, minutes: minutes === 999 ? null : minutes, place: where, slot };
    let next = recommend(ask, sel.allMeals(s), sel.foodRules(s), sel.taste(s, date), { exclude });
    if (next.length < 3) next = recommend(ask, sel.allMeals(s), sel.foodRules(s), sel.taste(s, date)); // Seen everything: go round again.
    setPicks(next); setSeen([...exclude, ...next.map((x) => x.meal.id)]);
  };
  const options = (list: { id: string | number; label: string }[], on: (id: never) => void) => (
    <View style={{ marginTop: space.xl, gap: space.s }}>{list.map((o, i) => <Rise key={o.id} delay={i * 30}><Button big kind="secondary" title={o.label} onPress={() => on(o.id as never)} /></Rise>)}</View>
  );
  const back = () => { if (place) { setPlace(null); setPicks([]); } else if (minutes !== null) setMinutes(null); else setFeeling(null); };
  const step = feeling === null ? 0 : minutes === null ? 1 : place === null ? 2 : 3;
  const titles = ['What are you feeling?', 'How much time do you have?', 'Where are you?', 'Any of these sound good?'];
  // Eating out is quick by definition, so "I want to cook" never traps anyone there.
  return (
    <Page key={step} modal title={titles[step]} footer={step === 0 ? undefined : step < 3 ? <Button kind="quiet" title="Back" onPress={back} /> : <>
      <Button kind="secondary" title="Show me three more" onPress={() => find(place!, seen)} />
      <Button kind="quiet" title="Change my answers" onPress={() => { setFeeling(null); setMinutes(null); setPlace(null); setPicks([]); }} />
    </>}>
      {step === 0 && options(FEELINGS, (id: Feeling) => setFeeling(id))}
      {step === 1 && options(TIMES, (id: number) => setMinutes(id))}
      {step === 2 && options(PLACES, (id: Place) => { setPlace(id); find(id, []); })}
      {step === 3 && <View style={{ marginTop: space.xl, gap: space.m }}>
        {picks.map(({ meal, why }, i) => <Rise key={meal.id} delay={i * 70}><MealRow large meal={meal} note={why} onPress={() => attempt(async () => {
          const target = meal.slots.includes(slot) ? slot : meal.slots[0];
          if ((target === 'sweet' || target === slot) && !s.mealLogs.some((l) => l.date === date && l.slot === target)) await actions.setPlan(date, target, meal.id);
          router.replace(`/meal/${meal.id}?date=${date}&slot=${target}`);
        })} /></Rise>)}
        {!picks.length && <Txt color="muted">Nothing in the library fits all of your food needs here. You can add your own meals in All meals.</Txt>}
      </View>}
    </Page>
  );
}
