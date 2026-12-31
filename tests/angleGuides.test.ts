import { describe, expect, it } from 'vitest';
import { renderRoute } from '../src/entry-server';
import { parseRoute, planetFilter } from '../src/lib/appRoute';
import { computePlanetaryLines, distanceToLineKm } from '../src/engine';
import cities from '../src/data/relocationCities.json';

const cases = [
  ['venus-dsc', 'Venus', 'DSC', 'stockholm'],
  ['jupiter-asc', 'Jupiter', 'ASC', 'windhoek'],
  ['sun-mc', 'Sun', 'MC', 'london'],
  ['saturn-ic', 'Saturn', 'IC', 'halifax'],
  ['pluto-mc', 'Pluto', 'MC', 'recife'],
] as const;

describe('single-angle guides', () => {
  it.each(cases)('publishes %s with a reproducible example and a working filter', (slug, planet, angle, cityId) => {
    const path = `/lines/${slug}`;
    const href = `/?planet=${planet}&angle=${angle}`;
    expect(parseRoute(`${path}/`)).toBe(path);
    expect(parseRoute(href)).toBe('/');
    const { html: raw, meta } = renderRoute(`${path}/`);
    const html = raw.replaceAll('<!-- -->', '');
    expect(meta.canonical).toBe(`https://mapyourstars.com${path}/`);
    expect(meta.title).toContain(`${planet} ${angle}`);
    expect(meta.jsonLd).toContainEqual(expect.objectContaining({ '@type': 'Article', mainEntityOfPage: meta.canonical }));
    expect(meta.jsonLd).toContainEqual(expect.objectContaining({ '@type': 'BreadcrumbList' }));
    expect(html).toContain(`href="${href.replace('&', '&amp;')}"`);
    expect(html).toContain('2000-01-01T12:00:00Z');
    const city = cities.find(c => c.id === cityId)!;
    const line = computePlanetaryLines(new Date('2000-01-01T12:00:00Z')).find(l => l.id === `${planet}-${angle}`)!;
    expect(html).toContain(city.name);
    expect(html).toContain(`${Math.round(distanceToLineKm(city.lat, city.lon, line))} km`);
    const parent = `/lines/${planet.toLowerCase()}-line/`;
    expect(html).toContain(`href="${parent}"`);
    for (const source of [parent, '/lines/', '/']) expect(renderRoute(source).html).toContain(`href="${path}/"`);
    for (const [other] of cases) if (other !== slug) expect(html).toContain(`href="/lines/${other}/"`);
    expect(planetFilter(new URL(href, meta.canonical).searchParams)).toEqual({ planet, angles: [angle] });
  });

  it('links the reading guide to both methods and the independent comparison', () => {
    const { html } = renderRoute('/how-to-read-astrocartography-map/');
    expect(html).toContain('href="/methodology/"');
    expect(html).toContain('href="/vs-astro-com/"');
  });

  it('keeps unknown guides out of both routers', () => {
    expect(parseRoute('/lines/venus-mc/')).toBeNull();
    expect(() => renderRoute('/lines/venus-mc/')).toThrow('Unknown prerender route');
  });

  it.each(['', '&angle=', '&angle=wrong', '&angle=MC%2CIC', '&angle=constructor'])('keeps all four angles for legacy or invalid query %s', tail => {
    expect(planetFilter(new URLSearchParams(`planet=Venus${tail}`))).toEqual({ planet: 'Venus', angles: ['MC', 'IC', 'ASC', 'DSC'] });
  });

  it('requires a valid planet and accepts common horizon abbreviations', () => {
    for (const query of ['angle=MC', 'planet=unknown&angle=ASC']) expect(planetFilter(new URLSearchParams(query))).toBeNull();
    for (const [input, angle] of [['dc', 'DSC'], ['DS', 'DSC'], ['AC', 'ASC'], ['ic', 'IC']]) {
      expect(planetFilter(new URLSearchParams(`planet=Sun&angle=${input}`))?.angles).toEqual([angle]);
    }
  });
});
