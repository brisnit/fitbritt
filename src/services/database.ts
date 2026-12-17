import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import type { Driver } from '../data/driver';
import { SqlStore, type Store } from '../data/store';
import type { SafetyCopy } from '../data/webStore';

/** `protected` is the browser's promise not to clear FitBritt's data by itself. */
export interface StorageStatus { protected: boolean; lastBackup: string | null }

const FILES = { real: 'fitbritt.db', demo: 'fitbritt-demo.db' };
const KEY_NAME = 'fitbritt.database.key';
const DEMO_FLAG = 'fitbritt.demo';

/** Whether this build encrypts the database. Expo Go can't, so Settings says so plainly. */
export let encrypted = false;

async function databaseKey(): Promise<string> {
  const saved = await SecureStore.getItemAsync(KEY_NAME);
  if (saved) return saved;
  const key = [...Crypto.getRandomBytes(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY_NAME, key, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK });
  return key;
}

async function openDriver(file: string): Promise<Driver> {
  const db = await openDatabaseAsync(file);
  const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  if (cipher?.cipher_version) {
    await db.execAsync(`PRAGMA key = "x'${await databaseKey()}'"`);
    encrypted = true;
  }
  await db.execAsync('PRAGMA journal_mode = WAL');
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params = []) => { await db.runAsync(sql, params); },
    all: <T,>(sql: string, params: (string | number | null)[] = []) => db.getAllAsync<T>(sql, params),
    close: () => db.closeAsync(),
  };
}

export const openStore = async (demo: boolean): Promise<Store> => SqlStore.open(await openDriver(demo ? FILES.demo : FILES.real));
export const deleteStore = (demo: boolean) => deleteDatabaseAsync(demo ? FILES.demo : FILES.real);
export const deleteKey = () => SecureStore.deleteItemAsync(KEY_NAME);

export const isDemo = async () => (await SecureStore.getItemAsync(DEMO_FLAG)) === '1';
export const setDemoFlag = (on: boolean) => SecureStore.setItemAsync(DEMO_FLAG, on ? '1' : '0');

// Only the web app needs these. On a phone the system looks after the app's files.
export const listCopies = async (_store: Store): Promise<SafetyCopy[]> => [];
export const restoreCopy = async (_store: Store, _id: string): Promise<void> => undefined;
export const keepCopy = async (_store: Store, _reason: SafetyCopy['reason']): Promise<void> => undefined;
export const storageStatus = async (): Promise<StorageStatus | null> => null;
