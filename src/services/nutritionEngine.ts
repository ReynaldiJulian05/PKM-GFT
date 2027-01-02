import type {
  AllNutrientFieldKey,
  BatchPlanItem,
  ConsumerGroupId,
  ConsumerProfile,
  HppSettings,
  Ingredient,
  NutrientKey,
  Recipe,
  TrafficLightMetric,
  UnitDisplayMode,
} from '../types';
import {
  ALLERGEN_OPTIONS,
  ALL_NUTRIENT_KEYS,
  CONSUMER_PROFILES,
  COOKING_METHODS,
  NUTRIENT_META,
  PROXIMATE_EXTRA_KEYS,
} from '../data/profiles';

/**
 * Strict TKPI 2020 Bab 2.10 parser:
 * 0 / trace = 0 (absent/trace)
 * null / empty / "-" / "t.d." = null (tidak dianalisis — NEVER silently converted to 0)
 */
export function nullableNum(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    if (
      s === '' || s === '-' || s === '—' || s === '–' ||
      s === 't.d.' || s === 'td' || s === 't.d' ||
      s === 'na' || s === 'n/a' || s === 'null' || s === 'undefined'
    ) {
      return null;
    }
    if (s === 'tr' || s === 'trace' || s === 'sedikit') return 0;
    const normalized = s.replace(',', '.');
    const n = Number(normalized);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * TKPI Kemenkes RI code format support:
 * - 3-digit book PDF format (TKPI 2020): AP025, ER073, MP004, QR001
 * - 4-digit panganku.org portal format: AP0272, CR0059, GP0053, FP0011
 */
export const TKPI_CODE_REGEX = /^[A-Z]{2}\d{3,4}$/;

export function normalizeTkpiCode(code?: string | null): string | null {
  const clean = String(code || '').trim().toUpperCase().replace(/[\s-]+/g, '');
  return clean ? clean : null;
}

export function isValidTkpiCode(code?: string | null): boolean {
  const norm = normalizeTkpiCode(code);
  return norm !== null && TKPI_CODE_REGEX.test(norm);
}

/**
 * Official TKPI Kemenkes RI (panganku.org) Vitamin A (mcg RAE) formula:
 * Vitamin A (mcg RAE) = Retinol (mcg) + (Beta-Karoten / 12) + (Karotenoid Provitamin A lainnya / 24)
 * Note: Retinol and Beta-Karoten remain stored separately so Child UL only checks Preformed Retinol.
 */
export function computeVitaminARae(params: {
  retinolMcg?: number | null;
  betaCaroteneMcg?: number | null;
  otherProvitaminACarotenoidsMcg?: number | null;
  totalCaroteneMcg?: number | null;
}): number | null {
  const retinol = nullableNum(params.retinolMcg);
  const beta = nullableNum(params.betaCaroteneMcg);
  let other = nullableNum(params.otherProvitaminACarotenoidsMcg);

  if (other === null) {
    const totalCar = nullableNum(params.totalCaroteneMcg);
    if (totalCar !== null) {
      other = beta !== null ? Math.max(0, totalCar - beta) : Math.max(0, totalCar);
    }
  }

  if (retinol === null && beta === null && other === null) return null;
  const rae = (retinol ?? 0) + (beta ?? 0) / 12 + (other ?? 0) / 24;
  return Math.round(rae * 10) / 10;
}

/**
 * Official TKPI Kemenkes RI cooked conversion formula (per 100 g edible cooked food):
 * Nilai Gizi Matang = Nilai Gizi Mentah × (1 / Yield Factor) × Retention Factor
 */
export function computeCookedNutrientPer100g(
  rawPer100g: number | null,
  yieldFactor: number,
  retentionFactor = 1
): number | null {
  if (rawPer100g === null || !Number.isFinite(rawPer100g)) return null;
  const safeYield = yieldFactor > 0 ? yieldFactor : 1;
  const safeRetention = retentionFactor >= 0 ? retentionFactor : 1;
  return rawPer100g * (1 / safeYield) * safeRetention;
}

/**
 * TKPI 2020 Bab 2.7 BDD formula:
 * Berat Kotor Pasar = (Berat Bersih BDD × 100) ÷ BDD(%)
 */
export function computeGrossGramsFromBDD(netGrams: number, bddPercent?: number | null): number {
  const cleanNet = Math.max(0, Number(netGrams) || 0);
  const bdd = Number(bddPercent);
  if (!Number.isFinite(bdd) || bdd <= 0 || bdd >= 100) return cleanNet;
  return (cleanNet * 100) / bdd;
}

export interface DetailedNutritionResult {
  rawWeightPerPortion: number;
  cookedWeightPerPortion: number;
  perPortion: Record<AllNutrientFieldKey, number | null>;
  per100g: Record<AllNutrientFieldKey, number | null>;
  missingKeys: AllNutrientFieldKey[];
  partialMissingKeys: AllNutrientFieldKey[];
  usedBorrowedKeys: AllNutrientFieldKey[];
  missingIngredientIds: string[];
}

export function computeServingWeight(recipe: Recipe, consumerGroup: ConsumerGroupId): {
  rawGrams: number;
  cookedGrams: number;
} {
  const profile = CONSUMER_PROFILES[consumerGroup] || CONSUMER_PROFILES.anak_4_9;
  const rawGrams = recipe.ingredients.reduce(
    (sum, item) => sum + (Number(item.gramsPerPortion) || 0) * profile.scale,
    0
  );
  const cookedGrams = rawGrams * (recipe.yieldFactor > 0 ? recipe.yieldFactor : 1);
  return { rawGrams, cookedGrams };
}

export function computeNutritionDetailed(
  recipe: Recipe,
  ingredientMap: Map<string, Ingredient>,
  consumerGroup: ConsumerGroupId
): DetailedNutritionResult {
  const profile = CONSUMER_PROFILES[consumerGroup] || CONSUMER_PROFILES.anak_4_9;
  const method = COOKING_METHODS[recipe.cookingMethod] || COOKING_METHODS.kukus;
  const allKeys: AllNutrientFieldKey[] = [...ALL_NUTRIENT_KEYS, ...PROXIMATE_EXTRA_KEYS];

  const totals = {} as Record<AllNutrientFieldKey, number>;
  const hasAnyValue = {} as Record<AllNutrientFieldKey, boolean>;
  const hasAnyMissing = {} as Record<AllNutrientFieldKey, boolean>;
  const usedBorrowedSet = new Set<AllNutrientFieldKey>();
  const missingIngredientIds: string[] = [];

  for (const k of allKeys) {
    totals[k] = 0;
    hasAnyValue[k] = false;
    hasAnyMissing[k] = false;
  }

  let rawWeightPerPortion = 0;

  for (const item of recipe.ingredients) {
    const grams = (Number(item.gramsPerPortion) || 0) * profile.scale;
    if (grams <= 0) continue;
    rawWeightPerPortion += grams;

    const ing = ingredientMap.get(item.id);
    if (!ing) {
      missingIngredientIds.push(item.id);
      continue;
    }

    for (const k of allKeys) {
      let val = nullableNum(ing.nutrientsPer100g?.[k]);
      // Official TKPI Vitamin A RAE derivation if vitA is null but retinol/beta-carotene/totalCarotene exist
      if (k === 'vitA' && val === null) {
        val = computeVitaminARae({
          retinolMcg: ing.nutrientsPer100g?.retinolMcg,
          betaCaroteneMcg: ing.nutrientsPer100g?.betaCaroteneMcg,
          totalCaroteneMcg: ing.nutrientsPer100g?.totalCaroteneMcg,
        });
      }
      if (val === null) {
        hasAnyMissing[k] = true;
      } else {
        hasAnyValue[k] = true;
        const retention =
          (method.retention as Record<string, number | undefined>)[k] ??
          (k === 'retinolMcg' || k === 'betaCaroteneMcg' || k === 'totalCaroteneMcg'
            ? method.retention.vitA ?? 1
            : 1);
        totals[k] += (val * grams * retention) / 100;
        if (ing.nutrientValueTypes?.[k] === 'borrowed') {
          usedBorrowedSet.add(k);
        }
      }
    }
  }

  const cookedWeightPerPortion = rawWeightPerPortion * (recipe.yieldFactor > 0 ? recipe.yieldFactor : 1);
  const perPortion = {} as Record<AllNutrientFieldKey, number | null>;
  const per100g = {} as Record<AllNutrientFieldKey, number | null>;
  const missingKeys: AllNutrientFieldKey[] = [];
  const partialMissingKeys: AllNutrientFieldKey[] = [];

  for (const k of allKeys) {
    if (!hasAnyValue[k]) {
      perPortion[k] = null;
      per100g[k] = null;
      missingKeys.push(k);
    } else {
      perPortion[k] = totals[k];
      per100g[k] = cookedWeightPerPortion > 0 ? (totals[k] * 100) / cookedWeightPerPortion : 0;
      if (hasAnyMissing[k]) partialMissingKeys.push(k);
    }
  }

  return {
    rawWeightPerPortion,
    cookedWeightPerPortion,
    perPortion,
    per100g,
    missingKeys,
    partialMissingKeys,
    usedBorrowedKeys: Array.from(usedBorrowedSet),
    missingIngredientIds,
  };
}

/**
 * Official PerBPOM No. 10/2026 rounding rules for ING nutrition label.
 * Returns null if input is null (preserves t.d.*).
 */
export function roundBPOM(val: number | null | undefined, key: NutrientKey): number | null {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  const v = Math.max(0, val);

  if (key === 'energy') {
    if (v < 5) return 0;
    if (v < 50) return Math.round(v / 5) * 5;
    return Math.round(v / 10) * 10;
  }
  if (key === 'fat' || key === 'satFat' || key === 'transFat') {
    if (v < 0.5) return 0;
    if (v < 5) return Math.round(v * 2) / 2;
    return Math.round(v);
  }
  if (key === 'sodium') {
    if (v < 5) return 0;
    if (v < 140) return Math.round(v / 5) * 5;
    return Math.round(v / 10) * 10;
  }
  if (key === 'cholesterol') {
    if (v < 5) return 0;
    return Math.round(v / 5) * 5;
  }
  if (key === 'sugar') {
    if (v < 0.5) return 0;
    return Math.round(v);
  }
  if (key === 'protein' || key === 'carbs' || key === 'fiber') {
    if (v < 0.5) return 0;
    if (v < 1) return 1;
    return Math.round(v);
  }
  const meta = NUTRIENT_META[key];
  if (meta?.roundInt) return Math.round(v);
  return Math.round(v * 10) / 10;
}

export function formatBPOMVal(val: number | null | undefined, key: NutrientKey): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 't.d.*';
  const rounded = roundBPOM(val, key);
  if (rounded === null) return 't.d.*';
  const unit = NUTRIENT_META[key]?.unit || '';
  const numStr = Number.isInteger(rounded) ? rounded.toLocaleString('id-ID') : rounded.toFixed(1).replace('.', ',');
  return `${numStr} ${unit}`.trim();
}

export function calcPctAKG(
  val: number | null | undefined,
  key: NutrientKey,
  profile: ConsumerProfile
): number | null {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  const denom = profile.akg[key];
  if (!denom || denom <= 0) return null;
  return Math.round((val / denom) * 100);
}

export interface CompositionAllergenResult {
  compositionItems: Array<{ name: string; grams: number; isAllergen: boolean; allergens: string[] }>;
  allergens: string[];
  compositionText: string;
}

/**
 * PerBPOM No. 31/2018:
 * Composition listed in descending order of weight; 11 mandatory allergens detected and highlighted.
 */
export function buildCompositionAndAllergens(
  recipe: Recipe,
  ingredientMap: Map<string, Ingredient>
): CompositionAllergenResult {
  const sorted = [...recipe.ingredients]
    .filter((i) => i.gramsPerPortion > 0)
    .sort((a, b) => b.gramsPerPortion - a.gramsPerPortion);

  const allergenSet = new Set<string>();
  const compositionItems = sorted.map((item) => {
    const ing = ingredientMap.get(item.id);
    const labelName = ing ? ing.bpom?.productNameOfficial || ing.name : item.id;
    const ingAllergens = (ing?.allergens || []).filter((a) => ALLERGEN_OPTIONS.includes(a));
    for (const a of ingAllergens) allergenSet.add(a);
    return {
      name: labelName,
      grams: item.gramsPerPortion,
      isAllergen: ingAllergens.length > 0,
      allergens: ingAllergens,
    };
  });

  const allergens = Array.from(allergenSet);
  const compositionText = compositionItems.map((c) => c.name).join(', ');
  return { compositionItems, allergens, compositionText };
}

export interface SodiumEvaluation {
  sodiumMg: number | null;
  pctAkg: number | null;
  pctGgl: number | null;
  pctCdrr: number | null;
  cdrrLimit: number;
  gglLimit: number;
  level: 'aman' | 'sedang' | 'tinggi' | 'td';
  summary: string;
}

export function evaluateSodiumStatus(
  sodiumMg: number | null,
  profile: ConsumerProfile
): SodiumEvaluation {
  if (sodiumMg === null || !Number.isFinite(sodiumMg)) {
    return {
      sodiumMg: null,
      pctAkg: null,
      pctGgl: null,
      pctCdrr: null,
      cdrrLimit: profile.cdrrSodium,
      gglLimit: profile.gglMax.sodium,
      level: 'td',
      summary: 'Data garam (natrium) belum lengkap pada sebagian bahan.',
    };
  }
  const pctAkg = Math.round((sodiumMg / profile.akg.sodium) * 100);
  const pctGgl = Math.round((sodiumMg / profile.gglMax.sodium) * 100);
  const pctCdrr = Math.round((sodiumMg / profile.cdrrSodium) * 100);

  let level: SodiumEvaluation['level'] = 'aman';
  let summary = 'Kadar garam tergolong ramah dan aman untuk 1 porsi.';
  if (pctGgl >= 35 || pctCdrr >= 30) {
    level = 'tinggi';
    summary = `Tinggi garam (${Math.round(sodiumMg)} mg/porsi, ${pctCdrr}% batas harian CDRR ${profile.cdrrSodium} mg). Sebaiknya kurangi garam, kecap, atau kaldu bubuk.`;
  } else if (pctGgl >= 20 || pctCdrr >= 18) {
    level = 'sedang';
    summary = `Kadar garam sedang (${Math.round(sodiumMg)} mg/porsi). Masih wajar, namun jangan ditambah cocolan asin berlebih.`;
  }

  return {
    sodiumMg,
    pctAkg,
    pctGgl,
    pctCdrr,
    cdrrLimit: profile.cdrrSodium,
    gglLimit: profile.gglMax.sodium,
    level,
    summary,
  };
}

export function computeSodiumBreakdown(
  recipe: Recipe,
  ingredientMap: Map<string, Ingredient>,
  consumerGroup: ConsumerGroupId
): Array<{ id: string; name: string; sodiumMg: number; sharePct: number }> {
  const profile = CONSUMER_PROFILES[consumerGroup] || CONSUMER_PROFILES.anak_4_9;
  const rows: Array<{ id: string; name: string; sodiumMg: number }> = [];
  let total = 0;

  for (const item of recipe.ingredients) {
    const ing = ingredientMap.get(item.id);
    if (!ing) continue;
    const na100 = nullableNum(ing.nutrientsPer100g.sodium);
    if (na100 === null) continue;
    const na = (na100 * item.gramsPerPortion * profile.scale) / 100;
    if (na > 0) {
      rows.push({ id: ing.id, name: ing.name, sodiumMg: na });
      total += na;
    }
  }

  return rows
    .sort((a, b) => b.sodiumMg - a.sodiumMg)
    .map((r) => ({
      ...r,
      sharePct: total > 0 ? Math.round((r.sodiumMg / total) * 100) : 0,
    }));
}

/**
 * Parent-friendly everyday Indonesian traffic-light evaluation (Hijau / Kuning / Merah)
 * ALWAYS paired with text labels and plain-language explanatory sentences (WCAG 2.2 AA).
 */
export function evaluateTrafficLightSimple(
  perPortion: Record<AllNutrientFieldKey, number | null>,
  profile: ConsumerProfile
): TrafficLightMetric[] {
  const buildOne = (
    key: 'sugar' | 'sodium' | 'fat',
    label: string,
    unit: string,
    dailyMax: number,
    lowPct: number,
    highPct: number,
    tipsHigh: string
  ): TrafficLightMetric => {
    const raw = perPortion[key];
    if (raw === null || !Number.isFinite(raw)) {
      return {
        key,
        label,
        valueLabel: 'Belum ada data',
        level: 'td',
        statusWord: 'Data Belum Lengkap',
        explanation: `Sebagian bahan belum memiliki angka ${label.toLowerCase()} di tabel.`,
        pctDaily: null,
      };
    }
    const pct = Math.round((raw / dailyMax) * 100);
    const valStr =
      key === 'sodium'
        ? `${Math.round(raw).toLocaleString('id-ID')} ${unit}`
        : `${raw.toFixed(1).replace('.', ',')} ${unit}`;

    if (pct >= highPct) {
      return {
        key,
        label,
        valueLabel: valStr,
        level: 'merah',
        statusWord: 'Terlalu Tinggi',
        explanation: `${valStr} per porsi (${pct}% batas harian ${profile.shortLabel}). ${tipsHigh}`,
        pctDaily: pct,
      };
    }
    if (pct >= lowPct) {
      return {
        key,
        label,
        valueLabel: valStr,
        level: 'kuning',
        statusWord: 'Perlu Dikurangi',
        explanation: `${valStr} per porsi (${pct}% batas harian ${profile.shortLabel}). Boleh dinikmati sesekali atau kurangi sedikit takarannya.`,
        pctDaily: pct,
      };
    }
    return {
      key,
      label,
      valueLabel: valStr,
      level: 'hijau',
      statusWord: 'Aman',
      explanation: `${valStr} per porsi (${pct}% batas harian ${profile.shortLabel}). Aman dan ramah untuk konsumsi sehari-hari.`,
      pctDaily: pct,
    };
  };

  return [
    buildOne(
      'sugar',
      'Gula',
      'g',
      profile.gglMax.sugar,
      20,
      35,
      'Coba kurangi gula pasir atau ganti sebagian dengan manis alami buah seperti pisang/labu.'
    ),
    buildOne(
      'sodium',
      'Garam (Natrium)',
      'mg',
      profile.gglMax.sodium,
      20,
      35,
      'Coba kurangi garam, kecap asin, atau kaldu bubuk; perkuat rasa gurih dengan bawang & rempah.'
    ),
    buildOne(
      'fat',
      'Lemak',
      'g',
      profile.gglMax.fat,
      25,
      40,
      'Coba ubah cara masak menjadi kukus, rebus, atau panggang agar minyak lebih sedikit.'
    ),
  ];
}

export function evaluatePotentialClaims(
  per100g: Record<AllNutrientFieldKey, number | null>,
  profile: ConsumerProfile
): string[] {
  const claims: string[] = [];
  const p = per100g.protein;
  if (p !== null && p >= profile.akg.protein * 0.2) claims.push('Potensi Tinggi Protein');
  else if (p !== null && p >= profile.akg.protein * 0.1) claims.push('Potensi Sumber Protein');

  const fib = per100g.fiber;
  if (fib !== null && fib >= 6) claims.push('Potensi Tinggi Serat');
  else if (fib !== null && fib >= 3) claims.push('Potensi Sumber Serat');

  const fe = per100g.iron;
  if (fe !== null && fe >= profile.akg.iron * 0.15) claims.push('Potensi Sumber Zat Besi');

  const ca = per100g.calcium;
  if (ca !== null && ca >= profile.akg.calcium * 0.15) claims.push('Potensi Sumber Kalsium');

  const na = per100g.sodium;
  if (na !== null && na <= 120) claims.push('Potensi Rendah Natrium');

  const sug = per100g.sugar;
  if (sug !== null && sug <= 5) claims.push('Potensi Rendah Gula');

  return claims;
}

export function formatIngredientAmount(
  grams: number,
  ing: Ingredient | undefined,
  unitMode: UnitDisplayMode
): string {
  const cleanG = Math.max(0, Number(grams) || 0);
  if (unitMode === 'urt' && ing && ing.urtRatio > 0) {
    const qty = cleanG / ing.urtRatio;
    const rounded = qty < 1 ? Math.round(qty * 4) / 4 : Math.round(qty * 2) / 2;
    const displayQty = rounded <= 0 ? '¼' : Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1).replace('.', ',');
    return `${displayQty} ${ing.urtUnit}`;
  }
  if (ing?.isLiquid) {
    const ml = cleanG / (ing.densityGPerMl || 1);
    if (ml >= 1000) return `${(ml / 1000).toFixed(2).replace('.', ',')} L`;
    return `${Math.round(ml)} ml`;
  }
  if (cleanG >= 1000) return `${(cleanG / 1000).toFixed(2).replace('.', ',')} kg`;
  if (cleanG < 10 && cleanG > 0) return `${cleanG.toFixed(1).replace('.', ',')} g`;
  return `${Math.round(cleanG)} g`;
}

export interface ShoppingLineItem {
  ingredientId: string;
  name: string;
  category: string;
  bddPercent: number;
  netGrams: number;
  grossGrams: number;
  effectivePricePerKg: number;
  retailCost: number;
  coopCost: number;
  ingredient?: Ingredient;
}

export function calculateRecipeShoppingList(
  recipe: Recipe,
  portions: number,
  consumerGroup: ConsumerGroupId,
  ingredientMap: Map<string, Ingredient>,
  priceOverrides: Record<string, number>
): {
  items: ShoppingLineItem[];
  totalNetGrams: number;
  totalGrossGrams: number;
  totalRetailCost: number;
  totalCoopCost: number;
} {
  const profile = CONSUMER_PROFILES[consumerGroup] || CONSUMER_PROFILES.anak_4_9;
  const safePortions = Math.max(1, Math.round(portions || 1));

  const items: ShoppingLineItem[] = recipe.ingredients
    .filter((i) => i.gramsPerPortion > 0)
    .map((item) => {
      const ing = ingredientMap.get(item.id);
      const netGrams = item.gramsPerPortion * profile.scale * safePortions;
      const bddPercent = ing?.bddPercent ?? 100;
      const grossGrams = computeGrossGramsFromBDD(netGrams, bddPercent);
      const effectivePricePerKg = priceOverrides[item.id] ?? ing?.pricePerKg ?? 15000;
      const retailCost = (grossGrams / 1000) * effectivePricePerKg;
      const coopCost = retailCost * (ing?.coopDiscount ?? 0.85);

      return {
        ingredientId: item.id,
        name: ing?.name || item.id,
        category: ing?.category || 'lainnya',
        bddPercent,
        netGrams,
        grossGrams,
        effectivePricePerKg,
        retailCost,
        coopCost,
        ingredient: ing,
      };
    });

  return {
    items,
    totalNetGrams: items.reduce((s, i) => s + i.netGrams, 0),
    totalGrossGrams: items.reduce((s, i) => s + i.grossGrams, 0),
    totalRetailCost: items.reduce((s, i) => s + i.retailCost, 0),
    totalCoopCost: items.reduce((s, i) => s + i.coopCost, 0),
  };
}

export function calculateBatchPlanShoppingList(
  plan: BatchPlanItem[],
  recipesById: Map<string, Recipe>,
  ingredientMap: Map<string, Ingredient>,
  priceOverrides: Record<string, number>
): {
  items: ShoppingLineItem[];
  totalPortions: number;
  totalNetGrams: number;
  totalGrossGrams: number;
  totalRetailCost: number;
  totalCoopCost: number;
} {
  const agg = new Map<string, ShoppingLineItem>();
  let totalPortions = 0;

  for (const entry of plan) {
    const recipe = recipesById.get(entry.recipeId);
    if (!recipe || entry.portions <= 0) continue;
    totalPortions += entry.portions;
    const sub = calculateRecipeShoppingList(
      recipe,
      entry.portions,
      entry.consumerGroup,
      ingredientMap,
      priceOverrides
    );
    for (const row of sub.items) {
      const prev = agg.get(row.ingredientId);
      if (prev) {
        prev.netGrams += row.netGrams;
        prev.grossGrams += row.grossGrams;
        prev.retailCost += row.retailCost;
        prev.coopCost += row.coopCost;
      } else {
        agg.set(row.ingredientId, { ...row });
      }
    }
  }

  const items = Array.from(agg.values()).sort((a, b) => b.grossGrams - a.grossGrams);
  return {
    items,
    totalPortions,
    totalNetGrams: items.reduce((s, i) => s + i.netGrams, 0),
    totalGrossGrams: items.reduce((s, i) => s + i.grossGrams, 0),
    totalRetailCost: items.reduce((s, i) => s + i.retailCost, 0),
    totalCoopCost: items.reduce((s, i) => s + i.coopCost, 0),
  };
}

export function calculateHppMetrics(
  ingredientCostTotal: number,
  portions: number,
  hpp: HppSettings
): {
  packagingTotal: number;
  overheadTotal: number;
  totalBatchCost: number;
  hppPerUnit: number;
  recommendedPrice: number;
  profitPerUnit: number;
  totalBatchProfit: number;
} {
  const safePortions = Math.max(1, Math.round(portions || 1));
  const packagingTotal = Math.max(0, hpp.packagingPerUnit) * safePortions;
  const baseDirect =
    Math.max(0, ingredientCostTotal) +
    packagingTotal +
    Math.max(0, hpp.energyAndGasPerBatch) +
    Math.max(0, hpp.laborPerBatch);
  const overheadTotal = baseDirect * (Math.max(0, hpp.overheadPercent) / 100);
  const totalBatchCost = baseDirect + overheadTotal;
  const hppPerUnit = totalBatchCost / safePortions;
  const marginPct = Math.min(90, Math.max(0, hpp.targetMarginPercent));
  const recommendedPrice = Math.ceil((hppPerUnit / (1 - marginPct / 100)) / 100) * 100;
  const profitPerUnit = Math.max(0, recommendedPrice - hppPerUnit);
  const totalBatchProfit = profitPerUnit * safePortions;

  return {
    packagingTotal,
    overheadTotal,
    totalBatchCost,
    hppPerUnit,
    recommendedPrice,
    profitPerUnit,
    totalBatchProfit,
  };
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount || 0).toLocaleString('id-ID')}`;
}
