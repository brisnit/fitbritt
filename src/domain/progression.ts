import type { ExerciseResult, GymMachine, LoadUnit, MachineSettings, WorkingWeight } from './types';

/** Comfortable sessions in a row at the same load before an increase is worth reviewing. */
export const COMFORTABLE_SESSIONS = 3;

export type Review =
  | { kind: 'none' }
  | { kind: 'increase'; to: number; reason: string }
  | { kind: 'lighter'; to: number | null; reason: string }
  | { kind: 'pain'; to: number | null; reason: string };

export interface LoadPlan { load: number | null; unit: LoadUnit; review: Review }

export function latestWorking(history: WorkingWeight[], machineId: string): WorkingWeight | null {
  return history.filter((w) => w.machineId === machineId).sort((a, b) => a.confirmedAt.localeCompare(b.confirmedAt)).at(-1) ?? null;
}

/** The next real stop on the stack. Null when the machine's steps aren't known: never guess. */
export function nextLoad(s: MachineSettings, from: number, dir: 1 | -1): number | null {
  if (s.availableLoads.length) {
    const sorted = [...s.availableLoads].sort((a, b) => a - b);
    return (dir === 1 ? sorted.find((l) => l > from) : sorted.filter((l) => l < from).at(-1)) ?? null;
  }
  if (!s.increment || s.increment <= 0) return null;
  const to = from + dir * s.increment;
  return to > 0 ? Math.round(to * 100) / 100 : null;
}

const isComplete = (r: ExerciseResult) => !r.skipped && r.completedSets >= r.plannedSets;

/**
 * Plans the next session on one machine from that machine's own history.
 * The planned load is always the last confirmed weight. Anything else is a suggestion to review.
 */
export function planLoad(settings: MachineSettings, history: WorkingWeight[], results: ExerciseResult[], progressionApproved: boolean): LoadPlan {
  const working = latestWorking(history, settings.machineId);
  if (!working) return { load: null, unit: settings.unit, review: { kind: 'none' } };
  const { load, unit } = working;
  const recent = results
    .filter((r) => r.machineId === settings.machineId && !r.skipped)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const last = recent[0];
  const lighter = nextLoad(settings, load, -1);
  const plan = (review: Review): LoadPlan => ({ load, unit, review });

  if (!last) return plan({ kind: 'none' });
  if (last.feel === 'painful') {
    return plan({ kind: 'pain', to: lighter, reason: 'This hurt last time. Swap it today, and check with a clinician or trainer before coming back to it.' });
  }
  // Only sessions at the current weight say anything about the current weight.
  const atLoad = recent.filter((r) => r.load === load && r.unit === unit);
  const lastAtLoad = atLoad[0];
  if (lastAtLoad && lastAtLoad === last) {
    if (last.feel === 'difficult') return plan({ kind: 'lighter', to: lighter, reason: 'Last time felt difficult. Staying here or going lighter are both good choices.' });
    if (!isComplete(last)) return plan({ kind: 'lighter', to: lighter, reason: 'You finished part of this last time. Same weight is fine, or go a little lighter.' });
  }
  const streak = atLoad.slice(0, COMFORTABLE_SESSIONS);
  const ready = streak.length === COMFORTABLE_SESSIONS && streak.every((r) => isComplete(r) && (r.feel === 'easy' || r.feel === 'comfortable'));
  const up = nextLoad(settings, load, 1);
  if (progressionApproved && ready && up !== null) {
    return plan({ kind: 'increase', to: up, reason: `${COMFORTABLE_SESSIONS} comfortable sessions in a row at ${load} ${unit}.` });
  }
  return plan({ kind: 'none' });
}

/** Last-used machine for an exercise at this gym. Machines are never merged by name. */
export function pickMachine(exerciseId: string, machines: GymMachine[], results: ExerciseResult[], gym = ''): GymMachine | null {
  const mine = machines.filter((m) => m.exerciseId === exerciseId && !m.archived);
  const here = gym ? mine.filter((m) => !m.gym || m.gym.toLowerCase() === gym.toLowerCase()) : mine;
  const pool = here.length ? here : mine;
  const lastUsed = (m: GymMachine) => results.filter((r) => r.machineId === m.id).map((r) => r.date).sort().at(-1) ?? '';
  return [...pool].sort((a, b) => lastUsed(b).localeCompare(lastUsed(a)) || b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

export interface StrengthChange { machineId: string; unit: LoadUnit; first: number; latest: number; sessions: number }

export function strengthByMachine(history: WorkingWeight[], results: ExerciseResult[]): StrengthChange[] {
  return [...new Set(history.map((w) => w.machineId))].map((machineId) => {
    const mine = history.filter((w) => w.machineId === machineId).sort((a, b) => a.confirmedAt.localeCompare(b.confirmedAt));
    const latest = mine.at(-1)!;
    const first = mine.find((w) => w.unit === latest.unit)!;
    return { machineId, unit: latest.unit, first: first.load, latest: latest.load, sessions: results.filter((r) => r.machineId === machineId && !r.skipped).length };
  });
}
