import type { DateKey } from './dates';
import { addDays } from './dates';
import type { DailyCheckIn, DayState, Meal, MealLog, MealPlan, MealSlot, UserPreferences, WorkoutSession } from './types';

export type ItemKind = 'morning' | 'meal' | 'afternoon' | 'gym' | 'sweet' | 'evening';
export type ItemId = 'morning' | 'breakfast' | 'lunch' | 'afternoon' | 'gym' | 'dinner' | 'sweet' | 'evening';
export interface DayItem {
  id: ItemId; kind: ItemKind; title: string; detail: string | null; minutes: number;
  slot: MealSlot | null; mealId: string | null; prepMinutes: number | null;
  /** "open" means its time passed without a check-in. It's neutral, and can still be logged. */
  status: 'done' | 'skipped' | 'now' | 'later' | 'open';
  optional: boolean;
}

export interface DayInput {
  date: DateKey;
  /** Minutes after midnight, or null when looking at a day other than today. */
  now: number | null;
  prefs: UserPreferences; gymDay: boolean; workoutName: string | null;
  plans: readonly MealPlan[]; logs: readonly MealLog[]; checkIns: readonly DailyCheckIn[]; sessions: readonly WorkoutSession[];
  day: DayState; mealById: (id: string) => Meal | undefined;
}

/** How long before and after its time each kind of item counts as "now". */
const WINDOW: Record<ItemKind, [before: number, after: number]> = {
  morning: [30, 180], meal: [45, 120], afternoon: [10, 90], gym: [60, 180], sweet: [20, 120], evening: [20, 180],
};

export function buildDay(i: DayInput): DayItem[] {
  const { prefs: p, date, now } = i;
  const logs = i.logs.filter((l) => l.date === date);
  const checked = (kind: string) => i.checkIns.some((c) => c.date === date && c.kind === kind);

  const make = (id: ItemId, kind: ItemKind, title: string, minutes: number, done: boolean, extra: Partial<DayItem> = {}): DayItem => {
    const [before, after] = WINDOW[kind];
    const skipped = !done && i.day.skippedItems.includes(id);
    const status = done ? 'done' : skipped ? 'skipped' : now === null || now < minutes - before ? 'later' : now <= minutes + after ? 'now' : 'open';
    return { id, kind, title, detail: null, minutes, slot: null, mealId: null, prepMinutes: null, optional: false, ...extra, status };
  };
  const food = (id: 'breakfast' | 'lunch' | 'dinner' | 'sweet', title: string, minutes: number): DayItem => {
    const log = logs.find((l) => l.slot === id);
    const plan = i.plans.find((x) => x.date === date && x.slot === id);
    const meal = plan && i.mealById(plan.mealId);
    const item = make(id, id === 'sweet' ? 'sweet' : 'meal', title, minutes, !!log && log.kind !== 'skipped', {
      slot: id, mealId: meal?.id ?? null, prepMinutes: meal?.minutes ?? null,
      detail: log && log.kind !== 'skipped' ? log.label : meal?.name ?? null, optional: id === 'sweet',
    });
    return log?.kind === 'skipped' ? { ...item, status: 'skipped' } : item;
  };

  const calm = i.day.simplified || i.day.rough;
  const items: DayItem[] = [
    food('breakfast', 'Breakfast', p.breakfastTime),
    food('lunch', 'Lunch', p.lunchTime),
    food('dinner', 'Dinner', p.dinnerTime),
    food('sweet', 'Something sweet', p.sweetTime),
    make('evening', 'evening', 'Evening reflection', p.eveningTime, checked('evening')),
  ];
  if (!calm) {
    items.push(make('morning', 'morning', 'Morning check-in', p.wakeTime, checked('morning')));
    items.push(make('afternoon', 'afternoon', 'Afternoon check-in', p.afternoonTime, checked('afternoon'), { optional: true }));
  }
  const visited = i.sessions.some((s) => s.date === date && s.status !== 'active');
  if (i.gymDay || visited) {
    items.push(make('gym', 'gym', 'Gym', p.workoutTime, visited, { detail: calm && !visited ? 'Optional today' : i.workoutName, optional: calm }));
  }
  return items.sort((a, b) => a.minutes - b.minutes);
}

export type NextMove =
  | { kind: 'resume' }
  | { kind: 'item'; item: DayItem; when: 'now' | 'soon' | 'later' }
  | { kind: 'done' };

/** Exactly one thing to do. Whatever started most recently comes first, then whatever is coming up. */
export function nextMove(items: DayItem[], now: number, session: boolean): NextMove {
  if (session) return { kind: 'resume' };
  const current = items.filter((x) => x.status === 'now' && !(x.optional && x.kind !== 'sweet'));
  const started = current.filter((x) => x.minutes <= now).at(-1);
  if (started) return { kind: 'item', item: started, when: 'now' };
  if (current[0]) return { kind: 'item', item: current[0], when: 'soon' };
  const later = items.find((x) => x.status === 'later' && !x.optional) ?? items.find((x) => x.status === 'later');
  return later ? { kind: 'item', item: later, when: 'later' } : { kind: 'done' };
}

export const greeting = (minutes: number) =>
  (minutes < 4 * 60 ? 'Still up' : minutes < 12 * 60 ? 'Good morning' : minutes < 17 * 60 ? 'Good afternoon' : 'Good evening');

/** Days since the last sign of life, for a warm welcome back. */
export function daysAway(dates: DateKey[], today: DateKey): number {
  const last = dates.filter((d) => d < today).sort().at(-1);
  if (!last) return 0;
  let n = 0;
  for (let d = addDays(last, 1); d < today; d = addDays(d, 1)) n++;
  return n;
}
