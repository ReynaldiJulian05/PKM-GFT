import type { Ingredient } from '../types';
import { INDO_UNIT_TO_GRAMS, buildCekBpomUrl } from '../data/profiles';

const UNICODE_FRACTIONS: Record<string, number> = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '⅓': 0.333,
  '⅔': 0.667,
  '⅛': 0.125,
};

export function parseIndoQuantity(raw: string): number {
  let s = String(raw || '').trim().toLowerCase();
  if (!s) return 1;
  if (/secukupnya|seikhlasnya/.test(s)) return 1;
  if (/sejumput/.test(s)) return 1;

  // Replace unicode fractions with spaced decimal/fraction
  for (const [sym, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (s.includes(sym)) {
      const parts = s.split(sym);
      const whole = Number(parts[0].trim().replace(',', '.')) || 0;
      return whole + val;
    }
  }

  // Range e.g. "2-3" -> average 2.5
  const rangeMatch = s.match(/^(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)$/);
  if (rangeMatch) {
    const a = Number(rangeMatch[1].replace(',', '.'));
    const b = Number(rangeMatch[2].replace(',', '.'));
    if (Number.isFinite(a) && Number.isFinite(b)) return (a + b) / 2;
  }

  // Mixed fraction e.g. "1 1/2"
  const mixedMatch = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixedMatch) {
    const w = Number(mixedMatch[1]);
    const num = Number(mixedMatch[2]);
    const den = Number(mixedMatch[3]);
    if (den > 0) return w + num / den;
  }

  // Simple fraction e.g. "1/2"
  const fracMatch = s.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (den > 0) return num / den;
  }

  s = s.replace(',', '.');
  const num = Number(s);
  return Number.isFinite(num) && num > 0 ? num : 1;
}

export function convertIndoUnitToGrams(
  qty: number,
  unitRaw: string,
  ingredientNameHint = ''
): number {
  const unit = String(unitRaw || 'g').trim().toLowerCase();
  const hint = String(ingredientNameHint || '').toLowerCase();
  const spec = INDO_UNIT_TO_GRAMS[unit];

  if (!spec) return Math.max(1, Math.round(qty * 50));

  let factor = spec.factor;
  if (spec.contextual) {
    if (unit === 'sdm' || unit === 'sendok makan') {
      if (/tepung|kanji|tapioka|terigu|mocaf|sagu|maizena|kakao|kelor/.test(hint)) factor = 10;
      else if (/minyak|kecap|saus|santan|madu|air|susu/.test(hint)) factor = 15;
      else if (/gula|garam|kaldu/.test(hint)) factor = 12;
    } else if (unit === 'sdt' || unit === 'sendok teh') {
      if (/garam|gula|kaldu|baking|soda|ragi/.test(hint)) factor = 4;
      else if (/merica|lada|ketumbar|kunyit|kayu manis|kelor/.test(hint)) factor = 2.5;
      else if (/minyak|kecap|saus/.test(hint)) factor = 5;
    } else if (unit === 'butir' || unit === 'btr') {
      if (/puyuh/.test(hint)) factor = 10;
      else if (/bebek|itik/.test(hint)) factor = 65;
      else if (/kemiri|bawang/.test(hint)) factor = 4;
      else factor = 55; // telur ayam
    } else if (unit === 'potong' || unit === 'ptg') {
      if (/tempe|tahu/.test(hint)) factor = 40;
      else if (/ayam|ikan|daging/.test(hint)) factor = 55;
    } else if (unit === 'bungkus' || unit === 'bks') {
      if (/santan|kara/.test(hint)) factor = 65;
      else if (/agar/.test(hint)) factor = 7;
      else if (/kaldu|masako|royco|totole/.test(hint)) factor = 10;
      else if (/mi|mie|bihun/.test(hint)) factor = 70;
    } else if (unit === 'sachet' || unit === 'sct') {
      if (/susu kental|skm/.test(hint)) factor = 38;
      else if (/kecap/.test(hint)) factor = 20;
      else if (/santan/.test(hint)) factor = 65;
      else factor = 9;
    }
  }

  return Math.max(0.3, Math.round(qty * factor * 10) / 10);
}

/**
 * Fuzzy ingredient matcher with STRICT separation for high-sodium Indonesian pantry items:
 * - kecap manis vs kecap asin
 * - teri tawar vs teri asin
 * - tepung terigu biasa vs tepung bumbu serbaguna
 * - sawi hijau vs sawi asin
 */
export function autoMatchIngredientFuzzy(
  rawQuery: string,
  ingredients: Ingredient[]
): Ingredient | null {
  const q = String(rawQuery || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!q) return null;

  // Hard separation rules for high-sodium vs standard items
  if (/kecap/.test(q)) {
    const targetId = /asin|shoyu|soy\s+sauce/.test(q) ? 'kecap-asin' : 'kecap-manis';
    const found = ingredients.find((i) => i.id === targetId);
    if (found) return found;
  }
  if (/teri/.test(q)) {
    let targetId = 'ikan-teri-nasi-kering';
    if (/asin/.test(q)) targetId = 'ikan-teri-asin';
    else if (/tawar/.test(q)) targetId = 'ikan-teri-tawar';
    else if (/tepung/.test(q)) targetId = 'tepung-ikan-teri';
    else if (/jengki/.test(q)) targetId = 'ikan-teri-jengki';
    const found = ingredients.find((i) => i.id === targetId);
    if (found) return found;
  }
  if (/tepung\s+bumbu|bumbu\s+serbaguna|tepung\s+krispi/.test(q)) {
    const found = ingredients.find((i) => i.id === 'tepung-bumbu-serbaguna');
    if (found) return found;
  }
  if (/sawi\s+asin/.test(q)) {
    const found = ingredients.find((i) => i.id === 'sawi-asin');
    if (found) return found;
  }
  if (/sawi|caisim|cesim/.test(q) && !/asin/.test(q)) {
    const found = ingredients.find((i) => i.id === 'sawi-hijau');
    if (found) return found;
  }

  let best: Ingredient | null = null;
  let bestScore = 0;
  const qTokens = q.split(' ').filter((t) => t.length > 1);

  for (const ing of ingredients) {
    const nameLower = ing.name.toLowerCase();
    const aliases = (ing.aliases || []).map((a) => a.toLowerCase());
    let score = 0;

    if (nameLower === q || aliases.includes(q)) {
      score = 100;
    } else if (aliases.some((a) => q.includes(a) && a.length >= 3)) {
      score = 84;
    } else if (nameLower.includes(q) && q.length >= 3) {
      score = 78;
    } else {
      const targetText = `${nameLower} ${aliases.join(' ')} ${ing.englishName.toLowerCase()}`;
      let hits = 0;
      for (const tok of qTokens) {
        if (targetText.includes(tok)) hits += 1;
      }
      if (hits > 0 && qTokens.length > 0) {
        score = Math.round((hits / qTokens.length) * 65);
      }
    }

    // Penalize cross-matching high-sodium packaged items when user didn't ask for asin/bumbu
    if (ing.id === 'tepung-bumbu-serbaguna' && !/bumbu|krispi/.test(q)) score -= 40;
    if (ing.id === 'kecap-asin' && !/asin/.test(q)) score -= 40;
    if (ing.id === 'ikan-teri-asin' && !/asin/.test(q)) score -= 40;
    if (ing.id === 'sawi-asin' && !/asin/.test(q)) score -= 40;

    if (score > bestScore) {
      bestScore = score;
      best = ing;
    }
  }

  return bestScore >= 35 ? best : null;
}

export interface ParsedIngredientLine {
  rawLine: string;
  quantity: number;
  unit: string;
  ingredientQuery: string;
  gramsTotal: number;
  matchedIngredient: Ingredient | null;
}

const UNIT_KEYS_SORTED = Object.keys(INDO_UNIT_TO_GRAMS).sort((a, b) => b.length - a.length);
const UNIT_REGEX_PART = UNIT_KEYS_SORTED.map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

export function parseIngredientLine(
  rawLine: string,
  ingredients: Ingredient[]
): ParsedIngredientLine {
  const clean = String(rawLine || '')
    .replace(/^[-•*▪︎\d.)]+\s*/, '')
    .trim();

  // Pattern 1: "<qty> <unit> <name>"
  const p1 = new RegExp(
    `^(\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?(?:\\s*[-–]\\s*\\d+(?:[.,]\\d+)?)?|[¼½¾⅓⅔⅛])\\s*(${UNIT_REGEX_PART})\\b\\s*(.+)$`,
    'i'
  );
  const m1 = clean.match(p1);
  if (m1) {
    const qty = parseIndoQuantity(m1[1]);
    const unit = m1[2].toLowerCase();
    const ingQuery = m1[3].replace(/^(?:dari|nya)\s+/i, '').trim();
    const matched = autoMatchIngredientFuzzy(ingQuery, ingredients);
    return {
      rawLine: clean,
      quantity: qty,
      unit,
      ingredientQuery: ingQuery,
      gramsTotal: convertIndoUnitToGrams(qty, unit, ingQuery),
      matchedIngredient: matched,
    };
  }

  // Pattern 2: "<name> secukupnya"
  if (/secukupnya/i.test(clean)) {
    const ingQuery = clean.replace(/secukupnya/gi, '').trim();
    const matched = autoMatchIngredientFuzzy(ingQuery, ingredients);
    return {
      rawLine: clean,
      quantity: 1,
      unit: 'secukupnya',
      ingredientQuery: ingQuery,
      gramsTotal: convertIndoUnitToGrams(1, 'secukupnya', ingQuery),
      matchedIngredient: matched,
    };
  }

  // Pattern 3: "<qty> <name>" (default buah/butir/g)
  const m3 = clean.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?|[¼½¾⅓⅔⅛])\s+(.+)$/i);
  if (m3) {
    const qty = parseIndoQuantity(m3[1]);
    const ingQuery = m3[2].trim();
    const matched = autoMatchIngredientFuzzy(ingQuery, ingredients);
    const inferredUnit = /telur/.test(ingQuery.toLowerCase()) ? 'butir' : /bawang/.test(ingQuery.toLowerCase()) ? 'siung' : 'buah';
    return {
      rawLine: clean,
      quantity: qty,
      unit: inferredUnit,
      ingredientQuery: ingQuery,
      gramsTotal: convertIndoUnitToGrams(qty, inferredUnit, ingQuery),
      matchedIngredient: matched,
    };
  }

  const matched = autoMatchIngredientFuzzy(clean, ingredients);
  return {
    rawLine: clean,
    quantity: 1,
    unit: 'sdm',
    ingredientQuery: clean,
    gramsTotal: 15,
    matchedIngredient: matched,
  };
}

export function parseRawRecipeText(
  rawText: string,
  ingredients: Ingredient[]
): {
  title: string;
  servings: number;
  parsedIngredients: ParsedIngredientLine[];
  steps: string[];
} {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let title = 'Resep Impor Baru';
  let servings = 4;
  const ingredientLines: string[] = [];
  const stepLines: string[] = [];
  let section: 'header' | 'ingredients' | 'steps' = 'header';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^(bahan|komposisi|ingredients)/i.test(line)) {
      section = 'ingredients';
      continue;
    }
    if (/^(cara\s+membuat|langkah|instruksi|steps|cara\s+masak)/i.test(line)) {
      section = 'steps';
      continue;
    }
    const porsiMatch = line.match(/(\d+)\s*(?:porsi|orang|sajian|buah|biji|potong)/i);
    if (porsiMatch && section === 'header') {
      servings = Math.max(1, Math.min(200, Number(porsiMatch[1])));
    }

    if (section === 'header' && i === 0 && line.length < 90 && !/^\d+\s*(g|gr|ml|sdm|sdt)/i.test(line)) {
      title = line;
      continue;
    }

    if (section === 'steps') {
      stepLines.push(line.replace(/^\d+[.)]\s*/, ''));
    } else {
      ingredientLines.push(line);
    }
  }

  return {
    title,
    servings,
    parsedIngredients: ingredientLines.map((l) => parseIngredientLine(l, ingredients)),
    steps: stepLines.length > 0 ? stepLines : ['Siapkan seluruh bahan bersih, olah dan masak hingga matang sempurna.'],
  };
}

// =========================================================================
// CekBPOM RI Query Detector & Smart Paste Parser
// =========================================================================
export interface ParsedBpomQuery {
  kind: 'bpom_reg' | 'pirt' | 'numeric_code' | 'keyword';
  raw: string;
  normalized: string;
  digitsOnly: string;
  regCategory: 'MD' | 'ML' | 'P-IRT' | null;
  isBarcodeCandidate: boolean;
  cekBpomUrl: string;
}

export function parseBpomQuery(input: string): ParsedBpomQuery {
  const raw = String(input || '').trim();
  const stripped = raw.replace(/^BPOM\s*RI\s*/i, '').trim();

  const mdml = stripped.match(/^(MD|ML)\s*[-:.]?\s*([0-9\s]{8,16})$/i);
  if (mdml) {
    const cat = mdml[1].toUpperCase() as 'MD' | 'ML';
    const digits = mdml[2].replace(/\s+/g, '');
    const normalized = `${cat} ${digits}`;
    return {
      kind: 'bpom_reg',
      raw,
      normalized,
      digitsOnly: digits,
      regCategory: cat,
      isBarcodeCandidate: false,
      cekBpomUrl: buildCekBpomUrl(digits),
    };
  }

  const pirt = stripped.match(/^(?:P-?IRT|SPP-?IRT)\s*(?:No\.?)?\s*([0-9\s\-]{10,20})$/i);
  if (pirt) {
    const digits = pirt[1].replace(/[\s-]+/g, '');
    return {
      kind: 'pirt',
      raw,
      normalized: `P-IRT ${digits}`,
      digitsOnly: digits,
      regCategory: 'P-IRT',
      isBarcodeCandidate: false,
      cekBpomUrl: buildCekBpomUrl(digits),
    };
  }

  const pureDigits = raw.replace(/[\s-]+/g, '');
  if (/^[0-9]{8,15}$/.test(pureDigits)) {
    const isMd = pureDigits.length >= 12 && pureDigits.length <= 15;
    const isBarcode = pureDigits.length === 8 || pureDigits.length === 12 || pureDigits.length === 13;
    return {
      kind: 'numeric_code',
      raw,
      normalized: isMd ? `MD ${pureDigits}` : pureDigits,
      digitsOnly: pureDigits,
      regCategory: isMd ? 'MD' : null,
      isBarcodeCandidate: isBarcode,
      cekBpomUrl: buildCekBpomUrl(pureDigits),
    };
  }

  return {
    kind: 'keyword',
    raw,
    normalized: stripped,
    digitsOnly: '',
    regCategory: null,
    isBarcodeCandidate: false,
    cekBpomUrl: buildCekBpomUrl(stripped),
  };
}

export interface ParsedCekBpomPaste {
  regNumber: string | null;
  regCategory: 'MD' | 'ML' | 'P-IRT' | null;
  productName: string;
  brand: string;
  packaging: string;
  registrant: string;
  validUntil: string | null;
}

export function parseCekBpomPastedText(text: string): ParsedCekBpomPaste {
  const src = String(text || '');
  const regMatch = src.match(/\b(MD|ML)\s*([0-9]{10,15})\b/i);
  const pirtMatch = src.match(/\bP-?IRT\s*(?:No\.?)?\s*([0-9]{10,16})\b/i);

  const pickField = (labels: string[]): string => {
    for (const label of labels) {
      const re = new RegExp(`${label}\\s*[:\\-\\t]\\s*([^\\n\\r]+)`, 'i');
      const m = src.match(re);
      if (m && m[1].trim()) return m[1].trim();
    }
    return '';
  };

  let regNumber: string | null = null;
  let regCategory: 'MD' | 'ML' | 'P-IRT' | null = null;
  if (regMatch) {
    regCategory = regMatch[1].toUpperCase() as 'MD' | 'ML';
    regNumber = `${regCategory} ${regMatch[2]}`;
  } else if (pirtMatch) {
    regCategory = 'P-IRT';
    regNumber = `P-IRT ${pirtMatch[1]}`;
  }

  const validRaw = pickField(['Berlaku\\s+s\\.?d\\.?', 'Masa\\s+Berlaku', 'Tanggal\\s+Berakhir', 'Valid\\s+Until']);

  return {
    regNumber,
    regCategory,
    productName: pickField(['Nama\\s+Produk', 'Produk']),
    brand: pickField(['Merk', 'Merek']),
    packaging: pickField(['Kemasan']),
    registrant: pickField(['Pendaftar', 'Didaftarkan\\s+Oleh', 'Produsen']),
    validUntil: validRaw || null,
  };
}

export function getBpomExpiryStatus(validUntil: string | null): {
  status: 'unknown' | 'active' | 'expiring' | 'expired';
  label: string;
} {
  if (!validUntil) return { status: 'unknown', label: 'Belum ada tanggal berlaku' };
  const parsed = Date.parse(validUntil);
  if (!Number.isFinite(parsed)) return { status: 'unknown', label: `Berlaku s.d. ${validUntil}` };
  const diffDays = Math.ceil((parsed - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { status: 'expired', label: `Kedaluwarsa (${validUntil})` };
  if (diffDays <= 90) return { status: 'expiring', label: `Segera habis (${diffDays} hari lagi)` };
  return { status: 'active', label: `Aktif s.d. ${validUntil}` };
}
