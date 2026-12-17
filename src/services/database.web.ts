import { restoreBackup } from '../data/backup';
import type { Store } from '../data/store';
import { WebStore, type SafetyCopy } from '../data/webStore';
import { toKey } from '../domain/dates';
import { profile } from '../state/selectors';
import type { StorageStatus } from './database';
import { installed } from './platform.web';
import { remember, recall } from './small.web';

const NAMES = { real: 'fitbritt', demo: 'fitbritt-demo' };

/** Browsers don't offer the app a safe place for a key, so it can't add its own encryption. */
export const encrypted = false;

const opened = new Map<boolean, WebStore>();

export async function openStore(demo: boolean): Promise<Store> {
  const store = await WebStore.open(WebStore.database(demo ? NAMES.demo : NAMES.real));
  opened.set(demo, store);
  // iPhones pause hidden web apps, so a change made in another tab can be missed.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && opened.get(demo) === store) void store.catchUp().catch(() => undefined); });
  if (!demo && profile(store.snapshot).onboardedAt) void dailyCopy(store).catch(() => undefined);
  // In a plain browser tab some browsers ask the person first, so there it waits until there's data to protect.
  if (!demo && (installed() || profile(store.snapshot).onboardedAt)) void navigator.storage?.persist?.().catch(() => false);
  return store;
}

async function dailyCopy(store: WebStore) {
  const latest = (await store.copies()).find((c) => c.reason === 'daily');
  if (!latest || toKey(new Date(latest.savedAt)) !== toKey(new Date())) await store.saveCopy('daily');
}

export async function deleteStore(demo: boolean): Promise<void> {
  const db = WebStore.database(demo ? NAMES.demo : NAMES.real);
  await db.clear();
  await db.close();
  if (!demo) remember('last-backup', null);
}
export const deleteKey = async () => undefined;

export const isDemo = async () => recall('demo') === '1';
export const setDemoFlag = async (on: boolean) => remember('demo', on ? '1' : null);

const web = (store: Store) => (store instanceof WebStore ? store : null);
export const listCopies = async (store: Store): Promise<SafetyCopy[]> => (await web(store)?.copies()) ?? [];
export const keepCopy = async (store: Store, reason: SafetyCopy['reason']): Promise<void> => web(store)?.saveCopy(reason);
export async function restoreCopy(store: Store, id: string): Promise<void> {
  const copy = await web(store)!.readCopy(id);
  await keepCopy(store, 'restore');
  await restoreBackup(store, { app: 'fitbritt', schema: copy.schema, exportedAt: copy.savedAt, tables: copy.tables, photos: {} });
}

export async function storageStatus(): Promise<StorageStatus | null> {
  return { protected: (await navigator.storage?.persisted?.().catch(() => false)) ?? false, lastBackup: recall('last-backup') };
}
