import { expect, it } from 'vitest';
import { renderRoute } from '../src/entry-server';
import { parseRoute } from '../src/lib/appRoute';
import { mapAngles } from '../src/data/angleGuides';

it.each([
  ['venus-mc', 'Venus', 'MC'], ['jupiter-ac', 'Jupiter', 'ASC'],
  ['sun-mc', 'Sun', 'MC'], ['saturn-ic', 'Saturn', 'IC'], ['moon-dc', 'Moon', 'DSC'],
])('serves %s with an isolated globe link and computed example', (slug, planet, angle) => {
  const path = `/${slug}-line`;
  expect(parseRoute(`${path}/`)).toBe(path);
  const { html, meta } = renderRoute(path);
  expect(meta.canonical).toBe(`https://mapyourstars.com${path}/`);
  expect(meta.jsonLd.map(item => item['@type'])).toEqual(['BreadcrumbList', 'Article']);
  expect(html.match(/<h1\b/g)).toHaveLength(1);
  expect(html).toContain(`/?planet=${planet}&amp;angle=${angle}`);
  expect(html).toMatch(/\d+ km/);
  expect([...mapAngles(angle)]).toEqual([angle]);
});

it('preserves four angles for legacy and malformed links', () => {
  for (const value of [null, '', 'bogus', 'MC,IC']) expect(mapAngles(value).size).toBe(4);
});
