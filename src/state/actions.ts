import { CLASSIC_TEMPLATES, DEFAULT_HEALTH, DEFAULT_NOTIFICATIONS, DEFAULT_PREFERENCES, DEFAULT_PROFILE, DEFAULT_TEMPLATES, emptyDay } from '../data/defaults';
import { isMovement, togglePlan } from '../domain/movement';
import { newId, type Repos, type Store } from '../data/store';
import { selectCoach } from '../domain/coach';
import { addDays, toKey, weekDays, weekStart, weekday, type DateKey } from '../domain/dates';
import { groceryNeeds, mergeGroceries, planWeek, recommend } from '../domain/food';
import { BUILT_IN_MILESTONES, FIRST_TARGET_ID, newlyAchieved } from '../domain/milestones';
import { snoozeUntil } from '../domain/notifications';
import { quietDuringRest, roundPlace, validPlace } from '../domain/rest';
import { activityDef, chosenDay, FLEX_CHOICES, isActivityType, rhythmFromSchedule, scheduleFromRhythm, sixDayPreset } from '../domain/rhythm';
import { latestWorking } from '../domain/progression';
import { reviewLines, shouldSimplify } from '../domain/review';
import { reduce, sessionOutcome, createSession, trimForShort, type SessionEvent, type SessionItem, type SessionState } from '../domain/session';
import type {
  ActivityLog, ActivityPlace, ActivityType, Comfort, Effort, OverrideStatus, PlannedActivity, RestNote, RestSettings, RhythmDay, WeeklyRhythm,
  CheckInKind, DayState, ExerciseNote, Fullness, TemplateItem, WorkoutCollection, GroceryItem, GymMachine, HealthRestrictions, MachineSettings, Meal, MealLogKind, MealSlot, Milestone, MoodLevel,
  Movement, MovementCheck, MovementPlan, TrainingApproach, NotificationPreferences, NotificationRecord, Section, UserPreferences, UserProfile, WeekFeeling, WeightSource, WorkoutSession, WorkoutTemplate,
} from '../domain/types';
import { countsAsVisit, looksLikeSame, MAX_MINUTES } from '../domain/workoutSchedule';
import { MAX_KG, MIN_KG } from '../domain/units';
import * as sel from './selectors';

type Clock = () => Date;
export type Actions = ReturnType<typeof createActions>;
export interface MachineInput { machine: Omit<GymMachine, 'id' | 'createdAt' | 'archived'> & { id?: string }; settings: Omit<MachineSettings, 'machineId'>; workingLoad: number | null; source: WeightSource }

/** Everything a person can do. Screens call these; no screen touches the database directly. */
export function createActions(store: Store, clock: Clock = () => new Date()) {
  // Inside store.write this is current, because writes queue and each one refreshes it. Anything that
  // decides what to write from it must read it there, or two quick taps work from the same old data.
  const s = () => store.snapshot;
  const iso = () => clock().toISOString();
  const todayKey = () => toKey(clock());

  const syncMilestones = () => store.write(async (r) => {
    const snap = s();
    const { onboardedAt } = sel.profile(snap);
    const earned = newlyAchieved(snap.milestones, {
      today: todayKey(), startingKg: sel.profile(snap).startingKg, weights: snap.weights, sessions: snap.sessions,
      weeklyTarget: sel.prefs(snap).weeklyTarget, activeDates: sel.allActiveDates(snap), days: snap.days,
      since: onboardedAt ? toKey(new Date(onboardedAt)) : null,
    });
    for (const m of earned) await r.milestones.put(m);
  });

  const patchDay = async (r: Repos, date: DateKey, patch: Partial<DayState>) =>
    r.days.put({ ...((await r.days.get(date)) ?? emptyDay(date)), ...patch, date });

  /** Only the fields a day has, with sensible bounds, so a bad edit can't break the week. */
  const cleanDay = (d: RhythmDay): RhythmDay => ({
    kind: d.kind, label: d.label.trim().slice(0, 80) || 'Day',
    activities: d.kind === 'rest' ? [] : d.activities.slice(0, 4).map((a) => ({
      ...a, title: a.title.trim().slice(0, 80) || (a.type === 'choose' ? 'Whatever fits' : activityDef(a.type).label),
      start: a.start === null ? null : Math.max(0, Math.min(1439, a.start)), end: a.end === null ? null : Math.max(0, Math.min(1439, a.end)),
      minutes: a.minutes === null ? null : Math.max(1, Math.min(600, a.minutes)), alternative: a.alternative?.trim().slice(0, 120) || null,
    })),
  });

  const validWeight = (kg: number) => {
    if (!Number.isFinite(kg) || kg < MIN_KG || kg > MAX_KG) throw new Error('That weight is outside the range FitBritt can record.');
  };

  // ── Workout session plumbing ───────────────────────────────────────────
  async function saveResult(r: Repos, session: WorkoutSession, item: SessionItem) {
    if (item.status === 'pending' && !item.done.length) return;
    await r.results.put({
      id: `${session.id}:${item.exerciseId}`, sessionId: session.id, exerciseId: item.exerciseId, machineId: item.machineId, date: session.date,
      plannedSets: item.sets, completedSets: item.done.length, load: item.done.at(-1)?.load ?? item.load, unit: item.unit, feel: item.feel,
      skipped: item.done.length === 0,
    });
  }

  async function confirmWorking(r: Repos, machineId: string, load: number, unit: 'lb' | 'kg', source: WeightSource) {
    const last = latestWorking(await r.workingWeights.all({ where: { machineId } }), machineId);
    if (last?.load === load && last.unit === unit) return;
    await r.workingWeights.put({ id: newId('ww'), machineId, load, unit, source, confirmedAt: iso() });
  }

  // The database would remove these on its own, but then nothing would tell the screens to read them again.
  async function removeSession(r: Repos, id: string) {
    for (const x of await r.sets.all({ where: { sessionId: id } })) await r.sets.remove(x.id);
    for (const x of await r.results.all({ where: { sessionId: id } })) await r.results.remove(x.id);
    await r.sessions.remove(id);
  }

  const current = (): { session: WorkoutSession; state: SessionState } => {
    const session = sel.activeSession(s());
    const state = sel.sessionState(session);
    if (!session || !state) throw new Error('There’s no workout in progress.');
    return { session, state };
  };

  const endSession = (status: 'finish' | 'stopped', stopReason: string | null, saunaMinutes: number | null) => store.write(async (r) => {
    if (!sel.activeSession(s())) return; // Already ended, by a second tap or a symptom stop.
    const { session, state } = current();
    const now = clock().getTime();
    // If the app was left open long after the last set, don't count the idle time.
    const lastSet = Math.max(state.startedAt, ...state.items.flatMap((i) => i.done.map((d) => d.at)));
    const end = Math.min(now, lastSet + 20 * 60_000);
    await r.sessions.put({
      ...session, status: status === 'stopped' ? 'stopped' : sessionOutcome(state), endedAt: new Date(end).toISOString(),
      minutes: Math.max(1, Math.round((end - state.startedAt) / 60_000)), stopReason, saunaMinutes, state: null,
    });
    for (const item of state.items) await saveResult(r, session, item);
  });

  const actions = {
    /** Safe to call at every launch. Fills in anything missing and never overwrites. */
    async ensureDefaults() {
      await store.write(async (r) => {
        if (!(await r.profile.get('me'))) await r.profile.put({ ...DEFAULT_PROFILE, id: 'me' });
        if (!(await r.preferences.get('me'))) await r.preferences.put({ ...DEFAULT_PREFERENCES, id: 'me' });
        if (!(await r.health.get('me'))) await r.health.put({ ...DEFAULT_HEALTH, id: 'me' });
        if (!(await r.notificationPrefs.get('me'))) await r.notificationPrefs.put({ ...DEFAULT_NOTIFICATIONS, id: 'me' });
        if (!(await r.templates.first())) for (const t of DEFAULT_TEMPLATES) await r.templates.put(t);
        for (const m of BUILT_IN_MILESTONES) if (!(await r.milestones.get(m.id))) await r.milestones.put(m);
      });
    },

    // ── Profile ──────────────────────────────────────────────────────────
    updateProfile: (p: Partial<UserProfile>) => store.write(async (r) => {
      await r.profile.put({ ...sel.profile(s()), ...p, ...(p.age !== undefined ? { ageRecordedOn: todayKey() } : {}), id: 'me' });
    }),
    updatePrefs: (p: Partial<UserPreferences>) => store.write((r) => r.preferences.put({ ...sel.prefs(s()), ...p, id: 'me' })),
    updateHealth: (p: Partial<HealthRestrictions>) => store.write((r) => r.health.put({ ...sel.health(s()), ...p, id: 'me' })),
    updateNotificationPrefs: (p: Partial<NotificationPreferences>) => store.write((r) => r.notificationPrefs.put({ ...sel.notificationPrefs(s()), ...p, id: 'me' })),

    async completeOnboarding(input: { profile: Partial<UserProfile>; prefs: Partial<UserPreferences>; health: Partial<HealthRestrictions>; currentKg: number | null; firstTargetKg: number | null }) {
      if (input.currentKg !== null) validWeight(input.currentKg);
      await store.write(async (r) => {
        const startingKg = input.profile.startingKg ?? input.currentKg;
        await r.profile.put({ ...sel.profile(s()), ...input.profile, startingKg, ageRecordedOn: todayKey(), onboardedAt: iso(), id: 'me' });
        await r.preferences.put({ ...sel.prefs(s()), ...input.prefs, id: 'me' });
        await r.health.put({ ...sel.health(s()), ...input.health, id: 'me' });
        if (input.currentKg !== null) await r.weights.put({ id: newId('w'), date: todayKey(), loggedAt: iso(), kg: input.currentKg, note: '' });
        if (input.firstTargetKg !== null) await r.milestones.put({ id: FIRST_TARGET_ID, kind: 'weight-target', title: '', targetKg: input.firstTargetKg, achievedOn: null, celebrated: false, userDefined: true, movement: null });
      });
      // Untouched starter workouts are rebuilt around the answers just given. Anything the user changed stays.
      const untouched = !s().sessions.length && JSON.stringify([...s().templates].sort((a, b) => a.position - b.position)) === JSON.stringify(DEFAULT_TEMPLATES);
      if (untouched && sel.prefs(s()).approach === 'strength-for-life') await store.write(async (r) => { for (const t of sel.strengthForLife(s())) await r.templates.put(t); });
    },

    // ── Body ─────────────────────────────────────────────────────────────
    async saveWeight(e: { id?: string; date?: DateKey; kg: number; note?: string }) {
      validWeight(e.kg);
      const date = e.date ?? todayKey();
      if (date > todayKey()) throw new Error('That date hasn’t happened yet.');
      await store.write(async (r) => {
        const old = e.id ? await r.weights.get(e.id) : null;
        await r.weights.put({ id: old?.id ?? newId('w'), date, loggedAt: old?.loggedAt ?? iso(), kg: e.kg, note: e.note ?? old?.note ?? '' });
      });
      await syncMilestones();
    },
    deleteWeight: (id: string) => store.write((r) => r.weights.remove(id)),
    addMeasurement: (site: string, cm: number) => store.write((r) => r.measurements.put({ id: newId('b'), date: todayKey(), site, cm })),
    deleteMeasurement: (id: string) => store.write((r) => r.measurements.remove(id)),
    addPhoto: (file: string, note = '') => store.write((r) => r.photos.put({ id: newId('p'), date: todayKey(), file, note })),
    deletePhoto: (id: string) => store.write((r) => r.photos.remove(id)),
    recordWin: (input: string, date: DateKey, movement: Movement | null = null) => store.write(async (r) => {
      const title = input.trim();
      if (!title || title.length > 140) throw new Error('Describe your win in 1–140 characters.');
      if (date > todayKey()) throw new Error('Choose today or an earlier day.');
      const matches = s().milestones.filter(m => m.kind === 'personal' && m.title.toLowerCase() === title.toLowerCase());
      if (matches.some(m => m.achievedOn === date)) return;
      const pending = matches.find(m => !m.achievedOn);
      await r.milestones.put({
        id: pending?.id ?? newId('m'), kind: 'personal', title, targetKg: null,
        achievedOn: date, celebrated: false, userDefined: true, movement: isMovement(movement) ? movement : null,
      });
    }),
    /** How a movement feels in everyday life. Only what the user says: nothing here is ever inferred. */
    recordMovementCheck: (c: Omit<MovementCheck, 'id' | 'createdAt'>) => store.write(async (r) => {
      if (!isMovement(c.movement)) throw new Error('Choose a movement.');
      if (c.date > todayKey()) throw new Error('Choose today or an earlier day.');
      const note = c.note.trim();
      if (note.length > 200) throw new Error('Keep the note to 200 characters.');
      if (!c.ease && !c.confidence && !c.comfort && !note) throw new Error('Choose how it feels, or add a note.');
      await r.movementChecks.put({ ...c, note, id: newId('mc'), createdAt: iso() });
    }),
    deleteMovementCheck: (id: string) => store.write((r) => r.movementChecks.remove(id)),
    /** Defer, save for later, or mark to discuss with a physical therapist. Only ever changed by the user. */
    toggleMovementPlan: (key: keyof MovementPlan, m: Movement) => store.write(async (r) => {
      if (!isMovement(m)) throw new Error('Choose a movement.');
      await r.preferences.put({ ...sel.prefs(s()), movementPlan: togglePlan(sel.movementPlan(s()), key, m), id: 'me' });
    }),
    /**
     * Switches training approach, only after the user confirms. The current workouts are saved as collections
     * first, so nothing is lost and they can be started or brought back at any time.
     */
    // ── My Weekly Rhythm ────────────────────────────────────────────────
    /** The six-day preset. Workouts, history and everything saved stay exactly as they are. */
    activateSixDay: () => store.write(async (r) => {
      const p = sel.prefs(s());
      const days = sixDayPreset(s().templates.map((t) => ({ id: t.id, focus: t.focus })));
      const rhythm: WeeklyRhythm = { enabled: true, days, activeTarget: 6, preset: 'six-day' };
      await r.preferences.put({ ...p, rhythm, ...scheduleFromRhythm(rhythm), weeklyTarget: 3, id: 'me' });
    }),
    /** Start from the gym days already set, and change it from there. */
    enableRhythm: () => store.write(async (r) => {
      const p = sel.prefs(s());
      await r.preferences.put({ ...p, rhythm: { ...rhythmFromSchedule(p), enabled: true, activeTarget: p.rhythm.activeTarget }, id: 'me' });
    }),
    disableRhythm: () => store.write(async (r) => { const p = sel.prefs(s()); await r.preferences.put({ ...p, rhythm: { ...p.rhythm, enabled: false }, id: 'me' }); }),
    /** Changes every week's occurrence of one weekday. */
    setRhythmDay: (weekdayIndex: number, day: RhythmDay) => store.write(async (r) => {
      if (weekdayIndex < 0 || weekdayIndex > 6) throw new Error('That isn’t a day of the week.');
      const p = sel.prefs(s());
      const days = sel.rhythm(s()).days.map((d, i) => (i === weekdayIndex ? cleanDay(day) : d));
      const rhythm: WeeklyRhythm = { ...sel.rhythm(s()), days, enabled: true, preset: null };
      await r.preferences.put({ ...p, rhythm, ...scheduleFromRhythm(rhythm), id: 'me' });
    }),
    setActiveTarget: (n: number) => store.write(async (r) => {
      const p = sel.prefs(s());
      await r.preferences.put({ ...p, rhythm: { ...p.rhythm, activeTarget: Math.max(0, Math.min(7, Math.round(n))) }, id: 'me' });
    }),
    /** Changes one date only. The rest of the week, and the rotation, carry on as usual. */
    setDayOverride: (date: DateKey, day: RhythmDay, status: OverrideStatus = 'rescheduled') => store.write(async (r) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('That date doesn’t look right.');
      await r.rhythmOverrides.put({ date, day: cleanDay(day), status, createdAt: iso() });
    }),
    clearDayOverride: (date: DateKey) => store.write((r) => r.rhythmOverrides.remove(date)),
    /** What a flexible day turned into. Picking rest is a whole answer, never a shortfall. */
    chooseToday: (date: DateKey, choiceId: string, minutes: number | null, time: Pick<PlannedActivity, 'time' | 'start' | 'end'> = { time: 'anytime', start: null, end: null }, title?: string) => store.write(async (r) => {
      const choice = FLEX_CHOICES.find((c) => c.id === choiceId);
      if (!choice) throw new Error('Pick one of the options.');
      if (minutes !== null && (!Number.isFinite(minutes) || minutes < 1 || minutes > 600)) throw new Error('Pick a time between 1 minute and 10 hours.');
      const { day, status } = chosenDay(sel.rhythmDay(s(), date).usual, choice, minutes, time, title);
      await r.rhythmOverrides.put({ date, day, status, createdAt: iso() });
    }),

    // ── Activities ──────────────────────────────────────────────────────
    /** Quick logging. Only the kind is needed. Any day up to today, so it can be added afterwards. */
    logActivity: (e: { date: DateKey; type: ActivityType; title?: string; minutes?: number | null; distanceKm?: number | null; effort?: Effort | null; comfort?: Comfort | null; place?: ActivityPlace | null; note?: string }) => store.write(async (r) => {
      if (!isActivityType(e.type)) throw new Error('Pick a kind of activity.');
      if (e.date > todayKey()) throw new Error('Activities can be logged for today or earlier.');
      const minutes = e.minutes ?? null;
      if (minutes !== null && (!Number.isFinite(minutes) || minutes <= 0 || minutes > 600)) throw new Error('Minutes should be between 1 and 600.');
      const distanceKm = e.distanceKm ?? null;
      if (distanceKm !== null && (!Number.isFinite(distanceKm) || distanceKm <= 0 || distanceKm > 200)) throw new Error('That distance looks off. Check it and try again.');
      const note = (e.note ?? '').trim();
      if (note.length > 280) throw new Error('Keep the note to 280 characters.');
      const id = newId('act');
      await r.activities.put({
        id, date: e.date, type: e.type, title: (e.title ?? '').trim() || activityDef(e.type).label, minutes, distanceKm, effort: e.effort ?? null, comfort: e.comfort ?? null,
        place: e.place ?? null, note, source: 'manual', externalId: id, startedAt: null, createdAt: iso(),
      });
    }),
    deleteActivity: (id: string) => store.write((r) => r.activities.remove(id)),
    /**
     * For a future Apple Health or Health Connect import. Each record carries its id in the source, so importing
     * the same thing twice changes nothing.
     */
    importActivities: (list: Omit<ActivityLog, 'id' | 'createdAt'>[]) => store.write(async (r) => {
      let added = 0;
      for (const a of list) {
        if (a.source === 'manual' || !isActivityType(a.type) || !a.externalId) continue;
        if (s().activities.some((x) => x.source === a.source && x.externalId === a.externalId)) continue;
        await r.activities.put({ ...a, id: newId('act'), createdAt: iso() });
        added++;
      }
      return added;
    }),

    // ── Weekly rest ─────────────────────────────────────────────────────
    updateRest: (patch: Partial<RestSettings>) => store.write(async (r) => {
      const p = sel.prefs(s());
      const rest = { ...p.rest, ...patch };
      for (const k of ['startTime', 'endTime'] as const) if (rest[k] < 0 || rest[k] >= 1440) throw new Error('Pick a time of day.');
      if (rest.startOffset < 0 || rest.startOffset > 120 || rest.nightfallMinutes < 0 || rest.nightfallMinutes > 120) throw new Error('Pick between 0 and 120 minutes.');
      if (rest.place && !validPlace(rest.place.lat, rest.place.lon)) throw new Error('Those coordinates don’t look right.');
      if (rest.place) rest.place = { label: rest.place.label.slice(0, 60), ...roundPlace(rest.place.lat, rest.place.lon) };
      await r.preferences.put({ ...p, rest, id: 'me' });
    }),
    addRestNote: (kind: RestNote['kind'], text: string, date = todayKey()) => store.write(async (r) => {
      const t = text.trim();
      if (!t) throw new Error('Write a few words first.');
      if (t.length > 500) throw new Error('Keep it to 500 characters.');
      await r.restNotes.put({ id: newId('rn'), date, kind, text: t, createdAt: iso() });
    }),
    deleteRestNote: (id: string) => store.write((r) => r.restNotes.remove(id)),

    switchApproach: (approach: TrainingApproach) => store.write(async (r) => {
      if (approach !== 'strength-for-life' && approach !== 'classic') throw new Error('Choose a training approach.');
      if (sel.activeSession(s())) throw new Error('Finish or stop the workout in progress first.');
      const current = [...s().templates].sort((a, b) => a.position - b.position);
      const next = approach === 'strength-for-life' ? sel.strengthForLife(s()) : CLASSIC_TEMPLATES;
      for (const t of current) {
        await r.collections.put({ id: newId('col'), name: `${t.name}: ${t.focus}`, focus: `Saved on ${todayKey()}, before switching plans`, group: 'mine', minutes: null, items: t.items, createdAt: iso() });
        await r.templates.remove(t.id);
      }
      for (const t of next) await r.templates.put(t);
      await r.preferences.put({ ...sel.prefs(s()), approach, id: 'me' });
    }),
    async addMilestone(title: string, targetKg: number | null) {
      await store.write((r) => r.milestones.put({
        id: newId('m'), kind: targetKg === null ? 'personal' : 'weight-target', title: title.trim(), targetKg, achievedOn: null, celebrated: false, userDefined: true, movement: null,
      }));
      await syncMilestones();
    },
    /** Personal milestones are marked by hand. */
    completeMilestone: (m: Milestone) => store.write((r) => r.milestones.put({ ...m, achievedOn: todayKey() })),
    deleteMilestone: (id: string) => store.write((r) => r.milestones.remove(id)),
    celebrate: (ids: string[]) => store.write(async (r) => {
      for (const id of ids) { const m = await r.milestones.get(id); if (m) await r.milestones.put({ ...m, celebrated: true }); }
    }),

    // ── Food ─────────────────────────────────────────────────────────────
    async logMeal(e: { date?: DateKey; slot: MealSlot; mealId: string | null; label: string; kind?: MealLogKind }) {
      const date = e.date ?? todayKey();
      const id = await store.write(async (r) => {
        // One check-in per main meal. Snacks and sweets can happen as often as they happen.
        const single = e.slot !== 'snack' && e.slot !== 'sweet';
        const old = single || e.kind === 'skipped' ? await r.mealLogs.first({ where: { date, slot: e.slot } }) : null;
        const row = { id: old?.id ?? newId('l'), date, slot: e.slot, mealId: e.mealId, label: e.label.trim() || 'Something else', kind: e.kind ?? 'planned', fullness: null, loggedAt: iso() } as const;
        await r.mealLogs.put(row);
        return row.id;
      });
      await syncMilestones();
      return id;
    },
    setFullness: (id: string, fullness: Fullness) => store.write(async (r) => {
      const log = await r.mealLogs.get(id);
      if (log) await r.mealLogs.put({ ...log, fullness });
    }),
    deleteMealLog: (id: string) => store.write((r) => r.mealLogs.remove(id)),
    setPlan: (date: DateKey, slot: MealSlot, mealId: string | null) => store.write(async (r) => {
      const old = await r.plans.first({ where: { date, slot } });
      if (mealId === null) { if (old) await r.plans.remove(old.id); return; }
      await r.plans.put({ id: old?.id ?? newId('mp'), date, slot, mealId });
    }),
    /** "Show me another option": replaces the planned meal and remembers it wasn't the one. */
    swapMeal: (date: DateKey, slot: MealSlot, exclude: string[] = [], quick = false): Promise<Meal | null> => store.write(async (r) => {
      const snap = s();
      const old = snap.plans.find((p) => p.date === date && p.slot === slot);
      const skip = [...exclude, ...(old ? [old.mealId] : []), ...snap.plans.filter((p) => p.date === date).map((p) => p.mealId)];
      const [pick] = recommend({ feeling: 'surprise', minutes: quick ? 10 : 30, place: 'home', slot }, sel.allMeals(snap), sel.foodRules(snap), sel.taste(snap, date), { exclude: skip, count: 1 });
      if (!pick) return null;
      if (old) await r.signals.put({ id: newId('sg'), mealId: old.mealId, kind: 'swapped', createdAt: iso() });
      await r.plans.put({ id: old?.id ?? newId('mp'), date, slot, mealId: pick.meal.id });
      return pick.meal;
    }),
    toggleFavorite: (mealId: string) => store.write(async (r) => {
      if (await r.favorites.get(mealId)) await r.favorites.remove(mealId);
      else await r.favorites.put({ mealId, createdAt: `${todayKey()}T${clock().toTimeString().slice(0, 8)}` });
    }),
    saveCustomMeal: (m: Omit<Meal, 'id' | 'custom'> & { id?: string }) => store.write(async (r) => {
      if (!m.name.trim()) throw new Error('Give your meal a name.');
      const { id: given, name, ingredients, ...data } = m;
      const id = given ?? newId('meal');
      await r.meals.put({ id, name: name.trim(), data, createdAt: iso() });
      for (const old of await r.mealIngredients.all({ where: { mealId: id } })) await r.mealIngredients.remove(old.id);
      for (const x of ingredients) await r.mealIngredients.put({ id: newId('mi'), mealId: id, ingredientId: x.id, qty: x.qty, unit: x.unit });
      return id;
    }),
    deleteCustomMeal: (id: string) => store.write(async (r) => {
      await r.meals.remove(id);
      await r.favorites.remove(id);
      for (const p of await r.plans.all({ where: { mealId: id } })) await r.plans.remove(p.id);
      for (const p of await r.mealIngredients.all({ where: { mealId: id } })) await r.mealIngredients.remove(p.id);
    }),

    planMeals: (start: DateKey, days = 7, replace = false) => store.write(async (r) => {
      const snap = s();
      const end = addDays(start, days - 1);
      const inRange = snap.plans.filter((p) => p.date >= start && p.date <= end);
      const logged = (p: { date: string; slot: string }) => snap.mealLogs.some((l) => l.date === p.date && l.slot === p.slot);
      const keep = inRange.filter((p) => !replace || p.slot === 'sweet' || logged(p));
      const fresh = planWeek({
        start, days, meals: sel.allMeals(snap), rules: sel.foodRules(snap), taste: sel.taste(snap, start),
        simple: sel.simplerWeek(snap, start), existing: keep, newId: () => newId('mp'),
      });
      for (const p of inRange) if (!keep.includes(p)) await r.plans.remove(p.id);
      for (const p of fresh) await r.plans.put(p);
    }),

    // ── Groceries ────────────────────────────────────────────────────────
    buildGroceries: (week: DateKey) => store.write(async (r) => {
      const snap = s();
      const start = weekStart(week);
      const days = weekDays(start);
      const from = todayKey() > start && todayKey() <= days[6] ? todayKey() : start;
      const ids = snap.plans.filter((p) => p.date >= from && p.date <= days[6]).map((p) => p.mealId);
      const list = (await r.groceryLists.first({ where: { weekStart: start } })) ?? { id: newId('gl'), weekStart: start, createdAt: iso() };
      await r.groceryLists.put(list);
      const existing = await r.groceryItems.all({ where: { listId: list.id } });
      const next = mergeGroceries(list.id, existing, groceryNeeds(ids, sel.allMeals(snap)), () => newId('gi'));
      const ids2 = new Set(next.map((x) => x.id));
      for (const x of existing) if (!ids2.has(x.id)) await r.groceryItems.remove(x.id);
      for (const x of next) await r.groceryItems.put(x);
    }),
    updateGroceryItem: (item: GroceryItem, patch: Partial<GroceryItem>) => store.write((r) => r.groceryItems.put({ ...item, ...patch })),
    addGroceryItem: (week: DateKey, name: string, section: Section) => store.write(async (r) => {
      if (!name.trim()) return;
      const start = weekStart(week);
      const list = (await r.groceryLists.first({ where: { weekStart: start } })) ?? { id: newId('gl'), weekStart: start, createdAt: iso() };
      await r.groceryLists.put(list);
      await r.groceryItems.put({ id: newId('gi'), listId: list.id, ingredientId: null, name: name.trim(), section, qty: null, unit: '', checked: false, have: false, manual: true, removed: false });
    }),

    // ── Daily life ───────────────────────────────────────────────────────
    async checkIn(kind: CheckInKind, mood: MoodLevel | null, note = '') {
      const date = todayKey();
      await store.write(async (r) => {
        const old = await r.checkIns.first({ where: { date, kind } });
        await r.checkIns.put({ id: old?.id ?? newId('c'), date, kind, note, createdAt: iso() });
        if (mood) await r.moods.put({ id: `${date}:${kind}`, date, mood, source: kind, createdAt: iso() });
      });
      await syncMilestones();
    },
    updateDay: (date: DateKey, patch: Partial<DayState>) => store.write((r) => patchDay(r, date, patch)),
    /** Marks today, and only today. Progress, plans and tomorrow are left alone. */
    startRoughDay: () => store.write(async (r) => {
      const date = todayKey();
      const day = (await r.days.get(date)) ?? emptyDay(date);
      await patchDay(r, date, { rough: true, notifications: day.notifications === 'normal' ? 'reduced' : day.notifications });
      await r.moods.put({ id: `${date}:rough`, date, mood: 'rough', source: 'rough-day', createdAt: iso() });
    }),
    endRoughDay: () => store.write((r) => patchDay(r, todayKey(), { rough: false, simplified: false, notifications: 'normal', focus: null })),
    skipItem: (date: DateKey, id: string) => store.write(async (r) => {
      const day = (await r.days.get(date)) ?? emptyDay(date);
      await patchDay(r, date, { skippedItems: [...new Set([...day.skippedItems, id])] });
    }),
    /** toDate null means rest: nothing is owed later. */
    moveWorkout: (fromDate: DateKey, toDate: DateKey | null) => store.write(async (r) => {
      const incoming = await r.moves.first({ where: { toDate: fromDate } });
      if (incoming) { await r.moves.put({ ...incoming, toDate }); return; }
      const old = await r.moves.first({ where: { fromDate } });
      await r.moves.put({ id: old?.id ?? newId('mv'), fromDate, toDate });
    }),

    // ── Machines ─────────────────────────────────────────────────────────
    async saveMachine({ machine, settings, workingLoad, source }: MachineInput): Promise<string> {
      if (!machine.name.trim()) throw new Error('Give the machine a name so you can recognize it.');
      if (workingLoad !== null && (!Number.isFinite(workingLoad) || workingLoad <= 0)) throw new Error('Enter the weight as a number above zero.');
      return store.write(async (r) => {
        const old = machine.id ? await r.machines.get(machine.id) : null;
        const id = old?.id ?? newId('gm');
        await r.machines.put({ ...machine, id, name: machine.name.trim(), createdAt: old?.createdAt ?? iso(), archived: false });
        await r.machineSettings.put({ ...settings, machineId: id, needsHelp: workingLoad === null && settings.needsHelp });
        if (workingLoad !== null) await confirmWorking(r, id, workingLoad, settings.unit, source);
        return id;
      });
    },
    confirmWorkingWeight: (machineId: string, load: number, source: WeightSource) => store.write(async (r) => {
      const settings = await r.machineSettings.get(machineId);
      if (settings) { await confirmWorking(r, machineId, load, settings.unit, source); await r.machineSettings.put({ ...settings, needsHelp: false }); }
    }),
    archiveMachine: (m: GymMachine) => store.write((r) => r.machines.put({ ...m, archived: true })),
    saveTemplate: (t: WorkoutTemplate) => store.write((r) => r.templates.put(t)),
    /** Adds exercises to a gym workout, skipping any already in it. Workouts hold up to 10. */
    addToTemplate: (templateId: string, items: TemplateItem[]) => store.write(async (r) => {
      const t = await r.templates.get(templateId);
      if (!t) throw new Error('That workout no longer exists.');
      const fresh = items.filter((i) => !t.items.some((x) => x.exerciseId === i.exerciseId));
      if (t.items.length + fresh.length > 10) throw new Error(`${t.name} has room for ${Math.max(0, 10 - t.items.length)} more. Remove one first, or start this as its own session.`);
      await r.templates.put({ ...t, items: [...t.items, ...fresh] });
      return fresh.length;
    }),

    // ── Exercises: notes, favorites, collections ─────────────────────────
    /** Changes one thing about an exercise, such as a favorite, a status or a setup note. */
    updateNote: (exerciseId: string, p: Partial<Omit<ExerciseNote, 'exerciseId' | 'updatedAt'>>) => store.write(async (r) => {
      await r.exerciseNotes.put({ ...sel.noteFor(s(), exerciseId), ...p, exerciseId, updatedAt: iso() });
    }),
    saveCollection: (c: Omit<WorkoutCollection, 'createdAt' | 'id'> & { id?: string }) => store.write(async (r) => {
      if (!c.name.trim()) throw new Error('Give it a name.');
      if (!c.items.length) throw new Error('Add at least one exercise.');
      const id = c.id ?? newId('wc');
      const old = await r.collections.get(id);
      await r.collections.put({ ...c, id, name: c.name.trim(), createdAt: old?.createdAt ?? iso() });
      return id;
    }),
    /** Deletes your own collection, or puts a built-in one back the way it came. */
    removeCollection: (id: string) => store.write((r) => r.collections.remove(id)),

    // ── Workouts ─────────────────────────────────────────────────────────
    /**
     * Starts a gym workout, or with `from`, a collection or a single exercise. Anything outside the user's
     * range or ruled out is swapped or left out, exactly as for a gym workout.
     */
    startWorkout: (mode: 'full' | 'short', templateId?: string, from?: { name: string; items: TemplateItem[]; warmup?: boolean }) => store.write(async (r) => {
      const snap = s();
      const g = sel.gate(snap);
      if (g.mode !== 'open') throw new Error(g.body);
      if (sel.activeSession(snap)) { if (from) throw new Error('A workout is already in progress. Finish or leave it first.'); return; }
      const found = snap.templates.find((x) => x.id === templateId) ?? sel.template(snap);
      const t = from ? { id: null, name: from.name, focus: '', items: from.items } : found;
      if (!t) throw new Error('Add a workout first.');
      const chosen = sel.suitableItems(snap, t.items);
      if (!chosen.length) throw new Error('None of these fit your current settings. Check Train within my range, or pick other exercises.');
      const items = (mode === 'short' ? trimForShort(chosen) : chosen).map((i) => {
        const item = sel.sessionItem(snap, i);
        return mode === 'short' ? { ...item, sets: Math.min(item.sets, i.sets) } : item;
      });
      const now = clock().getTime();
      const warmup = from?.warmup === false ? 0 : mode === 'short' ? 5 : sel.prefs(snap).warmupMinutes;
      await r.sessions.put({
        id: newId('s'), date: todayKey(), templateId: t.id, name: t.focus ? `${t.name}: ${t.focus}` : t.name, mode, status: 'active', startedAt: iso(), endedAt: null,
        minutes: null, stopReason: null, saunaMinutes: null, state: JSON.stringify(createSession(items, now, warmup)),
      });
    }),
    /** Applies one change and saves the whole session in the same transaction. */
    dispatch: (event: SessionEvent) => store.write(async (r) => {
      const { session, state } = current();
      const next = reduce(state, event);
      if (next === state) return;
      const before = state.items[state.index];
      await r.sessions.put({ ...session, state: JSON.stringify(next) });
      const item = next.items[state.index];
      const setId = (n: number) => `${session.id}:${before.exerciseId}:${n}`;
      if (event.type === 'complete-set') {
        const n = item.done.length;
        const set = item.done[n - 1];
        await r.sets.put({
          id: setId(n), sessionId: session.id, exerciseId: item.exerciseId, machineId: item.machineId, setIndex: n, plannedReps: item.reps,
          reps: set.reps, load: set.load, unit: item.unit, completedAt: new Date(set.at).toISOString(),
        });
      }
      if (event.type === 'undo-set') await r.sets.remove(setId(before.done.length));
      if (['feedback', 'skip', 'swap'].includes(event.type)) await saveResult(r, session, next.items.find((x) => x.exerciseId === before.exerciseId) ?? before);
      // A weight becomes the working weight only after it was lifted and felt fine.
      const lifted = before.done.at(-1)?.load;
      if (event.type === 'feedback' && before.machineId && lifted && (event.feel === 'easy' || event.feel === 'comfortable')) {
        const last = latestWorking(await r.workingWeights.all({ where: { machineId: before.machineId } }), before.machineId);
        await confirmWorking(r, before.machineId, lifted, before.unit, !last ? 'self' : lifted > last.load ? 'increase' : 'decrease');
      }
    }),
    async finishWorkout(saunaMinutes: number | null = null) {
      await endSession('finish', null, saunaMinutes);
      await syncMilestones();
    },
    discardWorkout: () => store.write(async (r) => {
      const session = await r.sessions.first({ where: { status: 'active' } });
      if (session) await removeSession(r, session.id);
    }),
    /** Ends any workout at once and pauses exercise prompts until the user clears it. */
    async stopForSymptom(symptom: string) {
      if (sel.activeSession(s())) await endSession('stopped', symptom, null);
      await store.write((r) => r.holds.put({ id: newId('h'), symptom, startedAt: iso(), clearedAt: null }));
      await syncMilestones();
    },
    clearHold: () => store.write(async (r) => { for (const h of await r.holds.all({ where: { clearedAt: null } })) await r.holds.put({ ...h, clearedAt: iso() }); }),
    /**
     * Logs a workout, or changes one when `id` is given. Returns 'duplicate' and saves nothing when that day already
     * has one like it, unless `again` is set.
     */
    async logVisit(e: { id?: string; date?: DateKey; minutes: number | null; name: string; again?: boolean }): Promise<'saved' | 'duplicate'> {
      const date = e.date ?? todayKey();
      if (date > todayKey()) throw new Error('That date hasn’t happened yet.');
      if (e.minutes !== null && !(e.minutes > 0 && e.minutes <= Math.max(MAX_MINUTES, s().sessions.find((x) => x.id === e.id)?.minutes ?? 0))) throw new Error('Enter between 1 minute and 4 hours.');
      const result = await store.write(async (r) => {
        const old = e.id ? await r.sessions.get(e.id) : null;
        if (e.id && (!old || !countsAsVisit(old))) throw new Error('That workout isn’t in your history any more.');
        const next: WorkoutSession = old
          // A guided workout keeps its name, because its sets and weights belong to it.
          ? { ...old, date, minutes: e.minutes, name: old.mode === 'visit' ? e.name : old.name }
          : {
            id: newId('s'), date, templateId: null, name: e.name, mode: 'visit', status: 'completed', startedAt: iso(), endedAt: iso(),
            minutes: e.minutes, stopReason: null, saunaMinutes: null, state: null,
          };
        // Changing only the length can't create a duplicate, so don't ask about one the user already accepted.
        const moved = !old || !looksLikeSame(old, next);
        if (moved && !e.again && (await r.sessions.all({ where: { date } })).some((x) => x.id !== next.id && countsAsVisit(x) && looksLikeSame(x, next))) return 'duplicate' as const;
        await r.sessions.put(next);
        if (old && old.date !== date) for (const x of await r.results.all({ where: { sessionId: old.id } })) await r.results.put({ ...x, date });
        return 'saved' as const;
      });
      if (result === 'saved') await syncMilestones();
      return result;
    },
    deleteSession: (id: string) => store.write((r) => removeSession(r, id)),

    // ── Reflection ───────────────────────────────────────────────────────
    saveReview: (start: DateKey, feeling: WeekFeeling) => store.write((r) => r.reviews.put({
      weekStart: start, summary: reviewLines(sel.review(s(), start, todayKey())).join('\n'), feeling, simplifyNext: shouldSimplify(feeling), createdAt: iso(),
    })),
    async askCoach(text: string) {
      const reply = await selectCoach(null, false).reply(text, sel.coachFacts(s(), clock()));
      await store.write(async (r) => {
        await r.messages.put({ id: newId('q'), role: 'me', text: text.trim(), topic: reply.topic, createdAt: iso() });
        await r.messages.put({ id: newId('r'), role: 'coach', text: reply.text, topic: reply.topic, createdAt: iso() });
      });
      return reply;
    },
    clearChat: () => store.write((r) => r.messages.clear()),

    // ── Notifications ────────────────────────────────────────────────────
    recordNotification: (n: NotificationRecord) => store.write((r) => r.notifications.put(n)),
    /** Returns false when a snooze would land in quiet hours or tomorrow. */
    async snooze(n: Pick<NotificationRecord, 'id' | 'date' | 'category' | 'itemId'>): Promise<boolean> {
      const rest = sel.restSettings(s());
      const at = snoozeUntil(clock(), sel.notificationPrefs(s()), (when) => !!sel.restNow(s(), when) && quietDuringRest(n.category, rest));
      await store.write((r) => r.notifications.put({ ...n, fireAt: (at ?? clock()).toISOString(), status: at ? 'snoozed' : 'skipped' }));
      return at !== null;
    },
    todayKey,
    syncMilestones,
  };
  return actions;
}

export const isSunday = (d: DateKey) => weekday(d) === 0;
