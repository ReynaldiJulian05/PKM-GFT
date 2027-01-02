import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  Printer,
  Copy,
  Check,
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  Info,
} from 'lucide-react';
import type {
  ConsumerGroupId,
  Ingredient,
  NutrientKey,
  PackagingLabelMeta,
  Recipe,
  UiMode,
} from '../types';
import {
  ALL_NUTRIENT_KEYS,
  CONSUMER_PROFILES,
  NUTRIENT_META,
} from '../data/profiles';
import {
  CPPOB_IRT_CHECKLIST,
  LEGAL_HEALTH_DISCLAIMER,
  SAFETY_GUARD_VERSION,
} from '../data/safetyGuard';
import {
  buildCompositionAndAllergens,
  calcPctAKG,
  computeNutritionDetailed,
  computeSodiumBreakdown,
  evaluatePotentialClaims,
  evaluateSodiumStatus,
  evaluateTrafficLightSimple,
  formatBPOMVal,
} from '../services/nutritionEngine';
import { evaluateRecipeSafety } from '../services/safetyEngine';
import {
  MICRONUTRIENT_LABEL_NAMES,
  buildFormattedCompositionItems,
  buildLinearLabelText,
  computeEnergyFromFatKcal,
  createDefaultPackagingMeta,
  getEffectiveNetWeight,
} from '../services/bpomLabelGenerator';

const BpomPrintPreviewModal = lazy(() =>
  import('./BpomPrintPreviewModal').then((m) => ({ default: m.BpomPrintPreviewModal }))
);

interface GiziViewProps {
  uiMode: UiMode;
  activeRecipe: Recipe;
  ingredientMap: Map<string, Ingredient>;
  consumerGroup: ConsumerGroupId;
  onChangeConsumerGroup: (id: ConsumerGroupId) => void;
  halalFilterEnabled: boolean;
  packagingMeta?: PackagingLabelMeta;
  onUpdatePackagingMeta: (recipeId: string, next: PackagingLabelMeta) => void;
}

export const GiziView: React.FC<GiziViewProps> = ({
  uiMode,
  activeRecipe,
  ingredientMap,
  consumerGroup,
  onChangeConsumerGroup,
  halalFilterEnabled,
  packagingMeta,
  onUpdatePackagingMeta,
}) => {
  const [copiedLabel, setCopiedLabel] = useState(false);
  const [showAll27, setShowAll27] = useState(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);

  const isMudah = uiMode === 'mudah';
  const profile = CONSUMER_PROFILES[consumerGroup] || CONSUMER_PROFILES.anak_4_9;

  const nutrition = useMemo(
    () => computeNutritionDetailed(activeRecipe, ingredientMap, consumerGroup),
    [activeRecipe, ingredientMap, consumerGroup]
  );

  const trafficLight = useMemo(
    () => evaluateTrafficLightSimple(nutrition.perPortion, profile),
    [nutrition.perPortion, profile]
  );

  const sodiumEval = useMemo(
    () => evaluateSodiumStatus(nutrition.perPortion.sodium, profile),
    [nutrition.perPortion.sodium, profile]
  );

  const sodiumBreakdown = useMemo(
    () => computeSodiumBreakdown(activeRecipe, ingredientMap, consumerGroup),
    [activeRecipe, ingredientMap, consumerGroup]
  );

  const composition = useMemo(
    () => buildCompositionAndAllergens(activeRecipe, ingredientMap),
    [activeRecipe, ingredientMap]
  );

  const safety = useMemo(
    () => evaluateRecipeSafety(activeRecipe, ingredientMap, consumerGroup, halalFilterEnabled),
    [activeRecipe, ingredientMap, consumerGroup, halalFilterEnabled]
  );

  const potentialClaims = useMemo(
    () => evaluatePotentialClaims(nutrition.per100g, profile),
    [nutrition.per100g, profile]
  );

  const activePackagingMeta = useMemo<PackagingLabelMeta>(() => {
    const base = createDefaultPackagingMeta(activeRecipe);
    return packagingMeta ? { ...base, ...packagingMeta } : base;
  }, [activeRecipe, packagingMeta]);

  const energyFromFat = useMemo(
    () => computeEnergyFromFatKcal(nutrition.perPortion.fat),
    [nutrition.perPortion.fat]
  );

  const formattedComposition = useMemo(
    () => buildFormattedCompositionItems(composition, activePackagingMeta.cleanCompositionForLabel),
    [composition, activePackagingMeta.cleanCompositionForLabel]
  );

  const effectiveNetG = getEffectiveNetWeight(nutrition, activePackagingMeta);

  const handleCopyLabelText = async () => {
    const linear = buildLinearLabelText({
      recipe: activeRecipe,
      profile,
      nutrition,
      composition,
      trafficLight,
      meta: activePackagingMeta,
    });
    await navigator.clipboard?.writeText(linear).catch(() => undefined);
    setCopiedLabel(true);
    setTimeout(() => setCopiedLabel(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Top Profile & Summary Bar */}
      <section className="no-print bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#181C19]">
              {isMudah ? 'Ringkasan Sehat & Label Gizi' : 'Label ING PerBPOM No. 10/2026 & Audit SAFETY_GUARD v1.2'}
            </h2>
            <p className="text-base text-[#525853] mt-1">
              {activePackagingMeta.productTitle || activeRecipe.name} · Takaran saji ~{Math.round(nutrition.cookedWeightPerPortion)} g matang · {activePackagingMeta.servingsPerPackage} sajian/kemasan ({effectiveNetG} g)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="open-print-preview-btn"
              onClick={() => setPrintPreviewOpen(true)}
              className="min-h-[48px] px-4 rounded-xl bg-[#1E6B3B] hover:bg-[#16552E] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Pratinjau Cetak BPOM</span>
            </button>
            <button
              type="button"
              onClick={handleCopyLabelText}
              className="min-h-[48px] px-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] hover:bg-[#EFEAE0] text-[#181C19] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              {copiedLabel ? <Check className="w-4 h-4 text-[#1E6B3B]" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLabel ? 'Tersalin!' : 'Salin Teks Linear'}</span>
            </button>
          </div>
        </div>

        {/* 5 Consumer Profiles Selector */}
        <div className="space-y-2 pt-2 border-t border-[#DDD6C8]">
          <div className="text-sm font-bold text-[#181C19]">
            Pilih Kelompok Usia (Acuan AKG Permenkes No. 28/2019):
          </div>
          <div className="flex flex-wrap gap-2">
            {Object.values(CONSUMER_PROFILES).map((p) => (
              <button
                key={p.id}
                type="button"
                data-testid={`profile-btn-${p.id}`}
                onClick={() => onChangeConsumerGroup(p.id)}
                className={`min-h-[44px] px-3.5 rounded-xl border text-sm font-bold transition cursor-pointer ${
                  consumerGroup === p.id
                    ? 'bg-[#1E6B3B] text-white border-[#1E6B3B]'
                    : 'bg-[#F7F4EE] text-[#181C19] border-[#DDD6C8] hover:bg-[#EFEAE0]'
                }`}
              >
                {p.shortLabel}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Plain-Language Traffic Light GGL Cards */}
      <section className="no-print grid grid-cols-1 sm:grid-cols-3 gap-4">
        {trafficLight.map((item) => {
          const style =
            item.level === 'hijau'
              ? { bg: 'bg-[#E5F3EA]', text: 'text-[#1E6B3B]', border: 'border-[#1E6B3B]/35', Icon: CheckCircle2 }
              : item.level === 'kuning'
                ? { bg: 'bg-[#FEF3C7]', text: 'text-[#92400E]', border: 'border-[#B45309]/40', Icon: AlertTriangle }
                : item.level === 'merah'
                  ? { bg: 'bg-[#FEE2E2]', text: 'text-[#991B1B]', border: 'border-[#B91C1C]/40', Icon: AlertOctagon }
                  : { bg: 'bg-[#EFEAE0]', text: 'text-[#525853]', border: 'border-[#DDD6C8]', Icon: Info };
          const Icon = style.Icon;
          return (
            <div key={item.key} className={`p-5 rounded-3xl border ${style.bg} ${style.border} space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-base text-[#181C19]">{item.label}</span>
                <span className={`inline-flex items-center gap-1.5 text-sm font-extrabold ${style.text}`}>
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.statusWord}
                </span>
              </div>
              <div className="font-mono text-2xl font-bold text-[#181C19] tabular-nums">{item.valueLabel}</div>
              <p className="text-sm text-[#181C19]/90 leading-relaxed">{item.explanation}</p>
            </div>
          );
        })}
      </section>

      {/* Main Split: Printable ING Label (PerBPOM No. 10/2026) + SAFETY_GUARD & Sodium Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Official Printable Label ING PerBPOM No. 10/2026 */}
        <section className="lg:col-span-5">
          <div
            id="printableLabelArea"
            data-testid="bpom-ing-label"
            className="bg-white border-2 border-[#181C19] rounded-2xl p-5 space-y-3 text-[#181C19]"
          >
            <div className="border-b-4 border-[#181C19] pb-2">
              <div className="text-xl font-extrabold tracking-tight uppercase leading-none">
                INFORMASI NILAI GIZI
              </div>
              <div className="text-xs font-semibold text-[#525853] mt-1">
                Format Estimasi PerBPOM No. 10 Tahun 2026 · {activePackagingMeta.productTitle || activeRecipe.name}
              </div>
            </div>

            <div className="text-sm space-y-0.5 border-b-2 border-[#181C19] pb-2">
              <div className="flex justify-between">
                <span>Takaran Saji</span>
                <strong className="font-mono tabular-nums">
                  {Math.round(nutrition.cookedWeightPerPortion)} g ({profile.shortLabel})
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Jumlah Sajian per Kemasan</span>
                <strong className="font-mono tabular-nums">{activePackagingMeta.servingsPerPackage}</strong>
              </div>
            </div>

            <div className="text-xs font-bold uppercase tracking-wide">Jumlah Per Sajian</div>

            <div className="border-b-4 border-[#181C19] pb-2 space-y-1">
              <div className="flex justify-between items-baseline">
                <span className="text-base font-extrabold">Energi Total</span>
                <span className="font-mono text-xl font-extrabold tabular-nums">
                  {formatBPOMVal(nutrition.perPortion.energy, 'energy')}
                </span>
              </div>
              {activePackagingMeta.showEnergyFromFat && energyFromFat !== null && (
                <div className="flex justify-between items-baseline text-xs pl-3 text-[#525853]">
                  <span>Energi dari Lemak</span>
                  <span className="font-mono font-semibold tabular-nums">{energyFromFat} kkal</span>
                </div>
              )}
            </div>

            <div className="flex justify-end text-xs font-extrabold border-b border-[#181C19] pb-1">
              % AKG*
            </div>

            <div className="divide-y divide-[#181C19]/20 text-sm">
              {(
                ['fat', 'satFat', 'protein', 'carbs', 'fiber', 'sugar', 'sodium'] as NutrientKey[]
              ).map((k) => {
                const meta = NUTRIENT_META[k];
                const rawVal = nutrition.perPortion[k];
                const pct = meta.showPct ? calcPctAKG(rawVal, k, profile) : null;
                const isSub = k === 'satFat' || k === 'fiber' || k === 'sugar';
                return (
                  <div key={k} className={`py-1.5 flex justify-between gap-2 ${isSub ? 'pl-4' : 'font-bold'}`}>
                    <span>
                      {meta.label}{' '}
                      <span className="font-mono font-normal tabular-nums ml-1">
                        {formatBPOMVal(rawVal, k)}
                      </span>
                    </span>
                    <span className="font-mono font-bold tabular-nums">
                      {pct !== null ? `${pct}%` : meta.showPct ? 't.d.*' : ''}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Key Micronutrients on Label (Fixed: full "Zat Besi" label!) */}
            <div className="border-t-2 border-[#181C19] pt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              {(['vitA', 'vitC', 'calcium', 'iron', 'zinc', 'potassium'] as const).map((k) => {
                const pct = calcPctAKG(nutrition.perPortion[k], k, profile);
                return (
                  <div key={k} className="flex justify-between">
                    <span>{MICRONUTRIENT_LABEL_NAMES[k]}</span>
                    <strong className="font-mono tabular-nums">
                      {pct !== null ? `${pct}%` : 't.d.*'}
                    </strong>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[#181C19] pt-2 text-[11px] leading-snug text-[#525853] space-y-1">
              <p>{profile.footnote}</p>
              <p>*t.d. = tidak dianalisis / belum tersedia pada sebagian bahan TKPI 2020 (tidak diubah diam-diam menjadi 0).</p>
            </div>

            {/* Composition PerBPOM No. 31/2018 (Descending weight + Bold 11 Mandatory Allergens) */}
            <div className="border-t-2 border-[#181C19] pt-2.5 text-xs leading-relaxed space-y-1">
              <div>
                <strong>KOMPOSISI (PerBPOM No. 31/2018): </strong>
                {activePackagingMeta.customCompositionOverride.trim() ? (
                  <span>{activePackagingMeta.customCompositionOverride.trim()}</span>
                ) : (
                  <>
                    {formattedComposition.map((c, idx) => (
                      <React.Fragment key={`${c.name}-${idx}`}>
                        {idx > 0 && ', '}
                        {c.isAllergen ? <strong className="underline">{c.name}</strong> : c.name}
                      </React.Fragment>
                    ))}
                    .
                  </>
                )}
              </div>
              <div>
                <strong>Informasi Alergen: </strong>
                {composition.allergens.length > 0 ? (
                  <strong>Mengandung {composition.allergens.join(', ')}.</strong>
                ) : (
                  <span>Tidak terdeteksi 11 alergen wajib pada bahan yang dimasukkan.</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPrintPreviewOpen(true)}
              className="no-print w-full min-h-[46px] mt-2 rounded-xl bg-[#E5F3EA] hover:bg-[#D5EAD9] text-[#1E6B3B] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Atur Format Kemasan, Stiker A4, Thermal &amp; Unduh PNG/SVG</span>
            </button>
          </div>
        </section>

        {/* Right Column: SAFETY_GUARD v1.2, Sodium CDRR Audit, Claims, and 27-Nutrient Table */}
        <div className="no-print lg:col-span-7 space-y-5">
          {/* SAFETY_GUARD v1.2 Audit Panel */}
          <section className="bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-xl font-bold text-[#181C19] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#1E6B3B]" />
                <span>Audit Keamanan Pangan (SAFETY_GUARD v{SAFETY_GUARD_VERSION})</span>
              </h3>
              <span
                className={`text-sm font-extrabold ${
                  safety.status === 'pass'
                    ? 'text-[#1E6B3B]'
                    : safety.status === 'caution'
                      ? 'text-[#B45309]'
                      : 'text-[#B91C1C]'
                }`}
              >
                {safety.status === 'pass'
                  ? '✓ Lulus Pemeriksaan'
                  : safety.status === 'caution'
                    ? '⚠ Aman dengan Catatan'
                    : '⛔ Perlu Perbaikan Bahan'}
              </span>
            </div>

            {safety.betaCaroteneReassurance && (
              <div className="p-3.5 rounded-2xl bg-[#E5F3EA] text-[#1E6B3B] text-sm font-semibold">
                ✓ {safety.betaCaroteneReassurance}
              </div>
            )}

            {safety.childAgeWarnings.map((msg, i) => (
              <div key={i} className="p-3.5 rounded-2xl bg-[#FEF3C7] text-[#78350F] text-sm font-semibold">
                ⚠ {msg}
              </div>
            ))}

            {safety.watchlistAlerts.map((w, i) => (
              <div key={i} className="p-3.5 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm">
                <strong className="text-[#181C19]">{w.ingredientName} ({w.rule.badge}):</strong>{' '}
                <span className="text-[#525853]">{w.rule.message}</span>
              </div>
            ))}

            {safety.ulWarnings.map((u, i) => (
              <div key={i} className="p-3.5 rounded-2xl bg-[#FEE2E2] text-[#7F1D1D] text-sm">
                <strong>Peringatan Batas Atas (UL) {u.label}:</strong> {u.value} {u.unit} ({u.pct}% dari batas {u.limit} {u.unit}). {u.advice}
              </div>
            ))}

            {safety.status === 'pass' && safety.watchlistAlerts.length === 0 && (
              <p className="text-sm text-[#1E6B3B] font-semibold">
                Tidak ada bahan terlarang (Blocklist Merah), aman untuk profil {profile.shortLabel}, dan di bawah batas toksisitas harian (UL).
              </p>
            )}

            {/* Potential Claims */}
            {potentialClaims.length > 0 && (
              <div className="pt-2 border-t border-[#DDD6C8]">
                <div className="text-xs font-bold text-[#525853] mb-1">Indikasi Awal Klaim Gizi (PerBPOM No. 1/2022):</div>
                <p className="text-sm font-bold text-[#1E6B3B]">{potentialClaims.join(' · ')}</p>
              </div>
            )}
          </section>

          {/* Separate Sodium Evaluation (AKG/GGL vs CDRR NASEM 2019) */}
          <section className="bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-3">
            <h3 className="font-serif text-xl font-bold text-[#181C19]">
              Bedah Garam / Natrium (AKG vs CDRR NASEM 2019)
            </h3>
            <p className="text-sm text-[#525853]">{sodiumEval.summary}</p>
            <div className="grid grid-cols-3 gap-2.5 text-center font-mono">
              <div className="p-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8]">
                <div className="text-xs font-sans text-[#525853]">Per Porsi</div>
                <div className="text-lg font-bold text-[#181C19] tabular-nums">
                  {sodiumEval.sodiumMg !== null ? `${Math.round(sodiumEval.sodiumMg)} mg` : 't.d.'}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8]">
                <div className="text-xs font-sans text-[#525853]">% Batas GGL</div>
                <div className="text-lg font-bold text-[#1E6B3B] tabular-nums">
                  {sodiumEval.pctGgl !== null ? `${sodiumEval.pctGgl}%` : 't.d.'}
                </div>
                <div className="text-[11px] font-sans text-[#525853]">maks {sodiumEval.gglLimit} mg</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8]">
                <div className="text-xs font-sans text-[#525853]">% CDRR 2019</div>
                <div className="text-lg font-bold text-[#B45309] tabular-nums">
                  {sodiumEval.pctCdrr !== null ? `${sodiumEval.pctCdrr}%` : 't.d.'}
                </div>
                <div className="text-[11px] font-sans text-[#525853]">batas {sodiumEval.cdrrLimit} mg</div>
              </div>
            </div>
            {sodiumBreakdown.length > 0 && (
              <div className="pt-2 space-y-1.5">
                <div className="text-xs font-bold text-[#525853]">Penyumbang Garam Terbesar:</div>
                {sodiumBreakdown.slice(0, 4).map((row) => (
                  <div key={row.id} className="flex items-center justify-between text-sm">
                    <span className="text-[#181C19] font-medium">{row.name}</span>
                    <span className="font-mono font-bold text-[#181C19] tabular-nums">
                      {Math.round(row.sodiumMg)} mg ({row.sharePct}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 27-Nutrient Detailed Breakdown (Always open in UMKM, expandable in Mode Mudah) */}
          <section className="bg-white rounded-3xl border border-[#DDD6C8] p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-xl font-bold text-[#181C19]">
                Rincian 27 Zat Gizi (0 vs t.d.)
              </h3>
              {isMudah && (
                <button
                  type="button"
                  onClick={() => setShowAll27((v) => !v)}
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm font-bold cursor-pointer"
                >
                  {showAll27 ? 'Sembunyikan' : 'Tampilkan 27 Zat Gizi'}
                </button>
              )}
            </div>

            {(!isMudah || showAll27) && (
              <div className="overflow-x-auto border border-[#DDD6C8] rounded-2xl">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#F7F4EE] border-b border-[#DDD6C8] text-xs font-bold text-[#525853]">
                    <tr>
                      <th className="py-2.5 px-3">Zat Gizi</th>
                      <th className="py-2.5 px-2.5 text-right">Per Porsi</th>
                      <th className="py-2.5 px-2.5 text-right">Per 100 g</th>
                      <th className="py-2.5 px-2.5 text-right">% AKG</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDD6C8]/70">
                    {ALL_NUTRIENT_KEYS.map((k) => {
                      const meta = NUTRIENT_META[k];
                      const pVal = nutrition.perPortion[k];
                      const p100 = nutrition.per100g[k];
                      const pct = meta.showPct ? calcPctAKG(pVal, k, profile) : null;
                      return (
                        <tr key={k}>
                          <td className="py-2 px-3 font-medium text-[#181C19]">
                            {meta.label}
                            {nutrition.usedBorrowedKeys.includes(k) && (
                              <span className="text-[11px] text-[#0F766E] ml-1.5">(Tier 4)</span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                            {formatBPOMVal(pVal, k)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono tabular-nums text-[#525853]">
                            {formatBPOMVal(p100, k)}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-[#1E6B3B] tabular-nums">
                            {pct !== null ? `${pct}%` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* CPPOB-IRT Hygiene & Legal Disclaimer (UMKM) */}
          {!isMudah && (
            <section className="bg-white rounded-3xl border border-[#DDD6C8] p-5 space-y-3">
              <h3 className="font-serif text-lg font-bold text-[#181C19]">
                Checklist Higiene Produksi (CPPOB-IRT)
              </h3>
              <ul className="space-y-1.5 text-sm text-[#525853] list-disc pl-5">
                {CPPOB_IRT_CHECKLIST.map((item) => (
                  <li key={item.id}>{item.text}</li>
                ))}
              </ul>
              <p className="text-xs text-[#525853] pt-2 border-t border-[#DDD6C8] leading-relaxed">
                {LEGAL_HEALTH_DISCLAIMER}
              </p>
            </section>
          )}
        </div>
      </div>

      {/* Dedicated PerBPOM No. 10/2026 Print Preview Studio Modal */}
      {printPreviewOpen && (
        <Suspense fallback={null}>
          <BpomPrintPreviewModal
            open={printPreviewOpen}
            uiMode={uiMode}
            recipe={activeRecipe}
            profile={profile}
            nutrition={nutrition}
            composition={composition}
            trafficLight={trafficLight}
            meta={activePackagingMeta}
            onUpdateMeta={(next) => onUpdatePackagingMeta(activeRecipe.id, next)}
            onClose={() => setPrintPreviewOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
