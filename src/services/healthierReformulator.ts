import type { Ingredient, Recipe } from '../types';

export interface HealthierSwapChange {
  description: string;
  reason: string;
}

export interface HealthierReformulationResult {
  recipe: Recipe;
  changes: HealthierSwapChange[];
}

/**
 * Offline-first local-food reformulation engine ("Buat Versi Lebih Sehat"):
 * - Trims excessive salt, soy sauce, and seasoning powders
 * - Replaces high-sodium items (teri asin -> teri tawar, kecap asin -> kecap manis hemat)
 * - Substitutes refined wheat flour partially with local Tepung Sorgum / Mocaf
 * - Cuts excess sugar and switches deep-frying -> kukus/panggang
 * - Enriches with local nutrient-dense ingredients (Serbuk Daun Kelor / Tempe) if low protein/iron
 */
export function buildHealthierLocalRecipe(
  source: Recipe,
  ingredientMap: Map<string, Ingredient>
): HealthierReformulationResult {
  const changes: HealthierSwapChange[] = [];
  const nextItems = source.ingredients.map((item) => ({ ...item }));

  for (const item of nextItems) {
    // 1. High-sodium swaps
    if (item.id === 'ikan-teri-asin' && ingredientMap.has('ikan-teri-tawar')) {
      item.id = 'ikan-teri-tawar';
      changes.push({
        description: 'Ganti Ikan Teri Asin → Ikan Teri Tawar',
        reason: 'Menurunkan natrium hingga ~85% sambil mempertahankan kalsium & protein ikan.',
      });
    } else if (item.id === 'kecap-asin' && ingredientMap.has('kecap-manis')) {
      item.id = 'kecap-manis';
      item.gramsPerPortion = Math.max(1, Math.round(item.gramsPerPortion * 0.6 * 10) / 10);
      changes.push({
        description: 'Ganti Kecap Asin → Kecap Manis (takaran lebih hemat)',
        reason: 'Mengurangi lonjakan garam (natrium) secara signifikan.',
      });
    } else if (item.id === 'garam-beryodium' && item.gramsPerPortion > 0.7) {
      const nextG = Math.round(item.gramsPerPortion * 0.65 * 10) / 10;
      changes.push({
        description: `Kurangi Garam dari ${item.gramsPerPortion} g → ${nextG} g per porsi`,
        reason: 'Menjaga natrium tetap dalam zona Hijau (Aman) untuk keluarga & anak.',
      });
      item.gramsPerPortion = nextG;
    } else if (item.id === 'tepung-bumbu-serbaguna' && ingredientMap.has('tepung-mocaf')) {
      item.id = 'tepung-mocaf';
      changes.push({
        description: 'Ganti Tepung Bumbu Serbaguna → Tepung Mocaf Lokal',
        reason: 'Bebas garam berlebih & memanfaatkan fermentasi singkong lokal kaya serat.',
      });
    } else if (item.id === 'gula-pasir' && item.gramsPerPortion > 6) {
      const nextG = Math.round(item.gramsPerPortion * 0.7 * 10) / 10;
      changes.push({
        description: `Kurangi Gula Pasir dari ${item.gramsPerPortion} g → ${nextG} g per porsi`,
        reason: 'Mengurangi gula tambahan sesuai pedoman GGL Kemenkes RI.',
      });
      item.gramsPerPortion = nextG;
    } else if (item.id === 'susu-kental-manis' && ingredientMap.has('susu-sapi-uht')) {
      item.id = 'susu-sapi-uht';
      changes.push({
        description: 'Ganti Kental Manis (SKM) → Susu Sapi UHT',
        reason: 'Menghindari gula pekat SKM dan menambah protein serta kalsium alami.',
      });
    } else if (
      (item.id === 'tepung-terigu-sedang-sni' || item.id === 'tepung-terigu-rendah-sni') &&
      item.gramsPerPortion >= 20 &&
      ingredientMap.has('tepung-sorgum')
    ) {
      const swapGrams = Math.round(item.gramsPerPortion * 0.4);
      item.gramsPerPortion = Math.round(item.gramsPerPortion - swapGrams);
      nextItems.push({ id: 'tepung-sorgum', gramsPerPortion: swapGrams, role: 'utama' });
      changes.push({
        description: `Substitusi 40% Tepung Terigu dengan Tepung Sorgum Lokal (+${swapGrams} g)`,
        reason: 'Meningkatkan serat pangan, zat besi, dan memanfaatkan serealia lokal Nusantara.',
      });
    }
  }

  // 2. Cooking method upgrade if deep-fried
  let cookingMethod = source.cookingMethod;
  if (cookingMethod === 'goreng') {
    cookingMethod = 'panggang';
    changes.push({
      description: 'Ubah metode Goreng → Panggang / Air-Fry',
      reason: 'Mengurangi serapan minyak jenuh dan menjaga retensi vitamin lebih baik.',
    });
  }

  // 3. Add local nutrient booster (Serbuk Daun Kelor) if not present yet
  const hasKelor = nextItems.some((i) => i.id.includes('kelor'));
  if (!hasKelor && ingredientMap.has('serbuk-daun-kelor')) {
    nextItems.push({ id: 'serbuk-daun-kelor', gramsPerPortion: 2, role: 'utama' });
    changes.push({
      description: 'Tambahkan 2 g Serbuk Daun Kelor per porsi',
      reason: 'Pengayaan pangan lokal alami untuk beta-karoten, zat besi (Fe), dan kalsium.',
    });
  }

  // Merge duplicate ingredient IDs if any
  const mergedMap = new Map<string, { id: string; gramsPerPortion: number; role?: string }>();
  for (const it of nextItems) {
    const prev = mergedMap.get(it.id);
    if (prev) prev.gramsPerPortion = Math.round((prev.gramsPerPortion + it.gramsPerPortion) * 10) / 10;
    else mergedMap.set(it.id, { ...it });
  }

  const healthyRecipe: Recipe = {
    ...source,
    id: `sehat-${source.id}-${Date.now().toString(36)}`,
    name: source.name.includes('Versi Lebih Sehat') ? source.name : `${source.name} (Versi Lebih Sehat)`,
    shortName: `${source.shortName.slice(0, 18)} (Sehat)`,
    cookingMethod,
    isCustom: true,
    ingredients: Array.from(mergedMap.values()),
    reformulationHighlights: [
      ...changes.map((c) => `${c.description} — ${c.reason}`),
      ...(source.reformulationHighlights || []),
    ],
  };

  return { recipe: healthyRecipe, changes };
}
