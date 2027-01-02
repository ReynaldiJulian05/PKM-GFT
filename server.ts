import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  extractRecipeFromHtml,
  isBlockedHtmlResponse,
  validatePublicHttpUrl,
} from './server/recipeExtractor.ts';
import {
  invokeUniversalAi,
  isAllowedImageMime,
  parseJsonFromModelText,
  resolveAiConfig,
} from './server/aiProvider.ts';
import { searchFreeOnlineRecipes } from './server/freeRecipeSearch.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // 1. Health endpoint (mirrors Cloudflare Pages functions/api/health.js)
  app.get('/api/health', (_req, res) => {
    const activeAi = resolveAiConfig(process.env);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      service: 'nutri-lokal-cf-pages',
      version: '4.2',
      recipeOfficialProxyConfigured: true,
      geminiConfigured: Boolean(activeAi),
      aiConfigured: Boolean(activeAi),
      aiProvider: activeAi ? activeAi.label : null,
      timestamp: new Date().toISOString(),
    });
  });

  // 2. Official Recipe URL Fetcher (GET & POST /api/recipe-fetch with SSRF guard & 10s timeout)
  const handleRecipeFetch = async (rawUrl: unknown, res: express.Response) => {
    const checked = validatePublicHttpUrl(rawUrl);
    if (!checked.ok) {
      res.status(400).json({ ok: false, error: checked.reason });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(checked.url, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; NutriLokalBot/4.0; +https://nutri-lokal.pages.dev)',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'id-ID,id;q=0.9,en;q=0.7',
        },
      });
      clearTimeout(timer);

      const html = await response.text();
      if (isBlockedHtmlResponse(response.status, html)) {
        res.json({
          ok: false,
          blocked: true,
          status: response.status,
          host: checked.host,
          fallbackRecommended: 'gemini_search_or_screenshot',
          error:
            'Situs resep membatasi akses otomatis (misalnya Cookpad). Lanjutkan otomatis dengan pencarian pintar atau unggah screenshot resep.',
        });
        return;
      }

      if (!response.ok) {
        res.json({
          ok: false,
          blocked: false,
          status: response.status,
          fallbackRecommended: 'gemini_search_or_screenshot',
          error: `Halaman resep tidak dapat dibuka (status ${response.status}).`,
        });
        return;
      }

      const recipe = extractRecipeFromHtml(html, checked.url);
      if (!recipe || (recipe.ingredients.length === 0 && recipe.steps.length === 0)) {
        res.json({
          ok: false,
          blocked: false,
          partialTitle: recipe?.title || '',
          fallbackRecommended: 'gemini_search_or_screenshot',
          error: 'Data resep terstruktur belum ditemukan di tautan tersebut. Coba pencarian pintar atau unggah foto resep.',
        });
        return;
      }

      res.json({ ok: true, recipe });
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      res.json({
        ok: false,
        blocked: false,
        fallbackRecommended: 'gemini_search_or_screenshot',
        error: isTimeout
          ? 'Waktu muat halaman melebihi 10 detik. Coba pencarian pintar atau unggah foto resep.'
          : 'Gagal mengambil halaman resep dari jaringan.',
      });
    }
  };

  app.get('/api/recipe-fetch', (req, res) => {
    void handleRecipeFetch(req.query.url, res);
  });

  app.post('/api/recipe-fetch', (req, res) => {
    void handleRecipeFetch(req.body?.url, res);
  });

  // 2b. Zero-API-Key Free Automatic Online Recipe Search (mirrors Cloudflare Pages functions/api/recipe-search.js)
  const handleFreeRecipeSearch = async (rawQuery: unknown, res: express.Response) => {
    const query = String(rawQuery || '').trim();
    if (!query || query.length > 120) {
      res.status(400).json({
        ok: false,
        error: 'Masukkan nama makanan atau masakan (maks 120 karakter).',
        recipes: [],
        sources: [],
      });
      return;
    }
    const data = await searchFreeOnlineRecipes(query);
    res.setHeader('Cache-Control', 'no-store');
    res.json(data);
  };

  app.get('/api/recipe-search', (req, res) => {
    void handleFreeRecipeSearch(req.query.q || req.query.query, res);
  });

  app.post('/api/recipe-search', (req, res) => {
    void handleFreeRecipeSearch(req.body?.query || req.body?.q, res);
  });

  // 3. Unified /api/gemini endpoint (100% identical contract to Cloudflare Pages functions/api/gemini.js)
  app.post('/api/gemini', async (req, res) => {
    const action = String(req.body?.action || '').trim();
    if (action === 'search-recipes') {
      req.url = '/api/gemini/search-recipes';
      return void handleGeminiSearchRecipes(req, res);
    }
    if (action === 'extract-url') {
      return void handleGeminiExtractUrl(req, res);
    }
    if (action === 'ocr-recipe') {
      return void handleGeminiOcrRecipe(req, res);
    }
    if (action === 'ocr-label') {
      return void handleGeminiOcrLabel(req, res);
    }
    res.status(400).json({
      ok: false,
      error: 'Aksi AI tidak dikenali. Gunakan search-recipes, extract-url, ocr-recipe, atau ocr-label.',
    });
  });

  // 3a. Universal Multi-Provider AI: Search Indonesian recipes online
  const handleGeminiSearchRecipes = async (req: express.Request, res: express.Response) => {
    const config = resolveAiConfig(process.env);
    if (!config) {
      res.status(503).json({
        ok: false,
        error:
          'Layanan AI server belum dikonfigurasi (isi salah satu di server env: GEMINI_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, OPENROUTER_API_KEY, GROQ_API_KEY, atau AI_API_KEY + AI_BASE_URL). Anda tetap dapat memakai 12 resep lokal & fitur tempel resep offline.',
      });
      return;
    }

    const query = String(req.body?.query || '').trim();
    if (!query || query.length > 200) {
      res.status(400).json({ ok: false, error: 'Masukkan kata kunci masakan (maks 200 karakter).' });
      return;
    }

    try {
      const result = await invokeUniversalAi(config, {
        useSearch: true,
        systemInstruction:
          'Anda adalah asisten kuliner Indonesia dan ahli gizi. Berikan resep masakan Indonesia populer sesuai kata kunci pengguna. Kembalikan HANYA JSON valid dengan format: {"recipes":[{"title":"...","sourceName":"...","sourceUrl":"...","servings":4,"summary":"...","ingredients":["200 g ...","1 sdm ..."],"steps":["Langkah 1..."]}]}. Maksimal 3 resep yang bahan dan takarannya jelas dalam satuan Indonesia (g, ml, sdm, sdt, siung, butir). Jangan mengarang URL palsu.',
        prompt: `Carikan maksimal 3 resep masakan Indonesia yang jelas takaran bahannya untuk: "${query}". Kembalikan JSON saja.`,
      });

      const parsed = parseJsonFromModelText(result.text || '{}') as { recipes?: unknown[] };
      res.json({
        ok: true,
        provider: config.label,
        recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
        sources: result.sources,
      });
    } catch {
      res.status(500).json({
        ok: false,
        error: `Gagal mencari resep daring melalui ${config.label}. Coba kata kunci lain atau tempel teks/foto resep.`,
      });
    }
  };
  app.post('/api/gemini/search-recipes', (req, res) => void handleGeminiSearchRecipes(req, res));

  // 4. Universal Multi-Provider AI Fallback for Blocked URLs (e.g. Cookpad)
  const handleGeminiExtractUrl = async (req: express.Request, res: express.Response) => {
    const config = resolveAiConfig(process.env);
    if (!config) {
      res.status(503).json({
        ok: false,
        error: 'Layanan ekstraksi AI belum aktif di server. Gunakan tombol Unggah Screenshot / Foto Resep.',
      });
      return;
    }

    const checked = validatePublicHttpUrl(req.body?.url);
    if (!checked.ok) {
      res.status(400).json({ ok: false, error: checked.reason });
      return;
    }

    try {
      const result = await invokeUniversalAi(config, {
        useSearch: true,
        systemInstruction:
          'Anda membantu mengekstrak daftar bahan bertakaran dan langkah memasak dari tautan resep Indonesia. Kembalikan HANYA JSON valid: {"title":"...","servings":4,"ingredients":["..."],"steps":["..."],"note":"..."}.',
        prompt: `Bantu carikan resep yang sesuai dengan tautan ini: ${checked.url}. Kembalikan daftar bahan lengkap dengan takaran satuan Indonesia dan langkah memasaknya dalam JSON.`,
      });

      const recipe = parseJsonFromModelText(result.text || '{}');
      res.json({ ok: true, provider: config.label, recipe, sources: result.sources });
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Tidak dapat mengekstrak resep dari tautan ini secara otomatis. Silakan unggah screenshot atau foto resep.',
      });
    }
  };
  app.post('/api/gemini/extract-url', (req, res) => void handleGeminiExtractUrl(req, res));

  // 5. Universal Multi-Provider Vision OCR: Photo of Recipe Book / Screenshot
  const handleGeminiOcrRecipe = async (req: express.Request, res: express.Response) => {
    const config = resolveAiConfig(process.env);
    if (!config) {
      res.status(503).json({
        ok: false,
        error: 'Layanan pembaca foto AI belum aktif di server. Anda dapat mengetik atau menempel bahan secara manual.',
      });
      return;
    }

    const imageBase64 = String(req.body?.imageBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
    const mimeType = isAllowedImageMime(req.body?.mimeType || 'image/jpeg');
    if (!imageBase64 || imageBase64.length > 10_500_000 || !mimeType) {
      res.status(400).json({ ok: false, error: 'Unggah berkas foto/gambar resep yang valid (JPG/PNG/WebP).' });
      return;
    }

    try {
      const result = await invokeUniversalAi(config, {
        imageBase64,
        mimeType,
        systemInstruction:
          'Anda adalah pembaca OCR resep masakan Indonesia. Baca foto buku resep atau tangkapan layar Cookpad/aplikasi resep dengan sangat teliti. Kembalikan HANYA JSON valid: {"title":"...","servings":4,"ingredients":["200 g tepung tapioka","..."],"steps":["Langkah 1..."]}. Jangan mengarang bahan yang tidak ada di gambar.',
        prompt: 'Ekstrak judul resep, jumlah porsi, daftar bahan bertakaran, dan langkah memasak dari gambar ini ke dalam JSON.',
      });

      const recipe = parseJsonFromModelText(result.text || '{}');
      res.json({ ok: true, provider: config.label, recipe });
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Gagal membaca teks resep dari foto. Pastikan tulisan terlihat jelas dan terang.',
      });
    }
  };
  app.post('/api/gemini/ocr-recipe', (req, res) => void handleGeminiOcrRecipe(req, res));

  // 6. Universal Multi-Provider Vision OCR: Photo of Packaged Food Nutrition Label & BPOM Number
  const handleGeminiOcrLabel = async (req: express.Request, res: express.Response) => {
    const config = resolveAiConfig(process.env);
    if (!config) {
      res.status(503).json({
        ok: false,
        error: 'Layanan baca foto label kemasan AI belum aktif di server. Gunakan input manual atau Tempel Pintar CekBPOM.',
      });
      return;
    }

    const imageBase64 = String(req.body?.imageBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
    const mimeType = isAllowedImageMime(req.body?.mimeType || 'image/jpeg');
    if (!imageBase64 || imageBase64.length > 10_500_000 || !mimeType) {
      res.status(400).json({ ok: false, error: 'Unggah foto label Informasi Nilai Gizi yang valid (JPG/PNG/WebP).' });
      return;
    }

    try {
      const result = await invokeUniversalAi(config, {
        imageBase64,
        mimeType,
        systemInstruction:
          'Anda adalah pembaca OCR Informasi Nilai Gizi (ING) dan nomor izin edar BPOM RI (MD/ML/P-IRT) pada kemasan pangan Indonesia. PENTING: jika suatu zat gizi tidak tercantum pada foto label, isi null (BUKAN 0). Hanya isi 0 jika memang tertulis 0 pada kemasan. Jangan mengarang nomor BPOM. Kembalikan HANYA JSON valid: {"productName":"...","brand":"...","bpomNumber":null,"servingSizeG":null,"composition":"","nutrientsPerServing":{"energy":null,"fat":null,"satFat":null,"protein":null,"carbs":null,"fiber":null,"sugar":null,"sodium":null,"calcium":null,"iron":null}}.',
        prompt: 'Baca nama produk, merek, nomor BPOM RI (jika terlihat), takaran saji (gram/ml), daftar komposisi, dan nilai gizi per takaran saji dari foto kemasan ini.',
      });

      const labelData = parseJsonFromModelText(result.text || '{}');
      res.json({ ok: true, provider: config.label, labelData });
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Gagal membaca label gizi kemasan. Coba foto ulang lebih dekat dengan pencahayaan merata.',
      });
    }
  };
  app.post('/api/gemini/ocr-label', (req, res) => void handleGeminiOcrLabel(req, res));

  // 7. Serve Frontend (Vite middleware in dev, dist static in prod)
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nutri-Lokal v4.2 running on http://localhost:${PORT}`);
  });
}

void startServer();
