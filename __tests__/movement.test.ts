import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXERCISES } from '../src/content/exercises';
import { MOVEMENT_MAP } from '../src/content/movementMap';
import { CLASSIC_TEMPLATES, DEFAULT_PREFERENCES } from '../src/data/defaults';
import { MIGRATIONS } from '../src/data/migrations';
import { snake, TABLES } from '../src/data/schema';
import { SqlStore } from '../src/data/store';
import { upgradeRows } from '../src/data/upgrade';
import { autoEligible, demandsOf, levelOf, patternOf, variantsFor } from '../src/domain/library';
import {
  buildStrengthForLife, countsToward, EMPTY_PLAN, monthReflection, movementInfo, MOVEMENTS, practised, requirements, STATUS, STRENGTH_FOR_LIFE,
} from '../src/domain/movement';
import type { Exercise, ExerciseResult, Movement } from '../src/domain/types';
import * as sel from '../src/state/selectors';
import { nodeDriver, setup } from './helpers/db';

const byId = (id: string) => EXERCISES.find((e) => e.id === id)!;
const ALL: Movement[] = ['squat', 'hinge', 'lunge', 'push', 'pull', 'rotation', 'gait'];
let n = 0;
const result = (exerciseId: string, date: string, extra: Partial<ExerciseResult> = {}): ExerciseResult => ({
  id: `r${++n}`, sessionId: 's1', exerciseId, machineId: null, date, plannedSets: 3, completedSets: 3, load: null, unit: 'lb', feel: 'comfortable', skipped: false, ...extra,
});
const SESSION = { id: 's1', date: '2026-01-02', templateId: null, name: 'Earlier', mode: 'full' as const, status: 'completed' as const, startedAt: '2026-01-02T09:00:00', endedAt: '2026-01-02T10:00:00', minutes: 60, stopReason: null, saunaMinutes: null, state: null };
const items = (s: Parameters<typeof sel.strengthForLife>[0]) => sel.strengthForLife(s).flatMap((t) => t.items.map((i) => byId(i.exerciseId)));

describe('movement classification', () => {
  it('classifies every built-in exercise by hand, with everyday benefits', () => {
    for (const e of EXERCISES) {
      const info = MOVEMENT_MAP[e.id];
      expect({ id: e.id, mapped: !!info }).toEqual({ id: e.id, mapped: true });
      expect(info.helps).toHaveLength(3);
      for (const h of info.helps) expect(h).toMatch(/^[A-Z].{8,90}\.$/);
    }
    expect(Object.keys(MOVEMENT_MAP).sort()).toEqual(EXERCISES.map((e) => e.id).sort());
  });
  it('keeps isolation exercises as supporting, never forced into a movement', () => {
    for (const id of ['bicep-curl', 'cable-curl', 'tricep-extension', 'cable-pressdown', 'leg-extension', 'leg-curl', 'hip-abduction', 'hip-adduction', 'pec-deck', 'lateral-raise', 'calf-press']) {
      expect(movementInfo(byId(id))).toMatchObject({ movement: null, role: 'supporting' });
      expect(countsToward(byId(id))).toEqual([]);
      expect(movementInfo(byId(id)).also.length).toBeGreaterThan(0);
    }
  });
  it('agrees with each exercise’s own pattern', () => {
    const same: Record<string, Movement> = { squat: 'squat', hinge: 'hinge', push: 'push', pull: 'pull', lunge: 'lunge', rotation: 'rotation', carry: 'gait' };
    for (const e of EXERCISES) {
      const expected = same[patternOf(e)];
      const info = movementInfo(e);
      if (expected && info.role === 'foundation') expect({ id: e.id, m: info.movement }).toEqual({ id: e.id, m: expected });
    }
  });
  it('matches the examples in plain language', () => {
    expect(movementInfo(byId('seated-row'))).toMatchObject({ movement: 'pull', helps: ['Pull objects toward your body.', 'Carry and manoeuvre everyday items.', 'Develop upper-back strength.'] });
    expect(movementInfo(byId('supported-sit-to-stand'))).toMatchObject({ movement: 'squat' });
    expect(movementInfo(byId('supported-sit-to-stand')).helps[0]).toBe('Get up out of a chair.');
    expect(movementInfo(byId('kb-deadlift'))).toMatchObject({ movement: 'hinge', helps: ['Pick up objects from lower surfaces.', 'Develop hip strength.', 'Practise safe lifting mechanics.'] });
    expect(movementInfo(byId('kb-turkish-get-up'))).toMatchObject({ role: 'combined', movement: null });
  });
  it('gives every movement beginner options that can be picked automatically', () => {
    for (const m of ALL) {
      const options = EXERCISES.filter((e) => countsToward(e).includes(m) && autoEligible(e) && levelOf(e) === 'beginner');
      expect({ m, n: options.length >= 2 }).toEqual({ m, n: true });
    }
  });
  it('classifies hand-added exercises cautiously from their pattern', () => {
    const custom = { ...byId('chest-press'), id: 'my-press', pattern: undefined, region: 'upper' as const };
    expect(movementInfo(custom)).toMatchObject({ role: 'supporting', movement: null });
    expect(movementInfo({ ...custom, pattern: 'carry' })).toMatchObject({ role: 'foundation', movement: 'gait' });
  });
  it('describes requirements in words, never as a judgement', () => {
    const r = requirements(byId('supported-split-squat'));
    expect(r.range).toBe('Knees bend to about a right angle');
    expect(r.stability).toContain('support');
    expect(requirements(byId('chest-press')).accessibility).toContain('Seated');
  });
});

describe('weekly movement tracking', () => {
  it('counts completed exercises only, never skipped ones or plans', () => {
    const results = [result('seated-row', '2026-01-05'), result('leg-press', '2026-01-06', { skipped: true, completedSets: 0 }), result('bicep-curl', '2026-01-06'), result('kb-turkish-get-up', '2026-01-07')];
    const p = practised(results, byId, '2026-01-05', '2026-01-11');
    expect([...p.keys()].sort()).toEqual(['lunge', 'pull', 'push', 'rotation']);
    expect(p.get('pull')).toMatchObject({ count: 1, days: ['2026-01-05'] });
    expect(p.has('squat')).toBe(false);
  });
  it('shows practised, planned, developing and available honestly', async () => {
    const a = await setup('2026-01-14T09:00:00', undefined, 'strength-for-life');
    await a.store.write(async (r) => {
      await r.sessions.put(SESSION);
      await r.results.put(result('seated-row', '2026-01-13'));
      await r.results.put(result('kb-farmer-carry', '2026-01-05'));
    });
    const rows = Object.fromEntries(sel.movementBalance(a.s, 'week', '2026-01-14').map((x) => [x.id, x.status]));
    expect(rows.pull).toBe('practiced');
    expect(rows.gait).toBe('developing');
    expect(rows.squat).toBe('planned');
    expect(rows.lunge).toBe('available');
    expect(sel.movementBalance(a.s, '30d', '2026-01-14').find((x) => x.id === 'gait')?.status).toBe('practiced');
  });
});

describe('restricted movements and alternatives', () => {
  it('never builds a workout that needs a restricted movement', async () => {
    const a = await setup('2026-01-05T09:00:00', undefined, 'strength-for-life');
    await a.actions.updateHealth({ kneeRange: 'very-limited', rangePrefs: ['no-balance', 'no-floor'] });
    for (const e of items(a.s)) {
      expect({ id: e.id, knee: demandsOf(e).knee < 2 }).toEqual({ id: e.id, knee: true });
      expect(sel.check(a.s, e).level).not.toBe('blocked');
    }
    expect(sel.strengthForLife(a.s).every((t) => t.items.length >= 3)).toBe(true);
  });
  it('lets the user defer squat and lunge, and keeps them out of workouts and swaps', async () => {
    const a = await setup('2026-01-05T09:00:00', undefined, 'strength-for-life');
    await a.actions.toggleMovementPlan('deferred', 'squat');
    await a.actions.toggleMovementPlan('deferred', 'lunge');
    expect(items(a.s).some((e) => countsToward(e).some((m) => m === 'squat' || m === 'lunge'))).toBe(false);
    const tplA = a.s.templates.find((t) => t.id === 'tpl_a')!;
    expect(sel.suitableItems(a.s, tplA.items).map((i) => i.exerciseId)).not.toContain('leg-press');
    expect(sel.swapsFor(a.s, byId('leg-extension')).some((e) => countsToward(e).includes('squat'))).toBe(false);
    expect(sel.movementBalance(a.s, 'week', '2026-01-05').find((x) => x.id === 'squat')?.status).toBe('deferred');
    await a.actions.toggleMovementPlan('deferred', 'squat');
    expect(sel.movementPlan(a.s).deferred).toEqual(['lunge']);
  });
  it('shows a movement as restricted, not missing, when nothing fits, and still builds what it can', async () => {
    const a = await setup('2026-01-05T09:00:00', undefined, 'strength-for-life');
    await a.actions.updateHealth({ rangePrefs: ['clinician-only'] });
    expect(sel.movementBalance(a.s, 'week', '2026-01-05').every((x) => x.status === 'restricted')).toBe(true);
    expect(sel.strengthForLife(a.s).every((t) => t.items.length === 0)).toBe(true);
    expect(STATUS.restricted.detail).toMatch(/never counted against you/);
  });
  it('finds supported, seated and simpler options within range', async () => {
    const a = await setup('2026-01-05T09:00:00', undefined, 'strength-for-life');
    await a.actions.updateHealth({ kneeRange: 'very-limited' });
    const lunge = sel.suitableFor(a.s, 'lunge').map((e) => e.id);
    expect(lunge).toEqual(expect.arrayContaining(['supported-weight-shift', 'supported-split-stance']));
    expect(lunge).not.toContain('reverse-lunge');
    expect(sel.suitableFor(a.s, 'rotation').some((e) => e.seated)).toBe(true);
    expect(variantsFor(byId('reverse-lunge'), 'supported', EXERCISES).map((e) => e.id)).toContain('supported-split-squat');
  });
  it('moves to the next option when the first doesn’t fit', () => {
    const fits = (e: Exercise) => e.id !== 'leg-press' && e.id !== 'chest-press';
    const [a] = buildStrengthForLife(EXERCISES, fits, EMPTY_PLAN);
    expect(a.items.map((i) => i.exerciseId).slice(0, 2)).toEqual(['supported-sit-to-stand', 'incline-push-up']);
  });
  it('covers all seven movements across the week, about five exercises a visit', () => {
    const week = buildStrengthForLife(EXERCISES, () => true, EMPTY_PLAN);
    expect(week.map((t) => t.focus)).toEqual(['Foundational Strength', 'Movement and Stability', 'Everyday Strength']);
    const covered = new Set(week.flatMap((t) => t.items.flatMap((i) => countsToward(byId(i.exerciseId)))));
    expect([...covered].sort()).toEqual([...ALL].sort());
    for (const t of week) { expect(t.items.length).toBeLessThanOrEqual(5); expect(t.items.every((i) => autoEligible(byId(i.exerciseId)))).toBe(true); }
    expect(STRENGTH_FOR_LIFE.every((d) => d.slots.every((s) => s.options.every((id) => EXERCISES.some((e) => e.id === id))))).toBe(true);
  });
});

describe('training approach', () => {
  it('starts new people on Strength for Life, built around their answers', async () => {
    const a = await setup('2026-01-05T09:00:00', undefined, 'strength-for-life');
    expect(sel.prefs(a.s).approach).toBe('strength-for-life');
    await a.actions.completeOnboarding({ profile: { firstName: 'Sam' }, prefs: {}, health: { kneeRange: 'very-limited' }, currentKg: null, firstTargetKg: null });
    for (const t of a.s.templates) for (const i of t.items) expect(demandsOf(byId(i.exerciseId)).knee).toBeLessThan(2);
  });
  it('switches only on request, saving the current workouts and keeping history', async () => {
    const a = await setup('2026-01-05T09:00:00');
    await a.store.write(async (r) => { await r.sessions.put(SESSION); await r.results.put(result('chest-press', '2026-01-02')); });
    const before = a.s.templates.map((t) => t.items);
    expect(sel.prefs(a.s).approach).toBe('classic');
    await a.actions.switchApproach('strength-for-life');
    expect(sel.prefs(a.s).approach).toBe('strength-for-life');
    expect(a.s.templates.map((t) => t.focus).sort()).toEqual(['Everyday Strength', 'Foundational Strength', 'Movement and Stability']);
    expect(a.s.collections.filter((c) => c.group === 'mine').map((c) => c.items)).toEqual(before);
    expect(a.s.results).toHaveLength(1);
    await a.actions.switchApproach('classic');
    expect(a.s.templates.map((t) => t.items)).toEqual(CLASSIC_TEMPLATES.map((t) => t.items));
    expect(a.s.collections.filter((c) => c.group === 'mine')).toHaveLength(6);
  });
  it('won’t switch in the middle of a workout', async () => {
    const a = await setup('2026-01-05T09:00:00');
    await a.actions.startWorkout('full', 'tpl_a');
    await expect(a.actions.switchApproach('strength-for-life')).rejects.toThrow('Finish or stop');
  });
});

describe('historical data', () => {
  it('upgrades a phone database without touching workouts, wins or plans', async () => {
    const d = nodeDriver();
    for (const sql of MIGRATIONS.slice(0, 3)) await d.exec(sql);
    await d.exec('PRAGMA user_version = 3');
    const put = async (name: 'preferences' | 'milestones' | 'templates', row: Record<string, unknown>) => {
      const cols = Object.keys(row);
      const value = (v: unknown) => (typeof v === 'boolean' ? (v ? 1 : 0) : v !== null && typeof v === 'object' ? JSON.stringify(v) : v) as never;
      await d.run(`INSERT INTO ${TABLES[name].name} (${cols.map(snake).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`, cols.map((c) => value(row[c])));
    };
    const { approach: _a, movementPlan: _m, rhythm: _r, rest: _rest, ...oldPrefs } = DEFAULT_PREFERENCES;
    await put('preferences', { ...oldPrefs, id: 'me' });
    await put('milestones', { id: 'win1', kind: 'personal', title: 'Walked to the park', targetKg: null, achievedOn: '2025-12-01', celebrated: false, userDefined: true });
    await put('templates', { id: 'tpl_a', name: 'Workout A', focus: 'My own', position: 0, items: [{ exerciseId: 'leg-press', sets: 2, reps: 12, restSec: 60 }] });
    const store = await SqlStore.open(d);
    expect(store.snapshot.preferences[0]).toMatchObject({ approach: 'classic', movementPlan: { deferred: [], later: [], discuss: [] } });
    expect(store.snapshot.milestones[0]).toMatchObject({ id: 'win1', movement: null });
    expect(store.snapshot.templates[0]).toMatchObject({ focus: 'My own', items: [{ exerciseId: 'leg-press', sets: 2, reps: 12, restSec: 60 }] });
    expect(store.snapshot.movementChecks).toEqual([]);
    await expect(d.exec("UPDATE user_preferences SET approach = 'bodybuilding'")).rejects.toThrow();
  });
  it('upgrades browser storage and older backups the same way', () => {
    const t = upgradeRows({ preferences: [{ id: 'me' }], milestones: [{ id: 'w' }] } as never, 3) as unknown as Record<string, Record<string, unknown>[]>;
    expect(t.preferences[0]).toMatchObject({ approach: 'classic', movementPlan: { deferred: [], later: [], discuss: [] } });
    expect(t.milestones[0]).toMatchObject({ movement: null });
  });
  it('counts old workouts toward movements from the exercises they recorded', () => {
    const old = [result('chest-press', '2025-06-02'), result('leg-press', '2025-06-04'), result('leg-curl', '2025-06-04')];
    expect([...practised(old, byId, '2025-06-01', '2025-06-30').keys()].sort()).toEqual(['push', 'squat']);
  });
});

describe('movement accomplishments', () => {
  it('links wins to a movement, and ignores anything that isn’t one', async () => {
    const a = await setup('2026-01-05T09:00:00');
    await a.actions.recordWin('Getting out of my chair feels easier', '2026-01-04', 'squat');
    await a.actions.recordWin('Felt good', '2026-01-04', 'bench' as never);
    expect(a.s.milestones.find((m) => m.title.startsWith('Getting out'))?.movement).toBe('squat');
    expect(a.s.milestones.find((m) => m.title === 'Felt good')?.movement).toBeNull();
  });
  it('records how a movement feels, only from what the user says', async () => {
    const a = await setup('2026-01-05T09:00:00');
    await expect(a.actions.recordMovementCheck({ date: '2026-01-05', movement: 'gait', ease: null, confidence: null, comfort: null, note: ' ' })).rejects.toThrow();
    await expect(a.actions.recordMovementCheck({ date: '2026-01-06', movement: 'gait', ease: 'easier', confidence: null, comfort: null, note: '' })).rejects.toThrow();
    await a.actions.recordMovementCheck({ date: '2026-01-05', movement: 'gait', ease: 'easier', confidence: 'high', comfort: null, note: 'Walked to the shop' });
    expect(a.s.movementChecks).toHaveLength(1);
  });
  it('writes the monthly reflection from logged data, and never invents an improvement', () => {
    const empty = monthReflection('2026-02', { results: [], byId, wins: [], checks: [] });
    expect(empty).toMatchObject({ empty: true, lines: [] });
    const check = (date: string, ease: 'harder' | 'same' | 'easier') => ({ id: date, date, movement: 'lunge' as const, ease, confidence: null, comfort: null, note: '', createdAt: date });
    const r = monthReflection('2026-02', {
      results: [result('supported-split-stance', '2026-02-03'), result('supported-split-stance', '2026-02-10'), result('seated-row', '2026-01-20')],
      byId, wins: [{ id: 'w', kind: 'personal', title: 'Climbing stairs feels more comfortable', targetKg: null, achievedOn: '2026-02-11', celebrated: false, userDefined: true, movement: 'lunge' }],
      checks: [check('2026-01-15', 'same'), check('2026-02-12', 'easier')],
    });
    expect(r.lines).toEqual([
      'You practised 1 of the 7 movements: lunge (2 days).',
      'Lunge: you said it felt easier this month, and about the same when you last checked before that.',
      'You logged 1 win, including lunge.',
    ]);
    const noChecks = monthReflection('2026-02', { results: [result('seated-row', '2026-02-02')], byId, wins: [], checks: [] });
    expect(noChecks.lines.join(' ')).not.toMatch(/easier|better|improv|stronger/i);
  });
});

describe('words and accessibility', () => {
  it('describes every movement and status in words, so nothing relies on colour', () => {
    for (const m of MOVEMENTS) { expect(m.what.length).toBeGreaterThan(20); expect(m.why.length).toBeGreaterThan(20); expect(m.examples.length).toBeGreaterThanOrEqual(3); }
    const labels = Object.values(STATUS).map((x) => x.label);
    expect(new Set(labels).size).toBe(6);
  });
  it('avoids bodybuilding, appearance and punishment language', () => {
    const files = ['src/content/movementMap.ts', 'src/content/functional.ts', 'src/domain/movement.ts', 'src/app/strength-for-life.tsx', 'src/app/movement/[id].tsx', 'src/components/movementBalance.tsx', 'src/components/monthlyReflection.tsx'];
    const text = files.map((f) => readFileSync(join(__dirname, '..', f), 'utf8')).join('\n');
    expect(text).not.toMatch(/bodybuild|toned|sculpt|shred|bulk(ing)?\b|beach body|burn (it )?off|punish|no pain|beast|crush/i);
  });
});
