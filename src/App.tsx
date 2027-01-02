import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import type {
  AppSettings,
  BatchPlanItem,
  HppSettings,
  Ingredient,
  MainTab,
  PackagingLabelMeta,
  Recipe,
} from './types';
import { CURATED_INGREDIENTS } from './data/ingredients';
import { CURATED_RECIPES } from './data/recipes';
import { nutriDb, type NutriBackupPayload } from './db/nutriDb';
import { checkBackendHealth, type BackendHealthStatus } from './services/externalApis';
import {
  useOnlineStatus,
  usePWAInstall,
  useServiceWorkerUpdate,
} from './hooks/useAppCapabilities';
import { AppShell } from './components/AppShell';
import { ResepView } from './components/ResepView';

// Code-split heavy views and modals so initial load on parents' phones is ultra-fast
const BelanjaView = lazy(() =>
  import('./components/BelanjaView').then((m) => ({ default: m.BelanjaView }))
);
const BahanView = lazy(() =>
  import('./components/BahanView').then((m) => ({ default: m.BahanView }))
);
const GiziView = lazy(() =>
  import('./components/GiziView').then((m) => ({ default: m.GiziView }))
);
const RecipeImportModal = lazy(() =>
  import('./components/RecipeImportModal').then((m) => ({ default: m.RecipeImportModal }))
);
const CookingModeModal = lazy(() =>
  import('./components/CookingModeModal').then((m) => ({ default: m.CookingModeModal }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);

const DEFAULT_SETTINGS: AppSettings = {
  uiMode: 'mudah',
  fontScale: 'normal',
  halalFilterEnabled: true,
  usdaApiKey: 'DEMO_KEY',
  consumerGroup: 'anak_4_9',
  unitMode: 'metric',
  weightMode: 'market_gross',
  portions: 4,
  activeRecipeId: CURATED_RECIPES[0].id,
  selectedProvinceId: 'nasional',
};

const DEFAULT_HPP: HppSettings = {
  packagingPerUnit: 600,
  energyAndGasPerBatch: 15000,
  laborPerBatch: 40000,
  overheadPercent: 10,
  targetMarginPercent: 30,
  useCoopDiscount: false,
};

function ViewLoadingFallback() {
  return (
    <div
      role="status"
      className="bg-white rounded-3xl border border-[#DDD6C8] p-8 text-center text-base font-semibold text-[#525853]"
    >
      Memuat tampilan...
    </div>
  );
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeTab, setActiveTab] = useState<MainTab>('resep');
  const [customIngredients, setCustomIngredients] = useState<Ingredient[]>([]);
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [batchPlan, setBatchPlan] = useState<BatchPlanItem[]>([]);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const [hppSettings, setHppSettings] = useState<HppSettings>(DEFAULT_HPP);
  const [checkedShopping, setCheckedShopping] = useState<Record<string, boolean>>({});
  const [packagingMetaMap, setPackagingMetaMap] = useState<Record<string, PackagingLabelMeta>>({});
  const [hydrated, setHydrated] = useState(false);

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [sharedUrl, setSharedUrl] = useState('');
  const [sharedText, setSharedText] = useState('');
  const [cookingModalOpen, setCookingModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus>({
    ok: false,
    service: 'checking',
    recipeOfficialProxyConfigured: false,
  });

  const isOnline = useOnlineStatus();
  const { updateAvailable, applyUpdate } = useServiceWorkerUpdate();
  const { canNativeInstall, isInstalled, isIOS, triggerInstall } = usePWAInstall();

  // Hydrate IndexedDB on boot + probe /api/health silently (3s timeout) + handle Web Share Target
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [
          savedSettings,
          savedIngs,
          savedRecs,
          savedBatch,
          savedPrices,
          savedHpp,
          savedChecked,
          savedPackaging,
        ] = await Promise.all([
          nutriDb.getSettings(),
          nutriDb.getCustomIngredients(),
          nutriDb.getCustomRecipes(),
          nutriDb.getBatchPlan(),
          nutriDb.getPriceOverrides(),
          nutriDb.getHppSettings(DEFAULT_HPP),
          nutriDb.getCheckedShopping(),
          nutriDb.getPackagingMetaMap(),
        ]);

        if (!active) return;
        setSettings((prev) => ({ ...prev, ...savedSettings }));
        setCustomIngredients(savedIngs);
        setCustomRecipes(savedRecs);
        setBatchPlan(savedBatch);
        setPriceOverrides(savedPrices);
        setHppSettings(savedHpp);
        setCheckedShopping(savedChecked);
        setPackagingMetaMap(savedPackaging);
      } finally {
        if (active) setHydrated(true);
      }
    })();

    // Silent /api/health probe
    void checkBackendHealth().then((status) => {
      if (active) setBackendHealth(status);
    });

    // Handle Web Share Target params (?url=... or ?text=... containing URL)
    const params = new URLSearchParams(window.location.search);
    const paramUrl = params.get('url') || '';
    const paramText = params.get('text') || '';
    const extractedFromText = paramText.match(/https?:\/\/[^\s]+/i)?.[0] || '';
    if (paramUrl || extractedFromText) {
      setSharedUrl(paramUrl || extractedFromText);
      setImportModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (paramText.trim().length > 15) {
      setSharedText(paramText);
      setImportModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }

    return () => {
      active = false;
    };
  }, []);

  // Apply WCAG root font scale preset
  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', settings.fontScale);
  }, [settings.fontScale]);

  // Persist settings to IndexedDB after initial hydration
  useEffect(() => {
    if (!hydrated) return;
    void nutriDb.saveSettings(settings);
  }, [settings, hydrated]);

  const allIngredients = useMemo(() => {
    const byId = new Map<string, Ingredient>();
    for (const ing of CURATED_INGREDIENTS) byId.set(ing.id, ing);
    for (const ing of customIngredients) byId.set(ing.id, ing);
    return Array.from(byId.values());
  }, [customIngredients]);

  const ingredientMap = useMemo(
    () => new Map(allIngredients.map((i) => [i.id, i])),
    [allIngredients]
  );

  const allRecipes = useMemo(() => {
    return [...customRecipes, ...CURATED_RECIPES.filter((r) => !customRecipes.some((c) => c.id === r.id))];
  }, [customRecipes]);

  const activeRecipe = useMemo(
    () => allRecipes.find((r) => r.id === settings.activeRecipeId) || allRecipes[0],
    [allRecipes, settings.activeRecipeId]
  );

  const updateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleSaveCustomRecipe = (recipe: Recipe) => {
    const normalized = { ...recipe, isCustom: true };
    setCustomRecipes((prev) => [normalized, ...prev.filter((r) => r.id !== normalized.id)]);
    void nutriDb.saveCustomRecipe(normalized);
  };

  const handleDeleteCustomRecipe = (id: string) => {
    setCustomRecipes((prev) => prev.filter((r) => r.id !== id));
    void nutriDb.deleteCustomRecipe(id);
    if (settings.activeRecipeId === id) {
      updateSettings({ activeRecipeId: CURATED_RECIPES[0].id });
    }
  };

  const handleSaveCustomIngredient = (ing: Ingredient) => {
    const normalized = { ...ing, isCustom: true };
    setCustomIngredients((prev) => [normalized, ...prev.filter((i) => i.id !== normalized.id)]);
    void nutriDb.saveCustomIngredient(normalized);
  };

  const handleBulkImportIngredients = (ings: Ingredient[]) => {
    setCustomIngredients((prev) => {
      const map = new Map(prev.map((i) => [i.id, i]));
      for (const item of ings) map.set(item.id, { ...item, isCustom: true });
      return Array.from(map.values());
    });
    void nutriDb.saveCustomIngredientsBulk(ings);
  };

  const handleUpdateBatchPlan = (plan: BatchPlanItem[]) => {
    setBatchPlan(plan);
    void nutriDb.saveBatchPlan(plan);
  };

  const handleAddToBatchPlan = (recipeId: string, portions: number) => {
    const next = [...batchPlan];
    const idx = next.findIndex((b) => b.recipeId === recipeId && b.consumerGroup === settings.consumerGroup);
    if (idx >= 0) next[idx] = { ...next[idx], portions: next[idx].portions + portions };
    else next.push({ recipeId, portions, consumerGroup: settings.consumerGroup });
    handleUpdateBatchPlan(next);
  };

  const handleUpdatePriceOverride = (ingredientId: string, pricePerKg: number) => {
    const next = { ...priceOverrides, [ingredientId]: pricePerKg };
    setPriceOverrides(next);
    void nutriDb.savePriceOverrides(next);
  };

  const handleUpdateHpp = (next: HppSettings) => {
    setHppSettings(next);
    void nutriDb.saveHppSettings(next);
  };

  const handleToggleCheckedShopping = (ingredientId: string) => {
    const next = { ...checkedShopping, [ingredientId]: !checkedShopping[ingredientId] };
    setCheckedShopping(next);
    void nutriDb.saveCheckedShopping(next);
  };

  const handleClearCheckedShopping = () => {
    setCheckedShopping({});
    void nutriDb.saveCheckedShopping({});
  };

  const handleUpdatePackagingMeta = (recipeId: string, next: PackagingLabelMeta) => {
    setPackagingMetaMap((prev) => {
      const updated = { ...prev, [recipeId]: next };
      void nutriDb.savePackagingMetaMap(updated);
      return updated;
    });
  };

  const handleExportBackup = async () => {
    const payload = await nutriDb.exportBackup({
      settings,
      hppSettings,
      batchPlan,
      priceOverrides,
      packagingMetaMap,
    });
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nutri-lokal-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File): Promise<string> => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<NutriBackupPayload>;
      const res = await nutriDb.importBackup(parsed);
      const [ings, recs, plan, prices, hpp, pkgMap] = await Promise.all([
        nutriDb.getCustomIngredients(),
        nutriDb.getCustomRecipes(),
        nutriDb.getBatchPlan(),
        nutriDb.getPriceOverrides(),
        nutriDb.getHppSettings(DEFAULT_HPP),
        nutriDb.getPackagingMetaMap(),
      ]);
      setCustomIngredients(ings);
      setCustomRecipes(recs);
      setBatchPlan(plan);
      setPriceOverrides(prices);
      setHppSettings(hpp);
      setPackagingMetaMap(pkgMap);
      if (parsed.settings) setSettings((prev) => ({ ...prev, ...parsed.settings }));
      return `Berhasil memulihkan ${res.recipesImported} resep & ${res.ingredientsImported} bahan kustom.`;
    } catch {
      return 'Berkas cadangan JSON tidak valid.';
    }
  };

  return (
    <>
      <AppShell
        uiMode={settings.uiMode}
        onChangeUiMode={(uiMode) => updateSettings({ uiMode })}
        fontScale={settings.fontScale}
        onChangeFontScale={(fontScale) => updateSettings({ fontScale })}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        consumerGroup={settings.consumerGroup}
        onChangeConsumerGroup={(consumerGroup) => updateSettings({ consumerGroup })}
        selectedProvinceId={settings.selectedProvinceId}
        onChangeProvinceId={(selectedProvinceId) => updateSettings({ selectedProvinceId })}
        isOnline={isOnline}
        swUpdateAvailable={updateAvailable}
        onApplySwUpdate={applyUpdate}
        canInstallPwa={canNativeInstall}
        isPwaInstalled={isInstalled}
        isIOS={isIOS}
        onInstallPwa={triggerInstall}
        onOpenSettings={() => setSettingsModalOpen(true)}
        onOpenImportModal={() => {
          setSharedUrl('');
          setSharedText('');
          setImportModalOpen(true);
        }}
        recipeCount={allRecipes.length}
        ingredientCount={allIngredients.length}
        batchCount={batchPlan.length}
      >
        {activeTab === 'resep' && (
          <ResepView
            uiMode={settings.uiMode}
            recipes={allRecipes}
            activeRecipe={activeRecipe}
            onSelectRecipe={(activeRecipeId) => updateSettings({ activeRecipeId })}
            onSaveCustomRecipe={handleSaveCustomRecipe}
            onDeleteCustomRecipe={handleDeleteCustomRecipe}
            ingredients={allIngredients}
            ingredientMap={ingredientMap}
            consumerGroup={settings.consumerGroup}
            selectedProvinceId={settings.selectedProvinceId}
            portions={settings.portions}
            onChangePortions={(portions) => updateSettings({ portions })}
            unitMode={settings.unitMode}
            onChangeUnitMode={(unitMode) => updateSettings({ unitMode })}
            halalFilterEnabled={settings.halalFilterEnabled}
            onOpenImportModal={() => {
              setSharedUrl('');
              setSharedText('');
              setImportModalOpen(true);
            }}
            onOpenCookingMode={() => setCookingModalOpen(true)}
            onAddToBatchPlan={handleAddToBatchPlan}
            onGoToTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'belanja' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <BelanjaView
              uiMode={settings.uiMode}
              activeRecipe={activeRecipe}
              recipes={allRecipes}
              portions={settings.portions}
              consumerGroup={settings.consumerGroup}
              unitMode={settings.unitMode}
              onChangeUnitMode={(unitMode) => updateSettings({ unitMode })}
              weightMode={settings.weightMode}
              onChangeWeightMode={(weightMode) => updateSettings({ weightMode })}
              ingredientMap={ingredientMap}
              batchPlan={batchPlan}
              onUpdateBatchPlan={handleUpdateBatchPlan}
              priceOverrides={priceOverrides}
              onUpdatePriceOverride={handleUpdatePriceOverride}
              hppSettings={hppSettings}
              onUpdateHppSettings={handleUpdateHpp}
              checkedShopping={checkedShopping}
              onToggleChecked={handleToggleCheckedShopping}
              onClearChecked={handleClearCheckedShopping}
            />
          </Suspense>
        )}

        {activeTab === 'bahan' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <BahanView
              uiMode={settings.uiMode}
              ingredients={allIngredients}
              usdaApiKey={settings.usdaApiKey}
              onSaveCustomIngredient={handleSaveCustomIngredient}
              onBulkImportIngredients={handleBulkImportIngredients}
            />
          </Suspense>
        )}

        {activeTab === 'gizi' && (
          <Suspense fallback={<ViewLoadingFallback />}>
            <GiziView
              uiMode={settings.uiMode}
              activeRecipe={activeRecipe}
              ingredientMap={ingredientMap}
              consumerGroup={settings.consumerGroup}
              onChangeConsumerGroup={(consumerGroup) => updateSettings({ consumerGroup })}
              halalFilterEnabled={settings.halalFilterEnabled}
              packagingMeta={packagingMetaMap[activeRecipe.id]}
              onUpdatePackagingMeta={handleUpdatePackagingMeta}
            />
          </Suspense>
        )}
      </AppShell>

      {importModalOpen && (
        <Suspense fallback={null}>
          <RecipeImportModal
            open={importModalOpen}
            initialSharedUrl={sharedUrl}
            initialSharedText={sharedText}
            ingredients={allIngredients}
            onClose={() => setImportModalOpen(false)}
            onImportRecipe={(recipe) => {
              handleSaveCustomRecipe(recipe);
              updateSettings({ activeRecipeId: recipe.id, portions: recipe.defaultPortions });
              setActiveTab('resep');
            }}
          />
        </Suspense>
      )}

      {cookingModalOpen && (
        <Suspense fallback={null}>
          <CookingModeModal
            open={cookingModalOpen}
            recipe={activeRecipe}
            portions={settings.portions}
            consumerGroup={settings.consumerGroup}
            unitMode={settings.unitMode}
            ingredientMap={ingredientMap}
            onClose={() => setCookingModalOpen(false)}
          />
        </Suspense>
      )}

      {settingsModalOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            open={settingsModalOpen}
            settings={settings}
            onUpdateSettings={updateSettings}
            backendHealth={backendHealth}
            ingredients={allIngredients}
            recipes={allRecipes}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onClose={() => setSettingsModalOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}
