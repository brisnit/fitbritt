import { addDays, formatTime, weekDays, weekStart, weekday, WEEKDAYS, type DateKey } from './dates';
import { wholeRestDates, type RestPeriod } from './rest';
import type {
  ActivityLog, ActivityType, DayKind, OverrideStatus, ActivityPlace, PlannedActivity, RhythmDay, RhythmOverride, TimeMode, UserPreferences, WeeklyRhythm, WorkoutSession,
} from './types';
import { countsAsVisit } from './workoutSchedule';

/**
 * My Weekly Rhythm: what each day of the week usually holds, with room to change one day without touching the rest.
 * The three strength days stay the foundation. Choosing more active days never makes any workout harder.
 */

export interface ActivityDef { type: ActivityType; label: string; strength: boolean; place: ActivityPlace }
export const ACTIVITIES: ActivityDef[] = [
  { type: 'strength', label: 'Strength training', strength: true, place: 'gym' },
  { type: 'kettlebell', label: 'Kettlebell workout', strength: true, place: 'home' },
  { type: 'walk', label: 'Walking', strength: false, place: 'anywhere' },
  { type: 'outdoor-walk', label: 'Outdoor walking', strength: false, place: 'outdoors' },
  { type: 'treadmill', label: 'Treadmill', strength: false, place: 'gym' },
  { type: 'peloton', label: 'Peloton', strength: false, place: 'home' },
  { type: 'cycling', label: 'Stationary cycling', strength: false, place: 'gym' },
  { type: 'swim', label: 'Swimming', strength: false, place: 'pool' },
  { type: 'mobility', label: 'Mobility', strength: false, place: 'anywhere' },
  { type: 'stretching', label: 'Stretching', strength: false, place: 'anywhere' },
  { type: 'pt', label: 'Physical therapy', strength: false, place: 'anywhere' },
  { type: 'recovery', label: 'Active recovery', strength: false, place: 'anywhere' },
  { type: 'custom', label: 'Something else', strength: false, place: 'anywhere' },
];
export const activityDef = (t: ActivityType) => ACTIVITIES.find((a) => a.type === t) ?? ACTIVITIES[ACTIVITIES.length - 1];
export const isActivityType = (t: unknown): t is ActivityType => ACTIVITIES.some((a) => a.type === t);

export const PLACES: { id: ActivityPlace; label: string }[] = [
  { id: 'gym', label: 'Gym' }, { id: 'home', label: 'Home' }, { id: 'outdoors', label: 'Outdoors' }, { id: 'pool', label: 'Pool' }, { id: 'anywhere', label: 'Anywhere' },
];
export const DAY_KINDS: { id: DayKind; label: string }[] = [
  { id: 'strength', label: 'Strength' }, { id: 'active', label: 'Active' }, { id: 'flexible', label: 'Flexible' }, { id: 'rest', label: 'Rest' },
];
export const TIME_MODES: { id: TimeMode; label: string }[] = [
  { id: 'anytime', label: 'Anytime' }, { id: 'morning', label: 'Morning' }, { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' }, { id: 'specific', label: 'Specific time' }, { id: 'window', label: 'Time window' },
];
export const DURATIONS = [5, 10, 15, 20, 30, 45, 60];

let seq = 0;
export const activity = (a: Partial<PlannedActivity> & Pick<PlannedActivity, 'type' | 'title'>): PlannedActivity => ({
  id: a.id ?? `act${++seq}`, time: 'anytime', start: null, end: null, minutes: null, places: ['anywhere'], templateId: null,
  remind: true, alternative: null, optional: false, ...a,
});
const day = (kind: DayKind, label: string, activities: PlannedActivity[] = []): RhythmDay => ({ kind, label, activities });

/** The preset from the brief. Strength days follow the three Strength for Life workouts when they exist. */
export function sixDayPreset(templates: { id: string; focus: string }[] = []): RhythmDay[] {
  const focus = (id: string, fallback: string) => templates.find((t) => t.id === id)?.focus ?? fallback;
  const strength = (id: string, name: string, letter: string) => day('strength', `Strength for Life ${letter}`, [activity({
    id: `preset-${letter}`, type: 'strength', title: focus(id, name), time: 'specific', start: 6 * 60, minutes: 60, places: ['gym'],
    templateId: templates.some((t) => t.id === id) ? id : null, alternative: 'A shorter 25-minute version',
  })]);
  const flexible = (label: string, places: ActivityPlace[], id: string) => day('flexible', label, [activity({ id, type: 'choose', title: label, places, alternative: 'Rest, if that’s what today needs' })]);
  return [
    flexible('Flexible movement day', ['anywhere'], 'preset-sun'),
    strength('tpl_a', 'Foundational Strength', 'A'),
    flexible('Active recovery, walking, Peloton or mobility', ['home', 'outdoors', 'gym'], 'preset-tue'),
    strength('tpl_b', 'Movement and Stability', 'B'),
    flexible('Walking, Peloton, mobility or active recovery', ['anywhere'], 'preset-thu'),
    strength('tpl_c', 'Everyday Strength', 'C'),
    day('rest', 'Intentional rest day'),
  ];
}

/** Before the rhythm is turned on, it mirrors the gym days and time already set. Nothing changes until it's chosen. */
export function rhythmFromSchedule(p: Pick<UserPreferences, 'workoutDays' | 'workoutTime' | 'weeklyTarget'>): WeeklyRhythm {
  return {
    enabled: false, preset: null, activeTarget: Math.min(7, Math.max(p.weeklyTarget, p.workoutDays.length)),
    days: WEEKDAYS.map((_, i) => (p.workoutDays.includes(i)
      ? day('strength', 'Strength', [activity({ id: `gym-${i}`, type: 'strength', title: 'Strength', time: 'specific', start: p.workoutTime, minutes: 60, places: ['gym'] })])
      : day('flexible', 'Flexible', [activity({ id: `flex-${i}`, type: 'choose', title: 'Whatever fits', optional: true })]))),
  };
}

/** Keeps the older gym-days settings in step, so everything that reads them still agrees. */
export function scheduleFromRhythm(r: WeeklyRhythm): Pick<UserPreferences, 'workoutDays'> & { workoutTime?: number } {
  const workoutDays = r.days.map((d, i) => (d.kind === 'strength' ? i : -1)).filter((i) => i >= 0);
  const first = r.days.flatMap((d) => (d.kind === 'strength' ? d.activities : [])).find((a) => a.time === 'specific' && a.start !== null);
  return first ? { workoutDays, workoutTime: first.start! } : { workoutDays };
}

export interface DayPlan { date: DateKey; day: RhythmDay; usual: RhythmDay; override: RhythmOverride | null }
export function dayPlan(r: WeeklyRhythm, overrides: readonly RhythmOverride[], date: DateKey): DayPlan {
  const usual = r.days[weekday(date)] ?? day('flexible', 'Flexible');
  const override = overrides.find((o) => o.date === date) ?? null;
  return { date, usual, override, day: override ? override.day : usual };
}

// ── What happened ─────────────────────────────────────────────────────────
/** Guided workouts happen at the gym, and so do these logged kinds. A walk or a swim might not, so they don't count. */
const GYM_KINDS = ['Gym visit', 'Strength', 'Cardio', 'Class'];
export const atGym = (s: WorkoutSession) => countsAsVisit(s) && (s.mode !== 'visit' || GYM_KINDS.includes(s.name));
/** A guided workout, or a logged strength visit. Walking, swimming and the rest never count as strength. */
export const isStrengthSession = (s: WorkoutSession) => countsAsVisit(s) && (s.mode !== 'visit' || s.name === 'Strength');
export const isStrengthActivity = (a: ActivityLog) => activityDef(a.type).strength;

export type DayStatus = 'completed' | 'planned' | 'flexible' | 'rescheduled' | 'rest' | 'shabbat' | 'deferred';
export const DAY_STATUS: Record<DayStatus, string> = {
  completed: 'Completed', planned: 'Planned', flexible: 'Flexible', rescheduled: 'Rescheduled', rest: 'Intentional rest', shabbat: 'Shabbat', deferred: 'Deferred',
};
const FROM_OVERRIDE: Record<OverrideStatus, DayStatus> = { rescheduled: 'rescheduled', chosen: 'planned', rest: 'rest', deferred: 'deferred' };

export interface DayCard extends DayPlan { status: DayStatus; done: string[]; restDay: boolean }
export interface WeekInput {
  rhythm: WeeklyRhythm; overrides: readonly RhythmOverride[]; sessions: readonly WorkoutSession[]; activities: readonly ActivityLog[];
  periods: RestPeriod[]; restWord: string;
}

/** What got done on a date, in plain words. Several things on one date are one active day, each kept. */
export function doneOn(date: DateKey, i: Pick<WeekInput, 'sessions' | 'activities'>): string[] {
  return [
    ...i.sessions.filter((s) => s.date === date && countsAsVisit(s)).map((s) => s.name),
    ...i.activities.filter((a) => a.date === date).map((a) => a.title || activityDef(a.type).label),
  ];
}

export function dayCard(date: DateKey, i: WeekInput): DayCard {
  const plan = dayPlan(i.rhythm, i.overrides, date);
  const done = doneOn(date, i);
  const whole = wholeRestDates(i.periods).has(date);
  const status: DayStatus = done.length ? 'completed'
    : whole ? (i.restWord === 'Shabbat' ? 'shabbat' : 'rest')
      : plan.override ? FROM_OVERRIDE[plan.override.status]
        : plan.day.kind === 'rest' ? 'rest' : plan.day.kind === 'flexible' ? 'flexible' : 'planned';
  return { ...plan, status, done, restDay: whole || status === 'rest' || (plan.day.kind === 'rest' && !done.length) };
}

export interface RhythmWeek {
  start: DateKey; cards: DayCard[];
  activeDays: number; activeTarget: number;
  strength: number; strengthTarget: number;
  gymVisits: number;
  /** Days of intentional rest, scheduled or chosen. Never counted against anything. */
  restDays: DateKey[];
  rest: RestPeriod | null;
}

/**
 * The week in four separate numbers. An active day is any date with something logged, however many things.
 * A rest day taken lowers the active-day goal for that week, so rest is never a shortfall.
 */
export function rhythmWeek(today: DateKey, strengthTarget: number, i: WeekInput): RhythmWeek {
  const start = weekStart(today);
  const days = weekDays(start);
  const cards = days.map((d) => dayCard(d, i));
  const inWeek = (d: DateKey) => d >= days[0] && d <= days[6];
  const active = new Set([...i.sessions.filter((s) => countsAsVisit(s) && inWeek(s.date)).map((s) => s.date), ...i.activities.filter((a) => inWeek(a.date)).map((a) => a.date)]);
  const strength = i.sessions.filter((s) => inWeek(s.date) && isStrengthSession(s)).length + i.activities.filter((a) => inWeek(a.date) && isStrengthActivity(a)).length;
  const gym = new Set([
    ...i.sessions.filter((s) => inWeek(s.date) && atGym(s)).map((s) => s.date),
    ...i.activities.filter((a) => inWeek(a.date) && a.place === 'gym').map((a) => a.date),
  ]);
  const restDays = cards.filter((c) => c.restDay && !c.done.length).map((c) => c.date);
  const available = 7 - restDays.length;
  const rest = i.periods.find((p) => p.startDate >= days[0] && p.startDate <= days[6]) ?? null;
  return {
    start, cards, activeDays: active.size, activeTarget: Math.max(0, Math.min(i.rhythm.activeTarget, available)),
    strength, strengthTarget, gymVisits: gym.size, restDays, rest,
  };
}

/** The next strength day from tomorrow on, never inside rest. A missed one is never doubled up. */
export function nextStrength(today: DateKey, i: WeekInput, includeToday = false): DayCard | null {
  const whole = wholeRestDates(i.periods);
  for (let n = includeToday ? 0 : 1; n <= 14; n++) {
    const c = dayCard(addDays(today, n), i);
    if (c.day.kind === 'strength' && (c.status === 'planned' || c.status === 'rescheduled') && !whole.has(c.date)) return c;
  }
  return null;
}

// ── Words ────────────────────────────────────────────────────────────────
const PART_TIMES: Record<'morning' | 'afternoon' | 'evening', [number, number]> = { morning: [6 * 60, 12 * 60], afternoon: [12 * 60, 17 * 60], evening: [17 * 60, 21 * 60] };
export function timeText(a: PlannedActivity): string {
  if (a.time === 'specific' && a.start !== null) return formatTime(a.start);
  if (a.time === 'window' && a.start !== null && a.end !== null) return `${formatTime(a.start)} to ${formatTime(a.end)}`;
  return TIME_MODES.find((m) => m.id === a.time)?.label ?? 'Anytime';
}
export const placeText = (places: ActivityPlace[]) => (places.length ? places.map((p) => PLACES.find((x) => x.id === p)?.label ?? p).join(', ') : 'Anywhere');
export function durationText(m: number | null) { return m === null ? '' : m >= 60 && m % 60 === 0 ? `${m / 60} hr` : `${m} min`; }

/** When to give the heads-up for an activity, or null if it's whenever. */
export function reminderMinutes(a: PlannedActivity, p: Pick<UserPreferences, 'wakeTime'>): number | null {
  if (!a.remind) return null;
  if ((a.time === 'specific' || a.time === 'window') && a.start !== null) return a.start - (a.type === 'strength' ? 45 : 15);
  if (a.time === 'morning' || a.time === 'afternoon' || a.time === 'evening') return Math.max(PART_TIMES[a.time][0], p.wakeTime + 30);
  return null;
}

// ── Flexible days ────────────────────────────────────────────────────────
export interface FlexChoice { id: string; label: string; type: ActivityType | null; place: ActivityPlace }
export const FLEX_CHOICES: FlexChoice[] = [
  { id: 'walk', label: 'Take a walk', type: 'walk', place: 'outdoors' },
  { id: 'peloton', label: 'Ride the Peloton', type: 'peloton', place: 'home' },
  { id: 'mobility', label: 'Mobility session', type: 'mobility', place: 'home' },
  { id: 'home', label: 'Home workout', type: 'kettlebell', place: 'home' },
  { id: 'gym', label: 'Go to the gym', type: 'strength', place: 'gym' },
  { id: 'other', label: 'Something else', type: 'custom', place: 'anywhere' },
  { id: 'rest', label: 'Rest today', type: null, place: 'anywhere' },
];

/** The day after a choice on a flexible day. Rest is a choice too, and a whole one. */
export function chosenDay(usual: RhythmDay, choice: FlexChoice, minutes: number | null, time: Pick<PlannedActivity, 'time' | 'start' | 'end'>, title?: string): { day: RhythmDay; status: OverrideStatus } {
  if (!choice.type) return { day: { kind: 'rest', label: 'Resting today', activities: [] }, status: 'rest' };
  return {
    status: 'chosen',
    day: { kind: usual.kind === 'rest' ? 'active' : usual.kind, label: usual.label, activities: [activity({ id: `chosen-${choice.id}`, type: choice.type, title: title?.trim() || choice.label, minutes, places: [choice.place], ...time })] },
  };
}

export const SIX_DAY_TAGLINE = ['Six days of movement.', 'One intentional day of rest.', 'Strength for life.'];
export const dayName = (date: DateKey) => WEEKDAYS[weekday(date)];
