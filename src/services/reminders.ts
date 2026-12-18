import type { Snapshot, Store } from '../data/store';
import { atMinutes, daysBetween, toKey, weekStart, type DateKey } from '../domain/dates';
import { planNotifications, type ActionSet, type PlannedNotification, type RhythmForDay } from '../domain/notifications';
import { quietDuringRest, restDates } from '../domain/rest';
import { reminderMinutes } from '../domain/rhythm';
import type { MealSlot, NotificationCategory } from '../domain/types';
import type { Actions } from '../state/actions';
import * as sel from '../state/selectors';

/** The reminder rules both the phone apps and the web app share. */
export function desiredNotifications(store: Store, now: Date, discreet?: boolean): PlannedNotification[] {
  const s = store.snapshot;
  const p = sel.profile(s);
  if (!p.onboardedAt) return [];
  const today = toKey(now);
  const yesterday = toKey(atMinutes(today, -60));
  const prefs = sel.notificationPrefs(s);
  const rest = sel.restSettings(s);
  return planNotifications({
    now, prefs: { ...prefs, discreet: discreet ?? prefs.discreet }, schedule: sel.prefs(s), firstName: p.firstName, records: s.notifications,
    dayFor: (date) => ({ items: sel.dayItems(s, date, now), state: sel.dayState(s, date) }),
    rhythmFor: sel.rhythm(s).enabled ? (date) => rhythmForDay(s, date) : undefined,
    quiet: (at, category) => !!sel.restNow(s, at) && quietDuringRest(category, rest),
    missedYesterday: !restDates(sel.restPeriodsFor(s, yesterday, yesterday)).has(yesterday) && sel.gymDay(s, yesterday) && daysBetween(toKey(new Date(p.onboardedAt)), yesterday) >= 0 && !s.sessions.some((x) => x.date === yesterday),
    weighedThisWeek: s.weights.some((w) => w.date >= weekStart(today)), exerciseOpen: sel.gate(s).mode !== 'hold',
  });
}

/** The rhythm's view of a date for reminders: ask on an undecided flexible day, give a heads-up for a planned one. */
function rhythmForDay(s: Snapshot, date: DateKey): RhythmForDay {
  const c = sel.rhythmDay(s, date);
  const moved = sel.movedOn(s, date);
  const picked = c.day.kind !== 'strength' ? c.day.activities.find((a) => a.type !== 'choose') : undefined;
  const at = picked ? reminderMinutes(picked, sel.prefs(s)) : null;
  return {
    moved,
    ask: c.day.kind === 'flexible' && c.status === 'flexible' && !c.override,
    planned: picked && at !== null && c.status !== 'rest' && c.status !== 'deferred' ? { minutes: at, title: picked.title } : null,
  };
}

export interface Reminder { id: string; date: DateKey; category: NotificationCategory; itemId: string | null; url?: string }
export interface WebReminder extends Reminder { body: string; buttons: ActionSet }

const SLOTS = ['breakfast', 'lunch', 'dinner', 'sweet'];

/** Carries out a reminder's button and returns the screen to show, if any. */
export async function applyReminder(button: string, r: Reminder, store: Store, actions: Actions): Promise<string | null> {
  const record = { id: r.id, date: r.date, category: r.category, itemId: r.itemId };
  const slot = SLOTS.includes(r.itemId ?? '') ? (r.itemId as MealSlot) : null;
  switch (button) {
    case 'done': {
      if (slot) {
        const plan = store.snapshot.plans.find((p) => p.date === r.date && p.slot === slot);
        const meal = plan && sel.mealById(store.snapshot)(plan.mealId);
        await actions.logMeal({ date: r.date, slot, mealId: meal?.id ?? null, label: meal?.name ?? 'Ate', kind: meal ? 'planned' : 'other' });
      }
      await actions.recordNotification({ ...record, fireAt: new Date().toISOString(), status: 'done' });
      return '/';
    }
    case 'another':
      if (slot) await actions.swapMeal(r.date, slot);
      return '/';
    case 'later':
      await actions.snooze(record);
      return null;
    case 'skip':
      await actions.recordNotification({ ...record, fireAt: new Date().toISOString(), status: 'skipped' });
      return null;
    case 'open':
      return '/';
    case 'choose':
      return '/?move=1';
    case 'rest':
      await actions.chooseToday(r.date, 'rest', null);
      await actions.recordNotification({ ...record, fireAt: new Date().toISOString(), status: 'done' });
      return null;
    default:
      return r.url ?? '/';
  }
}
