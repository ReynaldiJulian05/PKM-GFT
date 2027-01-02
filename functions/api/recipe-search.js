/**
 * Cloudflare Pages Function: /api/recipe-search (GET & POST)
 * 100% Free Automatic Online Recipe Search — ZERO API KEY required.
 * Fetches only hardcoded trusted public recipe JSON APIs (ResepMamiku, Dapur Kobe, TheMealDB).
 */

const NOISE_LINE_RE =
  /^(nilai resep ini|you need to enable javascript|baca juga|lihat juga|selengkapnya|ikuti kami|bagikan|share|iklan|advertisement|loading|komentar|rating|simpan resep|\d+(?:\.\d+)?\s*\(\d+\)|★|☆)/i;

const INGREDIENT_HEADER_RE =
  /^(bahan(?:\s*-\s*bahan|\s+utama|\s+pelengkap|\s+bumbu|\s+kuah|\s+saus|\s+sambal|\s+isian|\s+celupan|\s+marinasi|\s+taburan|\s+[a-z\s]{2,40})?|bumbu(?:\s+halus|\s+cemplung|\s+tumis|\s+iris|\s+pelengkap|\s+lain)?|pelengkap|topping|ingredients?)\s*:?$/i;

const STEP_HEADER_RE =
  /^(cara\s+membuat(?:\s+[a-z0-9\s]{1,45})?|cara\s+memasak(?:\s+[a-z0-9\s]{1,45})?|cara\s+masak(?:\s+[a-z0-9\s]{1,45})?|langkah(?:\s*-\s*langkah|\s+membuat|\s+memasak)?|instruksi|petunjuk|directions?|instructions?)\s*:?$/i;

const STOP_SECTION_RE =
  /^(tips|catatan|catatan\s+tambahan|saran\s+penyajian|info\s+gizi|informasi\s+nilai\s+gizi|resep\s+lainnya|rekomendasi\s+resep|artikel\s+terkait)/i;

function decodeHtmlText(raw) {
  return String(raw || '')
    .replace(/&#0*38;|&amp;/gi, '&')
    .replace(/&#0*39;|&#8217;|&#8216;|&apos;/gi, "'")
    .replace(/&quot;|&#8220;|&#8221;/gi, '"')
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/gi, '-')
    .replace(/&#189;|&frac12;/gi, '1/2')
    .replace(/&#188;|&frac14;/gi, '1/4')
    .replace(/&#190;|&frac34;/gi, '3/4')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&#\d+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripHtmlToLines(html) {
  return String(html || '')
    .replace(/<(script|style|noscript|iframe|svg)[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?(p|div|li|h[1-6]|br|tr|section|article|ul|ol)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .split(/\r?\n+/)
    .map((line) => decodeHtmlText(line).replace(/^[\s•\-*·▪▫◦‣]+/, '').trim())
    .filter((line) => line.length >= 2 && !NOISE_LINE_RE.test(line));
}

function detectServingsFromLines(lines) {
  for (const line of lines.slice(0, 20)) {
    const m = line.match(/\b(\d{1,2})\s*(?:porsi|orang|sajian)\b/i);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n >= 1 && n <= 50) return n;
    }
    const m2 = line.match(/(?:untuk|porsi|sajian|hasil)\s*[:\-]?\s*(\d{1,2})\s*(?:porsi|orang|sajian)?\b/i);
    if (m2) {
      const n = Number(m2[1]);
      if (Number.isFinite(n) && n >= 1 && n <= 50) return n;
    }
  }
  return 4;
}

function isSafeHttpUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractRecipeFromWpHtml(contentHtml, rawTitle, sourceName, sourceUrl, rawExcerpt = '') {
  if (!isSafeHttpUrl(sourceUrl)) return null;

  const title = decodeHtmlText(String(rawTitle || '').replace(/<[^>]+>/g, ''))
    .replace(/^resep\s+/i, '')
    .trim();
  if (!title) return null;

  const lines = stripHtmlToLines(contentHtml);
  const servings = detectServingsFromLines(lines);

  const ingredients = [];
  const steps = [];
  let mode = 'intro';

  for (const line of lines) {
    if (STOP_SECTION_RE.test(line)) {
      if (mode === 'steps' && steps.length > 0) break;
      continue;
    }
    if (STEP_HEADER_RE.test(line)) {
      mode = 'steps';
      continue;
    }
    if (INGREDIENT_HEADER_RE.test(line)) {
      mode = 'ingredients';
      continue;
    }
    if (mode === 'ingredients') {
      if (line.length > 135) continue;
      if (/^(?:bumbu|bahan)\s+.*:$/i.test(line)) continue;
      if (ingredients.length < 35) ingredients.push(line);
      continue;
    }
    if (mode === 'steps') {
      const cleanedStep = line.replace(/^\d+[.)]\s*/, '').trim();
      if (cleanedStep.length >= 8 && steps.length < 20) steps.push(cleanedStep);
    }
  }

  if (ingredients.length < 2) return null;

  const excerptClean = decodeHtmlText(String(rawExcerpt || '').replace(/<[^>]+>/g, ''));
  const summary =
    excerptClean.length >= 20
      ? excerptClean.slice(0, 160) + (excerptClean.length > 160 ? '…' : '')
      : `Resep ${title} dari ${sourceName} (${ingredients.length} bahan siap hitung gizi TKPI).`;

  return {
    title,
    sourceName,
    sourceUrl,
    servings,
    summary,
    ingredients,
    steps: steps.length > 0 ? steps : ['Siapkan seluruh bahan, olah dan masak hingga matang sempurna.'],
  };
}

function parseTheMealDbMeal(meal) {
  const title = decodeHtmlText(String(meal?.strMeal || ''));
  if (!title) return null;

  const ingredients = [];
  for (let i = 1; i <= 20; i += 1) {
    const ing = decodeHtmlText(String(meal[`strIngredient${i}`] || ''));
    const meas = decodeHtmlText(String(meal[`strMeasure${i}`] || ''));
    if (ing) ingredients.push(meas ? `${meas} ${ing}` : ing);
  }
  if (ingredients.length < 2) return null;

  const steps = String(meal.strInstructions || '')
    .split(/\r?\n+/)
    .map((s) => decodeHtmlText(s).replace(/^(?:step\s*\d+|\d+[.)])\s*/i, '').trim())
    .filter((s) => s.length >= 8)
    .slice(0, 18);

  const area = decodeHtmlText(String(meal.strArea || 'Internasional'));
  const category = decodeHtmlText(String(meal.strCategory || 'Hidangan'));
  const sourceRaw = String(meal.strSource || '').trim();
  const mealId = String(meal.idMeal || '').trim();
  const sourceUrl = isSafeHttpUrl(sourceRaw)
    ? sourceRaw
    : `https://www.themealdb.com/meal/${encodeURIComponent(mealId)}`;

  return {
    title,
    sourceName: `TheMealDB (${area})`,
    sourceUrl,
    servings: 4,
    summary: `Resep ${category} khas ${area} dengan ${ingredients.length} bahan terukur (publik gratis).`,
    ingredients,
    steps: steps.length > 0 ? steps : ['Siapkan seluruh bahan dan masak sesuai urutan hingga matang.'],
  };
}

function rankAndDedupeRecipes(recipes, query, limit = 5) {
  const stopWords = new Set(['resep', 'cara', 'membuat', 'masak', 'masakan', 'yang', 'enak', 'dan', 'di']);
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  const seen = new Set();
  const scored = [];

  for (const r of recipes) {
    const normTitle = r.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!normTitle || seen.has(normTitle)) continue;
    seen.add(normTitle);

    let score = 0;
    const ingBlob = r.ingredients.join(' ').toLowerCase();
    for (const tok of tokens) {
      if (normTitle.includes(tok)) score += 10;
      else if (ingBlob.includes(tok)) score += 3;
    }
    if (tokens.length > 0 && normTitle.includes(tokens.join(' '))) score += 12;
    if (r.sourceName === 'ResepMamiku' || r.sourceName === 'Dapur Kobe') score += 2;
    if (r.steps.length >= 2) score += 1;

    if (tokens.length > 0 && score < 5) continue;
    scored.push({ recipe: r, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => x.recipe);
}

async function fetchJsonWithTimeout(url, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; NutriLokal/4.2; +https://nutri-lokal.pages.dev)',
        Accept: 'application/json',
        'Accept-Language': 'id-ID,id;q=0.9,en;q=0.7',
      },
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    clearTimeout(timer);
    return null;
  }
}

function jsonResp(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function handleSearch(rawQuery) {
  const query = String(rawQuery || '').trim();
  if (!query || query.length > 120) {
    return jsonResp({ ok: false, error: 'Masukkan nama makanan atau masakan (maks 120 karakter).', recipes: [], sources: [] }, 400);
  }

  const encoded = encodeURIComponent(query);
  const [mamikuPosts, kobePosts, mealDbData] = await Promise.all([
    fetchJsonWithTimeout(
      `https://resepmamiku.com/wp-json/wp/v2/posts?search=${encoded}&orderby=relevance&per_page=6&_fields=title,link,excerpt,content`
    ),
    fetchJsonWithTimeout(
      `https://www.dapurkobe.co.id/wp-json/wp/v2/posts?search=${encoded}&orderby=relevance&per_page=4&_fields=title,link,excerpt,content`
    ),
    fetchJsonWithTimeout(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encoded}`),
  ]);

  const candidates = [];

  if (Array.isArray(mamikuPosts)) {
    for (const post of mamikuPosts) {
      const parsed = extractRecipeFromWpHtml(
        post.content?.rendered || '',
        post.title?.rendered || '',
        'ResepMamiku',
        post.link || '',
        post.excerpt?.rendered || ''
      );
      if (parsed) candidates.push(parsed);
    }
  }

  if (Array.isArray(kobePosts)) {
    for (const post of kobePosts) {
      const parsed = extractRecipeFromWpHtml(
        post.content?.rendered || '',
        post.title?.rendered || '',
        'Dapur Kobe',
        post.link || '',
        post.excerpt?.rendered || ''
      );
      if (parsed) candidates.push(parsed);
    }
  }

  if (Array.isArray(mealDbData?.meals)) {
    for (const meal of mealDbData.meals.slice(0, 4)) {
      const parsed = parseTheMealDbMeal(meal);
      if (parsed) candidates.push(parsed);
    }
  }

  const ranked = rankAndDedupeRecipes(candidates, query, 5);
  const sources = ranked.map((r) => ({
    url: r.sourceUrl,
    title: `${r.title} (${r.sourceName})`,
  }));

  return jsonResp({
    ok: ranked.length > 0,
    provider: 'Pencarian Resep Otomatis (Gratis, Tanpa API Key)',
    recipes: ranked,
    sources,
  });
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  return handleSearch(url.searchParams.get('q') || url.searchParams.get('query'));
}

export async function onRequestPost({ request }) {
  try {
    const body = await request.json();
    return handleSearch(body?.query || body?.q);
  } catch {
    return jsonResp({ ok: false, error: 'Payload JSON tidak valid.', recipes: [], sources: [] }, 400);
  }
}
