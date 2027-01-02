const PLACEHOLDER_KEYS = new Set([
  '',
  'MY_GEMINI_API_KEY',
  'MASUKKAN_KUNCI_GEMINI_ANDA',
  'YOUR_API_KEY',
  'CHANGE_ME',
]);

function hasKey(raw) {
  const s = String(raw || '').trim();
  return Boolean(s && !PLACEHOLDER_KEYS.has(s));
}

function detectActiveProvider(env = {}) {
  const preferred = String(env.AI_PROVIDER || 'auto').trim().toLowerCase();
  const hasWorkersAi = Boolean(env?.AI && typeof env.AI.run === 'function');
  const map = [
    ['gemini', 'Google Gemini', hasKey(env.GEMINI_API_KEY)],
    ['openai', 'OpenAI', hasKey(env.OPENAI_API_KEY)],
    ['anthropic', 'Anthropic Claude', hasKey(env.ANTHROPIC_API_KEY)],
    ['openrouter', 'OpenRouter', hasKey(env.OPENROUTER_API_KEY)],
    ['groq', 'Groq', hasKey(env.GROQ_API_KEY)],
    ['custom', 'OpenAI-Compatible AI', hasKey(env.AI_API_KEY) && String(env.AI_BASE_URL || '').trim().startsWith('https://')],
    ['cloudflare_ai', 'Cloudflare Workers AI (Gratis)', hasWorkersAi],
  ];
  if (preferred && preferred !== 'auto') {
    const picked = map.find(([id, , ok]) => id === preferred && ok);
    if (picked) return { id: picked[0], label: picked[1] };
  }
  const first = map.find(([, , ok]) => ok);
  return first ? { id: first[0], label: first[1] } : null;
}

export async function onRequestGet({ env }) {
  const active = detectActiveProvider(env);
  return new Response(
    JSON.stringify({
      ok: true,
      service: 'nutri-lokal-cf-pages',
      version: '4.2',
      recipeOfficialProxyConfigured: true,
      geminiConfigured: Boolean(active),
      aiConfigured: Boolean(active),
      aiProvider: active ? active.label : null,
      workersAiConfigured: Boolean(env?.AI && typeof env.AI.run === 'function'),
      localBrowserOcrAvailable: true,
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    }
  );
}
