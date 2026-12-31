export async function onRequestPost({ request, env }) {
  const apiKey = env?.GEMINI_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Layanan AI server belum dikonfigurasi di Cloudflare Pages Environment Variables (GEMINI_API_KEY).',
      }),
      { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Payload JSON tidak valid.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const { prompt, systemInstruction, imageBase64, imageMimeType, useSearch } = body || {};
  if (!prompt || typeof prompt !== 'string') {
    return new Response(JSON.stringify({ ok: false, error: 'Parameter prompt wajib diisi.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const parts = [{ text: prompt }];
  if (imageBase64 && typeof imageBase64 === 'string') {
    parts.push({
      inline_data: {
        mime_type: typeof imageMimeType === 'string' && imageMimeType.startsWith('image/') ? imageMimeType : 'image/jpeg',
        data: imageBase64.replace(/^data:[^;]+;base64,/, ''),
      },
    });
  }

  const payload = {
    contents: [{ role: 'user', parts }],
    ...(systemInstruction ? { system_instruction: { parts: [{ text: String(systemInstruction) }] } } : {}),
    ...(useSearch ? { tools: [{ google_search: {} }] } : {}),
  };

  try {
    const resp = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
      }
    );

    const data = await resp.json();
    if (!resp.ok) {
      return new Response(
        JSON.stringify({ ok: false, error: data?.error?.message || 'Gagal menghubungi layanan Gemini.' }),
        { status: resp.status, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
      );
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

    return new Response(JSON.stringify({ ok: true, text, sources }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Gagal memproses permintaan Gemini di server.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
}
