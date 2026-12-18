import { addDays, atMinutes, minutesOfDay, toKey, weekday, type DateKey } from './dates';
import type { DayItem } from './day';
import type { DayState, Frequency, NotificationCategory, NotificationPreferences, NotificationRecord, UserPreferences } from './types';

export type ActionSet = 'meal' | 'gym' | 'checkin' | 'plain' | 'flex';
/** The buttons on each kind of reminder, main one first. `open` ones bring FitBritt to the front. */
export const BUTTONS: Record<ActionSet, { id: string; label: string; open: boolean }[]> = {
  meal: [{ id: 'done', label: 'Done', open: true }, { id: 'another', label: 'Show me another option', open: true }, { id: 'later', label: 'Remind me later', open: true }, { id: 'skip', label: 'Skip', open: false }],
  gym: [{ id: 'start', label: 'Open workout', open: true }, { id: 'later', label: 'Remind me later', open: true }, { id: 'skip', label: 'Skip', open: false }],
  checkin: [{ id: 'start', label: 'Check in', open: true }, { id: 'later', label: 'Remind me later', open: true }, { id: 'skip', label: 'Skip', open: false }],
  flex: [{ id: 'choose', label: 'Choose activity', open: true }, { id: 'later', label: 'Remind me later', open: true }, { id: 'rest', label: 'Rest today', open: false }],
  plain: [{ id: 'open', label: 'Open today’s plan', open: true }, { id: 'later', label: 'Remind me later', open: true }, { id: 'skip', label: 'Skip', open: false }],
};
export interface PlannedNotification {
  id: string; date: DateKey; minutes: number; category: NotificationCategory; itemId: string | null;
  title: string; body: string; actions: ActionSet; url: string;
}

/** Most reminders in one day. "Gentle" is the default, and you raise it yourself. */
export const DAILY_LIMIT: Record<Frequency, number> = { gentle: 3, steady: 5, full: 8 };
export const REDUCED_LIMIT = 1;
export const MIN_GAP = 25;
export const HORIZON_DAYS = 7;
/** iOS keeps at most 64 pending local notifications. */
export const MAX_PENDING = 60;

const PRIORITY: string[] = ['gym', 'flex', 'planned', 'dinner', 'evening', 'morning', 'lunch', 'weight', 'grocery', 'breakfast', 'prep', 'bedtime', 'movement'];

const pick = (options: string[], date: DateKey) => options[[...date].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % options.length];

const COPY: Record<string, (name: string, date: DateKey) => string> = {
  morning: (n, d) => pick([`Morning${n}. Let’s make one good decision.`, `Good morning${n}. Here’s an easy plan for today.`, `Morning${n}. One small thing at a time.`], d),
  return: (n) => `Missed yesterday? You’re here today${n}. Let’s keep moving.`,
  breakfast: () => 'Breakfast time. Something easy is ready to pick.',
  lunch: (_, d) => pick(['Lunch is coming up. Want to see what’s on the menu?', 'Lunch soon. Your pick is ready.'], d),
  dinner: (_, d) => pick(['Dinner’s coming up. Want to see the plan?', 'Dinner soon. Let’s keep it simple.'], d),
  prep: () => 'Busy afternoon? Let’s figure out dinner before you’re starving.',
  gym: (_, d) => pick(['Gym day. Your workout is ready.', 'Gym today. Just show up, and we’ll handle the plan.'], d),
  movement: () => 'Want to stretch your legs for a few minutes? Totally optional.',
  flex: (n) => `Morning${n}. What kind of movement fits today?`,
  evening: () => 'How did today go? Take 20 seconds to check in.',
  weight: () => 'Weigh-in day, if you’re up for it. It’s just one data point.',
  grocery: () => 'Want to line up next week’s meals? It only takes a few taps.',
  bedtime: () => 'Time to wind down. Tomorrow starts with tonight.',
};

export const inQuietHours = (m: number, p: Pick<NotificationPreferences, 'quietStart' | 'quietEnd'>) =>
  (p.quietStart === p.quietEnd ? false : p.quietStart < p.quietEnd ? m >= p.quietStart && m < p.quietEnd : m >= p.quietStart || m < p.quietEnd);

/** What the weekly rhythm says about one date, for reminders. */
export interface RhythmForDay {
  /** Something was already logged that day, so no more movement reminders. */
  moved: boolean;
  /** A flexible day nobody has decided yet: ask in the morning. */
  ask: boolean;
  /** Something picked or planned at a time, with its heads-up time. */
  planned: { minutes: number; title: string } | null;
}

export interface PlannerInput {
  now: Date; prefs: NotificationPreferences; schedule: UserPreferences; firstName: string;
  dayFor: (date: DateKey) => { items: DayItem[]; state: DayState };
  /** The rhythm's view of a date, when the rhythm is on. */
  rhythmFor?: (date: DateKey) => RhythmForDay;
  /** True when a reminder of this category shouldn't go out at this moment, as during a weekly rest. */
  quiet?: (at: Date, category: NotificationCategory) => boolean;
  records: readonly NotificationRecord[]; missedYesterday: boolean; weighedThisWeek: boolean; exerciseOpen: boolean;
}

/** The full set of reminders that should be pending right now. Running it twice gives the same answer. */
export function planNotifications(i: PlannerInput): PlannedNotification[] {
  const { prefs, schedule: s } = i;
  if (!prefs.enabled) return [];
  const today = toKey(i.now);
  const nowMin = minutesOfDay(i.now);
  const name = i.firstName ? ` ${i.firstName}` : '';
  const out: PlannedNotification[] = [];

  for (let d = 0; d < HORIZON_DAYS; d++) {
    const date = addDays(today, d);
    const { items, state } = i.dayFor(date);
    if (state.notifications === 'paused') continue;
    const status = (id: string) => items.find((x) => x.id === id)?.status;
    const pending = (id: string) => { const st = status(id); return st !== undefined && st !== 'done' && st !== 'skipped'; };
    const wd = weekday(date);
    const calm = state.rough || state.simplified;
    const rhythm = i.rhythmFor?.(date) ?? null;

    const all: { key: string; category: NotificationCategory; minutes: number; actions: ActionSet; url: string; itemId: string | null; when: boolean; copy?: string; text?: string }[] = [
      { key: 'morning', category: 'morning', minutes: s.wakeTime + 10, actions: 'checkin', url: '/', itemId: 'morning', when: pending('morning'), copy: d === 0 && i.missedYesterday ? 'return' : 'morning' },
      ...(['breakfast', 'lunch', 'dinner'] as const).map((id) => ({
        key: id, category: 'meal' as const, minutes: (id === 'breakfast' ? s.breakfastTime : id === 'lunch' ? s.lunchTime : s.dinnerTime) - 20,
        actions: 'meal' as const, url: '/', itemId: id, when: pending(id),
      })),
      { key: 'prep', category: 'prep', minutes: s.afternoonTime + 30, actions: 'plain', url: '/what-to-eat', itemId: 'dinner', when: pending('dinner') && !items.find((x) => x.id === 'dinner')?.mealId },
      { key: 'gym', category: 'gym', minutes: s.workoutTime - 45, actions: 'gym', url: '/workout', itemId: 'gym', when: pending('gym') && !calm && i.exerciseOpen },
      { key: 'movement', category: 'movement', minutes: s.afternoonTime, actions: 'plain', url: '/', itemId: null, when: !rhythm && !pending('gym') && status('gym') !== 'done' && !calm && i.exerciseOpen },
      { key: 'flex', category: 'gym', minutes: s.wakeTime + 30, actions: 'flex', url: '/?move=1', itemId: null, when: !!rhythm?.ask && !rhythm.moved && !calm && i.exerciseOpen },
      { key: 'planned', category: 'gym', minutes: rhythm?.planned?.minutes ?? -1, actions: 'plain', url: '/?move=1', itemId: null, when: !!rhythm?.planned && !rhythm.moved && !pending('gym') && !calm && i.exerciseOpen, text: rhythm?.planned ? `${rhythm.planned.title} is coming up. Whatever you do counts.` : undefined },
      { key: 'evening', category: 'evening', minutes: s.eveningTime, actions: 'checkin', url: '/check-in?kind=evening', itemId: 'evening', when: pending('evening') },
      { key: 'weight', category: 'weight', minutes: s.wakeTime + 45, actions: 'plain', url: '/log-weight', itemId: null, when: wd === 1 && !calm && !(d === 0 && i.weighedThisWeek) },
      { key: 'grocery', category: 'grocery', minutes: 10 * 60 + 30, actions: 'plain', url: '/plan-week', itemId: null, when: wd === 0 && !calm },
      { key: 'bedtime', category: 'bedtime', minutes: s.bedTime - 30, actions: 'plain', url: '/', itemId: null, when: true },
    ];

    const limit = state.notifications === 'reduced' ? REDUCED_LIMIT : DAILY_LIMIT[prefs.frequency];
    const chosen: PlannedNotification[] = [];
    const handled = (id: string) => i.records.find((r) => r.id === id && r.status !== 'scheduled');
    // Reminders that already fired or were handled today still count toward today's limit.
    let used = d === 0 ? all.filter((x) => x.when && prefs.categories[x.category as 'meal'] && x.minutes <= nowMin && !inQuietHours(x.minutes, prefs)).length : 0;
    used = Math.min(used, limit - 1);

    for (const x of [...all].sort((a, b) => PRIORITY.indexOf(a.key) - PRIORITY.indexOf(b.key))) {
      const id = `fb.${date}.${x.key}`;
      const record = handled(id);
      if (record?.status === 'done' || record?.status === 'skipped' || !x.when) continue;
      let { minutes } = x;
      const snoozed = record?.status === 'snoozed';
      if (snoozed) {
        const at = new Date(record.fireAt);
        if (toKey(at) !== date) continue;
        minutes = minutesOfDay(at);
      } else if (!prefs.categories[x.category as 'meal']) continue;
      if (minutes < 0 || minutes >= 1440 || inQuietHours(minutes, prefs)) continue;
      if (d === 0 && atMinutes(date, minutes) <= i.now) continue;
      // Weekly rest wins over everything, snoozes included.
      if (i.quiet?.(atMinutes(date, minutes), x.category)) continue;
      // A snooze is something the user asked for, so it skips the limit and spacing rules.
      if (!snoozed && (chosen.length + used >= limit || chosen.some((c) => Math.abs(c.minutes - minutes) < MIN_GAP))) continue;
      const body = x.text ?? COPY[x.copy ?? x.key](name, date);
      chosen.push({
        id, date, minutes, category: x.category, itemId: x.itemId, actions: x.actions, url: x.url,
        title: 'FitBritt', body: prefs.discreet ? 'You have a reminder.' : body,
      });
    }
    out.push(...chosen);
  }

  const soon = out.sort((a, b) => a.date.localeCompare(b.date) || a.minutes - b.minutes).slice(0, MAX_PENDING - 2);
  // Opening the app refreshes the week ahead. If that doesn't happen, two quiet nudges, then silence.
  for (const offset of [HORIZON_DAYS, HORIZON_DAYS * 2]) {
    const date = addDays(today, offset);
    const minutes = s.wakeTime + 60;
    if (!inQuietHours(minutes, prefs) && !i.quiet?.(atMinutes(date, minutes), 'return')) {
      soon.push({
        id: `fb.${date}.return`, date, minutes, category: 'return', itemId: null, actions: 'plain', url: '/', title: 'FitBritt',
        body: prefs.discreet ? 'You have a reminder.' : `Whenever you’re ready${name}, we’ll pick up right here.`,
      });
    }
  }
  return soon;
}

/**
 * What makes a pending reminder out of date. `zone` is empty on iOS, where reminders follow the wall clock by
 * themselves. Android fires at a fixed instant, so there the UTC offset is included and travel causes a reschedule.
 */
export const signature = (n: PlannedNotification, zone = '') => [n.date, n.minutes, n.body, n.actions, n.url, zone].join('|');
export const zoneOf = (n: PlannedNotification) => String(atMinutes(n.date, n.minutes).getTimezoneOffset());

/** Compares with what the phone already holds, so nothing is scheduled twice and finished items go away. */
export function diffNotifications(pending: { id: string; signature: string | null }[], desired: PlannedNotification[], zone: (n: PlannedNotification) => string = () => '') {
  const want = new Map(desired.map((n) => [n.id, n]));
  const mine = pending.filter((p) => p.id.startsWith('fb.'));
  const keep = new Set(mine.filter((p) => want.has(p.id) && signature(want.get(p.id)!, zone(want.get(p.id)!)) === p.signature).map((p) => p.id));
  return { cancel: [...new Set(mine.filter((p) => !keep.has(p.id)).map((p) => p.id))], schedule: desired.filter((n) => !keep.has(n.id)) };
}

export const TEST_ID = 'test.reminder';
export const TEST_DELAY_S = 10;
/** Tests come back sooner than a real snooze, so nobody has to wait around. */
export const TEST_SNOOZE_S = 60;
export type TestKind = 'meal' | 'gym' | 'checkin';
const TEST_COPY: Record<TestKind, string> = { meal: 'Test: dinner’s coming up.', gym: 'Test: gym day.', checkin: 'Test: how did today go?' };

/** A one-off reminder for checking the phone. Null when quiet hours are being tested and would hold it back. */
export function testReminder(kind: TestKind, now: Date, prefs: NotificationPreferences, quietHours: boolean, seconds = TEST_DELAY_S): { at: Date; body: string; actions: ActionSet } | null {
  const at = new Date(now.getTime() + seconds * 1000);
  if (quietHours && inQuietHours(minutesOfDay(at), prefs)) return null;
  return { at, body: prefs.discreet ? 'You have a reminder.' : TEST_COPY[kind], actions: kind };
}

/** When a snoozed reminder should come back, or null if that would land in quiet hours, tomorrow or a weekly rest. */
export function snoozeUntil(now: Date, prefs: NotificationPreferences, quiet?: (at: Date) => boolean): Date | null {
  const at = new Date(now.getTime() + prefs.snoozeMinutes * 60_000);
  return toKey(at) !== toKey(now) || inQuietHours(minutesOfDay(at), prefs) || quiet?.(at) ? null : at;
}
