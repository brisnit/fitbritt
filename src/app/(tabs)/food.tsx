import { useRouter } from 'expo-router';
import { BookOpen, CalendarDays, IceCreamCone, ShoppingBasket } from 'lucide-react-native';
import { MealRow } from '../../components/mealRow';
import { TabScreen } from '../../components/tabScreen';
import { Button, LinkText, Row, Section, Txt } from '../../components/ui';
import { addDays, relativeDay, weekStart } from '../../domain/dates';
import { MAIN_SLOTS } from '../../domain/food';
import type { MealSlot } from '../../domain/types';
import { useApp, useNow } from '../../state/app';
import * as sel from '../../state/selectors';
import { space } from '../../theme';

const NAMES: Record<MealSlot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', sweet: 'Something sweet' };

export default function Food() {
  const { s, actions, attempt } = useApp();
  const router = useRouter();
  const t = sel.today(s, useNow());
  const byId = sel.mealById(s);
  const tomorrow = addDays(t.date, 1);
  const logs = s.mealLogs.filter((l) => l.date === t.date && l.kind !== 'skipped');
  const list = s.groceryLists.find((g) => g.weekStart === weekStart(t.date));
  const toBuy = s.groceryItems.filter((i) => i.listId === list?.id && !i.checked && !i.have && !i.removed).length;

  return (
    <TabScreen title="Food">
      <Button big title="What should I eat?" style={{ marginTop: space.l, minHeight: 88 }} onPress={() => router.push('/what-to-eat')} />
      {[t.date, tomorrow].map((date) => (
        <Section key={date} title={relativeDay(date, t.date)} gap={0} action={date === t.date ? <LinkText title="Log a snack" onPress={() => router.push('/log-food?slot=snack')} /> : undefined}>
          {MAIN_SLOTS.map((slot, i) => {
            const log = date === t.date ? logs.find((l) => l.slot === slot) : undefined;
            const meal = byId(log ? log.mealId ?? '' : s.plans.find((p) => p.date === date && p.slot === slot)?.mealId ?? '');
            if (meal) return <MealRow key={slot} meal={meal} note={log ? `${NAMES[slot]}, done` : NAMES[slot]} last={i === 2} onPress={() => router.push(`/meal/${meal.id}?date=${date}&slot=${slot}`)} />;
            return <Row key={slot} title={log ? log.label : `Choose ${slot}`} detail={log ? `${NAMES[slot]}, done` : NAMES[slot]} last={i === 2} onPress={() => router.push(log ? `/log-food?slot=${slot}` : `/library?slot=${slot}&date=${date}`)} />;
          })}
        </Section>
      ))}
      {logs.some((l) => l.slot === 'snack' || l.slot === 'sweet') && (
        <Section title="Also today" gap={0}>
          {logs.filter((l) => l.slot === 'snack' || l.slot === 'sweet').map((l) => <Row key={l.id} title={l.label} detail={NAMES[l.slot]} right={<LinkText title="Remove" onPress={() => attempt(() => actions.deleteMealLog(l.id))} />} />)}
        </Section>
      )}
      <Section gap={0}>
        <Row icon={IceCreamCone} title="Something sweet" detail="Dessert is part of the plan" onPress={() => router.push('/sweet')} />
        <Row icon={CalendarDays} title="Plan my week" detail="Meals and groceries in a few taps" onPress={() => router.push('/plan-week')} />
        <Row icon={ShoppingBasket} title="Grocery list" value={list ? `${toBuy} to get` : undefined} onPress={() => router.push('/grocery')} />
        <Row icon={BookOpen} title="All meals" detail={`${sel.allMeals(s).length} ideas, plus your own`} onPress={() => router.push('/library')} last />
      </Section>
      <Txt v="caption" color="muted" style={{ marginTop: space.l }}>Portions are everyday guides, not rules. If a clinician gave you a plan, follow that first.</Txt>
    </TabScreen>
  );
}
