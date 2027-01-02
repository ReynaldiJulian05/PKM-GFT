import React, { useEffect, useState } from 'react';
import {
  X,
  Link2,
  Search,
  Camera,
  FileText,
  Mic,
  MicOff,
  Loader2,
  CheckCircle2,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import type { Ingredient, Recipe } from '../types';
import {
  fetchRecipeFromUrlWithFallback,
  ocrRecipeFromImage,
  searchOnlineRecipesGemini,
  type OnlineRecipeResult,
} from '../services/externalApis';
import {
  parseIngredientLine,
  parseRawRecipeText,
  type ParsedIngredientLine,
} from '../services/unitParser';
import { useVoiceSearch } from '../hooks/useAppCapabilities';

interface RecipeImportModalProps {
  open: boolean;
  initialSharedUrl?: string;
  initialSharedText?: string;
  ingredients: Ingredient[];
  onClose: () => void;
  onImportRecipe: (recipe: Recipe) => void;
}

type ImportTab = 'url' | 'search' | 'photo' | 'paste';

const SUPPORTED_RECIPE_SITES: Array<{ name: string; url: string; note: string }> = [
  { name: 'Masak Apa Hari Ini', url: 'https://www.masakapahariini.com/', note: 'Dukungan langsung' },
  { name: 'Endeus TV', url: 'https://endeus.tv/', note: 'Dukungan langsung' },
  { name: 'Kompas Food', url: 'https://www.kompas.com/food', note: 'Resep Nusantara' },
  { name: 'Cookpad Indonesia', url: 'https://cookpad.com/id', note: 'Tautan / Screenshot' },
  { name: 'Sajian Sedap', url: 'https://sajiansedap.grid.id/', note: 'Resep dapur & UMKM' },
  { name: 'Yummy App', url: 'https://www.yummy.co.id/', note: 'Resep praktis' },
  { name: 'ResepKoki', url: 'https://resepkoki.id/', note: 'Dukungan langsung' },
];

const POPULAR_ONLINE_QUERIES = [
  'Sayur Asem',
  'Sop Ikan',
  'Soto Ayam',
  'Perkedel Tempe',
  'Nasi Goreng',
  'Rendang',
];

export const RecipeImportModal: React.FC<RecipeImportModalProps> = ({
  open,
  initialSharedUrl,
  initialSharedText,
  ingredients,
  onClose,
  onImportRecipe,
}) => {
  const [tab, setTab] = useState<ImportTab>('url');
  const [urlInput, setUrlInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [pasteText, setPasteText] = useState('');
  const [loading, setLoading] = useState(false);
  const [ocrProgressText, setOcrProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [onlineResults, setOnlineResults] = useState<OnlineRecipeResult[]>([]);
  const [groundingSources, setGroundingSources] = useState<Array<{ url: string; title?: string }>>([]);

  // Review draft before saving
  const [draftTitle, setDraftTitle] = useState('');
  const [draftServings, setDraftServings] = useState(4);
  const [draftSourceUrl, setDraftSourceUrl] = useState('');
  const [draftItems, setDraftItems] = useState<ParsedIngredientLine[]>([]);
  const [draftSteps, setDraftSteps] = useState<string[]>([]);

  const { isListening, supported: voiceSupported, toggleListening } = useVoiceSearch((t) => {
    setSearchQuery(t);
  });

  useEffect(() => {
    if (!open) return;
    if (initialSharedUrl) {
      setTab('url');
      setUrlInput(initialSharedUrl);
    } else if (initialSharedText) {
      setTab('paste');
      setPasteText(initialSharedText);
    }
  }, [open, initialSharedUrl, initialSharedText]);

  if (!open) return null;

  const populateDraft = (
    title: string,
    servings: number,
    rawIngredientLines: string[],
    steps: string[],
    sourceUrl = ''
  ) => {
    setDraftTitle(title || 'Resep Impor');
    setDraftServings(Math.max(1, servings || 4));
    setDraftSourceUrl(sourceUrl);
    setDraftItems(rawIngredientLines.map((line) => parseIngredientLine(line, ingredients)));
    setDraftSteps(steps.length > 0 ? steps : ['Siapkan bahan dan masak hingga matang sempurna.']);
  };

  const handleFetchUrl = async () => {
    const clean = urlInput.trim();
    if (!clean) {
      setErrorMsg('Tempelkan tautan (link) resep terlebih dahulu.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setStatusNote('');
    const res = await fetchRecipeFromUrlWithFallback(clean);
    setLoading(false);

    if (res.ok && res.recipe) {
      setStatusNote(
        res.usedGeminiFallback
          ? 'Situs membatasi akses langsung — berhasil diekstrak lewat pencarian pintar Gemini.'
          : 'Berhasil membaca struktur resep langsung dari halaman web.'
      );
      setGroundingSources(res.sources || []);
      populateDraft(
        res.recipe.title,
        res.recipe.servings,
        res.recipe.ingredients,
        res.recipe.steps,
        res.recipe.sourceUrl || clean
      );
    } else {
      setErrorMsg(
        res.error || 'Situs ini membatasi akses otomatis. Silakan ketuk tombol "Unggah Screenshot / Foto Resep" di bawah.'
      );
    }
  };

  const handleOnlineSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? searchQuery).trim();
    if (overrideQuery !== undefined) {
      setSearchQuery(overrideQuery);
    }
    if (!q) {
      setErrorMsg('Ketik atau ucapkan nama masakan terlebih dahulu.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setStatusNote('');
    setOnlineResults([]);
    setGroundingSources([]);
    const res = await searchOnlineRecipesGemini(q);
    setLoading(false);
    if (res.ok && res.recipes.length > 0) {
      setOnlineResults(res.recipes);
      setGroundingSources(res.sources);
      setStatusNote(
        `Ditemukan ${res.recipes.length} resep untuk "${q}" via ${res.provider || 'Pencarian Resep Gratis'}. Pilih salah satu untuk langsung dihitung gizinya.`
      );
    } else {
      setErrorMsg(res.error || 'Resep daring belum ditemukan. Coba kata kunci lain atau unggah foto resep.');
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setOcrProgressText('Membaca foto resep...');
    setErrorMsg('');
    setStatusNote('');

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const res = await ocrRecipeFromImage(dataUrl, file.type || 'image/jpeg', (_pct, msg) => {
        setOcrProgressText(msg);
      });
      setLoading(false);
      setOcrProgressText('');
      if (res.ok && res.recipe) {
        setStatusNote(
          res.usedLocalOcr
            ? 'Foto resep berhasil dibaca langsung di browser (OCR Lokal Gratis & Offline)! Periksa hasil di bawah lalu simpan.'
            : `Foto resep berhasil dibaca (${res.provider || 'AI Server'})! Periksa daftar bahan di bawah lalu simpan.`
        );
        populateDraft(
          res.recipe.title,
          res.recipe.servings,
          res.recipe.ingredients || [],
          res.recipe.steps || []
        );
      } else {
        setErrorMsg(res.error || 'Gagal membaca foto resep. Coba foto ulang yang lebih jelas atau gunakan tab Tempel Teks.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleParseTextOffline = () => {
    if (!pasteText.trim()) {
      setErrorMsg('Tempelkan teks daftar bahan resep terlebih dahulu.');
      return;
    }
    setErrorMsg('');
    const parsed = parseRawRecipeText(pasteText, ingredients);
    setDraftTitle(parsed.title);
    setDraftServings(parsed.servings);
    setDraftItems(parsed.parsedIngredients);
    setDraftSteps(parsed.steps);
    setStatusNote('Teks resep berhasil dikonversi ke gram & dicocokkan dengan Bank Bahan TKPI (100% offline).');
  };

  const handleSaveDraft = () => {
    const perPortionScale = 1 / Math.max(1, draftServings);
    const matchedItems = draftItems
      .filter((it) => it.matchedIngredient && it.gramsTotal > 0)
      .map((it) => ({
        id: it.matchedIngredient!.id,
        gramsPerPortion: Math.max(0.5, Math.round(it.gramsTotal * perPortionScale * 10) / 10),
        role: 'utama',
      }));

    if (matchedItems.length === 0) {
      setErrorMsg('Pilih minimal 1 bahan yang cocok dengan Bank Bahan TKPI sebelum menyimpan.');
      return;
    }

    const newRecipe: Recipe = {
      id: `impor-${Date.now().toString(36)}`,
      name: draftTitle.trim() || 'Resep Impor Baru',
      shortName: (draftTitle.trim() || 'Resep Impor').slice(0, 26),
      category: 'Makan Siang & Kantin Sehat',
      regionTag: 'Resep Impor',
      tagline: `Impor resep (${draftServings} porsi dasar)`,
      description: draftSourceUrl ? `Diimpor dari ${draftSourceUrl}` : 'Resep hasil impor otomatis Nutri-Lokal.',
      prepTimeMin: 15,
      cookTimeMin: 20,
      cookingMethod: 'tumis',
      yieldFactor: 0.9,
      defaultPortions: draftServings,
      servingLabel: '1 Porsi',
      servingDesc: 'Hasil konversi otomatis satuan Indonesia',
      isCustom: true,
      isImported: true,
      sourceUrl: draftSourceUrl || undefined,
      ingredients: matchedItems,
      steps: draftSteps.map((s, idx) => ({
        title: `Langkah ${idx + 1}`,
        desc: s,
      })),
    };

    onImportRecipe(newRecipe);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-[#DDD6C8] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DDD6C8] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="import-modal-title" className="font-serif text-xl sm:text-2xl font-bold text-[#181C19]">
              Impor Resep 1-Klik
            </h2>
            <p className="text-sm text-[#525853]">
              Tempel link, cari daring, foto buku/screenshot, atau tempel teks resep.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela impor"
            className="min-h-[48px] min-w-[48px] rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4-Path Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#DDD6C8] grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0 bg-[#F7F4EE]/60">
          {(
            [
              { id: 'url', label: 'Tempel Link', Icon: Link2 },
              { id: 'search', label: 'Cari Online', Icon: Search },
              { id: 'photo', label: 'Foto / SS', Icon: Camera },
              { id: 'paste', label: 'Tempel Teks', Icon: FileText },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setErrorMsg('');
              }}
              className={`min-h-[48px] px-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer ${
                tab === id
                  ? 'bg-[#1E6B3B] text-white'
                  : 'bg-white text-[#181C19] border border-[#DDD6C8] hover:bg-[#EFEAE0]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {/* Path 1: URL */}
          {tab === 'url' && (
            <div className="space-y-3">
              <label htmlFor="recipe-url-input" className="block text-base font-bold text-[#181C19]">
                Tempel Tautan Resep (Masak Apa Hari Ini, Endeus, Kompas Food, Cookpad, dll.)
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="recipe-url-input"
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://www.masakapahariini.com/resep/..."
                  className="flex-1 min-h-[52px] px-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-base"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleFetchUrl}
                  className="min-h-[52px] px-5 rounded-xl bg-[#1E6B3B] text-white font-bold text-base flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Link2 className="w-5 h-5" />}
                  <span>Ambil Resep</span>
                </button>
              </div>

              {/* Supported Indonesian Recipe Websites */}
              <div
                data-testid="supported-recipe-sites"
                className="p-3.5 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] space-y-2.5"
              >
                <div className="text-xs font-bold text-[#181C19]">
                  Situs Resep yang Didukung — buka, salin tautan resepnya, lalu tempel di atas:
                </div>
                <div className="flex flex-wrap gap-2">
                  {SUPPORTED_RECIPE_SITES.map((site) => (
                    <a
                      key={site.url}
                      href={site.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-[#DDD6C8] hover:border-[#1E6B3B] hover:bg-[#E5F3EA]/50 text-xs font-bold text-[#1E6B3B] inline-flex items-center gap-1.5 transition"
                      title={`${site.name} (${site.note})`}
                    >
                      <span>{site.name}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>

              <p className="text-sm text-[#525853]">
                Tips HP: Setelah memasang Nutri-Lokal ke Layar Utama, cukup tekan <strong>Bagikan (Share)</strong> di browser lalu pilih <strong>Nutri-Lokal</strong>.
              </p>
            </div>
          )}

          {/* Path 2: Online Search (100% Free, Zero API Key) */}
          {tab === 'search' && (
            <div className="space-y-3">
              <label htmlFor="online-recipe-query" className="block text-base font-bold text-[#181C19]">
                Cari Makanan &amp; Resep Secara Otomatis (Gratis, Tanpa API Key)
              </label>
              <p className="text-sm text-[#525853]">
                Ketik nama masakan Nusantara atau internasional apa saja — bahan bertakaran langsung diambil otomatis dan siap dihitung nilai gizinya.
              </p>
              <div className="flex gap-2">
                <input
                  id="online-recipe-query"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleOnlineSearch();
                  }}
                  placeholder="Contoh: sayur asem, sop ikan, soto ayam, perkedel tempe"
                  className="flex-1 min-h-[52px] px-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-base"
                />
                {voiceSupported && (
                  <button
                    type="button"
                    onClick={toggleListening}
                    aria-label="Ucapkan nama resep"
                    className={`min-h-[52px] min-w-[52px] rounded-xl border flex items-center justify-center cursor-pointer ${
                      isListening ? 'bg-[#B91C1C] text-white border-[#B91C1C]' : 'bg-[#F7F4EE] border-[#DDD6C8]'
                    }`}
                  >
                    {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-[#1E6B3B]" />}
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleOnlineSearch()}
                  className="min-h-[52px] px-5 rounded-xl bg-[#1E6B3B] text-white font-bold text-base cursor-pointer disabled:opacity-60"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Cari'}
                </button>
              </div>

              {/* Quick 1-Tap Food Search Suggestions */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-xs font-bold text-[#525853]">Coba cepat:</span>
                {POPULAR_ONLINE_QUERIES.map((dish) => (
                  <button
                    key={dish}
                    type="button"
                    disabled={loading}
                    onClick={() => void handleOnlineSearch(dish)}
                    className="min-h-[36px] px-3 rounded-lg bg-[#F7F4EE] hover:bg-[#E5F3EA] border border-[#DDD6C8] hover:border-[#1E6B3B] text-xs font-bold text-[#181C19] cursor-pointer transition disabled:opacity-60"
                  >
                    {dish}
                  </button>
                ))}
              </div>

              {onlineResults.length > 0 && (
                <div data-testid="online-search-results" className="space-y-3 pt-2">
                  {onlineResults.map((r, idx) => (
                    <div key={idx} className="p-4 rounded-2xl border border-[#DDD6C8] bg-[#F7F4EE]/50 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-base text-[#181C19]">{r.title}</div>
                        {r.sourceUrl && /^https?:\/\//i.test(r.sourceUrl) && (
                          <a
                            href={r.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-[#1E6B3B] hover:underline inline-flex items-center gap-1 shrink-0"
                          >
                            <span>Sumber</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <p className="text-sm text-[#525853]">{r.summary}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-[#525853]">
                          {r.sourceName} · {r.servings || 4} porsi · {r.ingredients.length} bahan
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            populateDraft(r.title, r.servings || 4, r.ingredients, r.steps, r.sourceUrl)
                          }
                          className="min-h-[44px] px-4 rounded-xl bg-[#1E6B3B] text-white font-bold text-sm cursor-pointer"
                        >
                          Impor &amp; Hitung Gizi 1-Klik
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {groundingSources.length > 0 && (
                <div className="pt-2 space-y-1">
                  <div className="text-xs font-bold text-[#525853]">Sumber Rujukan Web:</div>
                  <div className="flex flex-wrap gap-2">
                    {groundingSources
                      .filter((s) => s.url && /^https?:\/\//i.test(s.url))
                      .map((s, i) => (
                        <a
                          key={i}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E6B3B] underline"
                        >
                          <span>{s.title || s.url}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Path 3: Photo / Screenshot OCR */}
          {tab === 'photo' && (
            <div className="space-y-3">
              <div className="text-base font-bold text-[#181C19]">
                Unggah Foto Buku Resep atau Tangkapan Layar (Screenshot)
              </div>
              <p className="text-sm text-[#525853]">
                Cocok untuk foto buku resep Posyandu atau screenshot Cookpad/WhatsApp. Tetap berjalan <strong>100% gratis &amp; offline</strong> lewat OCR lokal di browser bila AI server tidak aktif.
              </p>
              <label className="block w-full p-6 rounded-2xl border-2 border-dashed border-[#1E6B3B]/45 bg-[#E5F3EA]/40 hover:bg-[#E5F3EA]/70 text-center cursor-pointer transition">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
                <Camera className="w-8 h-8 text-[#1E6B3B] mx-auto mb-2" />
                <div className="font-bold text-base text-[#181C19]">
                  {loading ? ocrProgressText || 'Sedang membaca foto resep...' : 'Ketuk untuk Ambil Foto / Pilih Screenshot'}
                </div>
                <div className="text-xs text-[#525853] mt-1">Format JPG, PNG, atau WebP · Gratis tanpa API key</div>
              </label>
            </div>
          )}

          {/* Path 4: Offline Smart Text Paste */}
          {tab === 'paste' && (
            <div className="space-y-3">
              <label htmlFor="paste-recipe-textarea" className="block text-base font-bold text-[#181C19]">
                Tempel Teks Resep (100% Jalan Tanpa Internet)
              </label>
              <textarea
                id="paste-recipe-textarea"
                rows={6}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={`Contoh:\nTumis Kangkung Tempe\nUntuk 4 porsi\nBahan:\n2 ikat kangkung\n200 g tempe\n2 siung bawang putih\n1 sdm kecap manis\n½ sdt garam`}
                className="w-full p-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-base"
              />
              <button
                type="button"
                onClick={handleParseTextOffline}
                className="min-h-[52px] px-5 rounded-xl bg-[#1E6B3B] text-white font-bold text-base cursor-pointer"
              >
                Konversi Satuan &amp; Cocokkan TKPI
              </button>
            </div>
          )}

          {/* Error Notice + Quick Screenshot Fallback */}
          {errorMsg && (
            <div role="alert" className="p-4 rounded-2xl bg-[#FEE2E2] border border-[#B91C1C]/40 text-[#7F1D1D] space-y-2.5">
              <div className="flex items-start gap-2 font-semibold text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {tab !== 'photo' && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('photo');
                    setErrorMsg('');
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-white text-[#181C19] border border-[#B91C1C]/30 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#1E6B3B]" />
                  <span>Unggah Screenshot / Foto Resep</span>
                </button>
              )}
            </div>
          )}

          {statusNote && (
            <div className="p-3.5 rounded-xl bg-[#E5F3EA] text-[#1E6B3B] text-sm font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusNote}</span>
            </div>
          )}

          {/* Parsed Draft Review */}
          {draftItems.length > 0 && (
            <div className="pt-4 border-t border-[#DDD6C8] space-y-4">
              <div className="font-serif text-lg font-bold text-[#181C19]">
                Pratinjau Hasil Konversi &amp; Pencocokan TKPI
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-[#525853] block mb-1">Nama Resep</label>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-base font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#525853] block mb-1">Jumlah Porsi Resep</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={draftServings}
                    onChange={(e) => setDraftServings(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono text-base font-bold"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {draftItems.map((it, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[#DDD6C8] bg-[#F7F4EE]/50 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <div className="sm:col-span-4 text-sm font-semibold text-[#181C19]">
                      {it.rawLine}
                    </div>
                    <div className="sm:col-span-5">
                      <select
                        aria-label={`Cocokkan bahan ${it.rawLine}`}
                        value={it.matchedIngredient?.id || ''}
                        onChange={(e) => {
                          const found = ingredients.find((x) => x.id === e.target.value) || null;
                          setDraftItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, matchedIngredient: found } : row))
                          );
                        }}
                        className="w-full min-h-[40px] px-2.5 rounded-lg bg-white border border-[#DDD6C8] text-sm"
                      >
                        <option value="">-- Belum cocok (lewati) --</option>
                        {ingredients.map((ing) => (
                          <option key={ing.id} value={ing.id}>
                            {ing.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3 flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={it.gramsTotal}
                        onChange={(e) => {
                          const g = Math.max(0, Number(e.target.value) || 0);
                          setDraftItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, gramsTotal: g } : row))
                          );
                        }}
                        className="w-full min-h-[40px] px-2 text-right rounded-lg bg-white border border-[#DDD6C8] font-mono text-sm"
                      />
                      <span className="text-xs text-[#525853]">g</span>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                data-testid="save-imported-recipe-btn"
                onClick={handleSaveDraft}
                className="w-full min-h-[54px] rounded-2xl bg-[#1E6B3B] hover:bg-[#16552E] text-white font-bold text-base cursor-pointer"
              >
                Simpan Resep &amp; Hitung Gizinya Sekarang
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
