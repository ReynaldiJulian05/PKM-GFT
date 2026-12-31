import type {
  ConsumerGroupId,
  ConsumerProfile,
  CookingMethodId,
  NutrientKey,
  ProximateExtraKey,
} from '../types';

export const ALL_NUTRIENT_KEYS: NutrientKey[] = [
  'energy', 'fat', 'satFat', 'transFat', 'cholesterol',
  'protein', 'carbs', 'fiber', 'sugar', 'sodium',
  'vitA', 'vitB1', 'vitB2', 'vitB3', 'vitB6', 'vitB9', 'vitB12', 'vitC', 'vitD', 'vitE',
  'calcium', 'iron', 'zinc', 'potassium', 'phosphorus', 'magnesium', 'iodine',
];

export const MANDATORY_NUTRIENT_KEYS: NutrientKey[] = [
  'energy', 'fat', 'satFat', 'protein', 'carbs', 'sugar', 'sodium',
];

export const PROXIMATE_EXTRA_KEYS: ProximateExtraKey[] = [
  'water', 'ash', 'retinolMcg', 'betaCaroteneMcg', 'totalCaroteneMcg', 'copper',
];

export const BORROWED_SUPPLEMENT_KEYS = new Set<string>([
  'satFat', 'transFat', 'cholesterol', 'sugar',
  'vitB6', 'vitB9', 'vitB12', 'vitD', 'vitE', 'magnesium', 'iodine',
]);

export interface NutrientMetaItem {
  label: string;
  unit: string;
  group: 'makro' | 'vitamin' | 'mineral';
  roundInt: boolean;
  zeroMax: number | null;
  mandatory: boolean;
  showPct: boolean;
}

export const NUTRIENT_META: Record<NutrientKey, NutrientMetaItem> = {
  energy:      { label: 'Energi Total', unit: 'kkal', group: 'makro', roundInt: true, zeroMax: null, mandatory: true, showPct: false },
  fat:         { label: 'Lemak Total', unit: 'g', group: 'makro', roundInt: false, zeroMax: null, mandatory: true, showPct: true },
  satFat:      { label: 'Lemak Jenuh', unit: 'g', group: 'makro', roundInt: false, zeroMax: null, mandatory: true, showPct: true },
  transFat:    { label: 'Lemak Trans', unit: 'g', group: 'makro', roundInt: false, zeroMax: null, mandatory: false, showPct: false },
  cholesterol: { label: 'Kolesterol', unit: 'mg', group: 'makro', roundInt: true, zeroMax: 5, mandatory: false, showPct: true },
  protein:     { label: 'Protein', unit: 'g', group: 'makro', roundInt: false, zeroMax: null, mandatory: true, showPct: true },
  carbs:       { label: 'Karbohidrat Total', unit: 'g', group: 'makro', roundInt: false, zeroMax: null, mandatory: true, showPct: true },
  fiber:       { label: 'Serat Pangan', unit: 'g', group: 'makro', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  sugar:       { label: 'Gula Total', unit: 'g', group: 'makro', roundInt: false, zeroMax: 0.5, mandatory: true, showPct: false },
  sodium:      { label: 'Garam (Natrium)', unit: 'mg', group: 'makro', roundInt: true, zeroMax: 5, mandatory: true, showPct: true },
  vitA:        { label: 'Vitamin A', unit: 'mcg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  vitB1:       { label: 'Vitamin B1 (Tiamin)', unit: 'mg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  vitB2:       { label: 'Vitamin B2 (Riboflavin)', unit: 'mg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  vitB3:       { label: 'Vitamin B3 (Niasin)', unit: 'mg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  vitB6:       { label: 'Vitamin B6', unit: 'mg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  vitB9:       { label: 'Asam Folat (Vit. B9)', unit: 'mcg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  vitB12:      { label: 'Vitamin B12', unit: 'mcg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  vitC:        { label: 'Vitamin C', unit: 'mg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  vitD:        { label: 'Vitamin D', unit: 'mcg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  vitE:        { label: 'Vitamin E', unit: 'mg', group: 'vitamin', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  calcium:     { label: 'Kalsium (Ca)', unit: 'mg', group: 'mineral', roundInt: true, zeroMax: null, mandatory: false, showPct: true },
  iron:        { label: 'Zat Besi (Fe)', unit: 'mg', group: 'mineral', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  zinc:        { label: 'Zink / Seng (Zn)', unit: 'mg', group: 'mineral', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  potassium:   { label: 'Kalium (K)', unit: 'mg', group: 'mineral', roundInt: true, zeroMax: null, mandatory: false, showPct: true },
  phosphorus:  { label: 'Fosfor (P)', unit: 'mg', group: 'mineral', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  magnesium:   { label: 'Magnesium (Mg)', unit: 'mg', group: 'mineral', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
  iodine:      { label: 'Yodium (I)', unit: 'mcg', group: 'mineral', roundInt: false, zeroMax: null, mandatory: false, showPct: true },
};

export interface CookingMethodSpec {
  id: CookingMethodId;
  label: string;
  defaultYield: number;
  retention: Partial<Record<NutrientKey, number>>;
  note: string;
}

export const COOKING_METHODS: Record<CookingMethodId, CookingMethodSpec> = {
  kukus: {
    id: 'kukus',
    label: 'Kukus',
    defaultYield: 0.9,
    retention: { vitC: 0.85, vitB1: 0.9, vitB9: 0.85, vitA: 0.95 },
    note: 'Kukus menjaga sebagian besar vitamin larut air (Vit. C ~85%, B1 ~90%, B9 ~85%, Vit. A ~95%).',
  },
  rebus: {
    id: 'rebus',
    label: 'Rebus / Kuah',
    defaultYield: 1.0,
    retention: { vitC: 0.65, vitB1: 0.75, vitB9: 0.7, vitA: 0.9 },
    note: 'Perebusan menurunkan vitamin larut air bila air rebusan dibuang (Vit. C ~65%, B1 ~75%, B9 ~70%, Vit. A ~90%).',
  },
  panggang: {
    id: 'panggang',
    label: 'Panggang / Oven / Air-Fry',
    defaultYield: 0.82,
    retention: { vitC: 0.75, vitB1: 0.8, vitB9: 0.8, vitA: 0.9 },
    note: 'Pemanggangan suhu terkendali (Vit. C ~75%, B1 ~80%, B9 ~80%, Vit. A ~90%).',
  },
  tumis: {
    id: 'tumis',
    label: 'Tumis Singkat',
    defaultYield: 0.88,
    retention: { vitC: 0.8, vitB1: 0.85, vitB9: 0.85, vitA: 0.92 },
    note: 'Tumis singkat dengan sedikit minyak membantu penyerapan beta-karoten (Vit. C ~80%, B1 ~85%, B9 ~85%, Vit. A ~92%).',
  },
  goreng: {
    id: 'goreng',
    label: 'Goreng',
    defaultYield: 0.8,
    retention: { vitC: 0.7, vitB1: 0.8, vitB9: 0.75, vitA: 0.85 },
    note: 'Penggorengan suhu tinggi lebih menurunkan vitamin sensitif panas & oksidasi (Vit. C ~70%, B1 ~80%, B9 ~75%, Vit. A ~85%).',
  },
  mentah: {
    id: 'mentah',
    label: 'Mentah / Tanpa Panas',
    defaultYield: 1.0,
    retention: { vitC: 1.0, vitB1: 1.0, vitB9: 1.0, vitA: 1.0 },
    note: 'Tanpa pemanasan lanjutan (retensi 100% berdasarkan data bahan mentah BDD).',
  },
};

export const ALLERGEN_OPTIONS: string[] = [
  'Gluten / Gandum', 'Ikan', 'Krustasea / Udang', 'Moluska / Kerang', 'Telur', 'Susu',
  'Kedelai', 'Kacang Tanah', 'Kacang Pohon', 'Wijen', 'Sulfit',
];

export const INGREDIENT_CATEGORIES = [
  { id: 'all', label: 'Semua Bahan', short: 'Semua' },
  { id: 'tepung_pati', label: 'Tepung & Pati', short: 'Tepung' },
  { id: 'serealia_umbi', label: 'Serealia, Mi & Umbi Lokal', short: 'Umbi & Serealia' },
  { id: 'minyak_lemak', label: 'Minyak, Lemak & Santan', short: 'Minyak & Lemak' },
  { id: 'protein_hewani', label: 'Protein Hewani & Susu', short: 'Hewani & Susu' },
  { id: 'protein_nabati', label: 'Protein Nabati & Kacang', short: 'Nabati & Kacang' },
  { id: 'sayur_buah', label: 'Sayuran, Daun Lokal & Buah', short: 'Sayur & Buah' },
  { id: 'bumbu_tambahan', label: 'Bumbu, Rempah & Tambahan', short: 'Bumbu' },
] as const;

export const RECIPE_CATEGORIES: string[] = [
  'Jajanan Anak & Posyandu',
  'Kudapan PMT Anak & Sekolah',
  'Makan Siang & Kantin Sehat',
  'Lauk Padat Gizi & Bekal Anak',
  'PMT Balita & Pemulihan Gizi',
  'Minuman / Puding Sehat',
  'Menu Umum UMKM',
];

export const CONSUMER_PROFILES: Record<ConsumerGroupId, ConsumerProfile> = {
  anak_1_3: {
    id: 'anak_1_3',
    broad: 'child',
    label: 'Balita 1–3 thn',
    shortLabel: 'Balita 1–3 thn',
    unitNoun: 'anak',
    servingTag: '1 Porsi Balita 1–3 thn',
    scale: 0.7,
    energyRef: 1350,
    gglMax: { sugar: 25, sodium: 800, fat: 45 },
    cdrrSodium: 1200,
    sourceRef: 'Permenkes RI No. 28 Tahun 2019 (AKG 1–3 thn)',
    footnote: '*Persen AKG berdasarkan kebutuhan energi anak usia 1–3 tahun (1.350 kkal/hari, Permenkes RI No. 28 Tahun 2019). Kebutuhan energi anak mungkin lebih tinggi atau lebih rendah.',
    akg: {
      energy: 1350, fat: 45, satFat: 15, transFat: 2, cholesterol: 300, protein: 20, carbs: 215, fiber: 19, sugar: 25, sodium: 800,
      vitA: 400, vitB1: 0.5, vitB2: 0.5, vitB3: 6, vitB6: 0.5, vitB9: 160, vitB12: 1.5, vitC: 40, vitD: 15, vitE: 6,
      calcium: 650, iron: 7, zinc: 3, potassium: 2600, phosphorus: 460, magnesium: 65, iodine: 90,
    },
  },
  anak_4_6: {
    id: 'anak_4_6',
    broad: 'child',
    label: 'Anak 4–6 thn',
    shortLabel: 'Anak 4–6 thn',
    unitNoun: 'anak',
    servingTag: '1 Porsi Anak 4–6 thn',
    scale: 0.9,
    energyRef: 1400,
    gglMax: { sugar: 30, sodium: 900, fat: 50 },
    cdrrSodium: 1500,
    sourceRef: 'Permenkes RI No. 28 Tahun 2019 (AKG 4–6 thn)',
    footnote: '*Persen AKG berdasarkan kebutuhan energi anak usia 4–6 tahun (1.400 kkal/hari, Permenkes RI No. 28 Tahun 2019). Kebutuhan energi anak mungkin lebih tinggi atau lebih rendah.',
    akg: {
      energy: 1400, fat: 50, satFat: 16, transFat: 2, cholesterol: 300, protein: 25, carbs: 220, fiber: 20, sugar: 30, sodium: 900,
      vitA: 450, vitB1: 0.6, vitB2: 0.6, vitB3: 8, vitB6: 0.6, vitB9: 200, vitB12: 1.5, vitC: 45, vitD: 15, vitE: 7,
      calcium: 1000, iron: 10, zinc: 5, potassium: 2700, phosphorus: 500, magnesium: 95, iodine: 120,
    },
  },
  anak_4_9: {
    id: 'anak_4_9',
    broad: 'child',
    label: 'Anak 4–9 thn — PMT',
    shortLabel: 'Anak 4–9 thn',
    unitNoun: 'anak',
    servingTag: '1 Porsi Anak 4–9 thn',
    scale: 1.0,
    energyRef: 1525,
    gglMax: { sugar: 35, sodium: 1000, fat: 52.5 },
    cdrrSodium: 1500,
    sourceRef: 'Rata-rata AKG 4–6 & 7–9 thn (Permenkes RI No. 28/2019)',
    footnote: '*Persen AKG berdasarkan rata-rata kebutuhan energi anak usia 4–9 tahun (1.525 kkal/hari, Permenkes RI No. 28 Tahun 2019). Kebutuhan energi anak mungkin lebih tinggi atau lebih rendah.',
    akg: {
      energy: 1525, fat: 52.5, satFat: 17, transFat: 2, cholesterol: 300, protein: 32.5, carbs: 235, fiber: 21.5, sugar: 35, sodium: 1000,
      vitA: 475, vitB1: 0.75, vitB2: 0.75, vitB3: 9, vitB6: 0.8, vitB9: 250, vitB12: 1.75, vitC: 45, vitD: 15, vitE: 7.5,
      calcium: 1000, iron: 10, zinc: 5, potassium: 2950, phosphorus: 500, magnesium: 115, iodine: 120,
    },
  },
  anak_7_9: {
    id: 'anak_7_9',
    broad: 'child',
    label: 'Anak 7–9 thn',
    shortLabel: 'Anak 7–9 thn',
    unitNoun: 'anak',
    servingTag: '1 Porsi Anak 7–9 thn',
    scale: 1.1,
    energyRef: 1650,
    gglMax: { sugar: 40, sodium: 1000, fat: 55 },
    cdrrSodium: 1500,
    sourceRef: 'Permenkes RI No. 28 Tahun 2019 (AKG 7–9 thn)',
    footnote: '*Persen AKG berdasarkan kebutuhan energi anak usia 7–9 tahun (1.650 kkal/hari, Permenkes RI No. 28 Tahun 2019). Kebutuhan energi anak mungkin lebih tinggi atau lebih rendah.',
    akg: {
      energy: 1650, fat: 55, satFat: 18, transFat: 2, cholesterol: 300, protein: 40, carbs: 250, fiber: 23, sugar: 40, sodium: 1000,
      vitA: 500, vitB1: 0.9, vitB2: 0.9, vitB3: 10, vitB6: 1.0, vitB9: 300, vitB12: 2.0, vitC: 45, vitD: 15, vitE: 8,
      calcium: 1000, iron: 10, zinc: 5, potassium: 3200, phosphorus: 500, magnesium: 135, iodine: 120,
    },
  },
  umum: {
    id: 'umum',
    broad: 'umum',
    label: 'Umum / Keluarga (2.150 kkal)',
    shortLabel: 'Umum (Dewasa)',
    unitNoun: 'porsi',
    servingTag: '1 Porsi Umum',
    scale: 1.4,
    energyRef: 2150,
    gglMax: { sugar: 50, sodium: 2000, fat: 67 },
    cdrrSodium: 2300,
    sourceRef: 'Acuan Label Gizi BPOM (2.150 kkal/hari)',
    footnote: '*Persen AKG berdasarkan kebutuhan energi 2150 kkal. Kebutuhan energi Anda mungkin lebih tinggi atau lebih rendah.',
    akg: {
      energy: 2150, fat: 67, satFat: 20, transFat: 2, cholesterol: 300, protein: 60, carbs: 325, fiber: 30, sugar: 50, sodium: 1500,
      vitA: 600, vitB1: 1.4, vitB2: 1.6, vitB3: 15, vitB6: 1.3, vitB9: 400, vitB12: 2.4, vitC: 90, vitD: 15, vitE: 15,
      calcium: 1100, iron: 22, zinc: 13, potassium: 4700, phosphorus: 700, magnesium: 350, iodine: 150,
    },
  },
};

export const BUILT_IN_PORTION_PRESETS = [
  { count: 1, label: '1 Porsi' },
  { count: 4, label: '4 Keluarga' },
  { count: 15, label: '15 Porsi' },
  { count: 30, label: '30 Posyandu' },
  { count: 50, label: '50 Porsi' },
  { count: 100, label: '100 UMKM' },
];

export const INDO_UNIT_TO_GRAMS: Record<string, { factor: number; exact: boolean; isVol?: boolean; contextual?: boolean }> = {
  kg: { factor: 1000, exact: true },
  kilogram: { factor: 1000, exact: true },
  ons: { factor: 100, exact: true },
  hg: { factor: 100, exact: true },
  g: { factor: 1, exact: true },
  gr: { factor: 1, exact: true },
  gram: { factor: 1, exact: true },
  l: { factor: 1000, exact: true, isVol: true },
  lt: { factor: 1000, exact: true, isVol: true },
  liter: { factor: 1000, exact: true, isVol: true },
  ml: { factor: 1, exact: true, isVol: true },
  cc: { factor: 1, exact: true, isVol: true },
  sdm: { factor: 12, exact: false, contextual: true },
  'sendok makan': { factor: 12, exact: false, contextual: true },
  sdt: { factor: 4, exact: false, contextual: true },
  'sendok teh': { factor: 4, exact: false, contextual: true },
  gelas: { factor: 200, exact: false, isVol: true },
  cup: { factor: 240, exact: false, isVol: true },
  cangkir: { factor: 200, exact: false, isVol: true },
  siung: { factor: 5, exact: false },
  butir: { factor: 55, exact: false, contextual: true },
  btr: { factor: 55, exact: false, contextual: true },
  batang: { factor: 15, exact: false },
  btg: { factor: 15, exact: false },
  lembar: { factor: 1, exact: false },
  lbr: { factor: 1, exact: false },
  helai: { factor: 1, exact: false },
  ruas: { factor: 10, exact: false },
  cm: { factor: 5, exact: false },
  ikat: { factor: 100, exact: false },
  genggam: { factor: 25, exact: false },
  potong: { factor: 30, exact: false, contextual: true },
  ptg: { factor: 30, exact: false, contextual: true },
  papan: { factor: 250, exact: false },
  buah: { factor: 80, exact: false, contextual: true },
  bh: { factor: 80, exact: false, contextual: true },
  biji: { factor: 8, exact: false },
  ekor: { factor: 60, exact: false },
  bungkus: { factor: 65, exact: false, contextual: true },
  bks: { factor: 65, exact: false, contextual: true },
  sachet: { factor: 10, exact: false, contextual: true },
  sct: { factor: 10, exact: false, contextual: true },
  kotak: { factor: 200, exact: false },
  kaleng: { factor: 155, exact: false },
  porsi: { factor: 55, exact: false },
  secukupnya: { factor: 2, exact: false },
  sejumput: { factor: 0.3, exact: false },
  seujung: { factor: 1, exact: false },
};

export const RECIPE_REGION_TAGS: Record<string, string> = {
  'cilok-teri-kelor': 'Jawa Barat & Banten',
  'biskuit-sorgum-kelor': 'Jawa Tengah (Wonogiri & Blora)',
  'mi-sagu-teri': 'Riau (Meranti) & Lampung',
  'nugget-ubi-tempe': 'Jawa Barat (Bogor & Kuningan)',
  'bubur-sorgum-abon': 'NTT & Nusantara Timur',
  'perkedel-kembung-bayam': 'Pantura Jawa',
  'stik-mocaf-keju-katuk': 'Jawa Tengah (Banjarnegara)',
  'puding-labu-kacang-hijau': 'Jawa Tengah (Demak)',
  'sempol-lele-wortel': 'Jawa Timur (Malang)',
  'bola-tahu-hati-ubi': 'Nusantara (PMT Anti-Anemia)',
  'pepes-patin-tempe': 'Jawa Barat & Sumatera',
  'bolu-pisang-sorgum-kakao': 'Nusantara (Kepok Kukus)',
};

export function buildCekBpomUrl(query: string): string {
  const cleaned = String(query || '').trim().replace(/^BPOM\s*RI\s*/i, '');
  return `https://cekbpom.pom.go.id/all-produk?query=${encodeURIComponent(cleaned)}`;
}

export const CENTRAL_REFERENCES = {
  tkpi2020: [
    {
      title: 'Kemenkes RI (2020). Tabel Komposisi Pangan Indonesia (TKPI).',
      desc: 'Rujukan resmi BDD, kode 0 vs t.d./null, glosari daerah, dan daftar ralat Bab 8 (ER073, ER074, MP004).',
      url: 'https://repository.kemkes.go.id/book/668',
    },
    {
      title: 'Portal Resmi Panganku.org — Kemenkes RI',
      desc: 'Verifikasi nilai gizi per 100 g BDD dan klarifikasi anomali cetak QR001.',
      url: 'https://www.panganku.org',
    },
    {
      title: 'USDA FoodData Central (Tier 4 Borrowed)',
      desc: 'Rujukan resmi pelengkap 11 zat gizi di luar TKPI 2020 (lemak jenuh, gula, folat, B12, D, E, Mg, Yodium).',
      url: 'https://fdc.nal.usda.gov',
    },
  ],
  regulasi: [
    {
      title: 'PerBPOM No. 10 Tahun 2026 — Informasi Nilai Gizi (ING)',
      desc: 'Struktur 7 zat gizi wajib, aturan pembulatan resmi, dan format label kemasan.',
      url: 'https://jdih.pom.go.id',
    },
    {
      title: 'PerBPOM No. 31 Tahun 2018 — Label Pangan Olahan',
      desc: 'Urutan komposisi bobot terbesar ke terkecil dan penebalan 11 alergen wajib.',
      url: 'https://jdih.pom.go.id',
    },
    {
      title: 'Cek Produk BPOM RI (MD / ML / P-IRT)',
      desc: 'Verifikasi langsung nomor izin edar, pendaftar, dan masa berlaku produk kemasan.',
      url: 'https://cekbpom.pom.go.id',
    },
    {
      title: 'Permenkes RI No. 28 Tahun 2019 — AKG & Batas Atas (UL)',
      desc: 'Angka Kecukupan Gizi Balita 1–3, Anak 4–6, Anak 7–9, dan Dewasa.',
      url: 'https://peraturan.bpk.go.id',
    },
  ],
};
