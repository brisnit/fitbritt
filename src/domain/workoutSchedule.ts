import { addDays, weekDays, weekStart, weekday, type DateKey } from './dates';
import type { WorkoutMove, WorkoutSession, WorkoutTemplate } from './types';

/** A gym visit counts whatever its length. Someone who stopped for a symptom still showed up. */
export const countsAsVisit = (s: WorkoutSession) => s.status !== 'active';

export const WORKOUT_KINDS = ['Gym visit', 'Strength', 'Cardio', 'Swim', 'Class', 'Physical therapy', 'Walk'];
export const MAX_MINUTES = 240;

/** Probably the same workout entered twice: same day and same kind. A guided workout is also a gym visit. */
export function looksLikeSame(a: Pick<WorkoutSession, 'date' | 'name' | 'mode'>, b: Pick<WorkoutSession, 'date' | 'name' | 'mode'>): boolean {
  const kind = (x: typeof a) => (x.mode !== 'visit' || x.name === 'Gym visit' || x.name === 'Strength' ? 'gym' : x.name);
  return a.date === b.date && kind(a) === kind(b);
}

export function isGymDay(date: DateKey, workoutDays: number[], moves: WorkoutMove[]): boolean {
  if (moves.some((m) => m.toDate === date)) return true;
  return workoutDays.includes(weekday(date)) && !moves.some((m) => m.fromDate === date);
}

/** The template after the last one used. A missed day never adds a second workout. */
export function nextTemplate(templates: WorkoutTemplate[], sessions: WorkoutSession[]): WorkoutTemplate | null {
  const ordered = [...templates].sort((a, b) => a.position - b.position);
  const last = [...sessions].filter((s) => s.templateId && s.status !== 'active')
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  const index = ordered.findIndex((t) => t.id === last?.templateId);
  return ordered[(index + 1) % (ordered.length || 1)] ?? null;
}

export interface WeekProgress { target: number; visits: number; days: DateKey[] }
export function weekProgress(today: DateKey, target: number, sessions: WorkoutSession[]): WeekProgress {
  const days = weekDays(weekStart(today));
  const dates = new Set(sessions.filter((s) => countsAsVisit(s) && s.date >= days[0] && s.date <= days[6]).map((s) => s.date));
  return { target, visits: dates.size, days: [...dates].sort() };
}

/** Free days in the next week to move a workout to, skipping days that already have one. */
export function moveOptions(from: DateKey, workoutDays: number[], moves: WorkoutMove[], count = 3): DateKey[] {
  return Array.from({ length: 7 }, (_, i) => addDays(from, i + 1)).filter((d) => !isGymDay(d, workoutDays, moves)).slice(0, count);
}
