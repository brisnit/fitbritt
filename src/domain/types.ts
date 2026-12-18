import type { DateKey } from './dates';

export type Units = 'imperial' | 'metric';
export type LoadUnit = 'lb' | 'kg';
export type ThemeMode = 'system' | 'dark' | 'light';

// ── Profile ──────────────────────────────────────────────────────────────
export interface UserProfile {
  firstName: string;
  age: number | null;
  ageRecordedOn: DateKey | null;
  heightCm: number | null;
  startingKg: number | null;
  goalKg: number | null;
  onboardedAt: string | null;
}

export interface UserPreferences {
  units: Units;
  theme: ThemeMode;
  hideWeight: boolean;
  /** 0 = Sunday … 6 = Saturday */
  workoutDays: number[];
  /** Workouts to aim for each week, whatever the number of gym days. 0 means no goal. */
  weeklyTarget: number;
  workoutTime: number;
  wakeTime: number;
  bedTime: number;
  breakfastTime: number;
  lunchTime: number;
  dinnerTime: number;
  sweetTime: number;
  afternoonTime: number;
  eveningTime: number;
  foodLikes: string[];
  foodDislikes: string[];
  equipment: string[];
  gymName: string;
  haptics: boolean;
  warmupMinutes: number;
  /** Kettlebells at home. Each entry is one size, with how many of that size you have. */
  kettlebells: OwnedWeight[];
  /** Strength for Life (three full-body workouts around the seven movements), or the original upper/lower plan. */
  approach: TrainingApproach;
  /** Movements set aside by the user. Only the user changes this: nothing unlocks on its own. */
  movementPlan: MovementPlan;
  /** My Weekly Rhythm: what each day of the week usually holds. Off until the user turns it on. */
  rhythm: WeeklyRhythm;
  /** An optional weekly rest period, such as Shabbat. Off until the user turns it on. */
  rest: RestSettings;
}

// ── My Weekly Rhythm ─────────────────────────────────────────────────────
export type ActivityType =
  | 'strength' | 'kettlebell' | 'walk' | 'outdoor-walk' | 'treadmill' | 'peloton' | 'cycling' | 'swim'
  | 'mobility' | 'stretching' | 'pt' | 'recovery' | 'custom';
/** When in the day: an exact time, a part of the day, a window, or whenever. */
export type TimeMode = 'specific' | 'anytime' | 'morning' | 'afternoon' | 'evening' | 'window';
export type ActivityPlace = 'gym' | 'home' | 'outdoors' | 'pool' | 'anywhere';
export interface PlannedActivity {
  id: string;
  /** 'choose' leaves it to the day itself. */
  type: ActivityType | 'choose';
  title: string;
  time: TimeMode;
  /** Minutes after midnight, for a specific time or the start of a window. */
  start: number | null;
  /** End of a window. */
  end: number | null;
  minutes: number | null;
  places: ActivityPlace[];
  /** A workout to follow, or null to take the next one in the rotation. */
  templateId: string | null;
  remind: boolean;
  /** Something easier to do instead, in the user's words. */
  alternative: string | null;
  optional: boolean;
}
/** Strength: a Strength for Life day. Flexible: decided on the day. Rest: an intentional day off. */
export type DayKind = 'strength' | 'active' | 'flexible' | 'rest';
export interface RhythmDay { kind: DayKind; label: string; activities: PlannedActivity[] }
export interface WeeklyRhythm {
  enabled: boolean;
  /** Sunday first, seven of them. */
  days: RhythmDay[];
  activeTarget: number;
  preset: 'six-day' | null;
}
/** One date that differs from the usual week: changed, picked on the day, or a rest day taken. */
export type OverrideStatus = 'rescheduled' | 'chosen' | 'rest' | 'deferred';
export interface RhythmOverride { date: DateKey; day: RhythmDay; status: OverrideStatus; createdAt: string }

/** Where an activity came from. Imports carry the other app's id, so the same one never arrives twice. */
export type ActivitySource = 'manual' | 'apple-health' | 'health-connect';
export type Effort = 'easy' | 'moderate' | 'hard';
export type Comfort = 'uncomfortable' | 'okay' | 'comfortable';
export interface ActivityLog {
  id: string; date: DateKey; type: ActivityType; title: string;
  minutes: number | null; distanceKm: number | null; effort: Effort | null; comfort: Comfort | null;
  place: ActivityPlace | null; note: string;
  source: ActivitySource;
  /** The id in the source. A manual entry uses its own id. */
  externalId: string;
  startedAt: string | null; createdAt: string;
}

// ── Weekly rest ──────────────────────────────────────────────────────────
export interface RestPlace { label: string; lat: number; lon: number }
export interface RestSettings {
  enabled: boolean;
  /** 'shabbat' uses Shabbat language. 'rest' keeps it general. */
  wording: 'shabbat' | 'rest';
  startMode: 'custom' | 'sunset';
  /** 0 = Sunday … 6 = Saturday. */
  startDay: number;
  startTime: number;
  /** How long before sunset it begins. */
  startOffset: number;
  endMode: 'custom' | 'sunset' | 'nightfall';
  endDay: number;
  endTime: number;
  /** Minutes after sunset that count as nightfall. The user picks this; FitBritt doesn't assume a calculation. */
  nightfallMinutes: number;
  place: RestPlace | null;
  keepFood: boolean;
  keepOther: boolean;
  calmToday: boolean;
}
export interface RestNote { id: string; date: DateKey; kind: 'gratitude' | 'reflection'; text: string; createdAt: string }
export type TrainingApproach = 'strength-for-life' | 'classic';
/** The seven fundamental human movement patterns FitBritt is built around. */
export type Movement = 'squat' | 'hinge' | 'lunge' | 'push' | 'pull' | 'rotation' | 'gait';
/** Deferred: left out of workouts. Later: saved to come back to. Discuss: a question for the physical therapist. */
export interface MovementPlan { deferred: Movement[]; later: Movement[]; discuss: Movement[] }
export interface OwnedWeight { load: number; unit: LoadUnit; count: number }

export type Allergen =
  | 'dairy' | 'egg' | 'fish' | 'shellfish' | 'peanut' | 'tree nut' | 'soy' | 'wheat' | 'sesame';
export type DietNeed =
  | 'vegetarian' | 'pescatarian' | 'no pork' | 'gluten-free' | 'dairy-free' | 'lower-sodium' | 'lower-sugar';
export type Joint = 'knee' | 'hip' | 'back' | 'shoulder' | 'elbow' | 'wrist' | 'ankle';
export type Clearance = 'cleared' | 'cleared_with_limits' | 'not_yet' | 'unsure';

export interface HealthRestrictions {
  heartCondition: boolean;
  dizziness: boolean;
  medicationLimits: boolean;
  recentEvent: boolean;
  joints: Joint[];
  clearance: Clearance;
  /** Personal choice: track gym visits with no exercise recommendations at all. */
  trackOnly: boolean;
  /** Exercises a clinician has ruled out. */
  blockedExercises: string[];
  clinicianNotes: string;
  /** Clinician or trainer allows load reviews after comfortable sessions. */
  progressionApproved: boolean;
  saunaCleared: boolean;
  saunaMinutes: number;
  allergens: Allergen[];
  customAllergies: string[];
  dietNeeds: DietNeed[];
  /** Train within my range. Null means it hasn't been answered, so nothing extra is filtered. */
  kneeRange: KneeRange | null;
  rangePrefs: RangePref[];
}

export type KneeRange = 'very-limited' | 'limited' | 'moderate' | 'full' | 'unsure';
export type RangePref =
  | 'no-deep-knee' | 'no-kneeling' | 'no-jumping' | 'no-impact' | 'no-floor' | 'prefer-seated' | 'prefer-supported'
  | 'no-balance' | 'no-loaded-squat' | 'no-ballistic' | 'clinician-only';

// ── Body ─────────────────────────────────────────────────────────────────
export interface WeightEntry { id: string; date: DateKey; loggedAt: string; kg: number; note: string }
export interface BodyMeasurement { id: string; date: DateKey; site: string; cm: number }
export interface ProgressPhoto { id: string; date: DateKey; file: string; note: string }

// ── Workout ──────────────────────────────────────────────────────────────
export type Muscle =
  | 'chest' | 'upper back' | 'lats' | 'shoulders' | 'biceps' | 'triceps' | 'core'
  | 'glutes' | 'quads' | 'hamstrings' | 'outer hips' | 'inner thighs' | 'calves' | 'lower back' | 'forearms';

/** The equipment family an exercise belongs to. "Supported" is a separate flag, since it cuts across these. */
export type ExerciseKind = 'machine' | 'kettlebell' | 'dumbbell' | 'barbell' | 'cable' | 'bodyweight' | 'mobility' | 'cardio';
export type Pattern = 'push' | 'pull' | 'hinge' | 'squat' | 'lunge' | 'rotation' | 'carry' | 'core' | 'single-joint' | 'full-body' | 'mobility' | 'cardio';
export type Level = 'beginner' | 'intermediate' | 'advanced';
/** 0 none, 1 low, 2 moderate, 3 high. For knees: 0 straight, 1 slight bend, 2 to about a right angle, 3 deeper. */
export type Demand = 0 | 1 | 2 | 3;
export interface Demands {
  knee: Demand; hip: Demand; back: Demand; balance: Demand; cardio: Demand; technique: Demand;
  floor: boolean; kneeling: boolean; jumping: boolean; impact: 'none' | 'low' | 'high'; ballistic: boolean; loadedSquat: boolean;
}

export interface Exercise {
  id: string;
  name: string;
  region: 'upper' | 'lower' | 'core';
  primary: Muscle[];
  secondary: Muscle[];
  equipment: string;
  seated: boolean;
  /** Joints that carry meaningful work, used for suitability checks. */
  joints: Joint[];
  machine: string;
  setup: string[];
  seat: string;
  cues: string[];
  breathing: string;
  mistakes: string[];
  alternatives: string[];
  capacity: string;
  safety: string[];
  // Built-in exercises fill these in. Ones added by hand may not have them, so read them through domain/library.
  kind?: ExerciseKind;
  pattern?: Pattern;
  level?: Level;
  supported?: boolean;
  demands?: Demands;
  /** Reps, or a hold or walk measured in seconds, or minutes of cardio. */
  measure?: 'reps' | 'seconds' | 'minutes';
  perSide?: boolean;
  /** Free weights held in one hand, two, or either. Two means each one is logged at its own weight. */
  hands?: 'one' | 'two' | 'either';
  why?: string;
  tips?: string[];
  grip?: string;
  /** Where it sits among its neighbours, such as how one deadlift differs from another. */
  differs?: string;
  /** Height of the equipment or start position, when it matters for knees, hips or back. */
  height?: string;
  family?: 'hinge' | 'squat';
  variants?: { supported?: string; seated?: string; reduced?: string; equipment?: string[] };
}

/** Exercises added by hand are stored with only the original fields. */
export type StoredExercise = Omit<Exercise, 'kind' | 'pattern' | 'level' | 'supported' | 'demands' | 'measure' | 'perSide' | 'hands' | 'why' | 'tips' | 'grip' | 'differs' | 'height' | 'family' | 'variants'>;

export interface TemplateItem { exerciseId: string; sets: number; reps: number; restSec: number }
export interface WorkoutTemplate { id: string; name: string; focus: string; position: number; items: TemplateItem[] }

export interface GymMachine {
  id: string;
  exerciseId: string;
  name: string;
  gym: string;
  manufacturer: string;
  identifier: string;
  notes: string;
  photo: string | null;
  createdAt: string;
  archived: boolean;
}

export interface MachineSettings {
  machineId: string;
  seat: string;
  pin: string;
  unit: LoadUnit;
  /** Gap between plates. Zero or null means it isn't known, so nothing is ever suggested. */
  increment: number | null;
  /** Exact loads printed on the stack, when the gaps are uneven. Wins over increment. */
  availableLoads: number[];
  recommendedLoad: number | null;
  approvedSets: number | null;
  approvedReps: number | null;
  /** Waiting on a trainer or clinician before any load is planned. */
  needsHelp: boolean;
  /** Free weights: how many you hold. The load is always the weight of one. Null for machines. */
  count: number | null;
}

export type WeightSource = 'self' | 'professional' | 'increase' | 'decrease';
export interface WorkingWeight { id: string; machineId: string; load: number; unit: LoadUnit; source: WeightSource; confirmedAt: string }

export type Feel = 'easy' | 'comfortable' | 'difficult' | 'painful';
export type SessionStatus = 'active' | 'completed' | 'partial' | 'stopped';

export interface WorkoutSession {
  id: string;
  date: DateKey;
  templateId: string | null;
  name: string;
  mode: 'full' | 'short' | 'visit';
  status: SessionStatus;
  startedAt: string;
  endedAt: string | null;
  minutes: number | null;
  stopReason: string | null;
  saunaMinutes: number | null;
  state: string | null;
}

export interface ExerciseSet {
  id: string;
  sessionId: string;
  exerciseId: string;
  machineId: string | null;
  setIndex: number;
  plannedReps: number;
  reps: number;
  load: number | null;
  unit: LoadUnit;
  completedAt: string;
}

export interface ExerciseResult {
  id: string;
  sessionId: string;
  exerciseId: string;
  machineId: string | null;
  date: DateKey;
  plannedSets: number;
  completedSets: number;
  load: number | null;
  unit: LoadUnit;
  feel: Feel | null;
  skipped: boolean;
}

/** Everything personal about one exercise that isn't a workout record. */
export type ExerciseStatus = 'learning' | 'approved' | 'practicing' | 'paused' | 'not-now';
export interface ExerciseNote {
  exerciseId: string;
  favorite: boolean;
  saved: boolean;
  status: ExerciseStatus | null;
  notes: string;
  rangeNote: string;
  comfort: 'comfortable' | 'uncomfortable' | null;
  /** Whether the demonstration starts open or folded away during a workout. */
  demo: 'open' | 'closed' | null;
  updatedAt: string;
}
export interface WorkoutCollection {
  id: string; name: string; focus: string; group: 'kettlebell' | 'mine'; minutes: number | null; items: TemplateItem[]; createdAt: string;
}

export interface WorkoutMove { id: string; fromDate: DateKey; toDate: DateKey | null }
export interface SafetyHold { id: string; symptom: string; startedAt: string; clearedAt: string | null }

// ── Food ─────────────────────────────────────────────────────────────────
export type Section = 'Produce' | 'Protein' | 'Dairy' | 'Pantry' | 'Frozen' | 'Snacks' | 'Desserts';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'sweet';
export type Mood = 'savory' | 'sweet' | 'filling' | 'light';
export type Place = 'home' | 'work' | 'restaurant' | 'drive-through' | 'grocery store';
export type MealTag = 'quick' | 'no-cook' | 'restaurant' | 'budget' | 'convenience';
export type PortionKind = 'veg' | 'protein' | 'starch' | 'fat' | 'fruit' | 'treat';

export interface MealIngredient { id: string; qty: number; unit: string }
export interface Portion { kind: PortionKind; label: string }

export interface Meal {
  id: string;
  name: string;
  slots: MealSlot[];
  minutes: number;
  moods: Mood[];
  places: Place[];
  tags: MealTag[];
  ingredients: MealIngredient[];
  portions: Portion[];
  steps: string[];
  swaps: string[];
  /** Bought ready to eat: checked for allergens but never added to groceries. */
  eatOut?: boolean;
  custom?: boolean;
  photo?: string | null;
}

export interface MealPlan { id: string; date: DateKey; slot: MealSlot; mealId: string }
export type Fullness = 'hungry' | 'satisfied' | 'full';
export type MealLogKind = 'planned' | 'other' | 'skipped';
export interface MealLog {
  id: string; date: DateKey; slot: MealSlot; mealId: string | null; label: string;
  kind: MealLogKind; fullness: Fullness | null; loggedAt: string;
}
export interface FavoriteMeal { mealId: string; createdAt: string }
export interface MealSignal { id: string; mealId: string; kind: 'swapped'; createdAt: string }
export interface GroceryList { id: string; weekStart: DateKey; createdAt: string }
export interface GroceryItem {
  id: string; listId: string; ingredientId: string | null; name: string; section: Section;
  qty: number | null; unit: string; checked: boolean; have: boolean; manual: boolean; removed: boolean;
}

// ── Daily life ───────────────────────────────────────────────────────────
export type CheckInKind = 'morning' | 'afternoon' | 'evening';
export type MoodLevel = 'good' | 'okay' | 'low' | 'rough';
export interface DailyCheckIn { id: string; date: DateKey; kind: CheckInKind; note: string; createdAt: string }
export interface MoodEntry { id: string; date: DateKey; mood: MoodLevel; source: string; createdAt: string }

/** Anything that only applies to one date. Tomorrow has no row, so tomorrow is always normal. */
export interface DayState {
  date: DateKey;
  rough: boolean;
  simplified: boolean;
  notifications: 'normal' | 'reduced' | 'paused';
  focus: string | null;
  skippedItems: string[];
}

// ── Notifications ────────────────────────────────────────────────────────
export type NotificationCategory =
  | 'morning' | 'prep' | 'meal' | 'gym' | 'movement' | 'evening' | 'weight' | 'grocery' | 'bedtime' | 'return';
export type Frequency = 'gentle' | 'steady' | 'full';
export interface NotificationPreferences {
  enabled: boolean;
  frequency: Frequency;
  categories: Record<Exclude<NotificationCategory, 'return'>, boolean>;
  quietStart: number;
  quietEnd: number;
  snoozeMinutes: number;
  discreet: boolean;
}
export interface NotificationRecord {
  id: string; date: DateKey; category: NotificationCategory; itemId: string | null;
  fireAt: string; status: 'scheduled' | 'done' | 'skipped' | 'snoozed' | 'cancelled';
}

// ── Reflection ───────────────────────────────────────────────────────────
export interface Milestone {
  id: string; kind: 'weight-loss' | 'weight-target' | 'workouts' | 'week' | 'month' | 'return' | 'personal';
  title: string; targetKg: number | null; achievedOn: DateKey | null; celebrated: boolean; userDefined: boolean;
  /** For everyday wins: the movement it relates to, if the user picked one. */
  movement: Movement | null;
}
/** How a movement feels in everyday life, in the user's own words. Only ever what was logged. */
export type Ease = 'harder' | 'same' | 'easier';
export type Confidence = 'low' | 'some' | 'high';
export interface MovementCheck {
  id: string; date: DateKey; movement: Movement; ease: Ease | null; confidence: Confidence | null; comfort: 'uncomfortable' | 'okay' | 'comfortable' | null; note: string; createdAt: string;
}
export type WeekFeeling = 'great' | 'good' | 'difficult' | 'overwhelming';
export interface WeeklyReview {
  weekStart: DateKey; summary: string; feeling: WeekFeeling | null; simplifyNext: boolean; createdAt: string;
}
export interface CoachingMessage { id: string; role: 'coach' | 'me'; text: string; topic: string; createdAt: string }
