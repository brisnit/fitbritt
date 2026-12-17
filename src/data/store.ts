import type { Driver, SqlValue } from './driver';
import { migrate } from './migrations';
import { ALL_TABLES, snake, type TableDef } from './schema';

type Tables = typeof ALL_TABLES;
type RowOf<D> = D extends TableDef<infer R> ? R : never;

/** Filters are equality, or an inclusive range for dates. */
export type Where<R> = { [K in keyof R]?: R[K] | { from?: R[K]; to?: R[K] } };
export interface Query<R> { where?: Where<R>; orderBy?: keyof R & string; desc?: boolean; limit?: number }

/** One table. Screens only read; `put`, `remove` and `clear` belong inside Store.write. */
export interface Repository<R> {
  all(q?: Query<R>): Promise<R[]>;
  first(q?: Query<R>): Promise<R | null>;
  get(id: string): Promise<R | null>;
  put(row: R): Promise<void>;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
}

class SqlRepository<R> implements Repository<R> {
  constructor(private driver: Driver, private def: TableDef<R>, private touched: () => void) {}

  private col = (k: string) => `"${snake(k)}"`;

  private encode(key: keyof R, value: unknown): SqlValue {
    if (value === undefined || value === null) return null;
    const codec = this.def.columns[key];
    if (codec === 'bool') return value ? 1 : 0;
    if (codec === 'json') return JSON.stringify(value);
    if (codec === 'num') {
      if (!Number.isFinite(value)) throw new Error(`${this.def.name}.${String(key)} must be a number`);
      return value as number;
    }
    return String(value);
  }

  private decode(raw: Record<string, SqlValue>): R {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(this.def.columns) as (keyof R & string)[]) {
      const value = raw[snake(key)];
      const codec = this.def.columns[key];
      out[key] = value === null ? null : codec === 'bool' ? value === 1 : codec === 'json' ? JSON.parse(value as string) : value;
    }
    return out as R;
  }

  async all(q: Query<R> = {}): Promise<R[]> {
    const clauses: string[] = [];
    const params: SqlValue[] = [];
    for (const key of Object.keys(q.where ?? {}) as (keyof R & string)[]) {
      const cond = q.where![key];
      if (cond === undefined) continue;
      if (cond !== null && typeof cond === 'object' && !Array.isArray(cond)) {
        const { from, to } = cond as { from?: unknown; to?: unknown };
        if (from !== undefined) { clauses.push(`${this.col(key)} >= ?`); params.push(this.encode(key, from)); }
        if (to !== undefined) { clauses.push(`${this.col(key)} <= ?`); params.push(this.encode(key, to)); }
      } else if (cond === null) clauses.push(`${this.col(key)} IS NULL`);
      else { clauses.push(`${this.col(key)} = ?`); params.push(this.encode(key, cond)); }
    }
    const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
    const order = q.orderBy ? ` ORDER BY ${this.col(q.orderBy)}${q.desc ? ' DESC' : ''}, rowid${q.desc ? ' DESC' : ''}` : '';
    const limit = q.limit ? ` LIMIT ${Math.floor(q.limit)}` : '';
    const rows = await this.driver.all<Record<string, SqlValue>>(`SELECT * FROM ${this.def.name}${where}${order}${limit}`, params);
    return rows.map((r) => this.decode(r));
  }

  async first(q: Query<R> = {}): Promise<R | null> {
    return (await this.all({ ...q, limit: 1 }))[0] ?? null;
  }

  get(id: string): Promise<R | null> {
    return this.first({ where: { [this.def.key]: id } as Where<R> });
  }

  /** Insert, or update in place when the key already exists. Call inside Store.write. */
  async put(row: R): Promise<void> {
    this.touched();
    const keys = Object.keys(this.def.columns) as (keyof R & string)[];
    const cols = keys.map(this.col);
    const updates = cols.filter((c) => c !== this.col(this.def.key)).map((c) => `${c} = excluded.${c}`);
    await this.driver.run(
      `INSERT INTO ${this.def.name} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
       ON CONFLICT (${this.col(this.def.key)}) DO UPDATE SET ${updates.join(', ')}`,
      keys.map((k) => this.encode(k, row[k])),
    );
  }

  async remove(id: string): Promise<void> {
    this.touched();
    await this.driver.run(`DELETE FROM ${this.def.name} WHERE ${this.col(this.def.key)} = ?`, [id]);
  }

  async clear(): Promise<void> {
    this.touched();
    await this.driver.run(`DELETE FROM ${this.def.name}`);
  }
}

export type Repos = { [K in keyof Tables]: Repository<RowOf<Tables[K]>> };
export type ReadRepos = { [K in keyof Repos]: Pick<Repos[K], 'all' | 'first' | 'get'> };
export type Snapshot = { readonly [K in keyof Tables]: readonly RowOf<Tables[K]>[] };

/**
 * The app's data. Screens read `snapshot`, an in-memory copy of every table, and change things only
 * through `write`. The phone apps keep it in SQLite (SqlStore) and the web app in IndexedDB (WebStore).
 */
export interface Store {
  readonly snapshot: Snapshot;
  readonly read: ReadRepos;
  /** Runs one atomic transaction. Writes queue, so they can never interleave. Don't nest. */
  write<T>(fn: (repos: Repos) => Promise<T>): Promise<T>;
  getSnapshot(): Snapshot;
  subscribe(listener: () => void): () => void;
  close(): Promise<void>;
}

/** After each commit just the tables that changed are read again. */
export class SqlStore implements Store {
  private repos: Repos;
  private dirty = new Set<keyof Tables>();
  private queue: Promise<unknown> = Promise.resolve();
  private listeners = new Set<() => void>();
  snapshot = {} as Snapshot;

  private constructor(private driver: Driver) {
    this.repos = Object.fromEntries(
      (Object.keys(ALL_TABLES) as (keyof Tables)[]).map((name) => [
        name, new SqlRepository(driver, ALL_TABLES[name] as unknown as TableDef<unknown>, () => this.dirty.add(name)),
      ]),
    ) as unknown as Repos;
  }

  static async open(driver: Driver): Promise<SqlStore> {
    await migrate(driver);
    const store = new SqlStore(driver);
    (Object.keys(ALL_TABLES) as (keyof Tables)[]).forEach((name) => store.dirty.add(name));
    await store.refresh();
    return store;
  }

  get read(): ReadRepos { return this.repos; }

  private async refresh(): Promise<void> {
    const names = [...this.dirty];
    this.dirty.clear();
    const rows = await Promise.all(names.map((n) => (this.repos[n] as unknown as Repository<unknown>).all()));
    this.snapshot = { ...this.snapshot, ...Object.fromEntries(names.map((n, i) => [n, rows[i]])) };
  }

  write<T>(fn: (repos: Repos) => Promise<T>): Promise<T> {
    const task = this.queue.then(async () => {
      await this.driver.exec('BEGIN IMMEDIATE');
      let result: T;
      try {
        result = await fn(this.repos);
        await this.driver.exec('COMMIT');
      } catch (error) {
        this.dirty.clear();
        await this.driver.exec('ROLLBACK');
        throw error;
      }
      await this.refresh();
      this.listeners.forEach((l) => l());
      return result;
    });
    this.queue = task.catch(() => undefined);
    return task;
  }

  getSnapshot = (): Snapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  async close(): Promise<void> {
    await this.queue;
    await this.driver.close();
  }
}

let counter = 0;
export function newId(prefix = 'r'): string {
  counter = (counter + 1) % 46656;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36).padStart(3, '0')}${Math.random().toString(36).slice(2, 7)}`;
}
