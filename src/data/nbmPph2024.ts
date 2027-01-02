import type { Ingredient, Recipe } from '../types';

export type PphGroupId =
  | 'padi_padian'
  | 'umbi_umbian'
  | 'pangan_hewani'
  | 'minyak_lemak'
  | 'buah_biji_berminyak'
  | 'kacang_kacangan'
  | 'gula'
  | 'sayur_buah'
  | 'lain_lain';

export interface PphGroupMeta {
  id: PphGroupId;
  name: string;
  shortName: string;
  idealScore: number;
  availability2024: number;
  consumption2024: number;
  policyNote: string;
  color: string;
}

export interface ProvincePphEntry {
  id: string;
  name: string;
  region: string;
  pphScore2023: number;
  tier: 'tinggi' | 'sedang' | 'perlu_penguatan';
  dominantGroups: PphGroupId[];
  priorityDeficitGroups: PphGroupId[];
  localHighlight: string;
}

export const NBM_2024_CITATION = {
  title: 'Neraca Bahan Makanan (NBM) Indonesia 2022–2024',
  publisher: 'Badan Pangan Nasional (Bapanas) & Badan Pusat Statistik (BPS), 2024',
  note: 'Data Nasional 2024 menggunakan Angka Sangat Sementara (NBM 2024); Skor PPH 34 Provinsi mengacu pada NBM Provinsi 2023.',
};

export const NBM_NATIONAL_2024 = {
  year: 2024,
  statusLabel: 'Angka Sangat Sementara',
  energyAvailabilityKcal: 2847,
  energyAkeAvailabilityStd: 2400, // WNPG X
  energyConsumptionActualKcal: 2052,
  energyAkeConsumptionStd: 2150,
  proteinAvailabilityG: 74.61,
  proteinPlantG: 51.22,
  proteinAnimalG: 23.39,
  proteinAnimalYoYChangePct: -12.43,
  fatAvailabilityG: 69.58,
  fatPlantG: 53.96,
  fatAnimalG: 15.62,
  pphAvailabilityScore: 95.06,
  pphConsumptionScore: 93.5,
  top3PolicyRecommendations: [
    'Tingkatkan asupan Pangan Hewani lokal (ikan lokal, telur, ayam) untuk menutup defisit skor ketersediaan PPH Hewani (19,06 dari ideal 24,0).',
    'Substitusi sebagian beras/terigu dengan Umbi Lokal (ubi jalar, singkong, mocaf, sagu) untuk menaikkan PPH konsumsi umbi-umbian (1,10 menuju ideal 2,50).',
    'Perkuat pemanfaatan Kacang Lokal (kacang hijau, kacang tunggak, kacang merah) untuk meningkatkan PPH konsumsi kacang-kacangan (6,50 menuju ideal 10,0) sekaligus mengurangi ketergantungan kedelai impor.',
  ],
};

export const PPH_GROUPS: Record<PphGroupId, PphGroupMeta> = {
  padi_padian: {
    id: 'padi_padian',
    name: 'Padi-padian',
    shortName: 'Padi-padian',
    idealScore: 25.0,
    availability2024: 25.0,
    consumption2024: 25.0,
    policyNote: 'Sudah mencapai skor maksimal; sebaiknya didiversifikasi sebagian dengan umbi & serealia lokal (sorgum/jagung).',
    color: '#A16207',
  },
  umbi_umbian: {
    id: 'umbi_umbian',
    name: 'Umbi-umbian',
    shortName: 'Umbi Lokal',
    idealScore: 2.5,
    availability2024: 2.5,
    consumption2024: 1.1,
    policyNote: 'Konsumsi aktual masih 1,10/2,50 — peluang besar substitusi terigu & beras dengan ubi jalar, singkong, mocaf, dan sagu.',
    color: '#7C2D12',
  },
  pangan_hewani: {
    id: 'pangan_hewani',
    name: 'Pangan Hewani',
    shortName: 'Pangan Hewani',
    idealScore: 24.0,
    availability2024: 19.06,
    consumption2024: 24.0,
    policyNote: 'Satu-satunya kelompok ketersediaan di bawah ideal (19,06/24 = 79,42%); protein hewani turun 12,43% pada 2024. Prioritaskan ikan lokal, telur, & ayam.',
    color: '#B91C1C',
  },
  minyak_lemak: {
    id: 'minyak_lemak',
    name: 'Minyak & Lemak',
    shortName: 'Minyak/Lemak',
    idealScore: 5.0,
    availability2024: 5.0,
    consumption2024: 5.0,
    policyNote: 'Sudah mencapai batas maksimal (5,0/5,0); jaga konsumsi minyak goreng agar tidak berlebih.',
    color: '#B45309',
  },
  buah_biji_berminyak: {
    id: 'buah_biji_berminyak',
    name: 'Buah/Biji Berminyak',
    shortName: 'Biji Berminyak',
    idealScore: 1.0,
    availability2024: 1.0,
    consumption2024: 0.4,
    policyNote: 'Konsumsi aktual 0,40/1,00 — kelapa, kemiri, dan wijen lokal membantu melengkapi lemak nabati tradisional.',
    color: '#4D7C0F',
  },
  kacang_kacangan: {
    id: 'kacang_kacangan',
    name: 'Kacang-kacangan',
    shortName: 'Kacang Lokal',
    idealScore: 10.0,
    availability2024: 10.0,
    consumption2024: 6.5,
    policyNote: 'Konsumsi aktual 6,50/10,00 — dorong kacang hijau, kacang merah, kacang tunggak, dan tempe lokal.',
    color: '#1E6B3B',
  },
  gula: {
    id: 'gula',
    name: 'Gula',
    shortName: 'Gula',
    idealScore: 2.5,
    availability2024: 2.5,
    consumption2024: 2.5,
    policyNote: 'Sudah mencapai batas ideal (2,5/2,5); batasi gula tambahan sesuai anjuran GGL Kemenkes RI.',
    color: '#9A3412',
  },
  sayur_buah: {
    id: 'sayur_buah',
    name: 'Sayuran & Buah',
    shortName: 'Sayur & Buah',
    idealScore: 30.0,
    availability2024: 30.0,
    consumption2024: 29.0,
    policyNote: 'Kaya vitamin, mineral, dan serat pangan; optimalkan daun kelor, bayam, daun katuk, labu kuning, & pisang lokal.',
    color: '#15803D',
  },
  lain_lain: {
    id: 'lain_lain',
    name: 'Lain-lain (Bumbu & Rempah)',
    shortName: 'Bumbu/Rempah',
    idealScore: 0.0,
    availability2024: 0.0,
    consumption2024: 0.0,
    policyNote: 'Bumbu, rempah Nusantara, dan air (bobot skor PPH = 0, penting untuk memperkuat rasa gurih alami rendah garam).',
    color: '#525853',
  },
};

export const PPH_GROUP_ORDER: PphGroupId[] = [
  'padi_padian',
  'umbi_umbian',
  'pangan_hewani',
  'minyak_lemak',
  'buah_biji_berminyak',
  'kacang_kacangan',
  'gula',
  'sayur_buah',
  'lain_lain',
];

export const NATIONAL_PPH_PROFILE: ProvincePphEntry = {
  id: 'nasional',
  name: 'Nasional (Indonesia)',
  region: 'Indonesia',
  pphScore2023: 95.06,
  tier: 'tinggi',
  dominantGroups: ['padi_padian', 'sayur_buah', 'minyak_lemak'],
  priorityDeficitGroups: ['pangan_hewani', 'umbi_umbian', 'kacang_kacangan'],
  localHighlight: 'Fokus nasional NBM 2024: tambah ikan/telur lokal, substitusi terigu dengan umbi/mocaf/sagu, dan optimalkan kacang lokal.',
};

/**
 * 34 Provinsi Indonesia — Skor PPH Ketersediaan NBM Provinsi 2023 (Bapanas & BPS, 2024)
 */
export const PROVINCE_PPH_2023: ProvincePphEntry[] = [
  {
    id: 'aceh',
    name: 'Aceh',
    region: 'Sumatera',
    pphScore2023: 91.42,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'pangan_hewani', 'sayur_buah'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan'],
    localHighlight: 'Kaya ikan laut & rempah; tambah variasi umbi lokal & kacang-kacangan pada kudapan keluarga.',
  },
  {
    id: 'sumatera_utara',
    name: 'Sumatera Utara',
    region: 'Sumatera',
    pphScore2023: 90.85,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'sayur_buah', 'pangan_hewani'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan'],
    localHighlight: 'Sentra sayur & ikan; peluang substitusi terigu dengan ubi jalar & singkong lokal.',
  },
  {
    id: 'sumatera_barat',
    name: 'Sumatera Barat',
    region: 'Sumatera',
    pphScore2023: 92.18,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'sayur_buah', 'buah_biji_berminyak'],
    priorityDeficitGroups: ['umbi_umbian', 'pangan_hewani', 'kacang_kacangan'],
    localHighlight: 'Perkaya lauk ikan tawar/laut rendah garam & kudapan berbahan singkong/ubi lokal.',
  },
  {
    id: 'riau',
    name: 'Riau',
    region: 'Sumatera',
    pphScore2023: 89.64,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'minyak_lemak', 'pangan_hewani'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan', 'sayur_buah'],
    localHighlight: 'Sentra sagu Meranti & ikan patin; unggulkan mi sagu & pepes patin rendah garam.',
  },
  {
    id: 'jambi',
    name: 'Jambi',
    region: 'Sumatera',
    pphScore2023: 88.91,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'minyak_lemak', 'sayur_buah'],
    priorityDeficitGroups: ['pangan_hewani', 'umbi_umbian', 'kacang_kacangan'],
    localHighlight: 'Optimalkan ikan sungai (patin/gabus), ubi lokal, dan kacang hijau untuk PMT anak.',
  },
  {
    id: 'sumatera_selatan',
    name: 'Sumatera Selatan',
    region: 'Sumatera',
    pphScore2023: 90.35,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'pangan_hewani', 'minyak_lemak'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan', 'sayur_buah'],
    localHighlight: 'Tradisi olahan ikan kuat; padukan ikan gabus/tenggiri dengan sayur hijau & umbi lokal.',
  },
  {
    id: 'bengkulu',
    name: 'Bengkulu',
    region: 'Sumatera',
    pphScore2023: 89.12,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'sayur_buah', 'minyak_lemak'],
    priorityDeficitGroups: ['pangan_hewani', 'kacang_kacangan', 'umbi_umbian'],
    localHighlight: 'Perkuat lauk ikan laut segar, tempe/kacang lokal, dan olahan umbi non-terigu.',
  },
  {
    id: 'lampung',
    name: 'Lampung',
    region: 'Sumatera',
    pphScore2023: 93.45,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'umbi_umbian', 'sayur_buah'],
    priorityDeficitGroups: ['pangan_hewani', 'kacang_kacangan'],
    localHighlight: 'Lumbung singkong & pisang; padukan mocaf/tapioka dengan ikan teri tawar & telur.',
  },
  {
    id: 'kep_bangka_belitung',
    name: 'Kep. Bangka Belitung',
    region: 'Sumatera',
    pphScore2023: 94.63,
    tier: 'tinggi',
    dominantGroups: ['pangan_hewani', 'padi_padian', 'sayur_buah'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan'],
    localHighlight: '5 Besar PPH Nasional (94,63) dengan pasokan ikan tinggi; seimbangkan dengan kacang lokal & umbi.',
  },
  {
    id: 'kep_riau',
    name: 'Kepulauan Riau',
    region: 'Sumatera',
    pphScore2023: 86.74,
    tier: 'sedang',
    dominantGroups: ['pangan_hewani', 'padi_padian'],
    priorityDeficitGroups: ['umbi_umbian', 'sayur_buah', 'kacang_kacangan'],
    localHighlight: 'Kaya hasil laut; dorong konsumsi sayur hijau lokal, kacang-kacangan, dan sagu/umbi.',
  },
  {
    id: 'dki_jakarta',
    name: 'DKI Jakarta',
    region: 'Jawa',
    pphScore2023: 83.01,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'minyak_lemak', 'gula'],
    priorityDeficitGroups: ['umbi_umbian', 'sayur_buah', 'kacang_kacangan', 'pangan_hewani'],
    localHighlight: 'Pola makan urban tinggi terigu, gula & garam; reformulasi jajanan dengan umbi, kelor, & ikan.',
  },
  {
    id: 'jawa_barat',
    name: 'Jawa Barat',
    region: 'Jawa',
    pphScore2023: 94.41,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'sayur_buah', 'umbi_umbian'],
    priorityDeficitGroups: ['pangan_hewani', 'kacang_kacangan'],
    localHighlight: '5 Besar PPH Nasional (94,41); sentra ubi ungu, lalapan, & aci — tambahkan ikan teri tawar & tempe.',
  },
  {
    id: 'jawa_tengah',
    name: 'Jawa Tengah',
    region: 'Jawa',
    pphScore2023: 80.89,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'gula', 'kacang_kacangan'],
    priorityDeficitGroups: ['pangan_hewani', 'umbi_umbian', 'sayur_buah'],
    localHighlight: 'Skor PPH 80,89 — peluang besar menaikkan asupan ikan/telur, mocaf Banjarnegara, & sorgum Wonogiri.',
  },
  {
    id: 'di_yogyakarta',
    name: 'DI Yogyakarta',
    region: 'Jawa',
    pphScore2023: 88.04,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'kacang_kacangan', 'gula'],
    priorityDeficitGroups: ['pangan_hewani', 'umbi_umbian', 'sayur_buah'],
    localHighlight: 'Kaya budaya tempe & pangan lokal; kurangi gula berlebih dan tambah protein ikan & umbi.',
  },
  {
    id: 'jawa_timur',
    name: 'Jawa Timur',
    region: 'Jawa',
    pphScore2023: 93.86,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'sayur_buah', 'kacang_kacangan'],
    priorityDeficitGroups: ['pangan_hewani', 'umbi_umbian'],
    localHighlight: 'Skor PPH kuat (93,86); sentra lele, jagung, & kacang hijau — perbanyak olahan panggang/kukus.',
  },
  {
    id: 'banten',
    name: 'Banten',
    region: 'Jawa',
    pphScore2023: 92.99,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'sayur_buah', 'pangan_hewani'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan', 'pangan_hewani'],
    localHighlight: 'Skor PPH 92,99 — perkuat jajanan anak berbasis ikan lokal, umbi, & kacang hijau untuk Posyandu & UMKM.',
  },
  {
    id: 'bali',
    name: 'Bali',
    region: 'Bali & Nusa Tenggara',
    pphScore2023: 92.55,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'sayur_buah', 'pangan_hewani'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan'],
    localHighlight: 'Kaya rempah & sayur lokal; tambah porsi umbi jalar & kacang lokal pada menu keluarga.',
  },
  {
    id: 'nusa_tenggara_barat',
    name: 'Nusa Tenggara Barat',
    region: 'Bali & Nusa Tenggara',
    pphScore2023: 96.89,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'sayur_buah', 'kacang_kacangan'],
    priorityDeficitGroups: ['pangan_hewani', 'umbi_umbian'],
    localHighlight: 'Peringkat 2 PPH Nasional (96,89); kaya kacang & kelor — lengkapi dengan ikan lokal untuk PMT balita.',
  },
  {
    id: 'nusa_tenggara_timur',
    name: 'Nusa Tenggara Timur',
    region: 'Bali & Nusa Tenggara',
    pphScore2023: 73.7,
    tier: 'perlu_penguatan',
    dominantGroups: ['padi_padian', 'umbi_umbian'],
    priorityDeficitGroups: ['pangan_hewani', 'kacang_kacangan', 'sayur_buah'],
    localHighlight: 'Prioritas penguatan PPH (73,70) — manfaatkan sorgum, kelor NTT, ikan teri/kembung, & kacang lokal.',
  },
  {
    id: 'kalimantan_barat',
    name: 'Kalimantan Barat',
    region: 'Kalimantan',
    pphScore2023: 86.25,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'minyak_lemak', 'sayur_buah'],
    priorityDeficitGroups: ['pangan_hewani', 'umbi_umbian', 'kacang_kacangan'],
    localHighlight: 'Dorong lauk ikan sungai/laut, ubi lokal, dan kacang hijau untuk menutup kesenjangan PPH.',
  },
  {
    id: 'kalimantan_tengah',
    name: 'Kalimantan Tengah',
    region: 'Kalimantan',
    pphScore2023: 85.48,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'pangan_hewani', 'minyak_lemak'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan', 'sayur_buah'],
    localHighlight: 'Kaya ikan air tawar (patin/haruan); padukan dengan sayur daun lokal & umbi-umbian.',
  },
  {
    id: 'kalimantan_selatan',
    name: 'Kalimantan Selatan',
    region: 'Kalimantan',
    pphScore2023: 70.7,
    tier: 'perlu_penguatan',
    dominantGroups: ['padi_padian', 'minyak_lemak'],
    priorityDeficitGroups: ['pangan_hewani', 'sayur_buah', 'umbi_umbian', 'kacang_kacangan'],
    localHighlight: 'Prioritas utama penguatan PPH (70,70) — kurangi dominasi beras, perbanyak ikan lokal (patin/gabus), sayur, & umbi.',
  },
  {
    id: 'kalimantan_timur',
    name: 'Kalimantan Timur',
    region: 'Kalimantan',
    pphScore2023: 98.11,
    tier: 'tinggi',
    dominantGroups: ['padi_padian', 'pangan_hewani', 'sayur_buah', 'kacang_kacangan'],
    priorityDeficitGroups: ['umbi_umbian'],
    localHighlight: 'Peringkat 1 PPH Nasional (98,11) — pertahankan keragaman lauk ikan, sayur, & tambah variasi umbi lokal.',
  },
  {
    id: 'kalimantan_utara',
    name: 'Kalimantan Utara',
    region: 'Kalimantan',
    pphScore2023: 88.42,
    tier: 'sedang',
    dominantGroups: ['pangan_hewani', 'padi_padian'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan', 'sayur_buah'],
    localHighlight: 'Pasokan ikan laut baik; tambahkan kacang-kacangan, sayur hijau, & umbi lokal.',
  },
  {
    id: 'sulawesi_utara',
    name: 'Sulawesi Utara',
    region: 'Sulawesi',
    pphScore2023: 89.76,
    tier: 'sedang',
    dominantGroups: ['pangan_hewani', 'padi_padian', 'buah_biji_berminyak'],
    priorityDeficitGroups: ['kacang_kacangan', 'umbi_umbian'],
    localHighlight: 'Kaya ikan cakalang/kembung & kelapa; lengkapi dengan kacang merah/hijau & ubi lokal.',
  },
  {
    id: 'sulawesi_tengah',
    name: 'Sulawesi Tengah',
    region: 'Sulawesi',
    pphScore2023: 87.34,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'pangan_hewani', 'sayur_buah'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan'],
    localHighlight: 'Optimalkan daun kelor Palu, ikan laut segar, ubi lokal, & kacang-kacangan.',
  },
  {
    id: 'sulawesi_selatan',
    name: 'Sulawesi Selatan',
    region: 'Sulawesi',
    pphScore2023: 75.81,
    tier: 'perlu_penguatan',
    dominantGroups: ['padi_padian', 'pangan_hewani'],
    priorityDeficitGroups: ['sayur_buah', 'umbi_umbian', 'kacang_kacangan'],
    localHighlight: 'Prioritas penguatan PPH (75,81) — kurangi dominasi beras, tambah sayur hijau (kelor/bayam), kacang, & umbi.',
  },
  {
    id: 'sulawesi_tenggara',
    name: 'Sulawesi Tenggara',
    region: 'Sulawesi',
    pphScore2023: 77.01,
    tier: 'perlu_penguatan',
    dominantGroups: ['padi_padian', 'umbi_umbian', 'pangan_hewani'],
    priorityDeficitGroups: ['sayur_buah', 'kacang_kacangan', 'pangan_hewani'],
    localHighlight: 'Prioritas penguatan PPH (77,01) — padukan pangan lokal singkong/sagu dengan ikan segar, kacang, & sayur.',
  },
  {
    id: 'gorontalo',
    name: 'Gorontalo',
    region: 'Sulawesi',
    pphScore2023: 84.62,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'pangan_hewani'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan', 'sayur_buah'],
    localHighlight: 'Sentra jagung & ikan; perkaya dengan kacang lokal, umbi, & sayur hijau rendah garam.',
  },
  {
    id: 'sulawesi_barat',
    name: 'Sulawesi Barat',
    region: 'Sulawesi',
    pphScore2023: 82.95,
    tier: 'sedang',
    dominantGroups: ['padi_padian', 'buah_biji_berminyak', 'pangan_hewani'],
    priorityDeficitGroups: ['umbi_umbian', 'kacang_kacangan', 'sayur_buah'],
    localHighlight: 'Tingkatkan keragaman sayur kelor, kacang-kacangan, & olahan umbi lokal untuk balita.',
  },
  {
    id: 'maluku',
    name: 'Maluku',
    region: 'Maluku & Papua',
    pphScore2023: 87.92,
    tier: 'sedang',
    dominantGroups: ['umbi_umbian', 'pangan_hewani'],
    priorityDeficitGroups: ['kacang_kacangan', 'sayur_buah'],
    localHighlight: 'Kaya sagu, umbi & ikan laut; tambahkan kacang lokal & sayur hijau agar seimbang B2SA.',
  },
  {
    id: 'maluku_utara',
    name: 'Maluku Utara',
    region: 'Maluku & Papua',
    pphScore2023: 86.18,
    tier: 'sedang',
    dominantGroups: ['umbi_umbian', 'pangan_hewani'],
    priorityDeficitGroups: ['kacang_kacangan', 'sayur_buah'],
    localHighlight: 'Padukan sagu/pisang/ikan laut dengan kacang hijau & sayuran lokal kaya zat besi.',
  },
  {
    id: 'papua_barat',
    name: 'Papua Barat',
    region: 'Maluku & Papua',
    pphScore2023: 96.79,
    tier: 'tinggi',
    dominantGroups: ['umbi_umbian', 'pangan_hewani', 'sayur_buah'],
    priorityDeficitGroups: ['kacang_kacangan'],
    localHighlight: 'Peringkat 3 PPH Nasional (96,79) — pola makan berbasis umbi/sagu & ikan sangat baik; lengkapi kacang lokal.',
  },
  {
    id: 'papua',
    name: 'Papua',
    region: 'Maluku & Papua',
    pphScore2023: 75.28,
    tier: 'perlu_penguatan',
    dominantGroups: ['umbi_umbian', 'sayur_buah'],
    priorityDeficitGroups: ['pangan_hewani', 'kacang_kacangan', 'minyak_lemak'],
    localHighlight: 'Prioritas penguatan PPH (75,28) — pertahankan ubi/sagu, tambahkan ikan lokal, telur, & kacang-kacangan.',
  },
];

export const ALL_PROVINCE_OPTIONS: ProvincePphEntry[] = [
  NATIONAL_PPH_PROFILE,
  ...PROVINCE_PPH_2023,
];

export function getProvincePph(provinceId?: string | null): ProvincePphEntry {
  if (!provinceId || provinceId === 'nasional') return NATIONAL_PPH_PROFILE;
  return PROVINCE_PPH_2023.find((p) => p.id === provinceId) || NATIONAL_PPH_PROFILE;
}

/**
 * Maps an Ingredient record cleanly into one of the 9 official PPH food groups (Bapanas / NBM).
 */
export function mapIngredientToPphGroup(ing: Ingredient): PphGroupId {
  const nameLower = `${ing.name} ${ing.tkpiGroup || ''}`.toLowerCase();
  const codePrefix = (ing.tkpiCode || ing.tkpiGroup || '').trim().toUpperCase().slice(0, 1);

  // 1. Explicit PerBPOM / NBM exceptions first
  // Susu Kental Manis is classified as sugar/sweetener (gula), NOT animal milk
  if (/kental\s+manis|\bskm\b/.test(nameLower)) {
    return 'gula';
  }
  // Coconut, santan, kemiri, wijen, cacao are NBM "Buah/Biji Berminyak"
  if (/\b(kelapa|santan|kemiri|wijen|biji\s+bunga|chia|flax|kakao)\b/.test(nameLower) && !/\bminyak\b/.test(nameLower)) {
    return 'buah_biji_berminyak';
  }

  // 2. Verified ingredient categories take strict precedence over ambiguous words
  //    (prevents "Ikan Teri Nasi" -> padi_padian, "Susu Kedelai" -> pangan_hewani,
  //     "Alpukat Mentega" -> minyak_lemak, "Tauge Kacang Hijau" -> kacang_kacangan)
  if (ing.category === 'protein_hewani') return 'pangan_hewani';
  if (ing.category === 'protein_nabati') return 'kacang_kacangan';
  if (ing.category === 'sayur_buah') return 'sayur_buah';
  if (ing.category === 'minyak_lemak') return 'minyak_lemak';

  if (ing.category === 'tepung_pati' || ing.category === 'serealia_umbi') {
    if (
      /\b(tapioka|kanji|mocaf|singkong|ubi\s+kayu|ubi\s+jalar|ubi\s+ungu|ubi\s+oranye|ubi\s+putih|kentang|talas|ganyong|garut|sagu|suweg|porang|bengkuang|sukun)\b/.test(
        nameLower
      ) ||
      codePrefix === 'B'
    ) {
      return 'umbi_umbian';
    }
    if (/\b(kacang\s+hijau|kedelai|hunkwe)\b/.test(nameLower) || codePrefix === 'C') {
      return 'kacang_kacangan';
    }
    return 'padi_padian';
  }

  if (ing.category === 'bumbu_tambahan') {
    if (codePrefix === 'L' || /\b(gula|madu|sirup|aren|palem)\b/.test(nameLower)) {
      return 'gula';
    }
    return 'lain_lain';
  }

  // 3. Fallback for custom/imported ingredients with unverified categories
  if (['F', 'G', 'H', 'I'].includes(codePrefix)) return 'pangan_hewani';
  if (codePrefix === 'B') return 'umbi_umbian';
  if (codePrefix === 'A') return 'padi_padian';
  if (codePrefix === 'C') return 'kacang_kacangan';
  if (['D', 'E'].includes(codePrefix)) return 'sayur_buah';
  if (codePrefix === 'K') return 'minyak_lemak';
  if (codePrefix === 'L') return 'gula';

  if (/\b(tapioka|kanji|mocaf|singkong|ubi|kentang|talas|garut|sagu|sukun)\b/.test(nameLower)) {
    return 'umbi_umbian';
  }
  if (/\b(ikan|teri|kembung|patin|lele|tuna|tongkol|cakalang|bandeng|gabus|udang|cumi|telur|ayam|hati|daging|sapi|kambing|keju|yogurt|bebek)\b/.test(nameLower)) {
    return 'pangan_hewani';
  }
  if (/\b(tempe|tahu|kedelai|kacang\s+hijau|kacang\s+merah|kacang\s+tanah|kacang\s+tunggak|edamame|oncom)\b/.test(nameLower)) {
    return 'kacang_kacangan';
  }
  if (/\b(susu)\b/.test(nameLower)) return 'pangan_hewani';
  if (/\b(beras|nasi|terigu|gandum|jagung|sorgum|oat|mi|mie|bihun|kwetiau|roti|biskuit|ketan|haver)\b/.test(nameLower)) {
    return 'padi_padian';
  }
  if (/\b(minyak|margarin|mentega|butter|lemak)\b/.test(nameLower)) return 'minyak_lemak';
  if (/\b(gula|madu|sirup|aren|palem)\b/.test(nameLower)) return 'gula';
  if (/\b(kelor|bayam|katuk|wortel|labu|waluh|pisang|kangkung|sawi|brokoli|tomat|buncis|kacang\s+panjang|kemangi|daun\s+bawang|seledri|pepaya|mangga|alpukat|jeruk|apel|nanas|jamur|terong|oyong|timun|kol|kubis|tauge)\b/.test(nameLower)) {
    return 'sayur_buah';
  }
  return 'lain_lain';
}

export interface RecipePphEvaluation {
  province: ProvincePphEntry;
  presentGroups: PphGroupId[];
  scoredGroups: PphGroupId[]; // out of 8 scored PPH groups (excluding lain_lain)
  groupCount: number; // distinct PPH groups present (out of 9)
  diversityLevel: 'sangat_beragam' | 'beragam' | 'perlu_variasi';
  diversityLabel: string;
  helpsDeficitGroups: PphGroupId[];
  parentFriendlySummary: string;
}

export function evaluateRecipePphDiversity(
  recipe: Recipe,
  ingredientMap: Map<string, Ingredient>,
  provinceId?: string | null
): RecipePphEvaluation {
  const province = getProvincePph(provinceId);
  const groupSet = new Set<PphGroupId>();

  for (const item of recipe.ingredients) {
    if (item.gramsPerPortion <= 0) continue;
    const ing = ingredientMap.get(item.id);
    if (!ing) continue;
    groupSet.add(mapIngredientToPphGroup(ing));
  }

  const presentGroups = PPH_GROUP_ORDER.filter((g) => groupSet.has(g));
  const scoredGroups = presentGroups.filter((g) => g !== 'lain_lain');
  const groupCount = presentGroups.length;

  let diversityLevel: RecipePphEvaluation['diversityLevel'] = 'perlu_variasi';
  let diversityLabel = 'Perlu Tambah Ragam Bahan';
  if (scoredGroups.length >= 4) {
    diversityLevel = 'sangat_beragam';
    diversityLabel = 'Sangat Beragam (B2SA)';
  } else if (scoredGroups.length >= 3) {
    diversityLevel = 'beragam';
    diversityLabel = 'Beragam Baik (B2SA)';
  }

  const helpsDeficitGroups = province.priorityDeficitGroups.filter((g) => groupSet.has(g));

  let parentFriendlySummary: string;
  const areaLabel = province.id === 'nasional' ? 'Indonesia' : province.name;
  if (helpsDeficitGroups.length > 0) {
    const names = helpsDeficitGroups.map((g) => PPH_GROUPS[g].shortName);
    const joined =
      names.length === 1
        ? names[0]
        : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
    parentFriendlySummary = `Menu ini membantu menambah ${joined} yang masih perlu ditingkatkan di ${areaLabel}.`;
  } else {
    const missingNames = province.priorityDeficitGroups
      .slice(0, 2)
      .map((g) => PPH_GROUPS[g].shortName)
      .join(' atau ');
    parentFriendlySummary = `Bisa dilengkapi dengan tambahan ${missingNames} agar semakin seimbang untuk keluarga di ${areaLabel}.`;
  }

  return {
    province,
    presentGroups,
    scoredGroups,
    groupCount,
    diversityLevel,
    diversityLabel,
    helpsDeficitGroups,
    parentFriendlySummary,
  };
}
