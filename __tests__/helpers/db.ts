import { IDBFactory } from 'fake-indexeddb';
import type { Driver, SqlValue } from '../../src/data/driver';
import { SqlStore, type Store } from '../../src/data/store';
import { WebStore } from '../../src/data/webStore';
import { createActions } from '../../src/state/actions';

// Real SQLite, through Node's built-in module, so tests cover the actual SQL.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');

export function nodeDriver(path = ':memory:'): Driver {
  const db = new DatabaseSync(path);
  return {
    exec: async (sql) => { db.exec(sql); },
    run: async (sql, params = []) => { db.prepare(sql).run(...params); },
    all: async <T,>(sql: string, params: SqlValue[] = []) => db.prepare(sql).all(...params) as T[],
    close: async () => { db.close(); },
  };
}

export const webStore = (factory = new IDBFactory(), name = 'fitbritt') => WebStore.open(WebStore.database(name, { factory, timeoutMs: 1000 }));
/** `npm test` runs every test twice: with the phones' SQLite, and with the web app's IndexedDB. */
export const WEB = process.env.FITBRITT_STORE === 'web';
export const openTestStore = (path?: string): Promise<Store> => (WEB && !path ? webStore() : SqlStore.open(nodeDriver(path)));

export async function setup(start = '2026-01-05T07:30:00', path?: string) {
  const clock = { now: new Date(start) };
  const store = await openTestStore(path);
  const actions = createActions(store, () => new Date(clock.now));
  await actions.ensureDefaults();
  return {
    store, actions, clock,
    at: (local: string) => { clock.now = new Date(local); },
    wait: (minutes: number) => { clock.now = new Date(clock.now.getTime() + minutes * 60_000); },
    get s() { return store.snapshot; },
  };
}
