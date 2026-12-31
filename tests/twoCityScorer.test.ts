import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ANGLES, PLANETS, computePlanetaryLines, scoreCity } from '../src/engine/astrocartography';
import type { CityLocation, Planet, PlanetaryLine } from '../src/engine/types';
import { createScorer, pairError, resolveBirth, type CityReading } from '../src/engine/twoCityScorer';
import { renderRoute } from '../src/entry-server';
import CompareCitiesPage from '../src/pages/CompareCitiesPage';
import { getRouteMeta, TOOL_FAQS } from '../src/seo/routesManifest';

function city(lon: number, lat = 0, id = `${lat}:${lon}`): CityLocation {
  return { id, name: 'Victoria', country: 'Test', lat, lon };
}

// Put all other bodies 45° from the equatorial test points; use no drawn polylines.
function fixture(body: Planet = 'Jupiter', subLon = 0): PlanetaryLine[] {
  return PLANETS.flatMap(planet => ANGLES.map(angle => ({
    planet, angle, id: `${planet}-${angle}`, decDeg: 0, gmstHours: 0,
    raHours: (planet === body ? subLon : 45) / 15, segments: [],
  })));
}

const distance = (reading: CityReading, id: string) => reading.distances.find(line => line.id === id)!;
const ny = { birthDate: '2024-11-03', birthTime: '01:30', tz: 'America/New_York' };

describe('two-city birth moment', () => {
  it('blocks skipped clocks and requires a selection between the two exact UTC candidates', () => {
    expect(resolveBirth({ ...ny, birthDate: '2024-03-10', birthTime: '02:30' })).toEqual({ kind: 'gap' });
    const candidates = ['2024-11-03T05:30:00.000Z', '2024-11-03T06:30:00.000Z'];
    expect(resolveBirth(ny)).toMatchObject({ kind: 'fold', time: {
      ambiguousUtcCandidates: candidates, ambiguousOffsetsMinutes: [-240, -300],
    } });
    expect(resolveBirth(ny, 'earlier')).toMatchObject({ kind: 'ready', time: { utcIso: candidates[0] } });
    expect(resolveBirth(ny, 'later')).toMatchObject({ kind: 'ready', time: { utcIso: candidates[1] } });
  });

  it.each([{ birthTime: '' }, { birthTime: '24:00' }, { birthTime: '12:34:56' }, { tz: '' },
    { tz: '+08:00' }, { tz: 'Not/AZone' }, { birthDate: '2023-02-29' }])('rejects invalid inputs without returning raw data (%#)', change => {
    expect(resolveBirth({ ...ny, ...change })).toEqual({ kind: 'invalid' });
  });

  it('flags historical rules and refuses future birth times', () => {
    expect(resolveBirth({ ...ny, birthDate: '1964-06-01' })).toMatchObject({ kind: 'ready', time: { isPre1970: true } });
    expect(resolveBirth({ ...ny, birthDate: '2999-06-01' })).toEqual({ kind: 'future' });
  });
});

describe('two-city scoring boundaries', () => {
  it('uses a single leap-day Sydney birth for both cities and reverses all four signed differences on swap', () => {
    const r = resolveBirth({ birthDate: '2000-02-29', birthTime: '00:00', tz: 'Australia/Sydney' });
    if (r.kind !== 'ready') throw new Error('Expected a unique local midnight');
    expect(r.time.utcIso).toBe('2000-02-28T13:00:00.000Z');
    const lines = computePlanetaryLines(r.time.utcDate);
    const score = createScorer(lines);
    const a = city(151.2073, -33.8678), b = city(-46.6361, -23.5475);
    const pair = score(a, b), swapped = score(b, a);
    for (const reading of [pair.left, pair.right]) {
      expect(reading.scores).toEqual(scoreCity(lines, reading.city).scores);
      expect(reading.distances).toHaveLength(48);
      expect(reading.distances.every(d => Number.isFinite(d.km) && d.km >= 0)).toBe(true);
      expect(reading.nearest.map(d => d.planet)).toEqual(['Sun', 'Venus', 'Jupiter', 'Saturn']);
      for (const line of reading.nearest) {
        expect(line.km).toBe(Math.min(...reading.distances.filter(d => d.planet === line.planet).map(d => d.km)));
      }
    }
    expect(pair.rows.map(r => r.key)).toEqual(['Career', 'Wealth', 'Love', 'Peace']);
    expect(swapped.left).toBe(pair.right);
    expect(swapped.right).toBe(pair.left);
    pair.rows.forEach((row, i) => expect(row.delta + swapped.rows[i].delta).toBe(0));
    expect(score(a, city(12)).left).toBe(pair.left);
  });

  it('allows namesakes and coordinates on the boundary but rejects duplicates, near points and invalid coordinates', () => {
    expect(pairError(city(0), city(1))).toBeNull();
    expect(pairError(city(180, 90), city(-180, -90))).toBeNull();
    expect(pairError(city(0, 0, 'same'), city(2, 0, 'same'))).toBeTruthy();
    expect(pairError(city(0), city(0.00089))).toBeTruthy();
    expect(pairError(city(0), city(0.0009))).toBeNull();
    for (const bad of [city(181), city(2, 91), city(-181), city(-3, -91), city(NaN), city(10, Infinity)]) {
      expect(pairError(city(0), bad)).toBeTruthy();
    }
    expect(() => createScorer(fixture())(city(180), city(-180))).toThrow('INVALID_PAIR');
  });

  it('does not score missing, duplicate, mislabelled or non-finite ephemeris data as neutral', () => {
    const lines = fixture();
    expect(() => createScorer(lines.slice(1))).toThrow('EPHEMERIS_UNAVAILABLE');
    for (const first of [lines[1], { ...lines[0], angle: 'IC' as const, planet: 'Moon' as const }, { ...lines[0], decDeg: NaN }]) {
      expect(() => createScorer([first, ...lines.slice(1)])).toThrow('EPHEMERIS_UNAVAILABLE');
    }
  });

  it('uses the short antimeridian arc and respects the back of a half-meridian', () => {
    const { left, right } = createScorer(fixture('Jupiter', 179.9))(city(-179.9), city(-0.1));
    expect(distance(left, 'Jupiter-MC').km).toBeCloseTo(22.2, 1);
    expect(distance(left, 'Jupiter-MC').weight).toBeCloseTo(0.9901, 4);
    expect(distance(right, 'Jupiter-MC').km).toBeCloseTo(10007.6, 1);
    expect(distance(right, 'Jupiter-IC').km).toBeCloseTo(0, 6);
  });

  it('distinguishes rising from setting on opposite sides of the horizon', () => {
    const { left, right } = createScorer(fixture())(city(-90), city(90));
    expect(distance(left, 'Jupiter-ASC').km).toBeCloseTo(0, 6);
    expect(distance(right, 'Jupiter-DSC').km).toBeCloseTo(0, 6);
    expect(distance(left, 'Jupiter-DSC').km).toBeCloseTo(10007.6, 1);
    expect(distance(right, 'Jupiter-ASC').km).toBeCloseTo(10007.6, 1);
  });

  it('uses unrounded orb weights and the atlas materiality threshold at 0/175/349/350 km', () => {
    const score = createScorer(fixture());
    const near = score(city(0), city(1.5738106365));
    expect(distance(near.left, 'Jupiter-MC').weight).toBe(1);
    expect(distance(near.right, 'Jupiter-MC').weight).toBeCloseTo(0.5, 8);
    expect(near.left.scores).toMatchObject({ Career: 78, Love: 58, Wealth: 77, Peace: 57 });
    expect(near.right.scores).toMatchObject({ Career: 65, Love: 52, Wealth: 64, Peace: 51 });
    expect(near.rows.map(row => row.delta)).toEqual([13, 13, 6, 6]);
    const far = score(city(3.1386280694), city(3.1476212730));
    expect(distance(far.left, 'Jupiter-MC').weight).toBeGreaterThan(0);
    expect(distance(far.right, 'Jupiter-MC').weight).toBeCloseTo(0, 8);
    expect(far.left.influences).toHaveLength(0);
    expect(far.rows.every(({ delta, key }) => delta === 0 && far.left.scores[key] === 45)).toBe(true);
  });

  it('retains negative contributions instead of using an overall penalty', () => {
    const { left, rows } = createScorer(fixture('Mars', 180))(city(0), city(10));
    expect(left.influences).toMatchObject([{ lineId: 'Mars-IC', contributions: { Peace: -15.5 } }]);
    expect(left.scores).toMatchObject({ Career: 57, Love: 51, Wealth: 53, Peace: 32 });
    expect(rows.find(row => row.key === 'Peace')?.delta).toBe(-13);
  });
});

describe('comparison landing page', () => {
  it('publishes one heading, neutral SSR placeholder, computed client sample, and the same six FAQs in HTML and schema', () => {
    const { html, meta } = renderRoute('/compare-cities/');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('One chart, two places');
    expect(html).toContain('data-state="neutral"');
    expect(html).not.toContain('Fictional sample');
    expect(html.match(/class="cc-bar"/g)).toBeNull();
    expect(html).toContain('href="/sample-report/"');
    expect(meta.canonical).toBe('https://mapyourstars.com/compare-cities/');
    expect(meta.jsonLd.find(s => s['@type'] === 'SoftwareApplication')).toMatchObject({ offers: { price: '0', priceCurrency: 'USD' } });
    const faqs = TOOL_FAQS['compare-cities'];
    expect(faqs).toHaveLength(6);
    for (const faq of faqs) expect(html).toContain(faq.question);
    expect(meta.jsonLd.find(s => s['@type'] === 'FAQPage')?.mainEntity).toMatchObject(
      faqs.map(f => ({ name: f.question, acceptedAnswer: { text: f.answer } })));
    expect(renderRoute('/best-places-to-live-astrology/').html).toContain('href="/compare-cities');

    // Direct client render (no ?pair= query) immediately computes the 8-bar sample comparison.
    const clientHtml = renderToStaticMarkup(createElement(CompareCitiesPage, { initialSearch: '' }));
    expect(clientHtml).toContain('Fictional sample');
    expect(clientHtml.match(/class="cc-bar"/g)).toHaveLength(8);
  });

  it('does not register arbitrary city pairs or other paths as comparison pages', () => {
    for (const path of ['/compare-cities/lisbon/tokyo/', '/compare-cities-fake/', '/assets/missing.js']) {
      expect(getRouteMeta(path)).toBeUndefined();
      expect(() => renderRoute(path)).toThrow('Unknown prerender route');
    }
  });
});
