import type * as T from '../domain/types';

type Codec = 'text' | 'num' | 'bool' | 'json';
export interface TableDef<R> { name: string; key: keyof R & string; columns: { [K in keyof R]-?: Codec } }

const def = <R>(name: string, key: keyof R & string, columns: TableDef<R>['columns']): TableDef<R> => ({ name, key, columns });

/** Single-row tables carry a fixed id so they can share the same repository code. */
export type Single<R> = R & { id: 'me' };

export const TABLES = {
  profile: def<Single<T.UserProfile>>('user_profile', 'id', {
    id: 'text', firstName: 'text', age: 'num', ageRecordedOn: 'text', heightCm: 'num', startingKg: 'num',
    goalKg: 'num', onboardedAt: 'text',
  }),
  preferences: def<Single<T.UserPreferences>>('user_preferences', 'id', {
    id: 'text', units: 'text', theme: 'text', hideWeight: 'bool', workoutDays: 'json', weeklyTarget: 'num', workoutTime: 'num',
    wakeTime: 'num', bedTime: 'num', breakfastTime: 'num', lunchTime: 'num', dinnerTime: 'num', sweetTime: 'num',
    afternoonTime: 'num', eveningTime: 'num', foodLikes: 'json', foodDislikes: 'json', equipment: 'json',
    gymName: 'text', haptics: 'bool', warmupMinutes: 'num', kettlebells: 'json', approach: 'text', movementPlan: 'json', rhythm: 'json', rest: 'json',
  }),
  health: def<Single<T.HealthRestrictions>>('health_restrictions', 'id', {
    id: 'text', heartCondition: 'bool', dizziness: 'bool', medicationLimits: 'bool', recentEvent: 'bool',
    joints: 'json', clearance: 'text', trackOnly: 'bool', blockedExercises: 'json', clinicianNotes: 'text',
    progressionApproved: 'bool', saunaCleared: 'bool', saunaMinutes: 'num', allergens: 'json',
    customAllergies: 'json', dietNeeds: 'json', kneeRange: 'text', rangePrefs: 'json',
  }),
  notificationPrefs: def<Single<T.NotificationPreferences>>('notification_preferences', 'id', {
    id: 'text', enabled: 'bool', frequency: 'text', categories: 'json', quietStart: 'num', quietEnd: 'num',
    snoozeMinutes: 'num', discreet: 'bool',
  }),
  weights: def<T.WeightEntry>('weight_entries', 'id', { id: 'text', date: 'text', loggedAt: 'text', kg: 'num', note: 'text' }),
  measurements: def<T.BodyMeasurement>('body_measurements', 'id', { id: 'text', date: 'text', site: 'text', cm: 'num' }),
  photos: def<T.ProgressPhoto>('progress_photos', 'id', { id: 'text', date: 'text', file: 'text', note: 'text' }),
  templates: def<T.WorkoutTemplate>('workout_templates', 'id', { id: 'text', name: 'text', focus: 'text', position: 'num', items: 'json' }),
  sessions: def<T.WorkoutSession>('workout_sessions', 'id', {
    id: 'text', date: 'text', templateId: 'text', name: 'text', mode: 'text', status: 'text', startedAt: 'text',
    endedAt: 'text', minutes: 'num', stopReason: 'text', saunaMinutes: 'num', state: 'text',
  }),
  sets: def<T.ExerciseSet>('exercise_sets', 'id', {
    id: 'text', sessionId: 'text', exerciseId: 'text', machineId: 'text', setIndex: 'num', plannedReps: 'num',
    reps: 'num', load: 'num', unit: 'text', completedAt: 'text',
  }),
  results: def<T.ExerciseResult>('exercise_results', 'id', {
    id: 'text', sessionId: 'text', exerciseId: 'text', machineId: 'text', date: 'text', plannedSets: 'num',
    completedSets: 'num', load: 'num', unit: 'text', feel: 'text', skipped: 'bool',
  }),
  exercises: def<T.StoredExercise>('exercises', 'id', {
    id: 'text', name: 'text', region: 'text', primary: 'json', secondary: 'json', equipment: 'text', seated: 'bool',
    joints: 'json', machine: 'text', setup: 'json', seat: 'text', cues: 'json', breathing: 'text', mistakes: 'json',
    alternatives: 'json', capacity: 'text', safety: 'json',
  }),
  machines: def<T.GymMachine>('gym_machines', 'id', {
    id: 'text', exerciseId: 'text', name: 'text', gym: 'text', manufacturer: 'text', identifier: 'text',
    notes: 'text', photo: 'text', createdAt: 'text', archived: 'bool',
  }),
  machineSettings: def<T.MachineSettings>('machine_settings', 'machineId', {
    machineId: 'text', seat: 'text', pin: 'text', unit: 'text', increment: 'num', availableLoads: 'json',
    recommendedLoad: 'num', approvedSets: 'num', approvedReps: 'num', needsHelp: 'bool', count: 'num',
  }),
  workingWeights: def<T.WorkingWeight>('working_weight_history', 'id', {
    id: 'text', machineId: 'text', load: 'num', unit: 'text', source: 'text', confirmedAt: 'text',
  }),
  exerciseNotes: def<T.ExerciseNote>('exercise_notes', 'exerciseId', {
    exerciseId: 'text', favorite: 'bool', saved: 'bool', status: 'text', notes: 'text', rangeNote: 'text', comfort: 'text', demo: 'text', updatedAt: 'text',
  }),
  collections: def<T.WorkoutCollection>('workout_collections', 'id', {
    id: 'text', name: 'text', focus: 'text', group: 'text', minutes: 'num', items: 'json', createdAt: 'text',
  }),
  moves: def<T.WorkoutMove>('workout_moves', 'id', { id: 'text', fromDate: 'text', toDate: 'text' }),
  holds: def<T.SafetyHold>('safety_holds', 'id', { id: 'text', symptom: 'text', startedAt: 'text', clearedAt: 'text' }),
  plans: def<T.MealPlan>('meal_plans', 'id', { id: 'text', date: 'text', slot: 'text', mealId: 'text' }),
  mealLogs: def<T.MealLog>('meal_logs', 'id', {
    id: 'text', date: 'text', slot: 'text', mealId: 'text', label: 'text', kind: 'text', fullness: 'text', loggedAt: 'text',
  }),
  favorites: def<T.FavoriteMeal>('favorite_meals', 'mealId', { mealId: 'text', createdAt: 'text' }),
  signals: def<T.MealSignal>('meal_signals', 'id', { id: 'text', mealId: 'text', kind: 'text', createdAt: 'text' }),
  groceryLists: def<T.GroceryList>('grocery_lists', 'id', { id: 'text', weekStart: 'text', createdAt: 'text' }),
  groceryItems: def<T.GroceryItem>('grocery_items', 'id', {
    id: 'text', listId: 'text', ingredientId: 'text', name: 'text', section: 'text', qty: 'num', unit: 'text',
    checked: 'bool', have: 'bool', manual: 'bool', removed: 'bool',
  }),
  checkIns: def<T.DailyCheckIn>('daily_check_ins', 'id', { id: 'text', date: 'text', kind: 'text', note: 'text', createdAt: 'text' }),
  moods: def<T.MoodEntry>('mood_entries', 'id', { id: 'text', date: 'text', mood: 'text', source: 'text', createdAt: 'text' }),
  days: def<T.DayState>('day_states', 'date', {
    date: 'text', rough: 'bool', simplified: 'bool', notifications: 'text', focus: 'text', skippedItems: 'json',
  }),
  notifications: def<T.NotificationRecord>('notifications', 'id', {
    id: 'text', date: 'text', category: 'text', itemId: 'text', fireAt: 'text', status: 'text',
  }),
  milestones: def<T.Milestone>('milestones', 'id', {
    id: 'text', kind: 'text', title: 'text', targetKg: 'num', achievedOn: 'text', celebrated: 'bool', userDefined: 'bool', movement: 'text',
  }),
  movementChecks: def<T.MovementCheck>('movement_checks', 'id', {
    id: 'text', date: 'text', movement: 'text', ease: 'text', confidence: 'text', comfort: 'text', note: 'text', createdAt: 'text',
  }),
  activities: def<T.ActivityLog>('activities', 'id', {
    id: 'text', date: 'text', type: 'text', title: 'text', minutes: 'num', distanceKm: 'num', effort: 'text', comfort: 'text', place: 'text',
    note: 'text', source: 'text', externalId: 'text', startedAt: 'text', createdAt: 'text',
  }),
  rhythmOverrides: def<T.RhythmOverride>('rhythm_overrides', 'date', { date: 'text', day: 'json', status: 'text', createdAt: 'text' }),
  restNotes: def<T.RestNote>('rest_notes', 'id', { id: 'text', date: 'text', kind: 'text', text: 'text', createdAt: 'text' }),
  reviews: def<T.WeeklyReview>('weekly_reviews', 'weekStart', {
    weekStart: 'text', summary: 'text', feeling: 'text', simplifyNext: 'bool', createdAt: 'text',
  }),
  messages: def<T.CoachingMessage>('coaching_messages', 'id', { id: 'text', role: 'text', text: 'text', topic: 'text', createdAt: 'text' }),
} as const;

/** Custom meals span two tables, so they get their own repository. */
export interface MealRow { id: string; name: string; data: Omit<T.Meal, 'id' | 'name' | 'ingredients'>; createdAt: string }
export interface MealIngredientRow { id: string; mealId: string; ingredientId: string; qty: number; unit: string }
export const MEAL_TABLES = {
  meals: def<MealRow>('meals', 'id', { id: 'text', name: 'text', data: 'json', createdAt: 'text' }),
  mealIngredients: def<MealIngredientRow>('meal_ingredients', 'id', {
    id: 'text', mealId: 'text', ingredientId: 'text', qty: 'num', unit: 'text',
  }),
};

export const ALL_TABLES = { ...TABLES, ...MEAL_TABLES };
export const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
