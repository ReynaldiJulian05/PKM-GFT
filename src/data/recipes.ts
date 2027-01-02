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

const RECIPE_CATEGORY_CORRECTIONS: Record<string, string> = {
  'pepes-patin-tempe': 'Lauk Padat Gizi & Bekal Anak',
  'bolu-pisang-sorgum-kakao': 'Kudapan PMT Anak & Sekolah',
};

const RECIPE_METHOD_CORRECTIONS: Record<string, { method: CookingMethodId; yieldFactor: number }> = {
  'sempol-lele-wortel': { method: 'panggang', yieldFactor: 0.82 },
};

export const CURATED_RECIPES: Recipe[] = (migratedRecipesRaw as MigratedRawRecipe[]).map((r) => {
  const methodOverride = RECIPE_METHOD_CORRECTIONS[r.id];
  const method = (methodOverride?.method ||
    (['kukus', 'rebus', 'panggang', 'tumis', 'goreng', 'mentah'].includes(r.cookingMethod || '')
      ? r.cookingMethod
      : 'kukus')) as CookingMethodId;
  const yieldFactor =
    methodOverride?.yieldFactor ?? (typeof r.yieldFactor === 'number' ? r.yieldFactor : 0.9);
  const category = RECIPE_CATEGORY_CORRECTIONS[r.id] || r.category;

  const normalizedIngredients = r.items.map((it) => {
    let grams = Number(it.grams) || 0;
    // Calibrate default Cilok salt from 0.8 g to 0.4 g/portion so default Anak 4-9 thn sodium stays in safe/moderate range
    if (r.id === 'cilok-teri-kelor' && it.ingredientId === 'garam-beryodium') {
      grams = 0.4;
    }
    return {
      id: it.ingredientId,
      gramsPerPortion: grams,
      role: it.group || 'utama',
    };
  });

  const totalRawG = normalizedIngredients.reduce((acc, it) => acc + it.gramsPerPortion, 0);
  const cookedWeight = Math.round(totalRawG * yieldFactor);

  const calibratedDesc =
    r.id === 'cilok-teri-kelor'
      ? 'Takaran garam dijaga rendah 0,4 g/porsi anak karena tepung ikan teri & kaldu jamur sudah memberi rasa gurih alami tanpa membuat natrium berlebih.'
      : r.notes || r.antiNutrientNote || r.foodSafetyNote || `Menu pangan lokal bergizi kategori ${category}.`;

  return {
    id: r.id,
    name: r.name,
    shortName: r.name.length > 28 ? `${r.name.slice(0, 26)}…` : r.name,
    category,
    regionTag: RECIPE_REGION_TAGS[r.id] || r.coopOrigin || 'Nusantara',
    tagline: r.baselineName ? `Reformulasi sehat dari ${r.baselineName}` : category,
    description: calibratedDesc,
    prepTimeMin: parseMinutes(r.prepTime, 15),
    cookTimeMin: parseMinutes(r.cookTime, 20),
    cookingMethod: method,
    yieldFactor,
    defaultPortions: 4,
    servingLabel: `1 Porsi (~${cookedWeight} g matang)`,
    servingDesc: r.coopOrigin || 'Pangan lokal Nusantara',
    ingredients: normalizedIngredients,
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
