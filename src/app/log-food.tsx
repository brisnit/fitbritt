import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { FullnessAsk } from '../components/fullness';
import { Button, Choices, Field, Page, Section } from '../components/ui';
import { minutesOfDay } from '../domain/dates';
import { slotForTime } from '../domain/food';
import type { MealSlot } from '../domain/types';
import { useApp } from '../state/app';
import * as sel from '../state/selectors';
import { space } from '../theme';

const SLOTS: { id: MealSlot; label: string }[] = [{ id: 'breakfast', label: 'Breakfast' }, { id: 'lunch', label: 'Lunch' }, { id: 'dinner', label: 'Dinner' }, { id: 'snack', label: 'Snack' }, { id: 'sweet', label: 'Sweet' }];
export default function LogFood() {
  const params = useLocalSearchParams<{ slot?: MealSlot }>();
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const [slot, setSlot] = useState<MealSlot>(() => params.slot ?? slotForTime(minutesOfDay(new Date()), sel.prefs(s)));
  const [text, setText] = useState('');
  const [logId, setLogId] = useState<string | null>(null);
  const date = actions.todayKey();
  const plannedId = s.plans.find((p) => p.date === date && p.slot === slot)?.mealId;
  const planned = plannedId ? sel.mealById(s)(plannedId) : undefined;
  const log = s.mealLogs.find((l) => l.id === logId);
  const save = (e: { mealId: string | null; label: string; kind: 'planned' | 'other' | 'skipped' }) => attempt(async () => {
    const id = await actions.logMeal({ slot, ...e });
    if (e.kind === 'skipped') router.back(); else setLogId(id);
  });
  if (log) return <Page modal title="Logged." subtitle={log.label} footer={<Button title="Done" onPress={() => router.back()} />}><View style={{ marginTop: space.xl }}><FullnessAsk log={log} /></View></Page>;
  return (
    <Page modal title="What did you have?" subtitle="A few words is plenty. No amounts needed." footer={<>
      <Button title="Save" onPress={() => save({ mealId: null, label: text.trim() || 'Something else', kind: 'other' })} />
      {slot !== 'snack' && slot !== 'sweet' && <Button kind="quiet" title="Skip this check-in" onPress={() => save({ mealId: null, label: '', kind: 'skipped' })} />}
    </>}>
      <View style={{ marginTop: space.xl }}><Choices options={SLOTS} value={slot} onChange={setSlot} /></View>
      {planned && <Button style={{ marginTop: space.xl }} kind="secondary" title={`I had the ${planned.name.toLowerCase()}`} onPress={() => save({ mealId: planned.id, label: planned.name, kind: 'planned' })} />}
      <Section><Field label={planned ? 'Or something else' : 'What it was (optional)'} value={text} onChangeText={setText} placeholder="Leftover chili" returnKeyType="done" /></Section>
    </Page>
  );
}
