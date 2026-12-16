import type { Exercise, HealthRestrictions, SafetyHold } from './types';

export type Gate =
  | { mode: 'open' }
  | { mode: 'track-only'; title: string; body: string }
  | { mode: 'needs-clearance'; title: string; body: string }
  | { mode: 'hold'; title: string; body: string; hold: SafetyHold };

export const hasHealthFlag = (h: HealthRestrictions) => h.heartCondition || h.dizziness || h.medicationLimits || h.recentEvent;
export const isCleared = (h: HealthRestrictions) => h.clearance === 'cleared' || h.clearance === 'cleared_with_limits';
export const activeHold = (holds: SafetyHold[]) => holds.find((x) => !x.clearedAt) ?? null;

/** Decides whether the app may suggest exercise at all. FitBritt never grants clearance itself. */
export function exerciseGate(h: HealthRestrictions, hold: SafetyHold | null): Gate {
  if (hold) {
    return {
      mode: 'hold', hold, title: 'Exercise is on pause',
      body: `You stopped because of ${hold.symptom.toLowerCase()}. Workout prompts stay off until you’ve been checked and feel ready.`,
    };
  }
  if (h.trackOnly) {
    return { mode: 'track-only', title: 'Tracking only', body: 'You chose to log gym visits without exercise suggestions. You can change that in Health and safety.' };
  }
  if (hasHealthFlag(h) && !isCleared(h)) {
    return {
      mode: 'needs-clearance', title: 'Check with your clinician first',
      body: 'Based on your health answers, exercise suggestions stay off until a clinician says you’re good to go. You can still log gym visits.',
    };
  }
  return { mode: 'open' };
}

export interface Suitability { level: 'ok' | 'caution' | 'blocked'; reasons: string[] }

export function checkExercise(ex: Exercise, h: HealthRestrictions, equipment: string[] = []): Suitability {
  if (h.blockedExercises.includes(ex.id)) return { level: 'blocked', reasons: ['Your clinician has ruled this one out.'] };
  if (equipment.length > 0 && !equipment.includes(ex.equipment)) {
    return { level: 'blocked', reasons: [`${ex.equipment} isn’t in your equipment list.`] };
  }
  const reasons = ex.joints.filter((j) => h.joints.includes(j)).map((j) => `Works the ${j}. Use a pain-free range, or swap it.`);
  return { level: reasons.length ? 'caution' : 'ok', reasons };
}

/** Alternatives in order: listed swaps first, then anything that shares a target muscle. */
export function substitutes(ex: Exercise, library: Exercise[], h: HealthRestrictions, equipment: string[] = [], exclude: string[] = []): Exercise[] {
  const listed = ex.alternatives.map((id) => library.find((e) => e.id === id)).filter((e): e is Exercise => !!e);
  const similar = library.filter((e) => !ex.alternatives.includes(e.id) && e.primary.some((m) => ex.primary.includes(m)));
  const rank = { ok: 0, caution: 1, blocked: 2 };
  return [...listed, ...similar]
    .filter((e) => e.id !== ex.id && !exclude.includes(e.id))
    .map((e, i) => ({ e, i, level: checkExercise(e, h, equipment).level }))
    .filter((x) => x.level !== 'blocked')
    .sort((a, b) => rank[a.level] - rank[b.level] || a.i - b.i)
    .map((x) => x.e);
}

export interface Symptom { id: string; label: string; emergency: boolean }
export const SYMPTOMS: Symptom[] = [
  { id: 'chest', label: 'Chest discomfort', emergency: true },
  { id: 'dizzy', label: 'Dizziness', emergency: true },
  { id: 'faint', label: 'Feeling faint', emergency: true },
  { id: 'breath', label: 'Unusual shortness of breath', emergency: true },
  { id: 'pain', label: 'Unexpected pain', emergency: false },
];

export const EMERGENCY_STEPS = [
  'Stop now. Sit or lie down somewhere safe.',
  'Tell someone near you, like gym staff. Don’t stay alone.',
  'Call 911 (or your local emergency number) for chest discomfort, trouble breathing, fainting, or symptoms that are severe or don’t settle quickly.',
  'Don’t drive yourself.',
];
export const PAIN_STEPS = [
  'Stop the movement. Don’t test it again today.',
  'If the pain is severe, spreads to your chest, arm or jaw, or follows a fall, call 911 (or your local emergency number).',
  'If it lasts or comes back, check with a clinician before your next workout.',
];
/** Sauna stays locked until the user confirms clinician clearance for heat. */
export const saunaAvailable = (h: HealthRestrictions, hold: SafetyHold | null) =>
  h.saunaCleared && h.saunaMinutes > 0 && !hold && (!hasHealthFlag(h) || isCleared(h));
