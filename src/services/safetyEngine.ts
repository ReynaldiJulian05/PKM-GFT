import type {
  ConsumerGroupId,
  Ingredient,
  Recipe,
  SelfTestResult,
} from '../types';
import { CONSUMER_PROFILES } from '../data/profiles';
import {
  NON_HALAL_RULES,
  NUTRIENT_UPPER_LIMITS,
  SAFETY_BLOCKLIST,
  SAFETY_WATCHLIST,
  UL_LABELS,
  type SafetyBlockRule,
  type SafetyWatchRule,
} from '../data/safetyGuard';
import {
  computeCookedNutrientPer100g,
  computeGrossGramsFromBDD,
  computeNutritionDetailed,
  computeVitaminARae,
  formatBPOMVal,
  isValidTkpiCode,
  normalizeTkpiCode,
  nullableNum,
  roundBPOM,
} from './nutritionEngine';
import { getProvincePph } from '../data/nbmPph2024';
import { autoMatchIngredientFuzzy, convertIndoUnitToGrams, parseIndoQuantity } from './unitParser';

export function detectBlocklistMatch(name: string, tkpiCode?: string | null): SafetyBlockRule | null {
  const code = String(tkpiCode || '').trim().toUpperCase();
  const text = String(name || '').trim();
  for (const rule of SAFETY_BLOCKLIST) {
    if (code && rule.codes.includes(code)) return rule;
    if (text && rule.patterns.some((re) => re.test(text))) return rule;
  }
  return null;
}

export function detectNonHalalMatch(name: string, tkpiCode?: string | null): boolean {
  const code = String(tkpiCode || '').trim().toUpperCase();
  if (code && NON_HALAL_RULES.codes.has(code)) return true;
  const text = String(name || '').trim();
  return NON_HALAL_RULES.patterns.some((re) => re.test(text));
}

export function detectWatchlistMatches(name: string, tkpiCode?: string | null): SafetyWatchRule[] {
  const code = String(tkpiCode || '').trim().toUpperCase();
  const text = String(name || '').trim();
  const matched: SafetyWatchRule[] = [];
  for (const rule of SAFETY_WATCHLIST) {
    if (rule.excludePatterns && rule.excludePatterns.some((re) => re.test(text))) continue;
    const hitCode = Boolean(code && rule.codes.includes(code));
    const hitPattern = Boolean(text && rule.patterns.some((re) => re.test(text)));
    if (hitCode || hitPattern) matched.push(rule);
  }
  return matched;
}

export interface IngredientValidationResult {
  valid: boolean;
  blocked: boolean;
  errors: string[];
  warnings: string[];
}

export function validateIngredientRecord(record: Partial<Ingredient>): IngredientValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const name = String(record.name || '').trim();
  const code = normalizeTkpiCode(record.tkpiCode) || '';

  // 0. Validate TKPI code format (3-digit TKPI 2020 PDF & 4-digit panganku.org portal)
  if (code && !isValidTkpiCode(code)) {
    warnings.push(
      `Format kode TKPI "${code}" tidak standar (gunakan 3 digit seperti AP025/ER073 atau 4 digit panganku.org seperti AP0272/GP0053).`
    );
  }

  // 1. Red Blocklist check
  const bl = detectBlocklistMatch(name, code);
  if (bl) {
    errors.push(`DIBLOKIR SAFETY_GUARD [${bl.title}]: ${bl.reason}`);
    return { valid: false, blocked: true, errors, warnings };
  }

  // 2. QR001 / QR0001 TKPI 2020 printed typo guard (hal. 136: Energi 0.1 / Lemak 17)
  const n = record.nutrientsPer100g || {};
  const energy = nullableNum(n.energy);
  const fat = nullableNum(n.fat);
  const protein = nullableNum(n.protein);
  const carbs = nullableNum(n.carbs);
  const fiber = nullableNum(n.fiber);
  const water = nullableNum(n.water);
  const ash = nullableNum(n.ash);

  if (
    (code === 'QR001' || code === 'QR0001' || /air\s+kelapa\s+muda/i.test(name)) &&
    energy !== null &&
    fat !== null &&
    energy < 2 &&
    fat >= 10
  ) {
    errors.push(
      'DIBLOKIR Anti-Typo QR001 (TKPI 2020 hal. 136): nilai Energi 0,1 kkal / Lemak 17 g adalah kesalahan cetak buku PDF. Verifikasi ulang di panganku.org.'
    );
    return { valid: false, blocked: true, errors, warnings };
  }

  // 3. BDD 1-100% check
  if (record.bddPercent !== undefined) {
    const bdd = Number(record.bddPercent);
    if (!Number.isFinite(bdd) || bdd < 1 || bdd > 100) {
      errors.push('Nilai BDD (%) harus berada di antara 1% hingga 100%.');
    }
  }

  // 4. Proximate sum <= 105 g / 100 g anti-OCR math guard
  const proxSum = (water ?? 0) + (ash ?? 0) + (protein ?? 0) + (fat ?? 0) + (carbs ?? 0);
  if (proxSum > 105) {
    errors.push(
      `Anomali OCR proksimat: total air + abu + protein + lemak + karbohidrat = ${proxSum.toFixed(1)} g (> 105 g/100 g).`
    );
  }

  // 5. Atwater energy check with high-fiber correction
  if (energy !== null && (protein !== null || fat !== null || carbs !== null)) {
    const availCarbs = Math.max(0, (carbs ?? 0) - (fiber ?? 0));
    const expectedStandard = (protein ?? 0) * 4 + (fat ?? 0) * 9 + (carbs ?? 0) * 4;
    const expectedHighFiber = (protein ?? 0) * 4 + (fat ?? 0) * 9 + availCarbs * 4 + (fiber ?? 0) * 2;
    const minExpected = Math.min(expectedStandard, expectedHighFiber) * 0.72 - 15;
    const maxExpected = Math.max(expectedStandard, expectedHighFiber) * 1.28 + 15;
    if (expectedStandard > 20 && (energy < minExpected || energy > maxExpected)) {
      warnings.push(
        `Periksa angka energi (${energy} kkal vs estimasi Atwater ~${Math.round(expectedHighFiber)}–${Math.round(expectedStandard)} kkal).`
      );
    }
  }

  return {
    valid: errors.length === 0,
    blocked: false,
    errors,
    warnings,
  };
}

export interface SafetyAuditResult {
  status: 'pass' | 'caution' | 'blocked';
  blockedItems: Array<{ ingredientName: string; rule: SafetyBlockRule }>;
  nonHalalItems: string[];
  watchlistAlerts: Array<{ ingredientName: string; rule: SafetyWatchRule }>;
  childAgeWarnings: string[];
  ulWarnings: Array<{
    key: 'retinolMcg' | 'iron' | 'zinc' | 'calcium';
    label: string;
    value: number;
    limit: number;
    unit: string;
    pct: number;
    advice: string;
  }>;
  betaCaroteneReassurance: string | null;
}

export function evaluateRecipeSafety(
  recipe: Recipe,
  ingredientMap: Map<string, Ingredient>,
  consumerGroup: ConsumerGroupId,
  halalFilterEnabled: boolean
): SafetyAuditResult {
  const blockedItems: SafetyAuditResult['blockedItems'] = [];
  const nonHalalItems: string[] = [];
  const watchlistAlerts: SafetyAuditResult['watchlistAlerts'] = [];
  const childAgeWarnings: string[] = [];

  for (const item of recipe.ingredients) {
    const ing = ingredientMap.get(item.id);
    const name = ing?.name || item.id;
    const code = ing?.tkpiCode || null;

    const bl = detectBlocklistMatch(name, code);
    if (bl) blockedItems.push({ ingredientName: name, rule: bl });

    if (halalFilterEnabled && (ing?.halalStatus === 'non_halal' || detectNonHalalMatch(name, code))) {
      nonHalalItems.push(name);
    }

    const wls = detectWatchlistMatches(name, code);
    for (const wl of wls) {
      watchlistAlerts.push({ ingredientName: name, rule: wl });
    }

    // Balita 1-3 specific safety checks (choking / spicy / skewers)
    if (consumerGroup === 'anak_1_3') {
      if (/kacang\s+tanah|kemiri/i.test(name) && !/halus|tepung|selai/i.test(recipe.name)) {
        childAgeWarnings.push(
          `Risiko tersedak Balita 1–3 thn: haluskan "${name}" sepenuhnya, jangan diberikan utuh.`
        );
      }
      if (/cabai|sambal|merica|lada/i.test(name) && item.gramsPerPortion >= 1) {
        childAgeWarnings.push(
          `Rasa pedas Balita 1–3 thn: kurangi atau hilangkan "${name}" agar ramah lambung balita.`
        );
      }
    }
  }

  if (consumerGroup === 'anak_1_3' && /sempol|sate|tusuk|cilok/i.test(recipe.name)) {
    childAgeWarnings.push(
      'Keamanan Balita 1–3 thn: sajikan tanpa tusuk sate/lidi dan potong kecil seukuran gigitan (<1 cm) untuk mencegah tersedak.'
    );
  }

  // Evaluate UL — STRICT separation: Vitamin A UL evaluates ONLY preformed retinolMcg, NEVER plant betaCaroteneMcg!
  const detailed = computeNutritionDetailed(recipe, ingredientMap, consumerGroup);
  const ulLimits = NUTRIENT_UPPER_LIMITS[consumerGroup] || NUTRIENT_UPPER_LIMITS.anak_4_9;
  const ulWarnings: SafetyAuditResult['ulWarnings'] = [];

  const checkKeys: Array<'retinolMcg' | 'iron' | 'zinc' | 'calcium'> = [
    'retinolMcg',
    'iron',
    'zinc',
    'calcium',
  ];

  for (const k of checkKeys) {
    const val = detailed.perPortion[k];
    const limit = ulLimits[k];
    if (val !== null && Number.isFinite(val) && val >= limit * 0.75) {
      const meta = UL_LABELS[k];
      ulWarnings.push({
        key: k,
        label: meta.name,
        value: Math.round(val * 10) / 10,
        limit,
        unit: meta.unit,
        pct: Math.round((val / limit) * 100),
        advice: meta.advice,
      });
    }
  }

  const betaVal = detailed.perPortion.betaCaroteneMcg ?? 0;
  const retVal = detailed.perPortion.retinolMcg ?? 0;
  const betaCaroteneReassurance =
    betaVal > 1500 && retVal < ulLimits.retinolMcg * 0.5
      ? `Beta-karoten nabati tinggi (${Math.round(betaVal)} mcg) aman dan TIDAK memicu batas toksisitas UL Vitamin A (UL hanya menghitung Retinol hewani: ${Math.round(retVal)} mcg / batas ${ulLimits.retinolMcg} mcg).`
      : null;

  const hasBlocker = blockedItems.length > 0 || nonHalalItems.length > 0;
  const hasCaution =
    watchlistAlerts.some((w) => w.rule.severity !== 'info') ||
    childAgeWarnings.length > 0 ||
    ulWarnings.length > 0;

  return {
    status: hasBlocker ? 'blocked' : hasCaution ? 'caution' : 'pass',
    blockedItems,
    nonHalalItems,
    watchlistAlerts,
    childAgeWarnings,
    ulWarnings,
    betaCaroteneReassurance,
  };
}

/**
 * Automated System Self-Test Suite for Settings -> "Uji Mandiri Sistem (Self-Test)"
 */
export function runSystemSelfTests(
  ingredients: Ingredient[],
  recipes: Recipe[]
): SelfTestResult[] {
  const ingMap = new Map(ingredients.map((i) => [i.id, i]));
  const results: SelfTestResult[] = [];

  // 1. BPOM Rounding (PerBPOM No. 10/2026)
  const rEnergy = roundBPOM(143, 'energy');
  const rEnergyLow = roundBPOM(3.2, 'energy');
  const rSodium = roundBPOM(144, 'sodium');
  const rFat = roundBPOM(2.3, 'fat');
  const rSugarZero = roundBPOM(0.3, 'sugar');
  const test1Pass = rEnergy === 140 && rEnergyLow === 0 && rSodium === 140 && rFat === 2.5 && rSugarZero === 0;
  results.push({
    id: 'bpom-rounding',
    name: 'Pembulatan Resmi Label ING (PerBPOM No. 10/2026)',
    passed: test1Pass,
    detail: `Energi 143→${rEnergy}, Energi 3,2→${rEnergyLow}, Natrium 144→${rSodium}, Lemak 2,3→${rFat}, Gula 0,3→${rSugarZero}`,
  });

  // 2. Strict 0 vs null (t.d.*) separation
  const nullParsed = nullableNum('t.d.');
  const dashParsed = nullableNum('-');
  const zeroParsed = nullableNum(0);
  const formattedNull = formatBPOMVal(null, 'vitD');
  const formattedZero = formatBPOMVal(0, 'sugar');
  const test2Pass =
    nullParsed === null &&
    dashParsed === null &&
    zeroParsed === 0 &&
    formattedNull === 't.d.*' &&
    formattedZero === '0 g';
  results.push({
    id: 'zero-vs-null',
    name: 'Pemisahan Ketat 0 vs null / t.d.* (TKPI Bab 2.10)',
    passed: test2Pass,
    detail: `"t.d."→${String(nullParsed)} ("${formattedNull}"), 0→${String(zeroParsed)} ("${formattedZero}")`,
  });

  // 3. Red Blocklist & QR001 Typo Blocker
  const blBongkrek = validateIngredientRecord({ name: 'Tempe Bongkrek', tkpiCode: 'CP070', bddPercent: 100 });
  const blBuntal = validateIngredientRecord({ name: 'Ikan Buntal Segar', tkpiCode: 'GR036', bddPercent: 80 });
  const qrTypo = validateIngredientRecord({
    name: 'Air Kelapa Muda',
    tkpiCode: 'QR001',
    bddPercent: 100,
    nutrientsPer100g: { energy: 0.1, fat: 17 },
  });
  const test3Pass = blBongkrek.blocked && blBuntal.blocked && qrTypo.blocked;
  results.push({
    id: 'blocklist-qr001',
    name: 'Pemblokiran Blocklist Merah & Anomali Cetak QR001',
    passed: test3Pass,
    detail: `CP070 Bongkrek=${blBongkrek.blocked ? 'Diblokir' : 'Lolos'}, GR036 Buntal=${blBuntal.blocked ? 'Diblokir' : 'Lolos'}, QR001 Typo=${qrTypo.blocked ? 'Diblokir' : 'Lolos'}`,
  });

  // 4. Retinol Preformed vs Plant Beta-Carotene on Vitamin A UL
  const plantRecipe: Recipe = {
    id: 'test-plant-vit-a',
    name: 'Tes Beta-Karoten Nabati',
    shortName: 'Tes Nabati',
    category: 'Tes',
    tagline: '',
    description: '',
    prepTimeMin: 5,
    cookTimeMin: 10,
    cookingMethod: 'kukus',
    yieldFactor: 0.9,
    defaultPortions: 1,
    servingLabel: '1 Porsi',
    servingDesc: '',
    ingredients: [
      { id: 'ubi-jalar-oranye', gramsPerPortion: 200 },
      { id: 'wortel', gramsPerPortion: 150 },
    ],
    steps: [],
  };
  const plantSafety = evaluateRecipeSafety(plantRecipe, ingMap, 'anak_1_3', true);
  const liverRecipe: Recipe = {
    ...plantRecipe,
    id: 'test-liver-retinol',
    name: 'Tes Retinol Hati Ayam',
    ingredients: [{ id: 'hati-ayam', gramsPerPortion: 100 }],
  };
  const liverSafety = evaluateRecipeSafety(liverRecipe, ingMap, 'anak_1_3', true);
  const plantHasVitAUl = plantSafety.ulWarnings.some((w) => w.key === 'retinolMcg');
  const liverHasVitAUl = liverSafety.ulWarnings.some((w) => w.key === 'retinolMcg');
  const test4Pass = !plantHasVitAUl && liverHasVitAUl;
  results.push({
    id: 'retinol-vs-betacarotene',
    name: 'Pemisahan Retinol Hewani vs Beta-Karoten Nabati pada UL Vit. A',
    passed: test4Pass,
    detail: `Ubi Oranye + Wortel UL=${plantHasVitAUl ? 'Salah Picu' : 'Aman (Nabati)'} | Hati Ayam 100 g UL=${liverHasVitAUl ? 'Terdeteksi Benar' : 'Terlewat'}`,
  });

  // 5. BDD Gross Market Weight Formula
  const grossKembung = computeGrossGramsFromBDD(100, 80); // 125 g
  const grossSingkong = computeGrossGramsFromBDD(150, 75); // 200 g
  const test5Pass = Math.abs(grossKembung - 125) < 0.01 && Math.abs(grossSingkong - 200) < 0.01;
  results.push({
    id: 'bdd-gross',
    name: 'Rumus Berat Kotor Belanja Pasar (BDD TKPI Bab 2.7)',
    passed: test5Pass,
    detail: `100 g bersih (BDD 80%) → ${grossKembung} g kotor | 150 g bersih (BDD 75%) → ${grossSingkong} g kotor`,
  });

  // 6. Indonesian Culinary Unit Parser & High-Sodium Ingredient Separation
  const qtyFrac = parseIndoQuantity('1 1/2');
  const qtyUni = parseIndoQuantity('½');
  const gramsSdm = convertIndoUnitToGrams(2, 'sdm', 'kecap manis');
  const matchManis = autoMatchIngredientFuzzy('kecap manis', ingredients);
  const matchAsin = autoMatchIngredientFuzzy('kecap asin', ingredients);
  const matchTeriAsin = autoMatchIngredientFuzzy('ikan teri asin', ingredients);
  const matchTeriTawar = autoMatchIngredientFuzzy('ikan teri tawar', ingredients);
  const test6Pass =
    qtyFrac === 1.5 &&
    qtyUni === 0.5 &&
    gramsSdm > 20 &&
    matchManis?.id === 'kecap-manis' &&
    matchAsin?.id === 'kecap-asin' &&
    matchTeriAsin?.id === 'ikan-teri-asin' &&
    matchTeriTawar?.id === 'ikan-teri-tawar';
  results.push({
    id: 'indo-units-sodium-sep',
    name: 'Parser Satuan Indonesia & Pemisahan Bahan Tinggi Natrium',
    passed: test6Pass,
    detail: `"1 1/2"=${qtyFrac}, "½"=${qtyUni}, kecap manis→${matchManis?.id}, kecap asin→${matchAsin?.id}, teri asin→${matchTeriAsin?.id}`,
  });

  // 7. Regional Synonyms & Curated Catalog Completeness (130+ ingredients, 12+ recipes)
  const synBrambang = autoMatchIngredientFuzzy('brambang', ingredients);
  const synWaluh = autoMatchIngredientFuzzy('waluh', ingredients);
  const synAci = autoMatchIngredientFuzzy('aci', ingredients);
  const synAti = autoMatchIngredientFuzzy('ati ayam', ingredients);
  const test7Pass =
    ingredients.length >= 130 &&
    recipes.length >= 12 &&
    synBrambang?.id === 'bawang-merah' &&
    synWaluh?.id === 'labu-kuning' &&
    synAci?.id === 'tepung-tapioka' &&
    synAti?.id === 'hati-ayam' &&
    Boolean(CONSUMER_PROFILES.anak_1_3) &&
    Boolean(CONSUMER_PROFILES.umum);
  results.push({
    id: 'regional-synonyms-catalog',
    name: 'Katalog TKPI 130+ Bahan, 12 Resep & Sinonim Daerah',
    passed: test7Pass,
    detail: `${ingredients.length} bahan & ${recipes.length} resep • brambang→${synBrambang?.name}, waluh→${synWaluh?.name}, aci→${synAci?.name}`,
  });

  // 8. TKPI 3/4-Digit Code, Vitamin A RAE, Cooked Yield Formula & NBM 2024 PPH Lookup
  const code3Ok = isValidTkpiCode('AP025') && isValidTkpiCode('ER073');
  const code4Ok = isValidTkpiCode('AP0272') && isValidTkpiCode('GP0053');
  const raeTest = computeVitaminARae({ retinolMcg: 100, betaCaroteneMcg: 1200, otherProvitaminACarotenoidsMcg: 240 }); // 100 + 100 + 10 = 210
  const cookedTest = computeCookedNutrientPer100g(100, 0.8, 0.8); // 100 * (1/0.8) * 0.8 = 100
  const banten = getProvincePph('banten');
  const ntt = getProvincePph('nusa_tenggara_timur');
  const test8Pass =
    code3Ok &&
    code4Ok &&
    raeTest === 210 &&
    cookedTest !== null &&
    Math.abs(cookedTest - 100) < 0.01 &&
    banten.pphScore2023 === 92.99 &&
    ntt.pphScore2023 === 73.7;
  results.push({
    id: 'tkpi-rae-nbm-pph',
    name: 'Standar TKPI panganku.org (3/4-Digit, RAE) & NBM PPH 2024',
    passed: test8Pass,
    detail: `AP025/AP0272 valid • Vit A RAE=${raeTest} mcg • Banten PPH ${banten.pphScore2023}, NTT PPH ${ntt.pphScore2023}`,
  });

  return results;
}
