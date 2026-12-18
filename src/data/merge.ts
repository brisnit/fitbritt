import { CHILDREN, UNIQUE } from './rules';
import { ALL_TABLES } from './schema';

type Name = keyof typeof ALL_TABLES;
type Row = Record<string, unknown>;
export type TableRows = Partial<Record<Name, readonly Row[]>>;

/** Kept on each device and never synced: reminder bookkeeping belongs to the device that schedules it. */
export const DEVICE_ONLY: Name[] = ['notifications', 'photos'];
export const SYNCED: Name[] = (Object.keys(ALL_TABLES) as Name[]).filter((n) => !DEVICE_ONLY.includes(n));

/** Same JSON no matter what order the keys were written in. */
export function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable((value as Row)[k])}`).join(',')}}`;
  return JSON.stringify(value ?? null);
}
const same = (a: unknown, b: unknown) => stable(a) === stable(b);

export function sameTables(a: TableRows, b: TableRows, names: Name[] = SYNCED): boolean {
  return names.every((n) => {
    const key = ALL_TABLES[n].key;
    const sort = (rows: readonly Row[] = []) => [...rows].sort((x, y) => String(x[key]).localeCompare(String(y[key])));
    return same(sort(a[n]), sort(b[n]));
  });
}

type Side = 'local' | 'remote' | 'both';

/**
 * Combines this device's data with the backup, using the last version both agreed on (`base`) to tell an
 * edit from a deletion. A change made on only one side wins. When both sides changed the same field, this
 * device wins. With no base (a device joining for the first time) nothing is treated as deleted, and the
 * backup wins disagreements, so a fresh device never overwrites real history with its blank defaults.
 */
export function mergeTables(base: TableRows | null, local: TableRows, remote: TableRows): TableRows {
  const out: Partial<Record<Name, Row[]>> = {};
  const origin = new Map<Row, Side>();
  for (const name of SYNCED) {
    const key = ALL_TABLES[name].key;
    const index = (rows: readonly Row[] = []) => new Map(rows.map((r) => [String(r[key]), r]));
    const B = index(base?.[name]); const L = index(local[name]); const R = index(remote[name]);
    const rows: Row[] = [];
    const keep = (row: Row, side: Side) => { rows.push(row); origin.set(row, side); };
    for (const id of new Set([...L.keys(), ...R.keys()])) {
      const b = B.get(id); const l = L.get(id); const r = R.get(id);
      if (l && r) {
        if (same(l, r)) keep(l, 'both');
        else if (!b) keep(base ? l : r, 'both');
        else {
          const merged: Row = {};
          for (const f of new Set([...Object.keys(l), ...Object.keys(r)])) {
            merged[f] = same(l[f], r[f]) || !same(l[f], b[f]) ? l[f] : r[f];
          }
          keep(merged, 'both');
        }
      } else if (l) {
        if (!b || !same(l, b)) keep(l, 'local'); // Added here, or changed here after the backup deleted it.
      } else if (r) {
        if (!b || !same(r, b)) keep(r, 'remote');
      }
    }
    out[name] = rows;
  }

  // Two devices can each add a row for the same slot (say, the same day's meal plan). Keep one.
  const prefer: Side = base ? 'local' : 'remote';
  const rank = (row: Row) => (origin.get(row) === 'both' ? 0 : origin.get(row) === prefer ? 1 : 2);
  for (const [name, cols] of Object.entries(UNIQUE) as [Name, string[]][]) {
    if (!out[name]) continue;
    const winners = new Map<string, Row>();
    for (const row of [...out[name]!].sort((a, b) => rank(a) - rank(b))) {
      const slot = stable(cols.map((c) => row[c]));
      if (!winners.has(slot)) winners.set(slot, row);
    }
    const kept = new Set(winners.values());
    out[name] = out[name]!.filter((r) => kept.has(r));
  }

  // Nothing may point at a parent that's gone.
  for (const { table, column, parent } of CHILDREN) {
    if (!out[table] || !out[parent]) continue;
    const ids = new Set(out[parent]!.map((r) => String(r[ALL_TABLES[parent].key])));
    out[table] = out[table]!.filter((r) => ids.has(String(r[column])));
  }

  for (const name of DEVICE_ONLY) out[name] = [...(local[name] ?? [])];
  return out;
}

/** What goes into the encrypted backup. */
export const syncedPart = (tables: TableRows): TableRows => Object.fromEntries(SYNCED.map((n) => [n, tables[n] ?? []]));
