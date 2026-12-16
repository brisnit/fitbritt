import { addDays, daysBetween, type DateKey } from './dates';
import type { WeightEntry } from './types';

export interface DayPoint { date: DateKey; kg: number }

/** One recorded value per day: the latest weigh-in. Days without a weigh-in are simply absent. */
export function dailyPoints(entries: WeightEntry[]): DayPoint[] {
  const byDay = new Map<DateKey, WeightEntry>();
  for (const e of entries) {
    const seen = byDay.get(e.date);
    if (!seen || e.loggedAt >= seen.loggedAt) byDay.set(e.date, e);
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)).map(({ date, kg }) => ({ date, kg }));
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Average of the real weigh-ins in the seven days ending on `end`, or null when there are none. */
export function averageEnding(points: DayPoint[], end: DateKey, span = 7): number | null {
  const start = addDays(end, 1 - span);
  const inWindow = points.filter((p) => p.date >= start && p.date <= end);
  return inWindow.length ? mean(inWindow.map((p) => p.kg)) : null;
}

/** Rolling average, plotted only on days that have an actual measurement. */
export const rollingAverage = (points: DayPoint[], span = 7): DayPoint[] =>
  points.map((p) => ({ date: p.date, kg: averageEnding(points, p.date, span)! }));

/** Change between this week's average and the average `days` earlier. Null until both exist. */
export function trend(points: DayPoint[], today: DateKey, days: number): number | null {
  const now = averageEnding(points, today);
  const before = averageEnding(points, addDays(today, -days));
  return now === null || before === null ? null : now - before;
}

export const RANGES = [
  { id: '7d', label: '7D', days: 7 }, { id: '30d', label: '30D', days: 30 }, { id: '90d', label: '90D', days: 90 },
  { id: '6m', label: '6M', days: 182 }, { id: '1y', label: '1Y', days: 365 }, { id: 'all', label: 'All', days: null },
] as const;
export type RangeId = (typeof RANGES)[number]['id'];

export function inRange(points: DayPoint[], range: RangeId, today: DateKey): DayPoint[] {
  const days = RANGES.find((r) => r.id === range)!.days;
  return days === null ? points : points.filter((p) => daysBetween(p.date, today) < days && p.date <= today);
}

export interface WeightSummary {
  current: DayPoint | null; startingKg: number | null; goalKg: number | null; changeKg: number | null;
  average7: number | null; weekly: number | null; monthly: number | null;
  /** 0 to 1 of the way from start to goal. */
  progress: number | null;
}

export function summarizeWeight(entries: WeightEntry[], startingKg: number | null, goalKg: number | null, today: DateKey): WeightSummary {
  const points = dailyPoints(entries);
  const current = points.at(-1) ?? null;
  const start = startingKg ?? points[0]?.kg ?? null;
  const span = start !== null && goalKg !== null ? start - goalKg : 0;
  return {
    current, startingKg: start, goalKg,
    changeKg: current && start !== null ? current.kg - start : null,
    // Ends on the latest weigh-in, so it always matches the end of the chart's line.
    average7: current ? averageEnding(points, current.date) : null,
    weekly: trend(points, today, 7),
    monthly: trend(points, today, 30),
    progress: current && start !== null && span !== 0 ? Math.min(1, Math.max(0, (start - current.kg) / span)) : null,
  };
}
