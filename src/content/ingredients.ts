import type { Allergen, Section } from '../domain/types';

export type FoodTag = 'meat' | 'pork' | 'seafood' | 'salty' | 'sugary' | 'gluten';
export interface Ingredient { name: string; section: Section; allergens: Allergen[]; tags: FoodTag[]; budget?: string }

const i = (name: string, section: Section, allergens: Allergen[] = [], tags: FoodTag[] = [], budget?: string): Ingredient =>
  ({ name, section, allergens, tags: allergens.includes('wheat') && !tags.includes('gluten') ? [...tags, 'gluten'] : tags, budget });

/**
 * One source for allergens, diet rules and grocery sections. Meals refer to these ids.
 * Packaged foods list the allergens they commonly contain, so filters lean cautious.
 */
export const INGREDIENTS = {
  // Produce
  apple: i('Apples', 'Produce'), avocado: i('Avocados', 'Produce'), banana: i('Bananas', 'Produce'),
  bell_pepper: i('Bell peppers', 'Produce', [], [], 'Frozen pepper strips'), berries: i('Mixed berries', 'Produce', [], [], 'Frozen mixed berries'),
  broccoli: i('Broccoli', 'Produce', [], [], 'Frozen broccoli'), cabbage: i('Shredded cabbage', 'Produce'), carrots: i('Baby carrots', 'Produce', [], [], 'Whole carrots'),
  celery: i('Celery', 'Produce'), cilantro: i('Cilantro', 'Produce'), cucumber: i('Cucumbers', 'Produce'), garlic: i('Garlic', 'Produce'),
  grapes: i('Grapes', 'Produce'), green_beans: i('Green beans', 'Produce', [], [], 'Frozen or no-salt canned green beans'), green_onion: i('Green onions', 'Produce'),
  lemon: i('Lemons', 'Produce'), lettuce: i('Romaine lettuce', 'Produce'), lime: i('Limes', 'Produce'), mushrooms: i('Mushrooms', 'Produce'),
  onion: i('Onions', 'Produce'), orange: i('Oranges', 'Produce'), potato: i('Potatoes', 'Produce'), salad_mix: i('Salad mix', 'Produce', [], [], 'A whole head of lettuce'),
  spinach: i('Baby spinach', 'Produce', [], [], 'Frozen spinach'), strawberries: i('Strawberries', 'Produce', [], [], 'Frozen strawberries'),
  sweet_potato: i('Sweet potatoes', 'Produce'), tomato: i('Tomatoes', 'Produce'), zucchini: i('Zucchini', 'Produce'),
  // Protein
  bacon: i('Bacon', 'Protein', [], ['meat', 'pork', 'salty'], 'Turkey bacon'), beef_patty: i('Beef burger patties', 'Protein', [], ['meat'], 'Ground beef, shaped at home'),
  chicken_breast: i('Chicken breast', 'Protein', [], ['meat'], 'Chicken thighs'), chicken_sausage: i('Chicken sausage', 'Protein', [], ['meat', 'salty']),
  chicken_thigh: i('Chicken thighs', 'Protein', [], ['meat']), deli_turkey: i('Sliced turkey', 'Protein', [], ['meat', 'salty'], 'Leftover roast chicken'),
  eggs: i('Eggs', 'Protein', ['egg']), ground_beef: i('Lean ground beef', 'Protein', [], ['meat'], 'Ground turkey'), ground_turkey: i('Ground turkey', 'Protein', [], ['meat']),
  hard_eggs: i('Hard-boiled eggs', 'Protein', ['egg'], [], 'A dozen eggs, boiled at home'), pork_chop: i('Pork chops', 'Protein', [], ['meat', 'pork']),
  rotisserie: i('Rotisserie chicken', 'Protein', [], ['meat', 'salty'], 'Roasted chicken thighs'), salmon: i('Salmon fillets', 'Protein', ['fish'], ['seafood'], 'Canned salmon or tilapia'),
  shrimp: i('Shrimp', 'Protein', ['shellfish'], ['seafood'], 'Frozen shrimp'), steak: i('Sirloin steak', 'Protein', [], ['meat'], 'Flank steak or lean stew beef'),
  tofu: i('Firm tofu', 'Protein', ['soy']), white_fish: i('White fish fillets', 'Protein', ['fish'], ['seafood'], 'Frozen tilapia'),
  // Dairy
  butter: i('Butter', 'Dairy', ['dairy']), cheddar: i('Shredded cheddar', 'Dairy', ['dairy'], [], 'Block cheddar, grated'), cottage_cheese: i('Cottage cheese', 'Dairy', ['dairy'], ['salty']),
  cream_cheese: i('Cream cheese', 'Dairy', ['dairy']), feta: i('Feta', 'Dairy', ['dairy'], ['salty']), greek_yogurt: i('Plain Greek yogurt', 'Dairy', ['dairy'], [], 'The large tub, not single cups'),
  milk: i('Milk', 'Dairy', ['dairy']), mozzarella: i('Shredded mozzarella', 'Dairy', ['dairy']), parmesan: i('Parmesan', 'Dairy', ['dairy']), string_cheese: i('String cheese', 'Dairy', ['dairy']),
  whipped_cream: i('Whipped cream', 'Dairy', ['dairy'], ['sugary']),
  // Pantry
  beans_black: i('Black beans, no salt added', 'Pantry', [], [], 'Dried black beans'), beans_kidney: i('Kidney beans, no salt added', 'Pantry', [], [], 'Dried kidney beans'),
  bread: i('Whole-grain bread', 'Pantry', ['wheat']), broth: i('Low-sodium broth', 'Pantry'), bun: i('Burger buns', 'Pantry', ['wheat', 'egg', 'dairy', 'sesame']),
  caesar: i('Caesar dressing', 'Pantry', ['egg', 'fish', 'dairy'], ['salty']), canned_tomato: i('Canned tomatoes, no salt added', 'Pantry'), chickpeas: i('Chickpeas, no salt added', 'Pantry'),
  chili_powder: i('Chili powder', 'Pantry'), corn: i('Corn', 'Pantry'), cumin: i('Ground cumin', 'Pantry'), english_muffin: i('Whole-grain English muffins', 'Pantry', ['wheat']),
  granola: i('Granola', 'Pantry', ['wheat', 'tree nut'], ['sugary'], 'Rolled oats, toasted'), honey: i('Honey', 'Pantry', [], ['sugary']), hummus: i('Hummus', 'Pantry', ['sesame'], [], 'Chickpeas, blended at home'),
  italian: i('Italian seasoning', 'Pantry'), marinara: i('Marinara sauce', 'Pantry', [], ['salty'], 'Canned tomatoes and Italian seasoning'), mayo: i('Mayonnaise', 'Pantry', ['egg']),
  mustard: i('Mustard', 'Pantry'), oats: i('Rolled oats', 'Pantry', [], ['gluten']), olive_oil: i('Olive oil', 'Pantry'), olives: i('Olives', 'Pantry', [], ['salty']), paprika: i('Paprika', 'Pantry'),
  pasta: i('Pasta', 'Pantry', ['wheat']), peanut_butter: i('Peanut butter', 'Pantry', ['peanut']), pesto: i('Pesto', 'Pantry', ['dairy', 'tree nut'], ['salty']), pita: i('Whole-wheat pita', 'Pantry', ['wheat']),
  quinoa: i('Quinoa', 'Pantry', [], [], 'Brown rice'), rice: i('Rice', 'Pantry'), rice_cup: i('Microwave rice cups', 'Pantry', [], [], 'A bag of rice'), salsa: i('Salsa', 'Pantry', [], ['salty']),
  soy_sauce: i('Reduced-sodium soy sauce', 'Pantry', ['soy', 'wheat'], ['salty']), taco_seasoning: i('Taco seasoning', 'Pantry', [], ['salty'], 'Chili powder and cumin'),
  tortilla: i('Flour tortillas', 'Pantry', ['wheat']), tortilla_corn: i('Corn tortillas', 'Pantry'), tuna: i('Canned tuna in water', 'Pantry', ['fish'], ['seafood']), vinaigrette: i('Vinaigrette', 'Pantry'),
  // Frozen
  cauliflower_rice: i('Frozen cauliflower rice', 'Frozen'), edamame: i('Frozen edamame', 'Frozen', ['soy']), fries: i('Frozen oven fries', 'Frozen', [], ['salty'], 'Potatoes, cut at home'),
  frozen_burrito: i('Frozen bean and cheese burrito', 'Frozen', ['wheat', 'dairy', 'soy'], ['salty']), frozen_fruit: i('Frozen fruit', 'Frozen'), stir_fry_veg: i('Frozen stir-fry vegetables', 'Frozen'),
  veggie_burger: i('Veggie burgers', 'Frozen', ['soy', 'wheat', 'egg'], ['salty'], 'Black beans, mashed and shaped'), waffle: i('Frozen whole-grain waffles', 'Frozen', ['wheat', 'egg', 'dairy', 'soy']),
  // Snacks
  almonds: i('Almonds', 'Snacks', ['tree nut'], [], 'Peanuts'), crackers: i('Whole-grain crackers', 'Snacks', ['wheat'], ['salty']), jerky: i('Beef jerky', 'Snacks', ['soy', 'wheat'], ['meat', 'salty']),
  popcorn: i('Popcorn', 'Snacks', [], [], 'Popcorn kernels'), protein_bar: i('Protein bar', 'Snacks', ['dairy', 'soy', 'peanut', 'tree nut'], ['sugary']), tortilla_chips: i('Tortilla chips', 'Snacks', [], ['salty']),
  trail_mix: i('Trail mix', 'Snacks', ['peanut', 'tree nut', 'dairy', 'soy'], ['sugary']),
  // Desserts
  brownie: i('Small brownies', 'Desserts', ['wheat', 'egg', 'dairy', 'soy'], ['sugary'], 'Boxed brownie mix'), chocolate_chips: i('Chocolate chips', 'Desserts', ['dairy', 'soy'], ['sugary']),
  cookies: i('Cookies', 'Desserts', ['wheat', 'egg', 'dairy', 'soy'], ['sugary']), dark_chocolate: i('Dark chocolate', 'Desserts', ['dairy', 'soy'], ['sugary']),
  fudge_bar: i('Fudge bars', 'Desserts', ['dairy', 'soy'], ['sugary']), graham: i('Graham crackers', 'Desserts', ['wheat'], ['sugary']), ice_cream: i('Ice cream', 'Desserts', ['dairy', 'egg'], ['sugary']),
  marshmallow: i('Marshmallows', 'Desserts', [], ['sugary']), pudding: i('Pudding cups', 'Desserts', ['dairy'], ['sugary']), sorbet: i('Sorbet', 'Desserts', [], ['sugary']),
  // Eating out: named by component, never shopped for
  out_bread: i('Restaurant bread or bun', 'Pantry', ['wheat', 'egg', 'dairy', 'soy', 'sesame'], ['salty']), out_chicken: i('Restaurant grilled chicken', 'Protein', ['soy'], ['meat', 'salty']),
  out_beef: i('Restaurant beef', 'Protein', [], ['meat', 'salty']), out_cheese: i('Restaurant cheese', 'Dairy', ['dairy'], ['salty']), out_sauce: i('Restaurant sauce', 'Pantry', ['egg', 'soy', 'dairy', 'fish', 'sesame', 'wheat'], ['salty']),
  out_fish: i('Restaurant fish', 'Protein', ['fish'], ['seafood', 'salty']), out_fries: i('Small fries', 'Frozen', ['wheat', 'soy'], ['salty']), out_rice: i('Restaurant rice', 'Pantry', [], ['salty']),
  out_beans: i('Restaurant beans', 'Pantry', [], ['salty']), out_veg: i('Restaurant vegetables', 'Produce'), out_egg: i('Restaurant egg', 'Protein', ['egg', 'dairy', 'soy']),
  out_chili: i('Restaurant chili', 'Protein', ['soy', 'wheat'], ['meat', 'salty']),
} satisfies Record<string, Ingredient>;

export type IngredientId = keyof typeof INGREDIENTS;
export const ingredient = (id: string): Ingredient | undefined => (INGREDIENTS as Record<string, Ingredient>)[id];
