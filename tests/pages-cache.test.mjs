import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/_middleware.js';

const cdn = 'Cloudflare-CDN-Cache-Control';
function serve(path, request = {}, headers = {}, status = 200) {
  return onRequest({
    request: new Request(`https://mapyourstars.com${path}`, request),
    next: async () => new Response(null, { status, headers: {
      'Content-Type': 'text/html; charset=utf-8', 'X-Static-Document': '/lines/', ...headers,
    } }),
  });
}

test('only marked, anonymous HTML gets a CDN TTL; browsers revalidate', async () => {
  for (const method of ['GET', 'HEAD']) {
    for (const [path, ttl] of [
      ['/', 300],
      ['/lines/', 1800],
      ['/compare-cities/lisbon-vs-tokyo/', 1800],
      ['/compare-cities/tokyo-vs-new-york/', 1800],
    ]) {
      const { headers } = await serve(path, { method }, { 'X-Static-Document': path });
      assert.equal(headers.get(cdn), `public, max-age=${ttl}`);
      assert.equal(headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
      assert.equal(headers.has('X-Static-Document'), false);
    }
  }
});

test('queries, credentials, non-document requests and unsafe responses bypass shared storage', async () => {
  const cases = [
    ['/lines/?preset=sample'], ['/compare-cities/?pair=tokyo-vs-new-york'], ['/checkout/'], ['/lines/', { method: 'POST' }],
    ...['Cookie', 'Authorization', 'Range', 'Upgrade'].map(key => ['/lines/', { headers: { [key]: 'test' } }]),
    ...[308, 404, 500].map(status => ['/lines/', {}, {}, status]),
    ...[{ 'Set-Cookie': 'test=1' }, { Vary: 'Cookie' }, { 'Content-Type': 'application/json' },
      { 'Cache-Control': 'private' }, { 'Cache-Control': 'no-store' }].map(headers => ['/lines/', {}, headers]),
  ];
  for (const args of cases) {
    const { headers, status } = await serve(...args);
    assert.equal(headers.get('Cache-Control'), 'private, no-store');
    assert.equal(headers.has(cdn), false);
    if (status === 404) assert.equal(headers.get('X-Robots-Tag'), 'noindex, follow');
  }
});

test('payment, event, analytics and glossary handlers keep ownership of responses', async () => {
  for (const path of ['/api/pay/account', '/api/_site/events', '/metrics/healthy', '/embed/line-glossary/', '/widgets/line-glossary/']) {
    const response = new Response(null, { headers: { 'Cache-Control': 'private, no-store' } });
    const request = new Request(`https://mapyourstars.com${path}`);
    assert.equal(await onRequest({ request, next: () => response }), response);
  }
});
