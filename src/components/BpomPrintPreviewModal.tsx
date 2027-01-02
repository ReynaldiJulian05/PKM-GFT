import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Printer,
  Download,
  Copy,
  Check,
  FileCode2,
  SlidersHorizontal,
  Eye,
  RotateCcw,
  AlertTriangle,
  Info,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  A4StickerGridPreset,
  BpomLabelFormat,
  BpomPermitType,
  ConsumerProfile,
  PackagingLabelMeta,
  Recipe,
  TrafficLightMetric,
  UiMode,
} from '../types';
import type {
  CompositionAllergenResult,
  DetailedNutritionResult,
} from '../services/nutritionEngine';
import {
  buildLinearLabelText,
  computeNutriLevelPreview,
  createDefaultPackagingMeta,
  downloadPngFromSvg,
  downloadSvgFile,
  estimateLabelDimensionsMm,
  generateBpomLabelSvg,
  getEffectiveNetWeight,
} from '../services/bpomLabelGenerator';

interface BpomPrintPreviewModalProps {
  open: boolean;
  uiMode: UiMode;
  recipe: Recipe;
  profile: ConsumerProfile;
  nutrition: DetailedNutritionResult;
  composition: CompositionAllergenResult;
  trafficLight: TrafficLightMetric[];
  meta: PackagingLabelMeta;
  onUpdateMeta: (next: PackagingLabelMeta) => void;
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{ id: BpomLabelFormat; label: string; desc: string }> = [
  { id: 'vertical', label: 'Vertikal', desc: 'Standar >100 cm²' },
  { id: 'horizontal', label: 'Horizontal', desc: 'Kemasan lebar' },
  { id: 'linear', label: 'Linear ≤30 cm²', desc: 'Kemasan kecil' },
  { id: 'a4_sheet', label: 'Stiker A4', desc: 'Cetak multi-up' },
  { id: 'thermal_58', label: 'Thermal 58mm', desc: 'Struk/stiker mini' },
  { id: 'thermal_80', label: 'Thermal 80mm', desc: 'Stiker lebar' },
  { id: 'mudah_card', label: 'Kartu Mudah', desc: 'Ramah keluarga' },
];

const SERVING_PRESETS = [1, 2, 4, 5, 10];

export const BpomPrintPreviewModal: React.FC<BpomPrintPreviewModalProps> = ({
  open,
  uiMode,
  recipe,
  profile,
  nutrition,
  composition,
  trafficLight,
  meta,
  onUpdateMeta,
  onClose,
}) => {
  const [mobilePane, setMobilePane] = useState<'preview' | 'editor'>('preview');
  const [zoomPct, setZoomPct] = useState<number>(100);
  const [copiedLinear, setCopiedLinear] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const renderInput = useMemo(
    () => ({ recipe, profile, nutrition, composition, trafficLight, meta }),
    [recipe, profile, nutrition, composition, trafficLight, meta]
  );

  const svgMarkup = useMemo(() => generateBpomLabelSvg(renderInput), [renderInput]);
  const svgDataUrl = useMemo(
    () => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`,
    [svgMarkup]
  );
  const dims = useMemo(
    () => estimateLabelDimensionsMm(meta.labelFormat, meta),
    [meta]
  );
  const linearText = useMemo(() => buildLinearLabelText(renderInput), [renderInput]);
  const nutriLevel = useMemo(
    () => computeNutriLevelPreview(nutrition.per100g),
    [nutrition.per100g]
  );
  const effectiveNetG = getEffectiveNetWeight(nutrition, meta);

  if (!open) return null;

  const patch = (partial: Partial<PackagingLabelMeta>) => {
    onUpdateMeta({ ...meta, ...partial });
  };

  const slugName = (meta.productTitle || recipe.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'label-ing';

  const handlePrint = () => {
    const modeTag =
      meta.labelFormat === 'a4_sheet'
        ? 'studio-a4'
        : meta.labelFormat === 'thermal_58'
          ? 'studio-thermal-58'
          : meta.labelFormat === 'thermal_80'
            ? 'studio-thermal-80'
            : meta.labelFormat === 'horizontal'
              ? 'studio-horizontal'
              : 'studio';

    document.body.setAttribute('data-print-target', modeTag);
    window.print();
    setTimeout(() => document.body.removeAttribute('data-print-target'), 600);
  };

  const handleDownloadSvg = () => {
    const fname = `ing-bpom-${slugName}-${meta.labelFormat}.svg`;
    downloadSvgFile(svgMarkup, fname);
    setExportStatus(`SVG vektor tersimpan: ${fname}`);
    setTimeout(() => setExportStatus(''), 3500);
  };

  const handleDownloadPng = async () => {
    const fname = `ing-bpom-${slugName}-${meta.labelFormat}-300dpi.png`;
    const ok = await downloadPngFromSvg(svgMarkup, fname, 3.125);
    setExportStatus(
      ok
        ? `PNG 300 DPI tersimpan: ${fname}`
        : 'Gagal membuat PNG di peramban ini. Gunakan Unduh SVG atau Cetak PDF.'
    );
    setTimeout(() => setExportStatus(''), 3500);
  };

  const handleCopyLinear = async () => {
    await navigator.clipboard?.writeText(linearText).catch(() => undefined);
    setCopiedLinear(true);
    setTimeout(() => setCopiedLinear(false), 2500);
  };

  const handleResetMeta = () => {
    const fresh = createDefaultPackagingMeta(recipe);
    if (uiMode === 'mudah') fresh.labelFormat = 'mudah_card';
    onUpdateMeta(fresh);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bpom-print-studio-title"
      data-testid="bpom-print-preview-modal"
      className="fixed inset-0 z-50 bg-[#F7F4EE] flex flex-col"
    >
      {/* Top Studio Header */}
      <header className="no-print px-4 sm:px-6 py-3 bg-white border-b border-[#DDD6C8] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[#1E6B3B]">
            Studio Pratinjau Cetak · PerBPOM No. 10/2026 &amp; No. 31/2018
          </div>
          <h2
            id="bpom-print-studio-title"
            className="font-serif text-lg sm:text-2xl font-bold text-[#181C19] truncate"
          >
            {meta.productTitle || recipe.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="studio-print-btn"
            onClick={handlePrint}
            className="min-h-[44px] px-4 rounded-xl bg-[#1E6B3B] hover:bg-[#16552E] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / PDF</span>
          </button>
          <button
            type="button"
            data-testid="studio-download-png-btn"
            onClick={handleDownloadPng}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] hover:bg-[#EFEAE0] text-[#181C19] font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#1E6B3B]" />
            <span>PNG 300 DPI</span>
          </button>
          <button
            type="button"
            data-testid="studio-download-svg-btn"
            onClick={handleDownloadSvg}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] hover:bg-[#EFEAE0] text-[#181C19] font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileCode2 className="w-4 h-4 text-[#1E6B3B]" />
            <span>SVG</span>
          </button>
          <button
            type="button"
            data-testid="studio-close-btn"
            onClick={onClose}
            aria-label="Tutup pratinjau cetak"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#181C19] text-white font-bold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Tutup</span>
          </button>
        </div>
      </header>

      {/* Mobile View Switcher (Editor vs Paper Preview) */}
      <div className="no-print lg:hidden px-4 py-2 bg-white border-b border-[#DDD6C8] grid grid-cols-2 gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`min-h-[44px] rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            mobilePane === 'preview'
              ? 'bg-[#1E6B3B] text-white'
              : 'bg-[#F7F4EE] text-[#181C19] border border-[#DDD6C8]'
          }`}
        >
          <Eye className="w-4 h-4" />
          <span>Pratinjau Kertas</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('editor')}
          className={`min-h-[44px] rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
            mobilePane === 'editor'
              ? 'bg-[#1E6B3B] text-white'
              : 'bg-[#F7F4EE] text-[#181C19] border border-[#DDD6C8]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Atur Format &amp; Data</span>
        </button>
      </div>

      {/* Main Workspace Split */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* LEFT PANE: Format Selector & Editable Packaging Metadata */}
        <aside
          className={`no-print lg:col-span-5 bg-white border-r border-[#DDD6C8] overflow-y-auto p-4 sm:p-5 space-y-5 ${
            mobilePane === 'editor' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* 1. Format Label Selector */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-base font-bold text-[#181C19]">
                1. Pilih Format Label BPOM
              </h3>
              <button
                type="button"
                onClick={handleResetMeta}
                className="text-xs font-bold text-[#525853] hover:text-[#181C19] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
              {FORMAT_OPTIONS.map((opt) => {
                const active = meta.labelFormat === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`format-btn-${opt.id}`}
                    onClick={() => patch({ labelFormat: opt.id })}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#1E6B3B] text-white border-[#1E6B3B]'
                        : 'bg-[#F7F4EE] text-[#181C19] border-[#DDD6C8] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    <div className="text-sm font-bold leading-tight">{opt.label}</div>
                    <div className={`text-[11px] mt-0.5 ${active ? 'text-[#E5F3EA]' : 'text-[#525853]'}`}>
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {meta.labelFormat === 'a4_sheet' && (
              <div className="pt-2 space-y-1.5">
                <div className="text-xs font-bold text-[#525853]">Jumlah Stiker per Lembar A4:</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['2x2', '4 Stiker (2×2)'],
                      ['2x3', '6 Stiker (2×3)'],
                      ['2x4', '8 Stiker (2×4)'],
                    ] as Array<[A4StickerGridPreset, string]>
                  ).map(([preset, lbl]) => (
                    <button
                      key={preset}
                      type="button"
                      data-testid={`a4-grid-${preset}`}
                      onClick={() => patch({ a4GridPreset: preset })}
                      className={`min-h-[42px] px-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        meta.a4GridPreset === preset
                          ? 'bg-[#181C19] text-white border-[#181C19]'
                          : 'bg-white text-[#181C19] border-[#DDD6C8]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 2. Packaging Servings & Net Weight */}
          <section className="space-y-3 pt-4 border-t border-[#DDD6C8]">
            <h3 className="font-serif text-base font-bold text-[#181C19]">
              2. Data Kemasan &amp; Jumlah Sajian
            </h3>
            <div className="space-y-1">
              <label htmlFor="pkg-title" className="text-xs font-bold text-[#525853]">
                Nama Produk Komersial di Kemasan
              </label>
              <input
                id="pkg-title"
                data-testid="pkg-title-input"
                type="text"
                value={meta.productTitle}
                onChange={(e) => patch({ productTitle: e.target.value })}
                placeholder={recipe.name}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm font-semibold text-[#181C19] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="pkg-servings" className="text-xs font-bold text-[#525853]">
                  Sajian per Kemasan
                </label>
                <input
                  id="pkg-servings"
                  data-testid="pkg-servings-input"
                  type="number"
                  min={1}
                  max={500}
                  value={meta.servingsPerPackage}
                  onChange={(e) =>
                    patch({ servingsPerPackage: Math.max(1, Math.round(Number(e.target.value) || 1)) })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm font-mono font-bold tabular-nums focus:bg-white"
                />
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {SERVING_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => patch({ servingsPerPackage: n })}
                      className={`px-2 py-0.5 rounded-lg text-xs font-mono font-bold border cursor-pointer ${
                        meta.servingsPerPackage === n
                          ? 'bg-[#1E6B3B] text-white border-[#1E6B3B]'
                          : 'bg-white text-[#525853] border-[#DDD6C8]'
                      }`}
                    >
                      {n}×
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="pkg-net-weight" className="text-xs font-bold text-[#525853]">
                  Berat Bersih (g)
                </label>
                <input
                  id="pkg-net-weight"
                  data-testid="pkg-net-weight-input"
                  type="number"
                  min={1}
                  value={meta.netWeightGrams ?? ''}
                  onChange={(e) => {
                    const val = e.target.value.trim();
                    patch({ netWeightGrams: val ? Math.max(1, Number(val)) : null });
                  }}
                  placeholder={`Auto: ${effectiveNetG} g`}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm font-mono font-bold tabular-nums focus:bg-white"
                />
                <div className="text-[11px] text-[#525853]">
                  Kosongkan untuk otomatis ({Math.round(nutrition.cookedWeightPerPortion)} g × {meta.servingsPerPackage})
                </div>
              </div>
            </div>
          </section>

          {/* 3. Permit, Halal, Producer & Batch */}
          <section className="space-y-3 pt-4 border-t border-[#DDD6C8]">
            <h3 className="font-serif text-base font-bold text-[#181C19]">
              3. Izin Edar, Halal &amp; Identitas UMKM
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="pkg-permit-type" className="text-xs font-bold text-[#525853]">
                  Jenis Izin Edar
                </label>
                <select
                  id="pkg-permit-type"
                  value={meta.permitType}
                  onChange={(e) => patch({ permitType: e.target.value as BpomPermitType })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm font-semibold text-[#181C19]"
                >
                  <option value="P-IRT">P-IRT (SPP-IRT)</option>
                  <option value="BPOM RI MD">BPOM RI MD</option>
                  <option value="BPOM RI ML">BPOM RI ML</option>
                  <option value="none">Belum Cantumkan</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="pkg-permit-num" className="text-xs font-bold text-[#525853]">
                  Nomor Izin
                </label>
                <input
                  id="pkg-permit-num"
                  data-testid="pkg-permit-input"
                  type="text"
                  disabled={meta.permitType === 'none'}
                  value={meta.permitNumber}
                  onChange={(e) => patch({ permitNumber: e.target.value })}
                  placeholder="2063201010123-29"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm font-mono focus:bg-white disabled:opacity-50"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="pkg-halal" className="text-xs font-bold text-[#525853]">
                Nomor Sertifikat Halal (BPJPH)
              </label>
              <input
                id="pkg-halal"
                data-testid="pkg-halal-input"
                type="text"
                value={meta.halalNumber}
                onChange={(e) => patch({ halalNumber: e.target.value })}
                placeholder="ID32110001234560126"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm font-mono focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="pkg-producer" className="text-xs font-bold text-[#525853]">
                  Nama Produsen / UMKM
                </label>
                <input
                  id="pkg-producer"
                  data-testid="pkg-producer-input"
                  type="text"
                  value={meta.producerName}
                  onChange={(e) => patch({ producerName: e.target.value })}
                  placeholder="UMKM Dapur Sehat Nusantara"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="pkg-address" className="text-xs font-bold text-[#525853]">
                  Kota / Alamat Produsen
                </label>
                <input
                  id="pkg-address"
                  type="text"
                  value={meta.producerAddress}
                  onChange={(e) => patch({ producerAddress: e.target.value })}
                  placeholder="Bogor, Jawa Barat 16110"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="pkg-batch" className="text-xs font-bold text-[#525853]">
                  Kode Produksi
                </label>
                <input
                  id="pkg-batch"
                  type="text"
                  value={meta.batchCode}
                  onChange={(e) => patch({ batchCode: e.target.value })}
                  placeholder="NL2607A"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm font-mono focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="pkg-exp" className="text-xs font-bold text-[#525853]">
                  Baik Sebelum
                </label>
                <input
                  id="pkg-exp"
                  type="text"
                  value={meta.bestBeforeDate}
                  onChange={(e) => patch({ bestBeforeDate: e.target.value })}
                  placeholder="31 Des 2027"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-sm focus:bg-white"
                />
              </div>
            </div>
          </section>

          {/* 4. Display & BPOM Compliance Toggles */}
          <section className="space-y-2.5 pt-4 border-t border-[#DDD6C8]">
            <h3 className="font-serif text-base font-bold text-[#181C19]">
              4. Opsi Elemen &amp; Redaksi Komposisi
            </h3>

            {(
              [
                ['showEnergyFromFat', 'Tampilkan baris Energi dari Lemak (kkal)'],
                ['showMicronutrients', 'Tampilkan Vitamin & Mineral (Vit A, C, Ca, Zat Besi, Zink, K)'],
                ['showComposition', 'Sertakan Komposisi & Alergen (PerBPOM No. 31/2018)'],
                ['cleanCompositionForLabel', 'Bersihkan istilah dapur pada komposisi (mis. "Air")'],
                ['showNutriLevelPreview', `Pratinjau Estimasi Nutri-Level (Grade ${nutriLevel.grade})`],
                ...(meta.labelFormat === 'a4_sheet'
                  ? [['showCropMarks', 'Tampilkan garis potong stiker (Crop Marks)']]
                  : []),
              ] as Array<[keyof PackagingLabelMeta, string]>
            ).map(([field, label]) => (
              <label
                key={field}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] cursor-pointer"
              >
                <span className="text-xs sm:text-sm font-semibold text-[#181C19]">{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(meta[field])}
                  onChange={(e) => patch({ [field]: e.target.checked })}
                  className="w-5 h-5 accent-[#1E6B3B] shrink-0"
                />
              </label>
            ))}

            <div className="space-y-1 pt-1">
              <label htmlFor="pkg-comp-override" className="text-xs font-bold text-[#525853]">
                Suntingan Komposisi Manual (Opsional — kosongkan untuk otomatis)
              </label>
              <textarea
                id="pkg-comp-override"
                rows={2}
                value={meta.customCompositionOverride}
                onChange={(e) => patch({ customCompositionOverride: e.target.value })}
                placeholder="Kosongkan agar otomatis diurutkan dari bobot bahan terbesar..."
                className="w-full p-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] text-xs text-[#181C19] focus:bg-white"
              />
            </div>
          </section>
        </aside>

        {/* RIGHT PANE: Live Paper Preview Stage */}
        <section
          className={`lg:col-span-7 bg-[#E9E5DC] overflow-y-auto p-4 sm:p-6 flex flex-col items-center gap-4 ${
            mobilePane === 'preview' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Paper Stage Toolbar */}
          <div className="no-print w-full max-w-3xl bg-white rounded-2xl border border-[#DDD6C8] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-[#181C19] font-semibold">
              Dimensi estimasi:{' '}
              <span className="font-mono font-bold tabular-nums">
                {dims.widthMm} × {dims.heightMm} mm ({dims.areaCm2.toFixed(1).replace('.', ',')} cm²)
              </span>
              <span className="text-[#525853]"> · Profil {profile.shortLabel}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Perkecil pratinjau"
                onClick={() => setZoomPct((z) => Math.max(60, z - 15))}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-[#F7F4EE] border border-[#DDD6C8] flex items-center justify-center cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="font-mono text-xs font-bold w-12 text-center tabular-nums">
                {zoomPct}%
              </span>
              <button
                type="button"
                aria-label="Perbesar pratinjau"
                onClick={() => setZoomPct((z) => Math.min(145, z + 15))}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-[#F7F4EE] border border-[#DDD6C8] flex items-center justify-center cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-testid="studio-copy-linear-btn"
                onClick={handleCopyLinear}
                className="min-h-[40px] px-3 rounded-lg bg-[#F7F4EE] border border-[#DDD6C8] hover:bg-[#EFEAE0] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ml-1"
              >
                {copiedLinear ? <Check className="w-3.5 h-3.5 text-[#1E6B3B]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLinear ? 'Tersalin!' : 'Salin Teks Linear'}</span>
              </button>
            </div>
          </div>

          {exportStatus && (
            <div
              role="status"
              className="no-print w-full max-w-3xl px-4 py-2.5 rounded-xl bg-[#E5F3EA] border border-[#1E6B3B]/30 text-[#1E6B3B] text-sm font-bold"
            >
              ✓ {exportStatus}
            </div>
          )}

          {/* PerBPOM <= 30 cm² Small Package Guidance */}
          {dims.isSmallPackage30Cm2 && (
            <div className="no-print w-full max-w-3xl p-3.5 rounded-2xl bg-[#FEF3C7] border border-[#B45309]/35 text-[#78350F] text-xs sm:text-sm flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
              <div>
                <strong>Ketentuan Kemasan Sangat Kecil (≤ 30 cm² — PerBPOM No. 10/2026):</strong>{' '}
                Gunakan <strong>Format Linear</strong> ini, atau cantumkan tabel ING lengkap pada kemasan sekunder / wadah display curah / 2D barcode resmi produk.
              </div>
            </div>
          )}

          {/* Simulated Physical Paper Sheet (This exact container is printed) */}
          <div className="w-full flex justify-center overflow-x-auto pb-4">
            <div
              id="bpomStudioPrintTarget"
              data-testid="bpom-studio-paper"
              style={{ transform: `scale(${zoomPct / 100})`, transformOrigin: 'top center' }}
              className="bg-white rounded-xl shadow-lg border border-[#DDD6C8] p-3 sm:p-5 inline-block transition-transform"
            >
              <img
                src={svgDataUrl}
                alt={`Pratinjau label Informasi Nilai Gizi ${meta.productTitle || recipe.name}`}
                className="block max-w-full h-auto"
              />
            </div>
          </div>

          {/* Regulatory Transition & Print Accuracy Footnote */}
          <div className="no-print w-full max-w-3xl p-3.5 rounded-2xl bg-white border border-[#DDD6C8] text-xs text-[#525853] flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#1E6B3B] shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong>Catatan Cetak &amp; Transisi PerBPOM No. 10/2026:</strong> Gunakan hasil{' '}
              <strong>SVG</strong> untuk serah terima ke percetakan stiker/kemasan agar garis dan angka tajam tanpa pecah. Pelaku usaha dengan izin edar existing memiliki masa penyesuaian hingga <strong>17 Juni 2028</strong>. Untuk pendaftaran izin edar BPOM RI MD/ML, verifikasi akhir tetap mengacu pada hasil uji laboratorium terakreditasi atau kalkulasi resmi BPOM.
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
