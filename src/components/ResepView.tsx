import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  Mic,
  MicOff,
  Link2,
  Sparkles,
  ChefHat,
  Plus,
  Minus,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Clock,
  ShoppingBasket,
  Trash2,
  Flame,
  Info,
} from 'lucide-react';
import type {
  ConsumerGroupId,
  CookingMethodId,
  Ingredient,
  Recipe,
  UiMode,
  UnitDisplayMode,
} from '../types';
import {
  BUILT_IN_PORTION_PRESETS,
  CONSUMER_PROFILES,
  COOKING_METHODS,
  RECIPE_CATEGORIES,
} from '../data/profiles';
import {
  computeNutritionDetailed,
  evaluateTrafficLightSimple,
  formatIngredientAmount,
} from '../services/nutritionEngine';
import { evaluateRecipeSafety } from '../services/safetyEngine';
import { buildHealthierLocalRecipe, type HealthierReformulationResult } from '../services/healthierReformulator';
import { evaluateRecipePphDiversity } from '../data/nbmPph2024';
import { useVoiceSearch } from '../hooks/useAppCapabilities';
import { RecipeCard } from './RecipeCard';
import { NbmPphContextCard } from './PphDiversityBadge';

interface ResepViewProps {
  uiMode: UiMode;
  recipes: Recipe[];
  activeRecipe: Recipe;
  onSelectRecipe: (id: string) => void;
  onSaveCustomRecipe: (recipe: Recipe) => void;
  onDeleteCustomRecipe: (id: string) => void;
  ingredients: Ingredient[];
  ingredientMap: Map<string, Ingredient>;
  consumerGroup: ConsumerGroupId;
  selectedProvinceId: string;
  portions: number;
  onChangePortions: (n: number) => void;
  unitMode: UnitDisplayMode;
  onChangeUnitMode: (m: UnitDisplayMode) => void;
  halalFilterEnabled: boolean;
  onOpenImportModal: () => void;
  onOpenCookingMode: () => void;
  onAddToBatchPlan: (recipeId: string, portions: number) => void;
  onGoToTab: (tab: 'belanja' | 'gizi') => void;
}

export const ResepView: React.FC<ResepViewProps> = ({
  uiMode,
  recipes,
  activeRecipe,
  onSelectRecipe,
  onSaveCustomRecipe,
  onDeleteCustomRecipe,
  ingredients,
  ingredientMap,
  consumerGroup,
  selectedProvinceId,
  portions,
  onChangePortions,
  unitMode,
  onChangeUnitMode,
  halalFilterEnabled,
  onOpenImportModal,
  onOpenCookingMode,
  onAddToBatchPlan,
  onGoToTab,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [healthierPreview, setHealthierPreview] = useState<HealthierReformulationResult | null>(null);
  const [addingIngId, setAddingIngId] = useState('');
  const [addingGrams, setAddingGrams] = useState('20');
  const [batchFeedback, setBatchFeedback] = useState('');
  const detailSectionRef = useRef<HTMLElement | null>(null);

  const { isListening, supported: voiceSupported, toggleListening } = useVoiceSearch((transcript) => {
    setSearchQuery(transcript);
  });

  const profile = CONSUMER_PROFILES[consumerGroup] || CONSUMER_PROFILES.anak_4_9;
  const isMudah = uiMode === 'mudah';

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipes.filter((r) => {
      const catOk = selectedCategory === 'Semua' || r.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      const inName = r.name.toLowerCase().includes(q) || r.tagline.toLowerCase().includes(q);
      const inRegion = (r.regionTag || '').toLowerCase().includes(q);
      const inIng = r.ingredients.some((it) => {
        const ing = ingredientMap.get(it.id);
        return ing?.name.toLowerCase().includes(q) || ing?.aliases.some((a) => a.toLowerCase().includes(q));
      });
      return inName || inRegion || inIng;
    });
  }, [recipes, searchQuery, selectedCategory, ingredientMap]);

  const nutrition = useMemo(
    () => computeNutritionDetailed(activeRecipe, ingredientMap, consumerGroup),
    [activeRecipe, ingredientMap, consumerGroup]
  );

  const trafficLight = useMemo(
    () => evaluateTrafficLightSimple(nutrition.perPortion, profile),
    [nutrition.perPortion, profile]
  );

  const safety = useMemo(
    () => evaluateRecipeSafety(activeRecipe, ingredientMap, consumerGroup, halalFilterEnabled),
    [activeRecipe, ingredientMap, consumerGroup, halalFilterEnabled]
  );

  const activePph = useMemo(
    () => evaluateRecipePphDiversity(activeRecipe, ingredientMap, selectedProvinceId),
    [activeRecipe, ingredientMap, selectedProvinceId]
  );

  const handleGenerateHealthier = () => {
    const res = buildHealthierLocalRecipe(activeRecipe, ingredientMap, selectedProvinceId);
    setHealthierPreview(res);
  };

  const handleApplyHealthier = () => {
    if (!healthierPreview) return;
    onSaveCustomRecipe(healthierPreview.recipe);
    onSelectRecipe(healthierPreview.recipe.id);
    setHealthierPreview(null);
  };

  const handleUpdateIngredientGrams = (ingId: string, newGrams: number) => {
    const clean = Math.max(0, Math.round(newGrams * 10) / 10);
    const updated: Recipe = {
      ...activeRecipe,
      id: activeRecipe.isCustom ? activeRecipe.id : `kustom-${activeRecipe.id}`,
      name: activeRecipe.isCustom ? activeRecipe.name : `${activeRecipe.name} (Ubah Takaran)`,
      isCustom: true,
      ingredients: activeRecipe.ingredients
        .map((it) => (it.id === ingId ? { ...it, gramsPerPortion: clean } : it))
        .filter((it) => it.gramsPerPortion > 0),
    };
    onSaveCustomRecipe(updated);
    onSelectRecipe(updated.id);
  };

  const handleAddIngredientToRecipe = () => {
    const g = Number(addingGrams);
    if (!addingIngId || !Number.isFinite(g) || g <= 0) return;
    const exists = activeRecipe.ingredients.some((i) => i.id === addingIngId);
    const nextList = exists
      ? activeRecipe.ingredients.map((i) =>
          i.id === addingIngId ? { ...i, gramsPerPortion: i.gramsPerPortion + g } : i
        )
      : [...activeRecipe.ingredients, { id: addingIngId, gramsPerPortion: g, role: 'utama' }];

    const updated: Recipe = {
      ...activeRecipe,
      id: activeRecipe.isCustom ? activeRecipe.id : `kustom-${activeRecipe.id}`,
      name: activeRecipe.isCustom ? activeRecipe.name : `${activeRecipe.name} (Kustom)`,
      isCustom: true,
      ingredients: nextList,
    };
    onSaveCustomRecipe(updated);
    onSelectRecipe(updated.id);
    setAddingIngId('');
  };

  const handleChangeCookingMethod = (method: CookingMethodId) => {
    const updated: Recipe = {
      ...activeRecipe,
      id: activeRecipe.isCustom ? activeRecipe.id : `kustom-${activeRecipe.id}`,
      name: activeRecipe.isCustom ? activeRecipe.name : `${activeRecipe.name} (Kustom)`,
      isCustom: true,
      cookingMethod: method,
      yieldFactor: COOKING_METHODS[method].defaultYield,
    };
    onSaveCustomRecipe(updated);
    onSelectRecipe(updated.id);
  };

  const handleBatchAdd = () => {
    onAddToBatchPlan(activeRecipe.id, portions);
    setBatchFeedback(`Ditambahkan ${portions} porsi ke Rencana Belanja`);
    setTimeout(() => setBatchFeedback(''), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Top Search + 1-Click Import Strip */}
      <section className="bg-white rounded-2xl border border-[#DDD6C8] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Input + Voice Mic */}
          <div className="relative flex-1 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-5 h-5 text-[#525853] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                data-testid="recipe-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari masakan, misalnya: cilok, pepes, kelor, lele..."
                className="w-full min-h-[52px] pl-12 pr-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-base text-[#181C19] placeholder:text-[#525853] focus:bg-white"
              />
            </div>
            {voiceSupported && (
              <button
                type="button"
                onClick={toggleListening}
                aria-label={isListening ? 'Hentikan pencarian suara' : 'Cari resep dengan suara'}
                className={`min-h-[52px] min-w-[52px] px-3.5 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer shrink-0 ${
                  isListening
                    ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                    : 'bg-[#F7F4EE] text-[#181C19] border-[#DDD6C8] hover:bg-[#EFEAE0]'
                }`}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-[#1E6B3B]" />}
                <span className="hidden sm:inline">{isListening ? 'Mendengarkan...' : 'Suara'}</span>
              </button>
            )}
          </div>

          {/* 1-Click Import CTA */}
          <button
            type="button"
            data-testid="open-import-modal-btn"
            onClick={onOpenImportModal}
            className="min-h-[52px] px-5 rounded-xl bg-[#1E6B3B] hover:bg-[#16552E] text-white font-bold text-base flex items-center justify-center gap-2.5 transition cursor-pointer shrink-0"
          >
            <Link2 className="w-5 h-5" />
            <span>Tempel Link / Foto Resep</span>
          </button>
        </div>

        {/* Category Filter Strip */}
        <div className="flex items-center gap-2 overflow-x-auto md:flex-wrap md:overflow-visible no-scrollbar pb-0.5">
          {['Semua', ...RECIPE_CATEGORIES].map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[44px] px-4 rounded-xl border text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#181C19] text-white border-[#181C19]'
                    : 'bg-[#F7F4EE] text-[#181C19] border-[#DDD6C8] hover:bg-[#EFEAE0]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Layout: Responsive 2-column on desktop */}
      <div className={`grid gap-6 ${isMudah ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Left: Recipe Catalog List */}
        <section
          aria-label="Daftar resep pangan lokal"
          className="lg:col-span-5 space-y-3"
        >
          <div className="flex items-center justify-between px-1">
            <h2 className="font-serif text-xl font-bold text-[#181C19]">
              Pilihan Resep ({filteredRecipes.length})
            </h2>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-sm font-bold text-[#1E6B3B] underline cursor-pointer"
              >
                Tampilkan Semua
              </button>
            )}
          </div>

          {filteredRecipes.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#DDD6C8] p-6 text-center space-y-3">
              <p className="text-base font-semibold text-[#181C19]">
                Resep "{searchQuery}" belum ada di daftar lokal.
              </p>
              <p className="text-sm text-[#525853]">
                Anda bisa langsung mencarinya secara daring atau menempel tautan resep.
              </p>
              <button
                type="button"
                onClick={onOpenImportModal}
                className="min-h-[48px] px-5 rounded-xl bg-[#1E6B3B] text-white font-bold text-sm cursor-pointer"
              >
                Cari Online atau Impor Resep
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 lg:max-h-[780px] lg:overflow-y-auto lg:pr-1">
              {filteredRecipes.map((r) => {
                const selected = r.id === activeRecipe.id;
                const rNut = computeNutritionDetailed(r, ingredientMap, consumerGroup);
                const kcal = Math.round(rNut.perPortion.energy ?? 0);
                const prot = (rNut.perPortion.protein ?? 0).toFixed(1).replace('.', ',');
                const rPph = evaluateRecipePphDiversity(r, ingredientMap, selectedProvinceId);
                return (
                  <RecipeCard
                    key={r.id}
                    recipe={r}
                    selected={selected}
                    kcal={kcal}
                    proteinFormatted={prot}
                    pphEvaluation={rPph}
                    onSelect={(id) => {
                      onSelectRecipe(id);
                      setHealthierPreview(null);
                      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                        window.requestAnimationFrame(() => {
                          detailSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        });
                      }
                    }}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Active Recipe Workspace */}
        <section
          ref={detailSectionRef}
          aria-label="Detail resep terpilih"
          className="lg:col-span-7 space-y-5 scroll-mt-24"
        >
          <div className="bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-5">
            {/* Header & Quick Meta */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#1E6B3B]">
                    {activeRecipe.category}
                    {activeRecipe.regionTag ? ` · ${activeRecipe.regionTag}` : ''}
                  </p>
                  <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#181C19] leading-tight">
                    {activeRecipe.name}
                  </h2>
                </div>
                {activeRecipe.isCustom && (
                  <button
                    type="button"
                    onClick={() => onDeleteCustomRecipe(activeRecipe.id)}
                    aria-label="Hapus resep kustom ini"
                    className="min-h-[44px] px-3 rounded-xl border border-[#DDD6C8] text-[#B91C1C] hover:bg-[#FEE2E2] text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
              <p className="text-base text-[#525853] leading-relaxed">{activeRecipe.description}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-[#181C19] pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#1E6B3B]" />
                  Total {activeRecipe.prepTimeMin + activeRecipe.cookTimeMin} menit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-[#B45309]" />
                  Metode: {COOKING_METHODS[activeRecipe.cookingMethod]?.label}
                </span>
                <span className="font-mono tabular-nums">
                  ~{Math.round(nutrition.cookedWeightPerPortion)} g matang / porsi ({profile.shortLabel})
                </span>
              </div>
            </div>

            {/* SAFETY_GUARD Quick Notice if caution/blocked */}
            {safety.status !== 'pass' && (
              <div
                role="alert"
                className={`p-4 rounded-2xl border space-y-1.5 ${
                  safety.status === 'blocked'
                    ? 'bg-[#FEE2E2] border-[#B91C1C]/40 text-[#7F1D1D]'
                    : 'bg-[#FEF3C7] border-[#B45309]/40 text-[#78350F]'
                }`}
              >
                <div className="font-bold text-base flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>
                    {safety.status === 'blocked'
                      ? 'Perhatian Keamanan Pangan (SAFETY_GUARD v1.2)'
                      : `Catatan Keamanan untuk ${profile.shortLabel}`}
                  </span>
                </div>
                {safety.childAgeWarnings.map((w, idx) => (
                  <p key={idx} className="text-sm">{w}</p>
                ))}
                {safety.watchlistAlerts
                  .filter((w) => w.rule.severity !== 'info')
                  .map((w, idx) => (
                    <p key={`wl-${idx}`} className="text-sm">
                      <strong>{w.ingredientName}:</strong> {w.rule.message}
                    </p>
                  ))}
                {safety.ulWarnings.map((w, idx) => (
                  <p key={`ul-${idx}`} className="text-sm">
                    <strong>{w.label} tinggi ({w.value} {w.unit}):</strong> {w.advice}
                  </p>
                ))}
              </div>
            )}

            {/* Portion Stepper + Primary Action Buttons */}
            <div className="p-4 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#181C19]">Jumlah Porsi Dimasak</div>
                  <div className="text-xs text-[#525853]">Takaran bahan &amp; belanja otomatis menyesuaikan</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Kurangi porsi"
                    onClick={() => onChangePortions(Math.max(1, portions - 1))}
                    className="min-h-[48px] min-w-[48px] rounded-xl bg-white border border-[#DDD6C8] hover:bg-[#EFEAE0] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    aria-label="Jumlah porsi"
                    value={portions}
                    onChange={(e) => onChangePortions(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 min-h-[48px] text-center rounded-xl bg-white border border-[#DDD6C8] font-mono text-lg font-bold tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label="Tambah porsi"
                    onClick={() => onChangePortions(portions + 1)}
                    className="min-h-[48px] min-w-[48px] rounded-xl bg-white border border-[#DDD6C8] hover:bg-[#EFEAE0] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {BUILT_IN_PORTION_PRESETS.map((p) => (
                  <button
                    key={p.count}
                    type="button"
                    onClick={() => onChangePortions(p.count)}
                    className={`min-h-[40px] px-3 rounded-lg text-sm font-bold border transition cursor-pointer ${
                      portions === p.count
                        ? 'bg-[#1E6B3B] text-white border-[#1E6B3B]'
                        : 'bg-white text-[#181C19] border-[#DDD6C8] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Big Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="start-cooking-btn"
                onClick={onOpenCookingMode}
                className="min-h-[56px] px-5 rounded-2xl bg-[#1E6B3B] hover:bg-[#16552E] text-white font-bold text-base flex items-center justify-center gap-2.5 transition cursor-pointer"
              >
                <ChefHat className="w-5 h-5" />
                <span>Mulai Memasak (Suara &amp; Timer)</span>
              </button>
              <button
                type="button"
                data-testid="healthier-version-btn"
                onClick={handleGenerateHealthier}
                className="min-h-[56px] px-5 rounded-2xl bg-[#E5F3EA] hover:bg-[#D4EBD9] text-[#1E6B3B] border border-[#1E6B3B]/30 font-bold text-base flex items-center justify-center gap-2.5 transition cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                <span>Buat Versi Lebih Sehat</span>
              </button>
            </div>

            {/* Healthier Local Substitution Preview */}
            {healthierPreview && (
              <div className="p-4 sm:p-5 rounded-2xl bg-[#E5F3EA]/70 border border-[#1E6B3B]/40 space-y-3">
                <div className="font-bold text-base text-[#181C19]">
                  Usulan Versi Lebih Sehat (Pangan Lokal Nusantara)
                </div>
                <ul className="space-y-2 text-sm text-[#181C19]">
                  {healthierPreview.changes.map((c, i) => (
                    <li key={i} className="bg-white rounded-xl p-3 border border-[#DDD6C8]">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="font-bold text-[#1E6B3B]">{c.description}</div>
                        {c.nbmTag && (
                          <span className="text-[11px] font-extrabold text-[#181C19] bg-[#EFEAE0] px-2 py-0.5 rounded-md">
                            {c.nbmTag}
                          </span>
                        )}
                      </div>
                      <div className="text-[#525853] mt-0.5">{c.reason}</div>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    data-testid="apply-healthier-btn"
                    onClick={handleApplyHealthier}
                    className="min-h-[48px] px-5 rounded-xl bg-[#1E6B3B] text-white font-bold text-sm cursor-pointer"
                  >
                    Simpan &amp; Gunakan Versi Sehat Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setHealthierPreview(null)}
                    className="min-h-[48px] px-4 rounded-xl bg-white border border-[#DDD6C8] text-[#181C19] font-bold text-sm cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}

            {/* Traffic-Light Gula / Garam / Lemak (Plain Everyday Language — WCAG 2.2 AA) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-bold text-[#181C19]">
                  Status Gula, Garam &amp; Lemak ({profile.shortLabel})
                </h3>
                <button
                  type="button"
                  onClick={() => onGoToTab('gizi')}
                  className="text-sm font-bold text-[#1E6B3B] underline cursor-pointer"
                >
                  Lihat Label Lengkap
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {trafficLight.map((item) => {
                  const style =
                    item.level === 'hijau'
                      ? { bg: 'bg-[#E5F3EA]', text: 'text-[#1E6B3B]', border: 'border-[#1E6B3B]/30', Icon: CheckCircle2 }
                      : item.level === 'kuning'
                        ? { bg: 'bg-[#FEF3C7]', text: 'text-[#92400E]', border: 'border-[#B45309]/35', Icon: AlertTriangle }
                        : item.level === 'merah'
                          ? { bg: 'bg-[#FEE2E2]', text: 'text-[#991B1B]', border: 'border-[#B91C1C]/35', Icon: AlertOctagon }
                          : { bg: 'bg-[#EFEAE0]', text: 'text-[#525853]', border: 'border-[#DDD6C8]', Icon: Info };
                  const StatusIcon = style.Icon;
                  return (
                    <div key={item.key} className={`p-4 rounded-2xl border ${style.bg} ${style.border} flex flex-col gap-2`}>
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-[#181C19] leading-tight">{item.label}</div>
                        <div className={`inline-flex items-center gap-1 text-xs font-extrabold whitespace-nowrap ${style.text}`}>
                          <StatusIcon className="w-4 h-4 shrink-0" />
                          <span>{item.statusWord}</span>
                        </div>
                      </div>
                      <div className="font-mono text-xl font-bold text-[#181C19] tabular-nums">
                        {item.valueLabel}
                      </div>
                      <p className="text-xs sm:text-sm text-[#181C19]/85 leading-snug">
                        {item.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Radar Pangan Lokal & PPH Diversity (NBM 2022–2024 Bapanas & BPS) */}
            <NbmPphContextCard uiMode={uiMode} evaluation={activePph} />

            {/* Ingredients Section (Mode Mudah clear checklist / Mode UMKM editable formulation) */}
            <div className="space-y-3 pt-2 border-t border-[#DDD6C8]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-bold text-[#181C19]">
                  Daftar Bahan ({portions} {profile.unitNoun})
                </h3>
                <div className="flex items-center gap-2">
                  <div className="inline-flex bg-[#F7F4EE] border border-[#DDD6C8] rounded-xl p-0.5">
                    <button
                      type="button"
                      onClick={() => onChangeUnitMode('urt')}
                      className={`min-h-[40px] px-3 rounded-lg text-sm font-bold cursor-pointer ${
                        unitMode === 'urt' ? 'bg-[#1E6B3B] text-white' : 'text-[#525853]'
                      }`}
                    >
                      Takaran Sendok
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeUnitMode('metric')}
                      className={`min-h-[40px] px-3 rounded-lg text-sm font-bold cursor-pointer ${
                        unitMode === 'metric' ? 'bg-[#1E6B3B] text-white' : 'text-[#525853]'
                      }`}
                    >
                      Gram / ml
                    </button>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[#DDD6C8]/70 border border-[#DDD6C8] rounded-2xl overflow-hidden bg-[#F7F4EE]/40">
                {activeRecipe.ingredients.map((item) => {
                  const ing = ingredientMap.get(item.id);
                  const totalG = item.gramsPerPortion * profile.scale * portions;
                  return (
                    <div
                      key={item.id}
                      className="px-4 py-3.5 bg-white flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-base text-[#181C19]">
                          {ing?.name || item.id}
                        </div>
                        {!isMudah && ing && (
                          <div className="text-xs text-[#525853] font-mono tabular-nums">
                            BDD {ing.bddPercent}% · {item.gramsPerPortion} g/porsi dasar
                          </div>
                        )}
                      </div>

                      {isMudah ? (
                        <div className="font-mono text-base font-bold text-[#1E6B3B] tabular-nums">
                          {formatIngredientAmount(totalG, ing, unitMode)}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-[#1E6B3B] tabular-nums">
                            {formatIngredientAmount(totalG, ing, unitMode)}
                          </span>
                          <input
                            type="number"
                            min={0}
                            step={0.5}
                            aria-label={`Gram per porsi untuk ${ing?.name || item.id}`}
                            value={item.gramsPerPortion}
                            onChange={(e) => handleUpdateIngredientGrams(item.id, Number(e.target.value))}
                            className="w-20 min-h-[40px] px-2 text-right rounded-lg border border-[#DDD6C8] font-mono text-sm tabular-nums"
                          />
                          <span className="text-xs text-[#525853]">g/porsi</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* UMKM Quick Formulation Controls: Add Ingredient & Change Cooking Method */}
              {!isMudah && (
                <div className="p-4 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] space-y-3">
                  <div className="text-sm font-bold text-[#181C19]">
                    Editor Formulasi UMKM (Ubah Metode &amp; Tambah Bahan)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <select
                      aria-label="Pilih bahan tambahan"
                      value={addingIngId}
                      onChange={(e) => setAddingIngId(e.target.value)}
                      className="sm:col-span-2 min-h-[44px] px-3 rounded-xl bg-white border border-[#DDD6C8] text-sm font-medium"
                    >
                      <option value="">+ Pilih bahan dari 140+ Bank Bahan TKPI...</option>
                      {ingredients.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} (BDD {i.bddPercent}%)
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={0.5}
                        step={1}
                        value={addingGrams}
                        onChange={(e) => setAddingGrams(e.target.value)}
                        aria-label="Gram per porsi"
                        className="w-20 min-h-[44px] px-2.5 rounded-xl bg-white border border-[#DDD6C8] font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={handleAddIngredientToRecipe}
                        className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#181C19] text-white font-bold text-sm cursor-pointer"
                      >
                        Tambah
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs font-bold text-[#525853]">Metode Masak:</span>
                    {Object.values(COOKING_METHODS).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleChangeCookingMethod(m.id)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                          activeRecipe.cookingMethod === m.id
                            ? 'bg-[#1E6B3B] text-white border-[#1E6B3B]'
                            : 'bg-white text-[#181C19] border-[#DDD6C8]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Send to Shopping / Batch Planner */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleBatchAdd}
                  className="min-h-[48px] px-4 rounded-xl bg-[#EFEAE0] hover:bg-[#E4DCCE] text-[#181C19] font-bold text-sm flex items-center gap-2 cursor-pointer"
                >
                  <ShoppingBasket className="w-4 h-4 text-[#1E6B3B]" />
                  <span>Masukkan ke Rencana Belanja ({portions} porsi)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onGoToTab('belanja')}
                  className="min-h-[48px] px-4 rounded-xl border border-[#DDD6C8] bg-white hover:bg-[#F7F4EE] text-[#1E6B3B] font-bold text-sm cursor-pointer"
                >
                  Buka Daftar Belanja →
                </button>
              </div>
              {batchFeedback && (
                <p role="status" className="text-sm font-bold text-[#1E6B3B]">
                  ✓ {batchFeedback}
                </p>
              )}
            </div>

            {/* Baseline Reformulation Comparison (if recipe has baseline) */}
            {activeRecipe.baseline && (
              <div className="p-4 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] space-y-2.5">
                <h3 className="font-serif text-lg font-bold text-[#181C19]">
                  Perbandingan dengan {activeRecipe.baseline.name}
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-sm">
                  {(
                    [
                      ['protein', 'Protein', 'g'],
                      ['iron', 'Zat Besi', 'mg'],
                      ['calcium', 'Kalsium', 'mg'],
                      ['sodium', 'Natrium', 'mg'],
                    ] as const
                  ).map(([k, label, unit]) => {
                    const ours = nutrition.perPortion[k] ?? 0;
                    const base = activeRecipe.baseline?.nutrientsPerPortion[k] ?? 0;
                    return (
                      <div key={k} className="bg-white rounded-xl p-3 border border-[#DDD6C8]">
                        <div className="text-xs font-semibold text-[#525853]">{label}</div>
                        <div className="font-mono text-base font-bold text-[#1E6B3B] tabular-nums mt-0.5">
                          {k === 'sodium' || k === 'calcium' ? Math.round(ours) : ours.toFixed(1).replace('.', ',')} {unit}
                        </div>
                        <div className="font-mono text-xs text-[#525853] tabular-nums">
                          Biasa: {String(base).replace('.', ',')} {unit}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
