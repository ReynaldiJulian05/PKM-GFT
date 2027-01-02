import type { OcrLabelPayload } from './externalApis';

function parseLocalizedNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/\s+/g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function matchNutrientValue(text: string, patterns: RegExp[]): number | null {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1] !== undefined) {
      const val = parseLocalizedNumber(m[1]);
      if (val !== null) return val;
    }
  }
  return null;
}

/**
 * Pure parser for Indonesian & English packaged food nutrition labels (PerBPOM ING + BPOM MD/ML/P-IRT).
 * Strictly preserves null when a nutrient is absent and 0 only when explicitly written as 0.
 */
export function parseNutritionLabelOcrText(rawText: string): OcrLabelPayload {
  const normalized = String(rawText || '')
    .replace(/\r/g, '\n')
    .replace(/[|]/g, ' ')
    .replace(/\u00a0/g, ' ');

  const lines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Detect BPOM RI MD / ML / P-IRT registration number
  const bpomMatch = normalized.match(
    /\b(?:BPOM\s*RI\s*)?(MD|ML|P-?IRT)\s*(?:NO\.?\s*)?([0-9][0-9\-\s]{7,20})/i
  );
  const bpomNumber = bpomMatch
    ? `${bpomMatch[1].toUpperCase().replace(/^PIRT$/, 'P-IRT')} ${bpomMatch[2].replace(/\s+/g, '').trim()}`
    : null;

  // 2. Detect Serving Size (Takaran Saji)
  const servingSizeG = matchNutrientValue(normalized, [
    /takaran\s*saji\s*[:\-]?\s*~?([0-9]+(?:[.,][0-9]+)?)\s*(?:g|gr|gram|ml)/i,
    /serving\s*size\s*[:\-]?\s*~?([0-9]+(?:[.,][0-9]+)?)\s*(?:g|gr|gram|ml)/i,
    /per\s*sajian\s*\(?([0-9]+(?:[.,][0-9]+)?)\s*(?:g|gr|gram|ml)\)?/i,
  ]);

  // 3. Extract nutrients per serving (strictly null if not found)
  const nutrientsPerServing: Record<string, number | null> = {
    energy: matchNutrientValue(normalized, [
      /energi\s*total\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*(?:kkal|kcal|kal)?/i,
      /total\s*energy\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*(?:kkal|kcal)?/i,
      /(?:^|\n)\s*energi\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*(?:kkal|kcal)/i,
    ]),
    fat: matchNutrientValue(normalized, [
      /lemak\s*total\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
      /total\s*fat\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
    ]),
    satFat: matchNutrientValue(normalized, [
      /lemak\s*jenuh\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
      /saturated\s*fat\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
    ]),
    protein: matchNutrientValue(normalized, [
      /protein\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
    ]),
    carbs: matchNutrientValue(normalized, [
      /karbohidrat\s*total\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
      /total\s*carbohydrate\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
      /karbohidrat\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
    ]),
    fiber: matchNutrientValue(normalized, [
      /serat\s*pangan\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
      /dietary\s*fiber\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
      /(?:^|\n)\s*serat\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
    ]),
    sugar: matchNutrientValue(normalized, [
      /gula\s*total\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
      /(?:^|\n)\s*gula\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
      /sugars?\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*g/i,
    ]),
    sodium: matchNutrientValue(normalized, [
      /garam\s*\(?\s*natrium\s*\)?\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*mg/i,
      /natrium\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*mg/i,
      /sodium\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*mg/i,
    ]),
    calcium: matchNutrientValue(normalized, [
      /kalsium\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*mg/i,
      /calcium\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*mg/i,
    ]),
    iron: matchNutrientValue(normalized, [
      /zat\s*besi\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*mg/i,
      /iron\s*[:\-]?\s*([0-9]+(?:[.,][0-9]+)?)\s*mg/i,
    ]),
  };

  // 4. Extract Komposisi / Ingredients text
  let composition = '';
  const compMatch = normalized.match(/(?:komposisi|ingredients?)\s*[:\-]\s*([^\n]+(?:\n[^\n]+){0,3})/i);
  if (compMatch && compMatch[1]) {
    composition = compMatch[1]
      .replace(/\n+/g, ' ')
      .replace(/\b(?:informasi\s+alergen|diproduksi\s+oleh|baik\s+digunakan|bpom\s+ri).*$/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  // 5. Best-effort Product Name from top line (skip generic ING headers)
  const genericHeaderRe =
    /^(informasi\s+nilai\s+gizi|nutrition\s+facts|takaran\s+saji|jumlah\s+per\s+sajian|komposisi|bpom\s+ri|% ?akg)/i;
  const candidateTitle = lines.find((l) => l.length >= 3 && l.length <= 65 && !genericHeaderRe.test(l)) || '';

  return {
    productName: candidateTitle,
    brand: '',
    bpomNumber,
    servingSizeG,
    composition,
    nutrientsPerServing,
  };
}

/**
 * Pure parser turning raw OCR text of a recipe book/screenshot into structured recipe draft lines.
 */
export function parseRecipeFromOcrText(rawText: string): {
  title: string;
  servings: number;
  ingredients: string[];
  steps: string[];
} {
  const lines = String(rawText || '')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.replace(/^[\s•\-*·]+/, '').trim())
    .filter((l) => l.length >= 2);

  let title = 'Resep Hasil Foto (OCR Lokal)';
  let servings = 4;
  const ingredients: string[] = [];
  const steps: string[] = [];

  let mode: 'header' | 'ingredients' | 'steps' = 'header';
  const qtyStartRe = /^([0-9¼½¾⅓⅔]+(?:\s*[.,\/]\s*[0-9]+)?)\s*(kg|g|gr|gram|ml|l|liter|sdm|sdt|siung|buah|butir|ikat|lembar|potong|gelas|cangkir|bks|bungkus|sachet|ruas|batang|ekor|papan|sendok)\b/i;

  for (const line of lines) {
    const servMatch = line.match(/(?:untuk|porsi|hasil|sajian)\s*[:\-]?\s*([0-9]+)/i);
    if (servMatch && Number(servMatch[1]) > 0 && Number(servMatch[1]) <= 200) {
      servings = Number(servMatch[1]);
    }

    if (/^(bahan(?:\s*-\s*bahan|\s+utama|\s+bumbu)?|ingredients?)\s*:?$/i.test(line)) {
      mode = 'ingredients';
      continue;
    }
    if (/^(cara\s+membuat|langkah(?:\s*-\s*langkah)?|cara\s+masak|instruksi|steps?)\s*:?$/i.test(line)) {
      mode = 'steps';
      continue;
    }

    if (mode === 'header') {
      if (qtyStartRe.test(line)) {
        mode = 'ingredients';
        ingredients.push(line);
      } else if (title === 'Resep Hasil Foto (OCR Lokal)' && line.length <= 75) {
        title = line;
      }
      continue;
    }

    if (mode === 'ingredients') {
      if (/^[0-9]+[.)]\s+[a-z]/i.test(line) && !qtyStartRe.test(line) && line.length > 28) {
        mode = 'steps';
        steps.push(line.replace(/^[0-9]+[.)]\s*/, ''));
      } else {
        ingredients.push(line);
      }
      continue;
    }

    steps.push(line.replace(/^[0-9]+[.)]\s*/, ''));
  }

  return {
    title,
    servings,
    ingredients,
    steps: steps.length > 0 ? steps : ['Siapkan seluruh bahan dan olah hingga matang sempurna.'],
  };
}

/**
 * Runs 100% free, client-side OCR directly in the user's browser using lazy-loaded Tesseract.js.
 * Works offline once language data is cached — zero server cost and zero API key required.
 */
export async function recognizeImageTextLocally(
  imageDataUrl: string,
  onProgress?: (percent: number, message: string) => void
): Promise<string> {
  onProgress?.(5, 'Memuat mesin OCR lokal di browser (gratis)...');
  const tesseract = await import('tesseract.js');
  const result = await tesseract.recognize(imageDataUrl, 'ind+eng', {
    logger: (m: { status?: string; progress?: number }) => {
      if (!onProgress) return;
      const pct = Math.max(5, Math.min(99, Math.round((m.progress || 0) * 100)));
      if (m.status === 'recognizing text') {
        onProgress(pct, `Membaca teks dari foto (OCR lokal)... ${pct}%`);
      } else if (m.status === 'loading language traineddata') {
        onProgress(Math.min(45, pct), 'Menyiapkan kamus Bahasa Indonesia...');
      } else {
        onProgress(Math.min(30, pct), 'Memproses gambar di perangkat Anda...');
      }
    },
  });
  onProgress?.(100, 'Selesai membaca foto secara lokal.');
  return result.data?.text || '';
}
