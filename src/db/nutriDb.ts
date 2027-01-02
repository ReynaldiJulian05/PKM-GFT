import type { AppSettings, BatchPlanItem, HppSettings, Ingredient, PackagingLabelMeta, Recipe } from '../types';

const DB_NAME = 'nutri_lokal_v4';
const DB_VERSION = 1;

const STORES = {
  customIngredients: 'customIngredients',
  customRecipes: 'customRecipes',
  kv: 'kv',
} as const;

export interface NutriBackupPayload {
  schemaVersion: '4.0.0' | '4.2.0';
  exportedAt: string;
  customIngredients: Ingredient[];
  customRecipes: Recipe[];
  batchPlan: BatchPlanItem[];
  priceOverrides: Record<string, number>;
  packagingMetaMap?: Record<string, PackagingLabelMeta>;
  hppSettings?: HppSettings;
  settings?: Partial<AppSettings>;
}

const memoryFallback = {
  customIngredients: new Map<string, Ingredient>(),
  customRecipes: new Map<string, Recipe>(),
  kv: new Map<string, unknown>(),
};

function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.customIngredients)) {
        db.createObjectStore(STORES.customIngredients, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.customRecipes)) {
        db.createObjectStore(STORES.customRecipes, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.kv)) {
        db.createObjectStore(STORES.kv);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll<T>(storeName: 'customIngredients' | 'customRecipes'): Promise<T[]> {
  if (!hasIndexedDB()) {
    const store = memoryFallback[storeName] as unknown as Map<string, T>;
    return Array.from(store.values());
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result || []) as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T extends { id: string }>(
  storeName: 'customIngredients' | 'customRecipes',
  item: T
): Promise<void> {
  if (!hasIndexedDB()) {
    const store = memoryFallback[storeName] as unknown as Map<string, T>;
    store.set(item.id, item);
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbPutMany<T extends { id: string }>(
  storeName: 'customIngredients' | 'customRecipes',
  items: T[]
): Promise<void> {
  if (!hasIndexedDB()) {
    const store = memoryFallback[storeName] as unknown as Map<string, T>;
    for (const item of items) {
      store.set(item.id, item);
    }
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const item of items) store.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: 'customIngredients' | 'customRecipes', id: string): Promise<void> {
  if (!hasIndexedDB()) {
    memoryFallback[storeName].delete(id);
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function kvGet<T>(key: string, fallback: T): Promise<T> {
  if (!hasIndexedDB()) {
    return memoryFallback.kv.has(key) ? (memoryFallback.kv.get(key) as T) : fallback;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.kv, 'readonly');
    const req = tx.objectStore(STORES.kv).get(key);
    req.onsuccess = () => resolve(req.result !== undefined ? (req.result as T) : fallback);
    req.onerror = () => reject(req.error);
  });
}

async function kvSet<T>(key: string, value: T): Promise<void> {
  if (!hasIndexedDB()) {
    memoryFallback.kv.set(key, value);
    return;
  }
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.kv, 'readwrite');
    tx.objectStore(STORES.kv).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const nutriDb = {
  getCustomIngredients: () => idbGetAll<Ingredient>('customIngredients'),
  saveCustomIngredient: (item: Ingredient) => idbPut('customIngredients', { ...item, isCustom: true }),
  saveCustomIngredientsBulk: (items: Ingredient[]) =>
    idbPutMany(
      'customIngredients',
      items.map((x) => ({ ...x, isCustom: true }))
    ),
  deleteCustomIngredient: (id: string) => idbDelete('customIngredients', id),

  getCustomRecipes: () => idbGetAll<Recipe>('customRecipes'),
  saveCustomRecipe: (recipe: Recipe) => idbPut('customRecipes', { ...recipe, isCustom: true }),
  deleteCustomRecipe: (id: string) => idbDelete('customRecipes', id),

  getSettings: () => kvGet<Partial<AppSettings>>('settings', {}),
  saveSettings: (settings: AppSettings) => kvSet('settings', settings),

  getBatchPlan: () => kvGet<BatchPlanItem[]>('batchPlan', []),
  saveBatchPlan: (plan: BatchPlanItem[]) => kvSet('batchPlan', plan),

  getPriceOverrides: () => kvGet<Record<string, number>>('priceOverrides', {}),
  savePriceOverrides: (prices: Record<string, number>) => kvSet('priceOverrides', prices),

  getHppSettings: (fallback: HppSettings) => kvGet<HppSettings>('hppSettings', fallback),
  saveHppSettings: (hpp: HppSettings) => kvSet('hppSettings', hpp),

  getCheckedShopping: () => kvGet<Record<string, boolean>>('checkedShopping', {}),
  saveCheckedShopping: (checked: Record<string, boolean>) => kvSet('checkedShopping', checked),

  getPackagingMetaMap: () => kvGet<Record<string, PackagingLabelMeta>>('packagingMetaMap', {}),
  savePackagingMetaMap: (map: Record<string, PackagingLabelMeta>) => kvSet('packagingMetaMap', map),

  async exportBackup(currentState: {
    settings: AppSettings;
    hppSettings: HppSettings;
    batchPlan: BatchPlanItem[];
    priceOverrides: Record<string, number>;
    packagingMetaMap?: Record<string, PackagingLabelMeta>;
  }): Promise<NutriBackupPayload> {
    const [customIngredients, customRecipes] = await Promise.all([
      this.getCustomIngredients(),
      this.getCustomRecipes(),
    ]);
    return {
      schemaVersion: '4.2.0',
      exportedAt: new Date().toISOString(),
      customIngredients,
      customRecipes,
      batchPlan: currentState.batchPlan,
      priceOverrides: currentState.priceOverrides,
      packagingMetaMap: currentState.packagingMetaMap || {},
      hppSettings: currentState.hppSettings,
      settings: currentState.settings,
    };
  },

  async importBackup(payload: Partial<NutriBackupPayload>): Promise<{
    ingredientsImported: number;
    recipesImported: number;
  }> {
    const ings = Array.isArray(payload.customIngredients) ? payload.customIngredients : [];
    const recs = Array.isArray(payload.customRecipes) ? payload.customRecipes : [];
    if (ings.length > 0) await this.saveCustomIngredientsBulk(ings);
    if (recs.length > 0) await idbPutMany('customRecipes', recs.map((r) => ({ ...r, isCustom: true })));
    if (Array.isArray(payload.batchPlan)) await this.saveBatchPlan(payload.batchPlan);
    if (payload.priceOverrides && typeof payload.priceOverrides === 'object') {
      await this.savePriceOverrides(payload.priceOverrides);
    }
    if (payload.packagingMetaMap && typeof payload.packagingMetaMap === 'object') {
      await this.savePackagingMetaMap(payload.packagingMetaMap);
    }
    if (payload.hppSettings && typeof payload.hppSettings === 'object') {
      await this.saveHppSettings(payload.hppSettings);
    }
    if (payload.settings && typeof payload.settings === 'object') {
      await kvSet('settings', payload.settings);
    }
    return { ingredientsImported: ings.length, recipesImported: recs.length };
  },
};
