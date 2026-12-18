import type { Feel, LoadUnit, TemplateItem } from './types';

/**
 * The workout in progress. Every change goes through `reduce` and is saved right away.
 * Timers are stored as end times, so a restored session is right no matter how long the app was closed.
 */
export interface DoneSet { reps: number; load: number | null; at: number }
export interface SessionItem {
  exerciseId: string; machineId: string | null; needsLoad: boolean;
  sets: number; reps: number; restSec: number;
  load: number | null; unit: LoadUnit;
  /** Highest load the user has confirmed for this machine. Going above it needs a yes. */
  confirmedLoad: number | null;
  done: DoneSet[]; status: 'pending' | 'done' | 'skipped'; feel: Feel | null;
  /** Free weights held at once. The load is always the weight of one. Missing in workouts saved before this. */
  count?: number | null;
  /** What the reps number counts. Missing means reps. */
  measure?: 'reps' | 'seconds' | 'minutes';
}
export interface SessionState {
  phase: 'warmup' | 'lift' | 'feedback' | 'cooldown';
  index: number; items: SessionItem[]; startedAt: number;
  warmupMinutes: number; warmupEndsAt: number | null; restEndsAt: number | null;
}

export type SessionEvent =
  | { type: 'start-warmup'; now: number }
  | { type: 'finish-warmup' }
  | { type: 'complete-set'; now: number; reps?: number }
  | { type: 'undo-set' }
  | { type: 'set-load'; load: number; confirmed?: boolean }
  | { type: 'set-reps'; reps: number }
  | { type: 'use-machine'; machineId: string; load: number | null; unit: LoadUnit; sets?: number; reps?: number; count?: number | null }
  | { type: 'swap'; item: SessionItem }
  | { type: 'skip' }
  | { type: 'finish-early' }
  | { type: 'feedback'; feel: Feel }
  | { type: 'go-to'; index: number }
  | { type: 'adjust-rest'; seconds: number; now: number }
  | { type: 'set-rest-length'; seconds: number }
  | { type: 'end-rest' };

export class NeedsConfirmation extends Error {}

export const SHORT_EXERCISES = 3;
export const SHORT_SETS = 2;

/** Short mode trims the plan. It never adds work, and missed sessions are never stacked on. */
export const trimForShort = (items: TemplateItem[]): TemplateItem[] =>
  items.slice(0, SHORT_EXERCISES).map((i) => ({ ...i, sets: Math.min(i.sets, SHORT_SETS) }));

export const createSession = (items: SessionItem[], now: number, warmupMinutes: number): SessionState => ({
  phase: warmupMinutes > 0 ? 'warmup' : items.length ? 'lift' : 'cooldown',
  index: 0, items, startedAt: now, warmupMinutes, warmupEndsAt: null, restEndsAt: null,
});

const replace = (s: SessionState, patch: Partial<SessionItem>): SessionState =>
  ({ ...s, items: s.items.map((it, i) => (i === s.index ? { ...it, ...patch } : it)) });

/** Moves to the next unfinished exercise, wrapping round to anything put off earlier. */
function advance(s: SessionState): SessionState {
  const order = [...s.items.keys()].map((i) => (s.index + 1 + i) % s.items.length);
  const next = order.find((i) => s.items[i].status === 'pending');
  return next === undefined ? { ...s, phase: 'cooldown', restEndsAt: null } : { ...s, phase: 'lift', index: next };
}

export function reduce(s: SessionState, e: SessionEvent): SessionState {
  const item = s.items[s.index];
  switch (e.type) {
    case 'start-warmup':
      return { ...s, warmupEndsAt: e.now + s.warmupMinutes * 60_000 };
    case 'finish-warmup':
      return s.phase === 'warmup' ? { ...s, phase: s.items.length ? 'lift' : 'cooldown', warmupEndsAt: null } : s;
    case 'complete-set': {
      if (s.phase !== 'lift' || item.status !== 'pending' || (item.needsLoad && item.load === null)) return s;
      if (item.done.length && Math.abs(e.now - item.done[item.done.length - 1].at) < 1000) return s; // A double tap isn't two sets.
      const done = [...item.done, { reps: e.reps ?? item.reps, load: item.load, at: e.now }];
      const finished = done.length >= item.sets;
      return {
        ...replace(s, { done, status: finished ? 'done' : 'pending' }),
        phase: finished ? 'feedback' : 'lift',
        restEndsAt: e.now + item.restSec * 1000,
      };
    }
    case 'undo-set': {
      if (!item.done.length) return s;
      return { ...replace(s, { done: item.done.slice(0, -1), status: 'pending', feel: null }), phase: 'lift', restEndsAt: null };
    }
    case 'set-load':
      if (e.load < 0 || !Number.isFinite(e.load)) return s;
      if (!e.confirmed && (item.confirmedLoad === null || e.load > item.confirmedLoad)) {
        throw new NeedsConfirmation('Going above your confirmed weight needs a yes first.');
      }
      return replace(s, { load: e.load, confirmedLoad: e.confirmed ? Math.max(e.load, item.confirmedLoad ?? 0) : item.confirmedLoad });
    case 'set-reps': {
      const max = item.measure === 'seconds' ? 300 : item.measure === 'minutes' ? 60 : 30;
      return replace(s, { reps: Math.min(max, Math.max(1, Math.round(e.reps))) });
    }
    case 'use-machine':
      return replace(s, {
        machineId: e.machineId, load: e.load, unit: e.unit, confirmedLoad: e.load, ...(e.count !== undefined && { count: e.count }),
        sets: Math.max(e.sets ?? item.sets, item.done.length + 1), reps: e.reps ?? item.reps,
      });
    case 'swap': {
      // Sets already done stay on the record; the new exercise slots in right after them.
      const before = item.done.length ? [{ ...item, status: 'done' as const }] : [];
      const items = [...s.items.slice(0, s.index), ...before, e.item, ...s.items.slice(s.index + 1)];
      return { ...s, items, index: s.index + before.length, phase: 'lift', restEndsAt: null };
    }
    case 'skip':
      return advance({ ...replace(s, { status: item.done.length ? 'done' : 'skipped' }), restEndsAt: null });
    case 'finish-early':
      return item.done.length ? { ...replace(s, { status: 'done' }), phase: 'feedback', restEndsAt: null } : s;
    case 'feedback':
      return advance(replace(s, { feel: e.feel }));
    case 'go-to':
      if (!s.items[e.index]) return s;
      return { ...s, index: e.index, phase: 'lift', restEndsAt: null, items: s.items.map((it, i) => (i === e.index && it.status === 'skipped' ? { ...it, status: 'pending' } : it)) };
    case 'adjust-rest':
      return s.restEndsAt === null ? s : { ...s, restEndsAt: Math.max(e.now, s.restEndsAt + e.seconds * 1000) };
    case 'set-rest-length':
      return { ...s, items: s.items.map((it) => ({ ...it, restSec: Math.min(300, Math.max(15, e.seconds)) })) };
    case 'end-rest':
      return { ...s, restEndsAt: null };
  }
}

export const restRemaining = (s: SessionState, now: number) => (s.restEndsAt === null ? 0 : Math.max(0, Math.ceil((s.restEndsAt - now) / 1000)));
export const setsDone = (s: SessionState) => s.items.reduce((n, i) => n + i.done.length, 0);

/** Finished means every planned exercise got all its sets. Anything less is partial, and still counts. */
export const sessionOutcome = (s: SessionState): 'completed' | 'partial' =>
  (s.items.length > 0 && s.items.every((i) => i.status === 'done' && i.done.length >= i.sets) ? 'completed' : 'partial');
