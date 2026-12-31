export interface ExtractedUrlRecipe {
  extractedBy: 'json-ld' | 'opengraph';
  title: string;
  servings: number;
  description: string;
  ingredients: string[];
  steps: string[];
  sourceUrl: string;
  partial?: boolean;
}

const PRIVATE_HOST_PATTERNS: RegExp[] = [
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

export function validatePublicHttpUrl(rawUrl: unknown): { ok: true; url: string; host: string } | { ok: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl ?? '').trim());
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

function decodeHtmlEntities(str: string): string {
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

function flattenJsonLd(node: unknown, acc: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (!node) return acc;
  if (Array.isArray(node)) {
    for (const item of node) flattenJsonLd(item, acc);
    return acc;
  }
  if (typeof node === 'object') {
    const rec = node as Record<string, unknown>;
    acc.push(rec);
    if (Array.isArray(rec['@graph'])) flattenJsonLd(rec['@graph'], acc);
  }
  return acc;
}

function isRecipeNode(obj: Record<string, unknown>): boolean {
  const t = obj['@type'];
  if (!t) return false;
  if (Array.isArray(t)) return t.some((x) => String(x).toLowerCase() === 'recipe');
  return String(t).toLowerCase() === 'recipe';
}

function extractSteps(rawInstructions: unknown): string[] {
  if (!rawInstructions) return [];
  if (typeof rawInstructions === 'string') {
    return rawInstructions
      .split(/\r?\n+/)
      .map((s) => decodeHtmlEntities(s.replace(/<[^>]+>/g, '')))
      .filter((s) => s.length > 3);
  }
  if (Array.isArray(rawInstructions)) {
    const out: string[] = [];
    for (const item of rawInstructions) {
      if (typeof item === 'string') {
        const clean = decodeHtmlEntities(item.replace(/<[^>]+>/g, ''));
        if (clean.length > 3) out.push(clean);
      } else if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        if (Array.isArray(rec.itemListElement)) {
          out.push(...extractSteps(rec.itemListElement));
        } else if (rec.text || rec.name) {
          const clean = decodeHtmlEntities(String(rec.text || rec.name).replace(/<[^>]+>/g, ''));
          if (clean.length > 3) out.push(clean);
        }
      }
    }
    return out;
  }
  return [];
}

function parseYieldServings(rawYield: unknown): number {
  const text = Array.isArray(rawYield) ? String(rawYield[0] ?? '') : String(rawYield ?? '');
  const m = text.match(/(\d+)/);
  if (!m) return 4;
  const n = Number(m[1]);
  return Number.isFinite(n) && n >= 1 && n <= 200 ? n : 4;
}

export function extractRecipeFromHtml(html: string, sourceUrl: string): ExtractedUrlRecipe | null {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const match of scripts) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const nodes = flattenJsonLd(parsed);
      const recipe = nodes.find(isRecipeNode);
      if (recipe) {
        const ingredients = Array.isArray(recipe.recipeIngredient)
          ? recipe.recipeIngredient
              .map((x) => decodeHtmlEntities(String(x).replace(/<[^>]+>/g, '')))
              .filter(Boolean)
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
      // ignore invalid script block
    }
  }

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

export function isBlockedHtmlResponse(status: number, htmlSample: string): boolean {
  if (status === 403 || status === 429 || status === 503) return true;
  return /cf-browser-verification|Just a moment\.\.\.|Attention Required! \| Cloudflare|captcha/i.test(
    htmlSample.slice(0, 8000)
  );
}
