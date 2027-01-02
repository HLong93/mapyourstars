import { describe, expect, it } from 'vitest';
import { renderRoute } from '../src/entry-server';
import { parseRoute } from '../src/lib/appRoute';
import {
  HONEYMOON_DESTINATIONS,
  HONEYMOON_FAQS,
  HONEYMOON_HEADLINE,
  HONEYMOON_LINE_ARCHETYPES,
  HONEYMOON_PATH,
} from '../src/data/honeymoonGuide';
import { SAMPLE_HASH_TARGETS } from '../src/pages/SampleReportPage';
import cities from '../src/data/relocationCities.json';
import { SITE_ORIGIN, getRouteMeta } from '../src/seo/routesManifest';

describe('Honeymoon astrocartography guide', () => {
  it('registers the canonical route, metadata, and BreadcrumbList + Article + FAQPage JSON-LD', () => {
    const servedPath = `${HONEYMOON_PATH}/`;
    expect(parseRoute(servedPath)).toBe(HONEYMOON_PATH);

    const meta = getRouteMeta(servedPath);
    expect(meta?.canonical).toBe(SITE_ORIGIN + servedPath);
    expect(meta?.ogType).toBe('article');
    expect(meta?.title.length).toBeGreaterThanOrEqual(15);
    expect(meta?.title.length).toBeLessThanOrEqual(80);
    expect(meta?.description.length).toBeGreaterThanOrEqual(50);
    expect(meta?.description.length).toBeLessThanOrEqual(165);

    const { html: raw } = renderRoute(servedPath);
    const html = raw.replaceAll('<!-- -->', '');

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain(HONEYMOON_HEADLINE.replaceAll('&', '&amp;'));
    expect(meta?.jsonLd.map((schema) => schema['@type'])).toEqual([
      'BreadcrumbList',
      'Article',
      'FAQPage',
    ]);

    const faqSchema = meta?.jsonLd.find((schema) => schema['@type'] === 'FAQPage');
    expect(faqSchema?.mainEntity).toEqual(
      HONEYMOON_FAQS.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    );
    for (const { question, answer } of HONEYMOON_FAQS) {
      expect(html).toContain(`<summary>${question.replaceAll('&', '&amp;')}</summary>`);
      expect(html).toContain(`<p>${answer.replaceAll('&', '&amp;')}</p>`);
    }
  });

  it('resolves all 20 curated honeymoon destinations from relocationCities.json and renders couple scoring', () => {
    const ids = new Set(cities.map((c) => c.id));
    expect(HONEYMOON_DESTINATIONS).toHaveLength(20);
    for (const dest of HONEYMOON_DESTINATIONS) {
      expect(ids.has(dest.id), `Missing city id ${dest.id}`).toBe(true);
    }

    const { html: raw } = renderRoute(`${HONEYMOON_PATH}/`);
    const html = raw.replaceAll('<!-- -->', '');

    expect(html).toContain('Interactive honeymoon couple city finder');
    expect(html).toContain('Balance symmetry');
    expect(html).toContain('Venus Lines');
    expect(html).toContain('Jupiter Lines');
    expect(html).toContain('Sun Lines');
    expect(html).toContain('href="/?tab=together"');
    expect(html).toContain('href="/?planet=Venus&amp;angle=DSC"');
    expect(html).toContain('href="/?planet=Jupiter&amp;angle=ASC"');
    expect(html).toContain('href="/?planet=Sun&amp;angle=DSC"');
  });

  it('embeds AI dossier preview bridge, first-party email capture, and truthful one-time pricing', () => {
    const { html: raw } = renderRoute(`${HONEYMOON_PATH}/`);
    const html = raw.replaceAll('<!-- -->', '');

    // AI Dossier bridge
    expect(html).toContain('href="/?mode=ai-dossier"');
    expect(html).toContain('href="/sample-report/#sample-ai-dossier-title"');
    expect(html).toContain('href="/compare-cities/"');

    // First-party email capture (EmailSummaryCard)
    expect(html).toContain('Email my astrocartography summary');
    expect(html).toContain('type="email"');
    expect(html).toContain('name="website"');

    // Truthful pricing anchors (Free 3D globe & 48 lines; $19 one-time Personal; $29 Couples; no fabricated subscription)
    expect(html).toContain('Free 3D Globe &amp; 48 Lines');
    expect(html).toContain('$19 one-time');
    expect(html).toContain('$29 one-time');
    expect(html).toContain('no subscription');
    expect(html).toContain('14-day refund policy');
    expect(html).toContain('href="/sample-report/#personal"');
    expect(html).toContain('href="/terms/"');
    expect(html.toLowerCase()).not.toContain('/month');
    expect(html.toLowerCase()).not.toContain('per month');
  });

  it('links bidirectionally from home, lines hub, love tool, couples tool, travel scenario, and sample report', () => {
    const servedPath = `${HONEYMOON_PATH}/`;
    for (const source of [
      '/',
      '/lines/',
      '/astrocartography-for-love/',
      '/couples-astrocartography/',
      '/astrocartography-for-travel/',
      '/sample-report/',
    ]) {
      const { html } = renderRoute(source);
      expect(html, `${source} missing link to ${servedPath}`).toContain(`href="${servedPath}"`);
    }
  });

  it('registers #sample-ai-dossier-title as a sample-report deep-link scroll target with sticky-bar offset and consistent archetype angles', () => {
    expect(SAMPLE_HASH_TARGETS.has('#sample-ai-dossier-title')).toBe(true);

    const { html } = renderRoute('/sample-report/');
    expect(html).toMatch(
      /<h2[^>]*id="sample-ai-dossier-title"[^>]*style="[^"]*scroll-margin-top:\s*90px/i,
    );

    for (const archetype of HONEYMOON_LINE_ARCHETYPES) {
      expect(archetype.primaryAngles).toEqual(archetype.angleNuance.map((n) => n.angle));
    }
  });
});
