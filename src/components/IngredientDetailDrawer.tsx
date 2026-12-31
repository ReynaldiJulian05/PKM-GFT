import React from 'react';
import { X } from 'lucide-react';
import type { Ingredient } from '../types';
import { SOURCE_TIERS } from '../data/safetyGuard';
import { NUTRIENT_META } from '../data/profiles';
import { PPH_GROUPS, mapIngredientToPphGroup } from '../data/nbmPph2024';
import {
  computeVitaminARae,
  formatBPOMVal,
  isValidTkpiCode,
} from '../services/nutritionEngine';

interface IngredientDetailDrawerProps {
  ingredient: Ingredient | null;
  onClose: () => void;
}

export const IngredientDetailDrawer: React.FC<IngredientDetailDrawerProps> = ({
  ingredient,
  onClose,
}) => {
  if (!ingredient) return null;

  const pphGroup = PPH_GROUPS[mapIngredientToPphGroup(ingredient)];
  const derivedRae = computeVitaminARae({
    retinolMcg: ingredient.nutrientsPer100g.retinolMcg,
    betaCaroteneMcg: ingredient.nutrientsPer100g.betaCaroteneMcg,
    totalCaroteneMcg: ingredient.nutrientsPer100g.totalCaroteneMcg,
  });
  const codeFormatNote = ingredient.tkpiCode
    ? isValidTkpiCode(ingredient.tkpiCode)
      ? ingredient.tkpiCode.length === 6
        ? 'Format 4-digit panganku.org'
        : 'Format 3-digit TKPI 2020'
      : 'Kode non-standar'
    : null;

  return (
    <div
      data-testid="ingredient-detail-drawer"
      className="p-5 rounded-2xl bg-[#F7F4EE] border border-[#1E6B3B]/45 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="text-[#1E6B3B]">{SOURCE_TIERS[ingredient.sourceTier]?.short}</span>
            <span className="text-[#525853]">·</span>
            <span className="text-[#181C19]">Kelompok PPH: {pphGroup.name}</span>
          </div>
          <h3 className="font-serif text-xl font-bold text-[#181C19]">{ingredient.name}</h3>
          <p className="text-xs text-[#525853]">
            {ingredient.latinName && `${ingredient.latinName} · `}
            BDD {ingredient.bddPercent}% ·{' '}
            {ingredient.tkpiCode
              ? `TKPI ${ingredient.tkpiCode} (${codeFormatNote})`
              : ingredient.tkpiSource}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup detail bahan"
          className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-white border border-[#DDD6C8] text-sm font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
        >
          <X className="w-4 h-4" />
          <span>Tutup</span>
        </button>
      </div>

      {ingredient.ralatNote && (
        <div className="p-3 rounded-xl bg-[#FEF3C7] text-[#78350F] text-xs font-semibold">
          Catatan TKPI / Ralat: {ingredient.ralatNote}
        </div>
      )}

      {/* Vitamin A RAE Official TKPI Breakdown */}
      {(ingredient.nutrientsPer100g.retinolMcg !== null &&
        ingredient.nutrientsPer100g.retinolMcg !== undefined) ||
      (ingredient.nutrientsPer100g.betaCaroteneMcg !== null &&
        ingredient.nutrientsPer100g.betaCaroteneMcg !== undefined) ? (
        <div className="p-3 rounded-xl bg-white border border-[#DDD6C8] text-xs space-y-1">
          <div className="font-bold text-[#181C19]">
            Rincian Vitamin A Resmi TKPI (Retinol vs Beta-Karoten Nabati):
          </div>
          <div className="font-mono text-[#525853] tabular-nums flex flex-wrap gap-x-4 gap-y-1">
            <span>Retinol Hewani: {ingredient.nutrientsPer100g.retinolMcg ?? 't.d.'} mcg</span>
            <span>Beta-Karoten: {ingredient.nutrientsPer100g.betaCaroteneMcg ?? 't.d.'} mcg</span>
            <span className="font-bold text-[#1E6B3B]">
              Total Vit A (RAE): {derivedRae !== null ? `${derivedRae} mcg RAE` : 't.d.*'}
            </span>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono tabular-nums">
        {(
          [
            'energy',
            'protein',
            'fat',
            'carbs',
            'fiber',
            'sugar',
            'sodium',
            'calcium',
            'iron',
            'zinc',
            'vitA',
            'vitC',
          ] as const
        ).map((k) => (
          <div key={k} className="bg-white rounded-xl p-2.5 border border-[#DDD6C8]">
            <div className="text-[#525853] font-sans font-semibold">{NUTRIENT_META[k]?.label || k}</div>
            <div className="text-sm font-bold text-[#181C19] mt-0.5">
              {formatBPOMVal(ingredient.nutrientsPer100g[k] ?? null, k)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
