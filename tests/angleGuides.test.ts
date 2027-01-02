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

  it('adds contextual Section 2 body links on all 5 parent planet guides and upgrades angles-explained anchors', () => {
    for (const [slug, planet, angle] of cases) {
      const parent = `/lines/${planet.toLowerCase()}-line/`;
      const html = renderRoute(parent).html.replaceAll('<!-- -->', '');
      const sectionStart = html.indexOf('id="angles-deep-heading"');
      const sectionEnd = html.indexOf('id="orb-decay-heading"');
      expect(sectionStart).toBeGreaterThan(-1);
      expect(sectionEnd).toBeGreaterThan(sectionStart);
      const section2 = html.slice(sectionStart, sectionEnd);
      expect(section2).toContain(`href="/lines/${slug}/"`);
      expect(section2).toContain(`Read the ${planet} ${angle}`);
      if (slug === 'jupiter-asc') {
        expect(section2).toContain('Jupiter ASC (AC) rising line guide');
      }
      const { meta } = renderRoute(`/lines/${slug}/`);
      expect(meta.title.length).toBeLessThanOrEqual(60);
      expect(meta.description.length).toBeGreaterThanOrEqual(139);
      expect(meta.description.length).toBeLessThanOrEqual(154);
      expect(meta.description).toContain('For reflection only.');
      expect(meta.lastmod).toBe('2027-01-02');
      // Ensure h1 headline remains intact while seoTitle drives <title>
      expect(renderRoute(`/lines/${slug}/`).html).toContain('<h1>');
    }

    for (const nonAnglePlanet of ['moon', 'mercury', 'mars', 'uranus', 'neptune', 'chiron', 'north-node']) {
      const html = renderRoute(`/lines/${nonAnglePlanet}-line/`).html.replaceAll('<!-- -->', '');
      const sectionStart = html.indexOf('id="angles-deep-heading"');
      const sectionEnd = html.indexOf('id="orb-decay-heading"');
      const section2 = html.slice(sectionStart, sectionEnd);
      expect(section2).not.toContain('mys-angle-card__guide-link');
    }

    const explainedHtml = renderRoute('/astrocartography-angles-explained/').html.replaceAll('<!-- -->', '');
    expect(explainedHtml).not.toContain('>Case study<');
    for (const [, planet, angle] of cases) {
      expect(explainedHtml).toContain(`Read ${planet} ${angle} guide`);
    }

    // Verify CTR title/meta/lastmod on the 5 refreshed parent/tool pages
    for (const refreshed of [
      '/best-places-to-live-astrology/',
      '/lines/mercury-line/',
      '/lines/chiron-line/',
      '/lines/jupiter-line/',
      '/lines/venus-line/',
    ]) {
      const { meta } = renderRoute(refreshed);
      expect(meta.title.length, refreshed).toBeLessThanOrEqual(60);
      expect(meta.description.length, refreshed).toBeGreaterThanOrEqual(139);
      expect(meta.description.length, refreshed).toBeLessThanOrEqual(154);
      expect(meta.description, refreshed).toContain('For reflection only.');
      expect(meta.lastmod, refreshed).toBe('2027-01-02');
    }
  });

  it('requires a valid planet and accepts common horizon abbreviations', () => {
    for (const query of ['angle=MC', 'planet=unknown&angle=ASC']) expect(planetFilter(new URLSearchParams(query))).toBeNull();
    for (const [input, angle] of [['dc', 'DSC'], ['DS', 'DSC'], ['AC', 'ASC'], ['ic', 'IC']]) {
      expect(planetFilter(new URLSearchParams(`planet=Sun&angle=${input}`))?.angles).toEqual([angle]);
    }
  });
});
