import { addDays, daysBetween, weekStart, type DateKey } from './dates';
import { formatNumber, formatWeight, fromDisplayWeight, lbToKg, MIN_KG, round1, toDisplayWeight } from './units';
import { dailyPoints } from './weight';
import type { DayState, Milestone, Units, WeightEntry, WorkoutSession } from './types';
import { countsAsVisit } from './workoutSchedule';

/** The one chosen during setup. Its fixed id keeps it in focus until it's reached. */
export const FIRST_TARGET_ID = 'first-target';

const base = (id: string, kind: Milestone['kind'], title: string, targetKg: number | null = null): Milestone =>
  ({ id, kind, title, targetKg, achievedOn: null, celebrated: false, userDefined: false, movement: null });

export const BUILT_IN_MILESTONES: Milestone[] = [
  base('visits-1', 'workouts', 'First workout'),
  base('week-1', 'week', 'First full week'),
  base('loss-5', 'weight-loss', 'First 5 lb', lbToKg(5)),
  base('loss-10', 'weight-loss', 'First 10 lb', lbToKg(10)),
  base('visits-10', 'workouts', '10 workouts'),
  base('month-1', 'month', 'First month of consistency'),
  base('return-1', 'return', 'Came back after a hard stretch'),
  base('loss-25', 'weight-loss', 'First 25 lb', lbToKg(25)),
  base('visits-25', 'workouts', '25 workouts'),
  base('loss-50', 'weight-loss', 'First 50 lb', lbToKg(50)),
  base('visits-50', 'workouts', '50 workouts'),
  base('visits-100', 'workouts', '100 workouts'),
];

export interface MilestoneFacts {
  today: DateKey; startingKg: number | null; weights: readonly WeightEntry[]; sessions: readonly WorkoutSession[];
  weeklyTarget: number; activeDates: DateKey[];
  /** The day setup was finished. Workouts logged from before it don't make a gap to come back from. */
  since?: DateKey | null; days: readonly DayState[];
}

/** A milestone stays earned. Later weight changes never take it away. */
export function newlyAchieved(milestones: readonly Milestone[], f: MilestoneFacts): Milestone[] {
  const points = dailyPoints([...f.weights]);
  const visits = [...new Set(f.sessions.filter(countsAsVisit).map((s) => s.date))].sort();
  const perWeek = new Map<DateKey, number>();
  for (const d of visits) perWeek.set(weekStart(d), (perWeek.get(weekStart(d)) ?? 0) + 1);
  const fullWeeks = [...perWeek].filter(([, n]) => f.weeklyTarget > 0 && n >= f.weeklyTarget).map(([w]) => w).sort();
  const active = [...new Set(f.activeDates)].filter((d) => d <= f.today).sort();

  const achievedOn = (m: Milestone): DateKey | null => {
    switch (m.kind) {
      case 'workouts': return visits[Number(m.id.split('-')[1]) - 1] ?? null;
      case 'week': return fullWeeks[0] ? visits.filter((d) => weekStart(d) === fullWeeks[0])[f.weeklyTarget - 1] : null;
      case 'month': {
        // Four weeks in a row with at least one visit. Not a perfect month, a consistent one.
        const weeks = [...perWeek.keys()].sort();
        const at = weeks.findIndex((w, i) => i >= 3 && weeks[i - 3] === addDays(w, -21));
        return at < 0 ? null : visits.find((d) => weekStart(d) === weeks[at])!;
      }
      case 'return': {
        const using = active.filter((d) => !f.since || d >= f.since);
        const gap = using.findIndex((d, i) => i > 0 && daysBetween(using[i - 1], d) >= 4);
        const rough = f.days.filter((d) => d.rough).map((d) => d.date).sort()[0];
        const after = rough ? active.find((d) => d > rough) : undefined;
        return [gap > 0 ? using[gap] : undefined, after].filter((d): d is string => !!d).sort()[0] ?? null;
      }
      case 'weight-loss':
        return f.startingKg === null ? null : points.find((p) => f.startingKg! - p.kg >= m.targetKg! - 0.02)?.date ?? null;
      case 'weight-target': {
        if (f.startingKg === null || m.targetKg === null) return null;
        // The first target is always a loss, even when today's weight is above the starting one.
        const down = m.id === FIRST_TARGET_ID || m.targetKg <= f.startingKg;
        return points.find((p) => (down ? p.kg <= m.targetKg! + 0.02 : p.kg >= m.targetKg! - 0.02))?.date ?? null;
      }
      case 'personal': return null;
    }
  };
  return milestones.filter((m) => !m.achievedOn).map((m) => ({ ...m, achievedOn: achievedOn(m) })).filter((m) => m.achievedOn);
}

/** Amounts to lose, in the person's own unit. The metric set is close in size, but in whole kilos. */
export const LOSS_PRESETS: Record<Units, readonly number[]> = { imperial: [5, 10, 15, 20, 25], metric: [2, 5, 7, 10, 12] };
export type LossChoice = number | 'custom' | null;

export type LossPlan =
  | { status: 'none' }
  | { status: 'needs-weight' }
  | { status: 'invalid'; message: string }
  | { status: 'ready'; amount: number; target: number; targetKg: number; towardGoal: boolean };

/**
 * Turns "how much first?" into a weight to reach. An amount to lose has its own rules, separate from a body weight,
 * so 20 is fine here. Amount and target are in the person's unit. The target is also given in kilograms, for storage.
 */
export function planLoss(choice: LossChoice, custom: string, currentKg: number | null, goalKg: number | null, u: Units, unit: string): LossPlan {
  if (choice === null) return { status: 'none' };
  const amount = choice === 'custom' ? Number(custom.replace(',', '.').trim() || NaN) : choice;
  if (!Number.isFinite(amount) || amount < 1) return { status: 'invalid', message: 'Enter how much you’d like to lose, like 20.' };
  if (currentKg === null) return { status: 'needs-weight' };
  const current = toDisplayWeight(currentKg, u);
  // More than half is almost always a target weight typed by mistake.
  if (amount > current / 2 || fromDisplayWeight(current - amount, u) < MIN_KG) return { status: 'invalid', message: 'Enter how much to lose, not the weight you want to reach.' };
  const target = round1(current - amount);
  const goal = goalKg === null ? null : toDisplayWeight(goalKg, u);
  const losing = goal === null || goal < current;
  if (goal !== null && losing && target < goal) {
    return { status: 'invalid', message: `That goes past your long-term goal of ${formatNumber(goal)} ${unit}. Choose ${formatNumber(round1(current - goal))} ${unit} or less.` };
  }
  return { status: 'ready', amount, target, targetKg: fromDisplayWeight(target, u), towardGoal: losing };
}

export interface NextGoal { milestone: Milestone; remainingKg: number; targetKg: number }
/** The first milestone chosen in setup, then the nearest weight milestone still ahead, so the focus is never only the far-off goal. */
export function nextWeightGoal(milestones: readonly Milestone[], startingKg: number | null, currentKg: number | null): NextGoal | null {
  if (startingKg === null || currentKg === null) return null;
  return milestones
    .filter((m) => !m.achievedOn && m.targetKg !== null && m.kind.startsWith('weight'))
    .map((m) => ({ milestone: m, targetKg: m.kind === 'weight-loss' ? startingKg - m.targetKg! : m.targetKg! }))
    .map((g) => ({ ...g, remainingKg: currentKg - g.targetKg }))
    .filter((g) => g.remainingKg > 0)
    .sort((a, b) => Number(b.milestone.id === FIRST_TARGET_ID) - Number(a.milestone.id === FIRST_TARGET_ID) || a.remainingKg - b.remainingKg)[0] ?? null;
}

export const milestoneTitle = (m: Milestone, u: Units): string =>
  (m.kind === 'weight-loss' && u === 'metric' ? `First ${formatWeight(m.targetKg!, u)}` : m.kind === 'weight-target' && !m.title ? `Reach ${formatWeight(m.targetKg!, u)}` : m.title);

