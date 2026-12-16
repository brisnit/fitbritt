import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Store } from '../data/store';
import { atMinutes, daysBetween, toKey, weekStart, type DateKey } from '../domain/dates';
import { diffNotifications, planNotifications, signature, TEST_ID, TEST_SNOOZE_S, testReminder, zoneOf, type PlannedNotification, type TestKind } from '../domain/notifications';
import type { MealSlot, NotificationCategory } from '../domain/types';
import type { Actions } from '../state/actions';
import * as sel from '../state/selectors';

const supported = Platform.OS !== 'web';
const CHANNEL = 'reminders';
const android = Platform.OS === 'android';

export type PermissionState = 'granted' | 'denied' | 'ask' | 'unsupported';

export async function setupNotifications(): Promise<void> {
  if (!supported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (android) {
    /* eslint-disable import/namespace -- these enums exist; the rule can't read how this package builds them */
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT, lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
    });
    /* eslint-enable import/namespace */
  }
  // Done and Later open the app so the change is always saved. iOS doesn't guarantee background time for a button tap.
  const open = { opensAppToForeground: true };
  const quiet = { opensAppToForeground: false };
  const later = { identifier: 'later', buttonTitle: 'Remind me later', options: open };
  const skip = { identifier: 'skip', buttonTitle: 'Skip', options: quiet };
  const plan = { identifier: 'open', buttonTitle: 'Open today’s plan', options: open };
  await Promise.all([
    Notifications.setNotificationCategoryAsync('meal', [{ identifier: 'done', buttonTitle: 'Done', options: open }, { identifier: 'another', buttonTitle: 'Show me another option', options: open }, later, skip]),
    Notifications.setNotificationCategoryAsync('gym', [{ identifier: 'start', buttonTitle: 'Open workout', options: open }, later, skip]),
    Notifications.setNotificationCategoryAsync('checkin', [{ identifier: 'start', buttonTitle: 'Check in', options: open }, later, skip]),
    Notifications.setNotificationCategoryAsync('plain', [plan, later, skip]),
  ]);
}

export async function permissionState(): Promise<PermissionState> {
  if (!supported) return 'unsupported';
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'denied';
}
export async function requestPermission(): Promise<PermissionState> {
  if (!supported) return 'unsupported';
  const p = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return p.granted ? 'granted' : 'denied';
}

function trigger(at: Date): Notifications.NotificationTriggerInput {
  // iOS calendar triggers follow the phone's clock, so travel and daylight saving need no rescheduling.
  if (Platform.OS === 'ios') {
    return {
      type: Notifications.SchedulableTriggerInputTypes.CALENDAR, repeats: false,
      year: at.getFullYear(), month: at.getMonth() + 1, day: at.getDate(), hour: at.getHours(), minute: at.getMinutes(), second: at.getSeconds(),
    };
  }
  return { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL };
}

export function desiredNotifications(store: Store, now: Date): PlannedNotification[] {
  const s = store.snapshot;
  const p = sel.profile(s);
  if (!p.onboardedAt) return [];
  const today = toKey(now);
  const yesterday = toKey(atMinutes(today, -60));
  return planNotifications({
    now, prefs: sel.notificationPrefs(s), schedule: sel.prefs(s), firstName: p.firstName, records: s.notifications,
    dayFor: (date) => ({ items: sel.dayItems(s, date, now), state: sel.dayState(s, date) }),
    missedYesterday: sel.gymDay(s, yesterday) && daysBetween(toKey(new Date(p.onboardedAt)), yesterday) >= 0 && !s.sessions.some((x) => x.date === yesterday),
    weighedThisWeek: s.weights.some((w) => w.date >= weekStart(today)), exerciseOpen: sel.gate(s).mode !== 'hold',
  });
}

let running: Promise<void> = Promise.resolve();
/** Brings the phone's pending reminders in line with the plan. Runs one at a time, so two calls can't double up. */
export function syncNotifications(store: Store | null): Promise<void> {
  if (!supported) return Promise.resolve();
  running = running.catch(() => undefined).then(async () => {
    const pending = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => ({ id: n.identifier, signature: (n.content.data?.signature as string) ?? null }));
    const allowed = store && (await permissionState()) === 'granted';
    const desired = allowed ? desiredNotifications(store, new Date()) : [];
    const zone = android ? zoneOf : () => '';
    const { cancel, schedule } = diffNotifications(pending, desired, zone);
    for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id);
    for (const n of schedule) {
      await Notifications.scheduleNotificationAsync({
        identifier: n.id, trigger: trigger(atMinutes(n.date, n.minutes)),
        content: { title: n.title, body: n.body, categoryIdentifier: n.actions, data: { signature: signature(n, zone(n)), url: n.url, date: n.date, category: n.category, itemId: n.itemId } },
      });
    }
  });
  return running;
}

/** What the phone itself says is waiting, which is better proof than our own plan. */
export async function pendingReminders(): Promise<{ date: DateKey; minutes: number }[]> {
  if (!supported) return [];
  return (await Notifications.getAllScheduledNotificationsAsync())
    .filter((n) => n.identifier.startsWith('fb.'))
    .map((n) => { const [date, minutes] = String(n.content.data?.signature ?? '').split('|'); return { date, minutes: Number(minutes) }; })
    .sort((a, b) => a.date.localeCompare(b.date) || a.minutes - b.minutes);
}

/** Uses the same trigger, buttons and wording rules as a real reminder. Returns false if quiet hours hold it back. */
export async function sendTest(store: Store, kind: TestKind, quietHours: boolean, seconds?: number): Promise<boolean> {
  if (!supported) throw new Error('Reminders work on iPhone and Android, not in the browser.');
  await Notifications.cancelScheduledNotificationAsync(TEST_ID);
  const t = testReminder(kind, new Date(), sel.notificationPrefs(store.snapshot), quietHours, seconds);
  if (!t) return false;
  await Notifications.scheduleNotificationAsync({
    identifier: TEST_ID, trigger: trigger(t.at),
    content: { title: 'FitBritt', body: t.body, categoryIdentifier: t.actions, data: { kind, quietHours } },
  });
  return true;
}

/** Saves which button was used, so a test proves the tap was recorded even if the app was closed. */
async function handleTest(r: Notifications.NotificationResponse, store: Store, actions: Actions): Promise<string | null> {
  const data = r.notification.request.content.data as { kind: TestKind; quietHours: boolean };
  const button = r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER ? 'tap' : r.actionIdentifier;
  await Notifications.dismissNotificationAsync(TEST_ID);
  const back = button === 'later' && (await sendTest(store, data.kind, data.quietHours, TEST_SNOOZE_S));
  await actions.recordNotification({
    id: TEST_ID, date: toKey(new Date()), category: 'morning', itemId: button, fireAt: new Date().toISOString(),
    status: back ? 'snoozed' : button === 'skip' ? 'skipped' : 'done',
  });
  return button === 'skip' ? null : '/test-reminders';
}

const SLOTS = ['breakfast', 'lunch', 'dinner', 'sweet'];
let handled = '';

/** Carries out a tapped reminder button and returns the screen to show, if any. */
export async function handleResponse(r: Notifications.NotificationResponse, store: Store, actions: Actions): Promise<string | null> {
  const { identifier, content } = r.notification.request;
  if (!identifier.startsWith('fb.') && identifier !== TEST_ID) return null;
  const token = `${identifier}|${r.actionIdentifier}|${r.notification.date}`;
  if (handled === token) return null;
  handled = token;
  if (identifier === TEST_ID) return handleTest(r, store, actions);
  const data = content.data as { url?: string; date: DateKey; category: NotificationCategory; itemId: string | null };
  const record = { id: identifier, date: data.date, category: data.category, itemId: data.itemId };
  const slot = SLOTS.includes(data.itemId ?? '') ? (data.itemId as MealSlot) : null;
  await Notifications.dismissNotificationAsync(identifier);
  switch (r.actionIdentifier) {
    case 'done': {
      if (slot) {
        const plan = store.snapshot.plans.find((p) => p.date === data.date && p.slot === slot);
        const meal = plan && sel.mealById(store.snapshot)(plan.mealId);
        await actions.logMeal({ date: data.date, slot, mealId: meal?.id ?? null, label: meal?.name ?? 'Ate', kind: meal ? 'planned' : 'other' });
      }
      await actions.recordNotification({ ...record, fireAt: new Date().toISOString(), status: 'done' });
      return '/';
    }
    case 'another':
      if (slot) await actions.swapMeal(data.date, slot);
      return '/';
    case 'later':
      await actions.snooze(record);
      return null;
    case 'skip':
      await actions.recordNotification({ ...record, fireAt: new Date().toISOString(), status: 'skipped' });
      return null;
    case 'open':
      return '/';
    default:
      return data.url ?? '/';
  }
}

export function onNotificationResponse(listener: (r: Notifications.NotificationResponse) => void): () => void {
  if (!supported) return () => undefined;
  const last = Notifications.getLastNotificationResponse();
  if (last) { listener(last); Notifications.clearLastNotificationResponse(); }
  const sub = Notifications.addNotificationResponseReceivedListener(listener);
  return () => sub.remove();
}
