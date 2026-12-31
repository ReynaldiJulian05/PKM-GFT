export async function onRequestGet({ env }) {
  const apiKey = env?.GEMINI_API_KEY;
  const geminiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
  return new Response(
    JSON.stringify({
      ok: true,
      service: 'nutri-lokal-cf-pages',
      version: '4.1',
      recipeOfficialProxyConfigured: true,
      geminiConfigured,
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
