import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ANGLES, PLANETS, distanceToLineKm, orbWeight } from '../src/engine/astrocartography';
import { MethodologyPage } from '../src/pages/MethodologyPage';
import { getRouteMeta, ROUTES_MANIFEST } from '../src/seo/routesManifest';

describe('Methodology and the standalone glossary', () => {
  it('keeps the embed out of the atlas route set and describes the existing canonical as AboutPage', () => {
    expect(ROUTES_MANIFEST).toHaveLength(62);
    expect(getRouteMeta('/embed/line-glossary/')).toBeFalsy();
    expect(getRouteMeta('/widgets/line-glossary/')).toBeFalsy();
    const method = getRouteMeta('/methodology/')!;
    expect(method.canonical).toBe('https://mapyourstars.com/methodology/');
    const pages = method.jsonLd.filter(item => item['@type'] === 'AboutPage');
    expect(pages).toHaveLength(1);
    expect(pages[0]).toMatchObject({
      '@context': 'https://schema.org', url: method.canonical, dateModified: method.lastmod,
      about: { '@type': 'WebApplication', url: 'https://mapyourstars.com/' },
    });
    const html = renderToStaticMarkup(createElement(MethodologyPage));
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(`<h1>${pages[0].name}</h1>`);
    expect(html).toContain('entertainment and self-reflection');
    expect(html).toContain('02:00, 06:00, 10:00, 14:00, 18:00, 22:00');
    expect(html.match(/<th scope="row">/g)).toHaveLength(PLANETS.length + ANGLES.length);
    expect(html).toContain('href="/embed/line-glossary/"');
  });

  it('matches the four illustrated equator crossings and the raised-cosine scale', () => {
    const crossing = { MC: 30, IC: -150, ASC: -60, DSC: 120 };
    for (const angle of ANGLES) {
      const line = {
        planet: 'Venus' as const, angle, id: `Venus-${angle}`, segments: [],
        raHours: 10, gmstHours: 8, decDeg: 0,
      };
      expect(distanceToLineKm(0, crossing[angle], line)).toBeCloseTo(0, 6);
      expect(distanceToLineKm(0, crossing[angle] + 180, line)).toBeGreaterThan(10000);
    }
    expect(orbWeight(175)).toBeCloseTo(0.5, 12);
    expect([0, 350, 500].map(distance => orbWeight(distance))).toEqual([1, 0, 0]);
  });
});
