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
  return { ok: true, url: parsed.toString() };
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

async function callGeminiRest({ apiKey, prompt, systemInstruction, imageBase64, mimeType, useSearch }) {
  const parts = [{ text: prompt }];
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg',
        data: String(imageBase64).replace(/^data:[^;]+;base64,/, ''),
      },
    });
  }

  const payload = {
    contents: [{ role: 'user', parts }],
    ...(systemInstruction ? { system_instruction: { parts: [{ text: String(systemInstruction) }] } } : {}),
    ...(useSearch ? { tools: [{ google_search: {} }] } : {}),
  };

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
    throw new Error(data?.error?.message || `Gemini API status ${resp.status}`);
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

export async function onRequestPost({ request, env }) {
  const apiKey = env?.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return jsonResp(
      {
        ok: false,
        error: 'Layanan AI server belum dikonfigurasi di Cloudflare Pages Environment Variables (GEMINI_API_KEY).',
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
      const { text, sources } = await callGeminiRest({
        apiKey,
        useSearch: true,
        systemInstruction:
          'Anda adalah asisten kuliner Indonesia dan ahli gizi. Cari resep masakan Indonesia populer sesuai kata kunci pengguna menggunakan Google Search. Kembalikan HANYA JSON valid dengan format: {"recipes":[{"title":"...","sourceName":"...","sourceUrl":"...","servings":4,"summary":"...","ingredients":["200 g ...","1 sdm ..."],"steps":["Langkah 1..."]}]}. Maksimal 3 resep yang bahan dan takarannya jelas dalam satuan Indonesia (g, ml, sdm, sdt, siung, butir). Jangan mengarang URL palsu.',
        prompt: `Carikan maksimal 3 resep masakan Indonesia yang jelas takaran bahannya untuk: "${query}". Kembalikan JSON saja.`,
      });
      const parsed = parseJsonFromModelText(text || '{}');
      return jsonResp({
        ok: true,
        recipes: Array.isArray(parsed.recipes) ? parsed.recipes : [],
        sources,
      });
    }

    if (action === 'extract-url') {
      const checked = validatePublicHttpUrl(body?.url);
      if (!checked.ok) {
        return jsonResp({ ok: false, error: checked.reason }, 400);
      }
      const { text, sources } = await callGeminiRest({
        apiKey,
        useSearch: true,
        systemInstruction:
          'Anda membantu mengekstrak daftar bahan bertakaran dan langkah memasak dari tautan resep Indonesia. Gunakan Google Search untuk menemukan judul & resep yang paling sesuai dengan URL/slug tersebut. Kembalikan HANYA JSON valid: {"title":"...","servings":4,"ingredients":["..."],"steps":["..."],"note":"..."}.',
        prompt: `Bantu carikan resep yang sesuai dengan tautan ini: ${checked.url}. Kembalikan daftar bahan lengkap dengan takaran satuan Indonesia dan langkah memasaknya dalam JSON.`,
      });
      const recipe = parseJsonFromModelText(text || '{}');
      return jsonResp({ ok: true, recipe, sources });
    }

    if (action === 'ocr-recipe') {
      const imageBase64 = String(body?.imageBase64 || '').replace(/^data:[^;]+;base64,/, '');
      const mimeType = String(body?.mimeType || body?.imageMimeType || 'image/jpeg');
      if (!imageBase64 || !mimeType.startsWith('image/')) {
        return jsonResp({ ok: false, error: 'Unggah berkas foto/gambar resep yang valid.' }, 400);
      }
      const { text } = await callGeminiRest({
        apiKey,
        imageBase64,
        mimeType,
        systemInstruction:
          'Anda adalah pembaca OCR resep masakan Indonesia. Baca foto buku resep atau tangkapan layar Cookpad/aplikasi resep dengan sangat teliti. Kembalikan HANYA JSON valid: {"title":"...","servings":4,"ingredients":["200 g tepung tapioka","..."],"steps":["Langkah 1..."]}. Jangan mengarang bahan yang tidak ada di gambar.',
        prompt: 'Ekstrak judul resep, jumlah porsi, daftar bahan bertakaran, dan langkah memasak dari gambar ini ke dalam JSON.',
      });
      const recipe = parseJsonFromModelText(text || '{}');
      return jsonResp({ ok: true, recipe });
    }

    if (action === 'ocr-label') {
      const imageBase64 = String(body?.imageBase64 || '').replace(/^data:[^;]+;base64,/, '');
      const mimeType = String(body?.mimeType || body?.imageMimeType || 'image/jpeg');
      if (!imageBase64 || !mimeType.startsWith('image/')) {
        return jsonResp({ ok: false, error: 'Unggah foto label Informasi Nilai Gizi yang valid.' }, 400);
      }
      const { text } = await callGeminiRest({
        apiKey,
        imageBase64,
        mimeType,
        systemInstruction:
          'Anda adalah pembaca OCR Informasi Nilai Gizi (ING) dan nomor izin edar BPOM RI (MD/ML/P-IRT) pada kemasan pangan Indonesia. PENTING: jika suatu zat gizi tidak tercantum pada foto label, isi null (BUKAN 0). Hanya isi 0 jika memang tertulis 0 pada kemasan. Jangan mengarang nomor BPOM. Kembalikan HANYA JSON valid: {"productName":"...","brand":"...","bpomNumber":null,"servingSizeG":null,"composition":"","nutrientsPerServing":{"energy":null,"fat":null,"satFat":null,"protein":null,"carbs":null,"fiber":null,"sugar":null,"sodium":null,"calcium":null,"iron":null}}.',
        prompt: 'Baca nama produk, merek, nomor BPOM RI (jika terlihat), takaran saji (gram/ml), daftar komposisi, dan nilai gizi per takaran saji dari foto kemasan ini.',
      });
      const labelData = parseJsonFromModelText(text || '{}');
      return jsonResp({ ok: true, labelData });
    }

    return jsonResp(
      { ok: false, error: 'Aksi AI tidak dikenali. Gunakan search-recipes, extract-url, ocr-recipe, atau ocr-label.' },
      400
    );
  } catch {
    return jsonResp({ ok: false, error: 'Gagal memproses permintaan AI di server saat ini.' }, 500);
  }
}
