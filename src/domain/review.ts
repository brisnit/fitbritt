import { addDays, weekDays, type DateKey } from './dates';
import type { DailyCheckIn, DayState, FavoriteMeal, Meal, MealLog, MealPlan, MoodEntry, WeekFeeling, WorkoutMove, WorkoutSession } from './types';
import { countsAsVisit } from './workoutSchedule';

export interface ReviewInput {
  weekStart: DateKey; today: DateKey; workoutTarget: number;
  sessions: readonly WorkoutSession[]; logs: readonly MealLog[]; plans: readonly MealPlan[]; favorites: readonly FavoriteMeal[];
  checkIns: readonly DailyCheckIn[]; moods: readonly MoodEntry[]; days: readonly DayState[]; moves: readonly WorkoutMove[];
  mealById: (id: string) => Meal | undefined;
}
export interface WeekReview {
  weekStart: DateKey; headline: string;
  visits: number; target: number; mealsLogged: number; newFavorites: number; daysCheckedIn: number; daysRecovered: number;
  worked: string; easier: string; idea: string; ideaId: IdeaId;
}
export type IdeaId = 'plan-dinners' | 'short-workouts' | 'one-checkin' | 'evening-sweet' | 'log-one-meal' | 'keep-going' | 'breakfast';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Dates the user did anything at all. This is what consistency means here. */
export function activeDates(i: Pick<ReviewInput, 'sessions' | 'logs' | 'checkIns'> & { weights?: readonly { date: DateKey }[] }): DateKey[] {
  return [...new Set([
    ...i.sessions.filter(countsAsVisit).map((s) => s.date), ...i.logs.filter((l) => l.kind !== 'skipped').map((l) => l.date),
    ...i.checkIns.map((c) => c.date), ...(i.weights ?? []).map((w) => w.date),
  ])].sort();
}

/** Rough days followed by any activity in the next three days. */
export function recoveredDays(days: readonly DayState[], active: DateKey[]): DateKey[] {
  return days.filter((d) => d.rough).map((d) => d.date).filter((d) => active.some((a) => a > d && a <= addDays(d, 3)));
}

/** Weight is left out on purpose: a week's fluctuation says nothing about how the week went. */
export function buildReview(i: ReviewInput): WeekReview {
  const days = weekDays(i.weekStart);
  const inWeek = (d: DateKey) => d >= days[0] && d <= days[6];
  const visits = new Set(i.sessions.filter((s) => countsAsVisit(s) && inWeek(s.date)).map((s) => s.date)).size;
  const logs = i.logs.filter((l) => inWeek(l.date) && l.kind !== 'skipped');
  const active = activeDates(i);
  const activeThisWeek = active.filter(inWeek).length;
  const newFavorites = i.favorites.filter((f) => inWeek(f.createdAt.slice(0, 10))).length;
  const recovered = recoveredDays(i.days, active).filter(inWeek).length;
  const rough = i.days.filter((d) => d.rough && inWeek(d.date)).length;
  const bySlot = (slot: string) => logs.filter((l) => l.slot === slot).length;
  const planned = i.plans.filter((p) => inWeek(p.date)).length;
  const target = i.workoutTarget;

  const worked = target > 0 && visits >= target ? 'You reached your workout goal for the week.'
    : recovered > 0 ? 'You had a hard day and came back. That’s the part that matters most.'
    : visits > 0 ? `You got to the gym ${visits === 1 ? 'once' : `${visits} times`}. It all counts.`
    : logs.length >= 7 ? 'You kept up with your meals all week.'
    : activeThisWeek >= 3 ? `You checked in on ${plural(activeThisWeek, 'day')}.`
    : activeThisWeek > 0 ? 'You opened the door this week, even if only a little.'
    : 'It was a quiet week. You’re here now, and that’s a fine place to start.';

  let easier: string; let ideaId: IdeaId;
  if (rough >= 2) { easier = 'A couple of days were heavy.'; ideaId = 'evening-sweet'; }
  else if (activeThisWeek <= 1) { easier = 'Checking in may have felt like one more task.'; ideaId = 'one-checkin'; }
  else if (target > 0 && visits < target) { easier = 'Fitting in every gym visit was tricky.'; ideaId = 'short-workouts'; }
  else if (bySlot('dinner') < bySlot('lunch') || bySlot('dinner') <= 2) { easier = 'Dinner was the meal with the fewest check-ins.'; ideaId = 'plan-dinners'; }
  else if (bySlot('breakfast') <= 2) { easier = 'Mornings went by without much breakfast.'; ideaId = 'breakfast'; }
  else if (planned === 0) { easier = 'You decided most meals on the spot.'; ideaId = 'plan-dinners'; }
  else { easier = 'Honestly, not much. This week worked.'; ideaId = 'keep-going'; }

  const IDEAS: Record<IdeaId, string> = {
    'plan-dinners': 'Pick two easy dinners ahead of time.', 'short-workouts': 'Use the short workout on your busiest gym day.',
    'one-checkin': 'Do just one thing here each day: the evening check-in.', 'evening-sweet': 'Plan one thing to look forward to on a weeknight, like dessert.',
    'log-one-meal': 'Check in one meal a day.', 'keep-going': 'Do the same again. No changes needed.', breakfast: 'Keep one grab-and-go breakfast in the fridge.',
  };
  const headline = activeThisWeek === 0 ? 'Welcome back.' : target > 0 && visits >= target ? 'You showed up.' : visits > 0 || activeThisWeek >= 3 ? 'You kept going.' : 'You’re still in it.';
  return { weekStart: i.weekStart, headline, visits, target, mealsLogged: logs.length, newFavorites, daysCheckedIn: activeThisWeek, daysRecovered: recovered, worked, easier, idea: IDEAS[ideaId], ideaId };
}

/** Hard weeks lead to lighter ones. A great week never makes the next one harder. */
export const shouldSimplify = (f: WeekFeeling) => f === 'difficult' || f === 'overwhelming';

export function reviewLines(r: WeekReview): string[] {
  return [
    r.target > 0 ? `${r.visits} of ${r.target} gym visits` : plural(r.visits, 'gym visit'),
    `${plural(r.mealsLogged, 'meal')} checked in`,
    ...(r.newFavorites ? [`${plural(r.newFavorites, 'new favorite meal')}`] : []),
    ...(r.daysRecovered ? [`${plural(r.daysRecovered, 'difficult day')} you came back from`] : []),
  ];
}
