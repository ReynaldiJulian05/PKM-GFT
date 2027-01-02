import type { Ingredient, NutrientRecord } from '../types';
import { ALL_NUTRIENT_KEYS, BORROWED_SUPPLEMENT_KEYS, PROXIMATE_EXTRA_KEYS, buildCekBpomUrl } from './profiles';
import migratedRaw from './migratedIngredients.json';

function buildExtraIngredient(
  id: string,
  name: string,
  aliases: string[],
  category: string,
  group: 'utama' | 'bumbu',
  isPackaged: boolean,
  composition: string,
  allergens: string[],
  urtRatio: number,
  urtUnit: string,
  pricePerKg: number,
  bddPercent: number,
  latinName: string,
  englishName: string,
  tkpiGroup: string,
  nutrients: NutrientRecord,
  isLiquid = false
): Ingredient {
  const nutrientsPer100g: NutrientRecord = {};
  const nutrientValueTypes: Ingredient['nutrientValueTypes'] = {};
  const allKeys = [...ALL_NUTRIENT_KEYS, ...PROXIMATE_EXTRA_KEYS];

  for (const k of allKeys) {
    const val = Object.prototype.hasOwnProperty.call(nutrients, k) ? (nutrients[k] ?? null) : null;
    nutrientsPer100g[k] = val;
    if (val !== null) {
      nutrientValueTypes[k] = BORROWED_SUPPLEMENT_KEYS.has(k) ? 'borrowed' : 'analytical';
    }
  }

  return {
    id,
    name,
    aliases,
    tkpiCode: null,
    tkpiOldCode: null,
    tkpiGroup,
    latinName,
    englishName,
    tkpiSource: 'TKPI 2020 Kemenkes RI',
    valueType: 'analytical',
    bddPercent,
    fiberTypeNote: 'Pada TKPI 2020 kolom serat dapat berupa serat kasar atau serat pangan.',
    ralatNote: '',
    halalStatus: isPackaged ? 'check_halal_cert' : 'halal_natural',
    category,
    group,
    isPackaged,
    composition,
    allergens,
    urtRatio,
    urtUnit,
    isLiquid,
    densityGPerMl: 1.0,
    pricePerKg,
    coopDiscount: 0.85,
    shelfLife: isPackaged ? 'tahan ~3 bln' : 'segar 2–4 hr',
    color: '#1E6B3B',
    iconType: category,
    sourceTier: 1,
    sourceType: 'tkpi',
    sourceLabel: 'TKPI 2020 Kemenkes RI',
    sourceUrl: 'https://www.panganku.org',
    verifiedAt: '2026-12-13',
    bpom: {
      type: 'PO',
      regNumber: null,
      regCategory: null,
      productNameOfficial: name.replace(/\s*\(.*?\)\s*/g, '').trim(),
      brand: 'Generik TKPI 2020',
      packaging: null,
      registrant: null,
      registrantLocation: null,
      issuedDate: null,
      validUntil: null,
      issuedBy: null,
      rawComposition: null,
      searchUrl: buildCekBpomUrl(name),
      verifiedAt: null,
      verificationMethod: isPackaged ? 'tkpi_generic' : 'fresh_tkpi',
    },
    nutrientValueTypes,
    nutrientsPer100g,
  };
}

// 13 additional curated Nusantara TKPI 2020 ingredients -> total 140 curated ingredients
const EXTRA_NUSANTARA_INGREDIENTS: Ingredient[] = [
  buildExtraIngredient(
    'ikan-mujair', 'Ikan Mujair Segar', ['mujair', 'ikan air tawar', 'oreochromis'],
    'protein_hewani', 'utama', false, 'Daging ikan mujair segar', ['Ikan'], 60, 'ekor', 34000, 80,
    'Oreochromis mossambicus', 'Mozambique tilapia, fresh', 'GR',
    { energy: 89, protein: 18.7, fat: 1.0, satFat: 0.3, cholesterol: 50, carbs: 0, fiber: 0, sugar: 0, sodium: 52, potassium: 302, calcium: 96, phosphorus: 209, iron: 1.5, zinc: 0.8, vitA: 12, retinolMcg: 12, betaCaroteneMcg: 0, vitB1: 0.03, vitB2: 0.1, vitB3: 3.2, vitB12: 1.6 }
  ),
  buildExtraIngredient(
    'ikan-nila', 'Ikan Nila Segar', ['nila', 'tilapia', 'ikan air tawar'],
    'protein_hewani', 'utama', false, 'Daging ikan nila segar', ['Ikan'], 65, 'ekor', 36000, 80,
    'Oreochromis niloticus', 'Nile tilapia, fresh', 'GR',
    { energy: 96, protein: 20.1, fat: 1.7, satFat: 0.5, cholesterol: 50, carbs: 0, fiber: 0, sugar: 0, sodium: 52, potassium: 302, calcium: 14, phosphorus: 170, iron: 0.6, zinc: 0.4, vitA: 10, retinolMcg: 10, betaCaroteneMcg: 0, vitB1: 0.04, vitB2: 0.06, vitB3: 3.9, vitB12: 1.6, vitD: 3.1 }
  ),
  buildExtraIngredient(
    'ikan-cakalang', 'Ikan Cakalang Segar', ['cakalang', 'skipjack tuna', 'ikan fufu'],
    'protein_hewani', 'utama', false, 'Daging ikan cakalang segar', ['Ikan'], 60, 'potong', 42000, 80,
    'Katsuwonus pelamis', 'Skipjack tuna, fresh', 'GR',
    { energy: 107, protein: 22.0, fat: 1.0, satFat: 0.3, cholesterol: 47, carbs: 0, fiber: 0, sugar: 0, sodium: 37, potassium: 407, calcium: 29, phosphorus: 222, iron: 1.3, zinc: 0.8, vitA: 16, retinolMcg: 16, betaCaroteneMcg: 0, vitB1: 0.03, vitB2: 0.08, vitB3: 14.4, vitB12: 1.9 }
  ),
  buildExtraIngredient(
    'telur-bebek', 'Telur Bebek / Itik Segar', ['telur bebek', 'telur itik', 'duck egg'],
    'protein_hewani', 'utama', false, 'Telur bebek segar', ['Telur'], 65, 'butir', 38000, 90,
    'Anas platyrhynchos', 'Duck egg, fresh', 'HR',
    { energy: 187, protein: 13.1, fat: 14.3, satFat: 3.7, cholesterol: 884, carbs: 0.8, fiber: 0, sugar: 0.4, sodium: 191, potassium: 222, calcium: 56, phosphorus: 175, iron: 2.8, zinc: 1.4, vitA: 369, retinolMcg: 369, betaCaroteneMcg: 0, vitB1: 0.18, vitB2: 0.4, vitB9: 80, vitB12: 5.4 }
  ),
  buildExtraIngredient(
    'susu-kedelai', 'Susu Kedelai Murni (Tanpa Gula)', ['susu kedelai', 'sari kedelai', 'soymilk'],
    'protein_nabati', 'utama', true, 'Ekstrak kacang kedelai dan air', ['Kedelai'], 200, 'gelas', 15000, 100,
    'Glycine max', 'Plain unsweetened soy milk', 'CP',
    { energy: 41, protein: 3.5, fat: 2.5, satFat: 0.3, cholesterol: 0, carbs: 5.0, fiber: 0.4, sugar: 1.0, sodium: 20, potassium: 118, calcium: 50, phosphorus: 45, iron: 0.7, zinc: 0.3, vitA: 2, retinolMcg: 0, betaCaroteneMcg: 24, vitB1: 0.08, vitB2: 0.05, vitB9: 18 },
    true
  ),
  buildExtraIngredient(
    'sawi-hijau', 'Sawi Hijau / Caisim Segar', ['sawi', 'caisim', 'cesim', 'choy sum', 'sawi bakso'],
    'sayur_buah', 'utama', false, 'Daun dan batang sawi hijau segar', [], 50, 'ikat', 12000, 87,
    'Brassica juncea', 'Mustard greens / caisim, raw', 'DR',
    { energy: 28, protein: 2.3, fat: 0.3, satFat: 0.05, cholesterol: 0, carbs: 4.0, fiber: 2.5, sugar: 1.2, sodium: 22, potassium: 220, calcium: 220, phosphorus: 38, iron: 2.9, zinc: 0.3, vitA: 323, retinolMcg: 0, betaCaroteneMcg: 3876, vitB1: 0.09, vitB2: 0.1, vitB9: 90, vitC: 102 }
  ),
  buildExtraIngredient(
    'kol-putih', 'Kol / Kubis Putih Segar', ['kol', 'kubis', 'cabbage'],
    'sayur_buah', 'utama', false, 'Daun kol putih segar', [], 45, 'potong', 10000, 75,
    'Brassica oleracea', 'White cabbage, raw', 'DR',
    { energy: 25, protein: 1.4, fat: 0.2, satFat: 0.03, cholesterol: 0, carbs: 5.3, fiber: 2.5, sugar: 3.2, sodium: 18, potassium: 170, calcium: 46, phosphorus: 31, iron: 0.5, zinc: 0.2, vitA: 8, retinolMcg: 0, betaCaroteneMcg: 96, vitB1: 0.06, vitB2: 0.05, vitB9: 43, vitC: 50 }
  ),
  buildExtraIngredient(
    'kacang-panjang', 'Kacang Panjang Segar', ['kacang panjang', 'yardlong bean', 'sayur asem'],
    'sayur_buah', 'utama', false, 'Polong kacang panjang segar', [], 50, 'ikat', 13000, 75,
    'Vigna unguiculata', 'Yardlong bean, raw', 'DR',
    { energy: 31, protein: 2.7, fat: 0.3, satFat: 0.07, cholesterol: 0, carbs: 7.8, fiber: 3.2, sugar: 1.8, sodium: 10, potassium: 240, calcium: 49, phosphorus: 59, iron: 0.7, zinc: 0.4, vitA: 43, retinolMcg: 0, betaCaroteneMcg: 516, vitB1: 0.13, vitB2: 0.11, vitB9: 62, vitC: 21 }
  ),
  buildExtraIngredient(
    'tauge-kacang-hijau', 'Tauge / Kecambah Kacang Hijau', ['tauge', 'toge', 'kecambah', 'bean sprouts'],
    'sayur_buah', 'utama', false, 'Kecambah kacang hijau segar', [], 25, 'genggam', 14000, 100,
    'Vigna radiata', 'Mung bean sprouts, raw', 'DR',
    { energy: 34, protein: 3.7, fat: 0.2, satFat: 0.05, cholesterol: 0, carbs: 4.3, fiber: 1.8, sugar: 1.4, sodium: 7, potassium: 149, calcium: 29, phosphorus: 69, iron: 0.8, zinc: 0.4, vitA: 2, retinolMcg: 0, betaCaroteneMcg: 24, vitB1: 0.08, vitB2: 0.12, vitB9: 61, vitC: 15 }
  ),
  buildExtraIngredient(
    'terong-ungu', 'Terong Ungu Segar', ['terong', 'terung', 'eggplant', 'balado'],
    'sayur_buah', 'utama', false, 'Buah terong ungu segar', [], 90, 'buah', 11000, 87,
    'Solanum melongena', 'Purple eggplant, raw', 'DR',
    { energy: 28, protein: 1.1, fat: 0.2, satFat: 0.04, cholesterol: 0, carbs: 5.5, fiber: 2.8, sugar: 2.6, sodium: 5, potassium: 229, calcium: 15, phosphorus: 37, iron: 0.4, zinc: 0.2, vitA: 3, retinolMcg: 0, betaCaroteneMcg: 36, vitB1: 0.04, vitB2: 0.05, vitB9: 22, vitC: 5 }
  ),
  buildExtraIngredient(
    'mentimun', 'Mentimun / Timun Segar', ['timun', 'mentimun', 'ketimun', 'cucumber', 'lalapan'],
    'sayur_buah', 'utama', false, 'Buah mentimun segar', [], 85, 'buah', 9000, 70,
    'Cucumis sativus', 'Cucumber, raw', 'DR',
    { energy: 12, protein: 0.7, fat: 0.1, satFat: 0.02, cholesterol: 0, carbs: 2.7, fiber: 0.7, sugar: 1.4, sodium: 2, potassium: 147, calcium: 10, phosphorus: 21, iron: 0.3, zinc: 0.2, vitA: 5, retinolMcg: 0, betaCaroteneMcg: 60, vitB1: 0.03, vitB2: 0.02, vitC: 8 }
  ),
  buildExtraIngredient(
    'jambu-biji-merah', 'Jambu Biji Merah Segar (Tinggi Vit. C)', ['jambu biji', 'jambu klutuk', 'guava', 'jus jambu'],
    'sayur_buah', 'utama', false, 'Buah jambu biji merah segar', [], 100, 'buah', 16000, 82,
    'Psidium guajava', 'Red guava, fresh', 'ER',
    { energy: 49, protein: 0.9, fat: 0.3, satFat: 0.08, cholesterol: 0, carbs: 12.2, fiber: 5.4, sugar: 8.9, sodium: 2, potassium: 417, calcium: 14, phosphorus: 28, iron: 1.1, zinc: 0.2, vitA: 31, retinolMcg: 0, betaCaroteneMcg: 372, vitB1: 0.05, vitB2: 0.04, vitB9: 49, vitC: 87 }
  ),
  buildExtraIngredient(
    'kemiri', 'Kemiri Biji Kering', ['kemiri', 'candlenut', 'bumbu putih', 'bumbu kuning'],
    'bumbu_tambahan', 'bumbu', false, 'Biji kemiri kupas kering', ['Kacang Pohon'], 4, 'butir', 52000, 100,
    'Aleurites moluccanus', 'Candlenut, dried', 'NR',
    { energy: 636, protein: 19.0, fat: 63.0, satFat: 8.0, cholesterol: 0, carbs: 8.0, fiber: 3.0, sugar: 1.0, sodium: 12, potassium: 400, calcium: 80, phosphorus: 200, iron: 2.0, zinc: 2.5, vitA: 0, retinolMcg: 0, betaCaroteneMcg: 0, vitB1: 0.06 }
  ),
];

// Enrich regional synonyms on migrated entries (e.g., brambang, waluh, aci, ati ayam)
const REGIONAL_ALIAS_ADDITIONS: Record<string, string[]> = {
  'bawang-merah': ['brambang', 'bamer'],
  'labu-kuning': ['waluh', 'labu parang', 'pumpkin'],
  'tepung-tapioka': ['aci', 'tepung kanji', 'sagu tani'],
  'hati-ayam': ['ati ayam', 'ati ampela'],
  'bawang-putih': ['baput'],
  'daun-kelor-segar': ['kelor', 'maronggi', 'moringa'],
  'ubi-jalar-ungu': ['boled ungu', 'ketela ungu'],
  'singkong': ['ketela pohon', 'sampeu', 'boled'],
};

// P0 category corrections aligned with PerBPOM RI & TKPI Kemenkes RI:
// - Susu Kental Manis is a sweet topping/condiment, NOT an animal-milk protein source (PerBPOM RI)
// - Tepung Ikan Teri is 100% animal protein/calcium, not starch/flour
// - Jagung Manis Pipil belongs in Serealia/Umbi (TKPI Group A)
const CATEGORY_CORRECTIONS: Record<string, string> = {
  'susu-kental-manis': 'bumbu_tambahan',
  'tepung-ikan-teri': 'protein_hewani',
  'jagung-manis': 'serealia_umbi',
};

const migratedTyped: Ingredient[] = (migratedRaw as unknown as Ingredient[]).map((ing) => {
  const extraAliases = REGIONAL_ALIAS_ADDITIONS[ing.id];
  const correctedCategory = CATEGORY_CORRECTIONS[ing.id] || ing.category;
  const merged = extraAliases
    ? Array.from(new Set([...(ing.aliases || []), ...extraAliases]))
    : ing.aliases;
  if (!extraAliases && correctedCategory === ing.category) return ing;
  return {
    ...ing,
    category: correctedCategory,
    iconType: correctedCategory,
    aliases: merged,
  };
});

export const CURATED_INGREDIENTS: Ingredient[] = [...migratedTyped, ...EXTRA_NUSANTARA_INGREDIENTS];
