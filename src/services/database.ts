import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import { Platform } from 'react-native';
import type { Driver } from '../data/driver';
import { Store } from '../data/store';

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
  if (Platform.OS !== 'web') {
    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (cipher?.cipher_version) {
      await db.execAsync(`PRAGMA key = "x'${await databaseKey()}'"`);
      encrypted = true;
    }
    await db.execAsync('PRAGMA journal_mode = WAL');
  }
  return {
    exec: (sql) => db.execAsync(sql),
    run: async (sql, params = []) => { await db.runAsync(sql, params); },
    all: <T,>(sql: string, params: (string | number | null)[] = []) => db.getAllAsync<T>(sql, params),
    close: () => db.closeAsync(),
  };
}

export const openStore = async (demo: boolean) => Store.open(await openDriver(demo ? FILES.demo : FILES.real));
export const deleteStore = (demo: boolean) => deleteDatabaseAsync(demo ? FILES.demo : FILES.real);
export async function deleteKey(): Promise<void> { if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(KEY_NAME); }

export async function isDemo(): Promise<boolean> {
  return (Platform.OS === 'web' ? localStorage.getItem(DEMO_FLAG) : await SecureStore.getItemAsync(DEMO_FLAG)) === '1';
}
export async function setDemoFlag(on: boolean): Promise<void> {
  if (Platform.OS === 'web') localStorage.setItem(DEMO_FLAG, on ? '1' : '0');
  else await SecureStore.setItemAsync(DEMO_FLAG, on ? '1' : '0');
}
