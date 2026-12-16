import { ingredient } from '../content/ingredients';
import { addDays, daysBetween, type DateKey } from './dates';
import type {
  FavoriteMeal, HealthRestrictions, Meal, MealLog, MealPlan, MealSignal, MealSlot, Mood, Place, Section, GroceryItem,
} from './types';

// ── Restrictions ──────────────────────────────────────────────────────────
export interface FoodRules extends Pick<HealthRestrictions, 'allergens' | 'customAllergies' | 'dietNeeds'> { dislikes: string[] }

const normal = (s: string) => s.toLowerCase().trim().replace(/(es|s)$/, '');
/** Likes and dislikes match from the start of a word, so "egg" doesn't rule out "veggie". Allergies match anywhere. */
const mentions = (meal: Meal, word: string, anywhere = false): boolean => {
  const needle = normal(word);
  if (!needle) return false;
  const text = [meal.name, ...meal.ingredients.map((x) => ingredient(x.id)?.name ?? x.id), ...meal.portions.map((p) => p.label), ...meal.steps];
  return text.some((t) => {
    const hay = t.toLowerCase();
    return anywhere ? hay.includes(needle) : ` ${hay.replace(/[^a-z0-9]+/g, ' ')}`.includes(` ${needle}`);
  });
};

/** Why a meal is off the table, or null when it's fine. Allergies and clinician needs are never relaxed. */
export function restrictionFor(meal: Meal, r: FoodRules): string | null {
  const items = meal.ingredients.map((x) => ingredient(x.id)).filter((x) => x !== undefined);
  // A custom ingredient we know nothing about can't be cleared against an allergy.
  if (items.length < meal.ingredients.length && (r.allergens.length || r.customAllergies.length)) return 'Ingredients not checked for allergies';
  const allergen = items.flatMap((x) => x.allergens).find((a) => r.allergens.includes(a));
  if (allergen) return `Contains ${allergen}`;
  const custom = r.customAllergies.find((a) => mentions(meal, a, true));
  if (custom) return `Contains ${custom}`;
  const has = (tag: string) => items.some((x) => (x.tags as string[]).includes(tag));
  for (const need of r.dietNeeds) {
    if (need === 'vegetarian' && (has('meat') || has('seafood') || items.some((x) => x.allergens.includes('fish')))) return 'Not vegetarian';
    if (need === 'pescatarian' && has('meat')) return 'Contains meat';
    if (need === 'no pork' && has('pork')) return 'Contains pork';
    if (need === 'gluten-free' && has('gluten')) return 'Contains gluten';
    if (need === 'dairy-free' && items.some((x) => x.allergens.includes('dairy'))) return 'Contains dairy';
    if (need === 'lower-sodium' && has('salty')) return 'Higher in sodium';
    if (need === 'lower-sugar' && has('sugary')) return 'Higher in sugar';
  }
  const disliked = r.dislikes.find((d) => mentions(meal, d));
  return disliked ? `You don’t like ${disliked}` : null;
}

// ── Preferences learned from what happens ─────────────────────────────────
export interface Taste { likes: string[]; favorites: FavoriteMeal[]; logs: MealLog[]; signals: MealSignal[]; today: DateKey }

export function tasteScore(meal: Meal, t: Taste): number {
  let score = t.favorites.some((f) => f.mealId === meal.id) ? 4 : 0;
  const mine = t.logs.filter((l) => l.mealId === meal.id && l.kind !== 'skipped');
  score += Math.min(3, mine.length * 0.75);
  for (const l of mine) score += l.fullness === 'satisfied' ? 0.5 : l.fullness ? -0.5 : 0;
  score -= Math.min(4, t.signals.filter((s) => s.mealId === meal.id).length * 1.5);
  score += t.likes.some((l) => mentions(meal, l)) ? 2 : 0;
  // Variety: something from the last couple of days can wait.
  const gap = Math.min(...mine.map((l) => daysBetween(l.date, t.today)), 99);
  return score - (gap <= 1 ? 4 : gap <= 3 ? 1.5 : 0);
}

// ── What should I eat? ────────────────────────────────────────────────────
export type Feeling = Mood | 'surprise';
export interface Ask { feeling: Feeling; minutes: number | null; place: Place; slot: MealSlot }
export interface Suggestion { meal: Meal; why: string }

export function slotForTime(minutes: number, p: { breakfastTime: number; lunchTime: number; dinnerTime: number; sweetTime: number }): MealSlot {
  if (minutes < (p.breakfastTime + p.lunchTime) / 2) return 'breakfast';
  if (minutes < p.lunchTime + 120) return 'lunch';
  if (minutes < p.dinnerTime - 90) return 'snack';
  return minutes < p.sweetTime ? 'dinner' : 'sweet';
}

/**
 * Three practical picks. If too few match, it relaxes meal window, then mood, then time, then place.
 * Allergies, diet needs and dislikes are filtered out first and never come back.
 */
export function recommend(ask: Ask, meals: Meal[], rules: FoodRules, taste: Taste, options: { exclude?: string[]; count?: number; random?: () => number } = {}): Suggestion[] {
  const { exclude = [], count = 3, random = Math.random } = options;
  const wantsSweet = ask.feeling === 'sweet' && ask.slot !== 'breakfast';
  const allowed = meals.filter((m) => !exclude.includes(m.id) && !restrictionFor(m, rules));
  const slot = (m: Meal) => m.slots.includes(ask.slot) || (wantsSweet && m.slots.includes('sweet')) || (ask.slot === 'sweet' && !wantsSweet && m.slots.includes('snack'));
  const mood = (m: Meal) => ask.feeling === 'surprise' || m.moods.includes(ask.feeling);
  const time = (m: Meal) => ask.minutes === null || m.minutes <= ask.minutes;
  const place = (m: Meal) => m.places.includes(ask.place);
  const ranked = allowed.map((m) => ({ m, s: tasteScore(m, taste) + random() })).sort((a, b) => b.s - a.s).map((x) => x.m);

  const picks: Meal[] = [];
  const take = (...tests: ((m: Meal) => boolean)[]) => {
    for (const m of ranked) if (picks.length < count && !picks.includes(m) && tests.every((t) => t(m))) picks.push(m);
  };
  take(slot, mood, time, place);
  take(mood, time, place);
  take(slot, time, place);
  take(time, place);
  take(place);
  if (ask.place !== 'home') take(time, (m) => m.places.includes('grocery store'));

  return picks.map((m) => ({ meal: m, why: reasonFor(m, ask, taste) }));
}

function reasonFor(m: Meal, ask: Ask, t: Taste): string {
  if (t.favorites.some((f) => f.mealId === m.id)) return 'One of your favorites';
  if (t.logs.filter((l) => l.mealId === m.id).length >= 2) return 'You’ve enjoyed this before';
  if (m.eatOut) return 'Easy to order';
  if (m.tags.includes('no-cook')) return 'No cooking';
  if (ask.feeling !== 'surprise' && m.moods.includes(ask.feeling)) return ask.feeling === 'filling' ? 'Keeps you full' : `Something ${ask.feeling}`;
  return m.minutes <= 10 ? 'Fast' : 'Worth the few minutes';
}

// ── Planning a week ───────────────────────────────────────────────────────
export const MAIN_SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner'];

export function planWeek(args: {
  start: DateKey; days: number; meals: Meal[]; rules: FoodRules; taste: Taste; simple: boolean;
  existing: MealPlan[]; newId: () => string; random?: () => number;
}): MealPlan[] {
  const { start, days, rules, taste, simple, existing, newId, random = Math.random } = args;
  const pool = args.meals.filter((m) => !m.eatOut && m.places.includes('home') && !restrictionFor(m, rules));
  const used = new Map<string, number>();
  for (const p of existing) used.set(p.mealId, (used.get(p.mealId) ?? 0) + 1);
  const out: MealPlan[] = [];
  for (let d = 0; d < days; d++) {
    const date = addDays(start, d);
    const onDay = new Set([...existing, ...out].filter((p) => p.date === date).map((p) => p.mealId));
    for (const slot of MAIN_SLOTS) {
      if (existing.some((p) => p.date === date && p.slot === slot)) continue;
      const options = pool.filter((m) => m.slots.includes(slot) && !onDay.has(m.id));
      const best = options
        .map((m) => ({
          m,
          // Breakfast can repeat more; that's how most people eat, and it keeps groceries short.
          s: tasteScore(m, taste) + random() * 3 - (used.get(m.id) ?? 0) * (slot === 'breakfast' ? 2 : 5)
            + (simple && m.minutes <= 15 ? 5 : 0) - (m.minutes > 30 ? 1 : 0),
        }))
        .sort((a, b) => b.s - a.s)[0]?.m;
      if (!best) continue;
      onDay.add(best.id);
      used.set(best.id, (used.get(best.id) ?? 0) + 1);
      out.push({ id: newId(), date, slot, mealId: best.id });
    }
  }
  return out;
}

// ── Groceries ─────────────────────────────────────────────────────────────
export const SECTIONS: Section[] = ['Produce', 'Protein', 'Dairy', 'Pantry', 'Frozen', 'Snacks', 'Desserts'];
export interface Need { ingredientId: string; name: string; section: Section; qty: number; unit: string }

const TSP: Record<string, number> = { tsp: 1, tbsp: 3, cup: 48 };

/** Adds up what planned meals need. Spoon and cup amounts of the same thing merge into one line. */
export function groceryNeeds(mealIds: string[], meals: Meal[]): Need[] {
  const totals = new Map<string, Need>();
  for (const id of mealIds) {
    const meal = meals.find((m) => m.id === id);
    if (!meal || meal.eatOut) continue;
    for (const { id: ingredientId, qty, unit } of meal.ingredients) {
      const info = ingredient(ingredientId);
      const spoon = TSP[unit];
      const base = spoon ? 'tsp' : unit;
      const key = `${ingredientId}|${base}`;
      const seen = totals.get(key);
      const amount = spoon ? qty * spoon : qty;
      if (seen) seen.qty += amount;
      else totals.set(key, { ingredientId, name: info?.name ?? ingredientId, section: info?.section ?? 'Pantry', qty: amount, unit: base });
    }
  }
  return [...totals.values()].map((n) => {
    if (n.unit !== 'tsp') return n;
    if (n.qty >= 12) return { ...n, qty: n.qty / 48, unit: 'cup' };
    return n.qty >= 3 ? { ...n, qty: n.qty / 3, unit: 'tbsp' } : n;
  }).sort((a, b) => SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section) || a.name.localeCompare(b.name));
}

/** What to write on the list: rounded up to something you can actually buy. */
export function formatQty(qty: number | null, unit: string): string {
  if (qty === null) return '';
  if (unit === 'oz' && qty >= 16) return `${Math.ceil((qty / 16) * 4) / 4} lb`;
  if (['', 'can', 'stalk', 'link', 'slice', 'sheet', 'clove'].includes(unit)) {
    const n = Math.ceil(qty - 1e-6);
    return unit ? `${n} ${unit}${n === 1 ? '' : 's'}` : String(n);
  }
  const n = Math.ceil(qty * 4 - 1e-6) / 4;
  const whole = Math.floor(n);
  const part = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[n - whole as 0.25] ?? '';
  const [word, ...rest] = unit.split(' ');
  const plural = word === 'cup' && n > 1 ? 'cups' : word;
  return `${whole || !part ? whole : ''}${part} ${[plural, ...rest].join(' ')}`;
}

/** Rebuilds the list after a plan change while keeping ticks, "have it" marks, removals and manual items. */
export function mergeGroceries(listId: string, current: GroceryItem[], needs: Need[], newId: () => string): GroceryItem[] {
  const manual = current.filter((c) => c.manual);
  return [...manual, ...needs.map((n): GroceryItem => {
    const old = current.find((c) => !c.manual && c.ingredientId === n.ingredientId && (c.unit === n.unit || TSPish(c.unit, n.unit)));
    return {
      id: old?.id ?? newId(), listId, ingredientId: n.ingredientId, name: n.name, section: n.section, qty: n.qty, unit: n.unit,
      checked: old?.checked ?? false, have: old?.have ?? false, manual: false, removed: old?.removed ?? false,
    };
  })];
}
const TSPish = (a: string, b: string) => a in TSP && b in TSP;

export function groceryText(items: GroceryItem[]): string {
  const open = items.filter((i) => !i.have && !i.removed && !i.checked);
  return SECTIONS.map((s) => ({ s, rows: open.filter((i) => i.section === s) })).filter((g) => g.rows.length)
    .map((g) => `${g.s.toUpperCase()}\n${g.rows.map((i) => `• ${i.name}${i.qty ? `, ${formatQty(i.qty, i.unit)}` : ''}`).join('\n')}`).join('\n\n');
}
