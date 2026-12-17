import type { ALL_TABLES } from './schema';

export type TableRows = Partial<Record<keyof typeof ALL_TABLES, unknown[]>>;
type Step = (t: TableRows) => TableRows;

/**
 * The SQL migrations again, for rows held as plain objects: older backups, and the web app's storage.
 * Append-only. Add a step here with every migration that changes existing rows or adds a required column.
 * A step's key is the schema it upgrades to.
 */
const STEPS: Record<number, Step> = {
  // The weekly target used to be the number of gym days, so everyone keeps the target they had.
  2: (t) => (t.preferences ? {
    ...t, preferences: (t.preferences as { workoutDays?: number[]; weeklyTarget?: number }[]).map((p) => ({ ...p, weeklyTarget: p.weeklyTarget ?? p.workoutDays?.length ?? 3 })),
  } : t),
};

export const upgradeRows = (tables: TableRows, from: number): TableRows =>
  Object.keys(STEPS).map(Number).filter((n) => n > from).sort((a, b) => a - b).reduce((t, n) => STEPS[n](t), tables);
