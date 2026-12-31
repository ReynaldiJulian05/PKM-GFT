export async function onRequestGet() {
  return new Response(
    JSON.stringify({
      ok: true,
      service: 'nutri-lokal-cf-pages',
      recipeOfficialProxyConfigured: true,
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
