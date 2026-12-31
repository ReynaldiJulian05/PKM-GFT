import test from 'node:test';
import assert from 'node:assert/strict';
import { CURATED_INGREDIENTS } from '../data/ingredients.ts';
import { CURATED_RECIPES } from '../data/recipes.ts';
import { CONSUMER_PROFILES } from '../data/profiles.ts';
import {
  buildCompositionAndAllergens,
  calculateHppMetrics,
  computeGrossGramsFromBDD,
  computeNutritionDetailed,
  evaluateSodiumStatus,
  evaluateTrafficLightSimple,
  formatBPOMVal,
  nullableNum,
  roundBPOM,
} from './nutritionEngine.ts';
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
import { extractRecipeFromHtml, validatePublicHttpUrl } from '../../server/recipeExtractor.ts';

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
