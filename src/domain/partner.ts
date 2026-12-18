// Gym Ratz: rules for training with a partner. Pure functions, no network. Not wired into any screen yet.

export type LiveMode = 'together' | 'alternating' | 'parallel';

export type LiveKind = 'joined' | 'exercise' | 'set' | 'skip' | 'substitute' | 'pause' | 'resume' | 'left' | 'ended';

/** One entry in a live session. Matches the live_events table. `id` is made on the device so a resend is recognised. */
export interface LiveEvent {
  id: string;
  sessionId: string;
  userId: string;
  seq: number;
  kind: LiveKind;
  exercise?: string | null;
  setIndex?: number | null;
  load?: number | null;
  unit?: 'lb' | 'kg' | null;
  reps?: number | null;
  createdAt: string;
}

/**
 * Joins what this device has with what the server sent back after a lost connection.
 * The same entry arriving twice (by id, or by person and sequence number) is kept once.
 */
export function mergeEvents(...lists: LiveEvent[][]): LiveEvent[] {
  const byId = new Map<string, LiveEvent>();
  const bySeq = new Set<string>();
  for (const list of lists) {
    for (const e of list) {
      const seqKey = `${e.sessionId}|${e.userId}|${e.seq}`;
      if (byId.has(e.id) || bySeq.has(seqKey)) continue;
      byId.set(e.id, e);
      bySeq.add(seqKey);
    }
  }
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.seq - b.seq || a.userId.localeCompare(b.userId));
}

/** The next sequence number for this person, so entries made offline stay in order and never collide. */
export function nextSeq(events: LiveEvent[], userId: string): number {
  return events.reduce((max, e) => (e.userId === userId && e.seq >= max ? e.seq + 1 : max), 0);
}

/** Each person's own entries only. A partner's numbers never become yours. */
export function mine(events: LiveEvent[], userId: string): LiveEvent[] {
  return events.filter((e) => e.userId === userId);
}

/** Paused shows as paused. There is nothing else to show: the reason is never sent. */
export function isPaused(events: LiveEvent[], userId: string): boolean {
  let paused = false;
  for (const e of mine(events, userId)) {
    if (e.kind === 'pause') paused = true;
    else if (e.kind === 'resume' || e.kind === 'set' || e.kind === 'exercise') paused = false;
  }
  return paused;
}

/**
 * In Alternating Sets, whose turn is it? The person with fewer sets of the current exercise goes next;
 * on a tie, whoever started. Someone paused or gone is skipped, so the other is never left waiting.
 */
export function whoseTurn(events: LiveEvent[], people: [string, string], exercise: string): string | null {
  const active = people.filter((p) => !isPaused(events, p) && !mine(events, p).some((e) => e.kind === 'left'));
  if (!active.length) return null;
  if (active.length === 1) return active[0];
  const sets = (p: string) => events.filter((e) => e.userId === p && e.kind === 'set' && e.exercise === exercise).length;
  const [a, b] = people;
  return sets(b) < sets(a) ? b : a;
}

/** Milestones for workouts done together. Never about weight, calories, limits or who lifted more. */
export const TOGETHER_MILESTONES = [
  { id: 'first', count: 1, title: 'First workout together' },
  { id: 'five', count: 5, title: 'Five workouts together' },
  { id: 'ten', count: 10, title: 'Ten workouts together' },
  { id: 'fifty', count: 50, title: 'Fifty workouts together' },
] as const;

const DAY = 86_400_000;

/** Dates (YYYY-MM-DD) of finished sessions both people were in. */
export function togetherMilestones(dates: string[]): { id: string; title: string }[] {
  const unique = [...new Set(dates)].sort();
  const got: { id: string; title: string }[] = TOGETHER_MILESTONES.filter((m) => dates.length >= m.count).map(({ id, title }) => ({ id, title }));
  // One month of consistency: at least one workout together in each of four weeks in a row.
  const weeks = new Set(unique.map((d) => Math.floor(Date.parse(`${d}T12:00:00Z`) / (7 * DAY))));
  const sorted = [...weeks].sort((x, y) => x - y);
  let run = 0;
  let best = 0;
  for (let i = 0; i < sorted.length; i++) {
    run = i > 0 && sorted[i] === sorted[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  if (best >= 4) got.push({ id: 'month', title: 'One month of consistency' });
  return got;
}

export const NUDGES = {
  heading: "I'm heading to the gym.",
  here: "I'm here.",
  ready: 'Ready when you are.',
  tomorrow: 'See you tomorrow?',
  great: 'Great workout today.',
} as const;

export type NudgeKind = keyof typeof NUDGES;
