import { GoogleGenAI } from '@google/genai';
import { validatePublicHttpUrl } from './recipeExtractor.ts';

export type SupportedAiProvider =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'groq'
  | 'custom';

export interface ResolvedAiConfig {
  provider: SupportedAiProvider;
  label: string;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface UniversalAiCallParams {
  prompt: string;
  systemInstruction: string;
  imageBase64?: string;
  mimeType?: string;
  useSearch?: boolean;
}

export interface UniversalAiResult {
  text: string;
  sources: Array<{ url: string; title?: string }>;
  provider: SupportedAiProvider;
}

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

export function isAllowedImageMime(rawMime: unknown): string | null {
  const clean = String(rawMime || '').trim().toLowerCase();
  if (!ALLOWED_IMAGE_MIMES.has(clean)) return null;
  return clean === 'image/jpg' ? 'image/jpeg' : clean;
}

function cleanSecret(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s || PLACEHOLDER_KEYS.has(s)) return '';
  return s;
}

export function validateCustomAiBaseUrl(rawUrl: unknown): { ok: true; url: string } | { ok: false; reason: string } {
  const checked = validatePublicHttpUrl(rawUrl);
  if (!checked.ok) return checked;
  if (!checked.url.startsWith('https://')) {
    return { ok: false, reason: 'AI_BASE_URL wajib menggunakan protokol https:// yang aman.' };
  }
  return { ok: true, url: checked.url.replace(/\/+$/, '') };
}

/**
 * Resolves the active server-side AI provider from environment variables.
 * Never logs or exposes API keys.
 */
export function resolveAiConfig(env: Record<string, string | undefined>): ResolvedAiConfig | null {
  const preferred = String(env.AI_PROVIDER || 'auto').trim().toLowerCase();
  const modelOverride = String(env.AI_MODEL || '').trim();

  const candidates: Array<{
    provider: SupportedAiProvider;
    label: string;
    key: string;
    defaultModel: string;
    defaultBaseUrl?: string;
  }> = [
    {
      provider: 'gemini',
      label: 'Google Gemini',
      key: cleanSecret(env.GEMINI_API_KEY),
      defaultModel: 'gemini-helium',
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
  ];

  const pick = (c: (typeof candidates)[number]): ResolvedAiConfig | null => {
    if (!c.key) return null;
    if (c.provider === 'custom') {
      const checked = validateCustomAiBaseUrl(c.defaultBaseUrl);
      if (!checked.ok) return null;
      return {
        provider: 'custom',
        label: c.label,
        apiKey: c.key,
        model: modelOverride || c.defaultModel,
        baseUrl: checked.url,
      };
    }
    return {
      provider: c.provider,
      label: c.label,
      apiKey: c.key,
      model: modelOverride || c.defaultModel,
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

export function parseJsonFromModelText(raw: string): unknown {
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

function extractGeminiSources(interaction: { steps?: unknown[] }): Array<{ url: string; title?: string }> {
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

async function callGeminiSdk(config: ResolvedAiConfig, params: UniversalAiCallParams): Promise<UniversalAiResult> {
  const ai = new GoogleGenAI({
    apiKey: config.apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const input = params.imageBase64
    ? [
        { type: 'text' as const, text: params.prompt },
        {
          type: 'image' as const,
          data: params.imageBase64,
          mime_type: params.mimeType || 'image/jpeg',
        },
      ]
    : params.prompt;

  const interaction = await ai.interactions.create({
    model: config.model,
    store: false,
    ...(params.useSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
    system_instruction: params.systemInstruction,
    input,
  });

  return {
    text: interaction.output_text || '{}',
    sources: extractGeminiSources(interaction),
    provider: 'gemini',
  };
}

async function callAnthropicMessages(
  config: ResolvedAiConfig,
  params: UniversalAiCallParams
): Promise<UniversalAiResult> {
  const content: Array<Record<string, unknown>> = [];
  if (params.imageBase64) {
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: params.mimeType || 'image/jpeg',
        data: params.imageBase64,
      },
    });
  }
  content.push({ type: 'text', text: params.prompt });

  const resp = await fetch(`${config.baseUrl || 'https://api.anthropic.com/v1'}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 2048,
      system: params.systemInstruction,
      messages: [{ role: 'user', content }],
    }),
  });

  if (!resp.ok) {
    throw new Error(`Anthropic API status ${resp.status}`);
  }

  const data = (await resp.json()) as {
    content?: Array<{ type?: string; text?: string }>;
  };
  const text = (data.content || [])
    .filter((b) => b.type === 'text' && typeof b.text === 'string')
    .map((b) => b.text)
    .join('')
    .trim();

  return { text: text || '{}', sources: [], provider: 'anthropic' };
}

async function callOpenAiCompatible(
  config: ResolvedAiConfig,
  params: UniversalAiCallParams
): Promise<UniversalAiResult> {
  const base = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;

  const userContent = params.imageBase64
    ? [
        { type: 'text', text: params.prompt },
        {
          type: 'image_url',
          image_url: {
            url: `data:${params.mimeType || 'image/jpeg'};base64,${params.imageBase64}`,
          },
        },
      ]
    : params.prompt;

  const headers: Record<string, string> = {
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
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: userContent },
      ],
    }),
  });

  if (!resp.ok) {
    throw new Error(`${config.label} API status ${resp.status}`);
  }

  const data = (await resp.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
  };
  const rawContent = data.choices?.[0]?.message?.content;
  const text =
    typeof rawContent === 'string'
      ? rawContent.trim()
      : Array.isArray(rawContent)
        ? rawContent
            .map((part) => (typeof part?.text === 'string' ? part.text : ''))
            .join('')
            .trim()
        : '';

  return { text: text || '{}', sources: [], provider: config.provider };
}

export async function invokeUniversalAi(
  config: ResolvedAiConfig,
  params: UniversalAiCallParams
): Promise<UniversalAiResult> {
  if (config.provider === 'gemini') {
    return callGeminiSdk(config, params);
  }
  if (config.provider === 'anthropic') {
    return callAnthropicMessages(config, params);
  }
  return callOpenAiCompatible(config, params);
}
