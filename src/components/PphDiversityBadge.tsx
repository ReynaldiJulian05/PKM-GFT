import React from 'react';
import { Compass, CheckCircle2, Sprout } from 'lucide-react';
import type { UiMode } from '../types';
import {
  NBM_2024_CITATION,
  NBM_NATIONAL_2024,
  PPH_GROUPS,
  PPH_GROUP_ORDER,
  type RecipePphEvaluation,
} from '../data/nbmPph2024';

interface PphDiversityBadgeProps {
  evaluation: RecipePphEvaluation;
}

export const PphDiversityBadge: React.FC<PphDiversityBadgeProps> = ({ evaluation }) => {
  const toneClass =
    evaluation.diversityLevel === 'sangat_beragam'
      ? 'text-[#1E6B3B]'
      : evaluation.diversityLevel === 'beragam'
        ? 'text-[#0F766E]'
        : 'text-[#B45309]';

  return (
    <span
      data-testid="pph-diversity-badge"
      className={`inline-flex items-center gap-1 text-xs font-bold ${toneClass}`}
    >
      <Sprout className="w-3.5 h-3.5 shrink-0" />
      <span>
        PPH {evaluation.scoredGroups.length}/8 kelompok
        {evaluation.helpsDeficitGroups.length > 0 ? ' · B2SA' : ''}
      </span>
    </span>
  );
};

interface NbmPphContextCardProps {
  uiMode: UiMode;
  evaluation: RecipePphEvaluation;
}

export const NbmPphContextCard: React.FC<NbmPphContextCardProps> = ({ uiMode, evaluation }) => {
  const isMudah = uiMode === 'mudah';
  const { province } = evaluation;
  const pphScoreFormatted = province.pphScore2023.toFixed(2).replace('.', ',');

  if (isMudah) {
    return (
      <section
        data-testid="nbm-pph-card"
        className="p-4 sm:p-5 rounded-2xl bg-[#E5F3EA]/65 border border-[#1E6B3B]/30 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 font-bold text-base text-[#181C19]">
            <Sprout className="w-5 h-5 text-[#1E6B3B] shrink-0" />
            <span>Keragaman Pangan Lokal (B2SA)</span>
          </div>
          <span className="font-mono text-xs font-extrabold text-[#1E6B3B]">
            {evaluation.scoredGroups.length} kelompok pangan · {evaluation.diversityLabel}
          </span>
        </div>

        <p className="text-sm sm:text-base text-[#181C19] leading-relaxed">
          {evaluation.parentFriendlySummary}
        </p>

        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {evaluation.scoredGroups.map((gid) => (
            <span
              key={gid}
              className="px-2.5 py-1 rounded-lg bg-white border border-[#1E6B3B]/25 text-xs font-bold text-[#181C19]"
            >
              ✓ {PPH_GROUPS[gid].shortName}
            </span>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="nbm-pph-card"
      className="p-5 rounded-2xl bg-[#F7F4EE] border border-[#DDD6C8] space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E6B3B]">
            <Compass className="w-4 h-4 shrink-0" />
            <span>Radar Pangan Lokal · Konteks NBM 2022–2024 &amp; PPH Provinsi</span>
          </div>
          <h3 className="font-serif text-lg sm:text-xl font-bold text-[#181C19] mt-0.5">
            {province.name} — Skor PPH {pphScoreFormatted}
          </h3>
          <p className="text-xs sm:text-sm text-[#525853] mt-0.5">{province.localHighlight}</p>
        </div>
        <div className="text-right bg-white rounded-xl border border-[#DDD6C8] px-3.5 py-2 shrink-0">
          <div className="text-[11px] font-bold text-[#525853]">Keragaman Resep</div>
          <div className="font-mono text-lg font-extrabold text-[#1E6B3B] tabular-nums">
            {evaluation.scoredGroups.length}/8 PPH
          </div>
          <div className="text-[11px] font-semibold text-[#525853]">{evaluation.diversityLabel}</div>
        </div>
      </div>

      {/* National NBM 2024 Headline Benchmarks */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="bg-white rounded-xl p-2.5 border border-[#DDD6C8]">
          <div className="text-[#525853] font-semibold">Energi NBM 2024</div>
          <div className="font-mono text-sm font-bold text-[#181C19] tabular-nums mt-0.5">
            {NBM_NATIONAL_2024.energyAvailabilityKcal.toLocaleString('id-ID')} kkal
          </div>
          <div className="text-[11px] text-[#525853]">Konsumsi: 2.052 kkal</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 border border-[#DDD6C8]">
          <div className="text-[#525853] font-semibold">Protein Hewani 2024</div>
          <div className="font-mono text-sm font-bold text-[#B91C1C] tabular-nums mt-0.5">
            23,39 g (-12,43%)
          </div>
          <div className="text-[11px] text-[#525853]">Total protein: 74,61 g</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 border border-[#DDD6C8]">
          <div className="text-[#525853] font-semibold">PPH Ketersediaan</div>
          <div className="font-mono text-sm font-bold text-[#1E6B3B] tabular-nums mt-0.5">
            95,06 / 100
          </div>
          <div className="text-[11px] text-[#525853]">PPH Konsumsi: 93,50</div>
        </div>
        <div className="bg-white rounded-xl p-2.5 border border-[#DDD6C8]">
          <div className="text-[#525853] font-semibold">Defisit Ketersediaan</div>
          <div className="font-mono text-sm font-bold text-[#B45309] tabular-nums mt-0.5">
            Hewani 19,06/24
          </div>
          <div className="text-[11px] text-[#525853]">Umbi kons. 1,10/2,5</div>
        </div>
      </div>

      {/* 9-Group PPH Matrix for Active Recipe */}
      <div className="space-y-1.5">
        <div className="text-xs font-bold text-[#181C19]">
          Pemetaan Bahan Resep ke 9 Kelompok Pangan PPH (NBM 2024):
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          {PPH_GROUP_ORDER.map((gid) => {
            const meta = PPH_GROUPS[gid];
            const present = evaluation.presentGroups.includes(gid);
            const isDeficitPriority = province.priorityDeficitGroups.includes(gid);
            return (
              <div
                key={gid}
                className={`p-2.5 rounded-xl border flex items-start justify-between gap-2 ${
                  present
                    ? 'bg-[#E5F3EA]/70 border-[#1E6B3B]/40'
                    : 'bg-white border-[#DDD6C8]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#181C19] flex items-center gap-1">
                    {present && <CheckCircle2 className="w-3.5 h-3.5 text-[#1E6B3B] shrink-0" />}
                    <span className="truncate">{meta.shortName}</span>
                  </div>
                  <div className="font-mono text-[11px] text-[#525853] tabular-nums mt-0.5">
                    {meta.idealScore > 0
                      ? `Tersedia ${meta.availability2024.toFixed(1).replace('.', ',')} / Ideal ${meta.idealScore.toFixed(1).replace('.', ',')}`
                      : 'Bobot skor PPH: 0'}
                  </div>
                </div>
                {isDeficitPriority && (
                  <span className="text-[10px] font-extrabold text-[#B45309] shrink-0">
                    Prioritas
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-[#525853] border-t border-[#DDD6C8] pt-2">
        <strong>Rujukan Resmi:</strong> {NBM_2024_CITATION.title} — {NBM_2024_CITATION.publisher}.{' '}
        {NBM_2024_CITATION.note}
      </p>
    </section>
  );
};
