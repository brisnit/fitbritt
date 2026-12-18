import { IDBFactory } from 'fake-indexeddb';
import type { Driver, SqlValue } from '../../src/data/driver';
import { SqlStore, type Store } from '../../src/data/store';
import { WebStore } from '../../src/data/webStore';
import { createActions } from '../../src/state/actions';
import { CLASSIC_TEMPLATES, DEFAULT_TEMPLATES } from '../../src/data/defaults';
import type { TrainingApproach } from '../../src/domain/types';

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

/**
 * Most journeys were written for the original upper/lower plan and still run on it, since it's still offered.
 * Strength for Life, the default for new installs, has its own tests: pass `approach` to start there.
 */
export async function setup(start = '2026-01-05T07:30:00', path?: string, approach: TrainingApproach = 'classic') {
  const clock = { now: new Date(start) };
  const store = await openTestStore(path);
  const actions = createActions(store, () => new Date(clock.now));
  await actions.ensureDefaults();
  if (approach === 'classic') await store.write(async (r) => {
    const current = await r.templates.all();
    if (JSON.stringify(current.map((t) => t.items)) !== JSON.stringify(DEFAULT_TEMPLATES.map((t) => t.items))) return;
    for (const t of current) await r.templates.remove(t.id);
    for (const t of CLASSIC_TEMPLATES) await r.templates.put(t);
    const p = await r.preferences.get('me');
    if (p) await r.preferences.put({ ...p, approach: 'classic' });
  });
  return {
    store, actions, clock,
    at: (local: string) => { clock.now = new Date(local); },
    wait: (minutes: number) => { clock.now = new Date(clock.now.getTime() + minutes * 60_000); },
    get s() { return store.snapshot; },
  };
}
