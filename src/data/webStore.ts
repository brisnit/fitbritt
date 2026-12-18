import { ConnectionLost, Idb, result, type IdbOptions } from './idb';
import { MIGRATIONS } from './migrations';
import { CHECKS, CHILDREN, NULLABLE, UNIQUE } from './rules';
import { ALL_TABLES, type TableDef } from './schema';
import { upgradeRows, type TableRows } from './upgrade';
import type { Query, ReadRepos, Repos, Repository, Snapshot, Store } from './store';

type Name = keyof typeof ALL_TABLES;
type Row = Record<string, unknown>;
interface Rec { seq: number; row: Row }
type Table = ReadonlyMap<string, Rec>;
type Tables = Record<Name, Table>;
/** What's in the `rows` store. public/boot.js reads this too, to rescue data when the app itself won't start. */
interface Saved extends Rec { table: Name; key: string }

const NAMES = Object.keys(ALL_TABLES) as Name[];
const defOf = (name: Name) => ALL_TABLES[name] as unknown as TableDef<Row>;
const SCHEMA = MIGRATIONS.length;
const KEEP_COPIES = 5;

export interface SafetyCopy { id: string; savedAt: string; reason: 'daily' | 'restore' | 'update' | 'account' }
interface StoredCopy extends SafetyCopy { schema: number; tables: TableRows }

const empty = (): Tables => Object.fromEntries(NAMES.map((n) => [n, new Map()])) as unknown as Tables;
const rowsOf = (t: Table) => [...t.values()].map((r) => r.row);
const newRev = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const same = (codec: string, a: unknown, b: unknown) => (codec === 'json' ? JSON.stringify(a) === JSON.stringify(b) : a === b);
/** SQLite's order: nothing first, then by value. */
const compare = (a: unknown, b: unknown) => {
  if (a === b) return 0;
  if (a === null) return -1;
  if (b === null) return 1;
  return (a as string) < (b as string) ? -1 : 1;
};

/** Turns a row into exactly what a trip through the phone's database would give back. */
function clean(name: Name, input: Row): Row {
  const def = defOf(name);
  const row: Row = {};
  for (const key of Object.keys(def.columns)) {
    const value = input[key];
    const codec = def.columns[key];
    if (value === undefined || value === null) {
      if (!NULLABLE[name]?.includes(key)) throw new Error(`${def.name}.${key} is missing`);
      row[key] = null;
    } else if (codec === 'num') {
      if (!Number.isFinite(value)) throw new Error(`${def.name}.${key} must be a number`);
      row[key] = value;
    } else row[key] = codec === 'bool' ? !!value : codec === 'json' ? JSON.parse(JSON.stringify(value)) : String(value);
  }
  return row;
}

/** One transaction's changes, on top of the saved tables. Nothing outside can see them until they're committed. */
class Draft {
  readonly changes = new Map<Name, Map<string, Rec | null>>();
  readonly tables: Tables;
  readonly repos: Repos;

  constructor(base: Tables) {
    this.tables = { ...base };
    this.repos = Object.fromEntries(NAMES.map((n) => [n, this.repo(n)])) as unknown as Repos;
  }

  private set(name: Name, key: string, rec: Rec | null) {
    if (!this.changes.has(name)) { this.changes.set(name, new Map()); this.tables[name] = new Map(this.tables[name]); }
    const table = this.tables[name] as Map<string, Rec>;
    if (rec) table.set(key, rec); else table.delete(key);
    this.changes.get(name)!.set(key, rec);
  }

  private put(name: Name, input: Row) {
    const def = defOf(name);
    const row = clean(name, input);
    const key = row[def.key] as string;
    const table = this.tables[name];
    if (CHECKS[name] && !CHECKS[name](row)) throw new Error(`${def.name} has a value that isn’t allowed`);
    const others = (clash: (r: Row) => boolean) => [...table].some(([k, r]) => k !== key && clash(r.row));
    const unique = UNIQUE[name];
    if (unique && others((r) => unique.every((c) => r[c] === row[c]))) throw new Error(`${def.name} already has that ${unique.join(' and ')}`);
    if (name === 'sessions' && row.status === 'active' && others((r) => r.status === 'active')) throw new Error('A workout is already in progress.');
    for (const c of CHILDREN) if (c.table === name && !this.tables[c.parent].has(row[c.column] as string)) throw new Error(`${def.name} points at something that isn’t there`);
    let last = 0;
    if (!table.has(key)) for (const r of table.values()) last = Math.max(last, r.seq);
    this.set(name, key, { seq: table.get(key)?.seq ?? last + 1, row });
  }

  private remove(name: Name, key: string) {
    if (!this.tables[name].has(key)) return;
    for (const c of CHILDREN) if (c.parent === name) for (const [k, r] of [...this.tables[c.table]]) if (r.row[c.column] === key) this.remove(c.table, k);
    this.set(name, key, null);
  }

  private repo(name: Name): Repository<Row> {
    const read = reader(name, () => this.tables);
    return {
      ...read,
      put: async (row) => this.put(name, row),
      remove: async (id) => this.remove(name, id),
      clear: async () => { for (const key of [...this.tables[name].keys()]) this.remove(name, key); },
    };
  }
}

function reader(name: Name, tables: () => Tables): Pick<Repository<Row>, 'all' | 'first' | 'get'> {
  const { columns } = defOf(name);
  const find = (q: Query<Row> = {}) => {
    const tests = Object.entries(q.where ?? {}).filter(([, v]) => v !== undefined);
    let rows = rowsOf(tables()[name]).filter((row) => tests.every(([key, cond]) => {
      if (cond !== null && typeof cond === 'object' && !Array.isArray(cond)) {
        const { from, to } = cond as { from?: unknown; to?: unknown };
        const v = row[key];
        return (from === undefined || (v !== null && compare(v, from) >= 0)) && (to === undefined || (v !== null && compare(v, to) <= 0));
      }
      return same(columns[key], row[key], cond);
    }));
    if (q.orderBy) { rows = rows.sort((a, b) => compare(a[q.orderBy!], b[q.orderBy!])); if (q.desc) rows.reverse(); }
    return (q.limit ? rows.slice(0, q.limit) : rows).map((r) => ({ ...r }));
  };
  return { all: async (q) => find(q), first: async (q) => find({ ...q, limit: 1 })[0] ?? null, get: async (id) => find({ where: { [defOf(name).key]: id } })[0] ?? null };
}

const friendly = (e: unknown) => ((e as { name?: string })?.name === 'QuotaExceededError' ? new Error('There’s no room left to save that. Free up some storage, then try again.') : e);

/**
 * The web app's data, in IndexedDB. Everything lives in memory and each write saves just the rows that changed,
 * in one transaction. Every save carries a new revision, so a second tab, or a save whose answer got lost,
 * is noticed and never overwritten.
 */
export class WebStore implements Store {
  private tables = empty();
  private rev: string | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private listeners = new Set<() => void>();
  private channel: BroadcastChannel | null = null;
  snapshot = {} as Snapshot;
  readonly read: ReadRepos = Object.fromEntries(NAMES.map((n) => [n, reader(n, () => this.tables)])) as unknown as ReadRepos;

  private constructor(readonly db: Idb) {}

  static database = (name: string, options?: IdbOptions) => new Idb(name, ['rows', 'meta', 'copies'], options);

  static async open(db: Idb): Promise<WebStore> {
    const store = new WebStore(db);
    await store.load();
    if (typeof BroadcastChannel !== 'undefined') {
      store.channel = new BroadcastChannel(`fitbritt:${db.name}`);
      (store.channel as { unref?: () => void }).unref?.(); // In Node, so tests can finish.
      store.channel.onmessage = () => { void store.catchUp().catch(() => undefined); };
    }
    return store;
  }

  private async load(): Promise<void> {
    const { saved, rev, schema } = await this.db.retry(['rows', 'meta'], 'readonly', async (store) => {
      const [saved, rev, schema] = await Promise.all([result(store('rows').getAll()), result(store('meta').get('rev')), result(store('meta').get('schema'))]);
      return { saved: saved as Saved[], rev: (rev as string) ?? null, schema: (schema as number) ?? SCHEMA };
    });
    if (schema > SCHEMA) throw new Error('This data was saved by a newer version of FitBritt. Close the app fully and open it again to update.');
    if (schema < SCHEMA) { await this.upgrade(saved, rev, schema); return; }
    const tables = empty();
    for (const r of saved.sort((a, b) => a.seq - b.seq)) if (tables[r.table]) (tables[r.table] as Map<string, Rec>).set(r.key, { seq: r.seq, row: r.row });
    this.use(tables, rev);
  }

  private use(tables: Tables, rev: string | null) {
    const before = this.tables;
    this.tables = tables;
    this.rev = rev;
    this.snapshot = Object.fromEntries(NAMES.map((n) => [n, this.snapshot[n] && before[n] === tables[n] ? this.snapshot[n] : rowsOf(tables[n])])) as unknown as Snapshot;
  }

  /** Keeps a copy of the old rows, converts them, and saves both at once. */
  private async upgrade(saved: Saved[], rev: string | null, from: number): Promise<void> {
    const old: TableRows = {};
    for (const r of saved.sort((a, b) => a.seq - b.seq)) (old[r.table] ??= []).push(r.row);
    const fresh = upgradeRows(old, from);
    const copy: StoredCopy = { id: newRev(), savedAt: new Date().toISOString(), reason: 'update', schema: from, tables: old };
    await this.db.retry(['rows', 'meta', 'copies'], 'readwrite', async (store) => {
      // Another tab may have done this already.
      if (((await result(store('meta').get('rev'))) ?? null) !== rev) return;
      store('copies').put(copy, copy.id);
      store('rows').clear();
      for (const name of NAMES) (fresh[name] as Row[] | undefined)?.forEach((input, i) => {
        const row = clean(name, input);
        const key = row[defOf(name).key] as string;
        store('rows').put({ table: name, key, seq: i + 1, row } satisfies Saved, [name, key]);
      });
      store('meta').put(SCHEMA, 'schema');
      store('meta').put(newRev(), 'rev');
    });
    await this.load();
  }

  /** Reads everything again if another tab has saved since. */
  catchUp(): Promise<void> {
    const task = this.queue.then(async () => {
      const rev = await this.db.retry(['meta'], 'readonly', (store) => result(store('meta').get('rev')));
      if ((rev ?? null) === this.rev) return;
      await this.load();
      this.listeners.forEach((l) => l());
    });
    this.queue = task.catch(() => undefined);
    return task;
  }

  /** Saves a draft. Returns false, with nothing saved, if someone else saved first. */
  private async commit(draft: Draft, next: string): Promise<boolean> {
    for (let n = 0; ; n++) {
      try {
        return await this.db.run(['rows', 'meta'], 'readwrite', async (store) => {
          const rev = ((await result(store('meta').get('rev'))) as string | undefined) ?? null;
          if (rev === next) return true; // An earlier try landed after all.
          if (rev !== this.rev) return false;
          for (const [name, rows] of draft.changes) for (const [key, rec] of rows) {
            if (rec) store('rows').put({ table: name, key, ...rec } satisfies Saved, [name, key]);
            else store('rows').delete([name, key]);
          }
          store('meta').put(SCHEMA, 'schema');
          store('meta').put(next, 'rev');
          return true;
        });
      } catch (e) {
        if (!(e instanceof ConnectionLost) || n === 2) throw friendly(e);
      }
    }
  }

  write<T>(fn: (repos: Repos) => Promise<T>): Promise<T> {
    const task = this.queue.then(async () => {
      for (let n = 0; n < 6; n++) {
        const draft = new Draft(this.tables);
        const value = await fn(draft.repos);
        if (!draft.changes.size) return value;
        const rev = newRev();
        if (await this.commit(draft, rev)) {
          this.use(draft.tables, rev);
          this.listeners.forEach((l) => l());
          this.channel?.postMessage(rev);
          return value;
        }
        // Another tab saved first. Take in its changes, then work this one out again from those.
        await this.load();
        this.listeners.forEach((l) => l());
      }
      throw new Error('FitBritt is busy in another tab. Close it and try again.');
    });
    this.queue = task.catch(() => undefined);
    return task;
  }

  // ── Copies kept in case something goes wrong ─────────────────────────────
  async copies(): Promise<SafetyCopy[]> {
    const all = await this.db.retry(['copies'], 'readonly', (store) => result(store('copies').getAll())) as StoredCopy[];
    return all.map(({ id, savedAt, reason }) => ({ id, savedAt, reason })).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }

  readCopy = async (id: string): Promise<StoredCopy> => {
    const copy = await this.db.retry(['copies'], 'readonly', (store) => result(store('copies').get(id))) as StoredCopy | undefined;
    if (!copy) throw new Error('That copy isn’t there any more.');
    return copy;
  };

  async saveCopy(reason: SafetyCopy['reason'], now = new Date()): Promise<void> {
    const copy: StoredCopy = { id: newRev(), savedAt: now.toISOString(), reason, schema: SCHEMA, tables: Object.fromEntries(NAMES.map((n) => [n, this.snapshot[n]])) as TableRows };
    await this.db.retry(['copies'], 'readwrite', async (store) => { store('copies').put(copy, copy.id); });
    for (const old of (await this.copies()).slice(KEEP_COPIES)) await this.db.retry(['copies'], 'readwrite', async (store) => { store('copies').delete(old.id); });
  }

  getSnapshot = (): Snapshot => this.snapshot;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  async close(): Promise<void> {
    this.channel?.close();
    await this.queue;
    await this.db.close();
  }
}
