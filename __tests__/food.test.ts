import { EXERCISES } from '../src/content/exercises';
import { ingredient } from '../src/content/ingredients';
import { MEALS } from '../src/content/meals';
import { formatQty, groceryNeeds, groceryText, mergeGroceries, planWeek, recommend, restrictionFor, slotForTime, tasteScore, type Ask, type FoodRules, type Taste } from '../src/domain/food';
import type { GroceryItem, MealLog, MealSlot, Place } from '../src/domain/types';

const open: FoodRules = { allergens: [], customAllergies: [], dietNeeds: [], dislikes: [] };
const taste: Taste = { likes: [], favorites: [], logs: [], signals: [], today: '2026-01-10' };
const ask: Ask = { feeling: 'savory', minutes: 15, place: 'home', slot: 'lunch' };
const byId = (id: string) => MEALS.find((m) => m.id === id)!;
const random = () => 0.5;
const log = (mealId: string, date: string, p: Partial<MealLog> = {}): MealLog => ({ id: date + mealId, date, slot: 'lunch', mealId, label: '', kind: 'planned', fullness: null, loggedAt: date, ...p });

describe('meal library', () => {
  it('is well formed', () => {
    expect(new Set(MEALS.map((m) => m.id)).size).toBe(MEALS.length);
    expect(MEALS.length).toBeGreaterThanOrEqual(75);
    for (const m of MEALS) {
      for (const x of m.ingredients) {
        expect({ meal: m.id, id: x.id, known: !!ingredient(x.id) }).toEqual({ meal: m.id, id: x.id, known: true });
        expect(x.qty).toBeGreaterThan(0);
      }
      for (const p of m.portions) expect(['veg', 'protein', 'starch', 'fat', 'fruit', 'treat']).toContain(p.kind);
      expect(m.steps.length).toBeGreaterThan(0);
    }
  });
  it('never uses shaming or medical language', () => {
    const text = JSON.stringify([MEALS, EXERCISES]).toLowerCase();
    for (const word of ['cheat', 'guilt', 'burn off', 'calorie', 'bad food', 'detox']) expect(text).not.toContain(word);
    // "Earn" as in earning food, without catching "learn".
    expect(text).not.toMatch(/\bearn/);
  });
});

describe('dietary restrictions', () => {
  it('filters allergens, diet needs, custom allergies and dislikes', () => {
    expect(restrictionFor(byId('pb-toast'), { ...open, allergens: ['peanut'] })).toBe('Contains peanut');
    expect(restrictionFor(byId('turkey-sandwich'), { ...open, dietNeeds: ['lower-sodium'] })).toBe('Higher in sodium');
    expect(restrictionFor(byId('caesar-wrap'), { ...open, allergens: ['fish'] })).toBe('Contains fish');
    expect(restrictionFor(byId('pb-banana-oats'), { ...open, dietNeeds: ['gluten-free'] })).toBe('Contains gluten');
    expect(restrictionFor(byId('sweet-choc-strawberries'), { ...open, customAllergies: ['Strawberry'.replace('y', 'ies')] })).toContain('Contains');
    expect(restrictionFor(byId('veggie-scramble'), { ...open, dislikes: ['mushroom'] })).toBe('You don’t like mushroom');
    expect(restrictionFor(byId('chicken-taco-bowl'), open)).toBeNull();
  });
  it('will not clear a custom meal with unknown ingredients when there is an allergy', () => {
    const mystery = { ...byId('apple-pb'), ingredients: [{ id: 'my-sauce', qty: 1, unit: '' }] };
    expect(restrictionFor(mystery, { ...open, allergens: ['egg'] })).not.toBeNull();
    expect(restrictionFor(mystery, open)).toBeNull();
  });
  it('never returns a restricted meal, even when almost nothing matches', () => {
    const strict: FoodRules = { allergens: ['dairy', 'wheat', 'peanut', 'soy', 'egg'], customAllergies: [], dietNeeds: ['vegetarian'], dislikes: [] };
    for (const place of ['home', 'work', 'restaurant', 'drive-through', 'grocery store'] as Place[])
      for (const slot of ['breakfast', 'lunch', 'dinner', 'snack', 'sweet'] as MealSlot[])
        for (const s of recommend({ feeling: 'surprise', minutes: 5, place, slot }, MEALS, strict, taste)) expect(restrictionFor(s.meal, strict)).toBeNull();
  });
});

describe('recommendations', () => {
  it('always finds three options for an unrestricted profile', () => {
    for (const place of ['home', 'work', 'restaurant', 'drive-through', 'grocery store'] as Place[])
      for (const slot of ['breakfast', 'lunch', 'dinner', 'snack', 'sweet'] as MealSlot[])
        for (const feeling of ['savory', 'sweet', 'filling', 'light', 'surprise'] as const)
          expect({ place, slot, feeling, n: recommend({ feeling, minutes: 5, place, slot }, MEALS, open, taste).length }).toEqual({ place, slot, feeling, n: 3 });
  });
  it('respects time, place and mood when matches exist', () => {
    for (const { meal } of recommend(ask, MEALS, open, taste)) {
      expect(meal.minutes).toBeLessThanOrEqual(15);
      expect(meal.places).toContain('home');
      expect(meal.moods).toContain('savory');
      expect(meal.slots).toContain('lunch');
    }
  });
  it('learns from favorites, swaps and recent meals', () => {
    const fav = { ...taste, favorites: [{ mealId: 'tuna-melt', createdAt: '' }] };
    expect(recommend(ask, MEALS, open, fav, { random })[0].meal.id).toBe('tuna-melt');
    const m = byId('tuna-melt');
    const swapped = { ...taste, signals: [{ id: '1', mealId: m.id, kind: 'swapped' as const, createdAt: '' }] };
    expect(tasteScore(m, swapped)).toBeLessThan(tasteScore(m, taste));
    expect(tasteScore(m, { ...taste, logs: [log(m.id, '2026-01-10')] })).toBeLessThan(tasteScore(m, { ...taste, logs: [log(m.id, '2026-01-01')] }));
  });
  it('gives different options when asked again', () => {
    const first = recommend(ask, MEALS, open, taste).map((s) => s.meal.id);
    expect(recommend(ask, MEALS, open, taste, { exclude: first }).some((s) => first.includes(s.meal.id))).toBe(false);
  });
  it('knows the current meal window', () => {
    const t = { breakfastTime: 480, lunchTime: 750, dinnerTime: 1110, sweetTime: 1200 };
    expect([420, 720, 930, 1100, 1260].map((m) => slotForTime(m, t))).toEqual(['breakfast', 'lunch', 'snack', 'dinner', 'sweet']);
  });
});

describe('planning and groceries', () => {
  let n = 0;
  const newId = () => `id${n++}`;
  it('fills empty slots only, with variety', () => {
    const existing = [{ id: 'keep', date: '2026-01-12', slot: 'dinner' as const, mealId: 'home-burger' }];
    const plan = planWeek({ start: '2026-01-12', days: 7, meals: MEALS, rules: open, taste, simple: false, existing, newId });
    expect(plan).toHaveLength(20);
    expect(plan.some((p) => p.date === '2026-01-12' && p.slot === 'dinner')).toBe(false);
    expect(new Set(plan.filter((p) => p.slot === 'dinner').map((p) => p.mealId)).size).toBe(6);
    expect(plan.some((p) => byId(p.mealId).eatOut)).toBe(false);
  });
  it('keeps a simplified week quick', () => {
    const plan = planWeek({ start: '2026-01-12', days: 7, meals: MEALS, rules: open, taste, simple: true, existing: [], newId });
    expect(plan.filter((p) => byId(p.mealId).minutes <= 15).length).toBeGreaterThanOrEqual(19);
  });
  it('consolidates quantities across meals and units', () => {
    const needs = groceryNeeds(['chicken-taco-bowl', 'steak-bowl', 'chicken-taco-bowl', 'out-burger'], MEALS);
    expect(needs.find((x) => x.ingredientId === 'chicken_breast')).toMatchObject({ qty: 12, unit: 'oz' });
    expect(needs.find((x) => x.ingredientId === 'salsa')).toMatchObject({ unit: 'cup', qty: 0.625 });
    expect(needs.some((x) => x.ingredientId.startsWith('out_'))).toBe(false);
  });
  it('formats amounts you can buy', () => {
    expect([formatQty(24, 'oz'), formatQty(0.625, 'cup'), formatQty(1.5, ''), formatQty(2, 'can'), formatQty(1.5, 'cup'), formatQty(1, 'cup dry')]).toEqual(['1.5 lb', '¾ cup', '2', '2 cans', '1½ cups', '1 cup dry']);
  });
  it('keeps ticks and manual items when the plan changes', () => {
    const first = mergeGroceries('l', [], groceryNeeds(['tuna-melt'], MEALS), newId);
    const manual: GroceryItem = { ...first[0], id: 'manual', ingredientId: null, name: 'Coffee', qty: null, manual: true };
    const ticked = [...first.map((x) => ({ ...x, checked: x.ingredientId === 'tuna', have: x.ingredientId === 'mayo' })), manual];
    const next = mergeGroceries('l', ticked, groceryNeeds(['tuna-melt', 'crackers-tuna'], MEALS), newId);
    expect(next.find((x) => x.ingredientId === 'tuna')).toMatchObject({ qty: 2, checked: true });
    expect(next.find((x) => x.name === 'Coffee')).toBeTruthy();
    expect(groceryText(next)).toContain('Coffee');
    expect(groceryText(next)).not.toContain('Mayonnaise');
  });
});
