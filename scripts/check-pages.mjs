// Run after `npm run build` against local `wrangler pages dev dist --local`.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const port = Number(process.argv[2] ?? 8788);
const base = `http://127.0.0.1:${port}`;
const cdn = 'Cloudflare-CDN-Cache-Control';
const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
const paths = [...sitemap.matchAll(/<loc>https:\/\/mapyourstars\.com(\/[^<]*)<\/loc>/g)].map(m => m[1]);
assert.equal(new Set(paths).size, 39);
assert.equal(paths.filter(path => path === '/astrocartography-angles-explained/').length, 1);
paths.push('/privacy/', '/terms/');

async function check(path, status, options) {
  const response = await fetch(base + path, { ...options, redirect: 'manual' });
  assert.equal(response.status, status, path);
  return response;
}
function noStore(response) {
  assert.match(response.headers.get('Cache-Control') ?? '', /no-store/, response.url);
  assert.equal(response.headers.has(cdn), false, response.url);
}

for (const path of paths) {
  assert.ok(path.endsWith('/'));
  const response = await check(path, 200);
  assert.equal(response.headers.get(cdn), `public, max-age=${path === '/' ? 300 : 1800}`, path);
  const html = await response.text();
  const url = `https://mapyourstars.com${path}`;
  assert.ok(html.includes(`rel="canonical" href="${url}"`), path);
  assert.ok(html.includes(`property="og:url" content="${url}"`), path);
  for (const key of ['og:image', 'og:description', 'twitter:image', 'twitter:description']) {
    assert.equal(html.split(`="${key}"`).length, 2, `${path}: ${key}`);
  }
  for (const [, href] of html.matchAll(/<a\b[^>]*\shref="(\/[^"?#]*)/g)) {
    assert.ok(paths.includes(href) || href.startsWith('/api/') || href === '/embed/line-glossary/' || href === '/widgets/line-glossary/', `${path}: ${href}`);
  }
  if (path !== '/') {
    const redirect = await check(path.slice(0, -1) + '?test=slash', 308);
    assert.equal(new URL(redirect.headers.get('Location'), base).href, base + path + '?test=slash');
    noStore(redirect);
  }
  noStore(await check(path + '?test=private', 200, { method: 'HEAD' }));
}
console.log('39 canonical documents + 2 legal pages, redirects, links, query bypass and social tags OK');

for (const path of [
  '/seo-check-154', '/lines/not-a-planet/', '/celebrities/missing/', '/unknown/deep/path',
  '/compare-cities/tokyo-vs-lisbon/', '/compare-cities/new-york-vs-tokyo/',
  '/compare-cities/lisbon-vs-lisbon/', '/compare-cities/london-vs-paris/',
]) {
  const res = await check(path, 404);
  noStore(res);
  assert.match(res.headers.get('X-Robots-Tag'), /noindex/);
  const html = await res.text();
  assert.ok(html.includes('Page not found') && !html.includes('rel="canonical"'));
}
for (const key of ['Cookie', 'Authorization']) {
  noStore(await check('/lines/', 200, { headers: { [key]: 'test=1' } }));
}
noStore(await check('/?preset=frida-kahlo', 200));
noStore(await check('/api/pay/plan', 200));
noStore(await check('/api/_site/events', 403, { method: 'POST', headers: { DNT: '1' } }));
const key = await check('/indexnow-key.txt', 200);
assert.equal(await key.text(), readFileSync('public/indexnow-key.txt', 'utf8'));
noStore(key);
for (const path of ['/robots.txt', '/sitemap.xml', '/mapyourstars-home-og-v1.png', '/mapyourstars-tool-og-v1.png',
  '/brand/logo.svg', '/press/mapyourstars-home.png', '/press/mapyourstars-compare.png', '/press/mapyourstars-sample.png']) {
  const res = await check(path, 200);
  if (path.endsWith('.svg')) assert.match(res.headers.get('Content-Type') ?? '', /^image\/svg\+xml\b/i, path);
  if (path.endsWith('.png')) assert.match(res.headers.get('Content-Type') ?? '', /^image\/png\b/i, path);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), readFileSync('dist' + path));
}
for (const file of readdirSync('dist/assets').filter(f => /\.(js|css)$/.test(f))) {
  const res = await check('/assets/' + file, 200, { method: 'HEAD' });
  assert.match(res.headers.get('Cache-Control'), /immutable/, file);
}
noStore(await check('/assets/missing.js', 404));
noStore(await check('/textures/missing.webp', 404));
await check('/press/missing.png', 404);
console.log('404, credential bypass, API boundaries, IndexNow, static resources and bundle caching OK');
