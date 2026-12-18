import type { Driver } from './driver';

/**
 * Append-only. Never edit a shipped migration; add a new one.
 * The database's user_version is the number of migrations already applied.
 */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE user_profile (
    id TEXT PRIMARY KEY CHECK (id = 'me'), first_name TEXT NOT NULL DEFAULT '', age INTEGER, age_recorded_on TEXT,
    height_cm REAL, starting_kg REAL, goal_kg REAL, onboarded_at TEXT
  );
  CREATE TABLE user_preferences (
    id TEXT PRIMARY KEY CHECK (id = 'me'), units TEXT NOT NULL, theme TEXT NOT NULL, hide_weight INTEGER NOT NULL,
    workout_days TEXT NOT NULL, workout_time INTEGER NOT NULL, wake_time INTEGER NOT NULL, bed_time INTEGER NOT NULL,
    breakfast_time INTEGER NOT NULL, lunch_time INTEGER NOT NULL, dinner_time INTEGER NOT NULL,
    sweet_time INTEGER NOT NULL, afternoon_time INTEGER NOT NULL, evening_time INTEGER NOT NULL,
    food_likes TEXT NOT NULL, food_dislikes TEXT NOT NULL, equipment TEXT NOT NULL, gym_name TEXT NOT NULL,
    haptics INTEGER NOT NULL, warmup_minutes INTEGER NOT NULL
  );
  CREATE TABLE health_restrictions (
    id TEXT PRIMARY KEY CHECK (id = 'me'), heart_condition INTEGER NOT NULL, dizziness INTEGER NOT NULL,
    medication_limits INTEGER NOT NULL, recent_event INTEGER NOT NULL, joints TEXT NOT NULL, clearance TEXT NOT NULL,
    track_only INTEGER NOT NULL, blocked_exercises TEXT NOT NULL, clinician_notes TEXT NOT NULL,
    progression_approved INTEGER NOT NULL, sauna_cleared INTEGER NOT NULL, sauna_minutes INTEGER NOT NULL,
    allergens TEXT NOT NULL, custom_allergies TEXT NOT NULL, diet_needs TEXT NOT NULL
  );
  CREATE TABLE notification_preferences (
    id TEXT PRIMARY KEY CHECK (id = 'me'), enabled INTEGER NOT NULL, frequency TEXT NOT NULL, categories TEXT NOT NULL,
    quiet_start INTEGER NOT NULL, quiet_end INTEGER NOT NULL, snooze_minutes INTEGER NOT NULL, discreet INTEGER NOT NULL
  );
  CREATE TABLE weight_entries (
    id TEXT PRIMARY KEY, date TEXT NOT NULL, logged_at TEXT NOT NULL, kg REAL NOT NULL CHECK (kg BETWEEN 27 AND 454),
    note TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX weight_entries_date ON weight_entries (date);
  CREATE TABLE body_measurements (id TEXT PRIMARY KEY, date TEXT NOT NULL, site TEXT NOT NULL, cm REAL NOT NULL CHECK (cm > 0));
  CREATE TABLE progress_photos (id TEXT PRIMARY KEY, date TEXT NOT NULL, file TEXT NOT NULL, note TEXT NOT NULL DEFAULT '');
  CREATE TABLE exercises (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, region TEXT NOT NULL, "primary" TEXT NOT NULL, secondary TEXT NOT NULL,
    equipment TEXT NOT NULL, seated INTEGER NOT NULL, joints TEXT NOT NULL, machine TEXT NOT NULL, setup TEXT NOT NULL,
    seat TEXT NOT NULL, cues TEXT NOT NULL, breathing TEXT NOT NULL, mistakes TEXT NOT NULL, alternatives TEXT NOT NULL,
    capacity TEXT NOT NULL, safety TEXT NOT NULL
  );
  CREATE TABLE workout_templates (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, focus TEXT NOT NULL, position INTEGER NOT NULL, items TEXT NOT NULL
  );
  CREATE TABLE workout_sessions (
    id TEXT PRIMARY KEY, date TEXT NOT NULL, template_id TEXT, name TEXT NOT NULL, mode TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active','completed','partial','stopped')), started_at TEXT NOT NULL,
    ended_at TEXT, minutes REAL, stop_reason TEXT, sauna_minutes INTEGER, state TEXT
  );
  CREATE INDEX workout_sessions_date ON workout_sessions (date);
  CREATE UNIQUE INDEX workout_sessions_one_active ON workout_sessions (status) WHERE status = 'active';
  CREATE TABLE exercise_sets (
    id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES workout_sessions (id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL, machine_id TEXT, set_index INTEGER NOT NULL, planned_reps INTEGER NOT NULL,
    reps INTEGER NOT NULL, load REAL, unit TEXT NOT NULL, completed_at TEXT NOT NULL
  );
  CREATE INDEX exercise_sets_session ON exercise_sets (session_id);
  CREATE TABLE exercise_results (
    id TEXT PRIMARY KEY, session_id TEXT NOT NULL REFERENCES workout_sessions (id) ON DELETE CASCADE,
    exercise_id TEXT NOT NULL, machine_id TEXT, date TEXT NOT NULL, planned_sets INTEGER NOT NULL,
    completed_sets INTEGER NOT NULL, load REAL, unit TEXT NOT NULL, feel TEXT, skipped INTEGER NOT NULL
  );
  CREATE INDEX exercise_results_machine ON exercise_results (machine_id, date);
  CREATE TABLE gym_machines (
    id TEXT PRIMARY KEY, exercise_id TEXT NOT NULL, name TEXT NOT NULL, gym TEXT NOT NULL, manufacturer TEXT NOT NULL,
    identifier TEXT NOT NULL, notes TEXT NOT NULL, photo TEXT, created_at TEXT NOT NULL, archived INTEGER NOT NULL
  );
  CREATE TABLE machine_settings (
    machine_id TEXT PRIMARY KEY REFERENCES gym_machines (id) ON DELETE CASCADE, seat TEXT NOT NULL, pin TEXT NOT NULL,
    unit TEXT NOT NULL, increment REAL, available_loads TEXT NOT NULL, recommended_load REAL, approved_sets INTEGER,
    approved_reps INTEGER, needs_help INTEGER NOT NULL
  );
  CREATE TABLE working_weight_history (
    id TEXT PRIMARY KEY, machine_id TEXT NOT NULL REFERENCES gym_machines (id) ON DELETE CASCADE,
    load REAL NOT NULL CHECK (load >= 0), unit TEXT NOT NULL, source TEXT NOT NULL, confirmed_at TEXT NOT NULL
  );
  CREATE INDEX working_weight_machine ON working_weight_history (machine_id, confirmed_at);
  CREATE TABLE workout_moves (id TEXT PRIMARY KEY, from_date TEXT NOT NULL UNIQUE, to_date TEXT);
  CREATE TABLE safety_holds (id TEXT PRIMARY KEY, symptom TEXT NOT NULL, started_at TEXT NOT NULL, cleared_at TEXT);
  CREATE TABLE meals (id TEXT PRIMARY KEY, name TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE meal_ingredients (
    id TEXT PRIMARY KEY, meal_id TEXT NOT NULL REFERENCES meals (id) ON DELETE CASCADE, ingredient_id TEXT NOT NULL,
    qty REAL NOT NULL, unit TEXT NOT NULL
  );
  CREATE TABLE meal_plans (id TEXT PRIMARY KEY, date TEXT NOT NULL, slot TEXT NOT NULL, meal_id TEXT NOT NULL, UNIQUE (date, slot));
  CREATE TABLE meal_logs (
    id TEXT PRIMARY KEY, date TEXT NOT NULL, slot TEXT NOT NULL, meal_id TEXT, label TEXT NOT NULL, kind TEXT NOT NULL,
    fullness TEXT, logged_at TEXT NOT NULL
  );
  CREATE INDEX meal_logs_date ON meal_logs (date);
  CREATE TABLE favorite_meals (meal_id TEXT PRIMARY KEY, created_at TEXT NOT NULL);
  CREATE TABLE meal_signals (id TEXT PRIMARY KEY, meal_id TEXT NOT NULL, kind TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE grocery_lists (id TEXT PRIMARY KEY, week_start TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL);
  CREATE TABLE grocery_items (
    id TEXT PRIMARY KEY, list_id TEXT NOT NULL REFERENCES grocery_lists (id) ON DELETE CASCADE, ingredient_id TEXT,
    name TEXT NOT NULL, section TEXT NOT NULL, qty REAL, unit TEXT NOT NULL, checked INTEGER NOT NULL,
    have INTEGER NOT NULL, manual INTEGER NOT NULL, removed INTEGER NOT NULL
  );
  CREATE TABLE daily_check_ins (
    id TEXT PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL,
    UNIQUE (date, kind)
  );
  CREATE TABLE mood_entries (id TEXT PRIMARY KEY, date TEXT NOT NULL, mood TEXT NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL);
  CREATE TABLE day_states (
    date TEXT PRIMARY KEY, rough INTEGER NOT NULL, simplified INTEGER NOT NULL, notifications TEXT NOT NULL, focus TEXT,
    skipped_items TEXT NOT NULL
  );
  CREATE TABLE notifications (
    id TEXT PRIMARY KEY, date TEXT NOT NULL, category TEXT NOT NULL, item_id TEXT, fire_at TEXT NOT NULL, status TEXT NOT NULL
  );
  CREATE TABLE milestones (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, target_kg REAL, achieved_on TEXT,
    celebrated INTEGER NOT NULL, user_defined INTEGER NOT NULL
  );
  CREATE TABLE weekly_reviews (
    week_start TEXT PRIMARY KEY, summary TEXT NOT NULL, feeling TEXT, simplify_next INTEGER NOT NULL, created_at TEXT NOT NULL
  );
  CREATE TABLE coaching_messages (id TEXT PRIMARY KEY, role TEXT NOT NULL, text TEXT NOT NULL, topic TEXT NOT NULL, created_at TEXT NOT NULL);
  `,
  // The weekly target used to be the number of gym days, so everyone keeps the target they had.
  `
  ALTER TABLE user_preferences ADD COLUMN weekly_target INTEGER NOT NULL DEFAULT 3;
  UPDATE user_preferences SET weekly_target =
    CASE WHEN workout_days = '[]' THEN 0 ELSE length(workout_days) - length(replace(workout_days, ',', '')) + 1 END;
  `,
  // Exercise experience 2.0: kettlebells at home, Train within my range, notes on each exercise, and collections.
  `
  ALTER TABLE user_preferences ADD COLUMN kettlebells TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE health_restrictions ADD COLUMN knee_range TEXT;
  ALTER TABLE health_restrictions ADD COLUMN range_prefs TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE machine_settings ADD COLUMN count INTEGER CHECK (count IS NULL OR count BETWEEN 1 AND 2);
  CREATE TABLE exercise_notes (
    exercise_id TEXT PRIMARY KEY, favorite INTEGER NOT NULL, saved INTEGER NOT NULL, status TEXT, notes TEXT NOT NULL,
    range_note TEXT NOT NULL, comfort TEXT, demo TEXT, updated_at TEXT NOT NULL
  );
  CREATE TABLE workout_collections (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, focus TEXT NOT NULL, "group" TEXT NOT NULL, minutes INTEGER, items TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  `,
  // Strength for Life: the training approach, movements set aside, wins linked to a movement, and how movements feel.
  // Everyone already here keeps their own workouts and plan until they choose to switch.
  `
  ALTER TABLE user_preferences ADD COLUMN approach TEXT NOT NULL DEFAULT 'classic' CHECK (approach IN ('strength-for-life', 'classic'));
  ALTER TABLE user_preferences ADD COLUMN movement_plan TEXT NOT NULL DEFAULT '{"deferred":[],"later":[],"discuss":[]}';
  ALTER TABLE milestones ADD COLUMN movement TEXT;
  CREATE TABLE movement_checks (
    id TEXT PRIMARY KEY, date TEXT NOT NULL, movement TEXT NOT NULL CHECK (movement IN ('squat', 'hinge', 'lunge', 'push', 'pull', 'rotation', 'gait')),
    ease TEXT, confidence TEXT, comfort TEXT, note TEXT NOT NULL, created_at TEXT NOT NULL
  );
  `,
  // 5: My Weekly Rhythm and weekly rest. Both start switched off, so nothing changes until the user chooses.
  `
  ALTER TABLE user_preferences ADD COLUMN rhythm TEXT NOT NULL DEFAULT '{"enabled":false,"days":[],"activeTarget":6,"preset":null}';
  ALTER TABLE user_preferences ADD COLUMN rest TEXT NOT NULL DEFAULT '{"enabled":false,"wording":"shabbat","startMode":"custom","startDay":5,"startTime":1080,"startOffset":18,"endMode":"custom","endDay":6,"endTime":1140,"nightfallMinutes":45,"place":null,"keepFood":true,"keepOther":false,"calmToday":true}';
  CREATE TABLE activities (
    id TEXT PRIMARY KEY, date TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('strength', 'kettlebell', 'walk', 'outdoor-walk', 'treadmill', 'peloton', 'cycling', 'swim', 'mobility', 'stretching', 'pt', 'recovery', 'custom')),
    title TEXT NOT NULL, minutes REAL, distance_km REAL, effort TEXT, comfort TEXT, place TEXT, note TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('manual', 'apple-health', 'health-connect')), external_id TEXT NOT NULL,
    started_at TEXT, created_at TEXT NOT NULL, UNIQUE (source, external_id)
  );
  CREATE INDEX activities_date ON activities (date);
  CREATE TABLE rhythm_overrides (
    date TEXT PRIMARY KEY, day TEXT NOT NULL, status TEXT NOT NULL CHECK (status IN ('rescheduled', 'chosen', 'rest', 'deferred')), created_at TEXT NOT NULL
  );
  CREATE TABLE rest_notes (
    id TEXT PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('gratitude', 'reflection')), text TEXT NOT NULL, created_at TEXT NOT NULL
  );
  `,
];

export async function migrate(driver: Driver): Promise<void> {
  await driver.exec('PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;');
  const [{ user_version: version }] = await driver.all<{ user_version: number }>('PRAGMA user_version');
  if (version > MIGRATIONS.length) throw new Error('This data was saved by a newer version of FitBritt. Update the app to open it.');
  for (let i = version; i < MIGRATIONS.length; i++) {
    await driver.exec('BEGIN');
    try {
      await driver.exec(MIGRATIONS[i]);
      await driver.exec(`PRAGMA user_version = ${i + 1}`);
      await driver.exec('COMMIT');
    } catch (error) {
      await driver.exec('ROLLBACK');
      throw error;
    }
  }
}
