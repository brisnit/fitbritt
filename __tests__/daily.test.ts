import { DEFAULT_PREFERENCES, emptyDay } from '../src/data/defaults';
import { answer, insights, localCoach, QUESTIONS, respond, selectCoach } from '../src/domain/coach';
import { addDays, atMinutes, daysBetween, formatTime, weekStart } from '../src/domain/dates';
import { DAILY_LIMIT, diffNotifications, inQuietHours, planNotifications, signature, snoozeUntil, testReminder, zoneOf, type PlannerInput } from '../src/domain/notifications';
import { ENCOURAGEMENT, ROUGH_CHOICES, roughReply } from '../src/domain/roughDay';
import { formatHeight, formatWeight, fromDisplayWeight, kgToLb, lbToKg, parseWeight, toDisplayWeight } from '../src/domain/units';
import { averageEnding, dailyPoints, inRange, rollingAverage, summarizeWeight, trend } from '../src/domain/weight';
import type { NotificationPreferences, NotificationRecord, WeightEntry } from '../src/domain/types';
import * as sel from '../src/state/selectors';
import { setup } from './helpers/db';

const w = (date: string, kg: number, loggedAt = date): WeightEntry => ({ id: loggedAt, date, loggedAt, kg, note: '' });

describe('units', () => {
  it('round-trips weights people type, including above 400 lb', () => {
    for (let lb = 80; lb < 900; lb += 0.1) expect(toDisplayWeight(fromDisplayWeight(Math.round(lb * 10) / 10, 'imperial'), 'imperial')).toBe(Math.round(lb * 10) / 10);
    expect(formatWeight(lbToKg(432.4), 'imperial')).toBe('432.4 lb');
    expect(kgToLb(lbToKg(500))).toBeCloseTo(500);
    expect(formatHeight(182.88, 'imperial')).toBe('6′ 0″');
  });
  it('explains bad input', () => {
    expect(parseWeight('412.6', 'imperial')).toHaveProperty('kg');
    expect(parseWeight('412,6', 'imperial')).toHaveProperty('kg');
    for (const bad of ['', 'abc', '4', '4000']) expect(parseWeight(bad, 'imperial')).toHaveProperty('error');
  });
});

describe('weight trends', () => {
  it('averages only real measurements and leaves gaps empty', () => {
    const points = dailyPoints([w('2026-01-01', 200), w('2026-01-03', 198), w('2026-01-20', 196)]);
    expect(rollingAverage(points).map((p) => [p.date, p.kg])).toEqual([['2026-01-01', 200], ['2026-01-03', 199], ['2026-01-20', 196]]);
    expect(averageEnding(points, '2026-01-15')).toBeNull();
    expect(trend(points, '2026-01-20', 7)).toBeNull();
  });
  it('uses the latest weigh-in of a day', () => {
    expect(dailyPoints([w('2026-01-01', 200, '2026-01-01T07'), w('2026-01-01', 199, '2026-01-01T09')])).toEqual([{ date: '2026-01-01', kg: 199 }]);
  });
  it('summarizes change, trend, progress and ranges', () => {
    const entries = Array.from({ length: 40 }, (_, i) => w(addDays('2026-01-01', i), 200 - i * 0.1));
    const s = summarizeWeight(entries, 200, 180, '2026-02-09');
    expect(s.changeKg).toBeCloseTo(-3.9);
    expect(s.weekly).toBeCloseTo(-0.7);
    expect(s.monthly).toBeCloseTo(-3);
    expect(s.progress).toBeCloseTo(0.195);
    expect(inRange(dailyPoints(entries), '7d', '2026-02-09')).toHaveLength(7);
    expect(inRange(dailyPoints(entries), 'all', '2026-02-09')).toHaveLength(40);
  });
});

describe('dates', () => {
  it('counts calendar days across daylight saving', () => {
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
    expect(weekStart('2026-03-08')).toBe('2026-03-02');
    expect([formatTime(0), formatTime(750), formatTime(1290)]).toEqual(['12:00 AM', '12:30 PM', '9:30 PM']);
  });
});

const basePrefs: NotificationPreferences = {
  enabled: true, frequency: 'gentle', quietStart: 22 * 60, quietEnd: 6 * 60, snoozeMinutes: 30, discreet: false,
  categories: { morning: true, prep: true, meal: true, gym: true, movement: true, evening: true, weight: true, grocery: true, bedtime: true },
};

describe('notifications', () => {
  async function planner(start = '2026-01-07T06:00:00', patch: Partial<PlannerInput> = {}) {
    const a = await setup(start);
    const input = (): PlannerInput => ({
      now: a.clock.now, prefs: basePrefs, schedule: DEFAULT_PREFERENCES, firstName: 'Sam', missedYesterday: false, weighedThisWeek: false, exerciseOpen: true,
      records: a.s.notifications, dayFor: (d) => ({ items: sel.dayItems(a.s, d, a.clock.now), state: sel.dayState(a.s, d) }), ...patch,
    });
    const plan = (p: Partial<PlannerInput> = {}) => planNotifications({ ...input(), ...p });
    const on = (d: string, p: Partial<PlannerInput> = {}) => plan(p).filter((n) => n.date === d);
    return { a, plan, on };
  }
  it('stays within the daily limit at every frequency, spaced apart and outside quiet hours', async () => {
    const { plan } = await planner();
    for (const frequency of ['gentle', 'steady', 'full'] as const) {
      const all = plan({ prefs: { ...basePrefs, frequency } });
      expect(all.length).toBeLessThanOrEqual(60);
      for (const date of new Set(all.map((n) => n.date))) {
        const day = all.filter((n) => n.date === date);
        expect(day.length).toBeLessThanOrEqual(DAILY_LIMIT[frequency]);
        day.forEach((n, i) => { if (i) expect(n.minutes - day[i - 1].minutes).toBeGreaterThanOrEqual(25); expect(inQuietHours(n.minutes, basePrefs)).toBe(false); });
      }
    }
  });
  it('sends nothing when off, paused, or when a category is off', async () => {
    const { a, plan, on } = await planner();
    expect(plan({ prefs: { ...basePrefs, enabled: false } })).toEqual([]);
    expect(on('2026-01-07', { prefs: { ...basePrefs, categories: { ...basePrefs.categories, gym: false } } }).some((n) => n.category === 'gym')).toBe(false);
    await a.actions.updateDay('2026-01-07', { notifications: 'paused' });
    expect(on('2026-01-07')).toEqual([]);
    expect(on('2026-01-08').length).toBeGreaterThan(0);
  });
  it('never schedules twice, and cancels what is done', async () => {
    const { a, plan } = await planner();
    const first = plan();
    const pending = first.map((n) => ({ id: n.id, signature: signature(n) }));
    expect(new Set(first.map((n) => n.id)).size).toBe(first.length);
    expect(diffNotifications(pending, plan())).toEqual({ cancel: [], schedule: [] });
    await a.actions.logMeal({ slot: 'dinner', mealId: null, label: 'Chili' });
    const diff = diffNotifications([...pending, { id: 'other-app', signature: null }], plan());
    expect(diff.cancel).toContain('fb.2026-01-07.dinner');
    expect(diff.cancel).not.toContain('other-app');
  });
  it('does not exceed today’s limit by rescheduling after some have fired', async () => {
    const { on } = await planner('2026-01-07T17:30:00');
    expect(on('2026-01-07').length).toBeLessThanOrEqual(1);
  });
  it('snoozes, skips, and respects quiet hours', async () => {
    const { a, on } = await planner('2026-01-07T16:20:00');
    const rec: NotificationRecord = { id: 'fb.2026-01-07.gym', date: '2026-01-07', category: 'gym', itemId: 'gym', fireAt: '', status: 'scheduled' };
    expect(await a.actions.snooze(rec)).toBe(true);
    expect(on('2026-01-07').find((n) => n.category === 'gym')?.minutes).toBe(16 * 60 + 50);
    await a.actions.recordNotification({ ...rec, status: 'skipped' });
    expect(on('2026-01-07').some((n) => n.category === 'gym')).toBe(false);
    expect(snoozeUntil(new Date('2026-01-07T21:45:00'), basePrefs)).toBeNull();
  });
  it('goes quiet on a rough day, and holds gym prompts when exercise is paused', async () => {
    const { a, on, plan } = await planner();
    await a.actions.startRoughDay();
    expect(on('2026-01-07')).toHaveLength(1);
    expect(plan({ exerciseOpen: false }).some((n) => n.category === 'gym' || n.category === 'movement')).toBe(false);
  });
  it('sends a test in ten seconds, and lets quiet hours hold it back', () => {
    const day = new Date('2026-01-07T12:00:00'); const night = new Date('2026-01-07T21:59:55');
    expect(testReminder('gym', day, basePrefs, true)).toMatchObject({ at: new Date('2026-01-07T12:00:10'), actions: 'gym' });
    expect(testReminder('gym', night, basePrefs, true)).toBeNull();
    expect(testReminder('gym', night, basePrefs, false)).not.toBeNull();
    expect(testReminder('meal', day, { ...basePrefs, discreet: true }, false)?.body).toBe('You have a reminder.');
  });
  it('says nothing revealing on the lock screen in discreet mode', async () => {
    const { plan } = await planner();
    expect(new Set(plan({ prefs: { ...basePrefs, discreet: true } }).map((n) => n.body))).toEqual(new Set(['You have a reminder.']));
  });
  it('keeps wall-clock times across daylight saving and travel', async () => {
    const { plan } = await planner('2026-03-06T06:00:00');
    const mornings = plan().filter((n) => n.category === 'morning');
    expect(new Set(mornings.map((n) => n.minutes)).size).toBe(1);
    for (const n of mornings) expect(atMinutes(n.date, n.minutes).getHours()).toBe(7);
    // New York changes clocks on March 8, so the UTC offset moves but the local hour doesn't.
    expect(new Set(mornings.map(zoneOf)).size).toBe(2);
    const n = mornings[0];
    const pending = [{ id: n.id, signature: signature(n, '300') }];
    expect(diffNotifications(pending, [n], () => '300').schedule).toHaveLength(0);
    expect(diffNotifications(pending, [n], () => '480')).toMatchObject({ cancel: [n.id], schedule: [n] });
  });
});

describe('tone', () => {
  const banned = /\b(fail(ed|ure)?|cheat\w*|guilt\w*|punish\w*|burn (it )?off|start over|monday|streak|shame|lazy|earn(ed)?|make up for it by|skip (your )?(next )?meals?)\b/i;
  it('never shames or compensates on a rough day', () => {
    for (const { id } of ROUGH_CHOICES) for (const gymDay of [true, false]) {
      const r = roughReply(id, { gymDay, line: 0 });
      expect(`${r.title} ${r.body} ${r.actions.map((x) => x.label).join(' ')}`).not.toMatch(banned);
      expect(r.actions.length).toBeGreaterThan(0);
    }
    for (const line of ENCOURAGEMENT) expect(line).not.toMatch(banned);
  });
});

describe('coach', () => {
  it('answers every quick question with nothing recorded', async () => {
    const a = await setup();
    const f = sel.coachFacts(a.s, a.clock.now);
    for (const { id } of QUESTIONS) expect(answer(id, f).text.length).toBeGreaterThan(20);
    expect(insights(f)[0].topic).toBe('start');
  });
  it('puts safety first', async () => {
    const a = await setup();
    const f = sel.coachFacts(a.s, a.clock.now);
    expect(respond('my chest feels tight, chest pain during workout', f).topic).toBe('urgent');
    expect(respond('I don’t want to be here anymore', f).topic).toBe('crisis');
    expect(respond('how many calories should I eat', f).topic).toBe('medical');
    expect(respond('I totally fell off this week', f).topic).toBe('back');
    expect(respond('what’s for dinner', f).topic).toBe('eat');
  });
  it('never uses a remote coach without consent', () => {
    const remote = { id: 'ai', sendsDataOffDevice: true, reply: localCoach.reply };
    expect(selectCoach(remote, false)).toBe(localCoach);
    expect(selectCoach(remote, true)).toBe(remote);
  });
  it('hides weight when asked, and celebrates the week', async () => {
    const a = await setup('2026-01-09T20:00:00');
    for (const date of ['2026-01-05', '2026-01-07', '2026-01-09']) await a.actions.logVisit({ date, minutes: 45, name: 'Gym visit' });
    await a.actions.updatePrefs({ hideWeight: true });
    const f = sel.coachFacts(a.s, a.clock.now);
    expect(insights(f)[0].text).toContain('three times'.replace('three', '3'));
    expect(answer('how', f).text.toLowerCase()).not.toContain('weight');
  });
});

describe('weekly review', () => {
  it('reports what happened, with one idea and no weight talk', async () => {
    const a = await setup('2026-01-11T18:00:00');
    for (const date of ['2026-01-05', '2026-01-07', '2026-01-09']) await a.actions.logVisit({ date, minutes: 45, name: 'Gym visit' });
    await a.store.write(async (r) => { await r.days.put({ ...emptyDay('2026-01-06'), rough: true }); });
    await a.actions.logMeal({ date: '2026-01-08', slot: 'lunch', mealId: null, label: 'Chili' });
    const r = sel.review(a.s, '2026-01-05', '2026-01-11');
    expect(r).toMatchObject({ visits: 3, target: 3, mealsLogged: 1, daysRecovered: 1, headline: 'You showed up.', ideaId: 'plan-dinners' });
    expect(JSON.stringify(r)).not.toMatch(/weight|portion/i);
  });
  it('is kind about an empty week', async () => {
    const a = await setup('2026-01-11T18:00:00');
    expect(sel.review(a.s, '2026-01-05', '2026-01-11')).toMatchObject({ headline: 'Welcome back.', ideaId: 'one-checkin' });
  });
});
