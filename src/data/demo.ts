import { addDays, toKey, weekday } from '../domain/dates';
import { lbToKg } from '../domain/units';
import { createActions } from '../state/actions';
import { emptyDay } from './defaults';
import { newId, type Store } from './store';

/** Fictional data for looking around. It lives in its own database file and never mixes with real data. */
export async function seedDemo(store: Store, now: Date): Promise<void> {
  const today = toKey(now);
  const actions = createActions(store, () => now);
  const START = 70;
  const at = (date: string, hour: number) => `${date}T${String(hour).padStart(2, '0')}:00:00.000Z`;
  await actions.completeOnboarding({
    profile: { firstName: 'Alex', age: 38, heightCm: 180, startingKg: lbToKg(318), goalKg: lbToKg(240) },
    prefs: { foodLikes: ['chicken', 'taco'], gymName: 'Demo gym' }, health: { clearance: 'cleared', progressionApproved: true }, currentKg: null, firstTargetKg: lbToKg(300),
  });
  const machines: [string, string, number, number, string][] = [
    ['chest-press', 'Chest press', 40, 10, '4'], ['seated-row', 'Seated row', 50, 10, '3'], ['lat-pulldown', 'Lat pulldown', 60, 10, '5'],
    ['leg-curl', 'Leg curl', 45, 15, '2'], ['leg-press', 'Leg press', 90, 20, '6'], ['bicep-curl', 'Bicep curl', 25, 5, '3'],
  ];
  const ids = new Map<string, string>();
  for (const [exerciseId, name, load, increment, seat] of machines) {
    ids.set(exerciseId, await actions.saveMachine({
      machine: { exerciseId, name, gym: 'Demo gym', manufacturer: '', identifier: '', notes: '', photo: null },
      settings: { seat, pin: '', unit: 'lb', increment, availableLoads: [], recommendedLoad: null, approvedSets: null, approvedReps: null, needsHelp: false, count: null },
      workingLoad: load, source: 'professional',
    }));
  }
  const meals = ['breakfast-burrito', 'yogurt-berries', 'chicken-taco-bowl', 'turkey-sandwich', 'chicken-tacos', 'salmon-potatoes', 'steak-bowl', 'turkey-chili'];
  await store.write(async (r) => {
    let turn = 0;
    for (let i = START; i >= 1; i--) {
      const date = addDays(today, -i);
      const wd = weekday(date);
      if (i % 3 === 1) await r.weights.put({ id: newId('w'), date, loggedAt: at(date, 12), kg: lbToKg(318 - (START - i) * 0.17 + Math.sin(i * 1.7) * 1.3), note: '' });
      const gym = [1, 3, 5].includes(wd) && i % 11 !== 0;
      if (gym) {
        const template = ['tpl_a', 'tpl_b', 'tpl_c'][turn++ % 3];
        const id = newId('s');
        await r.sessions.put({ id, date, templateId: template, name: { tpl_a: 'Workout A: Upper body', tpl_b: 'Workout B: Lower body', tpl_c: 'Workout C: Full body' }[template]!, mode: i % 13 === 0 ? 'short' : 'full', status: i % 9 === 0 ? 'partial' : 'completed', startedAt: at(date, 22), endedAt: at(date, 23), minutes: 46 + (i % 12), stopReason: null, saunaMinutes: null, state: null });
        const used = { tpl_a: ['chest-press', 'seated-row', 'lat-pulldown', 'bicep-curl'], tpl_b: ['leg-curl', 'leg-press'], tpl_c: ['chest-press', 'lat-pulldown', 'leg-curl', 'leg-press'] }[template]!;
        for (const exerciseId of used) await r.results.put({ id: `${id}:${exerciseId}`, sessionId: id, exerciseId, machineId: ids.get(exerciseId)!, date, plannedSets: 3, completedSets: 3, load: machines.find((m) => m[0] === exerciseId)![2], unit: 'lb', feel: i % 4 ? 'comfortable' : 'easy', skipped: false });
      }
      if (i <= 45 && i % 8 !== 0) {
        for (const [slot, n] of [['breakfast', 0], ['lunch', 2], ['dinner', 4]] as const) {
          if ((i + n) % 5 === 0) continue;
          const mealId = meals[n + (i % (n === 4 ? 4 : 2))];
          await r.mealLogs.put({ id: newId('l'), date, slot, mealId, label: mealId.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase()), kind: 'planned', fullness: i % 3 ? 'satisfied' : null, loggedAt: at(date, 12 + n) });
        }
        await r.checkIns.put({ id: newId('c'), date, kind: 'evening', note: '', createdAt: at(date, 23) });
        await r.moods.put({ id: `${date}:evening`, date, mood: i % 10 === 0 ? 'low' : 'good', source: 'evening', createdAt: at(date, 23) });
      }
    }
    for (const n of [9, 24]) await r.days.put({ ...emptyDay(addDays(today, -n)), rough: true });
    for (const id of ['chicken-tacos', 'yogurt-berries', 'sweet-brownie']) await r.favorites.put({ mealId: id, createdAt: at(addDays(today, -3), 12) });
  });
  await actions.planMeals(today, 7);
  await actions.setPlan(today, 'sweet', 'sweet-choc-strawberries');
  await actions.syncMilestones();
  await actions.celebrate(store.snapshot.milestones.filter((m) => m.achievedOn).map((m) => m.id));
}
