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
import { autoEligible, handsOf, measureOf, usesWeight } from '../domain/library';
import { COLLECTIONS } from '../content/collections';
import type { SessionItem, SessionState } from '../domain/session';
import type { Exercise, ExerciseNote, GymMachine, MachineSettings, Meal, Movement, TemplateItem, WeeklyRhythm, WorkoutCollection, WorkoutSession } from '../domain/types';
import { buildStrengthForLife, countsToward, EMPTY_PLAN, isDeferred, learningExercises, MOVEMENTS, movementStatus, periodStart, practised, type MovementStatus, type Period, type Practice } from '../domain/movement';
import { summarizeWeight } from '../domain/weight';
import { isGymDay, moveOptions, nextTemplate, weekProgress } from '../domain/workoutSchedule';
import { dayCard, nextStrength, rhythmFromSchedule, rhythmWeek, type DayCard, type RhythmWeek, type WeekInput } from '../domain/rhythm';
import { during, restPeriods, restWords, wholeRestDates } from '../domain/rest';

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
let libCache: { rows: Snapshot['exercises']; list: Exercise[]; map: Map<string, Exercise> } | null = null;
function libIndex(s: Snapshot) {
  if (libCache?.rows !== s.exercises) {
    const list = [...EXERCISES, ...s.exercises];
    libCache = { rows: s.exercises, list, map: new Map(list.map((e) => [e.id, e])) };
  }
  return libCache;
}
export const library = (s: Snapshot): Exercise[] => libIndex(s).list;
export const exerciseById = (s: Snapshot, id: string) => libIndex(s).map.get(id);

// ── Exercise notes, favorites and collections ────────────────────────────
export const emptyNote = (exerciseId: string): ExerciseNote => ({
  exerciseId, favorite: false, saved: false, status: null, notes: '', rangeNote: '', comfort: null, demo: null, updatedAt: '',
});
export const noteFor = (s: Snapshot, exerciseId: string): ExerciseNote => s.exerciseNotes.find((n) => n.exerciseId === exerciseId) ?? emptyNote(exerciseId);
export const favoriteExercises = (s: Snapshot) => s.exerciseNotes.filter((n) => n.favorite).map((n) => n.exerciseId);
export const approvedExercises = (s: Snapshot) => s.exerciseNotes.filter((n) => n.status === 'approved').map((n) => n.exerciseId);
/** One place that knows everything that decides whether an exercise suits this person. */
export const check = (s: Snapshot, ex: Exercise) => checkExercise(ex, health(s), prefs(s).equipment, approvedExercises(s));
/** Swaps never bring back a movement the user has deferred. */
export const swapsFor = (s: Snapshot, ex: Exercise, exclude: string[] = []) => substitutes(ex, library(s), health(s), prefs(s).equipment, exclude, approvedExercises(s)).filter((e) => !isDeferred(e, movementPlan(s)));
export const movementPlan = (s: Snapshot) => prefs(s).movementPlan ?? EMPTY_PLAN;
/** The three Strength for Life workouts, built around this person's settings and deferred movements. */
export const strengthForLife = (s: Snapshot) => buildStrengthForLife(library(s), (e) => check(s, e).level !== 'blocked', movementPlan(s));
/** Exercises that practise a movement and suit the user's settings right now. */
export const suitableFor = (s: Snapshot, m: Movement) => library(s).filter((e) => countsToward(e).includes(m) && autoEligible(e) && check(s, e).level !== 'blocked');

export interface MovementRow { id: Movement; status: MovementStatus; practice: Practice | null }
/** The Movement Balance for a period: from completed exercises only, never from what was merely scheduled. */
export function movementBalance(s: Snapshot, period: Period, today: DateKey): MovementRow[] {
  const from = periodStart(period, today);
  const byId = (id: string) => exerciseById(s, id);
  const now = practised(s.results, byId, from, today);
  const before = new Set(practised(s.results, byId, '0000-01-01', addDays(from, -1)).keys());
  const next = template(s);
  const planned = new Set((next ? suitableItems(s, next.items) : []).flatMap((i) => { const e = byId(i.exerciseId); return e ? countsToward(e) : []; }));
  const input = { practisedNow: now, practisedBefore: before, planned, plan: movementPlan(s), learning: learningExercises(s.exerciseNotes, byId), suitable: (m: Movement) => suitableFor(s, m) };
  return MOVEMENTS.map((m) => ({ id: m.id, status: movementStatus(m.id, input), practice: now.get(m.id) ?? null }));
}

/** Built-in collections, each replaced by the user's edited copy when there is one, then the user's own. */
export function collections(s: Snapshot): WorkoutCollection[] {
  const own = new Map(s.collections.map((c) => [c.id, c]));
  return [...COLLECTIONS.map((c) => own.get(c.id) ?? c), ...s.collections.filter((c) => !COLLECTIONS.some((b) => b.id === c.id))];
}
export const collectionById = (s: Snapshot, id: string) => collections(s).find((c) => c.id === id);
export const isEdited = (s: Snapshot, id: string) => COLLECTIONS.some((c) => c.id === id) && s.collections.some((c) => c.id === id);
/** Whether a collection can be done with the kettlebells the user owns, and how many of its exercises their range sets aside. */
export function collectionFit(s: Snapshot, col: WorkoutCollection) {
  const bells = prefs(s).kettlebells.reduce((n, k) => n + k.count, 0);
  const exs = col.items.map((i) => exerciseById(s, i.exerciseId)).filter((e): e is Exercise => !!e);
  const needsTwo = exs.some((e) => e.equipment === 'Kettlebell' && handsOf(e) === 'two');
  const outside = exs.filter((e) => check(s, e).level === 'blocked').length;
  return { owned: bells > 0 && (!needsTwo || bells >= 2), needsTwo, outside };
}
export const gate = (s: Snapshot) => exerciseGate(health(s), activeHold([...s.holds]));
export function gymDay(s: Snapshot, date: DateKey): boolean {
  if (wholeRestDates(restPeriodsFor(s, addDays(date, -7), addDays(date, 7))).has(date)) return false;
  const r = rhythm(s);
  if (!r.enabled) return isGymDay(date, prefs(s).workoutDays, [...s.moves]);
  if (s.moves.some((m) => m.toDate === date)) return true;
  if (s.moves.some((m) => m.fromDate === date)) return false;
  const c = rhythmDay(s, date);
  return c.day.kind === 'strength' && c.status !== 'rest' && c.status !== 'deferred';
}
export const template = (s: Snapshot, date?: DateKey) => {
  // A rhythm day can name its workout. Otherwise the rotation carries on, so a moved day never skips one.
  const named = date && rhythm(s).enabled ? rhythmDay(s, date).day.activities.find((a) => a.type === 'strength' && a.templateId)?.templateId : null;
  const done = named && s.sessions.some((x) => x.date === date && x.templateId === named && x.status !== 'active');
  return (!done && s.templates.find((t) => t.id === named)) || nextTemplate([...s.templates], [...s.sessions]);
};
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
  const ex = exerciseById(s, t.exerciseId);
  const weighted = !ex || usesWeight(ex);
  return {
    exerciseId: t.exerciseId, machineId: weighted ? machineId : null, needsLoad: weighted, sets: settings?.approvedSets ?? t.sets, reps: settings?.approvedReps ?? t.reps,
    restSec: t.restSec, load: weighted ? plan?.load ?? null : null, unit: plan?.unit ?? (prefs(s).units === 'metric' ? 'kg' : 'lb'), confirmedLoad: weighted ? plan?.load ?? null : null,
    done: [], status: 'pending', feel: null, count: settings?.count ?? null, measure: ex ? measureOf(ex) : 'reps',
  };
}

/** Template exercises, minus deferred movements and anything ruled out, each ruled-out one replaced by a suitable swap when there is one. */
export function suitableItems(s: Snapshot, items: TemplateItem[]): TemplateItem[] {
  const out: TemplateItem[] = [];
  for (const item of items) {
    const ex = exerciseById(s, item.exerciseId);
    if (!ex || isDeferred(ex, movementPlan(s))) continue;
    if (check(s, ex).level !== 'blocked') { out.push(item); continue; }
    const taken = [...out, ...items].map((x) => x.exerciseId);
    const swap = swapsFor(s, ex, taken)[0];
    if (swap) out.push({ ...item, exerciseId: swap.id });
  }
  return out;
}

// ── Day ───────────────────────────────────────────────────────────────────
export const dayState = (s: Snapshot, date: DateKey) => s.days.find((d) => d.date === date) ?? emptyDay(date);

export function dayItems(s: Snapshot, date: DateKey, now: Date): DayItem[] {
  const today = toKey(now);
  return buildDay({
    date, now: date === today ? minutesOfDay(now) : null, prefs: { ...prefs(s), workoutTime: gymTime(s, date) }, gymDay: gymDay(s, date) && gate(s).mode !== 'hold',
    workoutName: gate(s).mode === 'open' ? template(s, date)?.focus ?? null : 'Log your visit',
    plans: s.plans, logs: s.mealLogs, checkIns: s.checkIns, sessions: s.sessions, day: dayState(s, date), mealById: mealById(s),
  });
}

export const allActiveDates = (s: Snapshot) => activeDates({ sessions: s.sessions, logs: s.mealLogs, checkIns: s.checkIns, weights: s.weights });
export const week = (s: Snapshot, today: DateKey) => weekProgress(today, prefs(s).weeklyTarget, [...s.sessions]);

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
    weekStart: start, today: date, workoutTarget: prefs(s).weeklyTarget, sessions: s.sessions, logs: s.mealLogs, plans: s.plans,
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

// ── My Weekly Rhythm and weekly rest ─────────────────────────────────────
/** The rhythm in use. Until it's switched on it mirrors the gym days, so everything reads the same either way. */
export function rhythm(s: Snapshot): WeeklyRhythm {
  const p = prefs(s);
  return p.rhythm.enabled && p.rhythm.days.length === 7 ? p.rhythm : { ...rhythmFromSchedule(p), activeTarget: p.rhythm.activeTarget };
}
export const restSettings = (s: Snapshot) => prefs(s).rest;
export const restPeriodsFor = (s: Snapshot, from: DateKey, to: DateKey) => restPeriods(prefs(s).rest, from, to);
export const restNow = (s: Snapshot, now: Date) => during(restPeriodsFor(s, toKey(now), toKey(now)), now);
export function weekInput(s: Snapshot, around: DateKey): WeekInput {
  return {
    rhythm: rhythm(s), overrides: s.rhythmOverrides, sessions: s.sessions, activities: s.activities,
    periods: restPeriodsFor(s, addDays(weekStart(around), -7), addDays(weekStart(around), 21)), restWord: restWords(prefs(s).rest).short,
  };
}
export const rhythmDay = (s: Snapshot, date: DateKey): DayCard => dayCard(date, weekInput(s, date));
export const thisWeek = (s: Snapshot, today: DateKey): RhythmWeek => rhythmWeek(today, prefs(s).weeklyTarget, weekInput(s, today));
export const nextStrengthDay = (s: Snapshot, today: DateKey, includeToday = false) => nextStrength(today, weekInput(s, today), includeToday);
/** The time a gym day starts: its own time when the rhythm sets one, or the usual gym time. */
export function gymTime(s: Snapshot, date: DateKey): number {
  const a = rhythm(s).enabled ? rhythmDay(s, date).day.activities.find((x) => x.type === 'strength' && x.time === 'specific' && x.start !== null) : null;
  return a?.start ?? prefs(s).workoutTime;
}
export const activitiesOn = (s: Snapshot, date: DateKey) => s.activities.filter((a) => a.date === date);
/** Anything logged on a date: a workout, a visit or an activity. */
export const movedOn = (s: Snapshot, date: DateKey) => s.sessions.some((x) => x.date === date && x.status !== 'active') || s.activities.some((a) => a.date === date);
/** Days a workout could move to: free of other workouts, and never inside a weekly rest or a rest day. */
export function moveTargets(s: Snapshot, from: DateKey): DateKey[] {
  const whole = wholeRestDates(restPeriodsFor(s, from, addDays(from, 14)));
  return moveOptions(from, prefs(s).workoutDays, [...s.moves], 7)
    .filter((d) => !whole.has(d) && !(rhythm(s).enabled && rhythmDay(s, d).day.kind === 'rest')).slice(0, 3);
}
