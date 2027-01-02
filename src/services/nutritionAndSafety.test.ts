import test from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_INGREDIENTS } from '../data/ingredients.ts';
import { CURATED_RECIPES } from '../data/recipes.ts';
import { CONSUMER_PROFILES } from '../data/profiles.ts';
import {
  buildCompositionAndAllergens,
  calculateHppMetrics,
  computeCookedNutrientPer100g,
  computeGrossGramsFromBDD,
  computeNutritionDetailed,
  computeVitaminARae,
  evaluateSodiumStatus,
  evaluateTrafficLightSimple,
  formatBPOMVal,
  isValidTkpiCode,
  normalizeTkpiCode,
  nullableNum,
  roundBPOM,
} from './nutritionEngine.ts';
import {
  NBM_NATIONAL_2024,
  PPH_GROUPS,
  PROVINCE_PPH_2023,
  evaluateRecipePphDiversity,
  getProvincePph,
  mapIngredientToPphGroup,
} from '../data/nbmPph2024.ts';
import {
  detectBlocklistMatch,
  evaluateRecipeSafety,
  runSystemSelfTests,
  validateIngredientRecord,
} from './safetyEngine.ts';
import {
  autoMatchIngredientFuzzy,
  convertIndoUnitToGrams,
  parseBpomQuery,
  parseCekBpomPastedText,
  parseIndoQuantity,
  parseRawRecipeText,
} from './unitParser.ts';
import { buildHealthierLocalRecipe } from './healthierReformulator.ts';
import {
  MICRONUTRIENT_LABEL_NAMES,
  buildFormattedCompositionItems,
  buildLinearLabelText,
  cleanBpomCompositionName,
  computeEnergyFromFatKcal,
  computeNutriLevelPreview,
  createDefaultPackagingMeta,
  escapeXml,
  estimateLabelDimensionsMm,
  generateBpomLabelSvg,
  getEffectiveNetWeight,
} from './bpomLabelGenerator.ts';
import { extractRecipeFromHtml, validatePublicHttpUrl } from '../../server/recipeExtractor.ts';
import {
  isAllowedImageMime,
  resolveAiConfig,
  validateCustomAiBaseUrl,
} from '../../server/aiProvider.ts';
import {
  parseNutritionLabelOcrText,
  parseRecipeFromOcrText,
} from './localOcr.ts';
import {
  extractRecipeFromWpHtml,
  parseTheMealDbMeal,
  rankAndDedupeRecipes,
} from '../../server/freeRecipeSearch.ts';

test('Curated catalog exceeds 130+ TKPI ingredients and 12 curated recipes', () => {
  assert.ok(CURATED_INGREDIENTS.length >= 130, `Expected >= 130 ingredients, got ${CURATED_INGREDIENTS.length}`);
  assert.equal(CURATED_RECIPES.length, 12);
});

test('Self-test suite passes 100%', () => {
  const results = runSystemSelfTests(CURATED_INGREDIENTS, CURATED_RECIPES);
  assert.ok(results.length >= 6);
  for (const r of results) {
    assert.equal(r.passed, true, `Self-test failed: ${r.name} -> ${r.detail}`);
  }
});

test('PerBPOM No. 10/2026 rounding & strict 0 vs null (t.d.*) handling', () => {
  assert.equal(roundBPOM(4.2, 'energy'), 0);
  assert.equal(roundBPOM(37, 'energy'), 35);
  assert.equal(roundBPOM(146, 'energy'), 150);
  assert.equal(roundBPOM(0.4, 'fat'), 0);
  assert.equal(roundBPOM(2.3, 'fat'), 2.5);
  assert.equal(roundBPOM(144, 'sodium'), 140);
  assert.equal(roundBPOM(4, 'sodium'), 0);
  assert.equal(roundBPOM(null, 'vitD'), null);
  assert.equal(formatBPOMVal(null, 'vitD'), 't.d.*');
  assert.equal(formatBPOMVal(0, 'sugar'), '0 g');
  assert.equal(nullableNum('t.d.'), null);
  assert.equal(nullableNum('-'), null);
  assert.equal(nullableNum('tr'), 0);
  assert.equal(nullableNum(0), 0);
});

test('SAFETY_GUARD v1.2 blocks Red Blocklist, QR001 typo, and proximate > 105 g', () => {
  assert.ok(detectBlocklistMatch('Tempe Bongkrek', 'CP070'));
  assert.ok(detectBlocklistMatch('Ikan Buntal', 'GR036'));
  assert.ok(detectBlocklistMatch('Telur Penyu', 'HR010'));
  assert.ok(detectBlocklistMatch('Daging Anjing RW', 'FP063'));

  const qrTypo = validateIngredientRecord({
    name: 'Air Kelapa Muda',
    tkpiCode: 'QR001',
    bddPercent: 100,
    nutrientsPer100g: { energy: 0.1, fat: 17 },
  });
  assert.equal(qrTypo.blocked, true);

  const ocrOverflow = validateIngredientRecord({
    name: 'Tepung Salah OCR',
    bddPercent: 100,
    nutrientsPer100g: { water: 12, protein: 90, carbs: 77, fat: 1, ash: 1 },
  });
  assert.equal(ocrOverflow.valid, false);
});

test('Vitamin A UL strictly separates Preformed Retinol from Plant Beta-Carotene', () => {
  const ingMap = new Map(CURATED_INGREDIENTS.map((i) => [i.id, i]));
  const base = CURATED_RECIPES[0];

  const plantSafety = evaluateRecipeSafety(
    { ...base, id: 'plant-only', ingredients: [{ id: 'ubi-jalar-oranye', gramsPerPortion: 200 }, { id: 'wortel', gramsPerPortion: 150 }] },
    ingMap,
    'anak_1_3',
    true
  );
  assert.equal(plantSafety.ulWarnings.some((w) => w.key === 'retinolMcg'), false);
  assert.ok(plantSafety.betaCaroteneReassurance);

  const liverSafety = evaluateRecipeSafety(
    { ...base, id: 'liver-high', ingredients: [{ id: 'hati-ayam', gramsPerPortion: 100 }] },
    ingMap,
    'anak_1_3',
    true
  );
  assert.equal(liverSafety.ulWarnings.some((w) => w.key === 'retinolMcg'), true);
});

test('BDD Gross Market Weight, Composition Allergen Order, Traffic-Light & HPP', () => {
  assert.equal(computeGrossGramsFromBDD(100, 80), 125);
  assert.equal(computeGrossGramsFromBDD(100, 100), 100);

  const ingMap = new Map(CURATED_INGREDIENTS.map((i) => [i.id, i]));
  const cilok = CURATED_RECIPES[0];
  const nut = computeNutritionDetailed(cilok, ingMap, 'anak_4_9');
  assert.ok((nut.perPortion.protein ?? 0) > 5);

  const comp = buildCompositionAndAllergens(cilok, ingMap);
  assert.ok(comp.compositionItems.length > 0);
  assert.ok(comp.compositionItems[0].grams >= comp.compositionItems[comp.compositionItems.length - 1].grams);
  assert.ok(comp.allergens.includes('Ikan'));

  const sodiumEval = evaluateSodiumStatus(nut.perPortion.sodium, CONSUMER_PROFILES.anak_4_9);
  assert.equal(sodiumEval.cdrrLimit, 1500);

  const traffic = evaluateTrafficLightSimple(nut.perPortion, CONSUMER_PROFILES.anak_4_9);
  assert.equal(traffic.length, 3);
  assert.ok(traffic.every((t) => t.statusWord.length > 0 && t.explanation.length > 10));

  const hpp = calculateHppMetrics(100000, 50, {
    packagingPerUnit: 500,
    energyAndGasPerBatch: 15000,
    laborPerBatch: 50000,
    overheadPercent: 10,
    targetMarginPercent: 30,
    useCoopDiscount: false,
  });
  assert.ok(hpp.hppPerUnit > 0);
  assert.ok(hpp.recommendedPrice > hpp.hppPerUnit);
});

test('Indonesian unit parser, high-sodium separation, and CekBPOM Smart Paste', () => {
  assert.equal(parseIndoQuantity('½'), 0.5);
  assert.equal(parseIndoQuantity('1 1/2'), 1.5);
  assert.equal(convertIndoUnitToGrams(2, 'sdm', 'tepung tapioka'), 20);
  assert.equal(convertIndoUnitToGrams(2, 'butir', 'telur ayam'), 110);

  assert.equal(autoMatchIngredientFuzzy('kecap manis', CURATED_INGREDIENTS)?.id, 'kecap-manis');
  assert.equal(autoMatchIngredientFuzzy('kecap asin', CURATED_INGREDIENTS)?.id, 'kecap-asin');
  assert.equal(autoMatchIngredientFuzzy('teri tawar', CURATED_INGREDIENTS)?.id, 'ikan-teri-tawar');
  assert.equal(autoMatchIngredientFuzzy('teri asin', CURATED_INGREDIENTS)?.id, 'ikan-teri-asin');
  assert.equal(autoMatchIngredientFuzzy('brambang', CURATED_INGREDIENTS)?.id, 'bawang-merah');
  assert.equal(autoMatchIngredientFuzzy('waluh', CURATED_INGREDIENTS)?.id, 'labu-kuning');

  const parsedText = parseRawRecipeText(
    'Tumis Kangkung Tempe\nUntuk 4 porsi\nBahan:\n2 ikat kangkung\n200 g tempe\n1 sdm kecap manis\nCara membuat:\n1. Tumis bumbu hingga harum.',
    CURATED_INGREDIENTS
  );
  assert.equal(parsedText.servings, 4);
  assert.ok(parsedText.parsedIngredients.length >= 3);

  const bpomQ = parseBpomQuery('BPOM RI MD 228809167006');
  assert.equal(bpomQ.kind, 'bpom_reg');
  assert.equal(bpomQ.normalized, 'MD 228809167006');

  const pasted = parseCekBpomPastedText(
    'Nomor Registrasi: MD 228809167006\nNama Produk: Tepung Terigu Segitiga Biru\nMerk: Bogasari\nPendaftar: PT Indofood Sukses Makmur Tbk\nBerlaku s.d.: 2028-05-01'
  );
  assert.equal(pasted.regNumber, 'MD 228809167006');
  assert.equal(pasted.brand, 'Bogasari');
});

test('Healthier reformulator improves sodium/local profile', () => {
  const ingMap = new Map(CURATED_INGREDIENTS.map((i) => [i.id, i]));
  const saltyRecipe = {
    ...CURATED_RECIPES[0],
    cookingMethod: 'goreng' as const,
    ingredients: [
      { id: 'tepung-terigu-sedang-sni', gramsPerPortion: 50 },
      { id: 'ikan-teri-asin', gramsPerPortion: 20 },
      { id: 'kecap-asin', gramsPerPortion: 10 },
      { id: 'garam-beryodium', gramsPerPortion: 2 },
    ],
  };
  const before = computeNutritionDetailed(saltyRecipe, ingMap, 'umum');
  const { recipe: afterRecipe, changes } = buildHealthierLocalRecipe(saltyRecipe, ingMap);
  const after = computeNutritionDetailed(afterRecipe, ingMap, 'umum');
  assert.ok(changes.length >= 3);
  assert.ok((after.perPortion.sodium ?? 99999) < (before.perPortion.sodium ?? 0));
});

test('SSRF validator blocks private/local addresses and JSON-LD extractor parses recipes', () => {
  assert.equal(validatePublicHttpUrl('http://localhost:3000/secret').ok, false);
  assert.equal(validatePublicHttpUrl('http://127.0.0.1/admin').ok, false);
  assert.equal(validatePublicHttpUrl('http://169.254.169.254/latest/meta-data/').ok, false);
  assert.equal(validatePublicHttpUrl('http://192.168.1.1/').ok, false);
  assert.equal(validatePublicHttpUrl('http://10.0.0.5/').ok, false);
  assert.equal(validatePublicHttpUrl('http://172.16.0.1/').ok, false);
  assert.equal(validatePublicHttpUrl('file:///etc/passwd').ok, false);
  assert.equal(validatePublicHttpUrl('https://www.masakapahariini.com/resep/sayur-asem/').ok, true);

  const sampleHtml = `<html><head><script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: 'Sayur Bayam Jagung',
    recipeYield: '4 porsi',
    recipeIngredient: ['2 ikat bayam', '1 buah jagung manis', '1 sdt garam'],
    recipeInstructions: [{ '@type': 'HowToStep', text: 'Rebus air dan jagung.' }],
  })}</script></head><body></body></html>`;
  const extracted = extractRecipeFromHtml(sampleHtml, 'https://example.com/resep');
  assert.equal(extracted?.extractedBy, 'json-ld');
  assert.equal(extracted?.title, 'Sayur Bayam Jagung');
  assert.equal(extracted?.servings, 4);
  assert.equal(extracted?.ingredients.length, 3);
});

test('TKPI Kemenkes RI 3-digit & 4-digit codes, Vitamin A RAE formula, and cooked per-100g conversion', () => {
  // 3-digit TKPI 2020 PDF codes
  assert.equal(isValidTkpiCode('AP025'), true);
  assert.equal(isValidTkpiCode('ER073'), true);
  assert.equal(isValidTkpiCode('MP004'), true);
  // 4-digit panganku.org portal codes
  assert.equal(isValidTkpiCode('AP0272'), true);
  assert.equal(isValidTkpiCode('CR0059'), true);
  assert.equal(isValidTkpiCode('GP0053'), true);
  assert.equal(isValidTkpiCode('FP0011'), true);
  assert.equal(normalizeTkpiCode(' gp-0053 '), 'GP0053');
  // Invalid formats
  assert.equal(isValidTkpiCode('A123'), false);
  assert.equal(isValidTkpiCode('AP12'), false);
  assert.equal(isValidTkpiCode('AP12345'), false);

  // Official TKPI Vitamin A (mcg RAE) = Retinol + (Beta-Karoten / 12) + (Karotenoid Provitamin A lain / 24)
  assert.equal(
    computeVitaminARae({ retinolMcg: 100, betaCaroteneMcg: 1200, otherProvitaminACarotenoidsMcg: 240 }),
    210
  );
  // Derivation using totalCaroteneMcg when otherProvitaminACarotenoidsMcg is omitted
  assert.equal(
    computeVitaminARae({ retinolMcg: 0, betaCaroteneMcg: 600, totalCaroteneMcg: 840 }),
    60
  );
  // Strictly preserves null when all sources are null/missing
  assert.equal(computeVitaminARae({ retinolMcg: null, betaCaroteneMcg: null }), null);

  // Official TKPI cooked per-100g conversion: Raw * (1 / Yield Factor) * Retention Factor
  const cookedVitC = computeCookedNutrientPer100g(100, 0.8, 0.7);
  assert.ok(cookedVitC !== null && Math.abs(cookedVitC - 87.5) < 0.001);
  assert.equal(computeCookedNutrientPer100g(null, 0.85, 0.9), null);

  // 4-digit QR0001 air kelapa muda typo guard in safetyEngine
  const qr4 = validateIngredientRecord({
    name: 'Air Kelapa Muda',
    tkpiCode: 'QR0001',
    bddPercent: 100,
    nutrientsPer100g: { energy: 0.1, fat: 17 },
  });
  assert.equal(qr4.blocked, true);
});

test('9-group PPH mapping, B2SA recipe diversity badge, and NBM 2024 priority reformulator', () => {
  const ingMap = new Map(CURATED_INGREDIENTS.map((i) => [i.id, i]));
  assert.equal(Object.keys(PPH_GROUPS).length, 9);

  // Verify exact sums of official 2024 PPH scores across 9 groups
  const sumAvail = Object.values(PPH_GROUPS).reduce((acc, g) => acc + g.availability2024, 0);
  const sumCons = Object.values(PPH_GROUPS).reduce((acc, g) => acc + g.consumption2024, 0);
  assert.ok(Math.abs(sumAvail - NBM_NATIONAL_2024.pphAvailabilityScore) < 0.02);
  assert.ok(Math.abs(sumCons - NBM_NATIONAL_2024.pphConsumptionScore) < 0.02);

  // Verify category mapping across distinct PPH groups
  const ubi = ingMap.get('ubi-jalar-oranye')!;
  const ikan = ingMap.get('ikan-kembung') ?? CURATED_INGREDIENTS.find((i) => i.category === 'protein_hewani')!;
  const tempe = ingMap.get('tempe-kedelai') ?? CURATED_INGREDIENTS.find((i) => i.id.includes('tempe'))!;
  const kelor = ingMap.get('daun-kelor-segar')!;
  const bayam = ingMap.get('bayam-segar')!;
  assert.equal(mapIngredientToPphGroup(ubi), 'umbi_umbian');
  assert.equal(mapIngredientToPphGroup(ikan), 'pangan_hewani');
  assert.equal(mapIngredientToPphGroup(tempe), 'kacang_kacangan');
  assert.equal(mapIngredientToPphGroup(kelor), 'sayur_buah');
  assert.equal(mapIngredientToPphGroup(bayam), 'sayur_buah');

  // Evaluate B2SA diversity on a multi-group recipe in NTT
  const pphEval = evaluateRecipePphDiversity(CURATED_RECIPES[0], ingMap, 'nusa_tenggara_timur');
  assert.equal(pphEval.province.id, 'nusa_tenggara_timur');
  assert.ok(pphEval.scoredGroups.length >= 2);
  assert.ok(pphEval.parentFriendlySummary.includes('Nusa Tenggara Timur'));

  // NBM 2024 reformulator should prioritize local animal protein, tuber substitution, and local legumes
  const wheatOnlyRecipe = {
    ...CURATED_RECIPES[0],
    ingredients: [
      { id: 'tepung-terigu-sedang-sni', gramsPerPortion: 60 },
      { id: 'garam-beryodium', gramsPerPortion: 1.5 },
    ],
  };
  const { changes } = buildHealthierLocalRecipe(wheatOnlyRecipe, ingMap, 'nusa_tenggara_timur');
  assert.ok(changes.some((c) => c.nbmTag?.includes('Hewani')), 'Should recommend local animal protein');
  assert.ok(changes.some((c) => c.nbmTag?.includes('Umbi')), 'Should substitute wheat flour with local tuber');
  assert.ok(changes.some((c) => c.nbmTag?.includes('Kacang')), 'Should add local legume');
});

test('NBM 2022–2024 34-province PPH lookup matches official Bapanas & BPS figures', () => {
  assert.equal(PROVINCE_PPH_2023.length, 34);
  assert.equal(NBM_NATIONAL_2024.energyAvailabilityKcal, 2847);
  assert.equal(NBM_NATIONAL_2024.proteinAvailabilityG, 74.61);
  assert.equal(NBM_NATIONAL_2024.proteinAnimalG, 23.39);
  assert.equal(NBM_NATIONAL_2024.pphAvailabilityScore, 95.06);
  assert.equal(NBM_NATIONAL_2024.pphConsumptionScore, 93.5);

  const banten = getProvincePph('banten');
  assert.equal(banten.name, 'Banten');
  assert.equal(banten.pphScore2023, 92.99);

  const ntt = getProvincePph('nusa_tenggara_timur');
  assert.equal(ntt.name, 'Nusa Tenggara Timur');
  assert.equal(ntt.pphScore2023, 73.7);
  assert.equal(ntt.tier, 'perlu_penguatan');

  const kalsel = getProvincePph('kalimantan_selatan');
  assert.equal(kalsel.pphScore2023, 70.7);

  const kaltim = getProvincePph('kalimantan_timur');
  assert.equal(kaltim.pphScore2023, 98.11);

  const fallback = getProvincePph('unknown_id');
  assert.equal(fallback.id, 'nasional');
});

test('P0 category, recipe cooking method, salt calibration, and PPH classification fixes', () => {
  const ingMap = new Map(CURATED_INGREDIENTS.map((i) => [i.id, i]));

  // Category fixes for ingredients
  const skm = ingMap.get('susu-kental-manis');
  assert.ok(skm, 'susu-kental-manis should exist');
  assert.equal(skm.category, 'bumbu_tambahan');
  assert.equal(mapIngredientToPphGroup(skm), 'gula');

  const tepungTeri = ingMap.get('tepung-ikan-teri');
  assert.ok(tepungTeri, 'tepung-ikan-teri should exist');
  assert.equal(tepungTeri.category, 'protein_hewani');
  assert.equal(mapIngredientToPphGroup(tepungTeri), 'pangan_hewani');

  const jagung = ingMap.get('jagung-manis');
  assert.ok(jagung, 'jagung-manis should exist');
  assert.equal(jagung.category, 'serealia_umbi');
  assert.equal(mapIngredientToPphGroup(jagung), 'padi_padian');

  // PPH false-positive fixes
  for (const id of ['ikan-teri-nasi-kering', 'ikan-teri-asin']) {
    const ing = ingMap.get(id);
    if (ing) assert.equal(mapIngredientToPphGroup(ing), 'pangan_hewani', `${id} must map to pangan_hewani`);
  }
  const susuKedelai = ingMap.get('susu-kedelai');
  if (susuKedelai) assert.equal(mapIngredientToPphGroup(susuKedelai), 'kacang_kacangan');
  const alpukat = ingMap.get('alpukat');
  if (alpukat) assert.equal(mapIngredientToPphGroup(alpukat), 'sayur_buah');
  const tauge = ingMap.get('tauge-kacang-hijau');
  if (tauge) assert.equal(mapIngredientToPphGroup(tauge), 'sayur_buah');

  // Recipe category & cooking method fixes
  assert.equal(
    CURATED_RECIPES.some((r) => r.category === 'Menu Umum UMKM'),
    false,
    'No curated recipe should remain in Menu Umum UMKM'
  );
  const sempol = CURATED_RECIPES.find((r) => r.id === 'sempol-lele-wortel');
  assert.ok(sempol);
  assert.equal(sempol.cookingMethod, 'panggang');

  // Default first-load recipe (cilok-teri-kelor) should not trigger red sodium alert for anak_4_9
  const cilok = CURATED_RECIPES[0];
  const cilokNut = computeNutritionDetailed(cilok, ingMap, 'anak_4_9');
  const cilokTraffic = evaluateTrafficLightSimple(cilokNut.perPortion, CONSUMER_PROFILES.anak_4_9);
  const sodiumLight = cilokTraffic.find((t) => t.key === 'sodium');
  assert.ok(sodiumLight);
  assert.notEqual(sodiumLight.level, 'merah', 'Default recipe should not show red sodium alert on first load');
});

test('PerBPOM No. 10/2026 label generator: SVG formats, linear <=30 cm2, Energi dari Lemak, Zat Besi & XML safety', () => {
  const ingMap = new Map(CURATED_INGREDIENTS.map((i) => [i.id, i]));
  const recipe = CURATED_RECIPES[0];
  const profile = CONSUMER_PROFILES.anak_4_9;
  const nutrition = computeNutritionDetailed(recipe, ingMap, profile.id);
  const composition = buildCompositionAndAllergens(recipe, ingMap);
  const trafficLight = evaluateTrafficLightSimple(nutrition.perPortion, profile);

  // Full Zat Besi label name (never truncated to "Zat")
  assert.equal(MICRONUTRIENT_LABEL_NAMES.iron, 'Zat Besi');

  // Clean BPOM composition phrasing
  assert.equal(cleanBpomCompositionName('Air Matang / Kaldu Hangat Plain'), 'Air');
  assert.equal(cleanBpomCompositionName('Tepung Tapioka / Aci (Singkong)'), 'Tepung Tapioka');
  const cleaned = buildFormattedCompositionItems(composition, true);
  assert.ok(cleaned.length > 0);

  // Energy from fat rounding
  assert.equal(computeEnergyFromFatKcal(4), 35); // 36 -> nearest 5 = 35
  assert.equal(computeEnergyFromFatKcal(null), null);

  // XML escaping
  assert.equal(escapeXml('UMKM <A&B> "Sehat"'), 'UMKM &lt;A&amp;B&gt; &quot;Sehat&quot;');

  const meta = {
    ...createDefaultPackagingMeta(recipe),
    productTitle: 'Cilok Teri & Kelor <Sehat>',
    servingsPerPackage: 5,
    permitType: 'P-IRT' as const,
    permitNumber: '2063273010123-29',
    halalNumber: 'ID32110001234560126',
    producerName: 'UMKM Dapur Nusantara',
    producerAddress: 'Bandung, Jawa Barat',
    batchCode: 'NL-2601',
    bestBeforeDate: '2027-06-30',
    showNutriLevelPreview: true,
  };

  // Small packaging <= 30 cm2 detection on linear format
  const linearDim = estimateLabelDimensionsMm('linear', meta);
  assert.ok(linearDim.areaCm2 <= 30, `Expected linear label area <= 30 cm2, got ${linearDim.areaCm2}`);
  assert.equal(linearDim.isSmallPackage30Cm2, true);

  assert.ok(getEffectiveNetWeight(nutrition, meta) >= Math.round(nutrition.cookedWeightPerPortion * 5) - 1);
  assert.ok(['A', 'B', 'C', 'D'].includes(computeNutriLevelPreview(nutrition.per100g).grade));

  const linearText = buildLinearLabelText({ recipe, profile, nutrition, composition, trafficLight, meta });
  assert.ok(linearText.includes('5 sajian/kemasan'));
  assert.ok(linearText.includes('P-IRT: 2063273010123-29'));
  assert.ok(linearText.includes('Halal ID: ID32110001234560126'));
  assert.ok(linearText.includes('Energi dari Lemak'));
  assert.ok(linearText.includes('UMKM Dapur Nusantara'));

  // Verify all 7 label formats generate valid, XML-safe SVG documents
  const formats = ['vertical', 'horizontal', 'linear', 'a4_sheet', 'thermal_58', 'thermal_80', 'mudah_card'] as const;
  for (const fmt of formats) {
    const svg = generateBpomLabelSvg({
      recipe,
      profile,
      nutrition,
      composition,
      trafficLight,
      meta: { ...meta, labelFormat: fmt },
    });
    assert.ok(svg.startsWith('<svg '), `Format ${fmt} should start with <svg`);
    assert.ok(svg.endsWith('</svg>'), `Format ${fmt} should end with </svg>`);
    assert.equal(svg.includes('<Sehat>'), false, `Format ${fmt} must escape raw XML angle brackets`);
    if (fmt === 'vertical') {
      assert.ok(svg.includes('INFORMASI NILAI GIZI'));
      assert.ok(svg.includes('Energi dari Lemak'));
      assert.ok(svg.includes('Zat Besi'));
      assert.ok(svg.includes('2063273010123-29'));
    }
  }
});

test('Server-side universal multi-provider AI config resolution & security validation', () => {
  // Rejects placeholder keys
  assert.equal(resolveAiConfig({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' }), null);

  // Auto-detects OpenAI, Anthropic Claude, OpenRouter, Groq
  const openaiCfg = resolveAiConfig({ OPENAI_API_KEY: 'test-openai-token' });
  assert.equal(openaiCfg?.provider, 'openai');
  assert.equal(openaiCfg?.model, 'gpt-4o-mini');

  const claudeCfg = resolveAiConfig({ ANTHROPIC_API_KEY: 'test-claude-token' });
  assert.equal(claudeCfg?.provider, 'anthropic');

  const groqCfg = resolveAiConfig({ GROQ_API_KEY: 'test-groq-token' });
  assert.equal(groqCfg?.provider, 'groq');

  // Explicit AI_PROVIDER override with custom AI_MODEL
  const overrideCfg = resolveAiConfig({
    GEMINI_API_KEY: 'test-gemini-token',
    ANTHROPIC_API_KEY: 'test-claude-token',
    AI_PROVIDER: 'anthropic',
    AI_MODEL: 'claude-sonnet-4-20250514',
  });
  assert.equal(overrideCfg?.provider, 'anthropic');
  assert.equal(overrideCfg?.model, 'claude-sonnet-4-20250514');

  // Custom OpenAI-compatible endpoint strictly requires public HTTPS (blocks HTTP & private IPs)
  assert.equal(validateCustomAiBaseUrl('http://api.deepseek.com/v1').ok, false);
  assert.equal(validateCustomAiBaseUrl('https://127.0.0.1/v1').ok, false);
  assert.equal(validateCustomAiBaseUrl('https://169.254.169.254/latest').ok, false);
  assert.equal(validateCustomAiBaseUrl('https://api.deepseek.com/v1').ok, true);

  const customCfg = resolveAiConfig({
    AI_API_KEY: 'test-custom-token',
    AI_BASE_URL: 'https://api.deepseek.com/v1',
    AI_MODEL: 'deepseek-chat',
  });
  assert.equal(customCfg?.provider, 'custom');
  assert.equal(customCfg?.baseUrl, 'https://api.deepseek.com/v1');

  // Image MIME allowlist blocks non-image or SVG payloads
  assert.equal(isAllowedImageMime('image/jpeg'), 'image/jpeg');
  assert.equal(isAllowedImageMime('image/png'), 'image/png');
  assert.equal(isAllowedImageMime('image/svg+xml'), null);
  assert.equal(isAllowedImageMime('text/html'), null);
});

test('Offline local OCR parsers extract BPOM nutrition labels (strict 0 vs null) and recipe photos', () => {
  const sampleLabel = `
    Sari Kacang Hijau Nusantara
    BPOM RI MD 266610012345
    INFORMASI NILAI GIZI
    Takaran Saji 250 ml (250 g)
    Energi Total 120 kkal
    Lemak Total 1,5 g
    Lemak Jenuh 0 g
    Protein 4 g
    Karbohidrat Total 22 g
    Serat Pangan 2 g
    Gula 0 g
    Garam (Natrium) 45 mg
    Komposisi: Air, Kacang Hijau (18%), Daun Pandan, Garam.
  `;
  const parsedLabel = parseNutritionLabelOcrText(sampleLabel);
  assert.equal(parsedLabel.bpomNumber, 'MD 266610012345');
  assert.equal(parsedLabel.servingSizeG, 250);
  assert.equal(parsedLabel.nutrientsPerServing.energy, 120);
  assert.equal(parsedLabel.nutrientsPerServing.fat, 1.5);
  assert.equal(parsedLabel.nutrientsPerServing.satFat, 0);
  assert.equal(parsedLabel.nutrientsPerServing.protein, 4);
  assert.equal(parsedLabel.nutrientsPerServing.carbs, 22);
  assert.equal(parsedLabel.nutrientsPerServing.fiber, 2);
  assert.equal(parsedLabel.nutrientsPerServing.sugar, 0);
  assert.equal(parsedLabel.nutrientsPerServing.sodium, 45);
  // Absent micronutrients stay strictly null (never fabricated as 0)
  assert.equal(parsedLabel.nutrientsPerServing.calcium, null);
  assert.equal(parsedLabel.nutrientsPerServing.iron, null);
  assert.ok(parsedLabel.composition?.includes('Kacang Hijau'));

  const sampleRecipeOcr = `
    Sup Ikan Patin Kuah Kuning
    Untuk 4 porsi
    Bahan:
    - 400 g ikan patin segar
    - 2 batang serai memarkan
    - 1 sdt garam beryodium
    Cara Membuat:
    1. Rebus air bersama bumbu halus dan serai hingga mendidih.
    2. Masukkan ikan patin, masak 12 menit hingga matang.
  `;
  const parsedRecipe = parseRecipeFromOcrText(sampleRecipeOcr);
  assert.equal(parsedRecipe.title, 'Sup Ikan Patin Kuah Kuning');
  assert.equal(parsedRecipe.servings, 4);
  assert.equal(parsedRecipe.ingredients.length, 3);
  assert.equal(parsedRecipe.steps.length, 2);
});

test('Zero-API-key online recipe search parses Indonesian WP recipes, TheMealDB, and ranks by query relevance', () => {
  const wpHtml = `
    <p>Nikmati sayur asem segar untuk keluarga! 6 porsi</p>
    <h3>Bahan Sayur Asem Betawi</h3>
    <ul>
      <li>1/2 buah labu siam</li>
      <li>1/2 buah jagung manis</li>
      <li>1,5 liter air</li>
      <li>1 sdt garam</li>
    </ul>
    <h3>Bahan Bumbu Halus</h3>
    <ul>
      <li>5 siung bawang merah</li>
      <li>2 siung bawang putih</li>
    </ul>
    <h3>Cara Membuat Sayur Asem Betawi</h3>
    <ol>
      <li>Didihkan air lalu masukkan jagung dan bumbu halus.</li>
      <li>Masukkan labu siam dan garam, masak hingga matang.</li>
    </ol>
  `;
  const parsedWp = extractRecipeFromWpHtml(
    wpHtml,
    'Resep Sayur Asem Betawi &#038; Segar',
    'Dapur Kobe',
    'https://www.dapurkobe.co.id/sayur-asem-betawi'
  );
  assert.ok(parsedWp);
  assert.equal(parsedWp.title, 'Sayur Asem Betawi & Segar');
  assert.equal(parsedWp.servings, 6);
  assert.equal(parsedWp.ingredients.length, 6);
  assert.equal(parsedWp.steps.length, 2);

  // Rejects non-recipe narrative blog posts and unsafe URL schemes
  assert.equal(
    extractRecipeFromWpHtml('<p>Tips menyimpan sayur di kulkas.</p>', 'Tips Sayur', 'Blog', 'https://example.com/tips'),
    null
  );
  assert.equal(
    extractRecipeFromWpHtml(wpHtml, 'XSS', 'Blog', 'javascript:alert(1)'),
    null
  );

  // Parses TheMealDB open JSON payload cleanly
  const meal = parseTheMealDbMeal({
    idMeal: '53053',
    strMeal: 'Beef Rendang',
    strCategory: 'Beef',
    strArea: 'Malaysian',
    strIngredient1: 'Beef',
    strMeasure1: '1 lb',
    strIngredient2: 'Coconut Milk',
    strMeasure2: '400 ml',
    strInstructions: '1. Simmer beef with spices.\n2. Reduce coconut milk until tender.',
  });
  assert.ok(meal);
  assert.equal(meal.title, 'Beef Rendang');
  assert.deepEqual(meal.ingredients, ['1 lb Beef', '400 ml Coconut Milk']);
  assert.equal(meal.steps.length, 2);

  // Ranks matching title above unrelated dishes and deduplicates titles
  const ranked = rankAndDedupeRecipes([meal, parsedWp, parsedWp], 'sayur asem', 5);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].title, 'Sayur Asem Betawi & Segar');
});





