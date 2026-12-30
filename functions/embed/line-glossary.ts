interface GlossaryContext {
  request: Request;
  env: { ASSETS: { fetch(request: Request): Promise<Response> } };
}

// An iframe's first navigation can carry existing site cookies before any card
// code runs. Never forward the incoming headers or query to the static asset.
export async function onRequest({ request, env }: GlossaryContext): Promise<Response> {
  const { method } = request;
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const url = new URL(request.url);
  url.search = '';
  const asset = await env.ASSETS.fetch(new Request(url, { method, redirect: 'manual' }));
  const response = new Response(asset.body, asset);
  response.headers.delete('Set-Cookie');
  return response;
}
