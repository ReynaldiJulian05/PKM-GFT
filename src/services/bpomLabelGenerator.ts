import type {
  A4StickerGridPreset,
  BpomLabelFormat,
  ConsumerProfile,
  NutrientKey,
  PackagingLabelMeta,
  Recipe,
  TrafficLightMetric,
} from '../types';
import { NUTRIENT_META } from '../data/profiles';
import {
  calcPctAKG,
  formatBPOMVal,
  roundBPOM,
  type CompositionAllergenResult,
  type DetailedNutritionResult,
} from './nutritionEngine';

export interface BpomLabelRenderInput {
  recipe: Recipe;
  profile: ConsumerProfile;
  nutrition: DetailedNutritionResult;
  composition: CompositionAllergenResult;
  trafficLight: TrafficLightMetric[];
  meta: PackagingLabelMeta;
}

export interface NutriLevelResult {
  grade: 'A' | 'B' | 'C' | 'D';
  label: string;
  color: string;
  bgColor: string;
  reason: string;
}

export interface LabelDimensions {
  widthMm: number;
  heightMm: number;
  areaCm2: number;
  isSmallPackage30Cm2: boolean;
  pageCssSize: string;
}

export const MICRONUTRIENT_LABEL_NAMES: Record<
  'vitA' | 'vitC' | 'calcium' | 'iron' | 'zinc' | 'potassium',
  string
> = {
  vitA: 'Vitamin A',
  vitC: 'Vitamin C',
  calcium: 'Kalsium',
  iron: 'Zat Besi',
  zinc: 'Zink',
  potassium: 'Kalium',
};

export function createDefaultPackagingMeta(recipe: Recipe): PackagingLabelMeta {
  return {
    productTitle: recipe.name,
    servingsPerPackage: 1,
    netWeightGrams: null,
    permitType: 'P-IRT',
    permitNumber: '',
    halalNumber: '',
    producerName: '',
    producerAddress: '',
    batchCode: '',
    bestBeforeDate: '',
    customCompositionOverride: '',
    cleanCompositionForLabel: true,
    labelFormat: 'vertical',
    a4GridPreset: '2x3',
    showEnergyFromFat: true,
    showMicronutrients: true,
    showComposition: true,
    showCropMarks: true,
    showNutriLevelPreview: false,
  };
}

/**
 * Escapes XML special characters so arbitrary user packaging input never breaks SVG output.
 */
export function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Official PerBPOM No. 10/2026 Energy from Fat (Energi dari Lemak) calculation:
 * fat (g) * 9 kkal, rounded using BPOM energy rounding rules.
 */
export function computeEnergyFromFatKcal(fatGrams: number | null | undefined): number | null {
  if (fatGrams === null || fatGrams === undefined || !Number.isFinite(fatGrams)) return null;
  return roundBPOM(Math.max(0, fatGrams) * 9, 'energy');
}

/**
 * Cleans kitchen-style ingredient wording into concise PerBPOM No. 31/2018 official label names.
 */
export function cleanBpomCompositionName(rawName: string): string {
  const s = String(rawName || '').trim();
  if (!s) return '';
  if (/^air\s+matang|^air\s+bersih|^air\s*\/\s*kaldu/i.test(s)) return 'Air';
  if (/garam\s+(konsumsi\s+)?beryodium/i.test(s)) return 'Garam Konsumsi Beryodium';
  if (/kaldu\s+jamur/i.test(s)) return 'Bumbu Kaldu Jamur';
  if (/merica|lada\s+putih/i.test(s)) return 'Lada Putih Bubuk';
  if (/tepung\s+tapioka/i.test(s)) return 'Tepung Tapioka';
  if (/tepung\s+terigu/i.test(s)) return 'Tepung Terigu';
  if (/tepung\s+mocaf/i.test(s)) return 'Tepung Mocaf (Singkong Fermentasi)';
  return s
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\b(iris|petik muda|segar|halus|kering halus|plain|hangat)\b/gi, '')
    .replace(/\s*\/\s*[^,]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function buildFormattedCompositionItems(
  composition: CompositionAllergenResult,
  cleanForLabel: boolean
): Array<{ name: string; isAllergen: boolean }> {
  const seen = new Map<string, { name: string; isAllergen: boolean }>();
  for (const item of composition.compositionItems) {
    const labelName = cleanForLabel ? cleanBpomCompositionName(item.name) : item.name;
    if (!labelName) continue;
    const key = labelName.toLowerCase();
    const prev = seen.get(key);
    if (prev) {
      prev.isAllergen = prev.isAllergen || item.isAllergen;
    } else {
      seen.set(key, { name: labelName, isAllergen: item.isAllergen });
    }
  }
  return Array.from(seen.values());
}

/**
 * Educational Nutri-Level (FOPNL) preview based on sugar, saturated fat, and sodium per 100 g.
 * Strictly labeled as an educational early indicator, not an official BPOM grade issuance.
 */
export function computeNutriLevelPreview(
  per100g: DetailedNutritionResult['per100g']
): NutriLevelResult {
  const sugar = per100g.sugar ?? 0;
  const satFat = per100g.satFat ?? 0;
  const sodium = per100g.sodium ?? 0;

  let points = 0;
  if (sugar > 15) points += 3;
  else if (sugar > 8) points += 2;
  else if (sugar > 3) points += 1;

  if (satFat > 6) points += 3;
  else if (satFat > 3) points += 2;
  else if (satFat > 1.2) points += 1;

  if (sodium > 600) points += 3;
  else if (sodium > 350) points += 2;
  else if (sodium > 150) points += 1;

  if (points <= 1) {
    return {
      grade: 'A',
      label: 'Pilihan Sangat Baik',
      color: '#1E6B3B',
      bgColor: '#E5F3EA',
      reason: 'Gula, lemak jenuh, dan natrium per 100 g tergolong rendah.',
    };
  }
  if (points <= 3) {
    return {
      grade: 'B',
      label: 'Pilihan Baik',
      color: '#2F855A',
      bgColor: '#ECFDF5',
      reason: 'Keseimbangan GGL per 100 g cukup baik untuk konsumsi rutin.',
    };
  }
  if (points <= 6) {
    return {
      grade: 'C',
      label: 'Perhatikan Porsi',
      color: '#B45309',
      bgColor: '#FEF3C7',
      reason: 'Salah satu dari gula, lemak jenuh, atau natrium berada di level sedang.',
    };
  }
  return {
    grade: 'D',
    label: 'Tinggi GGL — Batasi',
    color: '#B91C1C',
    bgColor: '#FEE2E2',
    reason: 'Kandungan gula, lemak jenuh, atau natrium tinggi; pertimbangkan reformulasi.',
  };
}

export function getEffectiveNetWeight(
  nutrition: DetailedNutritionResult,
  meta: PackagingLabelMeta
): number {
  if (meta.netWeightGrams !== null && Number.isFinite(meta.netWeightGrams) && meta.netWeightGrams > 0) {
    return Math.round(meta.netWeightGrams);
  }
  const servings = Math.max(1, Math.round(meta.servingsPerPackage || 1));
  return Math.max(1, Math.round(nutrition.cookedWeightPerPortion * servings));
}

export function estimateLabelDimensionsMm(
  format: BpomLabelFormat,
  meta: PackagingLabelMeta
): LabelDimensions {
  switch (format) {
    case 'vertical': {
      const widthMm = 76;
      const heightMm =
        (meta.showMicronutrients ? 128 : 108) +
        (meta.showComposition ? 28 : 0) +
        (meta.producerName || meta.permitNumber || meta.halalNumber ? 22 : 0);
      const areaCm2 = Math.round(((widthMm * heightMm) / 100) * 10) / 10;
      return { widthMm, heightMm, areaCm2, isSmallPackage30Cm2: areaCm2 <= 30, pageCssSize: 'A4 portrait' };
    }
    case 'horizontal': {
      const widthMm = 148;
      const heightMm = 72 + (meta.showComposition ? 18 : 0);
      const areaCm2 = Math.round(((widthMm * heightMm) / 100) * 10) / 10;
      return { widthMm, heightMm, areaCm2, isSmallPackage30Cm2: areaCm2 <= 30, pageCssSize: 'A4 landscape' };
    }
    case 'linear': {
      const widthMm = 75;
      const heightMm = 36;
      const areaCm2 = Math.round(((widthMm * heightMm) / 100) * 10) / 10; // 27.0 cm² (<= 30 cm²)
      return { widthMm, heightMm, areaCm2, isSmallPackage30Cm2: true, pageCssSize: 'A4 portrait' };
    }
    case 'thermal_58': {
      const widthMm = 54;
      const heightMm = 118;
      const areaCm2 = Math.round(((widthMm * heightMm) / 100) * 10) / 10;
      return { widthMm, heightMm, areaCm2, isSmallPackage30Cm2: false, pageCssSize: '58mm auto' };
    }
    case 'thermal_80': {
      const widthMm = 74;
      const heightMm = 128;
      const areaCm2 = Math.round(((widthMm * heightMm) / 100) * 10) / 10;
      return { widthMm, heightMm, areaCm2, isSmallPackage30Cm2: false, pageCssSize: '80mm auto' };
    }
    case 'a4_sheet': {
      return { widthMm: 210, heightMm: 297, areaCm2: 623.7, isSmallPackage30Cm2: false, pageCssSize: 'A4 portrait' };
    }
    case 'mudah_card': {
      return { widthMm: 148, heightMm: 210, areaCm2: 310.8, isSmallPackage30Cm2: false, pageCssSize: 'A5 portrait' };
    }
  }
}

/**
 * Generates official PerBPOM No. 10/2026 Linear Format text for small packaging (<= 30 cm²)
 * or returnable glass bottles.
 */
export function buildLinearLabelText(input: BpomLabelRenderInput): string {
  const { nutrition, profile, composition, meta } = input;
  const servingG = Math.max(1, Math.round(nutrition.cookedWeightPerPortion));
  const servings = Math.max(1, Math.round(meta.servingsPerPackage || 1));
  const netWeight = getEffectiveNetWeight(nutrition, meta);
  const energyFromFat = computeEnergyFromFatKcal(nutrition.perPortion.fat);

  const fmtItem = (k: NutrientKey, labelOverride?: string) => {
    const val = formatBPOMVal(nutrition.perPortion[k], k);
    const metaInfo = NUTRIENT_META[k];
    const pct = metaInfo.showPct ? calcPctAKG(nutrition.perPortion[k], k, profile) : null;
    const lbl = labelOverride || metaInfo.label;
    return `${lbl} ${val}${pct !== null ? ` (${pct}% AKG)` : ''}`;
  };

  const parts = [
    `INFORMASI NILAI GIZI (${meta.productTitle || input.recipe.name}):`,
    `Takaran Saji ${servingG} g, ${servings} sajian/kemasan (Berat Bersih ${netWeight} g).`,
    `Jumlah per sajian: Energi Total ${formatBPOMVal(nutrition.perPortion.energy, 'energy')}`,
    meta.showEnergyFromFat && energyFromFat !== null ? `Energi dari Lemak ${energyFromFat} kkal` : '',
    fmtItem('fat'),
    fmtItem('satFat'),
    fmtItem('protein'),
    fmtItem('carbs'),
    fmtItem('fiber'),
    fmtItem('sugar'),
    fmtItem('sodium'),
  ].filter(Boolean);

  if (meta.showMicronutrients) {
    const microKeys = ['vitA', 'vitC', 'calcium', 'iron', 'zinc', 'potassium'] as const;
    const microParts = microKeys.map((k) => {
      const pct = calcPctAKG(nutrition.perPortion[k], k, profile);
      return `${MICRONUTRIENT_LABEL_NAMES[k]} ${pct !== null ? `${pct}%` : 't.d.*'}`;
    });
    parts.push(`Vitamin & Mineral (% AKG): ${microParts.join(', ')}.`);
  }

  if (meta.showComposition) {
    const compText =
      meta.customCompositionOverride.trim() ||
      buildFormattedCompositionItems(composition, meta.cleanCompositionForLabel)
        .map((c) => c.name)
        .join(', ');
    parts.push(`Komposisi: ${compText}.`);
    if (composition.allergens.length > 0) {
      parts.push(`Alergen: Mengandung ${composition.allergens.join(', ')}.`);
    }
  }

  const legalBits: string[] = [];
  if (meta.permitType !== 'none' && meta.permitNumber.trim()) {
    legalBits.push(`${meta.permitType}: ${meta.permitNumber.trim()}`);
  }
  if (meta.halalNumber.trim()) legalBits.push(`Halal ID: ${meta.halalNumber.trim()}`);
  if (meta.producerName.trim()) {
    legalBits.push(`Diproduksi oleh: ${meta.producerName.trim()}${meta.producerAddress.trim() ? `, ${meta.producerAddress.trim()}` : ''}`);
  }
  if (meta.batchCode.trim()) legalBits.push(`Kode Produksi: ${meta.batchCode.trim()}`);
  if (meta.bestBeforeDate.trim()) legalBits.push(`Baik digunakan sebelum: ${meta.bestBeforeDate.trim()}`);
  if (legalBits.length > 0) parts.push(legalBits.join(' | '));

  parts.push(profile.footnote);
  return parts.join(' ');
}

function wrapLines(text: string, maxChars: number): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildPackagingFooterLines(input: BpomLabelRenderInput, maxChars: number): string[] {
  const { meta, nutrition } = input;
  const netWeight = getEffectiveNetWeight(nutrition, meta);
  const rawLines: string[] = [`Berat Bersih: ${netWeight} g`];
  if (meta.permitType !== 'none' && meta.permitNumber.trim()) {
    rawLines.push(`${meta.permitType}: ${meta.permitNumber.trim()}`);
  }
  if (meta.halalNumber.trim()) {
    rawLines.push(`Sertifikat Halal: ${meta.halalNumber.trim()}`);
  }
  if (meta.producerName.trim()) {
    rawLines.push(
      `Diproduksi oleh: ${meta.producerName.trim()}${meta.producerAddress.trim() ? ` — ${meta.producerAddress.trim()}` : ''}`
    );
  }
  if (meta.batchCode.trim() || meta.bestBeforeDate.trim()) {
    const segs: string[] = [];
    if (meta.batchCode.trim()) segs.push(`Kode: ${meta.batchCode.trim()}`);
    if (meta.bestBeforeDate.trim()) segs.push(`Baik Sebelum: ${meta.bestBeforeDate.trim()}`);
    rawLines.push(segs.join(' | '));
  }
  return rawLines.flatMap((l) => wrapLines(l, maxChars));
}

function buildVerticalStickerSvgContent(
  input: BpomLabelRenderInput,
  widthPx: number,
  compact = false
): { innerSvg: string; heightPx: number } {
  const { nutrition, profile, composition, meta } = input;
  const pad = compact ? 10 : 16;
  const innerW = widthPx - pad * 2;
  const font = 'Plus Jakarta Sans, Arial, Helvetica, sans-serif';
  const mono = 'JetBrains Mono, Consolas, monospace';

  const servingG = Math.max(1, Math.round(nutrition.cookedWeightPerPortion));
  const servings = Math.max(1, Math.round(meta.servingsPerPackage || 1));
  const energyFromFat = computeEnergyFromFatKcal(nutrition.perPortion.fat);
  const titleText = meta.productTitle.trim() || input.recipe.name;

  const elements: string[] = [];
  let y = pad;

  // Title block
  const titleLines = wrapLines(titleText, compact ? 26 : 36);
  for (const line of titleLines.slice(0, 2)) {
    y += compact ? 12 : 14;
    elements.push(
      `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 10 : 12}" font-weight="700" fill="#181C19">${escapeXml(line)}</text>`
    );
  }
  y += compact ? 18 : 22;
  elements.push(
    `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 15 : 19}" font-weight="800" letter-spacing="-0.3" fill="#000000">INFORMASI NILAI GIZI</text>`
  );
  y += 6;
  elements.push(`<rect x="${pad}" y="${y}" width="${innerW}" height="3.5" fill="#000000" />`);
  y += compact ? 14 : 16;

  // Serving size & servings per package
  elements.push(
    `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 9.5 : 11}" fill="#000000">Takaran Saji</text>` +
    `<text x="${widthPx - pad}" y="${y}" text-anchor="end" font-family="${mono}" font-size="${compact ? 9.5 : 11}" font-weight="700" fill="#000000">${escapeXml(`${servingG} g (${profile.shortLabel})`)}</text>`
  );
  y += compact ? 13 : 15;
  elements.push(
    `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 9.5 : 11}" fill="#000000">Jumlah Sajian per Kemasan</text>` +
    `<text x="${widthPx - pad}" y="${y}" text-anchor="end" font-family="${mono}" font-size="${compact ? 9.5 : 11}" font-weight="700" fill="#000000">${servings}</text>`
  );
  y += 5;
  elements.push(`<rect x="${pad}" y="${y}" width="${innerW}" height="2" fill="#000000" />`);
  y += compact ? 12 : 14;

  // Amount per serving header
  elements.push(
    `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 8.5 : 9.5}" font-weight="800" fill="#000000">JUMLAH PER SAJIAN</text>`
  );
  y += compact ? 15 : 18;

  // Energy Total
  elements.push(
    `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 11.5 : 13.5}" font-weight="800" fill="#000000">Energi Total</text>` +
    `<text x="${widthPx - pad}" y="${y}" text-anchor="end" font-family="${mono}" font-size="${compact ? 12.5 : 15}" font-weight="800" fill="#000000">${escapeXml(formatBPOMVal(nutrition.perPortion.energy, 'energy'))}</text>`
  );

  if (meta.showEnergyFromFat && energyFromFat !== null) {
    y += compact ? 12 : 14;
    elements.push(
      `<text x="${pad + 10}" y="${y}" font-family="${font}" font-size="${compact ? 9 : 10.5}" fill="#181C19">Energi dari Lemak</text>` +
      `<text x="${widthPx - pad}" y="${y}" text-anchor="end" font-family="${mono}" font-size="${compact ? 9 : 10.5}" font-weight="600" fill="#181C19">${escapeXml(`${energyFromFat} kkal`)}</text>`
    );
  }
  y += 6;
  elements.push(`<rect x="${pad}" y="${y}" width="${innerW}" height="3" fill="#000000" />`);
  y += compact ? 12 : 14;

  // % AKG header
  elements.push(
    `<text x="${widthPx - pad}" y="${y}" text-anchor="end" font-family="${font}" font-size="${compact ? 8.5 : 10}" font-weight="800" fill="#000000">% AKG*</text>`
  );
  y += 4;
  elements.push(`<line x1="${pad}" y1="${y}" x2="${widthPx - pad}" y2="${y}" stroke="#000000" stroke-width="1" />`);

  // Mandatory nutrient rows
  const macroKeys: NutrientKey[] = ['fat', 'satFat', 'protein', 'carbs', 'fiber', 'sugar', 'sodium'];
  for (const k of macroKeys) {
    const m = NUTRIENT_META[k];
    const isSub = k === 'satFat' || k === 'fiber' || k === 'sugar';
    const valStr = formatBPOMVal(nutrition.perPortion[k], k);
    const pct = m.showPct ? calcPctAKG(nutrition.perPortion[k], k, profile) : null;
    const pctStr = pct !== null ? `${pct}%` : m.showPct ? 't.d.*' : '';
    y += compact ? 14 : 17;
    elements.push(
      `<text x="${pad + (isSub ? 12 : 0)}" y="${y}" font-family="${font}" font-size="${compact ? 9.5 : 11}" font-weight="${isSub ? '400' : '700'}" fill="#000000">${escapeXml(m.label)} <tspan font-family="${mono}" font-weight="400">${escapeXml(valStr)}</tspan></text>` +
      (pctStr
        ? `<text x="${widthPx - pad}" y="${y}" text-anchor="end" font-family="${mono}" font-size="${compact ? 9.5 : 11}" font-weight="700" fill="#000000">${escapeXml(pctStr)}</text>`
        : '')
    );
    y += 4;
    elements.push(`<line x1="${pad}" y1="${y}" x2="${widthPx - pad}" y2="${y}" stroke="#D4D4D8" stroke-width="0.7" />`);
  }

  // Micronutrients 2-column grid
  if (meta.showMicronutrients) {
    elements.push(`<rect x="${pad}" y="${y}" width="${innerW}" height="1.8" fill="#000000" />`);
    const microKeys = ['vitA', 'vitC', 'calcium', 'iron', 'zinc', 'potassium'] as const;
    const halfW = innerW / 2 - 6;
    for (let i = 0; i < microKeys.length; i += 2) {
      y += compact ? 13 : 15;
      const k1 = microKeys[i];
      const k2 = microKeys[i + 1];
      const p1 = calcPctAKG(nutrition.perPortion[k1], k1, profile);
      const p2 = calcPctAKG(nutrition.perPortion[k2], k2, profile);
      elements.push(
        `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 8.5 : 9.8}" fill="#000000">${escapeXml(MICRONUTRIENT_LABEL_NAMES[k1])}</text>` +
        `<text x="${pad + halfW}" y="${y}" text-anchor="end" font-family="${mono}" font-size="${compact ? 8.5 : 9.8}" font-weight="700" fill="#000000">${p1 !== null ? `${p1}%` : 't.d.*'}</text>` +
        `<text x="${pad + halfW + 12}" y="${y}" font-family="${font}" font-size="${compact ? 8.5 : 9.8}" fill="#000000">${escapeXml(MICRONUTRIENT_LABEL_NAMES[k2])}</text>` +
        `<text x="${widthPx - pad}" y="${y}" text-anchor="end" font-family="${mono}" font-size="${compact ? 8.5 : 9.8}" font-weight="700" fill="#000000">${p2 !== null ? `${p2}%` : 't.d.*'}</text>`
      );
    }
    y += 6;
  }

  // Footnote
  elements.push(`<line x1="${pad}" y1="${y}" x2="${widthPx - pad}" y2="${y}" stroke="#000000" stroke-width="1" />`);
  const footLines = wrapLines(profile.footnote, compact ? 38 : 54);
  for (const line of footLines) {
    y += compact ? 10 : 11.5;
    elements.push(
      `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 7.2 : 8.2}" fill="#3F3F46">${escapeXml(line)}</text>`
    );
  }

  // Optional Nutri-Level educational preview badge
  if (meta.showNutriLevelPreview) {
    const nl = computeNutriLevelPreview(nutrition.per100g);
    y += 8;
    const boxH = compact ? 22 : 26;
    elements.push(
      `<rect x="${pad}" y="${y}" width="${innerW}" height="${boxH}" rx="4" fill="#F4F4F5" stroke="#000000" stroke-width="1" />` +
      `<text x="${pad + 8}" y="${y + (compact ? 14 : 17)}" font-family="${font}" font-size="${compact ? 8.5 : 10}" font-weight="800" fill="#000000">ESTIMASI NUTRI-LEVEL: GRADE ${nl.grade} (${escapeXml(nl.label)})</text>`
    );
    y += boxH + 4;
  }

  // Composition & Allergens (PerBPOM No. 31/2018)
  if (meta.showComposition) {
    y += 6;
    elements.push(`<rect x="${pad}" y="${y}" width="${innerW}" height="1.5" fill="#000000" />`);
    const compText =
      meta.customCompositionOverride.trim() ||
      buildFormattedCompositionItems(composition, meta.cleanCompositionForLabel)
        .map((c) => (c.isAllergen ? c.name.toUpperCase() : c.name))
        .join(', ');
    const compLines = wrapLines(`KOMPOSISI: ${compText}.`, compact ? 38 : 52);
    for (const line of compLines) {
      y += compact ? 10.5 : 12;
      elements.push(
        `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 7.8 : 9}" fill="#000000">${escapeXml(line)}</text>`
      );
    }
    const allergenMsg =
      composition.allergens.length > 0
        ? `Informasi Alergen: Mengandung ${composition.allergens.join(', ')}.`
        : 'Informasi Alergen: Tidak terdeteksi 11 alergen wajib pada bahan terdaftar.';
    const alLines = wrapLines(allergenMsg, compact ? 38 : 52);
    for (const line of alLines) {
      y += compact ? 10.5 : 12;
      elements.push(
        `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 7.8 : 9}" font-weight="700" fill="#000000">${escapeXml(line)}</text>`
      );
    }
  }

  // Packaging metadata footer (Net weight, P-IRT/MD, Halal, Producer, Batch, Best Before)
  const footerLines = buildPackagingFooterLines(input, compact ? 38 : 52);
  if (footerLines.length > 0) {
    y += 6;
    elements.push(`<line x1="${pad}" y1="${y}" x2="${widthPx - pad}" y2="${y}" stroke="#000000" stroke-width="0.8" stroke-dasharray="3 2" />`);
    for (const line of footerLines) {
      y += compact ? 10.5 : 12;
      elements.push(
        `<text x="${pad}" y="${y}" font-family="${font}" font-size="${compact ? 7.8 : 8.8}" font-weight="600" fill="#181C19">${escapeXml(line)}</text>`
      );
    }
  }

  const heightPx = Math.ceil(y + pad);
  const border = `<rect x="2" y="2" width="${widthPx - 4}" height="${heightPx - 4}" rx="6" fill="#FFFFFF" stroke="#000000" stroke-width="2" />`;
  return {
    innerSvg: border + elements.join(''),
    heightPx,
  };
}

function buildHorizontalSvg(input: BpomLabelRenderInput): string {
  const { nutrition, profile, composition, meta } = input;
  const widthPx = 620;
  const pad = 16;
  const font = 'Plus Jakarta Sans, Arial, Helvetica, sans-serif';
  const mono = 'JetBrains Mono, Consolas, monospace';
  const servingG = Math.max(1, Math.round(nutrition.cookedWeightPerPortion));
  const servings = Math.max(1, Math.round(meta.servingsPerPackage || 1));
  const energyFromFat = computeEnergyFromFatKcal(nutrition.perPortion.fat);

  const leftColW = 195;
  const midX = pad + leftColW + 14;
  const midW = 185;
  const rightX = midX + midW + 14;
  const rightW = widthPx - pad - rightX;

  const els: string[] = [];

  // Left Column: Header + Energy + Servings
  els.push(
    `<text x="${pad}" y="34" font-family="${font}" font-size="16" font-weight="800" fill="#000000">INFORMASI</text>` +
    `<text x="${pad}" y="52" font-family="${font}" font-size="16" font-weight="800" fill="#000000">NILAI GIZI</text>` +
    `<text x="${pad}" y="68" font-family="${font}" font-size="9.5" font-weight="700" fill="#3F3F46">${escapeXml((meta.productTitle || input.recipe.name).slice(0, 32))}</text>` +
    `<rect x="${pad}" y="76" width="${leftColW}" height="2.5" fill="#000000" />` +
    `<text x="${pad}" y="93" font-family="${font}" font-size="10" fill="#000000">Takaran Saji: <tspan font-family="${mono}" font-weight="700">${servingG} g</tspan></text>` +
    `<text x="${pad}" y="108" font-family="${font}" font-size="10" fill="#000000">Sajian/Kemasan: <tspan font-family="${mono}" font-weight="700">${servings}</tspan></text>` +
    `<rect x="${pad}" y="116" width="${leftColW}" height="2" fill="#000000" />` +
    `<text x="${pad}" y="135" font-family="${font}" font-size="11.5" font-weight="800" fill="#000000">Energi Total</text>` +
    `<text x="${pad + leftColW}" y="135" text-anchor="end" font-family="${mono}" font-size="13" font-weight="800" fill="#000000">${escapeXml(formatBPOMVal(nutrition.perPortion.energy, 'energy'))}</text>`
  );
  if (meta.showEnergyFromFat && energyFromFat !== null) {
    els.push(
      `<text x="${pad}" y="150" font-family="${font}" font-size="9.5" fill="#181C19">Energi dari Lemak</text>` +
      `<text x="${pad + leftColW}" y="150" text-anchor="end" font-family="${mono}" font-size="9.5" font-weight="600" fill="#181C19">${energyFromFat} kkal</text>`
    );
  }

  // Vertical column dividers
  els.push(`<line x1="${midX - 7}" y1="16" x2="${midX - 7}" y2="190" stroke="#000000" stroke-width="1.2" />`);
  els.push(`<line x1="${rightX - 7}" y1="16" x2="${rightX - 7}" y2="190" stroke="#000000" stroke-width="1.2" />`);

  // Middle Column: Fat, SatFat, Protein, Carbs
  const col1Keys: NutrientKey[] = ['fat', 'satFat', 'protein', 'carbs'];
  els.push(
    `<text x="${midX}" y="28" font-family="${font}" font-size="9" font-weight="800" fill="#000000">Jumlah / Sajian</text>` +
    `<text x="${midX + midW}" y="28" text-anchor="end" font-family="${font}" font-size="9" font-weight="800" fill="#000000">% AKG*</text>` +
    `<rect x="${midX}" y="33" width="${midW}" height="2" fill="#000000" />`
  );
  col1Keys.forEach((k, idx) => {
    const ry = 54 + idx * 28;
    const m = NUTRIENT_META[k];
    const pct = m.showPct ? calcPctAKG(nutrition.perPortion[k], k, profile) : null;
    els.push(
      `<text x="${midX + (k === 'satFat' ? 10 : 0)}" y="${ry}" font-family="${font}" font-size="10.5" font-weight="${k === 'satFat' ? '400' : '700'}" fill="#000000">${escapeXml(m.label)} <tspan font-family="${mono}" font-weight="400">${escapeXml(formatBPOMVal(nutrition.perPortion[k], k))}</tspan></text>` +
      `<text x="${midX + midW}" y="${ry}" text-anchor="end" font-family="${mono}" font-size="10.5" font-weight="700" fill="#000000">${pct !== null ? `${pct}%` : 't.d.*'}</text>` +
      `<line x1="${midX}" y1="${ry + 8}" x2="${midX + midW}" y2="${ry + 8}" stroke="#D4D4D8" stroke-width="0.8" />`
    );
  });

  // Right Column: Fiber, Sugar, Sodium + Micronutrients summary
  const col2Keys: NutrientKey[] = ['fiber', 'sugar', 'sodium'];
  els.push(
    `<text x="${rightX}" y="28" font-family="${font}" font-size="9" font-weight="800" fill="#000000">Jumlah / Sajian</text>` +
    `<text x="${rightX + rightW}" y="28" text-anchor="end" font-family="${font}" font-size="9" font-weight="800" fill="#000000">% AKG*</text>` +
    `<rect x="${rightX}" y="33" width="${rightW}" height="2" fill="#000000" />`
  );
  col2Keys.forEach((k, idx) => {
    const ry = 54 + idx * 28;
    const m = NUTRIENT_META[k];
    const pct = m.showPct ? calcPctAKG(nutrition.perPortion[k], k, profile) : null;
    els.push(
      `<text x="${rightX}" y="${ry}" font-family="${font}" font-size="10.5" font-weight="${k === 'sodium' ? '700' : '600'}" fill="#000000">${escapeXml(m.label)} <tspan font-family="${mono}" font-weight="400">${escapeXml(formatBPOMVal(nutrition.perPortion[k], k))}</tspan></text>` +
      (m.showPct
        ? `<text x="${rightX + rightW}" y="${ry}" text-anchor="end" font-family="${mono}" font-size="10.5" font-weight="700" fill="#000000">${pct !== null ? `${pct}%` : 't.d.*'}</text>`
        : '') +
      `<line x1="${rightX}" y1="${ry + 8}" x2="${rightX + rightW}" y2="${ry + 8}" stroke="#D4D4D8" stroke-width="0.8" />`
    );
  });

  if (meta.showMicronutrients) {
    const microSummary = (['vitA', 'vitC', 'calcium', 'iron', 'zinc'] as const)
      .map((k) => {
        const pct = calcPctAKG(nutrition.perPortion[k], k, profile);
        return `${MICRONUTRIENT_LABEL_NAMES[k]} ${pct !== null ? `${pct}%` : 't.d.'}`;
      })
      .join(' · ');
    const mLines = wrapLines(microSummary, 32);
    mLines.forEach((line, i) => {
      els.push(
        `<text x="${rightX}" y="${142 + i * 13}" font-family="${font}" font-size="8.8" fill="#181C19">${escapeXml(line)}</text>`
      );
    });
  }

  // Bottom full-width strip: Footnote + Composition + Packaging meta
  let y = 198;
  els.push(`<rect x="${pad}" y="${y}" width="${widthPx - pad * 2}" height="1.5" fill="#000000" />`);
  for (const line of wrapLines(profile.footnote, 108)) {
    y += 12;
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="8.2" fill="#3F3F46">${escapeXml(line)}</text>`);
  }
  if (meta.showComposition) {
    const compText =
      meta.customCompositionOverride.trim() ||
      buildFormattedCompositionItems(composition, meta.cleanCompositionForLabel)
        .map((c) => (c.isAllergen ? c.name.toUpperCase() : c.name))
        .join(', ');
    for (const line of wrapLines(`KOMPOSISI: ${compText}. ${composition.allergens.length > 0 ? `Alergen: Mengandung ${composition.allergens.join(', ')}.` : ''}`, 102)) {
      y += 12;
      els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="8.8" fill="#000000">${escapeXml(line)}</text>`);
    }
  }
  const footerLines = buildPackagingFooterLines(input, 102);
  for (const line of footerLines) {
    y += 12;
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="8.5" font-weight="600" fill="#181C19">${escapeXml(line)}</text>`);
  }

  const heightPx = Math.ceil(y + pad);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}"><rect x="2" y="2" width="${widthPx - 4}" height="${heightPx - 4}" rx="6" fill="#FFFFFF" stroke="#000000" stroke-width="2" />${els.join('')}</svg>`;
}

function buildLinearSvg(input: BpomLabelRenderInput): string {
  const widthPx = 420;
  const pad = 12;
  const font = 'Plus Jakarta Sans, Arial, Helvetica, sans-serif';
  const linearText = buildLinearLabelText(input);
  const lines = wrapLines(linearText, 72);
  let y = pad + 12;
  const els: string[] = [];
  els.push(
    `<text x="${pad}" y="${y}" font-family="${font}" font-size="10.5" font-weight="800" fill="#000000">FORMAT LINEAR PERBPOM NO. 10/2026 (KEMASAN ≤ 30 cm²)</text>`
  );
  y += 5;
  els.push(`<rect x="${pad}" y="${y}" width="${widthPx - pad * 2}" height="1.5" fill="#000000" />`);
  for (const line of lines) {
    y += 12.5;
    els.push(
      `<text x="${pad}" y="${y}" font-family="${font}" font-size="8.8" fill="#000000">${escapeXml(line)}</text>`
    );
  }
  const heightPx = Math.ceil(y + pad);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}"><rect x="1.5" y="1.5" width="${widthPx - 3}" height="${heightPx - 3}" rx="4" fill="#FFFFFF" stroke="#000000" stroke-width="1.8" />${els.join('')}</svg>`;
}

function buildA4MultiUpSvg(input: BpomLabelRenderInput): string {
  const preset: A4StickerGridPreset = input.meta.a4GridPreset || '2x3';
  const cols = 2;
  const rows = preset === '2x2' ? 2 : preset === '2x3' ? 3 : 4;
  // A4 aspect ratio: 794 x 1123 px (@96dpi)
  const pageW = 794;
  const pageH = 1123;
  const margin = 28;
  const gap = 16;
  const cellW = (pageW - margin * 2 - gap * (cols - 1)) / cols;
  const cellH = (pageH - margin * 2 - gap * (rows - 1)) / rows;

  const stickerBaseW = 310;
  const sticker = buildVerticalStickerSvgContent(input, stickerBaseW, rows >= 3);
  const scale = Math.min((cellW - 8) / stickerBaseW, (cellH - 8) / sticker.heightPx);
  const renderedW = stickerBaseW * scale;
  const renderedH = sticker.heightPx * scale;

  const parts: string[] = [
    `<rect x="0" y="0" width="${pageW}" height="${pageH}" fill="#FFFFFF" />`,
  ];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = margin + c * (cellW + gap);
      const cy = margin + r * (cellH + gap);
      const ox = cx + (cellW - renderedW) / 2;
      const oy = cy + (cellH - renderedH) / 2;

      if (input.meta.showCropMarks) {
        const m = 7;
        parts.push(
          `<g stroke="#71717A" stroke-width="0.8">` +
            `<line x1="${cx - m}" y1="${cy}" x2="${cx}" y2="${cy}" />` +
            `<line x1="${cx}" y1="${cy - m}" x2="${cx}" y2="${cy}" />` +
            `<line x1="${cx + cellW}" y1="${cy}" x2="${cx + cellW + m}" y2="${cy}" />` +
            `<line x1="${cx + cellW}" y1="${cy - m}" x2="${cx + cellW}" y2="${cy}" />` +
            `<line x1="${cx - m}" y1="${cy + cellH}" x2="${cx}" y2="${cy + cellH}" />` +
            `<line x1="${cx}" y1="${cy + cellH}" x2="${cx}" y2="${cy + cellH + m}" />` +
            `<line x1="${cx + cellW}" y1="${cy + cellH}" x2="${cx + cellW + m}" y2="${cy + cellH}" />` +
            `<line x1="${cx + cellW}" y1="${cy + cellH}" x2="${cx + cellW}" y2="${cy + cellH + m}" />` +
          `</g>`
        );
      }

      parts.push(
        `<g transform="translate(${ox.toFixed(1)}, ${oy.toFixed(1)}) scale(${scale.toFixed(4)})">${sticker.innerSvg}</g>`
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${pageW}" height="${pageH}" viewBox="0 0 ${pageW} ${pageH}">${parts.join('')}</svg>`;
}

function buildMudahCardSvg(input: BpomLabelRenderInput): string {
  const { recipe, profile, nutrition, trafficLight, meta } = input;
  const widthPx = 440;
  const pad = 22;
  const font = 'Plus Jakarta Sans, Arial, Helvetica, sans-serif';
  const mono = 'JetBrains Mono, Consolas, monospace';
  const title = meta.productTitle.trim() || recipe.name;
  const els: string[] = [];
  let y = pad + 18;

  els.push(
    `<text x="${pad}" y="${y}" font-family="${font}" font-size="11" font-weight="800" fill="#1E6B3B">KARTU RINGKASAN GIZI KELUARGA · NUTRI-LOKAL</text>`
  );
  for (const line of wrapLines(title, 30).slice(0, 2)) {
    y += 24;
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="19" font-weight="800" fill="#181C19">${escapeXml(line)}</text>`);
  }
  y += 18;
  els.push(
    `<text x="${pad}" y="${y}" font-family="${font}" font-size="12" fill="#525853">Takaran 1 porsi (~${Math.round(nutrition.cookedWeightPerPortion)} g matang) · Acuan ${escapeXml(profile.shortLabel)}</text>`
  );
  y += 14;
  els.push(`<line x1="${pad}" y1="${y}" x2="${widthPx - pad}" y2="${y}" stroke="#DDD6C8" stroke-width="1.5" />`);
  y += 22;

  // Big key stats row
  const stats = [
    { label: 'Energi', val: formatBPOMVal(nutrition.perPortion.energy, 'energy') },
    { label: 'Protein', val: formatBPOMVal(nutrition.perPortion.protein, 'protein') },
    { label: 'Zat Besi', val: formatBPOMVal(nutrition.perPortion.iron, 'iron') },
  ];
  const boxW = (widthPx - pad * 2 - 16) / 3;
  stats.forEach((s, idx) => {
    const bx = pad + idx * (boxW + 8);
    els.push(
      `<rect x="${bx}" y="${y}" width="${boxW}" height="56" rx="10" fill="#F7F4EE" stroke="#DDD6C8" stroke-width="1" />` +
      `<text x="${bx + 10}" y="${y + 20}" font-family="${font}" font-size="10.5" font-weight="700" fill="#525853">${s.label}</text>` +
      `<text x="${bx + 10}" y="${y + 42}" font-family="${mono}" font-size="15" font-weight="800" fill="#181C19">${escapeXml(s.val)}</text>`
    );
  });
  y += 74;

  // Traffic-light GGL rows (multi-line wrapped so sentences never clip mid-word)
  for (const item of trafficLight) {
    const fill = item.level === 'hijau' ? '#E5F3EA' : item.level === 'kuning' ? '#FEF3C7' : item.level === 'merah' ? '#FEE2E2' : '#EFEAE0';
    const textCol = item.level === 'hijau' ? '#1E6B3B' : item.level === 'kuning' ? '#92400E' : item.level === 'merah' ? '#991B1B' : '#525853';
    const expLines = wrapLines(item.explanation, 60).slice(0, 2);
    const boxH = 30 + expLines.length * 13 + 8;
    const expSvg = expLines
      .map(
        (line, idx) =>
          `<text x="${pad + 14}" y="${y + 36 + idx * 13}" font-family="${font}" font-size="9.5" fill="#181C19">${escapeXml(line)}</text>`
      )
      .join('');
    els.push(
      `<rect x="${pad}" y="${y}" width="${widthPx - pad * 2}" height="${boxH}" rx="10" fill="${fill}" />` +
      `<text x="${pad + 14}" y="${y + 20}" font-family="${font}" font-size="12" font-weight="800" fill="#181C19">${escapeXml(item.label)}: <tspan font-family="${mono}">${escapeXml(item.valueLabel)}</tspan></text>` +
      `<text x="${widthPx - pad - 14}" y="${y + 20}" text-anchor="end" font-family="${font}" font-size="12" font-weight="800" fill="${textCol}">${escapeXml(item.statusWord)}</text>` +
      expSvg
    );
    y += boxH + 8;
  }

  y += 8;
  for (const line of wrapLines(profile.footnote, 64)) {
    y += 12;
    els.push(`<text x="${pad}" y="${y}" font-family="${font}" font-size="8.5" fill="#525853">${escapeXml(line)}</text>`);
  }

  const heightPx = Math.ceil(y + pad);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}"><rect x="2" y="2" width="${widthPx - 4}" height="${heightPx - 4}" rx="16" fill="#FFFFFF" stroke="#1E6B3B" stroke-width="2" />${els.join('')}</svg>`;
}

/**
 * Generates clean, print-ready vector SVG for any supported PerBPOM No. 10/2026 format.
 */
export function generateBpomLabelSvg(input: BpomLabelRenderInput): string {
  const format = input.meta.labelFormat;
  if (format === 'horizontal') return buildHorizontalSvg(input);
  if (format === 'linear') return buildLinearSvg(input);
  if (format === 'a4_sheet') return buildA4MultiUpSvg(input);
  if (format === 'mudah_card') return buildMudahCardSvg(input);

  const widthPx = format === 'thermal_58' ? 236 : format === 'thermal_80' ? 310 : 340;
  const compact = format === 'thermal_58';
  const { innerSvg, heightPx } = buildVerticalStickerSvgContent(input, widthPx, compact);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">${innerSvg}</svg>`;
}

/**
 * Downloads an SVG string directly as a vector `.svg` file.
 */
export function downloadSvgFile(svgMarkup: string, filename: string): void {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Rasterizes the vector SVG onto an offscreen HTML5 Canvas at ~300 DPI scale (3.125x)
 * and triggers a crisp `.png` file download completely offline.
 */
export async function downloadPngFromSvg(
  svgMarkup: string,
  filename: string,
  dpiScale = 3.125
): Promise<boolean> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const widthMatch = svgMarkup.match(/width="(\d+(?:\.\d+)?)"/);
  const heightMatch = svgMarkup.match(/height="(\d+(?:\.\d+)?)"/);
  const w = Number(widthMatch?.[1] || 340);
  const h = Number(heightMatch?.[1] || 480);

  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = (err) => reject(err);
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * dpiScale);
    canvas.height = Math.round(h * dpiScale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(dpiScale, dpiScale);
    ctx.drawImage(img, 0, 0, w, h);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    a.click();
    return true;
  } finally {
    URL.revokeObjectURL(url);
  }
}
