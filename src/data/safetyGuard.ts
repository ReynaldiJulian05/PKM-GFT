import type { ConsumerGroupId } from '../types';

export const SAFETY_GUARD_VERSION = '1.2';

export const LEGAL_HEALTH_DISCLAIMER =
  'Nutri-Lokal adalah alat bantu estimasi formulasi awal berbasis TKPI 2020 Kemenkes RI dan data yang diverifikasi pengguna. Hasil perhitungan bukan pengganti uji laboratorium terakreditasi (ISO/IEC 17025), bukan persetujuan resmi izin edar BPOM RI / SPP-IRT, dan bukan nasihat medis individual.';

export const SOURCE_TIERS = {
  1: {
    tier: 1 as const,
    short: 'Tier 1 • TKPI Kemenkes RI',
    label: 'Tier 1 • TKPI Kemenkes RI (panganku.org & TKPI 2020)',
    desc: 'TKPI Kemenkes RI (panganku.org & buku TKPI 2020), CekBPOM RI, PerBPOM, Permenkes RI, SNI fortifikasi.',
  },
  2: {
    tier: 2 as const,
    short: 'Tier 2 • Label Fisik / BPOM',
    label: 'Tier 2 — Label Fisik Kemasan & Situs Produsen',
    desc: 'Foto bungkus fisik produk terdaftar MD/ML/P-IRT atau situs resmi produsen Indonesia.',
  },
  3: {
    tier: 3 as const,
    short: 'Tier 3 • Jurnal Ilmiah',
    label: 'Tier 3 — Literatur Ilmiah Peer-Reviewed',
    desc: 'Jurnal gizi dan teknologi pangan terverifikasi untuk formulasi dan retensi zat gizi.',
  },
  4: {
    tier: 4 as const,
    short: 'Tier 4 • USDA FDC (Borrowed)',
    label: 'Tier 4 — USDA FoodData Central / FCT Resmi (Borrowed)',
    desc: 'Pelengkap 11 komponen di luar TKPI 2020 (lemak jenuh, trans, kolesterol, gula, B6, B9, B12, D, E, Mg, Yodium).',
  },
  5: {
    tier: 5 as const,
    short: 'Tier 5 • Data Komunitas — Cocokkan dengan bungkus fisik',
    label: 'Tier 5 — Open Food Facts Indonesia (Draf Komunitas)',
    desc: 'Hanya sebagai pratinjau awal. Wajib cocokkan angka gizi dan komposisi dengan bungkus fisik produk.',
  },
};

export interface SafetyBlockRule {
  id: string;
  category: string;
  codes: string[];
  patterns: RegExp[];
  title: string;
  reason: string;
}

export const SAFETY_BLOCKLIST: SafetyBlockRule[] = [
  {
    id: 'bl-bongkrek',
    category: 'Toksin Pangan Fatal',
    codes: ['CP070'],
    patterns: [/\btempe\s+bongkrek\b/i, /\bbongkrek\b/i],
    title: 'Tempe Bongkrek (CP070)',
    reason: 'Risiko fatal keracunan asam bongkrek (bongkrekic acid) dan toksoflavin oleh bakteri Burkholderia gladioli pv. cocovenenans.',
  },
  {
    id: 'bl-kacang-racun',
    category: 'Toksin Pangan Fatal',
    codes: ['CR004'],
    patterns: [/\bkacang\s+beracun\b/i],
    title: 'Kacang Beracun (CR004)',
    reason: 'Tercatat sebagai bahan kacang beracun; dilarang untuk konsumsi umum, UMKM, maupun PMT anak.',
  },
  {
    id: 'bl-buntal',
    category: 'Toksin Pangan Fatal',
    codes: ['GR036'],
    patterns: [/\bkeru[\s-]*keru\b/i, /\bikan\s+buntal\b/i, /\bbuntal\b/i, /\bpuffer\s*fish\b/i, /\bpuffer\b/i, /\btetraodontidae\b/i, /\bfugu\b/i],
    title: 'Ikan Keru-Keru / Buntal (GR036)',
    reason: 'Risiko fatal keracunan tetrodotoksin (neurotoksin kuat yang tidak rusak oleh pemasakan biasa).',
  },
  {
    id: 'bl-penyu',
    category: 'Satwa Dilindungi & Kontaminan',
    codes: ['FP054', 'FP064', 'FP066', 'HR010'],
    patterns: [/\bpenyu\b/i, /\btelur\s+penyu\b/i, /\bdaging\s+penyu\b/i, /\bsea\s+turtle\b/i],
    title: 'Penyu & Telur Penyu (FP054/064/066, HR010)',
    reason: 'Satwa laut dilindungi undang-undang RI serta berisiko akumulasi logam berat dan patogen zoonosis.',
  },
  {
    id: 'bl-maleo',
    category: 'Satwa Dilindungi',
    codes: ['HR009'],
    patterns: [/\bmaleo\b/i, /\bmacrocephalon\b/i],
    title: 'Telur Burung Maleo (HR009)',
    reason: 'Satwa endemik Sulawesi yang dilindungi undang-undang RI.',
  },
  {
    id: 'bl-kima',
    category: 'Satwa Dilindungi',
    codes: ['GR037'],
    patterns: [/\bkerang\s+kima\b/i, /\bkima\s+raksasa\b/i, /\bkima\b/i, /\btridacna\b/i],
    title: 'Kerang Kima (GR037)',
    reason: 'Biota laut dilindungi undang-undang RI serta berisiko bioakumulasi logam berat.',
  },
  {
    id: 'bl-hiu',
    category: 'Merkuri Tinggi & Konservasi',
    codes: ['GR028', 'GP014', 'KR007'],
    patterns: [/\bikan\s+hiu\b/i, /\bsirip\s+hiu\b/i, /\bminyak\s+hati\s+hiu\b/i, /\bhiu\b/i, /\bshark\b/i],
    title: 'Ikan Hiu & Minyak Hati Hiu (GR028/GP014/KR007)',
    reason: 'Predator puncak dengan risiko tinggi akumulasi metilmerkuri (neurotoksik bagi otak anak/janin) serta isu konservasi.',
  },
  {
    id: 'bl-buaya',
    category: 'Zoonosis & Satwa Dilindungi',
    codes: ['FP004'],
    patterns: [/\bdaging\s+buaya\b/i, /\bbuaya\b/i, /\bcrocodile\b/i],
    title: 'Daging Buaya (FP004)',
    reason: 'Risiko zoonosis/parasit tinggi dan ketentuan perlindungan satwa liar.',
  },
  {
    id: 'bl-rusa',
    category: 'Satwa Dilindungi',
    codes: ['FP008', 'FP010'],
    patterns: [/\bmenjangan\b/i, /\bdaging\s+rusa\b/i, /\brusa\b/i],
    title: 'Menjangan / Rusa (FP008/FP010)',
    reason: 'Satwa liar/dilindungi (bukan bahan baku standar PMT anak & pangan olahan umum).',
  },
  {
    id: 'bl-paniki',
    category: 'Risiko Zoonosis Tinggi',
    codes: ['FP059'],
    patterns: [/\bpaniki\b/i, /\bkelelawar\b/i, /\bkalong\b/i],
    title: 'Paniki / Kelelawar (FP059)',
    reason: 'Reservoir alami virus zoonosis berisiko tinggi; dilarang untuk pangan UMKM & PMT anak.',
  },
  {
    id: 'bl-anjing',
    category: 'Risiko Zoonosis Tinggi',
    codes: ['FP063'],
    patterns: [/\bdaging\s+anjing\b/i, /\banjing\b/i, /\bdaging\s+rw\b/i, /\bmasakan\s+rw\b/i],
    title: 'Daging Anjing / RW (FP063)',
    reason: 'Bukan bahan pangan (non-food), risiko tinggi penularan rabies & zoonosis.',
  },
  {
    id: 'bl-tikus',
    category: 'Risiko Zoonosis Tinggi',
    codes: ['FP087'],
    patterns: [/\btikus\b/i, /\btikus\s+sawah\b/i],
    title: 'Tikus Sawah (FP087)',
    reason: 'Risiko tinggi penularan leptospirosis, hantavirus, dan residu pestisida pertanian.',
  },
];

export interface SafetyWatchRule {
  id: string;
  severity: 'critical_age' | 'high' | 'moderate' | 'info';
  codes: string[];
  patterns: RegExp[];
  excludePatterns?: RegExp[];
  badge: string;
  message: string;
}

export const SAFETY_WATCHLIST: SafetyWatchRule[] = [
  {
    id: 'wl-madu',
    severity: 'critical_age',
    codes: ['MP010'],
    patterns: [/\bmadu\b/i, /\bhoney\b/i],
    badge: 'Larangan Bayi <12 bln',
    message: 'DILARANG keras untuk bayi usia < 12 bulan (risiko botulisme infantil oleh spora Clostridium botulinum).',
  },
  {
    id: 'wl-skm',
    severity: 'high',
    codes: ['JP007'],
    patterns: [/kental\s+manis/i, /\bskm\b/i, /condensed\s+milk/i],
    badge: 'Peringatan BPOM • SKM',
    message: 'Bukan susu pertumbuhan / pengganti ASI; tidak untuk diseduh sebagai minuman tunggal anak/balita. Batasi hanya sebagai topping.',
  },
  {
    id: 'wl-hcn',
    severity: 'high',
    codes: ['BR016', 'DR034', 'DR071', 'DR063', 'NR021'],
    patterns: [/\bsingkong\b/i, /daun\s+singkong/i, /daun\s+pangi/i, /\bkluwek\b/i, /\bkluak\b/i, /\bkeluak\b/i, /\bpucung\b/i],
    excludePatterns: [/tapioka|mocaf|pati\s+singkong/i],
    badge: 'Glikosida Sianogenik (HCN)',
    message: 'Kupas, cuci/rendam, dan masak/fermentasi hingga matang sempurna. DILARANG disajikan mentah (risiko glikosida sianogenik/HCN).',
  },
  {
    id: 'wl-alkaloid',
    severity: 'high',
    codes: ['BR007', 'BR008', 'BP006', 'CR041', 'CR043', 'DR093'],
    patterns: [/\bgadung\b/i, /koro\s+benguk/i, /koro\s+loke/i, /\bjengkol\b/i, /\bjering\b/i],
    badge: 'Tidak untuk Balita & PMT Anak',
    message: 'Mengandung alkaloid dioskorin / L-DOPA / asam jengkolat. Memerlukan detoksifikasi khusus & TIDAK direkomendasikan untuk balita & PMT anak.',
  },
  {
    id: 'wl-sente',
    severity: 'high',
    codes: ['BR023'],
    patterns: [/talas\s+sente/i, /\bsente\b/i, /alocasia\s+macrorrhizos/i],
    badge: 'Oksalat Tinggi',
    message: 'Talas sente (BR023) mengandung kristal kalsium oksalat tinggi yang mengiritasi mulut/tenggorokan; tidak dianjurkan untuk balita.',
  },
  {
    id: 'wl-katuk',
    severity: 'moderate',
    codes: ['DR035'],
    patterns: [/daun\s+katuk/i, /\bkatuk\b/i, /sauropus\s+androgynus/i],
    badge: 'Wajib Masak Matang',
    message: 'Wajib dimasak matang sempurna (blanching/kukus/panggang); jangan digunakan mentah atau sebagai jus pekat.',
  },
  {
    id: 'wl-kelor',
    severity: 'info',
    codes: ['DR038'],
    patterns: [/daun\s+kelor/i, /\bmoringa\b/i],
    badge: 'Tips Blanching Kelor',
    message: 'Anjuran: lakukan blanching uap singkat pada daun kelor segar untuk menekan oksalat larut dan aroma langu.',
  },
  {
    id: 'wl-kafein',
    severity: 'moderate',
    codes: ['MP009', 'MP016', 'MP017', 'MP018'],
    patterns: [/\bkopi\b/i, /\bcoffee\b/i, /\bdaun\s+teh\b/i, /\bteh\s+(hitam|hijau|melati|celup|tubruk|bubuk|manis)\b/i],
    badge: 'Kafein & Tanin',
    message: 'Tidak dianjurkan untuk anak/balita. Kafein menstimulasi saraf dan tanin menghambat penyerapan zat besi (Fe).',
  },
];

export const NON_HALAL_RULES = {
  codes: new Set(['FR006', 'FR008', 'FR009', 'FR010', 'FR011', 'FR028', 'FP005', 'FP035', 'FP053', 'FP088', 'KR003', 'KR004']),
  patterns: [
    /\bbabi\b/i, /\bpork\b/i, /\blard\b/i, /\bbacon\b/i, /\bham\b/i,
    /\bsaren\b/i, /\bdideh\b/i, /\bdarah\s+(sapi|ayam|babi|marus)\b/i, /\bmarus\b/i,
    /\bmirin\b/i, /\bsake\b/i, /\brhum\b/i, /\bciyu\b/i, /\bangciu\b/i,
  ],
};

// Vitamin A UL ONLY evaluates preformed RETINOL (retinolMcg), NEVER plant beta-carotene!
export const NUTRIENT_UPPER_LIMITS: Record<
  ConsumerGroupId,
  { retinolMcg: number; iron: number; zinc: number; calcium: number; sodium: number; sodiumRange: string }
> = {
  anak_1_3: { retinolMcg: 600, iron: 40, zinc: 7, calcium: 2500, sodium: 800, sodiumRange: '800 mg/hr' },
  anak_4_6: { retinolMcg: 900, iron: 40, zinc: 12, calcium: 2500, sodium: 900, sodiumRange: '900 mg/hr' },
  anak_4_9: { retinolMcg: 900, iron: 40, zinc: 12, calcium: 2500, sodium: 1000, sodiumRange: '1.000 mg/hr' },
  anak_7_9: { retinolMcg: 900, iron: 40, zinc: 12, calcium: 2500, sodium: 1000, sodiumRange: '1.000 mg/hr' },
  umum:     { retinolMcg: 3000, iron: 45, zinc: 40, calcium: 2500, sodium: 2000, sodiumRange: '2.000 mg/hr (≈ 5 g garam)' },
};

export const UL_LABELS: Record<'retinolMcg' | 'iron' | 'zinc' | 'calcium' | 'sodium', { name: string; unit: string; advice: string }> = {
  retinolMcg: {
    name: 'Vitamin A (Retinol Preformed)',
    unit: 'mcg',
    advice: 'Berasal dari retinol hewani/fortifikan (bukan beta-karoten nabati). Kurangi gramasi hati hewan atau batasi frekuensi 1–2×/minggu.',
  },
  iron: {
    name: 'Zat Besi (Fe)',
    unit: 'mg',
    advice: 'Kurangi takaran bahan sangat tinggi Fe/fortifikan agar tidak menimbulkan iritasi saluran cerna anak.',
  },
  zinc: {
    name: 'Zink / Seng (Zn)',
    unit: 'mg',
    advice: 'Sesuaikan porsi sumber zink konsentrat agar tetap di bawah batas aman harian anak.',
  },
  calcium: {
    name: 'Kalsium (Ca)',
    unit: 'mg',
    advice: 'Sesuaikan takaran sumber kalsium konsentrat (mis. tepung tulang/teri dosis besar).',
  },
  sodium: {
    name: 'Garam (Natrium)',
    unit: 'mg',
    advice: 'Pangkas garam, kecap, saus, atau kaldu bubuk; gunakan rempah aromatik alami.',
  },
};

export const CPPOB_IRT_CHECKLIST = [
  { id: 'hand', text: 'Cuci tangan pakai sabun & sanitasi seluruh wadah, pisau, dan meja kerja sebelum mengolah.' },
  { id: 'sep', text: 'Pisahkan talenan & pisau untuk bahan mentah (ikan/unggas/hati/telur) dan bahan matang.' },
  { id: 'cook', text: 'Masak matang sempurna unggas, ikan, hati ayam, dan telur (tidak ada bagian merah muda).' },
  { id: 'temp', text: 'Hindari zona suhu bahaya (5–60°C) lebih dari 2 jam; segera sajikan hangat atau simpan dingin.' },
  { id: 'oil', text: 'Gunakan minyak goreng baru/berkualitas (SNI 7709); hindari minyak jelantah.' },
  { id: 'water', text: 'Gunakan hanya air bersih layak minum untuk mencuci bahan siap santap, adonan, dan perebusan.' },
];
