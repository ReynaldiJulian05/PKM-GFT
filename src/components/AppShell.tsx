import React, { useState } from 'react';
import {
  BookOpen,
  ShoppingBasket,
  Database,
  ShieldCheck,
  Settings,
  Download,
  WifiOff,
  Type,
  Leaf,
  PlusCircle,
  X,
  RefreshCw,
  MapPin,
} from 'lucide-react';
import type { ConsumerGroupId, FontScalePreset, MainTab, UiMode } from '../types';
import { CONSUMER_PROFILES } from '../data/profiles';
import { ALL_PROVINCE_OPTIONS } from '../data/nbmPph2024';

interface AppShellProps {
  uiMode: UiMode;
  onChangeUiMode: (mode: UiMode) => void;
  fontScale: FontScalePreset;
  onChangeFontScale: (scale: FontScalePreset) => void;
  activeTab: MainTab;
  onChangeTab: (tab: MainTab) => void;
  consumerGroup: ConsumerGroupId;
  onChangeConsumerGroup: (id: ConsumerGroupId) => void;
  selectedProvinceId: string;
  onChangeProvinceId: (id: string) => void;
  isOnline: boolean;
  swUpdateAvailable: boolean;
  onApplySwUpdate: () => void;
  canInstallPwa: boolean;
  isPwaInstalled: boolean;
  isIOS: boolean;
  onInstallPwa: () => Promise<'accepted' | 'dismissed' | 'ios_guide' | 'unavailable'>;
  onOpenSettings: () => void;
  onOpenImportModal: () => void;
  recipeCount: number;
  ingredientCount: number;
  batchCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: MainTab; label: string; umkmLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'resep', label: 'Resep', umkmLabel: 'Resep & Formulasi', icon: BookOpen },
  { id: 'belanja', label: 'Belanja', umkmLabel: 'Belanja, BDD & HPP', icon: ShoppingBasket },
  { id: 'bahan', label: 'Bahan', umkmLabel: 'Bank Bahan & BPOM', icon: Database },
  { id: 'gizi', label: 'Info Gizi', umkmLabel: 'Label ING & Keamanan', icon: ShieldCheck },
];

const FONT_OPTIONS: Array<{ id: FontScalePreset; label: string; short: string }> = [
  { id: 'normal', label: 'Normal', short: 'A' },
  { id: 'besar', label: 'Besar', short: 'A+' },
  { id: 'sangat_besar', label: 'Sangat Besar', short: 'A++' },
];

export const AppShell: React.FC<AppShellProps> = ({
  uiMode,
  onChangeUiMode,
  fontScale,
  onChangeFontScale,
  activeTab,
  onChangeTab,
  consumerGroup,
  onChangeConsumerGroup,
  selectedProvinceId,
  onChangeProvinceId,
  isOnline,
  swUpdateAvailable,
  onApplySwUpdate,
  canInstallPwa,
  isPwaInstalled,
  isIOS,
  onInstallPwa,
  onOpenSettings,
  onOpenImportModal,
  recipeCount,
  ingredientCount,
  batchCount,
  children,
}) => {
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissInstallBanner, setDismissInstallBanner] = useState(false);

  const handleInstallClick = async () => {
    const outcome = await onInstallPwa();
    if (outcome === 'ios_guide' || outcome === 'unavailable') {
      setShowIosGuide(true);
    }
  };

  const isMudah = uiMode === 'mudah';

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#181C19] flex flex-col">
      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="no-print bg-[#FEF3C7] text-[#78350F] border-b border-[#F59E0B]/40 px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Mode Tanpa Internet Aktif — Seluruh resep lokal, 140 bahan TKPI, dan hitungan gizi tetap berjalan penuh.</span>
        </div>
      )}

      {/* Friendly Service Worker Update Banner */}
      {swUpdateAvailable && (
        <div
          role="status"
          data-testid="sw-update-banner"
          className="no-print bg-[#1E6B3B] text-white px-4 py-2.5 flex flex-wrap items-center justify-center gap-3 text-sm font-bold"
        >
          <span>Versi baru tersedia — Ketuk untuk perbarui</span>
          <button
            type="button"
            onClick={onApplySwUpdate}
            className="min-h-[40px] px-4 rounded-xl bg-white text-[#1E6B3B] font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Perbarui Sekarang</span>
          </button>
        </div>
      )}

      {/* Main Layout Container */}
      <div className="flex-1 flex w-full max-w-[1440px] mx-auto">
        {/* Desktop Sidebar — shown in Mode Lengkap UMKM on lg+ */}
        {!isMudah && (
          <aside
            aria-label="Navigasi UMKM"
            className="no-print hidden lg:flex flex-col w-64 shrink-0 bg-white border-r border-[#DDD6C8] sticky top-0 h-screen"
          >
            <div className="px-5 py-5 border-b border-[#DDD6C8] flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1E6B3B] text-white flex items-center justify-center shrink-0">
                <Leaf className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-serif text-xl font-bold text-[#181C19] leading-tight">Nutri-Lokal</div>
                <div className="text-xs font-medium text-[#525853]">UMKM &amp; Ahli Gizi</div>
              </div>
            </div>

            <nav className="p-3.5 flex-1 space-y-1.5 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const countText =
                  item.id === 'resep'
                    ? `${recipeCount}`
                    : item.id === 'bahan'
                      ? `${ingredientCount}`
                      : item.id === 'belanja' && batchCount > 0
                        ? `${batchCount}`
                        : null;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeTab(item.id)}
                    className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 text-left text-sm font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#1E6B3B] text-white'
                        : 'text-[#181C19] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-5 h-5 shrink-0" />
                      <span className="truncate">{item.umkmLabel}</span>
                    </span>
                    {countText && (
                      <span
                        className={`font-mono text-xs font-bold tabular-nums ${
                          active ? 'text-[#E5F3EA]' : 'text-[#525853]'
                        }`}
                      >
                        {countText}
                      </span>
                    )}
                  </button>
                );
              })}

              <div className="pt-4 mt-4 border-t border-[#DDD6C8]">
                <button
                  type="button"
                  onClick={onOpenImportModal}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#E5F3EA] text-[#1E6B3B] hover:bg-[#D5EAD9] font-bold text-sm flex items-center gap-2.5 transition cursor-pointer"
                >
                  <PlusCircle className="w-5 h-5 shrink-0" />
                  <span>Impor / Foto Resep</span>
                </button>
              </div>
            </nav>

            <div className="p-3.5 border-t border-[#DDD6C8] space-y-2.5 bg-[#F7F4EE]/60">
              <div>
                <div className="text-xs font-semibold text-[#525853] mb-1">Target Gizi Aktif</div>
                <select
                  aria-label="Pilih target konsumen"
                  value={consumerGroup}
                  onChange={(e) => onChangeConsumerGroup(e.target.value as ConsumerGroupId)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#DDD6C8] text-sm font-semibold text-[#181C19]"
                >
                  {Object.values(CONSUMER_PROFILES).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#525853] mb-1">Wilayah / Provinsi (PPH)</div>
                <select
                  aria-label="Pilih wilayah atau provinsi Anda"
                  data-testid="province-select-umkm"
                  value={selectedProvinceId}
                  onChange={(e) => onChangeProvinceId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#DDD6C8] text-sm font-semibold text-[#181C19]"
                >
                  {ALL_PROVINCE_OPTIONS.map((prov) => (
                    <option key={prov.id} value={prov.id}>
                      {prov.name} ({prov.pphScore2023.toFixed(1).replace('.', ',')})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={onOpenSettings}
                className="w-full min-h-[44px] px-3 rounded-xl bg-white border border-[#DDD6C8] hover:bg-[#EFEAE0] text-sm font-semibold text-[#181C19] flex items-center gap-2 transition cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#525853]" />
                <span>Pengaturan &amp; Uji Mandiri</span>
              </button>
            </div>
          </aside>
        )}

        {/* Right Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar */}
          <header className="no-print sticky top-0 z-30 bg-[#F7F4EE]/95 backdrop-blur-md border-b border-[#DDD6C8]">
            <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              {/* Brand */}
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl bg-[#1E6B3B] text-white flex items-center justify-center shrink-0 ${!isMudah ? 'lg:hidden' : ''}`}>
                  <Leaf className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#181C19] leading-none">
                    Nutri-Lokal
                  </h1>
                  <p className="text-xs sm:text-sm text-[#525853] mt-0.5">
                    {isMudah ? 'Panduan Gizi Keluarga & Posyandu' : 'Formulasi UMKM, TKPI 2020 & Label BPOM'}
                  </p>
                </div>
              </div>

              {/* Desktop inline tabs when in Mode Mudah */}
              {isMudah && (
                <nav aria-label="Navigasi desktop Mode Mudah" className="hidden lg:flex items-center gap-1.5">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangeTab(item.id)}
                        className={`min-h-[48px] px-4 rounded-xl flex items-center gap-2 text-base font-bold transition cursor-pointer ${
                          active
                            ? 'bg-[#1E6B3B] text-white'
                            : 'text-[#181C19] hover:bg-[#EFEAE0]'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              )}

              {/* Right Controls: Dual-Mode Toggle + Font Size + Settings */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Dual-Mode Toggle */}
                <div
                  role="group"
                  aria-label="Pilih mode tampilan"
                  className="inline-flex bg-white border border-[#DDD6C8] rounded-xl p-1"
                >
                  <button
                    type="button"
                    data-testid="mode-mudah-btn"
                    onClick={() => onChangeUiMode('mudah')}
                    className={`min-h-[40px] px-3 sm:px-3.5 rounded-lg text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                      isMudah
                        ? 'bg-[#1E6B3B] text-white'
                        : 'text-[#525853] hover:text-[#181C19]'
                    }`}
                  >
                    Mode Mudah
                  </button>
                  <button
                    type="button"
                    data-testid="mode-umkm-btn"
                    onClick={() => onChangeUiMode('umkm')}
                    className={`min-h-[40px] px-3 sm:px-3.5 rounded-lg text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                      !isMudah
                        ? 'bg-[#181C19] text-white'
                        : 'text-[#525853] hover:text-[#181C19]'
                    }`}
                  >
                    Mode UMKM
                  </button>
                </div>

                {/* Settings Button (hidden on desktop UMKM because sidebar already provides it) */}
                <button
                  type="button"
                  data-testid="open-settings-btn"
                  onClick={onOpenSettings}
                  aria-label="Buka Pengaturan dan Uji Mandiri"
                  className={`min-h-[48px] min-w-[48px] px-3 rounded-xl bg-white border border-[#DDD6C8] hover:bg-[#EFEAE0] text-[#181C19] font-semibold text-sm items-center justify-center gap-2 transition cursor-pointer ${
                    !isMudah ? 'flex lg:hidden' : 'flex'
                  }`}
                >
                  <Settings className="w-5 h-5" />
                  <span className="hidden sm:inline">Pengaturan</span>
                </button>
              </div>
            </div>

            {/* Instant Font Size Control Bar (always visible in Mode Mudah for Older Users) */}
            {isMudah && (
              <div className="px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#DDD6C8]/60 bg-white/80">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#181C19]">
                    <Type className="w-4 h-4 text-[#1E6B3B]" />
                    <span className="hidden xs:inline sm:inline">Ukuran Tulisan:</span>
                    <span className="sm:hidden">Tulisan:</span>
                  </span>
                  <div role="group" aria-label="Ukuran tulisan" className="inline-flex gap-1.5 sm:gap-2">
                    {FONT_OPTIONS.map((opt) => {
                      const active = fontScale === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`font-${opt.id}`}
                          onClick={() => onChangeFontScale(opt.id)}
                          className={`min-h-[44px] px-3 sm:px-3.5 rounded-xl border text-sm font-bold transition cursor-pointer ${
                            active
                              ? 'bg-[#1E6B3B] text-white border-[#1E6B3B]'
                              : 'bg-white text-[#181C19] border-[#DDD6C8] hover:bg-[#EFEAE0]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Consumer Profile + Province quick selectors in Mode Mudah */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="mudah-profile-select" className="text-sm font-bold text-[#525853]">
                      Untuk:
                    </label>
                    <select
                      id="mudah-profile-select"
                      value={consumerGroup}
                      onChange={(e) => onChangeConsumerGroup(e.target.value as ConsumerGroupId)}
                      className="min-h-[44px] px-2.5 rounded-xl bg-white border border-[#DDD6C8] text-sm font-bold text-[#181C19]"
                    >
                      {Object.values(CONSUMER_PROFILES).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.shortLabel}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="mudah-province-select"
                      className="inline-flex items-center gap-1 text-sm font-bold text-[#525853]"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#1E6B3B] shrink-0" />
                      <span>Wilayah:</span>
                    </label>
                    <select
                      id="mudah-province-select"
                      data-testid="province-select"
                      value={selectedProvinceId}
                      onChange={(e) => onChangeProvinceId(e.target.value)}
                      className="min-h-[44px] max-w-[190px] sm:max-w-[230px] px-2.5 rounded-xl bg-white border border-[#DDD6C8] text-sm font-bold text-[#181C19]"
                    >
                      {ALL_PROVINCE_OPTIONS.map((prov) => (
                        <option key={prov.id} value={prov.id}>
                          {prov.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Mobile & Tablet Target Gizi + Province Bar in Mode UMKM (since desktop sidebar is hidden below lg) */}
            {!isMudah && (
              <div className="lg:hidden px-4 sm:px-6 py-2 flex flex-wrap items-center gap-2 border-t border-[#DDD6C8]/60 bg-white/85">
                <div className="flex items-center gap-1.5 flex-1 min-w-[145px]">
                  <label htmlFor="umkm-mobile-profile-select" className="text-xs font-bold text-[#525853] shrink-0">
                    Target:
                  </label>
                  <select
                    id="umkm-mobile-profile-select"
                    data-testid="profile-select-umkm-mobile"
                    value={consumerGroup}
                    onChange={(e) => onChangeConsumerGroup(e.target.value as ConsumerGroupId)}
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-white border border-[#DDD6C8] text-xs sm:text-sm font-bold text-[#181C19]"
                  >
                    {Object.values(CONSUMER_PROFILES).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 flex-1 min-w-[155px]">
                  <label
                    htmlFor="umkm-mobile-province-select"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#525853] shrink-0"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#1E6B3B]" />
                    <span>Wilayah:</span>
                  </label>
                  <select
                    id="umkm-mobile-province-select"
                    data-testid="province-select-umkm-mobile"
                    value={selectedProvinceId}
                    onChange={(e) => onChangeProvinceId(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded-xl bg-white border border-[#DDD6C8] text-xs sm:text-sm font-bold text-[#181C19]"
                  >
                    {ALL_PROVINCE_OPTIONS.map((prov) => (
                      <option key={prov.id} value={prov.id}>
                        {prov.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </header>

          {/* Friendly PWA Install Banner (non-intrusive, dismissible, hidden if already installed) */}
          {!isPwaInstalled && !dismissInstallBanner && (canInstallPwa || isIOS) && (
            <div className="no-print mx-4 sm:mx-6 mt-4 p-4 rounded-2xl bg-[#E5F3EA] border border-[#1E6B3B]/25 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-bold text-[#181C19] text-base">
                  Pasang Nutri-Lokal di Layar Utama HP
                </div>
                <p className="text-sm text-[#1E6B3B] mt-0.5">
                  Bisa dipakai tanpa kuota di pasar atau Posyandu, dan tinggal tekan Bagikan dari aplikasi resep.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="min-h-[48px] px-4 rounded-xl bg-[#1E6B3B] text-white font-bold text-sm flex items-center gap-2 hover:bg-[#16552E] transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Pasang Aplikasi</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDismissInstallBanner(true)}
                  aria-label="Tutup banner pemasangan"
                  className="min-h-[48px] min-w-[48px] rounded-xl bg-white/80 text-[#181C19] flex items-center justify-center hover:bg-white transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* Main View Content */}
          <main className="flex-1 px-5 sm:px-6 py-5 min-w-0">
            {children}
          </main>

          {/* Creator Attribution Footer */}
          <footer
            data-testid="app-creator-footer"
            className="no-print border-t border-[#DDD6C8] bg-white/75 px-5 sm:px-6 py-4 pb-24 lg:pb-5 text-xs sm:text-sm text-[#525853]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
              <div>
                <span className="font-semibold text-[#181C19]">Nutri-Lokal v4.2</span>
                {' · '}
                <span>Dibuat oleh </span>
                <strong className="text-[#181C19]">Reynaldi Julian</strong>
                {' · '}
                <span className="font-mono tabular-nums">20260801047</span>
              </div>
              <a
                href="https://github.com/ReynaldiJulian05/PKM-GFT"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#1E6B3B] hover:underline break-all sm:break-normal"
              >
                https://github.com/ReynaldiJulian05/PKM-GFT
              </a>
            </div>
          </footer>
        </div>
      </div>

      {/* Mobile Bottom 4-Tab Navigation Bar (WCAG 2.2 AA touch targets >= 48px) */}
      <nav
        aria-label="Navigasi utama"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DDD6C8] pb-safe"
      >
        <div className="grid grid-cols-4 gap-1 px-2 py-1.5 max-w-xl mx-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                onClick={() => onChangeTab(item.id)}
                className={`min-h-[56px] rounded-xl flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                  active
                    ? 'bg-[#E5F3EA] text-[#1E6B3B] font-extrabold'
                    : 'text-[#525853] font-semibold hover:bg-[#F7F4EE]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* iOS / Manual Install Guide Dialog */}
      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShowIosGuide(false)}
        >
          <div
            className="bg-white rounded-3xl border border-[#DDD6C8] max-w-md w-full p-6 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="ios-install-title" className="font-serif text-xl font-bold text-[#181C19]">
                Cara Pasang di Layar Utama
              </h2>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                aria-label="Tutup panduan"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F7F4EE] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="space-y-3 text-base text-[#181C19] list-decimal pl-5">
              <li>
                Di <strong>iPhone / iPad (Safari)</strong>: ketuk tombol <strong>Bagikan (ikon kotak panah ke atas)</strong> di bagian bawah layar.
              </li>
              <li>
                Geser ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>, lalu ketuk <strong>Tambah</strong>.
              </li>
              <li>
                Di <strong>Android (Chrome)</strong>: ketuk menu titik tiga di pojok kanan atas lalu pilih <strong>Instal Aplikasi</strong>.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full min-h-[52px] rounded-xl bg-[#1E6B3B] text-white font-bold text-base cursor-pointer"
            >
              Saya Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
