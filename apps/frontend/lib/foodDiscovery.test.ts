import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CatalogCity, Food, FoodDetail } from '../services/contracts';
import {
  buildRegionalFoodTrail,
  buildRegionalVariants,
  classifyDishRecord,
  cookbookEntryFromFood,
  formatDishTiming,
  variantKeywords,
} from './foodDiscovery';

const makeFood = (overrides: Partial<Food>): Food => ({
  id: 'f-1',
  stateId: 's-1',
  name: 'Lucknowi Biryani',
  category: 'non-veg',
  prepTime: 60,
  difficulty: 'Hard',
  description: 'Aromatic dum biryani.',
  imageUrl: null,
  stateName: 'Uttar Pradesh',
  ...overrides,
});

test('distinguishes full recipes from dish-only records', () => {
  const dishOnly: FoodDetail = { ...makeFood({ id: 'd-1', name: 'Laal Maas' }), recipe: null };
  assert.equal(classifyDishRecord(dishOnly).kind, 'dish');
  assert.match(classifyDishRecord(dishOnly).badge, /Dish guide/);

  const emptyRecipe: FoodDetail = {
    ...makeFood({ id: 'd-2' }),
    recipe: { ingredients: [], steps: [], nutritionalInfo: null, videoUrl: null },
  };
  assert.equal(classifyDishRecord(emptyRecipe).kind, 'dish');

  const fullRecipe: FoodDetail = {
    ...makeFood({ id: 'd-3' }),
    recipe: {
      ingredients: [{ name: 'rice', qty: '300', unit: 'g' }],
      steps: [{ step_no: 1, instruction: 'Soak rice.' }],
      nutritionalInfo: null,
      videoUrl: null,
    },
  };
  const classified = classifyDishRecord(fullRecipe);
  assert.equal(classified.kind, 'recipe');
  assert.equal(classified.ingredientCount, 1);
  assert.equal(classified.stepCount, 1);
});

test('formats timing and handles missing timing honestly', () => {
  const known = formatDishTiming(45, 'Medium');
  assert.equal(known.prepLabel, '45 min prep & cook');
  assert.equal(known.difficultyLabel, 'Medium difficulty');
  assert.equal(known.hasTiming, true);

  const missing = formatDishTiming(null, null);
  assert.equal(missing.prepLabel, 'Prep time not listed');
  assert.equal(missing.difficultyLabel, 'Difficulty not listed');
  assert.equal(missing.hasTiming, false);
});

test('extracts culinary family keywords and prioritises cross-state regional variants', () => {
  assert.deepEqual(variantKeywords('Lucknowi Biryani'), ['biryani']);
  assert.deepEqual(variantKeywords('Goan Fish Curry'), ['curry', 'fish']);

  const current = makeFood({ id: 'lucknowi', name: 'Lucknowi Biryani', stateName: 'Uttar Pradesh' });
  const candidates = [
    current,
    makeFood({ id: 'awadhi', name: 'Awadhi Pulao', stateName: 'Uttar Pradesh' }),
    makeFood({ id: 'hyderabadi', name: 'Hyderabadi Biryani', stateName: 'Telangana' }),
  ];
  const variants = buildRegionalVariants(current, candidates);
  assert.deepEqual(
    variants.map((item) => item.id),
    ['hyderabadi', 'awadhi'],
  );
});

test('builds a state food trail from real catalog dishes and cities', () => {
  const current = makeFood({ id: 'vada-pav', name: 'Vada Pav', stateName: 'Maharashtra' });
  const stateFoods = [
    current,
    makeFood({ id: 'misal-pav', name: 'Misal Pav', stateName: 'Maharashtra' }),
    makeFood({ id: 'puran-poli', name: 'Puran Poli', stateName: 'Maharashtra' }),
  ];
  const cities: CatalogCity[] = [
    { id: 'c1', name: 'Mumbai', stateName: 'Maharashtra', lat: '19.07', lng: '72.87', placeCount: 18 },
    { id: 'c2', name: 'Pune', stateName: 'Maharashtra', lat: '18.52', lng: '73.85', placeCount: 12 },
  ];
  const trail = buildRegionalFoodTrail(current, stateFoods, cities);
  assert.ok(trail);
  assert.equal(trail.title, 'Maharashtra food trail');
  assert.deepEqual(trail.cities, ['Mumbai', 'Pune']);
  assert.deepEqual(
    trail.stops.map((s) => s.id),
    ['misal-pav', 'puran-poli'],
  );
});

test('maps Food and FoodDetail into cookbook entries with accurate recordKind', () => {
  const listEntry = cookbookEntryFromFood(makeFood({ id: 'f-list' }));
  assert.equal(listEntry.recordKind, 'unknown');
  const detailDish = cookbookEntryFromFood({ ...makeFood({ id: 'f-dish' }), recipe: null });
  assert.equal(detailDish.recordKind, 'dish');
});
