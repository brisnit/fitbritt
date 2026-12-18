import { EXERCISES } from '../content/exercises';
import { buildStrengthForLife, EMPTY_PLAN } from '../domain/movement';
import { DEFAULT_REST } from '../domain/rest';
import type { HealthRestrictions, NotificationPreferences, UserPreferences, UserProfile, WorkoutTemplate, DayState } from '../domain/types';

const h = (hour: number, min = 0) => hour * 60 + min;

export const DEFAULT_PROFILE: UserProfile = {
  firstName: '', age: null, ageRecordedOn: null, heightCm: null, startingKg: null, goalKg: null, onboardedAt: null,
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  units: 'imperial', theme: 'dark', hideWeight: false, workoutDays: [1, 3, 5], weeklyTarget: 3, workoutTime: h(17), wakeTime: h(7),
  bedTime: h(22, 30), breakfastTime: h(8), lunchTime: h(12, 30), dinnerTime: h(18, 30), sweetTime: h(20),
  afternoonTime: h(15), eveningTime: h(21, 30), foodLikes: [], foodDislikes: [], equipment: [], gymName: '',
  haptics: true, warmupMinutes: 7, kettlebells: [], approach: 'strength-for-life', movementPlan: EMPTY_PLAN,
  rhythm: { enabled: false, days: [], activeTarget: 6, preset: null }, rest: DEFAULT_REST,
};

/** Cautious until told otherwise: no clearance assumed, no load progression, no sauna. */
export const DEFAULT_HEALTH: HealthRestrictions = {
  heartCondition: false, dizziness: false, medicationLimits: false, recentEvent: false, joints: [], clearance: 'unsure',
  trackOnly: false, blockedExercises: [], clinicianNotes: '', progressionApproved: false, saunaCleared: false,
  saunaMinutes: 10, allergens: [], customAllergies: [], dietNeeds: [], kneeRange: null, rangePrefs: [],
};

export const DEFAULT_NOTIFICATIONS: NotificationPreferences = {
  enabled: false, frequency: 'gentle', quietStart: h(22), quietEnd: h(7), snoozeMinutes: 30, discreet: true,
  categories: { morning: true, prep: false, meal: true, gym: true, movement: false, evening: true, weight: false, grocery: false, bedtime: false },
};

export const emptyDay = (date: string): DayState => ({
  date, rough: false, simplified: false, notifications: 'normal', focus: null, skippedItems: [],
});

const item = (exerciseId: string) => ({ exerciseId, sets: 3, reps: 10, restSec: 90 });
/** The original upper/lower plan, kept for anyone who prefers it. */
export const CLASSIC_TEMPLATES: WorkoutTemplate[] = [
  { id: 'tpl_a', name: 'Workout A', focus: 'Upper body', position: 0, items: ['chest-press', 'seated-row', 'lat-pulldown', 'bicep-curl', 'tricep-extension'].map(item) },
  { id: 'tpl_b', name: 'Workout B', focus: 'Lower body', position: 1, items: ['leg-curl', 'leg-extension', 'leg-press', 'hip-abduction', 'hip-adduction'].map(item) },
  { id: 'tpl_c', name: 'Workout C', focus: 'Full body', position: 2, items: ['chest-press', 'supported-row', 'lat-pulldown', 'leg-curl', 'leg-press'].map(item) },
];

/** New installs start with Strength for Life. Onboarding rebuilds these around the person's own settings. */
export const DEFAULT_TEMPLATES: WorkoutTemplate[] = buildStrengthForLife(EXERCISES, () => true, EMPTY_PLAN);
