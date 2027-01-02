import React, { useRef, useState } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  Download,
  Upload,
  ShieldCheck,
  Play,
  ExternalLink,
} from 'lucide-react';
import type {
  AppSettings,
  FontScalePreset,
  Ingredient,
  Recipe,
  SelfTestResult,
  UiMode,
} from '../types';
import { CENTRAL_REFERENCES } from '../data/profiles';
import { runSystemSelfTests } from '../services/safetyEngine';
import type { BackendHealthStatus } from '../services/externalApis';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  backendHealth: BackendHealthStatus;
  ingredients: Ingredient[];
  recipes: Recipe[];
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File) => Promise<string>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onUpdateSettings,
  backendHealth,
  ingredients,
  recipes,
  onExportBackup,
  onImportBackup,
  onClose,
}) => {
  const [selfTests, setSelfTests] = useState<SelfTestResult[] | null>(null);
  const [backupMsg, setBackupMsg] = useState('');
  const selfTestSectionRef = useRef<HTMLDivElement | null>(null);

  if (!open) return null;

  const handleRunSelfTests = () => {
    const res = runSystemSelfTests(ingredients, recipes);
    setSelfTests(res);
    setTimeout(() => {
      selfTestSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleBackupDownload = async () => {
    await onExportBackup();
    setBackupMsg('Cadangan JSON berhasil diunduh ke perangkat Anda.');
  };

  const handleBackupUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const msg = await onImportBackup(file);
    setBackupMsg(msg);
  };

  const passedCount = selfTests ? selfTests.filter((t) => t.passed).length : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-[#DDD6C8] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#DDD6C8] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="settings-modal-title" className="font-serif text-xl sm:text-2xl font-bold text-[#181C19]">
              Pengaturan, Cadangan &amp; Uji Mandiri
            </h2>
            <p className="text-sm text-[#525853]">Nutri-Lokal v4.2 · IndexedDB Offline-First</p>
          </div>
          <button
            type="button"
            data-testid="close-settings-btn"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="min-h-[48px] min-w-[48px] rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-6 flex-1">
          {/* 1. Display & Accessibility */}
          <section className="space-y-3">
            <h3 className="font-serif text-lg font-bold text-[#181C19]">Tampilan &amp; Kenyamanan Mata</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] space-y-2">
                <div className="text-xs font-bold text-[#525853]">Mode Antarmuka</div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['mudah', 'Mode Mudah'],
                      ['umkm', 'Mode UMKM'],
                    ] as Array<[UiMode, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateSettings({ uiMode: id })}
                      className={`min-h-[44px] rounded-xl font-bold text-sm cursor-pointer ${
                        settings.uiMode === id
                          ? 'bg-[#1E6B3B] text-white'
                          : 'bg-white border border-[#DDD6C8] text-[#181C19]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] space-y-2">
                <div className="text-xs font-bold text-[#525853]">Ukuran Tulisan</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['normal', 'Normal'],
                      ['besar', 'Besar'],
                      ['sangat_besar', 'S. Besar'],
                    ] as Array<[FontScalePreset, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateSettings({ fontScale: id })}
                      className={`min-h-[44px] rounded-xl font-bold text-xs cursor-pointer ${
                        settings.fontScale === id
                          ? 'bg-[#1E6B3B] text-white'
                          : 'bg-white border border-[#DDD6C8] text-[#181C19]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] cursor-pointer">
              <div>
                <div className="font-bold text-sm text-[#181C19]">Filter Kepatuhan Halal (Aktif Default)</div>
                <div className="text-xs text-[#525853]">Tandai dan peringatkan bahan non-halal pada formulasi UMKM &amp; PMT.</div>
              </div>
              <input
                type="checkbox"
                checked={settings.halalFilterEnabled}
                onChange={(e) => onUpdateSettings({ halalFilterEnabled: e.target.checked })}
                className="w-6 h-6 accent-[#1E6B3B] shrink-0"
              />
            </label>
          </section>

          {/* 2. Cloudflare Proxy & Optional USDA Key */}
          <section className="space-y-3 pt-4 border-t border-[#DDD6C8]">
            <h3 className="font-serif text-lg font-bold text-[#181C19]">Koneksi Server &amp; Data Daring</h3>
            <div className="p-4 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-sm text-[#181C19]">Proxy Resep &amp; AI Server (Multi-Provider)</div>
                <div className="text-xs text-[#525853]">
                  {backendHealth.ok
                    ? backendHealth.aiConfigured
                      ? `Aktif (${backendHealth.aiProvider || 'AI Server'}) — ekstraksi URL, OCR foto & pencarian resep siap dipakai`
                      : 'Proxy URL aktif — AI OCR/pencarian belum dikonfigurasi di Environment Variables server (mendukung Gemini, OpenAI, Claude, OpenRouter, Groq)'
                    : 'Mode Offline / Tanpa Proxy — 140 bahan TKPI & 12 resep tetap berjalan penuh'}
                </div>
              </div>
              <span
                data-testid="cf-proxy-status"
                className={`text-xs font-extrabold ${backendHealth.ok ? 'text-[#1E6B3B]' : 'text-[#B45309]'}`}
              >
                {backendHealth.ok
                  ? backendHealth.aiConfigured
                    ? `✓ ${backendHealth.aiProvider || 'AI Aktif'}`
                    : '✓ Proxy URL Aktif'
                  : 'Mode Offline'}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-sm text-[#181C19]">Pencarian Resep Online Otomatis</div>
                <div className="text-xs text-[#525853]">
                  Cari resep makanan Nusantara &amp; internasional lengkap dengan takaran bahan — gratis, otomatis, tanpa API key.
                </div>
              </div>
              <span className="text-xs font-extrabold text-[#1E6B3B]">✓ Aktif Gratis</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-sm text-[#181C19]">OCR Foto Lokal di Browser (Tesseract.js)</div>
                <div className="text-xs text-[#525853]">
                  Membaca foto buku resep &amp; label gizi kemasan langsung di perangkat Anda — gratis, offline, tanpa API key.
                </div>
              </div>
              <span className="text-xs font-extrabold text-[#1E6B3B]">✓ Aktif Gratis</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-sm text-[#181C19]">Katalog Pangan Global (USDA &amp; Open Food Facts)</div>
                <div className="text-xs text-[#525853]">
                  Terhubung otomatis dengan akses publik untuk mencari bahan tambahan saat daring.
                </div>
              </div>
              <span className="text-xs font-extrabold text-[#1E6B3B]">Siap Dipakai</span>
            </div>
          </section>

          {/* 3. 1-Click JSON Backup & Restore (IndexedDB) */}
          <section className="space-y-3 pt-4 border-t border-[#DDD6C8]">
            <h3 className="font-serif text-lg font-bold text-[#181C19]">
              Cadangan Data 1-Klik (IndexedDB JSON)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                data-testid="backup-export-btn"
                onClick={handleBackupDownload}
                className="min-h-[50px] px-4 rounded-xl bg-[#1E6B3B] text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Backup JSON</span>
              </button>
              <label className="min-h-[50px] px-4 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] hover:bg-[#EFEAE0] text-[#181C19] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Pulihkan dari JSON</span>
                <input type="file" accept=".json" onChange={handleBackupUpload} className="sr-only" />
              </label>
            </div>
            {backupMsg && (
              <p role="status" className="text-sm font-semibold text-[#1E6B3B]">
                ✓ {backupMsg}
              </p>
            )}
          </section>

          {/* 4. Automated System Self-Test Panel */}
          <section className="space-y-3 pt-4 border-t border-[#DDD6C8]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-bold text-[#181C19] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#1E6B3B]" />
                <span>Uji Mandiri Sistem (Self-Test)</span>
              </h3>
              <button
                type="button"
                data-testid="run-selftest-btn"
                onClick={handleRunSelfTests}
                className="min-h-[46px] px-4 rounded-xl bg-[#181C19] hover:bg-[#2A302C] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>Jalankan 8 Uji Otomatis</span>
              </button>
            </div>

            {selfTests && (
              <div ref={selfTestSectionRef} data-testid="selftest-results" className="space-y-2">
                <div className="p-3 rounded-xl bg-[#E5F3EA] text-[#1E6B3B] font-bold text-sm">
                  Hasil: {passedCount} / {selfTests.length} pengujian lulus otomatis.
                </div>
                {selfTests.map((t) => (
                  <div
                    key={t.id}
                    className={`p-3 rounded-xl border text-sm flex items-start gap-2.5 ${
                      t.passed
                        ? 'bg-[#F7F4EE] border-[#DDD6C8]'
                        : 'bg-[#FEE2E2] border-[#B91C1C]/40'
                    }`}
                  >
                    {t.passed ? (
                      <CheckCircle2 className="w-5 h-5 text-[#1E6B3B] shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-[#181C19]">{t.name}</div>
                      <div className="text-xs text-[#525853] font-mono mt-0.5">{t.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. Creator & Repository */}
          <section className="space-y-2.5 pt-4 border-t border-[#DDD6C8]">
            <h3 className="font-serif text-lg font-bold text-[#181C19]">Pembuat Aplikasi</h3>
            <div className="p-4 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] space-y-1.5 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-bold text-base text-[#181C19]">Reynaldi Julian</span>
                <span className="font-mono text-xs font-semibold text-[#525853] tabular-nums">
                  NIM 20260801047
                </span>
              </div>
              <a
                href="https://github.com/ReynaldiJulian05/PKM-GFT"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#1E6B3B] hover:underline break-all"
              >
                <span>https://github.com/ReynaldiJulian05/PKM-GFT</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </section>

          {/* 6. Official References */}
          <section className="space-y-2 pt-4 border-t border-[#DDD6C8]">
            <h3 className="font-serif text-lg font-bold text-[#181C19]">Rujukan Resmi</h3>
            <div className="space-y-1.5 text-sm">
              {[...CENTRAL_REFERENCES.tkpi2020, ...CENTRAL_REFERENCES.regulasi].map((ref, idx) => (
                <a
                  key={idx}
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block p-3 rounded-xl bg-[#F7F4EE] hover:bg-[#EFEAE0] transition"
                >
                  <div className="font-bold text-[#1E6B3B] inline-flex items-center gap-1.5">
                    <span>{ref.title}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <div className="text-xs text-[#525853] mt-0.5">{ref.desc}</div>
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
