import type { CookingMethodId, NutrientKey, Recipe } from '../types';
import { RECIPE_REGION_TAGS } from './profiles';
import migratedRecipesRaw from './migratedRecipes.json';

interface MigratedRawRecipe {
  id: string;
  name: string;
  category: string;
  prepTime?: string;
  cookTime?: string;
  cookingMethod?: string;
  yieldFactor?: number;
  baselineName?: string;
  coopOrigin?: string;
  foodSafetyNote?: string;
  antiNutrientNote?: string;
  notes?: string;
  baselineNutrition?: Partial<Record<NutrientKey, number | null>>;
  items: Array<{ ingredientId: string; grams: number; group?: string }>;
  steps: Array<{ title: string; instruction: string; durationMinutes?: number; tip?: string }>;
}

function parseMinutes(text?: string, fallback = 15): number {
  const m = String(text || '').match(/(\d+)/);
  return m ? Number(m[1]) : fallback;
}

export const CURATED_RECIPES: Recipe[] = (migratedRecipesRaw as MigratedRawRecipe[]).map((r) => {
  const method = (['kukus', 'rebus', 'panggang', 'tumis', 'goreng', 'mentah'].includes(r.cookingMethod || '')
    ? r.cookingMethod
    : 'kukus') as CookingMethodId;

  const totalRawG = r.items.reduce((acc, it) => acc + (Number(it.grams) || 0), 0);
  const cookedWeight = Math.round(totalRawG * (r.yieldFactor || 0.9));

  return {
    id: r.id,
    name: r.name,
    shortName: r.name.length > 28 ? `${r.name.slice(0, 26)}…` : r.name,
    category: r.category,
    regionTag: RECIPE_REGION_TAGS[r.id] || r.coopOrigin || 'Nusantara',
    tagline: r.baselineName ? `Reformulasi sehat dari ${r.baselineName}` : r.category,
    description: r.notes || r.antiNutrientNote || r.foodSafetyNote || `Menu pangan lokal bergizi kategori ${r.category}.`,
    prepTimeMin: parseMinutes(r.prepTime, 15),
    cookTimeMin: parseMinutes(r.cookTime, 20),
    cookingMethod: method,
    yieldFactor: typeof r.yieldFactor === 'number' ? r.yieldFactor : 0.9,
    defaultPortions: 4,
    servingLabel: `1 Porsi (~${cookedWeight} g matang)`,
    servingDesc: r.coopOrigin || 'Pangan lokal Nusantara',
    ingredients: r.items.map((it) => ({
      id: it.ingredientId,
      gramsPerPortion: Number(it.grams) || 0,
      role: it.group || 'utama',
    })),
    steps: r.steps.map((s) => ({
      title: s.title,
      desc: s.tip ? `${s.instruction} Tips: ${s.tip}` : s.instruction,
      timerMin: typeof s.durationMinutes === 'number' && s.durationMinutes > 0 ? s.durationMinutes : undefined,
    })),
    baseline: r.baselineName && r.baselineNutrition
      ? {
          name: r.baselineName,
          servingWeightG: cookedWeight,
          note: `Perbandingan dengan ${r.baselineName} standar jajanan biasa.`,
          nutrientsPerPortion: r.baselineNutrition,
        }
      : undefined,
    reformulationHighlights: [
      r.antiNutrientNote,
      r.foodSafetyNote,
    ].filter((x): x is string => Boolean(x)),
    childTips: r.foodSafetyNote,
  };
});
