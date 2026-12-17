import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Store } from '../data/store';
import { atMinutes, toKey, type DateKey } from '../domain/dates';
import { BUTTONS, diffNotifications, signature, TEST_ID, TEST_SNOOZE_S, testReminder, zoneOf, type TestKind } from '../domain/notifications';
import type { NotificationCategory } from '../domain/types';
import type { Actions } from '../state/actions';
import * as sel from '../state/selectors';
import { applyReminder, desiredNotifications, type WebReminder } from './reminders';

const CHANNEL = 'reminders';
const android = Platform.OS === 'android';

/** The last four only happen in the web app: it has to be on the home screen, reminders may not be switched on for the site, or a code is needed. */
export type PermissionState = 'granted' | 'denied' | 'ask' | 'unsupported' | 'install' | 'off' | 'code';

export async function setupNotifications(): Promise<void> {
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
  await Promise.all(Object.entries(BUTTONS).map(([set, buttons]) => Notifications.setNotificationCategoryAsync(set,
    buttons.map((b) => ({ identifier: b.id, buttonTitle: b.label, options: { opensAppToForeground: b.open } })))));
}

export async function permissionState(): Promise<PermissionState> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'denied';
}
export async function requestPermission(): Promise<PermissionState> {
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

let running: Promise<void> = Promise.resolve();
/** Brings the phone's pending reminders in line with the plan. Runs one at a time, so two calls can't double up. */
export function syncNotifications(store: Store | null): Promise<void> {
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
  return (await Notifications.getAllScheduledNotificationsAsync())
    .filter((n) => n.identifier.startsWith('fb.'))
    .map((n) => { const [date, minutes] = String(n.content.data?.signature ?? '').split('|'); return { date, minutes: Number(minutes) }; })
    .sort((a, b) => a.date.localeCompare(b.date) || a.minutes - b.minutes);
}

/** Uses the same trigger, buttons and wording rules as a real reminder. Returns false if quiet hours hold it back. */
export async function sendTest(store: Store, kind: TestKind, quietHours: boolean, seconds?: number): Promise<boolean> {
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
  await Notifications.dismissNotificationAsync(identifier);
  return applyReminder(r.actionIdentifier, { ...data, id: identifier }, store, actions);
}

export function onNotificationResponse(listener: (r: Notifications.NotificationResponse) => void): () => void {
  const last = Notifications.getLastNotificationResponse();
  if (last) { listener(last); Notifications.clearLastNotificationResponse(); }
  const sub = Notifications.addNotificationResponseReceivedListener(listener);
  return () => sub.remove();
}

/** The web app's reminder screen. Phones put these buttons on the reminder itself. */
export const reminderByKey = async (_key: string): Promise<WebReminder | null> => null;
export const actOnReminder = async (_button: string, _r: WebReminder, _store: Store, _actions: Actions): Promise<string> => '/';
/** Turns reminders on for the web app with its setup code. */
export const connectReminders = async (_code: string): Promise<PermissionState> => permissionState();
export const forgetReminders = async (): Promise<void> => syncNotifications(null);
