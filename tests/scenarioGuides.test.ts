import { expect, it } from 'vitest';
import { renderRoute } from '../src/entry-server';
import { parseRoute } from '../src/lib/appRoute';
import { computePlanetaryLines, distanceToLineKm } from '../src/engine';
import cities from '../src/data/relocationCities.json';

const lines = computePlanetaryLines(new Date('2000-01-01T12:00:00Z'));
it.each([
  ['astrocartography-for-career', 'Sun', 'MC', ['new-york', 'london']],
  ['astrocartography-vs-relocation-chart', 'Moon', 'IC', ['lisbon', 'tokyo']],
  ['astrocartography-for-travel', 'Venus', 'ASC', ['paris', 'barcelona', 'lisbon']],
  ['best-cities-for-jupiter-line', 'Jupiter', 'ASC', []],
  ['astrocartography-for-education', 'Mercury', 'MC', ['toronto', 'sydney', 'singapore']],
] as const)('renders %s with ordered engine distances and two inbound links', (slug, planet, angle, ids) => {
  const path = `/${slug}/`;
  expect(parseRoute(path)).toBe(`/${slug}`);
  const { html: raw, meta } = renderRoute(path);
  const html = raw.replaceAll('<!-- -->', '');
  expect(meta.canonical).toBe(`https://mapyourstars.com${path}`);
  expect(meta.jsonLd.map(item => item['@type'])).toEqual(['BreadcrumbList', 'Article']);
  expect(html).toContain(`href="/?planet=${planet}&amp;angle=${angle}"`);
  expect(html).toContain('Distances describe geometry, not predictions.');
  for (const source of ['/lines/', `/lines/${planet.toLowerCase()}-line/`]) {
    expect(renderRoute(source).html).toContain(`href="${path}"`);
  }
  const line = lines.find(l => l.id === `${planet}-${angle}`)!;
  const rows = cities.map(c => ({ ...c, km: distanceToLineKm(c.lat, c.lon, line) }));
  const expected = ids.length ? ids.map(id => rows.find(c => c.id === id)!) :
    rows.sort((a, b) => a.km - b.km || (a.id < b.id ? -1 : 1)).slice(0, 5);
  expect([...html.matchAll(/<th scope="row">([^<]+)<\/th><td>(\d+) km<\/td>/g)].map(m => m.slice(1)))
    .toEqual(expected.map(c => [`${c.name}, ${c.country}`, String(Math.round(c.km))]));
});
