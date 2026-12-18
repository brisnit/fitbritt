import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBackup, parseBackup, restoreBackup } from '../src/data/backup';
import { migrate } from '../src/data/migrations';
import { ALL_TABLES, snake } from '../src/data/schema';
import { restRemaining } from '../src/domain/session';
import { lbToKg } from '../src/domain/units';
import * as sel from '../src/state/selectors';
import { nodeDriver, setup } from './helpers/db';

const settings = { seat: '4', pin: '', unit: 'lb' as const, increment: 10, availableLoads: [], recommendedLoad: null, approvedSets: null, approvedReps: null, needsHelp: false, count: null };
const press = (gym = '') => ({ exerciseId: 'chest-press', name: 'Chest press', gym, manufacturer: '', identifier: '', notes: '', photo: null });
const item = (a: Awaited<ReturnType<typeof setup>>) => { const st = sel.sessionState(sel.activeSession(a.s))!; return { st, it: st.items[st.index] }; };
const finishExercise = async (a: Awaited<ReturnType<typeof setup>>, feel: 'easy' | 'comfortable' | 'difficult' | 'painful') => {
  while (item(a).st.phase === 'lift') { await a.actions.dispatch({ type: 'complete-set', now: a.clock.now.getTime() }); a.wait(2); }
  await a.actions.dispatch({ type: 'feedback', feel });
};

describe('database', () => {
  it('has a column for every field, and survives a second launch', async () => {
    const d = nodeDriver();
    await migrate(d);
    await migrate(d);
    for (const def of Object.values(ALL_TABLES)) {
      const cols = (await d.all<{ name: string }>(`PRAGMA table_info(${def.name})`)).map((c) => c.name).sort();
      expect({ table: def.name, cols }).toEqual({ table: def.name, cols: Object.keys(def.columns).map(snake).sort() });
    }
  });
  it('rolls back a failed write and keeps working', async () => {
    const a = await setup();
    await expect(a.store.write(async (r) => { await r.weights.clear(); await r.favorites.put({ mealId: 'x', createdAt: '' }); throw new Error('no'); })).rejects.toThrow('no');
    expect(a.s.favorites).toHaveLength(0);
    await a.actions.toggleFavorite('tuna-melt');
    expect(a.s.favorites).toHaveLength(1);
  });
  it('survives double taps and overlapping work', async () => {
    const a = await setup('2026-01-05T09:00:00');
    await Promise.all([a.actions.planMeals('2026-01-05', 1), a.actions.planMeals('2026-01-05', 7), a.actions.planMeals('2026-01-05', 7)]);
    expect(a.s.plans).toHaveLength(21);
    await Promise.all([a.actions.startWorkout('full'), a.actions.startWorkout('full')]);
    expect(a.s.sessions).toHaveLength(1);
    await Promise.all([a.actions.dispatch({ type: 'skip' }), a.actions.dispatch({ type: 'skip' })]);
    await Promise.all([a.actions.finishWorkout(), a.actions.finishWorkout()]);
    expect(a.s.sessions.filter((x) => x.status !== 'active')).toHaveLength(1);
  });
  it('queues writes made at the same moment', async () => {
    const a = await setup();
    await Promise.all(Array.from({ length: 20 }, (_, i) => a.actions.logMeal({ slot: 'snack', mealId: null, label: `Snack ${i}` })));
    expect(a.s.mealLogs).toHaveLength(20);
  });
});

it('1. first-time onboarding starts empty and personal', async () => {
  const a = await setup();
  expect(sel.profile(a.s).onboardedAt).toBeNull();
  expect([a.s.weights, a.s.sessions, a.s.mealLogs, a.s.machines].map((x) => x.length)).toEqual([0, 0, 0, 0]);
  await a.actions.completeOnboarding({
    profile: { firstName: 'Sam', age: 40, heightCm: 183, goalKg: lbToKg(300) }, prefs: { workoutDays: [2, 4, 6] }, health: { joints: ['knee'] },
    currentKg: lbToKg(432.4), firstTargetKg: lbToKg(400),
  });
  expect(sel.profile(a.s)).toMatchObject({ firstName: 'Sam', startingKg: lbToKg(432.4) });
  expect(sel.weight(a.s, '2026-01-05').current?.kg).toBeCloseTo(lbToKg(432.4));
  expect(sel.currentAge(a.s, '2027-02-01')).toBe(41);
  expect(sel.nextGoal(a.s, '2026-01-05')?.targetKg).toBeCloseTo(lbToKg(400));
});

it('2–4. completes a workout, records a machine, and finds the same weight next week', async () => {
  const a = await setup('2026-01-05T17:00:00');
  const id = await a.actions.saveMachine({ machine: press(), settings, workingLoad: 40, source: 'self' });
  const twin = await a.actions.saveMachine({ machine: press('Other gym'), settings, workingLoad: 70, source: 'self' });
  await a.actions.updatePrefs({ gymName: 'Home gym' });
  await a.actions.startWorkout('full');
  expect(item(a).st.phase).toBe('warmup');
  await a.actions.dispatch({ type: 'finish-warmup' });
  expect(item(a).it).toMatchObject({ machineId: id, load: 40, sets: 3 });
  await finishExercise(a, 'comfortable');
  // The row machine has no weight yet, so no set can be recorded and no number is invented.
  expect(item(a).it).toMatchObject({ exerciseId: 'seated-row', load: null });
  await a.actions.dispatch({ type: 'complete-set', now: 0 });
  expect(item(a).it.done).toHaveLength(0);
  while (item(a).st.phase === 'lift') await a.actions.dispatch({ type: 'skip' });
  await a.actions.finishWorkout();
  expect(a.s.sessions[0]).toMatchObject({ status: 'partial', state: null });
  expect(a.s.sets).toHaveLength(3);
  expect(a.s.milestones.find((m) => m.id === 'visits-1')?.achievedOn).toBe('2026-01-05');
  expect(sel.week(a.s, '2026-01-05').visits).toBe(1);

  a.at('2026-01-12T17:00:00');
  expect(sel.template(a.s)?.id).toBe('tpl_b');
  expect(sel.loadPlanFor(a.s, id)?.load).toBe(40);
  expect(sel.loadPlanFor(a.s, twin)?.load).toBe(70);
});

it('asks before adding weight, then remembers it only once it felt fine', async () => {
  const a = await setup('2026-01-05T17:00:00');
  const id = await a.actions.saveMachine({ machine: press(), settings, workingLoad: 40, source: 'professional' });
  const run = async (load: number | null, feel: 'comfortable' | 'difficult') => {
    await a.actions.startWorkout('short', 'tpl_a');
    await a.actions.dispatch({ type: 'finish-warmup' });
    if (load) await a.actions.dispatch({ type: 'set-load', load, confirmed: true });
    await finishExercise(a, feel);
    await a.actions.finishWorkout();
    a.wait(2 * 1440);
  };
  await a.actions.startWorkout('short', 'tpl_a');
  await a.actions.dispatch({ type: 'finish-warmup' });
  await expect(a.actions.dispatch({ type: 'set-load', load: 50 })).rejects.toThrow('yes first');
  await a.actions.discardWorkout();
  await run(50, 'difficult');
  expect(sel.loadPlanFor(a.s, id)?.load).toBe(40);
  for (let i = 0; i < 3; i++) await run(null, 'comfortable');
  expect(sel.loadPlanFor(a.s, id)?.review.kind).toBe('none');
  await a.actions.updateHealth({ progressionApproved: true });
  expect(sel.loadPlanFor(a.s, id)).toMatchObject({ load: 40, review: { kind: 'increase', to: 50 } });
  await run(50, 'comfortable');
  expect(sel.loadPlanFor(a.s, id)?.load).toBe(50);
  expect(a.s.workingWeights.map((w) => w.source)).toEqual(['professional', 'increase']);
});

it('keeps finished sets when a machine is taken mid-exercise', async () => {
  const a = await setup('2026-01-05T17:00:00');
  await a.actions.saveMachine({ machine: press(), settings, workingLoad: 40, source: 'self' });
  await a.actions.startWorkout('full');
  await a.actions.dispatch({ type: 'finish-warmup' });
  await a.actions.dispatch({ type: 'complete-set', now: 1 });
  await a.actions.dispatch({ type: 'swap', item: sel.sessionItem(a.s, { exerciseId: 'pec-deck', sets: 2, reps: 10, restSec: 60 }) });
  expect(item(a)).toMatchObject({ it: { exerciseId: 'pec-deck' }, st: { index: 1 } });
  expect(a.s.sets).toHaveLength(1);
  expect(a.s.results[0]).toMatchObject({ exerciseId: 'chest-press', completedSets: 1, skipped: false });
});

it('5–6. logs a meal in one step and plans dessert with no conditions', async () => {
  const a = await setup('2026-01-05T12:20:00');
  await a.actions.setPlan('2026-01-05', 'lunch', 'chicken-taco-bowl');
  let t = sel.today(a.s, a.clock.now);
  expect(t.next).toMatchObject({ kind: 'item', when: 'soon', item: { id: 'lunch', detail: 'Chicken taco bowl' } });
  const id = await a.actions.logMeal({ slot: 'lunch', mealId: 'chicken-taco-bowl', label: 'Chicken taco bowl' });
  await a.actions.setFullness(id, 'satisfied');
  await a.actions.setPlan('2026-01-05', 'sweet', 'sweet-brownie');
  a.at('2026-01-05T20:05:00');
  t = sel.today(a.s, a.clock.now);
  expect(t.items.find((x) => x.id === 'lunch')?.status).toBe('done');
  expect(t.next).toMatchObject({ item: { id: 'sweet', detail: 'Small brownie' } });
  expect(a.s.mealLogs[0].fullness).toBe('satisfied');
});

it('swaps a meal and remembers', async () => {
  const a = await setup();
  await a.actions.setPlan('2026-01-05', 'dinner', 'salmon-potatoes');
  const next = await a.actions.swapMeal('2026-01-05', 'dinner');
  expect(next?.slots).toContain('dinner');
  expect(next?.id).not.toBe('salmon-potatoes');
  expect(a.s.signals[0].mealId).toBe('salmon-potatoes');
  expect(a.s.plans).toHaveLength(1);
});

it('7. moves or rests a missed workout and never doubles the next one', async () => {
  const a = await setup('2026-01-05T17:00:00');
  await a.actions.moveWorkout('2026-01-05', '2026-01-06');
  expect([sel.gymDay(a.s, '2026-01-05'), sel.gymDay(a.s, '2026-01-06')]).toEqual([false, true]);
  await a.actions.moveWorkout('2026-01-06', null);
  expect([sel.gymDay(a.s, '2026-01-05'), sel.gymDay(a.s, '2026-01-06')]).toEqual([false, false]);
  a.at('2026-01-07T17:00:00');
  await a.actions.startWorkout('full');
  expect(sel.sessionState(sel.activeSession(a.s))!.items).toHaveLength(5);
});

it('8. rough day lightens today and leaves progress and tomorrow alone', async () => {
  const a = await setup('2026-01-05T16:30:00');
  await a.actions.logVisit({ date: '2026-01-04', minutes: 30, name: 'Gym visit' });
  const before = { sessions: a.s.sessions, milestones: a.s.milestones, weights: a.s.weights };
  await a.actions.startRoughDay();
  await a.actions.updateDay('2026-01-05', { simplified: true });
  const ids = sel.today(a.s, a.clock.now).items.map((i) => i.id);
  expect(ids).not.toContain('morning');
  expect(sel.today(a.s, a.clock.now).items.find((i) => i.id === 'gym')).toMatchObject({ optional: true });
  expect(sel.dayState(a.s, '2026-01-05').notifications).toBe('reduced');
  expect({ sessions: a.s.sessions, milestones: a.s.milestones, weights: a.s.weights }).toEqual(before);
  a.at('2026-01-06T08:00:00');
  expect(sel.dayState(a.s, '2026-01-06')).toMatchObject({ rough: false, simplified: false, notifications: 'normal' });
  expect(sel.today(a.s, a.clock.now).items.map((i) => i.id)).toContain('morning');
});

it('9. welcomes someone back after days away', async () => {
  const a = await setup('2026-01-05T08:00:00');
  await a.actions.checkIn('morning', 'good');
  a.at('2026-01-12T08:00:00');
  expect(sel.topInsight(a.s, a.clock.now)).toMatchObject({ topic: 'return' });
  await a.actions.checkIn('morning', 'okay');
  expect(a.s.milestones.find((m) => m.id === 'return-1')?.achievedOn).toBe('2026-01-12');
});

it('10. logs, edits and reviews weight', async () => {
  const a = await setup('2026-01-05T08:00:00');
  await a.actions.completeOnboarding({ profile: { firstName: 'Sam' }, prefs: {}, health: {}, currentKg: lbToKg(420), firstTargetKg: null });
  a.at('2026-01-19T08:00:00');
  await a.actions.saveWeight({ kg: lbToKg(414.8) });
  expect(a.s.milestones.find((m) => m.id === 'loss-5')?.achievedOn).toBe('2026-01-19');
  const entry = a.s.weights.find((w) => w.date === '2026-01-19')!;
  await a.actions.saveWeight({ id: entry.id, date: entry.date, kg: lbToKg(416) });
  expect(a.s.weights).toHaveLength(2);
  expect(a.s.milestones.find((m) => m.id === 'loss-5')?.achievedOn).toBe('2026-01-19');
  await a.actions.deleteWeight(entry.id);
  expect(a.s.weights).toHaveLength(1);
  await expect(a.actions.saveWeight({ kg: 5 })).rejects.toThrow('outside the range');
  await expect(a.actions.saveWeight({ kg: 180, date: '2026-02-01' })).rejects.toThrow('hasn’t happened');
});

it('11–12. reopens mid-workout from disk with the timer still right', async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'fitbritt-')), 'test.db');
  const a = await setup('2026-01-05T17:00:00', path);
  await a.actions.saveMachine({ machine: press(), settings, workingLoad: 40, source: 'self' });
  await a.actions.startWorkout('full');
  await a.actions.dispatch({ type: 'finish-warmup' });
  await a.actions.dispatch({ type: 'complete-set', now: a.clock.now.getTime() });
  const saved = item(a).st;
  await a.store.close();

  const b = await setup('2026-01-05T17:00:30', path);
  expect(sel.today(b.s, b.clock.now).next.kind).toBe('resume');
  expect(item(b).st).toEqual(saved);
  expect(restRemaining(item(b).st, b.clock.now.getTime())).toBe(60);
  expect(b.s.sets).toHaveLength(1);
  await b.actions.dispatch({ type: 'complete-set', now: 5 });
  expect(b.s.sets).toHaveLength(2);
  await b.store.close();
});

it('stops a workout for a symptom and silences exercise until cleared', async () => {
  const a = await setup('2026-01-05T17:00:00');
  await a.actions.startWorkout('full');
  await a.actions.stopForSymptom('Chest discomfort');
  expect(a.s.sessions[0]).toMatchObject({ status: 'stopped', stopReason: 'Chest discomfort' });
  expect(sel.gate(a.s).mode).toBe('hold');
  expect(sel.dayItems(a.s, '2026-01-07', a.clock.now).some((i) => i.id === 'gym')).toBe(false);
  await expect(a.actions.startWorkout('full')).rejects.toThrow('You stopped because');
  await a.actions.clearHold();
  expect(sel.gate(a.s).mode).toBe('open');
});

it('replaces ruled-out exercises in a workout', async () => {
  const a = await setup('2026-01-05T17:00:00');
  await a.actions.updateHealth({ blockedExercises: ['chest-press'] });
  await a.actions.startWorkout('full', 'tpl_a');
  const ids = sel.sessionState(sel.activeSession(a.s))!.items.map((i) => i.exerciseId);
  expect(ids).not.toContain('chest-press');
  expect(ids[0]).toBe('pec-deck');
});

it('plans a week and keeps one merged grocery list', async () => {
  const a = await setup('2026-01-05T09:00:00');
  await a.actions.planMeals('2026-01-05');
  expect(a.s.plans).toHaveLength(21);
  await a.actions.buildGroceries('2026-01-05');
  await a.actions.addGroceryItem('2026-01-07', 'Coffee', 'Pantry');
  const first = a.s.groceryItems.find((i) => !i.manual)!;
  await a.actions.updateGroceryItem(first, { have: true });
  await a.actions.buildGroceries('2026-01-05');
  expect(a.s.groceryLists).toHaveLength(1);
  expect(a.s.groceryItems.find((i) => i.id === first.id)?.have).toBe(true);
  expect(a.s.groceryItems.filter((i) => i.name === 'Coffee')).toHaveLength(1);
});

it('eases the following week after a hard one', async () => {
  const a = await setup('2026-01-11T18:00:00');
  await a.actions.saveReview('2026-01-05', 'overwhelming');
  expect(sel.simplerWeek(a.s, '2026-01-14')).toBe(true);
  expect(sel.simplerWeek(a.s, '2026-01-21')).toBe(false);
});

it('exports and restores everything, and refuses damaged files', async () => {
  const a = await setup();
  await a.actions.saveWeight({ kg: 190 });
  await a.actions.saveMachine({ machine: press(), settings, workingLoad: 40, source: 'self' });
  await a.actions.startWorkout('full');
  const text = JSON.stringify(createBackup(a.s, { 'a.jpg': 'AAAA' }));
  const b = await setup();
  await b.actions.saveWeight({ kg: 100 });
  await restoreBackup(b.store, parseBackup(text));
  expect(b.s).toEqual(a.s);
  expect(() => parseBackup('{}')).toThrow('isn’t a FitBritt backup');
  expect(() => parseBackup(JSON.stringify({ ...JSON.parse(text), schema: 99 }))).toThrow('newer version');
  expect(() => parseBackup(JSON.stringify({ ...JSON.parse(text), photos: { '../evil.jpg': '' } }))).toThrow('damaged');
  const bad = JSON.parse(text);
  bad.tables.weights[0].kg = 'heavy';
  await expect(restoreBackup(b.store, parseBackup(JSON.stringify(bad)))).rejects.toThrow();
  expect(b.s.weights).toHaveLength(1);
});
