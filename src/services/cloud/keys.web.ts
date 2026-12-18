import type { TableRows } from '../../data/merge';
import { Idb, result } from '../../data/idb';
import { recall, remember } from '../small.web';

/**
 * What this browser remembers about the account: the backup key (as a key the page can use but never read
 * out), and the last version both sides agreed on, which is how a sync tells an edit from a deletion.
 */
export interface SyncState { rev: number; base: TableRows; at: string }
const db = new Idb('fitbritt-account', ['keys', 'sync']);

export const keysSupported = () => true;
export const getKey = async (user: string) => (await db.retry(['keys'], 'readonly', (s) => result(s('keys').get(user)))) as CryptoKey | undefined ?? null;
export const setKey = (user: string, key: CryptoKey) => db.retry(['keys'], 'readwrite', async (s) => { s('keys').put(key, user); });
export const getSync = async (user: string) => (await db.retry(['sync'], 'readonly', (s) => result(s('sync').get(user)))) as SyncState | undefined ?? null;
export const setSync = (user: string, state: SyncState) => db.retry(['sync'], 'readwrite', async (s) => { s('sync').put(state, user); });

/** Forgets the key and sync history. The data itself stays on the device. */
export async function forgetAccount(): Promise<void> {
  await db.retry(['keys', 'sync'], 'readwrite', async (s) => { s('keys').clear(); s('sync').clear(); });
}

/** Which account this device's data belongs to, so it can never be merged into somebody else's. */
export const linkedAccount = () => recall('account-link');
export const linkAccount = (user: string | null) => remember('account-link', user);
