import { DEFAULT_PREFERENCES } from '../src/data/defaults';
import { MIGRATIONS } from '../src/data/migrations';
import { snake, TABLES } from '../src/data/schema';
import { SqlStore } from '../src/data/store';
import { upgradeRows } from '../src/data/upgrade';
import { atMinutes, minutesOfDay, toKey } from '../src/domain/dates';
import { snoozeUntil } from '../src/domain/notifications';
import { DEFAULT_REST, periodFrom, quietDuringRest, restAt, restPeriods, sunset } from '../src/domain/rest';
import { isStrengthSession, reminderMinutes, rhythmFromSchedule, timeText } from '../src/domain/rhythm';
import type { NotificationCategory, RestSettings, WorkoutSession } from '../src/domain/types';
import { applyReminder, desiredNotifications } from '../src/services/reminders';
import * as sel from '../src/state/selectors';
import { nodeDriver, setup } from './helpers/db';

// Tests run in America/New_York. 2026-01-05 is a Monday.
const NYC = { label: 'Test city', lat: 40.71, lon: -74.01 };
const hm = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
const minutesApart = (a: Date, b: Date) => Math.abs(a.getTime() - b.getTime()) / 60_000;
const rest = (patch: Partial<RestSettings> = {}): RestSettings => ({ ...DEFAULT_REST, enabled: true, ...patch });

async function ready(start = '2026-01-05T07:00:00') {
  const a = await setup(start);
  await a.store.write(async (r) => { const p = await r.profile.get('me'); await r.profile.put({ ...p!, firstName: 'Sam', onboardedAt: '2026-01-01T09:00:00.000Z', id: 'me' }); });
  await a.actions.updateNotificationPrefs({ enabled: true, frequency: 'full', quietStart: 23 * 60, quietEnd: 5 * 60, categories: { morning: true, prep: true, meal: true, gym: true, movement: true, evening: true, weight: true, grocery: true, bedtime: true } });
  return a;
}
const session = (id: string, date: string, extra: Partial<WorkoutSession> = {}): WorkoutSession => ({
  id, date, templateId: null, name: 'Workout A', mode: 'full', status: 'completed', startedAt: `${date}T06:00:00`, endedAt: `${date}T07:00:00`, minutes: 60, stopReason: null, saunaMinutes: null, state: null, ...extra,
});

describe('My Weekly Rhythm', () => {
  it('starts off, mirroring the gym days, so nothing changes for anyone until they choose', async () => {
    const a = await setup('2026-01-05T09:00:00');
    expect(sel.rhythm(a.s).enabled).toBe(false);
    expect(sel.rhythm(a.s).days.map((d) => d.kind)).toEqual(['flexible', 'strength', 'flexible', 'strength', 'flexible', 'strength', 'flexible']);
    expect(sel.gymDay(a.s, '2026-01-05')).toBe(true);
    expect(sel.gymDay(a.s, '2026-01-06')).toBe(false);
    expect(sel.gymTime(a.s, '2026-01-05')).toBe(DEFAULT_PREFERENCES.workoutTime);
  });

  it('activates the six-day preset without touching workouts, history or settings', async () => {
    const a = await setup('2026-01-05T09:00:00', undefined, 'strength-for-life');
    await a.store.write((r) => r.sessions.put(session('old', '2026-01-02')));
    const templates = JSON.stringify(a.s.templates);
    await a.actions.activateSixDay();
    const p = sel.prefs(a.s);
    expect(p.rhythm).toMatchObject({ enabled: true, preset: 'six-day', activeTarget: 6 });
    expect(p.workoutDays).toEqual([1, 3, 5]);
    expect(p.workoutTime).toBe(6 * 60);
    expect(p.weeklyTarget).toBe(3);
    expect(JSON.stringify(a.s.templates)).toBe(templates);
    expect(a.s.sessions).toHaveLength(1);
    const days = p.rhythm.days;
    expect(days.map((d) => d.kind)).toEqual(['flexible', 'strength', 'flexible', 'strength', 'flexible', 'strength', 'rest']);
    expect(days[1].activities[0]).toMatchObject({ title: 'Foundational Strength', templateId: 'tpl_a', time: 'specific', start: 360, places: ['gym'] });
    expect(days[3].activities[0]).toMatchObject({ title: 'Movement and Stability', templateId: 'tpl_b' });
    expect(days[5].activities[0]).toMatchObject({ title: 'Everyday Strength', templateId: 'tpl_c' });
    expect(days[2].activities[0]).toMatchObject({ type: 'choose', places: ['home', 'outdoors', 'gym'] });
    expect(days[6].label).toBe('Intentional rest day');
  });

  it('gives every day its own time, so gym days no longer share one', async () => {
    const a = await setup('2026-01-05T05:00:00', undefined, 'strength-for-life');
    await a.actions.activateSixDay();
    const wed = sel.rhythm(a.s).days[3];
    await a.actions.setRhythmDay(3, { ...wed, activities: [{ ...wed.activities[0], start: 17 * 60 + 30 }] });
    expect(sel.gymTime(a.s, '2026-01-05')).toBe(360);
    expect(sel.gymTime(a.s, '2026-01-07')).toBe(17 * 60 + 30);
    expect(sel.dayItems(a.s, '2026-01-07', new Date('2026-01-05T05:00:00')).find((i) => i.id === 'gym')?.minutes).toBe(17 * 60 + 30);
    expect(sel.dayItems(a.s, '2026-01-05', new Date('2026-01-05T05:00:00')).find((i) => i.id === 'gym')?.minutes).toBe(360);
  });

  it('changes one date without changing the usual week or the rotation', async () => {
    const a = await setup('2026-01-05T05:00:00', undefined, 'strength-for-life');
    await a.actions.activateSixDay();
    const mon = sel.rhythmDay(a.s, '2026-01-05');
    await a.actions.setDayOverride('2026-01-05', { ...mon.day, activities: [{ ...mon.day.activities[0], start: 12 * 60 }] });
    expect(sel.gymTime(a.s, '2026-01-05')).toBe(720);
    expect(sel.gymTime(a.s, '2026-01-12')).toBe(360);
    expect(sel.rhythmDay(a.s, '2026-01-05').status).toBe('rescheduled');
    expect(sel.template(a.s, '2026-01-05')?.id).toBe('tpl_a');
    await a.actions.clearDayOverride('2026-01-05');
    expect(sel.gymTime(a.s, '2026-01-05')).toBe(360);
  });

  it('defers one day: it stops being a gym day, and the next one is not doubled', async () => {
    const a = await setup('2026-01-05T05:00:00', undefined, 'strength-for-life');
    await a.actions.activateSixDay();
    await a.actions.setDayOverride('2026-01-05', sel.rhythmDay(a.s, '2026-01-05').usual, 'deferred');
    expect(sel.gymDay(a.s, '2026-01-05')).toBe(false);
    expect(sel.rhythmDay(a.s, '2026-01-05').status).toBe('deferred');
    const next = sel.nextStrengthDay(a.s, '2026-01-05', true)!;
    expect(next.date).toBe('2026-01-07');
    expect(next.day.activities).toHaveLength(1);
  });

  it('lets a flexible day be decided on the day, with a time, a window or none at all', async () => {
    const a = await setup('2026-01-06T07:00:00', undefined, 'strength-for-life');
    await a.actions.activateSixDay();
    expect(sel.rhythmDay(a.s, '2026-01-06').status).toBe('flexible');
    await a.actions.chooseToday('2026-01-06', 'walk', 20, { time: 'morning', start: null, end: null });
    const walk = sel.rhythmDay(a.s, '2026-01-06').day.activities[0];
    expect(walk).toMatchObject({ type: 'walk', minutes: 20, time: 'morning', title: 'Take a walk' });
    expect(timeText(walk)).toBe('Morning');
    await a.actions.chooseToday('2026-01-06', 'peloton', 30, { time: 'specific', start: 18 * 60, end: null });
    const ride = sel.rhythmDay(a.s, '2026-01-06').day.activities[0];
    expect(timeText(ride)).toBe('6:00 PM');
    expect(reminderMinutes(ride, sel.prefs(a.s))).toBe(18 * 60 - 15);
    expect(timeText({ ...ride, time: 'window', start: 7 * 60, end: 9 * 60 })).toBe('7:00 AM to 9:00 AM');
    await a.actions.chooseToday('2026-01-06', 'rest', null);
    expect(sel.rhythmDay(a.s, '2026-01-06').status).toBe('rest');
    await expect(a.actions.chooseToday('2026-01-06', 'walk', 0)).rejects.toThrow();
    // Six active days never make the strength workouts any harder.
    expect(JSON.stringify(a.s.templates)).toBe(JSON.stringify((await setup('2026-01-06T07:00:00', undefined, 'strength-for-life')).s.templates));
  });

  it('keeps several activities on one day while counting it as one active day', async () => {
    const a = await setup('2026-01-07T19:00:00', undefined, 'strength-for-life');
    await a.actions.activateSixDay();
    await a.store.write((r) => r.sessions.put(session('s1', '2026-01-05')));
    await a.actions.logActivity({ date: '2026-01-06', type: 'walk', minutes: 20 });
    await a.actions.logActivity({ date: '2026-01-06', type: 'peloton', minutes: 30 });
    await a.actions.logActivity({ date: '2026-01-07', type: 'kettlebell', minutes: 25, place: 'home' });
    const w = sel.thisWeek(a.s, '2026-01-07');
    expect(w.activeDays).toBe(3);
    expect(sel.activitiesOn(a.s, '2026-01-06')).toHaveLength(2);
    expect(w.cards[1].done).toEqual(['Walking', 'Peloton']);
    // A walk is never strength, and a home workout is never a gym visit.
    expect(w.strength).toBe(2);
    expect(w.gymVisits).toBe(1);
    expect(w.activeTarget).toBe(6);
  });

  it('never counts a walk or a swim as strength, or as a gym visit unless it was at the gym', async () => {
    expect(isStrengthSession(session('a', '2026-01-05'))).toBe(true);
    expect(isStrengthSession(session('b', '2026-01-05', { mode: 'visit', name: 'Walk' }))).toBe(false);
    expect(isStrengthSession(session('c', '2026-01-05', { mode: 'visit', name: 'Swim' }))).toBe(false);
    expect(isStrengthSession(session('d', '2026-01-05', { mode: 'visit', name: 'Strength' }))).toBe(true);
    const a = await setup('2026-01-07T19:00:00', undefined, 'strength-for-life');
    await a.actions.activateSixDay();
    await a.store.write((r) => r.sessions.put(session('w', '2026-01-06', { mode: 'visit', name: 'Walk' })));
    await a.actions.logActivity({ date: '2026-01-07', type: 'treadmill', place: 'gym' });
    const w = sel.thisWeek(a.s, '2026-01-07');
    expect(w).toMatchObject({ strength: 0, gymVisits: 1, activeDays: 2 });
  });

  it('treats a rest day as rest: it lowers that week’s active-day goal instead of counting against it', async () => {
    const a = await setup('2026-01-06T09:00:00', undefined, 'strength-for-life');
    await a.actions.activateSixDay();
    expect(sel.thisWeek(a.s, '2026-01-06').activeTarget).toBe(6);
    await a.actions.chooseToday('2026-01-06', 'rest', null);
    const w = sel.thisWeek(a.s, '2026-01-06');
    expect(w.restDays).toEqual(['2026-01-06', '2026-01-10']);
    expect(w.activeTarget).toBe(5);
  });

  it('logs activities quickly, for earlier days too, and never for the future', async () => {
    const a = await setup('2026-01-07T19:00:00');
    await a.actions.logActivity({ date: '2026-01-03', type: 'swim' });
    expect(a.s.activities[0]).toMatchObject({ date: '2026-01-03', type: 'swim', title: 'Swimming', minutes: null, distanceKm: null, effort: null, source: 'manual' });
    expect(a.s.activities[0].externalId).toBe(a.s.activities[0].id);
    await a.actions.logActivity({ date: '2026-01-07', type: 'outdoor-walk', minutes: 35, distanceKm: 3.2, effort: 'easy', comfort: 'comfortable', note: ' Around the park ' });
    expect(a.s.activities.find((x) => x.type === 'outdoor-walk')).toMatchObject({ distanceKm: 3.2, effort: 'easy', comfort: 'comfortable', note: 'Around the park' });
    await expect(a.actions.logActivity({ date: '2026-01-08', type: 'walk' })).rejects.toThrow('today or earlier');
    await expect(a.actions.logActivity({ date: '2026-01-07', type: 'jousting' as never })).rejects.toThrow();
    await expect(a.actions.logActivity({ date: '2026-01-07', type: 'walk', minutes: 900 })).rejects.toThrow();
  });

  it('saves activities on the device, so they’re there after the app reopens offline', async () => {
    const path = `/private/tmp/claude-501/fitbritt-rhythm-${process.pid}-${Date.now()}.db`;
    const a = await setup('2026-01-07T19:00:00', path);
    await a.actions.logActivity({ date: '2026-01-07', type: 'mobility', minutes: 10 });
    const again = await setup('2026-01-07T19:05:00', path);
    expect(again.s.activities.map((x) => x.type)).toEqual(['mobility']);
  });

  it('imports from a future health source only once, however many times it runs', async () => {
    const a = await setup('2026-01-07T19:00:00');
    const walk = { date: '2026-01-06', type: 'walk' as const, title: 'Walk', minutes: 30, distanceKm: 2.1, effort: null, comfort: null, place: null, note: '', source: 'apple-health' as const, externalId: 'HK-123', startedAt: '2026-01-06T12:00:00Z' };
    expect(await a.actions.importActivities([walk])).toBe(1);
    expect(await a.actions.importActivities([walk, { ...walk, externalId: 'HK-124' }])).toBe(1);
    expect(a.s.activities).toHaveLength(2);
    expect(await a.actions.importActivities([{ ...walk, source: 'manual' }])).toBe(0);
  });
});

describe('Shabbat Mode', () => {
  it('works out sunset on the device, close to published times', () => {
    // New York: about 8:31 PM on the summer solstice and 4:31 PM in mid-December.
    expect(minutesApart(sunset('2026-06-19', NYC.lat, NYC.lon)!, new Date('2026-06-19T20:31:00'))).toBeLessThanOrEqual(3);
    expect(minutesApart(sunset('2026-12-18', NYC.lat, NYC.lon)!, new Date('2026-12-18T16:31:00'))).toBeLessThanOrEqual(3);
    expect(sunset('2026-06-21', 78.2, 15.6)).toBeNull();
  });

  it('begins Friday evening and ends Saturday evening, at set times', () => {
    const p = periodFrom(rest(), '2026-01-09');
    expect([toKey(p.start), hm(p.start), toKey(p.end), hm(p.end)]).toEqual(['2026-01-09', '18:00', '2026-01-10', '19:00']);
    expect(restAt(rest(), new Date('2026-01-09T17:59:00'))).toBeNull();
    expect(restAt(rest(), new Date('2026-01-09T18:00:00'))).not.toBeNull();
    expect(restAt(rest(), new Date('2026-01-10T18:59:00'))).not.toBeNull();
    expect(restAt(rest(), new Date('2026-01-10T19:00:00'))).toBeNull();
    expect(restAt({ ...rest(), enabled: false }, new Date('2026-01-10T12:00:00'))).toBeNull();
  });

  it('follows sunset, with the user’s own offsets for the start and for nightfall', () => {
    const r = rest({ startMode: 'sunset', startOffset: 18, endMode: 'nightfall', nightfallMinutes: 42, place: NYC });
    const p = periodFrom(r, '2026-12-18');
    expect(minutesApart(p.start, new Date(sunset('2026-12-18', NYC.lat, NYC.lon)!.getTime() - 18 * 60_000))).toBe(0);
    expect(minutesApart(p.end, new Date(sunset('2026-12-19', NYC.lat, NYC.lon)!.getTime() + 42 * 60_000))).toBe(0);
    expect(p.bySunset).toBe(true);
    const plainSunset = periodFrom({ ...r, endMode: 'sunset' }, '2026-12-18');
    expect(minutesApart(plainSunset.end, sunset('2026-12-19', NYC.lat, NYC.lon)!)).toBe(0);
    // Without a location, it falls back to the set times rather than guessing.
    expect(hm(periodFrom({ ...r, place: null }, '2026-12-18').start)).toBe('18:00');
  });

  it('keeps to the local clock across daylight-saving changes', () => {
    // US clocks spring forward on 2026-03-08 and fall back on 2026-11-01.
    for (const fri of ['2026-03-06', '2026-03-13', '2026-10-30', '2026-11-06']) {
      const p = periodFrom(rest(), fri);
      expect([fri, hm(p.start), hm(p.end)]).toEqual([fri, '18:00', '19:00']);
    }
    const sun = (d: string) => minutesOfDay(sunset(d, NYC.lat, NYC.lon)!);
    // Sunset jumps about an hour later on the clock across the spring change, and earlier across the fall one.
    expect(sun('2026-03-13') - sun('2026-03-06')).toBeGreaterThan(55);
    expect(sun('2026-10-30') - sun('2026-11-06')).toBeGreaterThan(55);
    // A period across the spring-forward night: the clock times follow each day's own sunset, and the real
    // length is the clock span less the hour that was skipped.
    const across = periodFrom(rest({ startMode: 'sunset', endMode: 'nightfall', nightfallMinutes: 45, place: NYC, startDay: 6, endDay: 0 }), '2026-03-07');
    const span = (minutesOfDay(across.end) - minutesOfDay(across.start)) / 60;
    expect(Math.abs((across.end.getTime() - across.start.getTime()) - (24 + span - 1) * 3_600_000)).toBeLessThan(60_000);
    expect(minutesApart(across.end, new Date(sunset('2026-03-08', NYC.lat, NYC.lon)!.getTime() + 45 * 60_000))).toBe(0);
    expect(across.end.getHours()).toBe(19);
  });

  it('lists the periods in a range, and none when off', () => {
    expect(restPeriods(rest(), '2026-01-05', '2026-01-18').map((p) => p.startDate)).toEqual(['2026-01-09', '2026-01-16']);
    expect(restPeriods(DEFAULT_REST, '2026-01-05', '2026-01-18')).toEqual([]);
  });

  it('quiets exercise reminders always, and food or other reminders only if chosen', () => {
    const cats: NotificationCategory[] = ['gym', 'movement', 'return'];
    for (const c of cats) expect(quietDuringRest(c, rest({ keepFood: true, keepOther: true }))).toBe(true);
    expect(quietDuringRest('meal', rest({ keepFood: true }))).toBe(false);
    expect(quietDuringRest('meal', rest({ keepFood: false }))).toBe(true);
    expect(quietDuringRest('evening', rest({ keepOther: false }))).toBe(true);
    expect(quietDuringRest('evening', rest({ keepOther: true }))).toBe(false);
  });

  it('suppresses workout and movement reminders during Shabbat, and updates them when settings change', async () => {
    const a = await ready('2026-01-08T07:00:00');
    await a.actions.activateSixDay();
    const at = (n: { date: string; minutes: number }) => atMinutes(n.date, n.minutes);
    const inside = (n: { date: string; minutes: number }) => at(n) >= new Date('2026-01-09T18:00:00') && at(n) < new Date('2026-01-10T19:00:00');
    const before = desiredNotifications(a.store, new Date('2026-01-08T07:00:00'));
    expect(before.some((n) => inside(n) && n.category === 'evening')).toBe(true);

    await a.actions.updateRest({ enabled: true, keepFood: true, keepOther: false });
    const during = desiredNotifications(a.store, new Date('2026-01-08T07:00:00')).filter(inside);
    expect(during.length).toBeGreaterThan(0);
    expect(during.every((n) => n.category === 'meal' || n.category === 'prep' || n.category === 'grocery')).toBe(true);

    await a.actions.updateRest({ keepFood: false });
    expect(desiredNotifications(a.store, new Date('2026-01-08T07:00:00')).filter(inside)).toEqual([]);
    // Outside rest, everything is as before.
    expect(desiredNotifications(a.store, new Date('2026-01-08T07:00:00')).some((n) => n.id.startsWith('fb.2026-01-09.gym'))).toBe(true);
  });

  it('never schedules a workout during rest, or a make-up workout when it ends', async () => {
    const a = await ready('2026-01-08T07:00:00');
    await a.actions.activateSixDay();
    await a.actions.updateRest({ enabled: true });
    // Even a gym day placed on Saturday is not a gym day inside Shabbat.
    const fri = sel.rhythm(a.s).days[5];
    await a.actions.setRhythmDay(6, fri);
    expect(sel.gymDay(a.s, '2026-01-10')).toBe(false);
    expect(sel.rhythmDay(a.s, '2026-01-10').status).toBe('shabbat');
    expect(sel.nextStrengthDay(a.s, '2026-01-09')?.date).toBe('2026-01-12');
    expect(sel.moveTargets(a.s, '2026-01-09')).not.toContain('2026-01-10');
    const plan = desiredNotifications(a.store, new Date('2026-01-08T07:00:00'));
    expect(plan.some((n) => n.date === '2026-01-10' && (n.category === 'gym' || n.category === 'movement'))).toBe(false);
    // Sunday morning after Shabbat: no "missed yesterday" message.
    expect(desiredNotifications(a.store, new Date('2026-01-11T05:00:00')).some((n) => n.body.includes('Missed yesterday'))).toBe(false);
  });

  it('never lets a snooze land inside the rest period', async () => {
    const prefs = { ...(await ready()).s.notificationPrefs[0], snoozeMinutes: 30 };
    const quiet = (at: Date) => !!restAt(rest(), at) && quietDuringRest('gym', rest());
    expect(snoozeUntil(new Date('2026-01-09T17:45:00'), prefs, quiet)).toBeNull();
    expect(snoozeUntil(new Date('2026-01-09T17:00:00'), prefs, quiet)).not.toBeNull();
    const a = await ready('2026-01-09T17:45:00');
    await a.actions.updateRest({ enabled: true });
    expect(await a.actions.snooze({ id: 'fb.2026-01-09.gym', date: '2026-01-09', category: 'gym', itemId: 'gym' })).toBe(false);
  });

  it('accepts only sensible settings, and keeps the location rounded', async () => {
    const a = await setup();
    await expect(a.actions.updateRest({ startOffset: 500 })).rejects.toThrow();
    await expect(a.actions.updateRest({ place: { label: 'x', lat: 200, lon: 0 } })).rejects.toThrow();
    await a.actions.updateRest({ place: { label: 'Home', lat: 40.712776, lon: -74.005974 } });
    expect(sel.restSettings(a.s).place).toEqual({ label: 'Home', lat: 40.71, lon: -74.01 });
  });

  it('uses general language when chosen', async () => {
    const a = await setup();
    await a.actions.updateRest({ enabled: true, wording: 'rest' });
    await a.actions.activateSixDay();
    expect(sel.rhythmDay(a.s, '2026-01-10').status).toBe('rest');
  });
});

describe('flexible-day reminders', () => {
  it('asks in the morning, gives a heads-up once chosen, and stops once something is logged', async () => {
    const a = await ready('2026-01-06T05:00:00');
    await a.actions.activateSixDay();
    const now = new Date('2026-01-06T05:00:00');
    const ask = desiredNotifications(a.store, now, false).find((n) => n.id === 'fb.2026-01-06.flex');
    expect(ask).toMatchObject({ actions: 'flex', body: 'Morning Sam. What kind of movement fits today?' });
    expect(desiredNotifications(a.store, now).some((n) => n.id === 'fb.2026-01-06.movement')).toBe(false);

    await a.actions.chooseToday('2026-01-06', 'walk', 20, { time: 'specific', start: 12 * 60, end: null });
    const plan = desiredNotifications(a.store, now, false);
    expect(plan.some((n) => n.id === 'fb.2026-01-06.flex')).toBe(false);
    expect(plan.find((n) => n.id === 'fb.2026-01-06.planned')).toMatchObject({ minutes: 12 * 60 - 15, body: 'Take a walk is coming up. Whatever you do counts.' });

    await a.actions.logActivity({ date: '2026-01-06', type: 'walk', minutes: 20 });
    expect(desiredNotifications(a.store, now).some((n) => n.date === '2026-01-06' && (n.id.endsWith('.planned') || n.id.endsWith('.flex')))).toBe(false);
  });

  it('turns “Rest today” from a reminder into a rest day', async () => {
    const a = await ready('2026-01-06T07:30:00');
    await a.actions.activateSixDay();
    await applyReminder('rest', { id: 'fb.2026-01-06.flex', date: '2026-01-06', category: 'gym', itemId: null }, a.store, a.actions);
    expect(sel.rhythmDay(a.s, '2026-01-06').status).toBe('rest');
  });
});

describe('older data', () => {
  it('upgrades a phone database: the rhythm and rest start off, and gym days stay', async () => {
    const d = nodeDriver();
    for (const sql of MIGRATIONS.slice(0, 4)) await d.exec(sql);
    await d.exec('PRAGMA user_version = 4');
    const { rhythm: _r, rest: _rest, ...old } = { ...DEFAULT_PREFERENCES, workoutDays: [2, 4], workoutTime: 7 * 60, approach: 'classic' };
    const cols = Object.keys(old);
    const value = (v: unknown) => (typeof v === 'boolean' ? (v ? 1 : 0) : v !== null && typeof v === 'object' ? JSON.stringify(v) : v) as never;
    await d.run(`INSERT INTO ${TABLES.preferences.name} (id, ${cols.map(snake).join(', ')}) VALUES (?, ${cols.map(() => '?').join(', ')})`, ['me', ...cols.map((c) => value((old as Record<string, unknown>)[c]))]);
    const store = await SqlStore.open(d);
    const p = store.snapshot.preferences[0];
    expect(p.rhythm).toEqual({ enabled: false, days: [], activeTarget: 6, preset: null });
    expect(p.rest).toEqual(DEFAULT_REST);
    expect(p.workoutDays).toEqual([2, 4]);
    expect(store.snapshot.activities).toEqual([]);
    expect(rhythmFromSchedule(p).days.map((x) => x.kind)).toEqual(['flexible', 'flexible', 'strength', 'flexible', 'strength', 'flexible', 'flexible']);
    await expect(d.exec("INSERT INTO activities (id, date, type, title, note, source, external_id, created_at) VALUES ('a', '2026-01-01', 'jousting', 'x', '', 'manual', 'a', 'x')")).rejects.toThrow();
  });

  it('upgrades browser storage and older backups the same way', () => {
    const t = upgradeRows({ preferences: [{ id: 'me', workoutDays: [1] }] } as never, 4) as unknown as Record<string, Record<string, unknown>[]>;
    expect(t.preferences[0]).toMatchObject({ rhythm: { enabled: false, days: [], activeTarget: 6, preset: null }, rest: DEFAULT_REST, workoutDays: [1] });
  });
});
