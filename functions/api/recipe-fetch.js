const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^\[?::1\]?$/i,
  /^\[?fc[0-9a-f]{2}:/i,
  /^\[?fd[0-9a-f]{2}:/i,
  /^\[?fe80:/i,
  /\.local$/i,
  /\.internal$/i,
];

function validatePublicHttpUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, reason: 'Format tautan URL tidak valid.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Hanya tautan http:// atau https:// yang diizinkan.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Tautan tidak boleh mengandung kredensial.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.') || PRIVATE_HOST_PATTERNS.some((re) => re.test(host))) {
    return { ok: false, reason: 'Alamat jaringan lokal atau privat diblokir demi keamanan.' };
  }
  return { ok: true, url: parsed.toString(), host };
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function flattenJsonLd(node, acc = []) {
  if (!node) return acc;
  if (Array.isArray(node)) {
    for (const item of node) flattenJsonLd(item, acc);
    return acc;
  }
  if (typeof node === 'object') {
    acc.push(node);
    if (Array.isArray(node['@graph'])) flattenJsonLd(node['@graph'], acc);
  }
  return acc;
}

function isRecipeNode(obj) {
  const t = obj?.['@type'];
  if (!t) return false;
  if (Array.isArray(t)) return t.some((x) => String(x).toLowerCase() === 'recipe');
  return String(t).toLowerCase() === 'recipe';
}

function extractSteps(rawInstructions) {
  if (!rawInstructions) return [];
  if (typeof rawInstructions === 'string') {
    return rawInstructions
      .split(/\r?\n+/)
      .map((s) => decodeHtmlEntities(s.replace(/<[^>]+>/g, '')))
      .filter((s) => s.length > 3);
  }
  if (Array.isArray(rawInstructions)) {
    const out = [];
    for (const item of rawInstructions) {
      if (typeof item === 'string') {
        const clean = decodeHtmlEntities(item.replace(/<[^>]+>/g, ''));
        if (clean.length > 3) out.push(clean);
      } else if (item && typeof item === 'object') {
        if (Array.isArray(item.itemListElement)) {
          out.push(...extractSteps(item.itemListElement));
        } else if (item.text || item.name) {
          const clean = decodeHtmlEntities(String(item.text || item.name).replace(/<[^>]+>/g, ''));
          if (clean.length > 3) out.push(clean);
        }
      }
    }
    return out;
  }
  return [];
}

function parseYieldServings(rawYield) {
  const text = Array.isArray(rawYield) ? String(rawYield[0] || '') : String(rawYield || '');
  const m = text.match(/(\d+)/);
  if (!m) return 4;
  const n = Number(m[1]);
  return Number.isFinite(n) && n >= 1 && n <= 200 ? n : 4;
}

function extractRecipeFromHtml(html, sourceUrl) {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const match of scripts) {
    try {
      const rawJson = match[1].trim();
      const parsed = JSON.parse(rawJson);
      const nodes = flattenJsonLd(parsed);
      const recipe = nodes.find(isRecipeNode);
      if (recipe) {
        const ingredients = Array.isArray(recipe.recipeIngredient)
          ? recipe.recipeIngredient.map((x) => decodeHtmlEntities(String(x).replace(/<[^>]+>/g, ''))).filter(Boolean)
          : [];
        const steps = extractSteps(recipe.recipeInstructions);
        const title = decodeHtmlEntities(String(recipe.name || 'Resep Impor'));
        if (ingredients.length > 0 || steps.length > 0) {
          return {
            extractedBy: 'json-ld',
            title,
            servings: parseYieldServings(recipe.recipeYield),
            description: decodeHtmlEntities(String(recipe.description || '')),
            ingredients,
            steps,
            sourceUrl,
          };
        }
      }
    } catch {
      // Continue checking remaining script tags
    }
  }

  // OpenGraph fallback
  const ogTitle =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ||
    '';
  const ogDesc =
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
    '';

  if (ogTitle) {
    return {
      extractedBy: 'opengraph',
      title: decodeHtmlEntities(ogTitle),
      servings: 4,
      description: decodeHtmlEntities(ogDesc),
      ingredients: [],
      steps: [],
      sourceUrl,
      partial: true,
    };
  }
  return null;
}

async function handleRecipeFetch(targetUrl) {
  const checked = validatePublicHttpUrl(targetUrl);
  if (!checked.ok) {
    return new Response(JSON.stringify({ ok: false, error: checked.reason }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(checked.url, {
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

    const html = await res.text();
    const isCfChallenge =
      /cf-browser-verification|Just a moment\.\.\.|Attention Required! \| Cloudflare|captcha/i.test(html.slice(0, 8000));

    if (res.status === 403 || res.status === 429 || res.status === 503 || isCfChallenge) {
      return new Response(
        JSON.stringify({
          ok: false,
          blocked: true,
          status: res.status,
          host: checked.host,
          fallbackRecommended: 'gemini_search_or_screenshot',
          error: 'Situs resep membatasi akses otomatis (misalnya Cookpad). Gunakan pencarian Gemini atau unggah tangkapan layar resep.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    if (!res.ok) {
      return new Response(
        JSON.stringify({
          ok: false,
          blocked: false,
          status: res.status,
          fallbackRecommended: 'gemini_search_or_screenshot',
          error: `Halaman resep tidak dapat dibuka (status ${res.status}).`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    const recipe = extractRecipeFromHtml(html, checked.url);
    if (!recipe || (recipe.ingredients.length === 0 && recipe.steps.length === 0)) {
      return new Response(
        JSON.stringify({
          ok: false,
          blocked: false,
          partialTitle: recipe?.title || '',
          fallbackRecommended: 'gemini_search_or_screenshot',
          error: 'Struktur resep JSON-LD tidak ditemukan pada halaman ini. Lanjut dengan pencarian pintar atau foto resep.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
    }

    return new Response(JSON.stringify({ ok: true, recipe }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch (err) {
    clearTimeout(timer);
    const isTimeout = err && err.name === 'AbortError';
    return new Response(
      JSON.stringify({
        ok: false,
        blocked: false,
        fallbackRecommended: 'gemini_search_or_screenshot',
        error: isTimeout
          ? 'Waktu muat halaman melebihi 10 detik. Coba pencarian pintar atau unggah foto resep.'
          : 'Gagal mengambil halaman resep dari jaringan.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url).searchParams.get('url');
  return handleRecipeFetch(url);
}

export async function onRequestPost({ request }) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  return handleRecipeFetch(body?.url);
}
