import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  extractRecipeFromHtml,
  isBlockedHtmlResponse,
  validatePublicHttpUrl,
} from './server/recipeExtractor.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractGroundingSources(interaction: { steps?: unknown[] }): Array<{ url: string; title?: string }> {
  const sources: Array<{ url: string; title?: string }> = [];
  const seen = new Set<string>();
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  for (const step of steps) {
    const s = step as {
      type?: string;
      content?: Array<{ type?: string; annotations?: Array<{ type?: string; url?: string; title?: string }> }>;
    };
    if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
              seen.add(ann.url);
              sources.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }
  return sources;
}

function parseJsonFromModelText(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Respons AI tidak berupa JSON valid.');
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // 1. Health endpoint (mirrors Cloudflare Pages functions/api/health.js)
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      service: 'nutri-lokal-cf-pages',
      version: '4.1',
      recipeOfficialProxyConfigured: true,
      geminiConfigured: Boolean(getGeminiClient()),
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

  // 3a. Gemini Search Grounding: Search Indonesian recipes online
  const handleGeminiSearchRecipes = async (req: express.Request, res: express.Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'Layanan pencarian daring AI belum aktif di server. Anda tetap dapat memakai 12 resep lokal & fitur tempel resep offline.',
      });
      return;
    }

    const query = String(req.body?.query || '').trim();
    if (!query || query.length > 200) {
      res.status(400).json({ ok: false, error: 'Masukkan kata kunci masakan (maks 200 karakter).' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        tools: [{ type: 'google_search' }],
        system_instruction:
          'Anda adalah asisten kuliner Indonesia dan ahli gizi. Cari resep masakan Indonesia populer sesuai kata kunci pengguna menggunakan Google Search. Kembalikan HANYA JSON valid dengan format: {"recipes":[{"title":"...","sourceName":"...","sourceUrl":"...","servings":4,"summary":"...","ingredients":["200 g ...","1 sdm ..."],"steps":["Langkah 1..."]}]}. Maksimal 3 resep yang bahan dan takarannya jelas dalam satuan Indonesia (g, ml, sdm, sdt, siung, butir). Jangan mengarang URL palsu.',
        input: `Carikan maksimal 3 resep masakan Indonesia yang jelas takaran bahannya untuk: "${query}". Kembalikan JSON saja.`,
      });

      const sources = extractGroundingSources(interaction);
      const parsed = parseJsonFromModelText(interaction.output_text || '{}') as { recipes?: unknown[] };
      res.json({
        ok: true,
        recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
        sources,
      });
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Gagal mencari resep daring saat ini. Coba kata kunci lain atau tempel teks/foto resep.',
      });
    }
  };
  app.post('/api/gemini/search-recipes', (req, res) => void handleGeminiSearchRecipes(req, res));

  // 4. Gemini Fallback for Blocked URLs (e.g. Cookpad) using Search Grounding
  const handleGeminiExtractUrl = async (req: express.Request, res: express.Response) => {
    const ai = getGeminiClient();
    if (!ai) {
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
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        tools: [{ type: 'google_search' }],
        system_instruction:
          'Anda membantu mengekstrak daftar bahan bertakaran dan langkah memasak dari tautan resep Indonesia. Gunakan Google Search untuk menemukan judul & resep yang paling sesuai dengan URL/slug tersebut. Kembalikan HANYA JSON valid: {"title":"...","servings":4,"ingredients":["..."],"steps":["..."],"note":"..."}.',
        input: `Bantu carikan resep yang sesuai dengan tautan ini: ${checked.url}. Kembalikan daftar bahan lengkap dengan takaran satuan Indonesia dan langkah memasaknya dalam JSON.`,
      });

      const sources = extractGroundingSources(interaction);
      const recipe = parseJsonFromModelText(interaction.output_text || '{}');
      res.json({ ok: true, recipe, sources });
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Tidak dapat mengekstrak resep dari tautan ini secara otomatis. Silakan unggah screenshot atau foto resep.',
      });
    }
  };
  app.post('/api/gemini/extract-url', (req, res) => void handleGeminiExtractUrl(req, res));

  // 5. Gemini Vision OCR: Photo of Recipe Book / Screenshot
  const handleGeminiOcrRecipe = async (req: express.Request, res: express.Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'Layanan pembaca foto AI belum aktif di server. Anda dapat mengetik atau menempel bahan secara manual.',
      });
      return;
    }

    const imageBase64 = String(req.body?.imageBase64 || '').replace(/^data:[^;]+;base64,/, '');
    const mimeType = String(req.body?.mimeType || 'image/jpeg');
    if (!imageBase64 || !mimeType.startsWith('image/')) {
      res.status(400).json({ ok: false, error: 'Unggah berkas foto/gambar resep yang valid.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'Anda adalah pembaca OCR resep masakan Indonesia. Baca foto buku resep atau tangkapan layar Cookpad/aplikasi resep dengan sangat teliti. Kembalikan HANYA JSON valid: {"title":"...","servings":4,"ingredients":["200 g tepung tapioka","..."],"steps":["Langkah 1..."]}. Jangan mengarang bahan yang tidak ada di gambar.',
        input: [
          { type: 'text', text: 'Ekstrak judul resep, jumlah porsi, daftar bahan bertakaran, dan langkah memasak dari gambar ini ke dalam JSON.' },
          { type: 'image', data: imageBase64, mime_type: mimeType },
        ],
      });

      const recipe = parseJsonFromModelText(interaction.output_text || '{}');
      res.json({ ok: true, recipe });
    } catch {
      res.status(500).json({
        ok: false,
        error: 'Gagal membaca teks resep dari foto. Pastikan tulisan terlihat jelas dan terang.',
      });
    }
  };
  app.post('/api/gemini/ocr-recipe', (req, res) => void handleGeminiOcrRecipe(req, res));

  // 6. Gemini Vision OCR: Photo of Packaged Food Nutrition Label & BPOM Number
  const handleGeminiOcrLabel = async (req: express.Request, res: express.Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        error: 'Layanan baca foto label kemasan AI belum aktif di server. Gunakan input manual atau Tempel Pintar CekBPOM.',
      });
      return;
    }

    const imageBase64 = String(req.body?.imageBase64 || '').replace(/^data:[^;]+;base64,/, '');
    const mimeType = String(req.body?.mimeType || 'image/jpeg');
    if (!imageBase64 || !mimeType.startsWith('image/')) {
      res.status(400).json({ ok: false, error: 'Unggah foto label Informasi Nilai Gizi yang valid.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'Anda adalah pembaca OCR Informasi Nilai Gizi (ING) dan nomor izin edar BPOM RI (MD/ML/P-IRT) pada kemasan pangan Indonesia. PENTING: jika suatu zat gizi tidak tercantum pada foto label, isi null (BUKAN 0). Hanya isi 0 jika memang tertulis 0 pada kemasan. Jangan mengarang nomor BPOM. Kembalikan HANYA JSON valid: {"productName":"...","brand":"...","bpomNumber":null,"servingSizeG":null,"composition":"","nutrientsPerServing":{"energy":null,"fat":null,"satFat":null,"protein":null,"carbs":null,"fiber":null,"sugar":null,"sodium":null,"calcium":null,"iron":null}}.',
        input: [
          { type: 'text', text: 'Baca nama produk, merek, nomor BPOM RI (jika terlihat), takaran saji (gram/ml), daftar komposisi, dan nilai gizi per takaran saji dari foto kemasan ini.' },
          { type: 'image', data: imageBase64, mime_type: mimeType },
        ],
      });

      const labelData = parseJsonFromModelText(interaction.output_text || '{}');
      res.json({ ok: true, labelData });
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
    console.log(`Nutri-Lokal v4.1 running on http://localhost:${PORT}`);
  });
}

void startServer();
