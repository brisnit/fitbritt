import type { ALL_TABLES } from './schema';

type Name = keyof typeof ALL_TABLES;
type Row = Record<string, unknown>;

/**
 * The limits SQLite enforces on a phone, written out for the web app, which has no SQLite. A test compares
 * these with the real database, so a migration that changes one without the other fails.
 */
export const NULLABLE: Partial<Record<Name, string[]>> = {
  profile: ['age', 'ageRecordedOn', 'heightCm', 'startingKg', 'goalKg', 'onboardedAt'],
  sessions: ['templateId', 'endedAt', 'minutes', 'stopReason', 'saunaMinutes', 'state'],
  sets: ['machineId', 'load'],
  results: ['machineId', 'load', 'feel'],
  machines: ['photo'],
  machineSettings: ['increment', 'recommendedLoad', 'approvedSets', 'approvedReps', 'count'],
  health: ['kneeRange'],
  exerciseNotes: ['status', 'comfort', 'demo'],
  collections: ['minutes'],
  moves: ['toDate'],
  holds: ['clearedAt'],
  mealLogs: ['mealId', 'fullness'],
  groceryItems: ['ingredientId', 'qty'],
  days: ['focus'],
  notifications: ['itemId'],
  milestones: ['targetKg', 'achievedOn', 'movement'],
  movementChecks: ['ease', 'confidence', 'comfort'],
  activities: ['minutes', 'distanceKm', 'effort', 'comfort', 'place', 'startedAt'],
  reviews: ['feeling'],
};

export const UNIQUE: Partial<Record<Name, string[]>> = {
  moves: ['fromDate'], plans: ['date', 'slot'], groceryLists: ['weekStart'], checkIns: ['date', 'kind'], activities: ['source', 'externalId'],
};

/** Child table, the column that points at its parent, and the parent. Removing the parent removes the child. */
export const CHILDREN: { table: Name; column: string; parent: Name }[] = [
  { table: 'sets', column: 'sessionId', parent: 'sessions' }, { table: 'results', column: 'sessionId', parent: 'sessions' },
  { table: 'machineSettings', column: 'machineId', parent: 'machines' }, { table: 'workingWeights', column: 'machineId', parent: 'machines' },
  { table: 'groceryItems', column: 'listId', parent: 'groceryLists' }, { table: 'mealIngredients', column: 'mealId', parent: 'meals' },
];

const single = (r: Row) => r.id === 'me';
const ACTIVITY_TYPES = ['strength', 'kettlebell', 'walk', 'outdoor-walk', 'treadmill', 'peloton', 'cycling', 'swim', 'mobility', 'stretching', 'pt', 'recovery', 'custom'];
export const CHECKS: Partial<Record<Name, (row: Row) => boolean>> = {
  profile: single, health: single, notificationPrefs: single,
  weights: (r) => (r.kg as number) >= 27 && (r.kg as number) <= 454,
  measurements: (r) => (r.cm as number) > 0,
  sessions: (r) => ['active', 'completed', 'partial', 'stopped'].includes(r.status as string),
  workingWeights: (r) => (r.load as number) >= 0,
  machineSettings: (r) => r.count === null || r.count === 1 || r.count === 2,
  preferences: (r) => r.id === 'me' && (r.approach === 'strength-for-life' || r.approach === 'classic'),
  activities: (r) => ACTIVITY_TYPES.includes(r.type as string) && ['manual', 'apple-health', 'health-connect'].includes(r.source as string),
  rhythmOverrides: (r) => ['rescheduled', 'chosen', 'rest', 'deferred'].includes(r.status as string),
  restNotes: (r) => r.kind === 'gratitude' || r.kind === 'reflection',
  movementChecks: (r) => ['squat', 'hinge', 'lunge', 'push', 'pull', 'rotation', 'gait'].includes(r.movement as string),
};
