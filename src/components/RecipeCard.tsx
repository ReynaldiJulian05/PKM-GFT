import React from 'react';
import type { Recipe } from '../types';
import { COOKING_METHODS } from '../data/profiles';
import type { RecipePphEvaluation } from '../data/nbmPph2024';
import { PphDiversityBadge } from './PphDiversityBadge';

interface RecipeCardProps {
  recipe: Recipe;
  selected: boolean;
  kcal: number;
  proteinFormatted: string;
  pphEvaluation: RecipePphEvaluation;
  onSelect: (id: string) => void;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  selected,
  kcal,
  proteinFormatted,
  pphEvaluation,
  onSelect,
}) => {
  return (
    <button
      type="button"
      data-testid={`recipe-card-${recipe.id}`}
      onClick={() => onSelect(recipe.id)}
      className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer ${
        selected
          ? 'bg-[#E5F3EA] border-[#1E6B3B] ring-1 ring-[#1E6B3B]'
          : 'bg-white border-[#DDD6C8] hover:border-[#1E6B3B]/60'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-bold text-base sm:text-lg text-[#181C19] leading-snug">
          {recipe.name}
        </h3>
        {recipe.isCustom && (
          <span className="text-xs font-bold text-[#1E6B3B] shrink-0">Kustom</span>
        )}
      </div>
      <p className="text-sm text-[#525853] mt-1">
        {recipe.regionTag ? `${recipe.regionTag} · ` : ''}
        {COOKING_METHODS[recipe.cookingMethod]?.label} · {recipe.prepTimeMin + recipe.cookTimeMin} mnt
      </p>
      <div className="mt-2.5 pt-2.5 border-t border-[#DDD6C8]/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4 text-sm font-mono font-semibold text-[#181C19] tabular-nums">
          <span>{kcal} kkal</span>
          <span className="text-[#1E6B3B]">Protein {proteinFormatted} g</span>
        </div>
        <PphDiversityBadge evaluation={pphEvaluation} />
      </div>
    </button>
  );
};
