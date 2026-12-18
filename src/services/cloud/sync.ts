import { createBackup, parseBackup, type Backup } from '../../data/backup';
import { mergeTables, sameTables, syncedPart, type TableRows } from '../../data/merge';
import { MIGRATIONS } from '../../data/migrations';
import { ALL_TABLES } from '../../data/schema';
import type { Repository, Snapshot, Store } from '../../data/store';
import { keepCopy } from '../database';
import { cloud } from './client';
import { getKey, getSync, linkAccount, linkedAccount, setKey, setSync } from './keys';
import { createVault, openVault, seal, unseal, type VaultHeader } from './vault';

interface Remote { rev: number; salt: string; iv: string; wrapped_key: string; key_iv: string; ciphertext: string; updated_at: string }
export interface SyncResult { rev: number; at: string; pulled: boolean; pushed: boolean }

/** Another device saved first. Merge again with what it saved. */
class Changed extends Error {}
/** Something changed on this device while syncing. Start over so it's included. */
class Moved extends Error {}
export class Locked extends Error { constructor() { super('Enter your backup passphrase on this device to turn on sync.'); } }

const NAMES = Object.keys(ALL_TABLES) as (keyof typeof ALL_TABLES)[];
const tablesOf = (s: Snapshot) => s as unknown as TableRows;
const header = (r: Remote): VaultHeader => ({ salt: r.salt, wrappedKey: r.wrapped_key, keyIv: r.key_iv });

/** Whose data is on this device: nobody's yet, this account's, or a different account's (then nothing syncs). */
export function linkFor(user: string): 'free' | 'mine' | 'other' {
  const link = linkedAccount();
  return !link ? 'free' : link === user ? 'mine' : 'other';
}

async function fetchRemote(user: string): Promise<Remote | null> {
  const { data, error } = await cloud().from('private_backups').select('rev, salt, iv, wrapped_key, key_iv, ciphertext, updated_at').eq('user_id', user).maybeSingle();
  if (error) throw new Error('Your backup couldn’t be reached. Check your connection and try again.');
  return data as Remote | null;
}
export const hasBackup = async (user: string) => !!(await fetchRemote(user));

async function upload(user: string, key: CryptoKey, head: VaultHeader, tables: TableRows, expected: number): Promise<number> {
  const body = JSON.stringify(createBackup(syncedPart(tables) as unknown as Snapshot));
  const sealed = await seal(key, body, user);
  const { data, error } = await cloud().rpc('save_backup', {
    expected, salt: head.salt, iv: sealed.iv, wrapped_key: head.wrappedKey, key_iv: head.keyIv, ciphertext: sealed.ciphertext,
  });
  if (error) {
    if (error.code === '40001' || error.message?.includes('backup changed')) throw new Changed();
    throw new Error('Your backup couldn’t be saved. Your data is safe on this device. Try again in a moment.');
  }
  return Number(data);
}

/** Replaces this device's data with the merged version, but only if nothing changed here since it was read. */
function apply(store: Store, read: Snapshot, tables: TableRows): Promise<void> {
  const backup: Backup = { app: 'fitbritt', schema: MIGRATIONS.length, exportedAt: new Date().toISOString(), tables: tables as Backup["tables"], photos: {} };
  return store.write(async (repos) => {
    if (store.snapshot !== read) throw new Moved();
    for (const name of [...NAMES].reverse()) await repos[name].clear();
    for (const name of NAMES) for (const row of backup.tables[name] ?? []) await (repos[name] as unknown as Repository<unknown>).put(row);
  });
}

/**
 * The first backup for this account. Before anything leaves the device, FitBritt keeps a full local copy
 * (Your data → Earlier copies), then encrypts everything here and uploads only the encrypted result.
 */
export async function setUpBackup(store: Store, user: string, passphrase: string): Promise<SyncResult> {
  if (linkFor(user) === 'other') throw new Error('This device’s data belongs to a different account, so it can’t be backed up to this one.');
  if (await fetchRemote(user)) throw new Error('This account already has a backup. Unlock it with its passphrase instead.');
  await keepCopy(store, 'account');
  const { header: head, key } = await createVault(passphrase);
  const tables = tablesOf(store.snapshot);
  const rev = await upload(user, key, head, tables, 0);
  await setKey(user, key);
  const at = new Date().toISOString();
  await setSync(user, { rev, base: syncedPart(tables), at });
  linkAccount(user);
  return { rev, at, pulled: false, pushed: true };
}

/** Opens an existing backup on this device, then combines it with what's here. Nothing is deleted the first time. */
export async function unlockBackup(store: Store, user: string, passphrase: string): Promise<SyncResult> {
  if (linkFor(user) === 'other') throw new Error('This device’s data belongs to a different account, so it can’t be combined with this one.');
  const remote = await fetchRemote(user);
  if (!remote) throw new Error('This account doesn’t have a backup yet.');
  const key = await openVault(passphrase, header(remote));
  await keepCopy(store, 'account');
  await setKey(user, key);
  linkAccount(user);
  return syncNow(store, user);
}

/** For a forgotten passphrase: removes the backup in the account so this device can start a new one. */
export async function removeBackup(user: string): Promise<void> {
  const { error } = await cloud().from('private_backups').delete().eq('user_id', user);
  if (error) throw new Error('The backup couldn’t be removed. Try again.');
}

export async function isUnlocked(user: string): Promise<boolean> {
  return !!(await getKey(user));
}

/** Pull, merge, push. Safe to call often: when nothing changed on either side, it only reads. */
export async function syncNow(store: Store, user: string): Promise<SyncResult> {
  if (linkFor(user) !== 'mine') throw new Error('This device isn’t linked to this account.');
  for (let attempt = 0; attempt < 4; attempt++) {
    const key = await getKey(user);
    if (!key) throw new Locked();
    const state = await getSync(user);
    const remote = await fetchRemote(user);
    if (!remote) throw new Error('The backup in your account was removed, maybe from another device. Set up a new one to keep backing up.');
    const read = store.snapshot;
    const local = tablesOf(read);
    const at = new Date().toISOString();
    try {
      if (state && remote.rev === state.rev) {
        if (sameTables(local, state.base)) return { rev: remote.rev, at, pulled: false, pushed: false };
        const rev = await upload(user, key, header(remote), local, remote.rev);
        await setSync(user, { rev, base: syncedPart(local), at });
        return { rev, at, pulled: false, pushed: true };
      }
      const theirs = parseBackup(await unseal(key, { iv: remote.iv, ciphertext: remote.ciphertext }, user)).tables as TableRows;
      const merged = mergeTables(state?.base ?? null, local, theirs);
      const pulled = !sameTables(merged, local);
      if (pulled) await apply(store, read, merged);
      if (sameTables(merged, theirs)) {
        await setSync(user, { rev: remote.rev, base: syncedPart(merged), at });
        return { rev: remote.rev, at, pulled, pushed: false };
      }
      try {
        const rev = await upload(user, key, header(remote), merged, remote.rev);
        await setSync(user, { rev, base: syncedPart(merged), at });
        return { rev, at, pulled, pushed: true };
      } catch (e) {
        // What's here now already includes their version, so that's the agreed starting point for the next try.
        if (e instanceof Changed && pulled) await setSync(user, { rev: remote.rev, base: syncedPart(theirs), at });
        throw e;
      }
    } catch (e) {
      if (e instanceof Changed || e instanceof Moved) continue;
      throw e;
    }
  }
  throw new Error('Your devices kept changing at the same moment. Try again in a few seconds.');
}
