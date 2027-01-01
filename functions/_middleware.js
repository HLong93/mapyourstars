// Pages _headers matches paths, not query strings or credentials. Only opt in
// after Pages has resolved a marked, public document. Never cache API output.
export async function onRequest({ request, next }) {
  const url = new URL(request.url);
  if (url.pathname === '/refund' || url.pathname === '/refund/') {
    const location = `/terms/${url.search}#refunds`;
    return new Response(null, {
      status: 308,
      headers: {
        Location: location,
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex, follow',
      },
    });
  }
  if (/^\/(api|metrics|embed|widgets)(\/|$)/.test(url.pathname)) return next();

  const response = await next();
  const headers = new Headers(response.headers);
  const documentPath = headers.get('X-Static-Document');
  headers.delete('X-Static-Document');
  const cacheable = documentPath === url.pathname && response.status === 200 &&
    headers.get('Content-Type')?.startsWith('text/html') &&
    ['GET', 'HEAD'].includes(request.method) && !url.search &&
    !['cookie', 'authorization', 'range', 'upgrade'].some(key => request.headers.has(key)) &&
    !headers.has('Set-Cookie') && !/private|no-store/i.test(headers.get('Cache-Control') ?? '') &&
    !/cookie|authorization|\*/i.test(headers.get('Vary') ?? '');

  if (cacheable) {
    headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
    headers.set('Cloudflare-CDN-Cache-Control', `public, max-age=${url.pathname === '/' ? 300 : 1800}`);
  } else {
    headers.set('Cache-Control', 'private, no-store');
    headers.delete('Cloudflare-CDN-Cache-Control');
  }
  if (response.status === 404) headers.set('X-Robots-Tag', 'noindex, follow');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
