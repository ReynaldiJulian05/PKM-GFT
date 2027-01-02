import React, { useMemo, useState } from 'react';
import {
  Search,
  Mic,
  MicOff,
  Camera,
  ExternalLink,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Plus,
  Globe,
  ShieldAlert,
} from 'lucide-react';
import type { Ingredient, NutrientRecord, UiMode } from '../types';
import { INGREDIENT_CATEGORIES, buildCekBpomUrl } from '../data/profiles';
import { SOURCE_TIERS } from '../data/safetyGuard';
import {
  getBpomExpiryStatus,
  parseBpomQuery,
  parseCekBpomPastedText,
} from '../services/unitParser';
import {
  ocrPackagedLabelFromImage,
  searchOpenFoodFactsId,
  searchUsdaFdc,
} from '../services/externalApis';
import { validateIngredientRecord } from '../services/safetyEngine';
import {
  computeVitaminARae,
  formatBPOMVal,
  normalizeTkpiCode,
  nullableNum,
} from '../services/nutritionEngine';
import { useVoiceSearch } from '../hooks/useAppCapabilities';
import { IngredientDetailDrawer } from './IngredientDetailDrawer';

interface BahanViewProps {
  uiMode: UiMode;
  ingredients: Ingredient[];
  usdaApiKey: string;
  onSaveCustomIngredient: (ing: Ingredient) => void;
  onBulkImportIngredients: (ings: Ingredient[]) => void;
}

type TierTab = 'tkpi' | 'bpom_ocr' | 'usda' | 'off';

const ALLERGEN_DETECTION_RULES: Array<{ label: string; regex: RegExp }> = [
  { label: 'Gluten / Gandum', regex: /\b(gandum|terigu|gluten|barley|gandum utuh|oat|malt|mi |mie |pasta|roti)\b/i },
  { label: 'Susu', regex: /\b(susu|whey|kasein|laktosa|keju|mentega|butter|krim|cream|yogurt|kental manis|skim)\b/i },
  { label: 'Telur', regex: /\b(telur|egg|ovalbumin|mayones|mayonnaise)\b/i },
  { label: 'Ikan', regex: /\b(ikan|teri|tuna|tongkol|cakalang|salmon|patin|lele|kembung|bandeng|sarden|bonito|kecap ikan)\b/i },
  { label: 'Krustasea / Udang', regex: /\b(udang|ebi|kepiting|rajungan|lobster|terasi|petis udang)\b/i },
  { label: 'Moluska / Kerang', regex: /\b(kerang|cumi|sotong|gurita|tiram|saus tiram)\b/i },
  { label: 'Kedelai', regex: /\b(kedelai|kedele|tempe|tahu|kecap|tauco|lesitin kedelai|soy|soya|edamame|miso)\b/i },
  { label: 'Kacang Tanah', regex: /\b(kacang tanah|peanut|selai kacang|bumbu pecel)\b/i },
  { label: 'Kacang Pohon', regex: /\b(kemiri|almond|mede|mente|kenari|hazelnut|pistachio|walnut|kacang pohon)\b/i },
  { label: 'Wijen', regex: /\b(wijen|sesame|tahini|minyak wijen)\b/i },
  { label: 'Sulfit', regex: /\b(sulfit|sulfite|natrium metabisulfit|belirang dioksida|e22[0-8])\b/i },
];

function detectAllergensFromText(text: string): string[] {
  if (!text.trim()) return [];
  const found: string[] = [];
  for (const rule of ALLERGEN_DETECTION_RULES) {
    if (rule.regex.test(text)) found.push(rule.label);
  }
  return found;
}

export const BahanView: React.FC<BahanViewProps> = ({
  uiMode,
  ingredients,
  usdaApiKey,
  onSaveCustomIngredient,
  onBulkImportIngredients,
}) => {
  const [tierTab, setTierTab] = useState<TierTab>('tkpi');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedIng, setSelectedIng] = useState<Ingredient | null>(null);
  const [sortBy, setSortBy] = useState<'name' | 'protein' | 'iron' | 'sodium' | 'bdd'>('name');

  // Tier 2: BPOM & Label Photo OCR state
  const [bpomSearchText, setBpomSearchText] = useState('');
  const [bpomPasteText, setBpomPasteText] = useState('');
  const [labelLoading, setLabelLoading] = useState(false);
  const [labelOcrProgress, setLabelOcrProgress] = useState('');
  const [labelMsg, setLabelMsg] = useState('');
  const [labelErr, setLabelErr] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftBrand, setDraftBrand] = useState('');
  const [draftCategory, setDraftCategory] = useState('bumbu_tambahan');
  const [draftRegNum, setDraftRegNum] = useState('');
  const [draftValidUntil, setDraftValidUntil] = useState('');
  const [draftServingG, setDraftServingG] = useState('100');
  const [draftComp, setDraftComp] = useState('');
  const [draftEnergy, setDraftEnergy] = useState('');
  const [draftProtein, setDraftProtein] = useState('');
  const [draftFat, setDraftFat] = useState('');
  const [draftSatFat, setDraftSatFat] = useState('');
  const [draftCarbs, setDraftCarbs] = useState('');
  const [draftFiber, setDraftFiber] = useState('');
  const [draftSugar, setDraftSugar] = useState('');
  const [draftSodium, setDraftSodium] = useState('');

  // Tier 4 & 5 live search state
  const [extQuery, setExtQuery] = useState('');
  const [extLoading, setExtLoading] = useState(false);
  const [extError, setExtError] = useState('');
  const [usdaResults, setUsdaResults] = useState<Ingredient[]>([]);
  const [offResults, setOffResults] = useState<Ingredient[]>([]);
  const [bulkFeedback, setBulkFeedback] = useState('');

  const { isListening, supported: voiceSupported, toggleListening } = useVoiceSearch((t) => setQuery(t));
  const isMudah = uiMode === 'mudah';

  const parsedBpomQuery = useMemo(() => parseBpomQuery(bpomSearchText), [bpomSearchText]);

  const filteredTkpi = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qCompact = q.replace(/[\s-]+/g, '');
    const list = ingredients.filter((ing) => {
      if (category !== 'all' && ing.category !== category) return false;
      if (!q) return true;
      const codeCompact = (ing.tkpiCode || '').toLowerCase().replace(/[\s-]+/g, '');
      return (
        ing.name.toLowerCase().includes(q) ||
        ing.aliases.some((a) => a.toLowerCase().includes(q)) ||
        (codeCompact && codeCompact.includes(qCompact)) ||
        (ing.tkpiOldCode || '').toLowerCase().includes(qCompact) ||
        (ing.bpom?.regNumber || '').toLowerCase().includes(q) ||
        ing.latinName.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'id');
      if (sortBy === 'bdd') return b.bddPercent - a.bddPercent;
      return (b.nutrientsPer100g[sortBy] ?? -1) - (a.nutrientsPer100g[sortBy] ?? -1);
    });
  }, [ingredients, query, category, sortBy]);

  const handleLabelPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLabelLoading(true);
    setLabelOcrProgress('Membaca foto label kemasan...');
    setLabelErr('');
    setLabelMsg('');

    const reader = new FileReader();
    reader.onload = async () => {
      const res = await ocrPackagedLabelFromImage(
        String(reader.result || ''),
        file.type || 'image/jpeg',
        (_pct, msg) => setLabelOcrProgress(msg)
      );
      setLabelLoading(false);
      setLabelOcrProgress('');
      if (res.ok && res.labelData) {
        const d = res.labelData;
        setDraftName(d.productName || '');
        setDraftBrand(d.brand || '');
        setDraftRegNum(d.bpomNumber || '');
        setDraftServingG(String(d.servingSizeG || 100));
        setDraftComp(d.composition || '');
        const n = d.nutrientsPerServing || {};
        setDraftEnergy(n.energy !== null && n.energy !== undefined ? String(n.energy) : '');
        setDraftProtein(n.protein !== null && n.protein !== undefined ? String(n.protein) : '');
        setDraftFat(n.fat !== null && n.fat !== undefined ? String(n.fat) : '');
        setDraftSatFat(n.satFat !== null && n.satFat !== undefined ? String(n.satFat) : '');
        setDraftCarbs(n.carbs !== null && n.carbs !== undefined ? String(n.carbs) : '');
        setDraftFiber(n.fiber !== null && n.fiber !== undefined ? String(n.fiber) : '');
        setDraftSugar(n.sugar !== null && n.sugar !== undefined ? String(n.sugar) : '');
        setDraftSodium(n.sodium !== null && n.sodium !== undefined ? String(n.sodium) : '');
        setLabelMsg(
          res.usedLocalOcr
            ? 'Foto label dibaca langsung di browser (OCR Lokal Gratis & Offline)! Periksa angka, kategori & alergen lalu klik Simpan.'
            : `Foto label berhasil dibaca (${res.provider || 'AI Server'})! Periksa angka, kategori, dan alergen lalu klik Simpan.`
        );
      } else {
        setLabelErr(res.error || 'Gagal membaca foto label. Silakan isi manual atau gunakan Tempel Pintar CekBPOM.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSmartPasteBpom = () => {
    const parsed = parseCekBpomPastedText(bpomPasteText);
    if (parsed.productName) setDraftName(parsed.productName);
    if (parsed.brand) setDraftBrand(parsed.brand);
    if (parsed.regNumber) setDraftRegNum(parsed.regNumber);
    if (parsed.validUntil) setDraftValidUntil(parsed.validUntil);
    setLabelMsg(
      parsed.regNumber
        ? `Berhasil mengenali ${parsed.regNumber} (${parsed.productName || 'Produk BPOM'}).`
        : 'Teks CekBPOM diproses. Lengkapi nama produk dan nilai gizi bila diperlukan.'
    );
  };

  const handleSaveTier2Ingredient = () => {
    const cleanName = draftName.trim();
    if (!cleanName) {
      setLabelErr('Nama produk kemasan wajib diisi.');
      return;
    }
    const servingG = Math.max(1, Number(draftServingG) || 100);
    const scale100 = 100 / servingG;
    const to100 = (s: string): number | null => {
      const n = nullableNum(s);
      return n === null ? null : Math.round(n * scale100 * 10) / 10;
    };

    const nutrientsPer100g: NutrientRecord = {
      energy: to100(draftEnergy),
      protein: to100(draftProtein),
      fat: to100(draftFat),
      satFat: to100(draftSatFat),
      carbs: to100(draftCarbs),
      fiber: to100(draftFiber),
      sugar: to100(draftSugar),
      sodium: to100(draftSodium),
    };

    const detectedAllergens = detectAllergensFromText(`${cleanName} ${draftComp}`);
    const bpomParsed = parseBpomQuery(draftRegNum);
    const candidate: Ingredient = {
      id: `bpom-${Date.now().toString(36)}`,
      name: draftBrand ? `${cleanName} (${draftBrand})` : cleanName,
      aliases: [cleanName.toLowerCase(), draftBrand.toLowerCase(), draftRegNum.toLowerCase()].filter(Boolean),
      tkpiCode: null,
      tkpiOldCode: null,
      tkpiGroup: null,
      latinName: '',
      englishName: cleanName,
      tkpiSource: 'Label Kemasan Fisik / CekBPOM RI (Tier 2)',
      valueType: 'label_tier2',
      bddPercent: 100,
      fiberTypeNote: 'Mengacu label fisik kemasan.',
      ralatNote: '',
      halalStatus: 'check_halal_cert',
      category: draftCategory || 'bumbu_tambahan',
      group: 'utama',
      isPackaged: true,
      composition: draftComp.trim() || cleanName,
      allergens: detectedAllergens,
      urtRatio: 15,
      urtUnit: 'sdm',
      isLiquid: false,
      densityGPerMl: 1,
      pricePerKg: 35000,
      coopDiscount: 0.9,
      shelfLife: 'lihat kemasan',
      color: '#0369A1',
      iconType: 'packaged',
      sourceTier: 2,
      sourceType: 'bpom_label',
      sourceLabel: 'Tier 2 • Label Fisik / BPOM',
      sourceUrl: buildCekBpomUrl(draftRegNum || cleanName),
      verifiedAt: new Date().toISOString().slice(0, 10),
      bpom: {
        type: 'PO',
        regNumber: bpomParsed.regCategory ? bpomParsed.normalized : draftRegNum || null,
        regCategory: bpomParsed.regCategory,
        productNameOfficial: cleanName,
        brand: draftBrand || 'Produk Kemasan',
        packaging: null,
        registrant: null,
        registrantLocation: null,
        issuedDate: null,
        validUntil: draftValidUntil || null,
        issuedBy: 'BPOM RI',
        rawComposition: draftComp.trim() || null,
        searchUrl: buildCekBpomUrl(draftRegNum || cleanName),
        verifiedAt: new Date().toISOString().slice(0, 10),
        verificationMethod: 'label_ocr_or_smart_paste',
      },
      nutrientValueTypes: {
        energy: nutrientsPer100g.energy !== null ? 'label_tier2' : undefined,
        protein: nutrientsPer100g.protein !== null ? 'label_tier2' : undefined,
        fat: nutrientsPer100g.fat !== null ? 'label_tier2' : undefined,
        satFat: nutrientsPer100g.satFat !== null ? 'label_tier2' : undefined,
        carbs: nutrientsPer100g.carbs !== null ? 'label_tier2' : undefined,
        fiber: nutrientsPer100g.fiber !== null ? 'label_tier2' : undefined,
        sugar: nutrientsPer100g.sugar !== null ? 'label_tier2' : undefined,
        sodium: nutrientsPer100g.sodium !== null ? 'label_tier2' : undefined,
      },
      nutrientsPer100g,
      isCustom: true,
    };

    const validation = validateIngredientRecord(candidate);
    if (!validation.valid) {
      setLabelErr(validation.errors.join(' '));
      return;
    }

    onSaveCustomIngredient(candidate);
    setLabelErr('');
    setLabelMsg(
      `"${candidate.name}" berhasil disimpan ke Bank Bahan (IndexedDB)!${
        detectedAllergens.length > 0 ? ` Alergen terdeteksi: ${detectedAllergens.join(', ')}.` : ''
      }`
    );
    setDraftName('');
    setDraftComp('');
    setDraftSatFat('');
    setDraftFiber('');
    setDraftRegNum('');
  };

  const handleBulkDatasetUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        const rawList: Array<Record<string, unknown>> = file.name.endsWith('.json')
          ? JSON.parse(text)
          : (() => {
              const lines = text.split(/\r?\n/).filter(Boolean);
              const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
              return lines.slice(1).map((line) => {
                const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
                const obj: Record<string, unknown> = {};
                headers.forEach((h, idx) => {
                  obj[h] = cols[idx];
                });
                return obj;
              });
            })();

        const accepted: Ingredient[] = [];
        let blockedCount = 0;

        for (const row of rawList) {
          const name = String(row.name || row.nama || '').trim();
          if (!name) continue;
          const bdd = Number(row.bddPercent ?? row.bdd ?? 100);
          const tkpiCode = normalizeTkpiCode(String(row.tkpiCode ?? row.kode ?? ''));
          const retinolMcg = nullableNum(row.retinolMcg ?? row.retinol);
          const betaCaroteneMcg = nullableNum(row.betaCaroteneMcg ?? row.beta_karoten ?? row.bkar);
          const totalCaroteneMcg = nullableNum(row.totalCaroteneMcg ?? row.karoten_total);
          const vitADirect = nullableNum(row.vitA ?? row.vit_a);
          const vitA =
            vitADirect !== null
              ? vitADirect
              : computeVitaminARae({ retinolMcg, betaCaroteneMcg, totalCaroteneMcg });

          const candidate: Ingredient = {
            id: String(row.id || `tkpi-imp-${Date.now().toString(36)}-${accepted.length}`),
            name,
            aliases: Array.isArray(row.aliases) ? (row.aliases as string[]) : [],
            tkpiCode,
            tkpiOldCode: row.tkpiOldCode ? String(row.tkpiOldCode) : null,
            tkpiGroup: row.tkpiGroup ? String(row.tkpiGroup) : null,
            latinName: String(row.latinName || ''),
            englishName: String(row.englishName || name),
            tkpiSource: 'Impor Dataset TKPI Kemenkes RI (panganku.org / TKPI 2020)',
            valueType: 'analytical',
            bddPercent: Number.isFinite(bdd) ? bdd : 100,
            fiberTypeNote: 'Dataset impor TKPI Kemenkes RI.',
            ralatNote: '',
            halalStatus: 'halal_natural',
            category: String(row.category || 'serealia_umbi'),
            group: 'utama',
            isPackaged: false,
            composition: name,
            allergens: [],
            urtRatio: 15,
            urtUnit: 'sdm',
            isLiquid: false,
            densityGPerMl: 1,
            pricePerKg: Number(row.pricePerKg) || 18000,
            coopDiscount: 0.85,
            shelfLife: 'sesuai bahan',
            color: '#1E6B3B',
            iconType: 'tkpi',
            sourceTier: 1,
            sourceType: 'tkpi',
            sourceLabel: 'Tier 1 • TKPI Kemenkes RI',
            sourceUrl: 'https://www.panganku.org/id-ID/semua_nutrisi',
            verifiedAt: new Date().toISOString().slice(0, 10),
            bpom: {
              type: 'PO',
              regNumber: null,
              regCategory: null,
              productNameOfficial: name,
              brand: 'TKPI Kemenkes RI',
              packaging: null,
              registrant: null,
              registrantLocation: null,
              issuedDate: null,
              validUntil: null,
              issuedBy: null,
              rawComposition: null,
              searchUrl: buildCekBpomUrl(name),
              verifiedAt: null,
              verificationMethod: 'tkpi_bulk_import',
            },
            nutrientValueTypes: {},
            nutrientsPer100g: {
              water: nullableNum(row.water ?? row.air),
              ash: nullableNum(row.ash ?? row.abu),
              energy: nullableNum(row.energy ?? row.energi),
              protein: nullableNum(row.protein),
              fat: nullableNum(row.fat ?? row.lemak),
              carbs: nullableNum(row.carbs ?? row.karbohidrat),
              fiber: nullableNum(row.fiber ?? row.serat),
              sodium: nullableNum(row.sodium ?? row.natrium),
              calcium: nullableNum(row.calcium ?? row.kalsium),
              iron: nullableNum(row.iron ?? row.besi),
              zinc: nullableNum(row.zinc ?? row.seng),
              retinolMcg,
              betaCaroteneMcg,
              totalCaroteneMcg,
              vitA,
              vitC: nullableNum(row.vitC ?? row.vit_c),
            },
            isCustom: true,
          };

          const check = validateIngredientRecord(candidate);
          if (check.valid) accepted.push(candidate);
          else blockedCount += 1;
        }

        if (accepted.length > 0) onBulkImportIngredients(accepted);
        setBulkFeedback(
          `Impor selesai: ${accepted.length} bahan disimpan ke IndexedDB (${blockedCount} ditolak otomatis oleh SAFETY_GUARD / anti-OCR).`
        );
      } catch {
        setBulkFeedback('Berkas CSV/JSON tidak dapat dibaca. Pastikan formatnya valid.');
      }
    };
    reader.readAsText(file);
  };

  const handleDownloadTkpiTemplate = () => {
    const csv = [
      'tkpiCode,name,category,bddPercent,water,energy,protein,fat,carbs,fiber,sodium,calcium,iron,zinc,retinolMcg,betaCaroteneMcg,vitC',
      'AP0272,"Beras Merah Pecah Kulit (contoh 4-digit panganku.org)",serealia_umbi,100,12.1,352,7.3,0.9,76.2,0.8,10,15,4.2,1.9,t.d.,t.d.,0',
      'GP0053,"Ikan Kembung Segar (contoh 4-digit panganku.org)",protein_hewani,80,71.4,125,21.3,3.4,2.2,0,214,136,0.8,1.1,30,t.d.,0',
      'ER073,"Daun Kelor Segar (contoh 3-digit TKPI 2020)",sayur_buah,65,75.5,92,5.1,1.6,14.3,8.2,14,1077,6.0,0.6,0,3266,22',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template-impor-tkpi-panganku.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSearchExternal = async (provider: 'usda' | 'off') => {
    const q = extQuery.trim();
    if (!q) return;
    setExtLoading(true);
    setExtError('');
    if (provider === 'usda') {
      const res = await searchUsdaFdc(q, usdaApiKey);
      setUsdaResults(res.items);
      if (!res.ok) setExtError(res.error || 'Gagal mencari di USDA FDC.');
    } else {
      const res = await searchOpenFoodFactsId(q);
      setOffResults(res.items);
      if (!res.ok) setExtError(res.error || 'Gagal mencari di Open Food Facts Indonesia.');
    }
    setExtLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* Tier Navigation Header */}
      <section className="bg-white rounded-3xl border border-[#DDD6C8] p-5 space-y-4">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#181C19]">
            Bank Bahan 5-Tier &amp; CekBPOM RI
          </h2>
          <p className="text-base text-[#525853] mt-1">
            {ingredients.length} bahan TKPI 2020 siap offline, foto label kemasan, CekBPOM RI, USDA FDC, dan Open Food Facts ID.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {(
            [
              { id: 'tkpi', label: `Tier 1 · TKPI (${ingredients.length})` },
              { id: 'bpom_ocr', label: 'Tier 2 · Foto Label & BPOM' },
              { id: 'usda', label: 'Tier 4 · USDA FDC' },
              { id: 'off', label: 'Tier 5 · Barcode OFF ID' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              data-testid={`tier-tab-${t.id}`}
              onClick={() => {
                setTierTab(t.id);
                setExtError('');
              }}
              className={`min-h-[50px] px-3.5 rounded-xl border text-sm font-bold transition cursor-pointer ${
                tierTab === t.id
                  ? 'bg-[#1E6B3B] text-white border-[#1E6B3B]'
                  : 'bg-[#F7F4EE] text-[#181C19] border-[#DDD6C8] hover:bg-[#EFEAE0]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {/* TIER 1: TKPI 2020 Local Catalog + Synonym Search + Bulk Importer */}
      {tierTab === 'tkpi' && (
        <section className="bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search className="w-5 h-5 text-[#525853] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  data-testid="bahan-search-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari bahan atau nama daerah: brambang, waluh, aci, ati ayam, kelor..."
                  className="w-full min-h-[52px] pl-12 pr-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-base"
                />
              </div>
              {voiceSupported && (
                <button
                  type="button"
                  onClick={toggleListening}
                  aria-label="Cari bahan dengan suara"
                  className={`min-h-[52px] min-w-[52px] rounded-xl border flex items-center justify-center cursor-pointer ${
                    isListening ? 'bg-[#B91C1C] text-white border-[#B91C1C]' : 'bg-[#F7F4EE] border-[#DDD6C8]'
                  }`}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-[#1E6B3B]" />}
                </button>
              )}
            </div>

            {!isMudah && (
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadTkpiTemplate}
                  className="min-h-[52px] px-3.5 rounded-xl bg-white border border-[#DDD6C8] hover:bg-[#F7F4EE] text-[#181C19] font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#1E6B3B]" />
                  <span>Template CSV TKPI</span>
                </button>
                <label className="min-h-[52px] px-4 rounded-xl bg-[#EFEAE0] hover:bg-[#E4DCCE] text-[#181C19] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4 text-[#1E6B3B]" />
                  <span>Impor Massal TKPI CSV/JSON</span>
                  <input type="file" accept=".csv,.json" onChange={handleBulkDatasetUpload} className="sr-only" />
                </label>
              </div>
            )}
          </div>

          {bulkFeedback && (
            <div role="status" className="p-3.5 rounded-xl bg-[#E5F3EA] text-[#1E6B3B] text-sm font-semibold">
              {bulkFeedback}
            </div>
          )}

          {/* Category Filter */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {INGREDIENT_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`min-h-[42px] px-3.5 rounded-xl border text-sm font-bold whitespace-nowrap cursor-pointer ${
                  category === c.id
                    ? 'bg-[#181C19] text-white border-[#181C19]'
                    : 'bg-[#F7F4EE] text-[#181C19] border-[#DDD6C8]'
                }`}
              >
                {c.short}
              </button>
            ))}
          </div>

          {/* List View: Spacious Cards in Mode Mudah / Sortable Table in Mode UMKM */}
          {isMudah ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredTkpi.slice(0, 60).map((ing) => (
                <button
                  key={ing.id}
                  type="button"
                  onClick={() => setSelectedIng(ing)}
                  className="text-left p-4 rounded-2xl border border-[#DDD6C8] bg-[#F7F4EE]/45 hover:bg-white hover:border-[#1E6B3B] transition cursor-pointer space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-base text-[#181C19]">{ing.name}</div>
                    <span className="font-mono text-xs font-bold text-[#1E6B3B] shrink-0">
                      BDD {ing.bddPercent}%
                    </span>
                  </div>
                  <div className="text-xs text-[#525853]">
                    {SOURCE_TIERS[ing.sourceTier]?.short}
                    {ing.aliases.length > 0 && ` · Juga disebut: ${ing.aliases.slice(0, 3).join(', ')}`}
                  </div>
                  <div className="pt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-sm font-semibold text-[#181C19] tabular-nums">
                    <span>{formatBPOMVal(ing.nutrientsPer100g.energy ?? null, 'energy')}</span>
                    <span className="text-[#1E6B3B]">Prot {formatBPOMVal(ing.nutrientsPer100g.protein ?? null, 'protein')}</span>
                    <span>Garam {formatBPOMVal(ing.nutrientsPer100g.sodium ?? null, 'sodium')}</span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto border border-[#DDD6C8] rounded-2xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F4EE] border-b border-[#DDD6C8] text-xs font-bold text-[#525853]">
                  <tr>
                    <th className="py-3 px-3.5">
                      <button type="button" onClick={() => setSortBy('name')} className="cursor-pointer hover:text-[#181C19]">
                        Nama Bahan (per 100 g BDD)
                      </button>
                    </th>
                    <th className="py-3 px-2.5 text-right">
                      <button type="button" onClick={() => setSortBy('bdd')} className="cursor-pointer hover:text-[#181C19]">
                        BDD%
                      </button>
                    </th>
                    <th className="py-3 px-2.5 text-right">Energi</th>
                    <th className="py-3 px-2.5 text-right">
                      <button type="button" onClick={() => setSortBy('protein')} className="cursor-pointer hover:text-[#181C19]">
                        Protein
                      </button>
                    </th>
                    <th className="py-3 px-2.5 text-right">
                      <button type="button" onClick={() => setSortBy('iron')} className="cursor-pointer hover:text-[#181C19]">
                        Fe (mg)
                      </button>
                    </th>
                    <th className="py-3 px-2.5 text-right">
                      <button type="button" onClick={() => setSortBy('sodium')} className="cursor-pointer hover:text-[#181C19]">
                        Na (mg)
                      </button>
                    </th>
                    <th className="py-3 px-3">Sumber / Tier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDD6C8]/70">
                  {filteredTkpi.slice(0, 100).map((ing) => (
                    <tr
                      key={ing.id}
                      onClick={() => setSelectedIng(ing)}
                      className="hover:bg-[#F7F4EE]/70 cursor-pointer"
                    >
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-[#181C19]">{ing.name}</div>
                        <div className="text-xs text-[#525853]">
                          {ing.tkpiCode ? `Kode ${ing.tkpiCode} · ` : ''}
                          {ing.latinName || ing.bpom?.regNumber || ''}
                        </div>
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums">{ing.bddPercent}%</td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                        {ing.nutrientsPer100g.energy ?? 't.d.'}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono font-bold text-[#1E6B3B] tabular-nums">
                        {ing.nutrientsPer100g.protein ?? 't.d.'}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                        {ing.nutrientsPer100g.iron ?? 't.d.'}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono tabular-nums">
                        {ing.nutrientsPer100g.sodium ?? 't.d.'}
                      </td>
                      <td className="py-3 px-3 text-xs font-semibold text-[#525853]">
                        Tier {ing.sourceTier}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Selected Ingredient Detail Drawer */}
          <IngredientDetailDrawer
            ingredient={selectedIng}
            onClose={() => setSelectedIng(null)}
          />
        </section>
      )}

      {/* TIER 2: Foto Label Gizi Kemasan (Vision OCR) + CekBPOM RI Detector & Smart Paste */}
      {tierTab === 'bpom_ocr' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: CekBPOM RI Detector + Smart Paste + Photo OCR */}
          <div className="bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <h3 className="font-serif text-xl font-bold text-[#181C19]">
                1. Foto Label Gizi Kemasan (Otomatis OCR)
              </h3>
              <p className="text-sm text-[#525853]">
                Foto tabel Informasi Nilai Gizi di belakang bungkus produk. Zat gizi yang tidak tertera akan disimpan sebagai <strong>t.d. (null)</strong>, bukan 0. Otomatis bekerja <strong>100% gratis &amp; offline</strong> lewat OCR lokal di browser jika server AI belum aktif.
              </p>
              <label className="block w-full p-5 rounded-2xl border-2 border-dashed border-[#1E6B3B]/45 bg-[#E5F3EA]/40 hover:bg-[#E5F3EA]/70 text-center cursor-pointer transition">
                <input type="file" accept="image/*" capture="environment" onChange={handleLabelPhotoUpload} className="sr-only" />
                {labelLoading ? (
                  <Loader2 className="w-7 h-7 text-[#1E6B3B] animate-spin mx-auto mb-1" />
                ) : (
                  <Camera className="w-7 h-7 text-[#1E6B3B] mx-auto mb-1" />
                )}
                <div className="font-bold text-base text-[#181C19]">
                  {labelLoading
                    ? labelOcrProgress || 'Membaca Foto Label Kemasan...'
                    : 'Ketuk untuk Foto Label Gizi Kemasan'}
                </div>
                <div className="text-xs text-[#525853] mt-1">
                  Foto tegak lurus &amp; terang agar angka gizi terbaca akurat (tanpa API key).
                </div>
              </label>
            </div>

            <div className="pt-4 border-t border-[#DDD6C8] space-y-3">
              <h3 className="font-serif text-xl font-bold text-[#181C19]">
                2. Detektor Nomor CekBPOM RI (MD / ML / P-IRT)
              </h3>
              <input
                type="text"
                data-testid="bpom-query-input"
                value={bpomSearchText}
                onChange={(e) => setBpomSearchText(e.target.value)}
                placeholder="Ketik kode MD 228809167006, ML, P-IRT, atau nama produk..."
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-base"
              />
              {bpomSearchText.trim() && (
                <div className="p-3.5 rounded-xl bg-[#E5F3EA] border border-[#1E6B3B]/30 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-bold text-[#1E6B3B]">Terdeteksi: {parsedBpomQuery.normalized}</span>
                    {parsedBpomQuery.regCategory && (
                      <span className="text-[#525853] ml-2">({parsedBpomQuery.regCategory})</span>
                    )}
                  </div>
                  <a
                    href={parsedBpomQuery.cekBpomUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#1E6B3B] text-white font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <span>Buka cekbpom.pom.go.id</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              <div className="space-y-2 pt-2">
                <label className="text-sm font-bold text-[#181C19] block">
                  Tempel Pintar (Smart Paste) Hasil Salinan CekBPOM
                </label>
                <textarea
                  rows={3}
                  value={bpomPasteText}
                  onChange={(e) => setBpomPasteText(e.target.value)}
                  placeholder="Tempel teks detail produk dari halaman cekbpom.pom.go.id di sini..."
                  className="w-full p-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm"
                />
                <button
                  type="button"
                  onClick={handleSmartPasteBpom}
                  className="min-h-[44px] px-4 rounded-xl bg-[#181C19] text-white font-bold text-sm cursor-pointer"
                >
                  Ekstrak Otomatis ke Formulir
                </button>
              </div>
            </div>
          </div>

          {/* Right: Structured Tier 2 Form */}
          <div className="bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-4">
            <h3 className="font-serif text-xl font-bold text-[#181C19]">
              Simpan Produk Kemasan ke Bank Bahan (Tier 2)
            </h3>

            {labelMsg && (
              <div className="p-3 rounded-xl bg-[#E5F3EA] text-[#1E6B3B] text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{labelMsg}</span>
              </div>
            )}
            {labelErr && (
              <div className="p-3 rounded-xl bg-[#FEE2E2] text-[#7F1D1D] text-sm font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{labelErr}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Nama Produk *</label>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Mis. Kecap Manis Rendah Garam"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Merek</label>
                <input
                  type="text"
                  value={draftBrand}
                  onChange={(e) => setDraftBrand(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Nomor Izin Edar (MD/ML/P-IRT)</label>
                <input
                  type="text"
                  value={draftRegNum}
                  onChange={(e) => setDraftRegNum(e.target.value)}
                  placeholder="MD 228809167006"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Masa Berlaku (YYYY-MM-DD)</label>
                <input
                  type="text"
                  value={draftValidUntil}
                  onChange={(e) => setDraftValidUntil(e.target.value)}
                  placeholder="2028-12-31"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono"
                />
                {draftValidUntil && (
                  <div className="text-xs text-[#1E6B3B] mt-0.5 font-semibold">
                    {getBpomExpiryStatus(draftValidUntil).label}
                  </div>
                )}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="tier2-category-select" className="text-xs font-bold text-[#525853] block mb-1">
                  Kategori Bahan
                </label>
                <select
                  id="tier2-category-select"
                  data-testid="tier2-category-select"
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-semibold text-[#181C19]"
                >
                  {INGREDIENT_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="tier2-comp-input" className="text-xs font-bold text-[#525853] block mb-1">
                  Komposisi Kemasan (Otomatis Deteksi 11 Alergen BPOM)
                </label>
                <textarea
                  id="tier2-comp-input"
                  rows={2}
                  value={draftComp}
                  onChange={(e) => setDraftComp(e.target.value)}
                  placeholder="Mis. Kedelai, gula merah, air, garam, tepung terigu..."
                  className="w-full p-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm"
                />
                {(() => {
                  const previewAllergens = detectAllergensFromText(`${draftName} ${draftComp}`);
                  return previewAllergens.length > 0 ? (
                    <div className="text-xs font-bold text-[#991B1B] mt-1">
                      Alergen terdeteksi otomatis: {previewAllergens.join(', ')}
                    </div>
                  ) : null;
                })()}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-sm">
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Takaran Saji (g)</label>
                <input type="number" value={draftServingG} onChange={(e) => setDraftServingG(e.target.value)} className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono" />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Energi (kkal)</label>
                <input type="text" value={draftEnergy} onChange={(e) => setDraftEnergy(e.target.value)} placeholder="t.d." className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono" />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Protein (g)</label>
                <input type="text" value={draftProtein} onChange={(e) => setDraftProtein(e.target.value)} placeholder="t.d." className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono" />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Lemak Total (g)</label>
                <input type="text" value={draftFat} onChange={(e) => setDraftFat(e.target.value)} placeholder="t.d." className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono" />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Lemak Jenuh (g)</label>
                <input
                  type="text"
                  data-testid="tier2-satfat-input"
                  value={draftSatFat}
                  onChange={(e) => setDraftSatFat(e.target.value)}
                  placeholder="t.d."
                  className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Karbohidrat (g)</label>
                <input type="text" value={draftCarbs} onChange={(e) => setDraftCarbs(e.target.value)} placeholder="t.d." className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono" />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Serat Pangan (g)</label>
                <input
                  type="text"
                  data-testid="tier2-fiber-input"
                  value={draftFiber}
                  onChange={(e) => setDraftFiber(e.target.value)}
                  placeholder="t.d."
                  className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Gula (g)</label>
                <input type="text" value={draftSugar} onChange={(e) => setDraftSugar(e.target.value)} placeholder="t.d." className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono" />
              </div>
              <div>
                <label className="text-xs font-bold text-[#525853] block mb-1">Natrium / Garam (mg)</label>
                <input type="text" value={draftSodium} onChange={(e) => setDraftSodium(e.target.value)} placeholder="t.d." className="w-full min-h-[42px] px-2.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono" />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveTier2Ingredient}
              className="w-full min-h-[52px] rounded-xl bg-[#1E6B3B] hover:bg-[#16552E] text-white font-bold text-base cursor-pointer"
            >
              Simpan Produk Terverifikasi ke Bank Bahan
            </button>
          </div>
        </section>
      )}

      {/* TIER 4: USDA FoodData Central */}
      {tierTab === 'usda' && (
        <section className="bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="font-serif text-xl font-bold text-[#181C19] flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#0D9488]" />
              <span>Tier 4 · USDA FoodData Central (Pelengkap 11 Zat Gizi Borrowed)</span>
            </h3>
            <p className="text-sm text-[#525853] mt-1">
              Melengkapi 11 komponen di luar TKPI 2020 (lemak jenuh, trans, kolesterol, gula, Vit. B6, B9, B12, D, E, magnesium, yodium).
            </p>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={extQuery}
              onChange={(e) => setExtQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSearchExternal('usda');
              }}
              placeholder="Ketik nama bahan dalam bahasa Inggris (mis. mackerel, tempeh, moringa, sweet potato)..."
              className="flex-1 min-h-[50px] px-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-base"
            />
            <button
              type="button"
              disabled={extLoading}
              onClick={() => handleSearchExternal('usda')}
              className="min-h-[50px] px-5 rounded-xl bg-[#1E6B3B] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {extLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Cari USDA'}
            </button>
          </div>
          {extError && <p className="text-sm font-semibold text-[#B91C1C]">{extError}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {usdaResults.map((item) => (
              <div key={item.id} className="p-4 rounded-2xl border border-[#DDD6C8] bg-[#F7F4EE]/50 space-y-2">
                <div className="text-xs font-bold text-[#0F766E]">Tier 4 • USDA FDC (Borrowed)</div>
                <div className="font-bold text-base text-[#181C19]">{item.name}</div>
                <div className="font-mono text-xs text-[#525853] tabular-nums">
                  Energi {item.nutrientsPer100g.energy ?? 't.d.'} kkal · Protein {item.nutrientsPer100g.protein ?? 't.d.'} g · Vit. D {item.nutrientsPer100g.vitD ?? 't.d.'} mcg
                </div>
                <button
                  type="button"
                  onClick={() => onSaveCustomIngredient(item)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#1E6B3B] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Simpan ke Bank Bahan</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TIER 5: Open Food Facts Indonesia */}
      {tierTab === 'off' && (
        <section className="bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-4">
          <div className="p-4 rounded-2xl bg-[#FEF3C7] border border-[#B45309]/40 text-[#78350F] flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="text-sm">
              <strong>Tier 5 • Data Komunitas — Cocokkan dengan bungkus fisik.</strong> Open Food Facts Indonesia hanya dipakai sebagai draf awal; selalu periksa kecocokan angka dengan label fisik produk.
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={extQuery}
              onChange={(e) => setExtQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleSearchExternal('off');
              }}
              placeholder="Ketik barcode EAN-13 (mis. 899...) atau nama produk kemasan Indonesia..."
              className="flex-1 min-h-[50px] px-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-base"
            />
            <button
              type="button"
              disabled={extLoading}
              onClick={() => handleSearchExternal('off')}
              className="min-h-[50px] px-5 rounded-xl bg-[#B45309] text-white font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {extLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Cari OFF ID'}
            </button>
          </div>
          {extError && <p className="text-sm font-semibold text-[#B91C1C]">{extError}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {offResults.map((item) => (
              <div key={item.id} className="p-4 rounded-2xl border border-[#B45309]/40 bg-[#FEF3C7]/35 space-y-2">
                <div className="text-xs font-extrabold text-[#92400E]">
                  Tier 5 • Data Komunitas — Cocokkan dengan bungkus fisik
                </div>
                <div className="font-bold text-base text-[#181C19]">{item.name}</div>
                <div className="font-mono text-xs text-[#525853] tabular-nums">
                  Energi {item.nutrientsPer100g.energy ?? 't.d.'} kkal · Gula {item.nutrientsPer100g.sugar ?? 't.d.'} g · Natrium {item.nutrientsPer100g.sodium ?? 't.d.'} mg
                </div>
                <button
                  type="button"
                  onClick={() => onSaveCustomIngredient(item)}
                  className="min-h-[42px] px-4 rounded-xl bg-[#181C19] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Simpan Draf ke Bank Bahan</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
