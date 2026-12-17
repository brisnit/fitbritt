import { Idb, result } from '../data/idb';
import type { Store } from '../data/store';
import { atMinutes, minutesOfDay, toKey, type DateKey } from '../domain/dates';
import { BUTTONS, TEST_ID, TEST_SNOOZE_S, testReminder, type TestKind } from '../domain/notifications';
import type { Actions } from '../state/actions';
import * as sel from '../state/selectors';
import type { PermissionState } from './notifications';
import { installed, isApple } from './platform.web';
import { applyReminder, desiredNotifications, type WebReminder } from './reminders';

/**
 * A web app can't schedule its own reminders, so a small server sends them (see server/push.ts). The server only
 * ever gets times and random-looking keys. The words stay here, and public/sw.js looks them up when one arrives.
 */
interface Shown extends WebReminder { at: number; title: string; text: string; actions: { action: string; title: string }[] }
interface Device { id: string; secret: string; code: string }

const db = new Idb('fitbritt-push', ['push']);
const get = <T>(key: string) => db.retry(['push'], 'readonly', (store) => result(store('push').get(key))) as Promise<T | undefined>;
const set = (key: string, value: unknown) => db.retry(['push'], 'readwrite', async (store) => { store('push').put(value, key); });

const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const subscription = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null;

let serverKey: string | null = null;
/** The server's public key, or null while reminders aren't switched on for this site. */
async function fetchKey(): Promise<string | null> {
  if (!serverKey) {
    const r = await fetch('/api/push').catch(() => { throw new Error('Reminders need a connection to set up. Try again when you’re online.'); });
    serverKey = r.ok ? ((await r.json()) as { key: string }).key : null;
  }
  return serverKey;
}

export const setupNotifications = async () => undefined;

export async function permissionState(): Promise<PermissionState> {
  if (!able()) return isApple() && !installed() ? 'install' : 'unsupported';
  if (isApple() && !installed()) return 'install';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission === 'granted' && (await get<Device>('device')) && (await subscription())) return 'granted';
  return (await fetchKey().catch(() => 'offline')) ? 'ask' : 'off';
}

export async function requestPermission(): Promise<PermissionState> {
  if (!able()) return permissionState();
  if ((await Notification.requestPermission()) !== 'granted') return 'denied';
  const device = await get<Device>('device');
  return device ? connectReminders(device.code) : 'code';
}

const bytes = (base64: string) => Uint8Array.from(atob(base64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const random = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function call(method: 'POST' | 'DELETE', body: object): Promise<void> {
  // keepalive lets it finish after the app is put away.
  const r = await fetch('/api/push', { method, keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .catch(() => { throw new Error('Couldn’t reach the reminder service. Check your connection and try again.'); });
  if (r.status === 401) throw new Error('That code didn’t match. Check it and try again.');
  if (!r.ok) throw new Error('Reminders couldn’t be set up just now. Everything else still works.');
}

export async function connectReminders(code: string): Promise<PermissionState> {
  const key = await fetchKey();
  if (!key) return 'off';
  const registration = await navigator.serviceWorker.ready;
  const sub = (await registration.pushManager.getSubscription()) ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }));
  const old = await get<Device>('device');
  const device: Device = { id: old?.id ?? random(), secret: old?.secret ?? random(), code: code.trim().toLowerCase() };
  await call('POST', { code: device.code, device: device.id, subscription: sub.toJSON(), items: [] });
  await set('device', device);
  await set('synced', null);
  return 'granted';
}

async function keyFor(device: Device, id: string, at: number): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${device.secret}|${id}|${at}`));
  return [...new Uint8Array(hash)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

const actionsFor = (buttons: WebReminder['buttons']) => BUTTONS[buttons].filter((b) => b.open).slice(0, 2).map((b) => ({ action: b.id, title: b.label }));
let test: (Omit<Shown, 'actions'>) | null = null;

async function sync(store: Store | null): Promise<void> {
  const device = able() ? await get<Device>('device') : undefined;
  const sub = device && Notification.permission === 'granted' ? await subscription() : null;
  if (!device || !sub) return;
  const now = new Date();
  const list: Omit<Shown, 'actions'>[] = [];
  if (store) {
    const real = new Map(desiredNotifications(store, now, false).map((n) => [n.id, n.body]));
    for (const n of desiredNotifications(store, now)) {
      list.push({ id: n.id, date: n.date, category: n.category, itemId: n.itemId, url: n.url, buttons: n.actions, at: atMinutes(n.date, n.minutes).getTime(), title: n.title, text: n.body, body: real.get(n.id) ?? n.body });
    }
    if (test && test.at > now.getTime()) list.push(test);
  }
  const shown: Record<string, Shown> = {};
  for (const n of list) shown[await keyFor(device, n.id, n.at)] = { ...n, actions: actionsFor(n.buttons) };
  // One that just went out can still be tapped, so the words for the last day stay.
  const before = (await get<Record<string, Shown>>('items')) ?? {};
  const recent = Object.entries(before).filter(([, n]) => n.at <= now.getTime() && n.at > now.getTime() - 86_400_000);
  await set('items', { ...Object.fromEntries(recent), ...shown });
  const items = Object.entries(shown).map(([key, n]) => ({ key, at: n.at })).sort((a, b) => a.at - b.at);
  const signature = JSON.stringify([sub.endpoint, items]);
  if ((await get<string>('synced')) === signature) return;
  await call('POST', { code: device.code, device: device.id, subscription: sub.toJSON(), items });
  await set('synced', signature);
}

let running: Promise<void> = Promise.resolve();
const enqueue = (store: Store | null) => { running = running.catch(() => undefined).then(() => sync(store)); return running; };
let waiting: { timer: ReturnType<typeof setTimeout>; store: Store | null } | null = null;
const flush = () => { if (!waiting) return; clearTimeout(waiting.timer); const { store } = waiting; waiting = null; void enqueue(store).catch(() => undefined); };
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

/** Several changes in a row become one request, sent after a short pause or when the app is put away. */
export async function syncNotifications(store: Store | null): Promise<void> {
  if (waiting) clearTimeout(waiting.timer);
  waiting = { store, timer: setTimeout(flush, 4000) };
}

export async function pendingReminders(): Promise<{ date: DateKey; minutes: number }[]> {
  if (!able() || Notification.permission !== 'granted') return [];
  const items = (await get<Record<string, Shown>>('items')) ?? {};
  return Object.values(items).filter((n) => n.at > Date.now() && n.id !== TEST_ID).sort((a, b) => a.at - b.at)
    .map((n) => ({ date: toKey(new Date(n.at)), minutes: minutesOfDay(new Date(n.at)) }));
}

export async function sendTest(store: Store, kind: TestKind, quietHours: boolean, seconds?: number): Promise<boolean> {
  const t = testReminder(kind, new Date(), sel.notificationPrefs(store.snapshot), quietHours, seconds);
  if (!t) return false;
  test = { id: TEST_ID, date: toKey(t.at), category: 'morning', itemId: null, url: `/test-reminders?kind=${kind}&quiet=${quietHours ? 1 : 0}`, buttons: t.actions, at: t.at.getTime(), title: 'FitBritt', text: t.body, body: t.body };
  await enqueue(store);
  return true;
}

export const reminderByKey = async (key: string): Promise<WebReminder | null> => (await get<Record<string, Shown>>('items'))?.[key] ?? null;

export async function actOnReminder(button: string, r: WebReminder, store: Store, actions: Actions): Promise<string> {
  if (r.id !== TEST_ID) return (await applyReminder(button, r, store, actions)) ?? '/';
  const back = button === 'later' && (await sendTest(store, r.buttons as TestKind, r.url?.endsWith('quiet=1') ?? false, TEST_SNOOZE_S));
  await actions.recordNotification({ id: TEST_ID, date: toKey(new Date()), category: 'morning', itemId: button, fireAt: new Date().toISOString(), status: back ? 'snoozed' : button === 'skip' ? 'skipped' : 'done' });
  return '/test-reminders';
}

export async function forgetReminders(): Promise<void> {
  if (!able()) return;
  const device = await get<Device>('device');
  if (!device) return;
  const sub = await subscription();
  await sub?.unsubscribe().catch(() => false); // From here nothing can arrive, even if the server can't be told.
  await call('DELETE', { code: device.code, device: device.id }).catch(() => undefined);
  await db.clear();
}

export const handleResponse = async () => null;
export const onNotificationResponse = () => () => undefined;
