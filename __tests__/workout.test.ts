import { EXERCISES } from '../src/content/exercises';
import { DEFAULT_HEALTH, DEFAULT_TEMPLATES } from '../src/data/defaults';
import { nextLoad, pickMachine, planLoad, strengthByMachine } from '../src/domain/progression';
import { checkExercise, exerciseGate, saunaAvailable, substitutes } from '../src/domain/safety';
import { onGymList, trainingType } from '../src/domain/library';
import { createSession, NeedsConfirmation, reduce, restRemaining, sessionOutcome, trimForShort, type SessionItem } from '../src/domain/session';
import type { ExerciseResult, Feel, GymMachine, MachineSettings, WorkingWeight, WorkoutSession } from '../src/domain/types';
import { isGymDay, moveOptions, nextTemplate, weekProgress } from '../src/domain/workoutSchedule';

const settings = (p: Partial<MachineSettings> = {}): MachineSettings => ({
  machineId: 'm1', seat: '4', pin: '', unit: 'lb', increment: 10, availableLoads: [], recommendedLoad: null,
  approvedSets: null, approvedReps: null, count: null, needsHelp: false, ...p,
});
const ww = (load: number, at = '2026-01-01', machineId = 'm1'): WorkingWeight => ({ id: at, machineId, load, unit: 'lb', source: 'self', confirmedAt: at });
const result = (date: string, feel: Feel, p: Partial<ExerciseResult> = {}): ExerciseResult => ({
  id: date, sessionId: date, exerciseId: 'chest-press', machineId: 'm1', date, plannedSets: 3, completedSets: 3, load: 40, unit: 'lb', feel, skipped: false, ...p,
});
const three = [result('2026-01-05', 'easy'), result('2026-01-07', 'comfortable'), result('2026-01-09', 'comfortable')];

describe('progression', () => {
  it('never invents a starting weight', () => {
    expect(planLoad(settings({ recommendedLoad: 50 }), [], [], true).load).toBeNull();
  });
  it('repeats the last confirmed weight and only suggests an increase', () => {
    const plan = planLoad(settings(), [ww(40)], three, true);
    expect(plan.load).toBe(40);
    expect(plan.review).toMatchObject({ kind: 'increase', to: 50 });
  });
  it('stays quiet when progression is not approved or there are too few sessions', () => {
    expect(planLoad(settings(), [ww(40)], three, false).review.kind).toBe('none');
    expect(planLoad(settings(), [ww(40)], three.slice(1), true).review.kind).toBe('none');
  });
  it('uses real machine stops, and never guesses them', () => {
    expect(nextLoad(settings({ availableLoads: [10, 25, 40, 47.5] }), 40, 1)).toBe(47.5);
    expect(nextLoad(settings({ availableLoads: [10, 25, 40] }), 40, 1)).toBeNull();
    expect(nextLoad(settings({ increment: null }), 40, 1)).toBeNull();
    expect(planLoad(settings({ increment: null }), [ww(40)], three, true).review.kind).toBe('none');
  });
  it('flags difficult, incomplete and painful sessions', () => {
    expect(planLoad(settings(), [ww(40)], [...three, result('2026-01-12', 'difficult')], true).review).toMatchObject({ kind: 'lighter', to: 30 });
    expect(planLoad(settings(), [ww(40)], [...three, result('2026-01-12', 'easy', { completedSets: 1 })], true).review.kind).toBe('lighter');
    expect(planLoad(settings(), [ww(40)], [...three, result('2026-01-12', 'painful')], true).review.kind).toBe('pain');
  });
  it('starts the comfortable count again after a weight change', () => {
    expect(planLoad(settings(), [ww(40), ww(50, '2026-01-10')], three, true)).toMatchObject({ load: 50, review: { kind: 'none' } });
  });
  it('keeps machines separate even with the same name', () => {
    const history = [ww(40), ww(90, '2026-01-02', 'm2')];
    expect(planLoad(settings(), history, three, true).load).toBe(40);
    expect(planLoad(settings({ machineId: 'm2' }), history, three, true)).toMatchObject({ load: 90, review: { kind: 'none' } });
    expect(strengthByMachine([ww(40), ww(50, '2026-02-01'), ww(90, '2026-01-02', 'm2')], three)).toEqual([
      { machineId: 'm1', unit: 'lb', first: 40, latest: 50, sessions: 3 }, { machineId: 'm2', unit: 'lb', first: 90, latest: 90, sessions: 0 },
    ]);
  });
  it('picks the machine last used at this gym', () => {
    const m = (id: string, gym: string): GymMachine => ({ id, exerciseId: 'chest-press', name: 'Press', gym, manufacturer: '', identifier: '', notes: '', photo: null, createdAt: id, archived: false });
    expect(pickMachine('chest-press', [m('m1', 'Downtown'), m('m2', 'Uptown')], three, 'uptown')?.id).toBe('m2');
    expect(pickMachine('chest-press', [m('m1', 'Downtown'), m('m2', 'Downtown')], three, 'Downtown')?.id).toBe('m1');
  });
});

const item = (p: Partial<SessionItem> = {}): SessionItem => ({
  exerciseId: 'chest-press', machineId: 'm1', needsLoad: true, sets: 2, reps: 10, restSec: 90, load: 40, unit: 'lb',
  confirmedLoad: 40, done: [], status: 'pending', feel: null, ...p,
});

describe('workout session', () => {
  it('walks warmup, sets, feedback and cooldown', () => {
    let s = createSession([item(), item({ exerciseId: 'seated-row' })], 0, 7);
    expect(s.phase).toBe('warmup');
    s = reduce(s, { type: 'finish-warmup' });
    s = reduce(s, { type: 'complete-set', now: 1000 });
    expect(s).toMatchObject({ phase: 'lift', restEndsAt: 91_000 });
    s = reduce(s, { type: 'complete-set', now: 100_000, reps: 8 });
    expect(s.phase).toBe('feedback');
    s = reduce(s, { type: 'feedback', feel: 'comfortable' });
    expect(s).toMatchObject({ phase: 'lift', index: 1 });
    expect(s.items[0].done.map((d) => d.reps)).toEqual([10, 8]);
    s = reduce(s, { type: 'skip' });
    expect(s.phase).toBe('cooldown');
    expect(sessionOutcome(s)).toBe('partial');
  });
  it('runs the rest timer from the clock, so it survives a restart', () => {
    let s = reduce(createSession([item()], 0, 0), { type: 'complete-set', now: 0 });
    s = JSON.parse(JSON.stringify(s));
    expect(restRemaining(s, 30_000)).toBe(60);
    expect(restRemaining(s, 500_000)).toBe(0);
    expect(restRemaining(reduce(s, { type: 'adjust-rest', seconds: 30, now: 30_000 }), 30_000)).toBe(90);
  });
  it('refuses a heavier load without confirmation, and allows lighter', () => {
    const s = createSession([item()], 0, 0);
    expect(() => reduce(s, { type: 'set-load', load: 50 })).toThrow(NeedsConfirmation);
    expect(reduce(s, { type: 'set-load', load: 50, confirmed: true }).items[0].load).toBe(50);
    expect(reduce(s, { type: 'set-load', load: 30 }).items[0].load).toBe(30);
  });
  it('will not record a set on a machine with no confirmed weight', () => {
    const s = createSession([item({ load: null, confirmedLoad: null })], 0, 0);
    expect(reduce(s, { type: 'complete-set', now: 0 })).toBe(s);
  });
  it('comes back to an exercise skipped earlier', () => {
    let s = createSession([item(), item()], 0, 0);
    s = reduce(s, { type: 'go-to', index: 1 });
    s = reduce(reduce(s, { type: 'complete-set', now: 0 }), { type: 'complete-set', now: 1 });
    expect(reduce(s, { type: 'feedback', feel: 'easy' }).index).toBe(0);
  });
  it('makes short workouts smaller, never bigger', () => {
    const short = trimForShort(DEFAULT_TEMPLATES[0].items);
    expect(short).toHaveLength(3);
    expect(short.every((i) => i.sets === 2)).toBe(true);
  });
});

describe('schedule', () => {
  const session = (date: string, templateId: string | null): WorkoutSession => ({ id: date, date, templateId, name: '', mode: 'full', status: 'completed', startedAt: date, endedAt: date, minutes: 50, stopReason: null, saunaMinutes: null, state: null });
  it('rotates templates and never doubles up after a miss', () => {
    expect(nextTemplate(DEFAULT_TEMPLATES, [])?.id).toBe('tpl_a');
    expect(nextTemplate(DEFAULT_TEMPLATES, [session('2026-01-05', 'tpl_a')])?.id).toBe('tpl_b');
    expect(nextTemplate(DEFAULT_TEMPLATES, [session('2026-01-05', 'tpl_c')])?.id).toBe('tpl_a');
  });
  it('moves a workout to another day', () => {
    const moves = [{ id: 'x', fromDate: '2026-01-07', toDate: '2026-01-08' }];
    expect(isGymDay('2026-01-07', [1, 3, 5], [])).toBe(true);
    expect(isGymDay('2026-01-07', [1, 3, 5], moves)).toBe(false);
    expect(isGymDay('2026-01-08', [1, 3, 5], moves)).toBe(true);
    expect(moveOptions('2026-01-07', [1, 3, 5], [])).toEqual(['2026-01-08', '2026-01-10', '2026-01-11']);
  });
  it('counts one visit per day, Monday to Sunday', () => {
    const p = weekProgress('2026-01-11', 3, [session('2026-01-05', 'a'), session('2026-01-05', 'b'), session('2026-01-04', 'c')]);
    expect(p).toMatchObject({ target: 3, visits: 1 });
  });
});

describe('safety', () => {
  const hold = { id: 'h', symptom: 'Dizziness', startedAt: '', clearedAt: null };
  it('closes exercise suggestions until clearance', () => {
    expect(exerciseGate(DEFAULT_HEALTH, null).mode).toBe('open');
    expect(exerciseGate({ ...DEFAULT_HEALTH, heartCondition: true }, null).mode).toBe('needs-clearance');
    expect(exerciseGate({ ...DEFAULT_HEALTH, heartCondition: true, clearance: 'cleared' }, null).mode).toBe('open');
    expect(exerciseGate({ ...DEFAULT_HEALTH, trackOnly: true }, null).mode).toBe('track-only');
    expect(exerciseGate({ ...DEFAULT_HEALTH, clearance: 'cleared' }, hold).mode).toBe('hold');
  });
  it('keeps sauna locked by default', () => {
    expect(saunaAvailable(DEFAULT_HEALTH, null)).toBe(false);
    expect(saunaAvailable({ ...DEFAULT_HEALTH, saunaCleared: true }, null)).toBe(true);
    expect(saunaAvailable({ ...DEFAULT_HEALTH, saunaCleared: true, heartCondition: true }, null)).toBe(false);
    expect(saunaAvailable({ ...DEFAULT_HEALTH, saunaCleared: true }, hold)).toBe(false);
  });
  it('substitutes around restrictions and equipment', () => {
    const legExt = EXERCISES.find((e) => e.id === 'leg-extension')!;
    const knees = { ...DEFAULT_HEALTH, joints: ['knee' as const] };
    expect(checkExercise(legExt, knees).level).toBe('caution');
    expect(substitutes(legExt, EXERCISES, knees)[0].id).toBe('hip-adduction');
    const blocked = { ...DEFAULT_HEALTH, blockedExercises: ['leg-press'] };
    expect(substitutes(legExt, EXERCISES, blocked).map((e) => e.id)).not.toContain('leg-press');
    // The gym list rules out other machines; free weights and bodyweight go by what you own, not the gym list.
    const gym = substitutes(legExt, EXERCISES, DEFAULT_HEALTH, ['Hip adduction machine']);
    expect(gym[0].id).toBe('hip-adduction');
    expect(gym.filter(onGymList).map((e) => e.id)).toEqual(['hip-adduction']);
    expect(gym.every((e) => trainingType(e) === 'strength')).toBe(true);
  });
  it('only links to exercises that exist', () => {
    const ids = new Set(EXERCISES.map((e) => e.id));
    for (const e of EXERCISES) for (const a of e.alternatives) expect(ids).toContain(a);
    for (const t of DEFAULT_TEMPLATES) for (const i of t.items) expect(ids).toContain(i.exerciseId);
  });
});
