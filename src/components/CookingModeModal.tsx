import React, { useEffect, useState } from 'react';
import {
  X,
  Volume2,
  Square,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Sun,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import type { ConsumerGroupId, Ingredient, Recipe, UnitDisplayMode } from '../types';
import { CONSUMER_PROFILES } from '../data/profiles';
import { formatIngredientAmount } from '../services/nutritionEngine';
import { useSpeechReader, useWakeLock } from '../hooks/useAppCapabilities';

interface CookingModeModalProps {
  open: boolean;
  recipe: Recipe;
  portions: number;
  consumerGroup: ConsumerGroupId;
  unitMode: UnitDisplayMode;
  ingredientMap: Map<string, Ingredient>;
  onClose: () => void;
}

interface ActiveTimer {
  id: string;
  label: string;
  initialSeconds: number;
  remainingSeconds: number;
  running: boolean;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function playKitchenChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.18;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 1200);
  } catch {
    // Audio playback blocked or unavailable; TTS/visual state still indicates completion.
  }
}

export const CookingModeModal: React.FC<CookingModeModalProps> = ({
  open,
  recipe,
  portions,
  consumerGroup,
  unitMode,
  ingredientMap,
  onClose,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [checkedIngs, setCheckedIngs] = useState<Record<string, boolean>>({});
  const [timers, setTimers] = useState<ActiveTimer[]>([]);
  const [customMinutes, setCustomMinutes] = useState('5');

  const { supported: ttsSupported, isSpeaking, speak, stop } = useSpeechReader();
  const { supported: wakeSupported, active: wakeActive, toggleWakeLock } = useWakeLock();

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
    setCheckedIngs({});
  }, [open, recipe.id]);

  // Tick running timers every second
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => {
      setTimers((prev) =>
        prev.map((t) => {
          if (!t.running) return t;
          if (t.remainingSeconds <= 1) {
            playKitchenChime();
            if (ttsSupported) speak(`Waktu untuk ${t.label} sudah selesai.`);
            return { ...t, remainingSeconds: 0, running: false };
          }
          return { ...t, remainingSeconds: t.remainingSeconds - 1 };
        })
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, speak, ttsSupported]);

  if (!open) return null;

  const profile = CONSUMER_PROFILES[consumerGroup] || CONSUMER_PROFILES.anak_4_9;
  const steps = recipe.steps.length > 0 ? recipe.steps : [{ title: 'Masak Matang', desc: 'Olah seluruh bahan hingga matang sempurna.' }];
  const currentStep = steps[Math.min(stepIdx, steps.length - 1)];

  const addTimer = (label: string, minutes: number) => {
    const secs = Math.max(10, Math.round(minutes * 60));
    setTimers((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        initialSeconds: secs,
        remainingSeconds: secs,
        running: true,
      },
    ]);
  };

  const handleSpeakStep = () => {
    if (isSpeaking) {
      stop();
    } else {
      speak(`Langkah ${stepIdx + 1}: ${currentStep.title}. ${currentStep.desc}`);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cooking-mode-title"
      className="fixed inset-0 z-50 bg-[#F7F4EE] flex flex-col"
    >
      {/* Top Bar */}
      <header className="px-4 sm:px-6 py-3.5 bg-white border-b border-[#DDD6C8] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[#1E6B3B]">MODE MEMASAK RAMAH DAPUR</div>
          <h2 id="cooking-mode-title" className="font-serif text-xl sm:text-2xl font-bold text-[#181C19] truncate">
            {recipe.name}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {wakeSupported && (
            <button
              type="button"
              onClick={toggleWakeLock}
              className={`min-h-[48px] px-3.5 rounded-xl border font-bold text-sm flex items-center gap-2 cursor-pointer ${
                wakeActive
                  ? 'bg-[#1E6B3B] text-white border-[#1E6B3B]'
                  : 'bg-[#F7F4EE] text-[#181C19] border-[#DDD6C8]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>{wakeActive ? 'Layar Tetap Nyala' : 'Jaga Layar Nyala'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              stop();
              onClose();
            }}
            className="min-h-[48px] px-4 rounded-xl bg-[#181C19] text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-5 h-5" />
            <span>Selesai</span>
          </button>
        </div>
      </header>

      {/* Main Split Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Step Reader Card */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-3xl border border-[#DDD6C8] p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-bold text-[#1E6B3B]">
                LANGKAH {stepIdx + 1} DARI {steps.length}
              </span>
              {currentStep.timerMin && (
                <button
                  type="button"
                  onClick={() => addTimer(currentStep.title, currentStep.timerMin!)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#FEF3C7] text-[#92400E] border border-[#B45309]/30 font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Timer className="w-4 h-4" />
                  <span>Mulai Timer {currentStep.timerMin} Menit</span>
                </button>
              )}
            </div>

            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#181C19] leading-snug">
              {currentStep.title}
            </h3>

            <p className="text-lg sm:text-xl text-[#181C19] leading-relaxed">
              {currentStep.desc}
            </p>

            {/* Voice Read-Aloud CTA */}
            {ttsSupported && (
              <button
                type="button"
                data-testid="read-aloud-step-btn"
                onClick={handleSpeakStep}
                className={`w-full min-h-[56px] px-5 rounded-2xl font-bold text-base flex items-center justify-center gap-2.5 transition cursor-pointer ${
                  isSpeaking
                    ? 'bg-[#B91C1C] text-white'
                    : 'bg-[#E5F3EA] text-[#1E6B3B] border border-[#1E6B3B]/35 hover:bg-[#D5EAD9]'
                }`}
              >
                {isSpeaking ? <Square className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                <span>{isSpeaking ? 'Hentikan Suara' : 'Bacakan Langkah Ini'}</span>
              </button>
            )}

            {/* Prev / Next Step Buttons */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => {
                  stop();
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
                className="min-h-[56px] rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] text-[#181C19] font-bold text-base flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={stepIdx >= steps.length - 1}
                onClick={() => {
                  stop();
                  setStepIdx((i) => Math.min(steps.length - 1, i + 1));
                }}
                className="min-h-[56px] rounded-2xl bg-[#1E6B3B] text-white font-bold text-base flex items-center justify-center gap-2 disabled:opacity-40 cursor-pointer"
              >
                <span>Langkah Berikut</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Multi-Timer Box */}
          <div className="bg-white rounded-3xl border border-[#DDD6C8] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-serif text-lg font-bold text-[#181C19] flex items-center gap-2">
                <Timer className="w-5 h-5 text-[#1E6B3B]" />
                <span>Multi-Timer Dapur</span>
              </h4>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  aria-label="Menit timer baru"
                  className="w-20 min-h-[44px] px-3 rounded-xl bg-[#F7F4EE] border border-[#DDD6C8] font-mono text-base font-bold text-center"
                />
                <span className="text-sm font-semibold text-[#525853]">mnt</span>
                <button
                  type="button"
                  data-testid="add-timer-btn"
                  onClick={() => addTimer(`Timer ${timers.length + 1}`, Number(customMinutes) || 5)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1E6B3B] text-white font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah</span>
                </button>
              </div>
            </div>

            {timers.length === 0 ? (
              <p className="text-sm text-[#525853]">
                Belum ada timer berjalan. Tekan <strong>Tambah</strong> atau tombol timer di atas langkah masak.
              </p>
            ) : (
              <div className="space-y-2.5">
                {timers.map((t) => (
                  <div
                    key={t.id}
                    className={`p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
                      t.remainingSeconds === 0
                        ? 'bg-[#FEE2E2] border-[#B91C1C]'
                        : 'bg-[#F7F4EE] border-[#DDD6C8]'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-[#181C19]">{t.label}</div>
                      <div className="font-mono text-2xl font-bold text-[#1E6B3B] tabular-nums">
                        {formatClock(t.remainingSeconds)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={t.running ? 'Jeda timer' : 'Mulai timer'}
                        onClick={() =>
                          setTimers((prev) =>
                            prev.map((x) => (x.id === t.id ? { ...x, running: !x.running } : x))
                          )
                        }
                        className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#DDD6C8] flex items-center justify-center cursor-pointer"
                      >
                        {t.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        aria-label="Ulang timer"
                        onClick={() =>
                          setTimers((prev) =>
                            prev.map((x) =>
                              x.id === t.id ? { ...x, remainingSeconds: x.initialSeconds, running: false } : x
                            )
                          )
                        }
                        className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#DDD6C8] flex items-center justify-center cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Hapus timer"
                        onClick={() => setTimers((prev) => prev.filter((x) => x.id !== t.id))}
                        className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-[#DDD6C8] text-[#B91C1C] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Ingredient Checklist */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-3xl border border-[#DDD6C8] p-5 space-y-3">
            <h4 className="font-serif text-lg font-bold text-[#181C19] flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-[#1E6B3B]" />
              <span>Checklist Bahan ({portions} {profile.unitNoun})</span>
            </h4>
            <div className="space-y-2">
              {recipe.ingredients.map((item) => {
                const ing = ingredientMap.get(item.id);
                const totalG = item.gramsPerPortion * profile.scale * portions;
                const checked = Boolean(checkedIngs[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCheckedIngs((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                    className={`w-full min-h-[52px] px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                      checked
                        ? 'bg-[#E5F3EA]/70 border-[#1E6B3B]/40 line-through text-[#525853]'
                        : 'bg-[#F7F4EE]/60 border-[#DDD6C8] text-[#181C19]'
                    }`}
                  >
                    <span className="font-semibold text-base">{ing?.name || item.id}</span>
                    <span className="font-mono text-base font-bold text-[#1E6B3B] shrink-0 tabular-nums">
                      {formatIngredientAmount(totalG, ing, unitMode)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
