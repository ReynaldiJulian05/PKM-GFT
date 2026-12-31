import type { Ingredient, Recipe } from '../types';
import { getProvincePph, mapIngredientToPphGroup, type PphGroupId } from '../data/nbmPph2024';

export interface HealthierSwapChange {
  description: string;
  reason: string;
  nbmTag?: string;
}

export interface HealthierReformulationResult {
  recipe: Recipe;
  changes: HealthierSwapChange[];
}

/**
 * Offline-first local-food reformulation engine ("Buat Versi Lebih Sehat"):
 * Aligned with GGL Kemenkes RI AND 3 official NBM 2022–2024 (Bapanas & BPS) priorities:
 * 1. Tambah Pangan Hewani lokal (ikan lokal / telur / ayam) -> menutup defisit PPH Hewani (19,06/24)
 * 2. Substitusi terigu/beras dengan Umbi Lokal (mocaf / ubi jalar / singkong / sagu) -> menaikkan konsumsi umbi (1,10 -> 2,50)
 * 3. Dorong Kacang Lokal (kacang hijau / kacang merah / tempe lokal) -> menaikkan konsumsi kacang (6,50 -> 10,0) non-impor
 */
export function buildHealthierLocalRecipe(
  source: Recipe,
  ingredientMap: Map<string, Ingredient>,
  provinceId?: string
): HealthierReformulationResult {
  const changes: HealthierSwapChange[] = [];
  const nextItems = source.ingredients.map((item) => ({ ...item }));
  const province = getProvincePph(provinceId);

  const presentPph = new Set<PphGroupId>();
  for (const it of nextItems) {
    const ing = ingredientMap.get(it.id);
    if (ing) presentPph.add(mapIngredientToPphGroup(ing));
  }

  for (const item of nextItems) {
    // 1. High-sodium & excess sugar swaps (GGL Kemenkes)
    if (item.id === 'ikan-teri-asin' && ingredientMap.has('ikan-teri-tawar')) {
      item.id = 'ikan-teri-tawar';
      changes.push({
        description: 'Ganti Ikan Teri Asin → Ikan Teri Tawar',
        reason: 'Menurunkan natrium hingga ~85% sambil menjaga pasokan protein hewani & kalsium ikan lokal.',
        nbmTag: 'PPH Hewani + GGL',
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
      presentPph.add('umbi_umbian');
      changes.push({
        description: 'Ganti Tepung Bumbu Serbaguna → Tepung Mocaf Lokal',
        reason: 'Bebas garam berlebih & mendukung diversifikasi umbi-umbian lokal (NBM 2024: konsumsi umbi 1,10/2,50).',
        nbmTag: 'NBM Prioritas Umbi',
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
      presentPph.add('pangan_hewani');
      changes.push({
        description: 'Ganti Kental Manis (SKM) → Susu Sapi UHT',
        reason: 'Menghindari gula pekat SKM sekaligus menambah protein hewani & kalsium alami.',
        nbmTag: 'NBM Prioritas Hewani',
      });
    } else if (
      (item.id === 'tepung-terigu-sedang-sni' || item.id === 'tepung-terigu-rendah-sni') &&
      item.gramsPerPortion >= 15
    ) {
      // NBM 2024 Priority #2: Substitute refined wheat flour with local tuber flour (Mocaf / Sagu / Ubi Jalar)
      const localUmbiId = ingredientMap.has('tepung-mocaf')
        ? 'tepung-mocaf'
        : ingredientMap.has('tepung-sagu')
          ? 'tepung-sagu'
          : ingredientMap.has('ubi-jalar-oranye')
            ? 'ubi-jalar-oranye'
            : null;
      if (localUmbiId) {
        const localIng = ingredientMap.get(localUmbiId);
        const swapGrams = Math.round(item.gramsPerPortion * 0.4);
        item.gramsPerPortion = Math.round(item.gramsPerPortion - swapGrams);
        nextItems.push({ id: localUmbiId, gramsPerPortion: swapGrams, role: 'utama' });
        presentPph.add('umbi_umbian');
        changes.push({
          description: `Substitusi 40% Tepung Terigu dengan ${localIng?.name || 'Tepung Mocaf Lokal'} (+${swapGrams} g)`,
          reason: 'Mengurangi ketergantungan gandum impor & menaikkan PPH konsumsi Umbi-umbian (NBM 2024: 1,10 → ideal 2,50).',
          nbmTag: 'NBM Prioritas Umbi',
        });
      }
    }
  }

  // 2. Cooking method upgrade if deep-fried
  let cookingMethod = source.cookingMethod;
  if (cookingMethod === 'goreng') {
    cookingMethod = 'panggang';
    changes.push({
      description: 'Ubah metode Goreng → Panggang / Air-Fry',
      reason: 'Mengurangi serapan minyak jenuh (PPH Minyak sudah di batas maksimal 5,0/5,0) dan menjaga vitamin lebih baik.',
    });
  }

  // 3. NBM 2024 Priority #1: Boost Pangan Hewani (Ikan lokal / Telur) if absent
  if (!presentPph.has('pangan_hewani')) {
    const animalBoosterId = ingredientMap.has('ikan-teri-tawar')
      ? 'ikan-teri-tawar'
      : ingredientMap.has('telur-ayam')
        ? 'telur-ayam'
        : null;
    if (animalBoosterId) {
      const booster = ingredientMap.get(animalBoosterId);
      const qty = animalBoosterId === 'telur-ayam' ? 25 : 10;
      nextItems.push({ id: animalBoosterId, gramsPerPortion: qty, role: 'utama' });
      presentPph.add('pangan_hewani');
      changes.push({
        description: `Tambahkan ${qty} g ${booster?.name || 'Ikan Lokal / Telur'} per porsi`,
        reason: `Menutup defisit nasional PPH Pangan Hewani (NBM 2024: 19,06/24; protein hewani turun 12,43%) di ${province.name}.`,
        nbmTag: 'NBM Prioritas Hewani',
      });
    }
  }

  // 4. NBM 2024 Priority #3: Boost Kacang Lokal (Kacang Hijau / Kacang Merah) if absent
  if (!presentPph.has('kacang_kacangan')) {
    const legumeBoosterId = ingredientMap.has('kacang-hijau')
      ? 'kacang-hijau'
      : ingredientMap.has('kacang-merah')
        ? 'kacang-merah'
        : ingredientMap.has('tempe-murni')
          ? 'tempe-murni'
          : null;
    if (legumeBoosterId) {
      const legIng = ingredientMap.get(legumeBoosterId);
      nextItems.push({ id: legumeBoosterId, gramsPerPortion: 15, role: 'utama' });
      presentPph.add('kacang_kacangan');
      changes.push({
        description: `Tambahkan 15 g ${legIng?.name || 'Kacang Hijau Lokal'} per porsi`,
        reason: 'Mendorong konsumsi kacang lokal non-impor (NBM 2024: PPH konsumsi kacang-kacangan masih 6,50 dari ideal 10,0).',
        nbmTag: 'NBM Prioritas Kacang Lokal',
      });
    }
  }

  // 5. Add local micronutrient booster (Serbuk Daun Kelor) if not present yet
  const hasKelor = nextItems.some((i) => i.id.includes('kelor'));
  if (!hasKelor && ingredientMap.has('serbuk-daun-kelor')) {
    nextItems.push({ id: 'serbuk-daun-kelor', gramsPerPortion: 2, role: 'utama' });
    changes.push({
      description: 'Tambahkan 2 g Serbuk Daun Kelor per porsi',
      reason: 'Pengayaan pangan lokal alami untuk beta-karoten, zat besi (Fe), dan kalsium tanpa meningkatkan UL Retinol.',
      nbmTag: 'Sayur & Buah Lokal',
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
