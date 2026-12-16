import { createBackup, parseBackup, restoreBackup } from '../src/data/backup';
import { migrate, MIGRATIONS } from '../src/data/migrations';
import { monthGrid, shiftMonth, weekday } from '../src/domain/dates';
import * as sel from '../src/state/selectors';
import { nodeDriver, setup } from './helpers/db';

const NOW = '2026-01-08T18:00:00'; // A Thursday
const WEEK = '2026-01-05';
type App = Awaited<ReturnType<typeof setup>>;
const visits = (a: App) => ({ today: sel.week(a.s, '2026-01-08').visits, review: sel.review(a.s, WEEK, '2026-01-08').visits, active: sel.allActiveDates(a.s) });
const log = (a: App, x: Partial<Parameters<App['actions']['logVisit']>[0]> = {}) => a.actions.logVisit({ minutes: 30, name: 'Gym visit', ...x });

describe('weekly goal', () => {
  it('starts at three and doesn’t follow the gym days', async () => {
    const a = await setup(NOW);
    expect(sel.week(a.s, '2026-01-08').target).toBe(3);
    await a.actions.updatePrefs({ workoutDays: [1, 2, 3, 4, 5] });
    expect(sel.week(a.s, '2026-01-08').target).toBe(3);
    await a.actions.updatePrefs({ weeklyTarget: 2 });
    expect([sel.week(a.s, '2026-01-08').target, sel.review(a.s, WEEK, '2026-01-08').target, sel.prefs(a.s).workoutDays.length]).toEqual([2, 2, 5]);
  });
  it.each([['[1,3,5]', 3], ['[2,4]', 2], ['[6]', 1], ['[]', 0], ['[0,1,2,3,4,5,6]', 7]])('keeps what an existing person had: %s', async (days, target) => {
    const d = nodeDriver();
    await d.exec(MIGRATIONS[0]);
    await d.exec('PRAGMA user_version = 1');
    await d.exec(`INSERT INTO user_preferences VALUES ('me','imperial','dark',1,'${days}',1020,420,1350,480,750,1110,1200,900,1290,'[]','[]','[]','My gym',1,7)`);
    await d.exec("INSERT INTO weight_entries (id, date, logged_at, kg, note) VALUES ('w','2026-01-01','x',190,'')");
    await migrate(d);
    expect((await d.all('SELECT workout_days, weekly_target, gym_name, hide_weight FROM user_preferences'))[0]).toEqual({ workout_days: days, weekly_target: target, gym_name: 'My gym', hide_weight: 1 });
    expect(await d.all('SELECT kg FROM weight_entries')).toEqual([{ kg: 190 }]);
  });
  it('restores a backup made before the goal existed', async () => {
    const a = await setup(NOW);
    await a.actions.updatePrefs({ workoutDays: [2, 4] });
    const old = JSON.parse(JSON.stringify(createBackup(a.s)));
    old.schema = 1; delete old.tables.preferences[0].weeklyTarget;
    const b = await setup(NOW);
    await restoreBackup(b.store, parseBackup(JSON.stringify(old)));
    expect(sel.prefs(b.s)).toMatchObject({ workoutDays: [2, 4], weeklyTarget: 2 });
  });
});

describe('logging workouts', () => {
  it('counts a past workout everywhere at once, on its own day', async () => {
    const a = await setup(NOW);
    expect(await log(a, { date: '2026-01-06', minutes: 45, name: 'Swim' })).toBe('saved');
    expect(a.s.sessions[0]).toMatchObject({ date: '2026-01-06', minutes: 45, name: 'Swim' });
    expect(visits(a)).toEqual({ today: 1, review: 1, active: ['2026-01-06'] });
    expect(a.s.milestones.find((m) => m.id === 'visits-1')?.achievedOn).toBe('2026-01-06');
  });
  it('doesn’t mistake older workouts for a comeback', async () => {
    const a = await setup(NOW);
    await a.actions.completeOnboarding({ profile: { firstName: 'Sam' }, prefs: {}, health: {}, currentKg: 190, firstTargetKg: null });
    await log(a, { date: '2025-12-20' });
    const back = () => a.s.milestones.find((m) => m.kind === 'return')?.achievedOn;
    expect(back()).toBeNull();
    a.at('2026-01-14T18:00:00');
    await log(a);
    expect(back()).toBe('2026-01-14');
  });
  it('stops accidental duplicates, including double taps, but allows a second on purpose', async () => {
    const a = await setup(NOW);
    expect((await Promise.all([log(a), log(a)])).sort()).toEqual(['duplicate', 'saved']);
    expect(await log(a, { minutes: 60, name: 'Strength' })).toBe('duplicate');
    expect(await log(a, { name: 'Walk' })).toBe('saved');
    expect(await log(a, { again: true })).toBe('saved');
    expect(a.s.sessions).toHaveLength(3);
    expect(visits(a).today).toBe(1);
  });
  it('sees a finished guided workout as the same gym visit', async () => {
    const a = await setup(NOW);
    await a.actions.startWorkout('short');
    await a.actions.finishWorkout();
    expect(await log(a)).toBe('duplicate');
  });
  it('edits in place, and won’t quietly move one on top of another', async () => {
    const a = await setup(NOW);
    await log(a, { date: '2026-01-06' });
    await log(a, { date: '2026-01-07' });
    const { id } = a.s.sessions.find((x) => x.date === '2026-01-07')!;
    expect(await log(a, { id, date: '2026-01-07', minutes: 50 })).toBe('saved');
    expect(await log(a, { id, date: '2026-01-06' })).toBe('duplicate');
    expect(await log(a, { id, date: '2026-01-02', name: 'Class' })).toBe('saved');
    expect(a.s.sessions).toHaveLength(2);
    expect(a.s.sessions.find((x) => x.id === id)).toMatchObject({ date: '2026-01-02', name: 'Class', minutes: 30 });
    expect(visits(a)).toEqual({ today: 1, review: 1, active: ['2026-01-02', '2026-01-06'] });
  });
  it('moves and removes a guided workout along with its exercises', async () => {
    const a = await setup(NOW);
    await a.actions.startWorkout('short');
    await a.actions.dispatch({ type: 'finish-warmup' });
    await a.actions.dispatch({ type: 'skip' });
    await a.actions.finishWorkout();
    const x = a.s.sessions[0];
    expect(a.s.results.length).toBeGreaterThan(0);
    await log(a, { id: x.id, date: '2026-01-05', minutes: 20, name: 'Walk' });
    expect(a.s.sessions[0]).toMatchObject({ name: x.name, mode: 'short', date: '2026-01-05', minutes: 20 });
    expect(a.s.results.every((r) => r.date === '2026-01-05')).toBe(true);
    await a.actions.deleteSession(x.id);
    expect([a.s.sessions, a.s.results, a.s.sets].map((t) => t.length)).toEqual([0, 0, 0]);
    expect(visits(a)).toEqual({ today: 0, review: 0, active: [] });
  });
  it('refuses future days, impossible lengths and workouts that are gone', async () => {
    const a = await setup(NOW);
    await expect(log(a, { date: '2026-01-09' })).rejects.toThrow('hasn’t happened');
    await expect(log(a, { minutes: 900 })).rejects.toThrow('4 hours');
    await expect(log(a, { id: 'nope' })).rejects.toThrow('any more');
    expect(a.s.sessions).toHaveLength(0);
  });
});

it('lays out months in whole weeks', () => {
  for (const m of ['2026-02', '2026-03', '2026-11', '2028-02']) {
    const g = monthGrid(m);
    expect(g.length % 7).toBe(0);
    expect(weekday(g[0])).toBe(1);
    expect(g[0] <= `${m}-01`).toBe(true);
    expect(g.filter((d) => d.startsWith(m)).length).toBe(new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate());
  }
  expect([shiftMonth('2026-01', -1), shiftMonth('2026-12', 1)]).toEqual(['2025-12', '2027-01']);
});
