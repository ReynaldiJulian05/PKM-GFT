export type UiMode = 'mudah' | 'umkm';
export type FontScalePreset = 'normal' | 'besar' | 'sangat_besar';
export type MainTab = 'resep' | 'belanja' | 'bahan' | 'gizi';
export type UnitDisplayMode = 'metric' | 'urt';
export type WeightMode = 'bdd_net' | 'market_gross';
export type ConsumerGroupId = 'anak_1_3' | 'anak_4_6' | 'anak_4_9' | 'anak_7_9' | 'umum';
export type CookingMethodId = 'kukus' | 'rebus' | 'panggang' | 'tumis' | 'goreng' | 'mentah';

export type NutrientKey =
  | 'energy' | 'fat' | 'satFat' | 'transFat' | 'cholesterol'
  | 'protein' | 'carbs' | 'fiber' | 'sugar' | 'sodium'
  | 'vitA' | 'vitB1' | 'vitB2' | 'vitB3' | 'vitB6' | 'vitB9' | 'vitB12' | 'vitC' | 'vitD' | 'vitE'
  | 'calcium' | 'iron' | 'zinc' | 'potassium' | 'phosphorus' | 'magnesium' | 'iodine';

export type ProximateExtraKey =
  | 'water' | 'ash' | 'retinolMcg' | 'betaCaroteneMcg' | 'totalCaroteneMcg' | 'copper';

export type AllNutrientFieldKey = NutrientKey | ProximateExtraKey;

export type NutrientRecord = Partial<Record<AllNutrientFieldKey, number | null>>;
export type NutrientValueType = 'analytical' | 'sni_standard' | 'imputed' | 'borrowed' | 'label_tier2' | 'community_tier5';

export interface BpomMetadata {
  type: string;
  regNumber: string | null;
  regCategory: 'MD' | 'ML' | 'P-IRT' | null;
  productNameOfficial: string;
  brand: string;
  packaging: string | null;
  registrant: string | null;
  registrantLocation: string | null;
  issuedDate: string | null;
  validUntil: string | null;
  issuedBy: string | null;
  rawComposition: string | null;
  searchUrl: string;
  verifiedAt: string | null;
  verificationMethod: string;
}

export interface Ingredient {
  id: string;
  name: string;
  aliases: string[];
  tkpiCode: string | null;
  tkpiOldCode: string | null;
  tkpiGroup: string | null;
  latinName: string;
  englishName: string;
  tkpiSource: string;
  valueType: NutrientValueType;
  bddPercent: number;
  fiberTypeNote: string;
  ralatNote: string;
  halalStatus: 'halal_natural' | 'check_halal_cert' | 'halal_certified' | 'non_halal';
  category: string;
  group: 'utama' | 'bumbu' | string;
  isPackaged: boolean;
  isNaturallyHighSodium?: boolean;
  composition: string;
  allergens: string[];
  urtRatio: number;
  urtUnit: string;
  isLiquid: boolean;
  densityGPerMl: number;
  pricePerKg: number;
  coopDiscount: number;
  shelfLife: string;
  color: string;
  iconType: string;
  sourceTier: 1 | 2 | 3 | 4 | 5;
  sourceType: 'tkpi' | 'bpom_label' | 'usda' | 'off' | 'custom' | string;
  sourceLabel: string;
  sourceUrl: string;
  verifiedAt: string;
  bpom: BpomMetadata;
  nutrientValueTypes: Partial<Record<AllNutrientFieldKey, NutrientValueType>>;
  nutrientsPer100g: NutrientRecord;
  isCustom?: boolean;
}

export interface RecipeIngredientItem {
  id: string;
  gramsPerPortion: number;
  role?: string;
  note?: string;
}

export interface RecipeStep {
  title: string;
  desc: string;
  timerMin?: number;
}

export interface RecipeBaseline {
  name: string;
  servingWeightG: number;
  note: string;
  nutrientsPerPortion: Partial<Record<NutrientKey, number | null>>;
}

export interface Recipe {
  id: string;
  name: string;
  shortName: string;
  category: string;
  regionTag?: string;
  tagline: string;
  description: string;
  prepTimeMin: number;
  cookTimeMin: number;
  cookingMethod: CookingMethodId;
  yieldFactor: number;
  defaultPortions: number;
  servingLabel: string;
  servingDesc: string;
  isCustom?: boolean;
  isImported?: boolean;
  sourceUrl?: string;
  sourceName?: string;
  ingredients: RecipeIngredientItem[];
  steps: RecipeStep[];
  baseline?: RecipeBaseline;
  reformulationHighlights?: string[];
  childTips?: string;
}

export interface ConsumerProfile {
  id: ConsumerGroupId;
  broad: 'child' | 'umum';
  label: string;
  shortLabel: string;
  unitNoun: string;
  servingTag: string;
  scale: number;
  energyRef: number;
  gglMax: { sugar: number; sodium: number; fat: number };
  cdrrSodium: number;
  sourceRef: string;
  footnote: string;
  akg: Record<NutrientKey, number>;
}

export interface BatchPlanItem {
  recipeId: string;
  portions: number;
  consumerGroup: ConsumerGroupId;
}

export interface HppSettings {
  packagingPerUnit: number;
  energyAndGasPerBatch: number;
  laborPerBatch: number;
  overheadPercent: number;
  targetMarginPercent: number;
  useCoopDiscount: boolean;
}

export interface AppSettings {
  uiMode: UiMode;
  fontScale: FontScalePreset;
  halalFilterEnabled: boolean;
  usdaApiKey: string;
  consumerGroup: ConsumerGroupId;
  unitMode: UnitDisplayMode;
  weightMode: WeightMode;
  portions: number;
  activeRecipeId: string;
  selectedProvinceId: string;
}

export interface TrafficLightMetric {
  key: 'sugar' | 'sodium' | 'fat';
  label: string;
  valueLabel: string;
  level: 'hijau' | 'kuning' | 'merah' | 'td';
  statusWord: string;
  explanation: string;
  pctDaily: number | null;
}

export interface SelfTestResult {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export type BpomLabelFormat =
  | 'vertical'
  | 'horizontal'
  | 'linear'
  | 'a4_sheet'
  | 'thermal_58'
  | 'thermal_80'
  | 'mudah_card';

export type A4StickerGridPreset = '2x2' | '2x3' | '2x4';
export type BpomPermitType = 'P-IRT' | 'BPOM RI MD' | 'BPOM RI ML' | 'none';

export interface PackagingLabelMeta {
  productTitle: string;
  servingsPerPackage: number;
  netWeightGrams: number | null; // null => auto computed from servingWeight * servingsPerPackage
  permitType: BpomPermitType;
  permitNumber: string;
  halalNumber: string;
  producerName: string;
  producerAddress: string;
  batchCode: string;
  bestBeforeDate: string;
  customCompositionOverride: string;
  cleanCompositionForLabel: boolean;
  labelFormat: BpomLabelFormat;
  a4GridPreset: A4StickerGridPreset;
  showEnergyFromFat: boolean;
  showMicronutrients: boolean;
  showComposition: boolean;
  showCropMarks: boolean;
  showNutriLevelPreview: boolean;
}

