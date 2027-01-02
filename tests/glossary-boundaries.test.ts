import { describe, expect, it, vi } from 'vitest';
import { onRequest as card } from '../functions/embed/line-glossary';
import { onRequest as publisher } from '../functions/widgets/line-glossary';
import { APP_ROUTES, parseRoute } from '../src/lib/appRoute';
import { isLocalizedDocument } from '../src/seo/homeLocales';
import { ROUTES_MANIFEST } from '../src/seo/routesManifest';

describe('editorial navigation', () => {
  it('recognizes every English atlas route, including canonical slashes and map queries', () => {
    const spaRoutes = ROUTES_MANIFEST.filter(route => !isLocalizedDocument(route.path));
    expect(APP_ROUTES).toEqual(new Set(spaRoutes.map(route => route.path)));
    for (const { path, canonical } of spaRoutes) {
      expect(parseRoute(path)).toBe(path);
      expect(parseRoute(new URL(canonical).pathname)).toBe(path);
    }
    expect(parseRoute('/?planet=Venus')).toBe('/');
  });

  it('leaves independent documents, translated homes, unregistered paths and external links to the browser', () => {
    for (const href of [
      '/widgets/line-glossary/', '/embed/line-glossary/', '/privacy/', '/terms/?from=guide',
      '/es/', '/de/', '/fr/', '/ja/', '/pt/',
      '/es/donde-vivir-astrologia/', '/pt/melhores-cidades-astrologia/',
      '/es/astrocartografia-amor/', '/pt/astrocartografia-amor/',
      '/es/comparar-ciudades/', '/pt/comparar-cidades/',
      '/lines/missing/', '/celebrities/missing', '/methodology/not-a-page/', '/assets/missing.js',
      '/missing', '//example.org/', 'https://example.org/lines/', '#angles', '/lines/?from=guide#angles', '',
    ]) expect(parseRoute(href), href).toBeNull();
  });
});

for (const [path, handler] of [['/embed/line-glossary/', card], ['/widgets/line-glossary/', publisher]] as const) {
  describe(path, () => {
    const url = `https://mapyourstars.com${path}`;
    it.each(['GET', 'HEAD'])('isolates %s asset requests even when the browser sends credentials', async method => {
      const request = new Request(`${url}?ignored=1`, {
        method, headers: { Cookie: 'fixture=synthetic', Authorization: 'Bearer fixture', Referer: 'https://example.org/' },
      });
      const fetch = vi.fn(async (asset: Request) => {
        expect(asset.url).toBe(url);
        expect(asset.method).toBe(method);
        expect([...asset.headers.keys()]).toEqual([]);
        const headers = new Headers({ 'Content-Security-Policy': "connect-src 'none'" });
        headers.append('Set-Cookie', 'one=test');
        headers.append('Set-Cookie', 'two=test');
        return new Response(method === 'GET' ? 'static' : null, { headers });
      });
      const response = await handler({ request, env: { ASSETS: { fetch } } });
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(response.headers.has('Set-Cookie')).toBe(false);
      expect(response.headers.get('Content-Security-Policy')).toBe("connect-src 'none'");
      expect(await response.text()).toBe(method === 'GET' ? 'static' : '');
    });

    it('does not forward writes', async () => {
      const fetch = vi.fn();
      const request = new Request(url, { method: 'POST', body: 'fixture' });
      const response = await handler({ request, env: { ASSETS: { fetch } } });
      expect(response.status).toBe(405);
      expect(fetch).not.toHaveBeenCalled();
    });
  });
}
