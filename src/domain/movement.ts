import { MOVEMENT_MAP, type MovementInfo } from '../content/movementMap';
import { addDays, weekStart, type DateKey } from './dates';
import { autoEligible, demandsOf, levelOf, patternOf } from './library';
import type { Exercise, ExerciseNote, ExerciseResult, Milestone, Movement, MovementCheck, MovementPlan, TemplateItem, WorkoutTemplate } from './types';

export type { MovementInfo, MovementRole } from '../content/movementMap';

// ── The seven movements ───────────────────────────────────────────────────
export interface MovementDef { id: Movement; label: string; what: string; why: string; examples: string[]; winPrompt: string }
export const MOVEMENTS: MovementDef[] = [
  { id: 'squat', label: 'Squat', what: 'Bending at the hips and knees to lower down and stand back up.', why: 'Getting out of chairs, sitting down with control and keeping your lower body independent.', examples: ['Getting out of a chair', 'Getting off the toilet', 'Getting out of a car'], winPrompt: 'Getting out of my chair feels easier' },
  { id: 'hinge', label: 'Hinge', what: 'Bending forward from the hips with a long back, then standing tall.', why: 'Picking things up safely, hip strength and the muscles along the back of the body.', examples: ['Picking up a laundry basket', 'Loading the dishwasher', 'Lifting a bag from the floor'], winPrompt: 'Picking up a laundry basket feels easier' },
  { id: 'lunge', label: 'Lunge', what: 'Working one leg at a time in a split stance or a step.', why: 'Climbing stairs, stepping over obstacles and steadiness on one leg.', examples: ['Climbing stairs', 'Stepping onto a kerb', 'Stepping over a dog or a toy'], winPrompt: 'Climbing stairs feels more comfortable' },
  { id: 'push', label: 'Push', what: 'Pressing away from your body, forward or overhead.', why: 'Pushing objects, getting up from supported positions and upper-body independence.', examples: ['Pushing up from an armchair', 'Opening a heavy door', 'Lifting something onto a shelf'], winPrompt: 'Getting up from a supported position feels easier' },
  { id: 'pull', label: 'Pull', what: 'Drawing something toward your body, or yourself toward something.', why: 'Pulling objects, upper-back strength and everyday reaching and lifting.', examples: ['Pulling open a heavy door', 'Moving a chair', 'Bringing a box toward you'], winPrompt: 'Moving everyday objects feels easier' },
  { id: 'rotation', label: 'Rotation', what: 'Turning your trunk with control, or holding steady when something tries to turn you.', why: 'Turning, reaching, transferring force and keeping your trunk steady.', examples: ['Looking behind you while driving', 'Reaching across a table', 'Carrying a bag on one side'], winPrompt: 'Turning and reaching feels more comfortable' },
  { id: 'gait', label: 'Gait and carries', what: 'Walking, and walking while carrying things.', why: 'Walking independently, carrying groceries and everyday mobility.', examples: ['Walking to the shop', 'Carrying groceries in', 'Walking without stopping for a break'], winPrompt: 'I can walk farther without needing a break' },
];
export const MOVEMENT_IDS = MOVEMENTS.map((m) => m.id);
export const movementDef = (id: Movement) => MOVEMENTS.find((m) => m.id === id)!;
export const isMovement = (x: unknown): x is Movement => MOVEMENT_IDS.includes(x as Movement);

// ── Classification ────────────────────────────────────────────────────────
/** Built-in exercises are classified by hand. Ones added by hand are classified from their pattern, cautiously. */
export function movementInfo(e: Exercise): MovementInfo {
  const known = MOVEMENT_MAP[e.id];
  if (known) return known;
  const p = patternOf(e);
  if (p === 'push' || p === 'pull' || p === 'hinge' || p === 'squat' || p === 'lunge' || p === 'rotation') return { movement: p, also: [], role: 'foundation', helps: [] };
  if (p === 'carry') return { movement: 'gait', also: [], role: 'foundation', helps: [] };
  if (p === 'mobility') return { movement: null, also: [], role: 'mobility', helps: [] };
  if (p === 'cardio') return { movement: null, also: [], role: 'conditioning', helps: [] };
  return { movement: null, also: [], role: 'supporting', helps: [] };
}
/** The movements doing this exercise counts as practising. Supporting, mobility and cardio work count toward none. */
export function countsToward(e: Exercise): Movement[] {
  const i = movementInfo(e);
  if (i.role === 'foundation' && i.movement) return [i.movement];
  if (i.role === 'combined') return i.also;
  return [];
}
/** Every movement the exercise relates to, practised or supported. */
export const relatedTo = (e: Exercise): Movement[] => { const i = movementInfo(e); return [...new Set([...(i.movement ? [i.movement] : []), ...i.also])]; };

const LEVEL = ['none', 'low', 'moderate', 'high'] as const;
const KNEE = ['Knees stay straight', 'A slight knee bend', 'Knees bend to about a right angle', 'A deep knee bend'] as const;
export interface Requirements { mobility: string; stability: string; range: string; accessibility: string[]; technique: string; equipment: string }
/** What an exercise asks of you, worded from its ratings. Descriptions, not judgements about your body. */
export function requirements(e: Exercise): Requirements {
  const d = demandsOf(e);
  const access = [e.seated ? 'Seated' : null, e.supported ? 'You can hold a support' : null, d.floor ? 'Gets down on the floor' : 'No floor work', d.kneeling ? 'Involves kneeling' : null, d.impact === 'high' ? 'High impact' : d.impact === 'low' ? 'Low impact' : 'No impact', d.ballistic ? 'Fast, ballistic movement' : null].filter((x): x is string => !!x);
  return {
    mobility: `Hips: ${LEVEL[d.hip]}. Back: ${LEVEL[d.back]}.`,
    stability: d.balance === 0 ? 'No balance needed' : e.supported ? `Balance: ${LEVEL[d.balance]}, with a support to hold` : `Balance: ${LEVEL[d.balance]}`,
    range: KNEE[d.knee],
    accessibility: access,
    technique: `${levelOf(e) === 'beginner' ? 'Beginner' : levelOf(e) === 'intermediate' ? 'Intermediate' : 'Advanced'}. Technique demand: ${LEVEL[d.technique]}.`,
    equipment: e.equipment === 'None' ? 'Nothing needed' : e.equipment,
  };
}

// ── What you've actually done ─────────────────────────────────────────────
export interface Practice { count: number; days: DateKey[]; exercises: string[] }
/**
 * Movements practised between two dates, from completed exercises only: a scheduled workout that didn't happen,
 * or an exercise that was skipped, counts for nothing.
 */
export function practised(results: readonly ExerciseResult[], byId: (id: string) => Exercise | undefined, from: DateKey, to: DateKey): Map<Movement, Practice> {
  const out = new Map<Movement, Practice>();
  for (const r of results) {
    if (r.skipped || r.completedSets <= 0 || r.date < from || r.date > to) continue;
    const ex = byId(r.exerciseId);
    if (!ex) continue;
    for (const m of countsToward(ex)) {
      const p = out.get(m) ?? { count: 0, days: [], exercises: [] };
      p.count += 1;
      if (!p.days.includes(r.date)) p.days.push(r.date);
      if (!p.exercises.includes(ex.id)) p.exercises.push(ex.id);
      out.set(m, p);
    }
  }
  return out;
}

export type Period = 'week' | '30d' | '90d';
export const PERIODS: { id: Period; label: string }[] = [{ id: 'week', label: 'This week' }, { id: '30d', label: 'Last 30 days' }, { id: '90d', label: 'Last 90 days' }];
export const periodStart = (p: Period, today: DateKey) => (p === 'week' ? weekStart(today) : addDays(today, p === '30d' ? -29 : -89));

// ── Status ────────────────────────────────────────────────────────────────
export type MovementStatus = 'practiced' | 'planned' | 'developing' | 'available' | 'deferred' | 'restricted';
export const STATUS: Record<MovementStatus, { label: string; detail: string }> = {
  practiced: { label: 'Practised', detail: 'You did it in this period.' },
  planned: { label: 'Planned', detail: 'It’s in your next workout.' },
  developing: { label: 'Developing', detail: 'You’ve started on it before, or you’re learning an exercise for it.' },
  available: { label: 'Available', detail: 'There are options that suit your settings whenever you’d like.' },
  deferred: { label: 'Deferred', detail: 'You’ve set it aside for now. It stays out of your workouts until you bring it back.' },
  restricted: { label: 'Restricted', detail: 'Your current settings rule out every option for now. That’s fine, and it’s never counted against you.' },
};
export interface StatusInput {
  practisedNow: Map<Movement, Practice>;
  /** Practised at any time before this period. */
  practisedBefore: Set<Movement>;
  planned: Set<Movement>;
  plan: MovementPlan;
  /** Exercises the user is learning or practising, from their notes. */
  learning: Exercise[];
  /** Exercises that count toward each movement and suit the user's settings right now. */
  suitable: (m: Movement) => Exercise[];
}
/** Deferred and restricted come first, so a movement the user can't or won't do is never shown as a gap. */
export function movementStatus(m: Movement, i: StatusInput): MovementStatus {
  if (i.plan.deferred.includes(m)) return 'deferred';
  if (i.practisedNow.has(m)) return 'practiced';
  if (!i.suitable(m).length) return 'restricted';
  if (i.planned.has(m)) return 'planned';
  if (i.practisedBefore.has(m) || i.learning.some((e) => countsToward(e).includes(m))) return 'developing';
  return 'available';
}
export const learningExercises = (notes: readonly ExerciseNote[], byId: (id: string) => Exercise | undefined) =>
  notes.filter((n) => n.status === 'learning' || n.status === 'practicing').map((n) => byId(n.exerciseId)).filter((e): e is Exercise => !!e);

export const EMPTY_PLAN: MovementPlan = { deferred: [], later: [], discuss: [] };
export const togglePlan = (plan: MovementPlan, key: keyof MovementPlan, m: Movement): MovementPlan =>
  ({ ...plan, [key]: plan[key].includes(m) ? plan[key].filter((x) => x !== m) : [...plan[key], m] });

// ── Strength for Life ─────────────────────────────────────────────────────
interface Slot { movement: Movement | null; options: string[]; sets: number; reps: number; restSec?: number }
interface Day { id: string; name: string; focus: string; slots: Slot[] }
const slot = (movement: Movement | null, options: string[], sets = 3, reps = 10, restSec = 90): Slot => ({ movement, options, sets, reps, restSec });
/**
 * Three full-body workouts. Between them the week covers all seven movements, without asking for all seven
 * every visit. Each slot lists options from most to least supported where that matters: machines, cables,
 * kettlebells, dumbbells and bodyweight are all first-class. About five exercises fit a one-hour visit with a warm-up.
 */
export const STRENGTH_FOR_LIFE: Day[] = [
  { id: 'tpl_a', name: 'Workout A', focus: 'Foundational Strength', slots: [
    slot('squat', ['leg-press', 'supported-sit-to-stand', 'raised-sit-to-stand', 'high-box-squat', 'kb-box-squat']),
    slot('push', ['chest-press', 'incline-push-up', 'wall-push-up', 'db-floor-press']),
    slot('hinge', ['kb-elevated-deadlift', 'supported-hip-hinge', 'glute-bridge', 'hip-hinge']),
    slot('pull', ['seated-row', 'supported-row', 'kb-supported-row', 'db-supported-row']),
    slot(null, ['leg-curl', 'hip-abduction', 'standing-calf-raise'], 2, 12, 75),
  ] },
  { id: 'tpl_b', name: 'Workout B', focus: 'Movement and Stability', slots: [
    slot('lunge', ['supported-split-stance', 'supported-weight-shift', 'low-step-up', 'supported-split-squat'], 2, 8),
    slot('pull', ['lat-pulldown', 'supported-row', 'seated-row', 'kb-supported-row']),
    slot('rotation', ['pallof-press', 'seated-pallof-press', 'seated-rotation'], 2, 8, 60),
    slot('push', ['shoulder-press', 'kb-seated-press', 'db-seated-press', 'incline-press', 'wall-push-up']),
    slot(null, ['hip-abduction', 'leg-extension', 'hip-adduction'], 2, 12, 75),
  ] },
  { id: 'tpl_c', name: 'Workout C', focus: 'Everyday Strength', slots: [
    slot('hinge', ['kb-deadlift', 'kb-elevated-deadlift', 'db-deadlift', 'supported-hip-hinge', 'glute-bridge']),
    slot('squat', ['raised-sit-to-stand', 'supported-sit-to-stand', 'high-box-squat', 'leg-press'], 2, 8),
    slot('push', ['incline-push-up', 'wall-push-up', 'chest-press', 'kb-floor-press']),
    slot('pull', ['kb-supported-row', 'db-supported-row', 'supported-row', 'seated-row']),
    slot('gait', ['kb-farmer-carry', 'kb-suitcase-carry', 'supported-walk', 'walk'], 2, 30, 60),
  ] },
];
/** Sensible amounts for timed work: carries in seconds, walks in minutes. */
const amount = (e: Exercise, s: Slot) => (e.measure === 'minutes' ? 5 : e.measure === 'seconds' ? Math.min(s.reps, 30) : s.reps);

/**
 * Builds the three workouts for this person. A slot whose movement is deferred is left out, and so is any
 * option `fits` rejects (the clinician's list, Train within my range, equipment). Advanced and ballistic
 * movements are never picked automatically. If nothing fits, the slot is simply left out: a workout never
 * needs a restricted movement just to complete the set.
 */
export function buildStrengthForLife(library: Exercise[], fits: (e: Exercise) => boolean, plan: MovementPlan): WorkoutTemplate[] {
  const byId = new Map(library.map((e) => [e.id, e]));
  return STRENGTH_FOR_LIFE.map((day, position) => {
    const items: TemplateItem[] = [];
    for (const s of day.slots) {
      if (s.movement && plan.deferred.includes(s.movement)) continue;
      const pick = s.options.map((id) => byId.get(id)).find((e): e is Exercise => !!e && autoEligible(e) && fits(e)
        && !items.some((x) => x.exerciseId === e.id) && !countsToward(e).some((m) => plan.deferred.includes(m)));
      if (pick) items.push({ exerciseId: pick.id, sets: s.sets, reps: amount(pick, s), restSec: s.restSec ?? 90 });
    }
    return { id: day.id, name: day.name, focus: day.focus, position, items };
  });
}
/** Template exercises whose movement the user has deferred are left out of the workout altogether. */
export const isDeferred = (e: Exercise, plan: MovementPlan) => countsToward(e).some((m) => plan.deferred.includes(m));

// ── Longevity progress ────────────────────────────────────────────────────
export interface MonthReflection { month: string; lines: string[]; empty: boolean }
const monthOf = (d: DateKey) => d.slice(0, 7);
const EASE_WORD = { harder: 'harder', same: 'about the same', easier: 'easier' } as const;
/**
 * A month in everyday capability, written only from what was logged: completed movements, wins and check-ins.
 * It never infers an improvement. When there's nothing to say, it says so.
 */
export function monthReflection(month: string, input: { results: readonly ExerciseResult[]; byId: (id: string) => Exercise | undefined; wins: readonly Milestone[]; checks: readonly MovementCheck[] }): MonthReflection {
  const from = `${month}-01` as DateKey;
  const to = `${month}-31` as DateKey;
  const done = practised(input.results, input.byId, from, to);
  const wins = input.wins.filter((w) => w.kind === 'personal' && w.achievedOn && monthOf(w.achievedOn) === month);
  const checks = [...input.checks].sort((a, b) => a.date.localeCompare(b.date));
  const lines: string[] = [];
  if (done.size) {
    const list = MOVEMENTS.filter((m) => done.has(m.id)).map((m) => `${m.label.toLowerCase()} (${done.get(m.id)!.days.length} ${done.get(m.id)!.days.length === 1 ? 'day' : 'days'})`);
    lines.push(`You practised ${done.size} of the 7 movements: ${list.join(', ')}.`);
  }
  for (const m of MOVEMENTS) {
    const now = checks.filter((c) => c.movement === m.id && monthOf(c.date) === month && c.ease);
    const latest = now[now.length - 1];
    if (!latest) continue;
    const before = checks.filter((c) => c.movement === m.id && c.date < latest.date && monthOf(c.date) < month && c.ease).pop();
    lines.push(before ? `${m.label}: you said it felt ${EASE_WORD[latest.ease!]} this month, and ${EASE_WORD[before.ease!]} when you last checked before that.` : `${m.label}: you said it felt ${EASE_WORD[latest.ease!]}.`);
  }
  if (wins.length) lines.push(`You logged ${wins.length} ${wins.length === 1 ? 'win' : 'wins'}${wins.some((w) => w.movement) ? `, including ${[...new Set(wins.filter((w) => w.movement).map((w) => movementDef(w.movement!).label.toLowerCase()))].join(' and ')}` : ''}.`);
  return { month, lines, empty: lines.length === 0 };
}

/** For the library filter: exercises by the movement they practise, or support. */
export const inMovement = (e: Exercise, m: Movement) => relatedTo(e).includes(m);
export const isSupporting = (e: Exercise) => movementInfo(e).role === 'supporting';
