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

const PLACEHOLDER_KEYS = new Set([
  '',
  'MY_GEMINI_API_KEY',
  'MASUKKAN_KUNCI_GEMINI_ANDA',
  'YOUR_API_KEY',
  'CHANGE_ME',
]);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function validatePublicHttpUrl(rawUrl, requireHttps = false) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    return { ok: false, reason: 'Format tautan URL tidak valid.' };
  }
  if (requireHttps) {
    if (parsed.protocol !== 'https:') {
      return { ok: false, reason: 'Alamat endpoint AI kustom wajib menggunakan https://.' };
    }
  } else if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Hanya tautan http:// atau https:// yang diizinkan.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'Tautan tidak boleh mengandung kredensial.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.') || PRIVATE_HOST_PATTERNS.some((re) => re.test(host))) {
    return { ok: false, reason: 'Alamat jaringan lokal atau privat diblokir demi keamanan.' };
  }
  return { ok: true, url: parsed.toString() };
}

function cleanSecret(raw) {
  const s = String(raw || '').trim();
  if (!s || PLACEHOLDER_KEYS.has(s)) return '';
  return s;
}

function hasWorkersAiBinding(env = {}) {
  return Boolean(env?.AI && typeof env.AI.run === 'function');
}

function resolveAiConfig(env = {}) {
  const preferred = String(env.AI_PROVIDER || 'auto').trim().toLowerCase();
  const modelOverride = String(env.AI_MODEL || '').trim();

  const candidates = [
    {
      provider: 'gemini',
      label: 'Google Gemini',
      key: cleanSecret(env.GEMINI_API_KEY),
      defaultModel: 'gemini-2.5-flash',
    },
    {
      provider: 'openai',
      label: 'OpenAI',
      key: cleanSecret(env.OPENAI_API_KEY),
      defaultModel: 'gpt-4o-mini',
      defaultBaseUrl: 'https://api.openai.com/v1',
    },
    {
      provider: 'anthropic',
      label: 'Anthropic Claude',
      key: cleanSecret(env.ANTHROPIC_API_KEY),
      defaultModel: 'claude-3-5-haiku-latest',
      defaultBaseUrl: 'https://api.anthropic.com/v1',
    },
    {
      provider: 'openrouter',
      label: 'OpenRouter',
      key: cleanSecret(env.OPENROUTER_API_KEY),
      defaultModel: 'google/gemini-2.0-flash-exp:free',
      defaultBaseUrl: 'https://openrouter.ai/api/v1',
    },
    {
      provider: 'groq',
      label: 'Groq',
      key: cleanSecret(env.GROQ_API_KEY),
      defaultModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
      defaultBaseUrl: 'https://api.groq.com/openai/v1',
    },
    {
      provider: 'custom',
      label: 'OpenAI-Compatible AI',
      key: cleanSecret(env.AI_API_KEY),
      defaultModel: modelOverride || 'gpt-4o-mini',
      defaultBaseUrl: String(env.AI_BASE_URL || '').trim(),
    },
    {
      provider: 'cloudflare_ai',
      label: 'Cloudflare Workers AI (Gratis)',
      key: hasWorkersAiBinding(env) ? 'CF_BINDING' : '',
      defaultModel: '@cf/meta/llama-3.1-8b-instruct',
      visionModel: '@cf/meta/llama-3.2-11b-vision-instruct',
    },
  ];

  const pick = (c) => {
    if (!c.key) return null;
    if (c.provider === 'custom') {
      const checked = validatePublicHttpUrl(c.defaultBaseUrl, true);
      if (!checked.ok) return null;
      return {
        provider: 'custom',
        label: c.label,
        apiKey: c.key,
        model: modelOverride || c.defaultModel,
        baseUrl: checked.url.replace(/\/+$/, ''),
      };
    }
    return {
      provider: c.provider,
      label: c.label,
      apiKey: c.key,
      model: modelOverride || c.defaultModel,
      visionModel: c.visionModel,
      baseUrl: c.defaultBaseUrl,
    };
  };

  if (preferred && preferred !== 'auto') {
    const match = candidates.find((c) => c.provider === preferred);
    if (match) {
      const resolved = pick(match);
      if (resolved) return resolved;
    }
  }

  for (const c of candidates) {
    const resolved = pick(c);
    if (resolved) return resolved;
  }

  return null;
}

function parseJsonFromModelText(raw) {
  const cleaned = String(raw || '')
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

function jsonResp(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function sanitizeImageInput(body) {
  const imageBase64 = String(body?.imageBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
  const rawMime = String(body?.mimeType || body?.imageMimeType || 'image/jpeg').trim().toLowerCase();
  if (!imageBase64 || imageBase64.length > 10_500_000 || !ALLOWED_IMAGE_MIMES.has(rawMime)) {
    return null;
  }
  return {
    imageBase64,
    mimeType: rawMime === 'image/jpg' ? 'image/jpeg' : rawMime,
  };
}

async function callCloudflareWorkersAi({ env, config, prompt, systemInstruction, imageBase64, mimeType }) {
  const isVision = Boolean(imageBase64);
  const model = isVision
    ? config.visionModel || '@cf/meta/llama-3.2-11b-vision-instruct'
    : config.model || '@cf/meta/llama-3.1-8b-instruct';

  const userContent = isVision
    ? [
        { type: 'text', text: prompt },
        {
          type: 'image_url',
          image_url: { url: `data:${mimeType || 'image/jpeg'};base64,${imageBase64}` },
        },
      ]
    : prompt;

  const out = await env.AI.run(model, {
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: userContent },
    ],
    max_tokens: 1800,
    temperature: 0.2,
  });

  const text =
    typeof out?.response === 'string'
      ? out.response.trim()
      : typeof out?.choices?.[0]?.message?.content === 'string'
        ? out.choices[0].message.content.trim()
        : typeof out === 'string'
          ? out.trim()
          : '';

  return { text: text || '{}', sources: [] };
}

async function callGeminiRest({ config, prompt, systemInstruction, imageBase64, mimeType, useSearch }) {
  const parts = [{ text: prompt }];
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: mimeType || 'image/jpeg',
        data: imageBase64,
      },
    });
  }

  const payload = {
    contents: [{ role: 'user', parts }],
    ...(systemInstruction ? { system_instruction: { parts: [{ text: String(systemInstruction) }] } } : {}),
    ...(useSearch ? { tools: [{ google_search: {} }] } : {}),
  };

  const model = encodeURIComponent(config.model || 'gemini-2.5-flash');
  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.apiKey,
      },
      body: JSON.stringify(payload),
    }
  );

  const data = await resp.json();
  if (!resp.ok) {
    throw new Error(`Gemini API status ${resp.status}`);
  }

  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('')
      .trim() || '';
  const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const sources = chunks
    .filter((c) => c?.web?.uri)
    .map((c) => ({ url: c.web.uri, title: c.web.title || c.web.uri }));

  return { text, sources };
}

async function callAnthropicRest({ config, prompt, systemInstruction, imageBase64, mimeType }) {
  const content = [];
  if (imageBase64) {
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: mimeType || 'image/jpeg',
        data: imageBase64,
      },
    });
  }
  content.push({ type: 'text', text: prompt });

  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.model || 'claude-3-5-haiku-latest',
      max_tokens: 2048,
      system: systemInstruction,
      messages: [{ role: 'user', content }],
    }),
  });

  if (!resp.ok) {
    throw new Error(`Anthropic API status ${resp.status}`);
  }

  const data = await resp.json();
  const text = (data?.content || [])
    .filter((b) => b?.type === 'text' && typeof b?.text === 'string')
    .map((b) => b.text)
    .join('')
    .trim();

  return { text, sources: [] };
}

async function callOpenAiCompatibleRest({ config, prompt, systemInstruction, imageBase64, mimeType }) {
  const base = String(config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;

  const userContent = imageBase64
    ? [
        { type: 'text', text: prompt },
        {
          type: 'image_url',
          image_url: { url: `data:${mimeType || 'image/jpeg'};base64,${imageBase64}` },
        },
      ]
    : prompt;

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
  };
  if (config.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://nutri-lokal.pages.dev';
    headers['X-Title'] = 'Nutri-Lokal';
  }

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!resp.ok) {
    throw new Error(`${config.label} API status ${resp.status}`);
  }

  const data = await resp.json();
  const raw = data?.choices?.[0]?.message?.content;
  const text =
    typeof raw === 'string'
      ? raw.trim()
      : Array.isArray(raw)
        ? raw.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('').trim()
        : '';

  return { text, sources: [] };
}

async function callUniversalAi(params) {
  const { config } = params;
  if (config.provider === 'cloudflare_ai') return callCloudflareWorkersAi(params);
  if (config.provider === 'gemini') return callGeminiRest(params);
  if (config.provider === 'anthropic') return callAnthropicRest(params);
  return callOpenAiCompatibleRest(params);
}

export async function onRequestPost({ request, env }) {
  const config = resolveAiConfig(env);
  if (!config) {
    return jsonResp(
      {
        ok: false,
        fallbackToLocalOcr: true,
        error:
          'AI server belum aktif. Aktifkan Cloudflare Workers AI Binding (gratis, tanpa API key) atau isi Environment Variable AI; fitur OCR foto lokal di browser tetap aktif otomatis.',
      },
      503
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResp({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
  }

  const action = String(body?.action || '').trim();

  try {
    if (action === 'search-recipes') {
      const query = String(body?.query || '').trim();
      if (!query || query.length > 200) {
        return jsonResp({ ok: false, error: 'Masukkan kata kunci masakan (maks 200 karakter).' }, 400);
      }
      const { text, sources } = await callUniversalAi({
        env,
        config,
        useSearch: true,
        systemInstruction:
          'Anda adalah asisten kuliner Indonesia dan ahli gizi. Berikan resep masakan Indonesia populer sesuai kata kunci pengguna. Kembalikan HANYA JSON valid dengan format: {"recipes":[{"title":"...","sourceName":"...","sourceUrl":"...","servings":4,"summary":"...","ingredients":["200 g ...","1 sdm ..."],"steps":["Langkah 1..."]}]}. Maksimal 3 resep yang bahan dan takarannya jelas dalam satuan Indonesia (g, ml, sdm, sdt, siung, butir). Jangan mengarang URL palsu.',
        prompt: `Carikan maksimal 3 resep masakan Indonesia yang jelas takaran bahannya untuk: "${query}". Kembalikan JSON saja.`,
      });
      const parsed = parseJsonFromModelText(text || '{}');
      return jsonResp({
        ok: true,
        provider: config.label,
        recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
        sources,
      });
    }

    if (action === 'extract-url') {
      const checked = validatePublicHttpUrl(body?.url, false);
      if (!checked.ok) {
        return jsonResp({ ok: false, error: checked.reason }, 400);
      }
      const { text, sources } = await callUniversalAi({
        env,
        config,
        useSearch: true,
        systemInstruction:
          'Anda membantu mengekstrak daftar bahan bertakaran dan langkah memasak dari tautan resep Indonesia. Kembalikan HANYA JSON valid: {"title":"...","servings":4,"ingredients":["..."],"steps":["..."],"note":"..."}.',
        prompt: `Bantu carikan resep yang sesuai dengan tautan ini: ${checked.url}. Kembalikan daftar bahan lengkap dengan takaran satuan Indonesia dan langkah memasaknya dalam JSON.`,
      });
      const recipe = parseJsonFromModelText(text || '{}');
      return jsonResp({ ok: true, provider: config.label, recipe, sources });
    }

    if (action === 'ocr-recipe') {
      const img = sanitizeImageInput(body);
      if (!img) {
        return jsonResp({ ok: false, error: 'Unggah berkas foto/gambar resep yang valid (JPG/PNG/WebP).' }, 400);
      }
      const { text } = await callUniversalAi({
        env,
        config,
        imageBase64: img.imageBase64,
        mimeType: img.mimeType,
        systemInstruction:
          'Anda adalah pembaca OCR resep masakan Indonesia. Baca foto buku resep atau tangkapan layar Cookpad/aplikasi resep dengan sangat teliti. Kembalikan HANYA JSON valid: {"title":"...","servings":4,"ingredients":["200 g tepung tapioka","..."],"steps":["Langkah 1..."]}. Jangan mengarang bahan yang tidak ada di gambar.',
        prompt: 'Ekstrak judul resep, jumlah porsi, daftar bahan bertakaran, dan langkah memasak dari gambar ini ke dalam JSON.',
      });
      const recipe = parseJsonFromModelText(text || '{}');
      return jsonResp({ ok: true, provider: config.label, recipe });
    }

    if (action === 'ocr-label') {
      const img = sanitizeImageInput(body);
      if (!img) {
        return jsonResp({ ok: false, error: 'Unggah foto label Informasi Nilai Gizi yang valid (JPG/PNG/WebP).' }, 400);
      }
      const { text } = await callUniversalAi({
        env,
        config,
        imageBase64: img.imageBase64,
        mimeType: img.mimeType,
        systemInstruction:
          'Anda adalah pembaca OCR Informasi Nilai Gizi (ING) dan nomor izin edar BPOM RI (MD/ML/P-IRT) pada kemasan pangan Indonesia. PENTING: jika suatu zat gizi tidak tercantum pada foto label, isi null (BUKAN 0). Hanya isi 0 jika memang tertulis 0 pada kemasan. Jangan mengarang nomor BPOM. Kembalikan HANYA JSON valid: {"productName":"...","brand":"...","bpomNumber":null,"servingSizeG":null,"composition":"","nutrientsPerServing":{"energy":null,"fat":null,"satFat":null,"protein":null,"carbs":null,"fiber":null,"sugar":null,"sodium":null,"calcium":null,"iron":null}}.',
        prompt: 'Baca nama produk, merek, nomor BPOM RI (jika terlihat), takaran saji (gram/ml), daftar komposisi, dan nilai gizi per takaran saji dari foto kemasan ini.',
      });
      const labelData = parseJsonFromModelText(text || '{}');
      return jsonResp({ ok: true, provider: config.label, labelData });
    }

    return jsonResp(
      { ok: false, error: 'Aksi AI tidak dikenali. Gunakan search-recipes, extract-url, ocr-recipe, atau ocr-label.' },
      400
    );
  } catch {
    return jsonResp(
      {
        ok: false,
        fallbackToLocalOcr: action === 'ocr-recipe' || action === 'ocr-label',
        error: `Gagal memproses permintaan AI (${config.label}) di server saat ini.`,
      },
      500
    );
  }
}
