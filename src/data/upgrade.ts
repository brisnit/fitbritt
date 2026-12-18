import { DEFAULT_REST } from '../domain/rest';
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
  // New settings start empty: no kettlebells, nothing extra filtered, machines hold no free weights.
  3: (t) => ({
    ...t,
    ...(t.preferences && { preferences: (t.preferences as object[]).map((p) => ({ kettlebells: [], ...p })) }),
    ...(t.health && { health: (t.health as object[]).map((h) => ({ kneeRange: null, rangePrefs: [], ...h })) }),
    ...(t.machineSettings && { machineSettings: (t.machineSettings as object[]).map((m) => ({ count: null, ...m })) }),
  }),
  // Strength for Life: everyone keeps their own plan, nothing is set aside, and earlier wins have no movement.
  4: (t) => ({
    ...t,
    ...(t.preferences && { preferences: (t.preferences as object[]).map((p) => ({ approach: 'classic', movementPlan: { deferred: [], later: [], discuss: [] }, ...p })) }),
    ...(t.milestones && { milestones: (t.milestones as object[]).map((m) => ({ movement: null, ...m })) }),
  }),
  // My Weekly Rhythm and weekly rest start switched off. Until the rhythm is on, it follows the gym days already set.
  5: (t) => ({
    ...t,
    ...(t.preferences && { preferences: (t.preferences as object[]).map((p) => ({ rhythm: { enabled: false, days: [], activeTarget: 6, preset: null }, rest: { ...DEFAULT_REST }, ...p })) }),
  }),
};

export const upgradeRows = (tables: TableRows, from: number): TableRows =>
  Object.keys(STEPS).map(Number).filter((n) => n > from).sort((a, b) => a - b).reduce((t, n) => STEPS[n](t), tables);
