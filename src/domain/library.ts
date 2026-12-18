import type { Demands, Exercise, ExerciseKind, HealthRestrictions, KneeRange, Level, Movement, Pattern, RangePref } from './types';

/** Exercises added by hand may lack the newer details. These fill them in cautiously. */
const UNKNOWN: Demands = { knee: 0, hip: 0, back: 0, balance: 0, cardio: 0, technique: 0, floor: false, kneeling: false, jumping: false, impact: 'none', ballistic: false, loadedSquat: false };
/** Equipment you never need to have listed. */
export const ALWAYS_AVAILABLE = ['None', 'Sturdy chair', 'Wall'];
export const kindOf = (e: Exercise): ExerciseKind => e.kind ?? 'machine';
export const levelOf = (e: Exercise): Level => e.level ?? 'beginner';
export const patternOf = (e: Exercise): Pattern => e.pattern ?? (e.region === 'core' ? 'core' : 'single-joint');
export const demandsOf = (e: Exercise): Demands => e.demands ?? UNKNOWN;
export const measureOf = (e: Exercise) => e.measure ?? 'reps';
export const tipsOf = (e: Exercise) => (e.tips?.length ? e.tips : e.cues).slice(0, 4);
export const usesWeight = (e: Exercise) => !['bodyweight', 'mobility', 'cardio'].includes(kindOf(e));
/** Free weights you hold, where one or two can be used and each is logged at its own weight. */
export const isFreeWeight = (e: Exercise) => kindOf(e) === 'kettlebell' || kindOf(e) === 'dumbbell';
export const trainingType = (e: Exercise) => (kindOf(e) === 'mobility' || kindOf(e) === 'cardio' ? kindOf(e) : 'strength');
/** Machines and cable stations: the equipment a gym list can include or leave out. */
export const onGymList = (e: Exercise) => kindOf(e) === 'machine' || kindOf(e) === 'cable';
export const handsOf = (e: Exercise) => e.hands ?? 'one';

export const KINDS: { id: ExerciseKind | 'supported'; label: string }[] = [
  { id: 'machine', label: 'Machines' }, { id: 'kettlebell', label: 'Kettlebells' }, { id: 'dumbbell', label: 'Dumbbells' }, { id: 'barbell', label: 'Barbells' },
  { id: 'cable', label: 'Cable machines' }, { id: 'bodyweight', label: 'Bodyweight' }, { id: 'supported', label: 'Supported' }, { id: 'mobility', label: 'Mobility' }, { id: 'cardio', label: 'Cardio' },
];
export const PATTERNS: { id: Pattern; label: string }[] = [
  { id: 'push', label: 'Push' }, { id: 'pull', label: 'Pull' }, { id: 'hinge', label: 'Hinge' }, { id: 'squat', label: 'Squat' }, { id: 'carry', label: 'Carry' },
  { id: 'core', label: 'Core' }, { id: 'single-joint', label: 'Single joint' }, { id: 'full-body', label: 'Full body' }, { id: 'mobility', label: 'Mobility' }, { id: 'cardio', label: 'Cardio' },
];
export const LEVELS: { id: Level; label: string }[] = [{ id: 'beginner', label: 'Beginner' }, { id: 'intermediate', label: 'Intermediate' }, { id: 'advanced', label: 'Advanced' }];
export const inKind = (e: Exercise, k: ExerciseKind | 'supported') => (k === 'supported' ? !!e.supported : kindOf(e) === k);

/** Order of the two progressions. These are options to choose from, never a program to follow. */
export const HINGE_STEPS = ['hip-hinge', 'supported-hip-hinge', 'kb-elevated-deadlift', 'kb-deadlift', 'db-deadlift', 'db-rdl', 'bb-rdl', 'trap-bar-deadlift', 'trap-bar-high', 'rack-pull', 'deadlift', 'sumo-deadlift'];
export const SQUAT_STEPS = ['supported-sit-to-stand', 'raised-sit-to-stand', 'assisted-partial-squat', 'high-box-squat', 'box-squat', 'bodyweight-squat', 'kb-goblet-squat', 'front-squat', 'back-squat'];

// ── Train within my range ─────────────────────────────────────────────────
export const KNEE_RANGES: { id: KneeRange; label: string; detail: string }[] = [
  { id: 'very-limited', label: 'Very limited range of motion', detail: 'Leaves out anything that bends the knee to about a right angle or more.' },
  { id: 'limited', label: 'Limited range of motion', detail: 'Leaves out deep knee bends and loaded squats.' },
  { id: 'moderate', label: 'Moderate range of motion', detail: 'Nothing is left out automatically. Use whatever depth feels comfortable.' },
  { id: 'full', label: 'Full comfortable range of motion', detail: 'Nothing extra is left out for your knees.' },
  { id: 'unsure', label: 'Unsure', detail: 'Plays it safe: leaves out deep knee bends and loaded squats until you know more.' },
];
export const RANGE_PREFS: { id: RangePref; label: string }[] = [
  { id: 'no-deep-knee', label: 'Avoid deep knee bending' }, { id: 'no-kneeling', label: 'Avoid kneeling' }, { id: 'no-jumping', label: 'Avoid jumping' },
  { id: 'no-impact', label: 'Avoid high-impact exercises' }, { id: 'no-floor', label: 'Avoid getting down on the floor' }, { id: 'prefer-seated', label: 'Prefer seated exercises' },
  { id: 'prefer-supported', label: 'Prefer supported exercises' }, { id: 'no-balance', label: 'Avoid unsupported balance movements' }, { id: 'no-loaded-squat', label: 'Avoid loaded squats' },
  { id: 'no-ballistic', label: 'Avoid ballistic exercises' }, { id: 'clinician-only', label: 'Use clinician-approved movements only' },
];

/**
 * Why an exercise doesn't match the user's range settings, in plain words. Empty means it fits.
 * `approved` lists exercises the user marked as approved for them, which matters only with clinician-only.
 */
export function outsideRange(e: Exercise, h: Pick<HealthRestrictions, 'kneeRange' | 'rangePrefs'>, approved: readonly string[] = []): string[] {
  const d = demandsOf(e);
  const p = new Set(h.rangePrefs ?? []);
  const out: string[] = [];
  const knee = h.kneeRange;
  if (knee === 'very-limited' && d.knee >= 2) out.push('Bends the knee to about a right angle or more. You’ve set your knee range as very limited.');
  else if ((knee === 'limited' || knee === 'unsure') && d.knee >= 3) out.push(`Needs a deep knee bend. You’ve set your knee range as ${knee === 'unsure' ? 'unsure, so it plays safe' : 'limited'}.`);
  else if (p.has('no-deep-knee') && d.knee >= 3) out.push('Needs a deep knee bend, which you’ve chosen to avoid.');
  if (d.loadedSquat && (knee === 'very-limited' || knee === 'limited' || knee === 'unsure' || p.has('no-loaded-squat'))) out.push(p.has('no-loaded-squat') ? 'A loaded squat, which you’ve chosen to avoid.' : 'A loaded squat. Left out for your current knee range.');
  if (p.has('no-kneeling') && d.kneeling) out.push('Involves kneeling, which you’ve chosen to avoid.');
  if (p.has('no-jumping') && d.jumping) out.push('Involves jumping, which you’ve chosen to avoid.');
  if (p.has('no-impact') && d.impact === 'high') out.push('High impact, which you’ve chosen to avoid.');
  if (p.has('no-floor') && d.floor) out.push('Needs getting down on the floor, which you’ve chosen to avoid.');
  if (p.has('no-balance') && d.balance >= 2 && !e.supported) out.push('Needs unsupported balance, which you’ve chosen to avoid.');
  if (p.has('no-ballistic') && d.ballistic) out.push('A fast, ballistic movement, which you’ve chosen to avoid.');
  if (p.has('clinician-only') && !approved.includes(e.id)) out.push('Not marked as approved for you. You’ve chosen clinician-approved movements only.');
  return out;
}

/** Automatic workouts and swaps never pick these, whatever the settings. You can still add them yourself. */
export const autoEligible = (e: Exercise) => levelOf(e) !== 'advanced' && !demandsOf(e).ballistic;

/** Higher sorts first: seated or supported, when the user prefers them. */
export function preferenceScore(e: Exercise, prefs: readonly RangePref[]): number {
  return (prefs.includes('prefer-seated') && e.seated ? 2 : 0) + (prefs.includes('prefer-supported') && e.supported ? 1 : 0);
}

// ── Search and filters ───────────────────────────────────────────────────
export interface LibraryFilter {
  q: string;
  kind: ExerciseKind | 'supported' | null;
  muscle: string | null;
  pattern: Pattern | null;
  /** One of the seven movements, practised or supported, or supporting exercises only. */
  movement: Movement | 'supporting' | null;
  level: Level | null;
  position: 'seated' | 'standing' | null;
  favorites: boolean;
  /** Only equipment in the user's list. */
  mine: boolean;
  /** Hide anything outside the user's range. */
  range: boolean;
  /** Hide demanding movements: low knee, hip, back and balance demands only. */
  gentle: boolean;
}
export const NO_FILTER: LibraryFilter = { q: '', kind: null, muscle: null, pattern: null, movement: null, level: null, position: null, favorites: false, mine: false, range: true, gentle: false };

const words = (e: Exercise) => [e.name, e.equipment, ...e.primary, ...e.secondary, kindOf(e), patternOf(e), e.why ?? ''].join(' ').toLowerCase();
export function matches(e: Exercise, f: LibraryFilter, ctx: { favorites: readonly string[]; hasEquipment: (e: Exercise) => boolean; outside: (e: Exercise) => string[]; relates?: (e: Exercise) => { movements: Movement[]; supporting: boolean } }): boolean {
  const q = f.q.trim().toLowerCase();
  if (q && !q.split(/\s+/).every((w) => words(e).includes(w.replace(/s$/, '')))) return false;
  if (f.kind && !inKind(e, f.kind)) return false;
  if (f.muscle && !e.primary.includes(f.muscle as never) && !e.secondary.includes(f.muscle as never)) return false;
  if (f.pattern && patternOf(e) !== f.pattern) return false;
  if (f.movement && ctx.relates) { const r = ctx.relates(e); if (f.movement === 'supporting' ? !r.supporting : !r.movements.includes(f.movement)) return false; }
  if (f.level && levelOf(e) !== f.level) return false;
  if (f.position === 'seated' && !e.seated) return false;
  if (f.position === 'standing' && e.seated) return false;
  if (f.favorites && !ctx.favorites.includes(e.id)) return false;
  if (f.mine && !ctx.hasEquipment(e)) return false;
  if (f.gentle) { const d = demandsOf(e); if (Math.max(d.knee, d.hip, d.back, d.balance) > 1 || d.floor || d.ballistic) return false; }
  if (f.range && ctx.outside(e).length) return false;
  return true;
}
export const activeFilters = (f: LibraryFilter) => [f.kind, f.muscle, f.pattern, f.movement, f.level, f.position].filter(Boolean).length + (f.favorites ? 1 : 0) + (f.mine ? 1 : 0) + (f.gentle ? 1 : 0);

// ── Making it work ───────────────────────────────────────────────────────
export type VariantKind = 'supported' | 'seated' | 'reduced' | 'equipment';
/** Named alternatives first, then the closest matches by pattern and muscle that ask less of the body. */
export function variantsFor(e: Exercise, kind: VariantKind, library: Exercise[]): Exercise[] {
  const byId = (id: string) => library.find((x) => x.id === id);
  const named = (kind === 'equipment' ? e.variants?.equipment ?? [] : [e.variants?.[kind]].filter((x): x is string => !!x)).map(byId).filter((x): x is Exercise => !!x);
  const d = demandsOf(e);
  const load = (x: Exercise) => { const y = demandsOf(x); return y.knee + y.hip + y.back + y.balance; };
  const shares = (x: Exercise) => x.id !== e.id && x.primary.some((m) => e.primary.includes(m)) && (patternOf(x) === patternOf(e) || kind !== 'reduced');
  const fits = (x: Exercise) => (kind === 'seated' ? x.seated : kind === 'supported' ? !!x.supported : kind === 'reduced' ? load(x) < load(e) && demandsOf(x).knee <= d.knee : kindOf(x) !== kindOf(e));
  const found = library.filter((x) => shares(x) && fits(x) && autoEligible(x)).sort((a, b) => load(a) - load(b));
  return [...new Map([...named, ...found].map((x) => [x.id, x])).values()].slice(0, 4);
}
