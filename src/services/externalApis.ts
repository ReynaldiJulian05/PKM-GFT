import type { Ingredient, NutrientRecord } from '../types';
import { buildCekBpomUrl } from '../data/profiles';

export interface BackendHealthStatus {
  ok: boolean;
  service: string;
  recipeOfficialProxyConfigured: boolean;
  geminiConfigured?: boolean;
  aiConfigured?: boolean;
  aiProvider?: string | null;
}

export async function checkBackendHealth(): Promise<BackendHealthStatus> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch('/api/health', { signal: controller.signal, cache: 'no-store' });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, service: 'offline', recipeOfficialProxyConfigured: false };
    const data = (await res.json()) as Partial<BackendHealthStatus>;
    return {
      ok: Boolean(data.ok),
      service: data.service || 'nutri-lokal-cf-pages',
      recipeOfficialProxyConfigured: Boolean(data.recipeOfficialProxyConfigured),
      geminiConfigured: Boolean(data.geminiConfigured),
      aiConfigured: Boolean(data.aiConfigured ?? data.geminiConfigured),
      aiProvider: data.aiProvider || null,
    };
  } catch {
    clearTimeout(timer);
    return { ok: false, service: 'offline', recipeOfficialProxyConfigured: false };
  }
}

export interface UrlFetchOutcome {
  ok: boolean;
  blocked?: boolean;
  usedGeminiFallback?: boolean;
  error?: string;
  recipe?: {
    title: string;
    servings: number;
    ingredients: string[];
    steps: string[];
    sourceUrl?: string;
    extractedBy?: string;
  };
  sources?: Array<{ url: string; title?: string }>;
}

export async function fetchRecipeFromUrlWithFallback(url: string): Promise<UrlFetchOutcome> {
  try {
    const res = await fetch('/api/recipe-fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    const data = (await res.json()) as UrlFetchOutcome & { fallbackRecommended?: string };
    if (data.ok && data.recipe) return data;

    // Automatic fallback to Gemini Search Grounding when blocked or missing JSON-LD
    if (data.blocked || data.fallbackRecommended === 'gemini_search_or_screenshot') {
      try {
        const gRes = await fetch('/api/gemini', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'extract-url', url }),
        });
        const gData = (await gRes.json()) as {
          ok?: boolean;
          recipe?: { title?: string; servings?: number; ingredients?: string[]; steps?: string[] };
          sources?: Array<{ url: string; title?: string }>;
          error?: string;
        };
        if (gData.ok && gData.recipe && Array.isArray(gData.recipe.ingredients) && gData.recipe.ingredients.length > 0) {
          return {
            ok: true,
            blocked: data.blocked,
            usedGeminiFallback: true,
            recipe: {
              title: gData.recipe.title || 'Resep Impor',
              servings: Number(gData.recipe.servings) || 4,
              ingredients: gData.recipe.ingredients,
              steps: Array.isArray(gData.recipe.steps) ? gData.recipe.steps : [],
              sourceUrl: url,
              extractedBy: 'gemini-grounding',
            },
            sources: gData.sources || [],
          };
        }
      } catch {
        // Fall through to screenshot recommendation
      }
    }

    return {
      ok: false,
      blocked: data.blocked,
      error: data.error || 'Situs resep tidak dapat dibaca otomatis. Silakan unggah foto/screenshot resep.',
    };
  } catch {
    return {
      ok: false,
      error: 'Tidak dapat terhubung ke server impor resep. Pastikan koneksi internet aktif atau unggah foto resep.',
    };
  }
}

export interface OnlineRecipeResult {
  title: string;
  sourceName: string;
  sourceUrl: string;
  servings: number;
  summary: string;
  ingredients: string[];
  steps: string[];
}

export async function searchOnlineRecipesGemini(query: string): Promise<{
  ok: boolean;
  provider?: string;
  recipes: OnlineRecipeResult[];
  sources: Array<{ url: string; title?: string }>;
  error?: string;
}> {
  const cleanQuery = query.trim();
  if (!cleanQuery) {
    return { ok: false, recipes: [], sources: [], error: 'Ketik nama makanan terlebih dahulu.' };
  }

  // 1. Primary path: 100% FREE automatic online recipe search (ZERO API KEY required)
  try {
    const freeRes = await fetch('/api/recipe-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: cleanQuery }),
    });
    if (freeRes.ok) {
      const freeData = (await freeRes.json()) as {
        ok?: boolean;
        provider?: string;
        recipes?: OnlineRecipeResult[];
        sources?: Array<{ url: string; title?: string }>;
      };
      if (freeData.ok && Array.isArray(freeData.recipes) && freeData.recipes.length > 0) {
        return {
          ok: true,
          provider: freeData.provider || 'Pencarian Resep Otomatis (Gratis, Tanpa API Key)',
          recipes: freeData.recipes,
          sources: Array.isArray(freeData.sources) ? freeData.sources : [],
        };
      }
    }
  } catch {
    // Fall through to optional AI server if available
  }

  // 2. Secondary fallback: Server AI / Cloudflare Workers AI (if configured)
  try {
    const res = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'search-recipes', query: cleanQuery }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      provider?: string;
      recipes?: OnlineRecipeResult[];
      sources?: Array<{ url: string; title?: string }>;
      error?: string;
    };
    if (data.ok && Array.isArray(data.recipes) && data.recipes.length > 0) {
      return {
        ok: true,
        provider: data.provider || 'AI Server',
        recipes: data.recipes,
        sources: Array.isArray(data.sources) ? data.sources : [],
      };
    }
  } catch {
    return {
      ok: false,
      recipes: [],
      sources: [],
      error: 'Pencarian resep daring butuh koneksi internet. Anda tetap bisa memakai 12 resep lokal & tab Tempel Teks offline.',
    };
  }

  return {
    ok: false,
    recipes: [],
    sources: [],
    error: `Resep untuk "${cleanQuery}" belum ditemukan. Coba kata kunci lebih sederhana (mis. sayur asem, sop ikan, soto ayam) atau tempel tautan/foto resep.`,
  };
}

export async function ocrRecipeFromImage(
  imageBase64: string,
  mimeType: string,
  onProgress?: (percent: number, message: string) => void
): Promise<{
  ok: boolean;
  usedLocalOcr?: boolean;
  provider?: string;
  recipe?: { title: string; servings: number; ingredients: string[]; steps: string[] };
  error?: string;
}> {
  try {
    const res = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ocr-recipe', imageBase64, mimeType }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        ok: boolean;
        provider?: string;
        recipe?: { title: string; servings: number; ingredients: string[]; steps: string[] };
        error?: string;
      };
      if (data.ok && data.recipe) return data;
    }
  } catch {
    // Fall through seamlessly to free browser OCR
  }

  // Automatic 100% free client-side browser OCR fallback (Tesseract.js)
  try {
    const { recognizeImageTextLocally, parseRecipeFromOcrText } = await import('./localOcr');
    const dataUrl = imageBase64.startsWith('data:')
      ? imageBase64
      : `data:${mimeType || 'image/jpeg'};base64,${imageBase64}`;
    const rawText = await recognizeImageTextLocally(dataUrl, onProgress);
    const parsed = parseRecipeFromOcrText(rawText);
    if (parsed.ingredients.length === 0 && rawText.trim().length < 5) {
      return {
        ok: false,
        error: 'Teks pada foto belum terbaca jelas. Coba foto lebih terang/dekat atau tempel teks manual.',
      };
    }
    return {
      ok: true,
      usedLocalOcr: true,
      provider: 'OCR Lokal Browser (Gratis & Offline)',
      recipe: parsed,
    };
  } catch {
    return { ok: false, error: 'Gagal membaca foto resep. Silakan coba foto lebih jelas atau gunakan tab Tempel Teks.' };
  }
}

export interface OcrLabelPayload {
  productName: string;
  brand: string;
  bpomNumber: string | null;
  servingSizeG: number | null;
  composition: string;
  nutrientsPerServing: Partial<Record<string, number | null>>;
}

export async function ocrPackagedLabelFromImage(
  imageBase64: string,
  mimeType: string,
  onProgress?: (percent: number, message: string) => void
): Promise<{
  ok: boolean;
  usedLocalOcr?: boolean;
  provider?: string;
  labelData?: OcrLabelPayload;
  error?: string;
}> {
  try {
    const res = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ocr-label', imageBase64, mimeType }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        ok: boolean;
        provider?: string;
        labelData?: OcrLabelPayload;
        error?: string;
      };
      if (data.ok && data.labelData) return data;
    }
  } catch {
    // Fall through seamlessly to free browser OCR
  }

  // Automatic 100% free client-side browser OCR fallback (Tesseract.js)
  try {
    const { recognizeImageTextLocally, parseNutritionLabelOcrText } = await import('./localOcr');
    const dataUrl = imageBase64.startsWith('data:')
      ? imageBase64
      : `data:${mimeType || 'image/jpeg'};base64,${imageBase64}`;
    const rawText = await recognizeImageTextLocally(dataUrl, onProgress);
    const labelData = parseNutritionLabelOcrText(rawText);
    const hasAnyValue =
      Boolean(labelData.bpomNumber || labelData.composition || labelData.servingSizeG) ||
      Object.values(labelData.nutrientsPerServing).some((v) => v !== null && v !== undefined);
    if (!hasAnyValue && !labelData.productName) {
      return {
        ok: false,
        error: 'Angka label gizi belum terbaca jelas. Coba foto lebih dekat & fokus, atau isi manual/Tempel Pintar CekBPOM.',
      };
    }
    return {
      ok: true,
      usedLocalOcr: true,
      provider: 'OCR Lokal Browser (Gratis & Offline)',
      labelData,
    };
  } catch {
    return { ok: false, error: 'Gagal membaca foto label kemasan. Silakan isi manual atau gunakan Tempel Pintar CekBPOM.' };
  }
}

/**
 * Tier 4 — USDA FoodData Central API (supports DEMO_KEY)
 * Covers the 11 nutrients outside TKPI 2020 (satFat, transFat, cholesterol, sugar, vitB6, vitB9, vitB12, vitD, vitE, magnesium, iodine).
 */
export async function searchUsdaFdc(query: string, apiKey = 'DEMO_KEY'): Promise<{
  ok: boolean;
  items: Ingredient[];
  error?: string;
}> {
  const cleanKey = (apiKey || 'DEMO_KEY').trim() || 'DEMO_KEY';
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(cleanKey)}&query=${encodeURIComponent(query)}&pageSize=8&dataType=Foundation,SR%20Legacy`;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return { ok: false, items: [], error: `USDA FDC mengembalikan status ${res.status}.` };
    }
    const data = (await res.json()) as {
      foods?: Array<{
        fdcId: number;
        description: string;
        foodNutrients?: Array<{ nutrientNumber?: string; nutrientName?: string; value?: number }>;
      }>;
    };

    const mapNum = (nutrients: Array<{ nutrientNumber?: string; value?: number }>, num: string): number | null => {
      const hit = nutrients.find((n) => n.nutrientNumber === num);
      return hit && typeof hit.value === 'number' && Number.isFinite(hit.value) ? hit.value : null;
    };

    const items: Ingredient[] = (data.foods || []).map((f) => {
      const fn = f.foodNutrients || [];
      const nutrientsPer100g: NutrientRecord = {
        energy: mapNum(fn, '208'),
        protein: mapNum(fn, '203'),
        fat: mapNum(fn, '204'),
        satFat: mapNum(fn, '606'),
        transFat: mapNum(fn, '605'),
        cholesterol: mapNum(fn, '601'),
        carbs: mapNum(fn, '205'),
        fiber: mapNum(fn, '291'),
        sugar: mapNum(fn, '269'),
        sodium: mapNum(fn, '307'),
        calcium: mapNum(fn, '301'),
        iron: mapNum(fn, '303'),
        zinc: mapNum(fn, '309'),
        potassium: mapNum(fn, '306'),
        phosphorus: mapNum(fn, '305'),
        magnesium: mapNum(fn, '304'),
        vitA: mapNum(fn, '320'),
        retinolMcg: mapNum(fn, '319'),
        betaCaroteneMcg: mapNum(fn, '321'),
        vitC: mapNum(fn, '401'),
        vitB1: mapNum(fn, '404'),
        vitB2: mapNum(fn, '405'),
        vitB3: mapNum(fn, '406'),
        vitB6: mapNum(fn, '415'),
        vitB9: mapNum(fn, '417'),
        vitB12: mapNum(fn, '418'),
        vitD: mapNum(fn, '328'),
        vitE: mapNum(fn, '323'),
      };

      const nutrientValueTypes: Ingredient['nutrientValueTypes'] = {};
      for (const [k, v] of Object.entries(nutrientsPer100g)) {
        if (v !== null) nutrientValueTypes[k as keyof NutrientRecord] = 'borrowed';
      }

      return {
        id: `usda-${f.fdcId}`,
        name: f.description,
        aliases: [query.toLowerCase()],
        tkpiCode: null,
        tkpiOldCode: null,
        tkpiGroup: null,
        latinName: '',
        englishName: f.description,
        tkpiSource: 'USDA FoodData Central (Tier 4 Borrowed)',
        valueType: 'borrowed',
        bddPercent: 100,
        fiberTypeNote: 'Data pelengkap dari USDA FDC.',
        ralatNote: 'Tier 4 • USDA FDC (Borrowed)',
        halalStatus: 'check_halal_cert',
        category: 'serealia_umbi',
        group: 'utama',
        isPackaged: false,
        composition: f.description,
        allergens: [],
        urtRatio: 15,
        urtUnit: 'sdm',
        isLiquid: false,
        densityGPerMl: 1,
        pricePerKg: 25000,
        coopDiscount: 0.9,
        shelfLife: 'sesuai bahan',
        color: '#0D9488',
        iconType: 'usda',
        sourceTier: 4,
        sourceType: 'usda',
        sourceLabel: 'Tier 4 • USDA FDC (Borrowed)',
        sourceUrl: `https://fdc.nal.usda.gov/food-details/${f.fdcId}/nutrients`,
        verifiedAt: new Date().toISOString().slice(0, 10),
        bpom: {
          type: 'USDA',
          regNumber: null,
          regCategory: null,
          productNameOfficial: f.description,
          brand: 'USDA FDC',
          packaging: null,
          registrant: null,
          registrantLocation: null,
          issuedDate: null,
          validUntil: null,
          issuedBy: null,
          rawComposition: null,
          searchUrl: buildCekBpomUrl(f.description),
          verifiedAt: null,
          verificationMethod: 'usda_borrowed',
        },
        nutrientValueTypes,
        nutrientsPer100g,
      };
    });

    return { ok: true, items };
  } catch {
    return { ok: false, items: [], error: 'Gagal menghubungi USDA FoodData Central.' };
  }
}

/**
 * Tier 5 — Open Food Facts Indonesia (barcode EAN-13 or product search)
 * Mandatory warning badge: "Tier 5 • Data Komunitas — Cocokkan dengan bungkus fisik"
 */
export async function searchOpenFoodFactsId(queryOrBarcode: string): Promise<{
  ok: boolean;
  items: Ingredient[];
  error?: string;
}> {
  const clean = queryOrBarcode.trim();
  const isBarcode = /^[0-9]{8,14}$/.test(clean);
  const url = isBarcode
    ? `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(clean)}.json`
    : `https://id.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(clean)}&search_simple=1&action=process&json=1&page_size=8`;

  try {
    const res = await fetch(url);
    if (!res.ok) return { ok: false, items: [], error: `Open Food Facts status ${res.status}.` };
    const data = (await res.json()) as {
      product?: Record<string, unknown>;
      products?: Array<Record<string, unknown>>;
    };
    const rawProducts = isBarcode ? (data.product ? [data.product] : []) : data.products || [];

    const toNum = (v: unknown): number | null => {
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };

    const items: Ingredient[] = rawProducts
      .filter((p) => p && (p.product_name || p.product_name_id))
      .map((p) => {
        const nut = (p.nutriments || {}) as Record<string, unknown>;
        const code = String(p.code || Date.now());
        const name = String(p.product_name_id || p.product_name || 'Produk Kemasan');
        const brand = String(p.brands || 'Komunitas OFF ID');
        const sodiumMg =
          toNum(nut['sodium_100g']) !== null
            ? Math.round((toNum(nut['sodium_100g']) as number) * 1000)
            : toNum(nut['salt_100g']) !== null
              ? Math.round((toNum(nut['salt_100g']) as number) * 400)
              : null;

        const nutrientsPer100g: NutrientRecord = {
          energy: toNum(nut['energy-kcal_100g']),
          fat: toNum(nut['fat_100g']),
          satFat: toNum(nut['saturated-fat_100g']),
          protein: toNum(nut['proteins_100g']),
          carbs: toNum(nut['carbohydrates_100g']),
          fiber: toNum(nut['fiber_100g']),
          sugar: toNum(nut['sugars_100g']),
          sodium: sodiumMg,
        };

        const nutrientValueTypes: Ingredient['nutrientValueTypes'] = {};
        for (const [k, v] of Object.entries(nutrientsPer100g)) {
          if (v !== null) nutrientValueTypes[k as keyof NutrientRecord] = 'community_tier5';
        }

        return {
          id: `off-${code}`,
          name,
          aliases: [code, brand.toLowerCase()],
          tkpiCode: null,
          tkpiOldCode: null,
          tkpiGroup: null,
          latinName: '',
          englishName: name,
          tkpiSource: 'Open Food Facts Indonesia',
          valueType: 'community_tier5',
          bddPercent: 100,
          fiberTypeNote: '',
          ralatNote: 'Tier 5 • Data Komunitas — Cocokkan dengan bungkus fisik',
          halalStatus: 'check_halal_cert',
          category: 'bumbu_tambahan',
          group: 'utama',
          isPackaged: true,
          composition: String(p.ingredients_text_id || p.ingredients_text || name),
          allergens: [],
          urtRatio: 15,
          urtUnit: 'sdm',
          isLiquid: false,
          densityGPerMl: 1,
          pricePerKg: 30000,
          coopDiscount: 0.9,
          shelfLife: 'lihat kemasan',
          color: '#B45309',
          iconType: 'packaged',
          sourceTier: 5,
          sourceType: 'off',
          sourceLabel: 'Tier 5 • Data Komunitas — Cocokkan dengan bungkus fisik',
          sourceUrl: `https://id.openfoodfacts.org/produk/${code}`,
          verifiedAt: new Date().toISOString().slice(0, 10),
          bpom: {
            type: 'PO',
            regNumber: null,
            regCategory: null,
            productNameOfficial: name,
            brand,
            packaging: String(p.quantity || ''),
            registrant: null,
            registrantLocation: null,
            issuedDate: null,
            validUntil: null,
            issuedBy: null,
            rawComposition: String(p.ingredients_text_id || p.ingredients_text || ''),
            searchUrl: buildCekBpomUrl(name),
            verifiedAt: null,
            verificationMethod: 'off_community_draft',
          },
          nutrientValueTypes,
          nutrientsPer100g,
        };
      });

    return { ok: true, items };
  } catch {
    return { ok: false, items: [], error: 'Gagal menghubungi Open Food Facts Indonesia.' };
  }
}
