import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COLLECTIONS } from '../src/content/collections';
import { EQUIPMENT, EXERCISES } from '../src/content/exercises';
import { DEMOS, LICENSES, MEDIA_IDS, STILLS, demoKind } from '../src/content/media';
import { DEFAULT_HEALTH } from '../src/data/defaults';
import { MIGRATIONS } from '../src/data/migrations';
import { SqlStore } from '../src/data/store';
import { upgradeRows } from '../src/data/upgrade';
import {
  autoEligible, demandsOf, HINGE_STEPS, kindOf, levelOf, matches, NO_FILTER, onGymList, outsideRange, RANGE_PREFS, SQUAT_STEPS, tipsOf, variantsFor,
} from '../src/domain/library';
import { checkExercise, substitutes } from '../src/domain/safety';
import { createSession, reduce } from '../src/domain/session';
import type { HealthRestrictions, KneeRange } from '../src/domain/types';
import * as sel from '../src/state/selectors';
import { nodeDriver, setup } from './helpers/db';

const ids = new Set(EXERCISES.map((e) => e.id));
const byId = (id: string) => EXERCISES.find((e) => e.id === id)!;
const health = (p: Partial<HealthRestrictions>): HealthRestrictions => ({ ...DEFAULT_HEALTH, ...p });
const KB = ['kb-deadlift', 'kb-elevated-deadlift', 'kb-rdl', 'kb-suitcase-deadlift', 'kb-farmer-carry', 'kb-suitcase-carry', 'kb-supported-row', 'kb-bent-row', 'kb-floor-press',
  'kb-seated-press', 'kb-standing-press', 'kb-halo', 'kb-goblet-squat', 'kb-box-squat', 'kb-swing', 'kb-swing-one-hand', 'kb-clean', 'kb-turkish-get-up'];

describe('exercise library', () => {
  it('has unique ids and complete coaching for every exercise', () => {
    expect(ids.size).toBe(EXERCISES.length);
    for (const e of EXERCISES) {
      expect({ id: e.id, why: !!e.why, tips: tipsOf(e).length >= 2, primary: e.primary.length > 0 }).toEqual({ id: e.id, why: true, tips: true, primary: true });
      for (const a of e.alternatives) expect({ from: e.id, to: a, exists: ids.has(a) }).toEqual({ from: e.id, to: a, exists: true });
      for (const k of ['supported', 'seated', 'reduced'] as const) if (e.variants?.[k]) expect(ids.has(e.variants[k]!)).toBe(true);
      for (const v of e.variants?.equipment ?? []) expect(ids.has(v)).toBe(true);
    }
  });
  it('includes all 18 kettlebell movements, 12 hinge and 9 squat variations', () => {
    for (const id of KB) expect({ id, kettlebell: ids.has(id) && kindOf(byId(id)) === 'kettlebell' }).toEqual({ id, kettlebell: true });
    expect(HINGE_STEPS).toHaveLength(12);
    expect(SQUAT_STEPS).toHaveLength(9);
    for (const id of [...HINGE_STEPS, ...SQUAT_STEPS]) expect({ id, exists: ids.has(id), differs: !!byId(id)?.differs }).toEqual({ id, exists: true, differs: true });
  });
  it('marks swings and the clean as ballistic, and keeps them and advanced lifts out of automatic choices', () => {
    for (const id of ['kb-swing', 'kb-swing-one-hand', 'kb-clean']) expect(demandsOf(byId(id)).ballistic).toBe(true);
    for (const id of ['kb-clean', 'kb-turkish-get-up', 'deadlift', 'sumo-deadlift', 'back-squat', 'front-squat']) expect(levelOf(byId(id))).toBe('advanced');
    for (const e of EXERCISES) for (const s of substitutes(e, EXERCISES, DEFAULT_HEALTH)) expect({ for: e.id, swap: s.id, auto: autoEligible(s) }).toEqual({ for: e.id, swap: s.id, auto: true });
  });
  it('only lists gym machines and cables as gym equipment', () => {
    expect(EQUIPMENT.length).toBeGreaterThan(0);
    for (const name of EQUIPMENT) expect(EXERCISES.some((e) => e.equipment === name && onGymList(e))).toBe(true);
  });
  it('searches by name, muscle and equipment, and filters by kind', () => {
    const ctx = { favorites: ['kb-halo'], hasEquipment: () => true, outside: () => [] };
    const find = (p: Partial<typeof NO_FILTER>) => EXERCISES.filter((e) => matches(e, { ...NO_FILTER, ...p }, ctx)).map((e) => e.id);
    expect(find({ q: 'goblet' })).toEqual(expect.arrayContaining(['kb-goblet-squat', 'db-goblet-squat']));
    expect(find({ q: 'hamstrings kettlebell' })).toContain('kb-rdl');
    expect(find({ kind: 'kettlebell' }).sort()).toEqual([...KB].sort());
    expect(find({ favorites: true })).toEqual(['kb-halo']);
    expect(find({ position: 'seated' }).every((id) => byId(id).seated)).toBe(true);
    expect(find({ gentle: true }).some((id) => demandsOf(byId(id)).ballistic)).toBe(false);
  });
});

describe('demonstrations', () => {
  // Every clip and drawing was checked by eye against its exercise. A new mapping must be checked the same way and added here.
  const VIDEOS = ['incline-press', 'supported-row', 'lat-pulldown', 'shoulder-press', 'lateral-raise', 'cable-curl', 'cable-pressdown', 'leg-curl', 'leg-press',
    'db-seated-press', 'db-rdl', 'deadlift', 'sumo-deadlift', 'front-squat', 'back-squat',
    'kb-standing-press', 'kb-floor-press', 'kb-suitcase-carry', 'kb-goblet-squat', 'kb-clean', 'kb-swing', 'kb-swing-one-hand'];
  const ILLUSTRATED = ['chest-press', 'seated-row', 'bicep-curl', 'tricep-extension', 'leg-extension', 'hip-abduction', 'hip-adduction', 'db-deadlift', 'glute-bridge', 'pec-deck'];
  const SOURCES = /^https:\/\/(wger\.de\/|commons\.wikimedia\.org\/wiki\/File:|github\.com\/everkinetic\/data$)/;
  const license = readFileSync(join(__dirname, '../public/media/LICENSE.md'), 'utf8');
  const there = (f: string) => ({ f, there: existsSync(join(__dirname, `../public/media/exercises/${f}`)) });
  it('maps only hand-checked demonstrations, each to an exercise that exists', () => {
    expect(Object.keys(DEMOS).sort()).toEqual([...VIDEOS].sort());
    expect(Object.keys(STILLS).sort()).toEqual([...ILLUSTRATED].sort());
    for (const id of MEDIA_IDS) expect(ids.has(id)).toBe(true);
    expect(new Set(MEDIA_IDS).size).toBe(MEDIA_IDS.length);
    expect(demoKind('kb-swing')).toBe('video');
    expect(demoKind('pec-deck')).toBe('stills');
    expect(demoKind('kb-turkish-get-up')).toBeNull();
  });
  it('ships every video, credited under its licence', () => {
    for (const [id, d] of Object.entries(DEMOS)) {
      expect(d.file.startsWith(`${id}.`)).toBe(true);
      for (const ext of ['mp4', 'jpg']) expect(there(`${d.file}.${ext}`)).toEqual({ f: `${d.file}.${ext}`, there: true });
      expect(d.alt.length).toBeGreaterThan(20);
      expect(d.sourceUrl).toMatch(SOURCES);
      expect(LICENSES[d.license]).toBeTruthy();
      expect(license).toContain(d.sourceUrl);
      expect(license).toContain(d.file.split('.')[0]);
    }
  });
  it('ships both positions of every drawing, labelled and credited', () => {
    for (const [id, d] of Object.entries(STILLS)) {
      expect(d.start.startsWith(`${id}-start.`)).toBe(true);
      expect(d.finish.startsWith(`${id}-finish.`)).toBe(true);
      for (const f of [d.start, d.finish]) expect(there(`${f}.png`)).toEqual({ f: `${f}.png`, there: true });
      expect(d.startAlt).toMatch(/^Start: .{15,}/);
      expect(d.finishAlt).toMatch(/^Finish: .{15,}/);
      expect(d.sourceUrl).toMatch(SOURCES);
      expect(LICENSES[d.license]).toBeTruthy();
      expect(license).toContain(d.sourceUrl);
      expect(license).toContain(`${id}-start`);
    }
  });
  it('never ships a file that isn’t mapped, so nothing unchecked reaches the app', () => {
    const files = new Set([...Object.values(DEMOS).flatMap((d) => [`${d.file}.mp4`, `${d.file}.jpg`]), ...Object.values(STILLS).flatMap((d) => [`${d.start}.png`, `${d.finish}.png`])]);
    for (const f of readdirSync(join(__dirname, '../public/media/exercises'))) expect({ f, mapped: files.has(f) }).toEqual({ f, mapped: true });
  });
});

describe('train within my range', () => {
  const RANGES: KneeRange[] = ['very-limited', 'limited', 'unsure'];
  it.each(RANGES)('keeps loaded squats out for %s knee range', (kneeRange) => {
    for (const e of EXERCISES.filter((x) => demandsOf(x).loadedSquat)) expect(outsideRange(e, { kneeRange, rangePrefs: [] }).length).toBeGreaterThan(0);
  });
  it('leaves out deep knee bends for very limited range, and keeps supported options', () => {
    const h = { kneeRange: 'very-limited' as const, rangePrefs: [] };
    for (const e of EXERCISES) if (demandsOf(e).knee >= 2) expect(outsideRange(e, h).length).toBeGreaterThan(0);
    expect(outsideRange(byId('raised-sit-to-stand'), h)).toEqual([]);
    expect(outsideRange(byId('high-box-squat'), h)).toEqual([]);
    expect(outsideRange(byId('kb-seated-press'), h)).toEqual([]);
  });
  it('explains every mismatch in plain words', () => {
    const h = health({ kneeRange: 'very-limited', rangePrefs: RANGE_PREFS.map((p) => p.id) });
    const c = checkExercise(byId('kb-goblet-squat'), h);
    expect(c).toMatchObject({ level: 'blocked', range: true });
    expect(c.reasons[0].length).toBeGreaterThan(10);
  });
  it('only allows clinician-approved movements when asked to', () => {
    const h = { kneeRange: null, rangePrefs: ['clinician-only' as const] };
    expect(outsideRange(byId('leg-press'), h).length).toBeGreaterThan(0);
    expect(outsideRange(byId('leg-press'), h, ['leg-press'])).toEqual([]);
  });
  it('never offers a swap or variation outside the user’s range', () => {
    const h = health({ kneeRange: 'very-limited', rangePrefs: ['no-floor', 'no-balance', 'no-ballistic'] });
    for (const e of EXERCISES) {
      for (const s of substitutes(e, EXERCISES, h)) expect({ for: e.id, swap: s.id, outside: outsideRange(s, h) }).toEqual({ for: e.id, swap: s.id, outside: [] });
      for (const k of ['supported', 'seated', 'reduced', 'equipment'] as const) for (const v of variantsFor(e, k, EXERCISES)) expect(ids.has(v.id)).toBe(true);
    }
  });
  it('is never lifted automatically', async () => {
    const a = await setup('2026-01-05T10:00:00');
    await a.actions.updateHealth({ kneeRange: 'very-limited', rangePrefs: ['no-loaded-squat'] });
    await a.actions.saveWeight({ kg: 90 });
    a.at('2026-03-05T10:00:00');
    await a.actions.saveWeight({ kg: 80 });
    expect(sel.health(a.s)).toMatchObject({ kneeRange: 'very-limited', rangePrefs: ['no-loaded-squat'] });
  });
});

describe('kettlebell collections', () => {
  it('use real exercises, steady sets and nothing ballistic or advanced', () => {
    expect(COLLECTIONS).toHaveLength(9);
    for (const c of COLLECTIONS) for (const i of c.items) {
      const e = byId(i.exerciseId);
      expect({ c: c.id, id: i.exerciseId, ok: !!e && autoEligible(e) }).toEqual({ c: c.id, id: i.exerciseId, ok: true });
    }
  });
  it('can be edited, reset, and started, with the range respected', async () => {
    const a = await setup('2026-01-05T10:00:00');
    const base = sel.collectionById(a.s, 'kb-10')!;
    await a.actions.saveCollection({ ...base, name: 'My ten' });
    expect([sel.collectionById(a.s, 'kb-10')!.name, sel.isEdited(a.s, 'kb-10'), sel.collections(a.s).length]).toEqual(['My ten', true, 9]);
    await a.actions.removeCollection('kb-10');
    expect([sel.collectionById(a.s, 'kb-10')!.name, sel.isEdited(a.s, 'kb-10')]).toEqual([base.name, false]);

    await a.actions.updateHealth({ kneeRange: 'very-limited' });
    const full = sel.collectionById(a.s, 'kb-30')!;
    await a.actions.startWorkout('full', undefined, { name: full.name, items: full.items, warmup: false });
    const state = sel.sessionState(sel.activeSession(a.s))!;
    expect(state.phase).toBe('lift');
    expect(state.items.map((i) => i.exerciseId)).not.toContain('kb-box-squat');
    for (const i of state.items) expect(outsideRange(byId(i.exerciseId), sel.health(a.s))).toEqual([]);
  });
  it('fits only the kettlebells you own', async () => {
    const a = await setup('2026-01-05T10:00:00');
    const c = sel.collectionById(a.s, 'kb-carries')!;
    expect(sel.collectionFit(a.s, c).owned).toBe(false);
    await a.actions.updatePrefs({ kettlebells: [{ load: 12, unit: 'kg', count: 2 }] });
    expect(sel.collectionFit(a.s, c).owned).toBe(true);
  });
});

describe('free weights and bodyweight in a workout', () => {
  it('needs no weight for bodyweight, and logs the reps', async () => {
    const a = await setup('2026-01-05T10:00:00');
    const item = sel.sessionItem(a.s, { exerciseId: 'supported-sit-to-stand', sets: 2, reps: 8, restSec: 60 });
    expect([item.needsLoad, item.machineId, item.load]).toEqual([false, null, null]);
    const next = reduce(createSession([item], 0, 0), { type: 'complete-set', now: 1000 });
    expect(next.items[0].done).toEqual([{ reps: 8, load: null, at: 1000 }]);
  });
  it('never carries a weight from one kind of equipment to another', async () => {
    const a = await setup('2026-01-05T10:00:00');
    const machineId = await a.actions.saveMachine({
      machine: { exerciseId: 'leg-press', name: 'Leg press', gym: '', manufacturer: '', identifier: '', notes: '', photo: null },
      settings: { seat: '', pin: '', unit: 'lb', count: null, increment: 10, availableLoads: [], recommendedLoad: null, approvedSets: null, approvedReps: null, needsHelp: false },
      workingLoad: 90, source: 'self',
    });
    expect(sel.loadPlanFor(a.s, machineId)?.load).toBe(90);
    for (const id of ['kb-goblet-squat', 'db-goblet-squat', 'back-squat']) expect(sel.sessionItem(a.s, { exerciseId: id, sets: 3, reps: 8, restSec: 90 }).load).toBeNull();
  });
  it('keeps one and two kettlebells as the weight of each', async () => {
    const a = await setup('2026-01-05T10:00:00');
    const id = await a.actions.saveMachine({
      machine: { exerciseId: 'kb-farmer-carry', name: 'Farmer carry', gym: '', manufacturer: '', identifier: '', notes: '', photo: null },
      settings: { seat: '', pin: '', unit: 'kg', count: 2, increment: null, availableLoads: [], recommendedLoad: null, approvedSets: null, approvedReps: null, needsHelp: false },
      workingLoad: 16, source: 'self',
    });
    expect(sel.settingsFor(a.s, id)).toMatchObject({ count: 2 });
    expect(sel.sessionItem(a.s, { exerciseId: 'kb-farmer-carry', sets: 2, reps: 30, restSec: 60 })).toMatchObject({ load: 16, count: 2, measure: 'seconds' });
  });
});

describe('upgrading saved data', () => {
  it('adds the new settings to an existing phone database without losing anything', async () => {
    const d = nodeDriver();
    for (const sql of MIGRATIONS.slice(0, 2)) await d.exec(sql);
    await d.exec('PRAGMA user_version = 2');
    await d.exec("INSERT INTO weight_entries (id, date, logged_at, kg, note) VALUES ('w','2026-01-01','x',90,'')");
    const store = await SqlStore.open(d);
    expect(store.snapshot.weights.map((w) => w.id)).toEqual(['w']);
    const cols = (await d.all<{ name: string }>('PRAGMA table_info(machine_settings)')).map((c) => c.name);
    expect(cols).toContain('count');
    await expect(d.exec("INSERT INTO machine_settings (machine_id, count) VALUES ('m', 3)")).rejects.toThrow();
  });
  it('upgrades browser and backup rows from before', () => {
    const t = upgradeRows({ preferences: [{ id: 'me' }], health: [{ id: 'me' }], machineSettings: [{ machineId: 'm' }] } as never, 2) as unknown as Record<string, Record<string, unknown>[]>;
    expect(t.preferences[0]).toMatchObject({ kettlebells: [] });
    expect(t.health[0]).toMatchObject({ kneeRange: null, rangePrefs: [] });
    expect(t.machineSettings[0]).toMatchObject({ count: null });
  });
});
