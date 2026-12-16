import { MIGRATIONS } from './migrations';
import { ALL_TABLES } from './schema';
import type { Repository, Snapshot, Store } from './store';

export interface Backup {
  app: 'fitbritt'; schema: number; exportedAt: string;
  tables: Partial<Record<keyof typeof ALL_TABLES, unknown[]>>;
  /** Photo files as base64, when the user chose to include them. */
  photos: Record<string, string>;
}
const NAMES = Object.keys(ALL_TABLES) as (keyof typeof ALL_TABLES)[];

export function createBackup(s: Snapshot, photos: Record<string, string> = {}, now = new Date()): Backup {
  return { app: 'fitbritt', schema: MIGRATIONS.length, exportedAt: now.toISOString(), tables: Object.fromEntries(NAMES.map((n) => [n, s[n]])), photos };
}

export function parseBackup(text: string): Backup {
  let data: Backup;
  try { data = JSON.parse(text) as Backup; } catch { throw new Error('That file isn’t a FitBritt backup.'); }
  if (data?.app !== 'fitbritt' || typeof data.schema !== 'number' || typeof data.tables !== 'object' || !data.tables) throw new Error('That file isn’t a FitBritt backup.');
  if (data.schema > MIGRATIONS.length) throw new Error('This backup is from a newer version of FitBritt. Update the app, then try again.');
  for (const rows of Object.values(data.tables)) if (!Array.isArray(rows)) throw new Error('This backup is damaged, so nothing was changed.');
  for (const name of Object.keys(data.photos ?? {})) if (!/^[\w-]+\.(jpe?g|png|heic|webp)$/i.test(name)) throw new Error('This backup is damaged, so nothing was changed.');
  // Backups from before the weekly target was its own setting, when it was the number of gym days.
  const preferences = (data.tables.preferences as { workoutDays?: number[]; weeklyTarget?: number }[] | undefined)?.map((p) => ({ ...p, weeklyTarget: p.weeklyTarget ?? p.workoutDays?.length ?? 3 }));
  return { ...data, tables: { ...data.tables, ...(preferences && { preferences }) }, photos: data.photos ?? {} };
}

/** Replaces everything in one transaction. If any row is bad, the current data stays exactly as it was. */
export function restoreBackup(store: Store, backup: Backup): Promise<void> {
  return store.write(async (repos) => {
    for (const name of [...NAMES].reverse()) await repos[name].clear();
    for (const name of NAMES) for (const row of backup.tables[name] ?? []) await (repos[name] as unknown as Repository<unknown>).put(row);
  });
}
