import type { CatalogCity, Food, FoodDetail } from '../services/contracts';
import type { CookbookEntry, CookbookRecordKind } from './cookbook';

export interface DishRecordSummary {
  kind: CookbookRecordKind;
  ingredientCount: number;
  stepCount: number;
  badge: string;
  explanation: string;
}

export interface DishTimingSummary {
  prepLabel: string;
  difficultyLabel: string;
  hasTiming: boolean;
}

export interface FoodTrail {
  stateName: string;
  title: string;
  cities: string[];
  stops: Food[];
}

const VARIANT_FAMILIES = [
  'biryani',
  'pulao',
  'curry',
  'dosa',
  'paratha',
  'kebab',
  'dal',
  'pitha',
  'kulcha',
  'bhature',
  'pav',
  'halwa',
  'chhena',
  'fish',
  'chicken',
] as const;

function countArrayEntries(value: unknown): number {
  if (Array.isArray(value)) return value.filter(Boolean).length;
  if (typeof value === 'string' && value.trim()) return 1;
  return 0;
}

/** Distinguish full catalog recipes from dish-only records without inventing fields. */
export function classifyDishRecord(food: Pick<FoodDetail, 'recipe'>): DishRecordSummary {
  if (!food.recipe) {
    return {
      kind: 'dish',
      ingredientCount: 0,
      stepCount: 0,
      badge: 'Dish guide · No recipe yet',
      explanation:
        'This catalog entry documents the dish’s origin, dietary profile, and where to try it. Ingredients and step-by-step instructions have not been added yet.',
    };
  }
  const ingredientCount = countArrayEntries(food.recipe.ingredients);
  const stepCount = countArrayEntries(food.recipe.steps);
  if (ingredientCount === 0 && stepCount === 0) {
    return {
      kind: 'dish',
      ingredientCount: 0,
      stepCount: 0,
      badge: 'Dish guide · No recipe yet',
      explanation:
        'This catalog entry documents the dish’s origin, dietary profile, and where to try it. Ingredients and step-by-step instructions have not been added yet.',
    };
  }
  const parts = [
    ingredientCount > 0 ? `${ingredientCount} ingredient${ingredientCount === 1 ? '' : 's'}` : null,
    stepCount > 0 ? `${stepCount} step${stepCount === 1 ? '' : 's'}` : null,
  ].filter(Boolean);
  return {
    kind: 'recipe',
    ingredientCount,
    stepCount,
    badge: `Full recipe · ${parts.join(' · ')}`,
    explanation: 'Includes catalogued ingredients and cooking steps.',
  };
}

/** Format dish prep timing and difficulty without fabricating missing values. */
export function formatDishTiming(prepTime: number | null, difficulty: string | null): DishTimingSummary {
  const hasPrep = typeof prepTime === 'number' && Number.isFinite(prepTime) && prepTime > 0;
  const trimmedDifficulty = difficulty?.trim() || null;
  return {
    prepLabel: hasPrep ? `${Math.round(prepTime)} min prep & cook` : 'Prep time not listed',
    difficultyLabel: trimmedDifficulty ? `${trimmedDifficulty} difficulty` : 'Difficulty not listed',
    hasTiming: hasPrep || Boolean(trimmedDifficulty),
  };
}

/** Extract real culinary family keywords to query cross-state variants in the catalog. */
export function variantKeywords(dishName: string): string[] {
  const tokens = dishName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return VARIANT_FAMILIES.filter((family) => tokens.includes(family));
}

/** Select genuine regional variants from catalog search candidates. */
export function buildRegionalVariants(currentFood: Food, candidates: Food[]): Food[] {
  const seen = new Set<string>([currentFood.id]);
  const differentState: Food[] = [];
  const sameState: Food[] = [];

  for (const item of candidates) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    if (item.stateName && currentFood.stateName && item.stateName !== currentFood.stateName) {
      differentState.push(item);
    } else {
      sameState.push(item);
    }
  }

  return [...differentState, ...sameState].slice(0, 6);
}

/** Build a regional food trail from real dishes and catalog cities in the same state. */
export function buildRegionalFoodTrail(
  currentFood: Food,
  stateFoods: Food[],
  cities: CatalogCity[],
): FoodTrail | null {
  if (!currentFood.stateName) return null;
  const stops = stateFoods.filter((item) => item.id !== currentFood.id);
  const cityNames = cities
    .filter((city) => !city.stateName || city.stateName.toLowerCase() === currentFood.stateName!.toLowerCase())
    .map((city) => city.name)
    .slice(0, 5);
  if (!stops.length && !cityNames.length) return null;
  return {
    stateName: currentFood.stateName,
    title: `${currentFood.stateName} food trail`,
    cities: cityNames,
    stops: stops.slice(0, 6),
  };
}

/** Map a catalog dish or detail record into a personal cookbook entry. */
export function cookbookEntryFromFood(food: Food | FoodDetail): Omit<CookbookEntry, 'savedAt' | 'removedAt'> {
  const hasRecipeField = 'recipe' in food;
  const recordKind: CookbookRecordKind = hasRecipeField ? classifyDishRecord(food).kind : 'unknown';
  return {
    id: food.id,
    name: food.name,
    stateName: food.stateName,
    category: food.category,
    prepTime: food.prepTime,
    difficulty: food.difficulty,
    imageUrl: food.imageUrl,
    recordKind,
  };
}
