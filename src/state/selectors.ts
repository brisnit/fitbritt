import { EXERCISES } from '../content/exercises';
import { MEALS } from '../content/meals';
import { DEFAULT_HEALTH, DEFAULT_NOTIFICATIONS, DEFAULT_PREFERENCES, DEFAULT_PROFILE, emptyDay } from '../data/defaults';
import type { Snapshot } from '../data/store';
import { insights, nextGymDay, type CoachFacts } from '../domain/coach';
import { addDays, daysBetween, minutesOfDay, toKey, weekStart, type DateKey } from '../domain/dates';
import { buildDay, nextMove, type DayItem } from '../domain/day';
import type { FoodRules, Taste } from '../domain/food';
import { milestoneTitle, nextWeightGoal } from '../domain/milestones';
import { pickMachine, planLoad, type LoadPlan } from '../domain/progression';
import { activeDates, buildReview } from '../domain/review';
import { activeHold, checkExercise, exerciseGate, substitutes } from '../domain/safety';
import type { SessionItem, SessionState } from '../domain/session';
import type { Exercise, GymMachine, MachineSettings, Meal, TemplateItem, WorkoutSession } from '../domain/types';
import { summarizeWeight } from '../domain/weight';
import { isGymDay, nextTemplate, weekProgress } from '../domain/workoutSchedule';

/** Pure reads over the snapshot. Screens, notifications, coach and tests all share these. */
export const profile = (s: Snapshot) => s.profile[0] ?? { ...DEFAULT_PROFILE, id: 'me' as const };
export const prefs = (s: Snapshot) => s.preferences[0] ?? { ...DEFAULT_PREFERENCES, id: 'me' as const };
export const health = (s: Snapshot) => s.health[0] ?? { ...DEFAULT_HEALTH, id: 'me' as const };
export const notificationPrefs = (s: Snapshot) => s.notificationPrefs[0] ?? { ...DEFAULT_NOTIFICATIONS, id: 'me' as const };

export function currentAge(s: Snapshot, today: DateKey): number | null {
  const p = profile(s);
  if (p.age === null) return null;
  return p.age + (p.ageRecordedOn ? Math.floor(daysBetween(p.ageRecordedOn, today) / 365.25) : 0);
}

// ── Food ──────────────────────────────────────────────────────────────────
let mealCache: { rows: Snapshot['meals']; parts: Snapshot['mealIngredients']; list: Meal[]; map: Map<string, Meal> } | null = null;
function mealIndex(s: Snapshot) {
  if (mealCache?.rows !== s.meals || mealCache.parts !== s.mealIngredients) {
    const own = s.meals.map((m): Meal => ({
      ...m.data, id: m.id, name: m.name, custom: true,
      ingredients: s.mealIngredients.filter((x) => x.mealId === m.id).map((x) => ({ id: x.ingredientId, qty: x.qty, unit: x.unit })),
    }));
    const list = [...own, ...MEALS];
    mealCache = { rows: s.meals, parts: s.mealIngredients, list, map: new Map(list.map((m) => [m.id, m])) };
  }
  return mealCache;
}
export const allMeals = (s: Snapshot) => mealIndex(s).list;
export const mealById = (s: Snapshot) => { const { map } = mealIndex(s); return (id: string) => map.get(id); };
export function foodRules(s: Snapshot): FoodRules {
  const h = health(s);
  return { allergens: h.allergens, customAllergies: h.customAllergies, dietNeeds: h.dietNeeds, dislikes: prefs(s).foodDislikes };
}
export const taste = (s: Snapshot, today: DateKey): Taste => ({
  likes: prefs(s).foodLikes, favorites: [...s.favorites], logs: [...s.mealLogs], signals: [...s.signals], today,
});

// ── Workout ───────────────────────────────────────────────────────────────
export const library = (s: Snapshot): Exercise[] => [...EXERCISES, ...s.exercises];
export const exerciseById = (s: Snapshot, id: string) => library(s).find((e) => e.id === id);
export const gate = (s: Snapshot) => exerciseGate(health(s), activeHold([...s.holds]));
export const gymDay = (s: Snapshot, date: DateKey) => isGymDay(date, prefs(s).workoutDays, [...s.moves]);
export const template = (s: Snapshot) => nextTemplate([...s.templates], [...s.sessions]);
export const activeSession = (s: Snapshot): WorkoutSession | null => s.sessions.find((x) => x.status === 'active') ?? null;
export const sessionState = (session: WorkoutSession | null): SessionState | null => (session?.state ? JSON.parse(session.state) as SessionState : null);
export const settingsFor = (s: Snapshot, machineId: string): MachineSettings | null => s.machineSettings.find((m) => m.machineId === machineId) ?? null;

export function loadPlanFor(s: Snapshot, machineId: string | null): LoadPlan | null {
  const settings = machineId ? settingsFor(s, machineId) : null;
  return settings && planLoad(settings, [...s.workingWeights], [...s.results], health(s).progressionApproved);
}
export const machineFor = (s: Snapshot, exerciseId: string): GymMachine | null =>
  pickMachine(exerciseId, [...s.machines], [...s.results], prefs(s).gymName);

export function sessionItem(s: Snapshot, t: TemplateItem, machineId = machineFor(s, t.exerciseId)?.id ?? null): SessionItem {
  const plan = loadPlanFor(s, machineId);
  const settings = machineId ? settingsFor(s, machineId) : null;
  return {
    exerciseId: t.exerciseId, machineId, needsLoad: true, sets: settings?.approvedSets ?? t.sets, reps: settings?.approvedReps ?? t.reps,
    restSec: t.restSec, load: plan?.load ?? null, unit: plan?.unit ?? 'lb', confirmedLoad: plan?.load ?? null, done: [], status: 'pending', feel: null,
  };
}

/** Template exercises, minus any that are ruled out, each replaced by a suitable swap when there is one. */
export function suitableItems(s: Snapshot, items: TemplateItem[]): TemplateItem[] {
  const h = health(s);
  const { equipment } = prefs(s);
  const lib = library(s);
  const out: TemplateItem[] = [];
  for (const item of items) {
    const ex = lib.find((e) => e.id === item.exerciseId);
    if (!ex) continue;
    if (checkExercise(ex, h, equipment).level !== 'blocked') { out.push(item); continue; }
    const taken = [...out, ...items].map((x) => x.exerciseId);
    const swap = substitutes(ex, lib, h, equipment, taken)[0];
    if (swap) out.push({ ...item, exerciseId: swap.id });
  }
  return out;
}

// ── Day ───────────────────────────────────────────────────────────────────
export const dayState = (s: Snapshot, date: DateKey) => s.days.find((d) => d.date === date) ?? emptyDay(date);

export function dayItems(s: Snapshot, date: DateKey, now: Date): DayItem[] {
  const today = toKey(now);
  return buildDay({
    date, now: date === today ? minutesOfDay(now) : null, prefs: prefs(s), gymDay: gymDay(s, date) && gate(s).mode !== 'hold',
    workoutName: gate(s).mode === 'open' ? template(s)?.focus ?? null : 'Log your visit',
    plans: s.plans, logs: s.mealLogs, checkIns: s.checkIns, sessions: s.sessions, day: dayState(s, date), mealById: mealById(s),
  });
}

export const allActiveDates = (s: Snapshot) => activeDates({ sessions: s.sessions, logs: s.mealLogs, checkIns: s.checkIns, weights: s.weights });
export const week = (s: Snapshot, today: DateKey) => weekProgress(today, prefs(s).workoutDays, [...s.sessions]);

export function weight(s: Snapshot, today: DateKey) {
  const p = profile(s);
  return summarizeWeight([...s.weights], p.startingKg, p.goalKg, today);
}
export const nextGoal = (s: Snapshot, today: DateKey) => nextWeightGoal(s.milestones, profile(s).startingKg, weight(s, today).current?.kg ?? null);

export function today(s: Snapshot, now: Date) {
  const date = toKey(now);
  const minutes = minutesOfDay(now);
  const items = dayItems(s, date, now);
  return { date, minutes, items, next: nextMove(items, minutes, !!activeSession(s)), state: dayState(s, date), week: week(s, date) };
}

export function review(s: Snapshot, start: DateKey, date: DateKey) {
  return buildReview({
    weekStart: start, today: date, workoutTarget: prefs(s).workoutDays.length, sessions: s.sessions, logs: s.mealLogs, plans: s.plans,
    favorites: s.favorites, checkIns: s.checkIns, moods: s.moods, days: s.days, moves: s.moves, mealById: mealById(s),
  });
}
/** True when last week's review asked for a lighter week. */
export const simplerWeek = (s: Snapshot, date: DateKey) => s.reviews.some((r) => r.weekStart === addDays(weekStart(date), -7) && r.simplifyNext);

export function coachFacts(s: Snapshot, now: Date): CoachFacts {
  const t = today(s, now);
  const meal = t.items.find((i) => (i.kind === 'meal') && (i.status === 'now' || i.status === 'later'));
  const p = prefs(s);
  return {
    name: profile(s).firstName, today: t.date, units: p.units, hideWeight: p.hideWeight, week: t.week, sessions: s.sessions, logs: s.mealLogs,
    moods: s.moods, days: s.days, activeDates: allActiveDates(s), weight: weight(s, t.date), gate: gate(s), gymToday: gymDay(s, t.date),
    nextGymDate: nextGymDay(t.date, (d) => gymDay(s, d)), template: template(s),
    nextMeal: meal ? { title: meal.title, name: meal.detail } : null, health: health(s),
    milestonesThisMonth: s.milestones.filter((m) => m.achievedOn?.startsWith(t.date.slice(0, 7))).filter((m) => !p.hideWeight || !m.kind.startsWith('weight')).map((m) => milestoneTitle(m, p.units)),
    mealById: mealById(s),
  };
}
export const topInsight = (s: Snapshot, now: Date) => insights(coachFacts(s, now))[0];
