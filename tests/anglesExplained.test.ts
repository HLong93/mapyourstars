import { describe, expect, it } from 'vitest';
import { renderRoute } from '../src/entry-server';
import { parseRoute } from '../src/lib/appRoute';
import { computePlanetaryLines, distanceToLineKm } from '../src/engine';
import cities from '../src/data/relocationCities.json';
import {
  ANGLES_EXPLAINED_FAQS,
  ANGLES_EXPLAINED_INSTANTS,
  ANGLES_EXPLAINED_PATH,
  BENCHMARK_PLANET_CASES,
} from '../src/data/anglesExplained';
import { SITE_ORIGIN, getRouteMeta } from '../src/seo/routesManifest';

const SAMPLE_0 = computePlanetaryLines(new Date(ANGLES_EXPLAINED_INSTANTS[0]));
const SAMPLE_1 = computePlanetaryLines(new Date(ANGLES_EXPLAINED_INSTANTS[1]));

describe('Astrocartography angles explained guide', () => {
  it('registers the canonical route, metadata, and structured data', () => {
    const servedPath = `${ANGLES_EXPLAINED_PATH}/`;
    expect(parseRoute(servedPath)).toBe(ANGLES_EXPLAINED_PATH);
    expect(getRouteMeta(servedPath)?.canonical).toBe(SITE_ORIGIN + servedPath);

    const { html: raw, meta } = renderRoute(servedPath);
    const html = raw.replaceAll('<!-- -->', '');

    expect(meta.canonical).toBe(SITE_ORIGIN + servedPath);
    expect(meta.ogType).toBe('article');
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(meta.jsonLd.map((schema) => schema['@type'])).toEqual([
      'BreadcrumbList',
      'Article',
      'FAQPage',
    ]);

    const faqSchema = meta.jsonLd.find((schema) => schema['@type'] === 'FAQPage');
    expect(faqSchema?.mainEntity).toEqual(
      ANGLES_EXPLAINED_FAQS.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    );
    for (const { question, answer } of ANGLES_EXPLAINED_FAQS) {
      expect(html).toContain(`<summary>${question}</summary>`);
      expect(html).toContain(`<p>${answer}</p>`);
    }
  });

  it('renders deterministic kilometer benchmarks and 3D/AI dossier deep links', () => {
    const { html: raw } = renderRoute(`${ANGLES_EXPLAINED_PATH}/`);
    const html = raw.replaceAll('<!-- -->', '');

    for (const angle of ['ASC', 'DSC', 'MC', 'IC']) {
      expect(html).toContain(`href="/?planet=Sun&amp;angle=${angle}"`);
    }
    expect(html).toContain('href="/?mode=ai-dossier"');
    expect(html).toContain('href="/sample-report/#sample-ai-dossier-title"');
    expect(html).toContain('href="/methodology/"');
    expect(html).toContain('Astronomical geometry (measured)');
    expect(html).toContain('Symbolic interpretation (reflective)');

    for (const item of BENCHMARK_PLANET_CASES) {
      const city = cities.find((c) => c.id === item.cityId)!;
      const line0 = SAMPLE_0.find((l) => l.planet === item.planet && l.angle === item.angle)!;
      const line1 = SAMPLE_1.find((l) => l.planet === item.planet && l.angle === item.angle)!;
      const km0 = Math.round(distanceToLineKm(city.lat, city.lon, line0));
      const km1 = Math.round(distanceToLineKm(city.lat, city.lon, line1));
      expect(html).toContain(`${km0} km`);
      expect(html).toContain(`${km1} km`);
      expect(html).toContain(`href="${item.guideHref}"`);
    }
  });

  it('links bidirectionally from home, lines hub, reading guide, single-angle guide, and sample report', () => {
    const servedPath = `${ANGLES_EXPLAINED_PATH}/`;
    for (const source of [
      '/',
      '/lines/',
      '/how-to-read-astrocartography-map/',
      '/lines/sun-mc/',
      '/sample-report/',
    ]) {
      const { html } = renderRoute(source);
      expect(html, `${source} missing link to ${servedPath}`).toContain(`href="${servedPath}"`);
    }
  });
});
