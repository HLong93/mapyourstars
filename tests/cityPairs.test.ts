import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  CITY_PAIRS,
  HERO_FIRST_ANSWER,
  REFERENCE_CLOCK_UTC,
  formatCityClockSnapshot,
  getCityPair,
  getCityPairFromSearch,
  getWhitelistedPairQuery,
  resolvePairCities,
} from '../src/data/cityPairs';
import { PRESET_DISCLAIMER } from '../src/data/celebrityPresets';
import { renderRoute } from '../src/entry-server';
import { APP_ROUTES, parseRoute } from '../src/lib/appRoute';
import {
  FALLBACK_PERSONAL_LABEL,
  OWNED_PERSONAL_LABEL,
  STANDARD_PERSONAL_LABEL,
  resolvePersonalOffer,
} from '../src/lib/personalOffer';
import {
  isCompareToolRoute,
  isScopedNoTelemetryRoute,
  normalizeAnalyticsPath,
} from '../src/lib/siteEvents';
import {
  SAMPLE_CHAPTER_BADGE,
  computeSampleChapterPair,
  getSampleArchivePresets,
} from '../src/lib/sampleChapter';
import { computeSamplePairAudit } from '../src/lib/sampleChapterAudit';
import { CityPairPage } from '../src/pages/CityPairPage';
import CompareCitiesPage, { resolveComparePairState } from '../src/pages/CompareCitiesPage';
import { SampleReportPage } from '../src/pages/SampleReportPage';
import { getRouteMeta, SITE_ORIGIN } from '../src/seo/routesManifest';

describe('city-pair whitelist and Intl reference clocks', () => {
  it('registers only lisbon-vs-tokyo and tokyo-vs-new-york in exact order', () => {
    expect(CITY_PAIRS.map((p) => [p.slug, p.aId, p.bId, p.sampleAnchor])).toEqual([
      ['lisbon-vs-tokyo', 'lisbon', 'tokyo', 'lisbon-vs-tokyo'],
      ['tokyo-vs-new-york', 'tokyo', 'new-york', 'tokyo-vs-new-york'],
    ]);

    for (const pair of CITY_PAIRS) {
      expect(APP_ROUTES.has(pair.path)).toBe(true);
      expect(parseRoute(`${pair.path}/`)).toBe(pair.path);
      expect(getCityPair(pair.slug)).toBe(pair);
      expect(getCityPairFromSearch(`?pair=${pair.slug}`)).toBe(pair);
      expect(getWhitelistedPairQuery(`?pair=${pair.slug}&utm_source=test`)).toBe(`?pair=${pair.slug}`);
    }
  });

  it('rejects reversed, same-city, and unknown pair slugs everywhere', () => {
    const invalidSlugs = [
      'tokyo-vs-lisbon',
      'new-york-vs-tokyo',
      'lisbon-vs-lisbon',
      'tokyo-vs-tokyo',
      'london-vs-paris',
      'lisbon/tokyo',
      '',
    ];
    for (const bad of invalidSlugs) {
      expect(getCityPair(bad)).toBeUndefined();
      expect(getCityPairFromSearch(`?pair=${encodeURIComponent(bad)}`)).toBeUndefined();
      expect(getWhitelistedPairQuery(`?pair=${encodeURIComponent(bad)}`)).toBe('');
      const path = `/compare-cities/${bad}/`;
      if (bad) {
        expect(parseRoute(path)).toBeNull();
        expect(getRouteMeta(path)).toBeUndefined();
        expect(() => renderRoute(path)).toThrow('Unknown prerender route');
      }
    }
  });

  it('formats 2027-01-15 15:00 UTC via Intl with explicit dates for Lisbon, Tokyo, and New York', () => {
    const lisbon = formatCityClockSnapshot('Europe/Lisbon', REFERENCE_CLOCK_UTC);
    const tokyo = formatCityClockSnapshot('Asia/Tokyo', REFERENCE_CLOCK_UTC);
    const newYork = formatCityClockSnapshot('America/New_York', REFERENCE_CLOCK_UTC);

    expect(lisbon.timeLabel).toBe('15:00');
    expect(lisbon.dateLabel).toBe('15 Jan 2027');

    expect(tokyo.timeLabel).toBe('00:00');
    expect(tokyo.dateLabel).toBe('16 Jan 2027');

    expect(newYork.timeLabel).toBe('10:00');
    expect(newYork.dateLabel).toBe('15 Jan 2027');
  });
});

describe('city-pair SSR contract, copy, and structured data', () => {
  it.each(CITY_PAIRS)('renders %s with required headings, links, clocks, and WebPage + BreadcrumbList only', (pair) => {
    const { html, meta } = renderRoute(`${pair.path}/`);
    const { cityA, cityB } = resolvePairCities(pair);

    expect(meta.canonical).toBe(`${SITE_ORIGIN}${pair.path}/`);
    expect(meta.title).toBe(`${pair.h1}: A Relocation Comparison | MapYourStars`);
    expect(meta.title.length).toBeGreaterThanOrEqual(15);
    expect(meta.title.length).toBeLessThanOrEqual(80);
    expect(meta.description.length).toBeGreaterThanOrEqual(50);
    expect(meta.description.length).toBeLessThanOrEqual(165);

    // Exact schema types: BreadcrumbList + WebPage, zero Offer or Rating
    expect(meta.jsonLd.map((s) => s['@type']).sort()).toEqual(['BreadcrumbList', 'WebPage']);
    const serializedSchema = JSON.stringify(meta.jsonLd);
    expect(serializedSchema).not.toMatch(/"Offer"|"offers"|"Product"|"AggregateRating"|"Rating"/i);
    const breadcrumb = meta.jsonLd.find((s) => s['@type'] === 'BreadcrumbList') as {
      itemListElement: { position: number; name: string; item: string }[];
    };
    expect(breadcrumb.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: 'Compare two cities', item: `${SITE_ORIGIN}/compare-cities/` },
      { '@type': 'ListItem', position: 3, name: pair.breadcrumbLabel, item: `${SITE_ORIGIN}${pair.path}/` },
    ]);

    // Exact single H1 and exact H2 sequence
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain(`<h1>${pair.h1}</h1>`);
    const h2s = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => m[1].trim());
    expect(h2s).toEqual([
      'What changes between these cities?',
      'How to read the lines',
      'Preview the city chapter',
      'What to check before moving',
    ]);

    // Above-the-fold copy, primary & secondary actions, and tail links
    expect(html).toContain(HERO_FIRST_ANSWER);
    expect(html).toContain(`href="/compare-cities/?pair=${pair.slug}"`);
    expect(html).toContain('Compare these cities free');
    expect(html).toContain('Preview the PDF chapter');
    expect(html).toContain(`href="/sample-report/#${pair.sampleAnchor}"`);
    expect(html).toContain(`href="/compare-cities/${pair.otherSlug}/"`);
    expect(html).toContain('href="/methodology/"');
    expect(html).toContain('href="/lines/"');
    expect(html).toContain('GeoNames');
    expect(html).toContain(cityA.tz!);
    expect(html).toContain(cityB.tz!);

    // Honest sample chapter boundaries, print phrasing, and zero popularity claims
    expect(html).toContain(SAMPLE_CHAPTER_BADGE);
    expect(html).toContain(PRESET_DISCLAIMER);
    expect(html).toContain('Print / Save as PDF');
    expect(html).not.toMatch(/\b(most popular|trending cities|hottest relocation|top hotspot)\b/i);
    expect(html).not.toMatch(/href="[^"?]*\?[^"#]*(?:date|time|birth|score)/i);
  });

  it('keeps both pages genuinely distinct in clock examples, line lenses, and checklist copy', () => {
    const lisbonHtml = renderRoute('/compare-cities/lisbon-vs-tokyo/').html;
    const nyHtml = renderRoute('/compare-cities/tokyo-vs-new-york/').html;

    expect(lisbonHtml).toContain('Europe/Lisbon');
    expect(lisbonHtml).toContain('15:00');
    expect(lisbonHtml).toContain('16 Jan 2027');
    expect(lisbonHtml).toContain('Stability');

    expect(nyHtml).toContain('America/New_York');
    expect(nyHtml).toContain('10:00');
    expect(nyHtml).toContain('Previous calendar day');
    expect(nyHtml).toContain('Venus line');
    expect(nyHtml).toContain('Connections');
  });
});

describe('Chapter IV parity, anchors, and async failure resilience', () => {
  it('matches SampleReportPage Chapter IV summary, deltas, and ±15m audit across both archive presets', () => {
    const sampleHtml = renderRoute('/sample-report/').html.replaceAll('<!-- -->', '');

    for (const pair of CITY_PAIRS) {
      // Unique anchor per table in /sample-report/ plus sample boundary label, A/B data-labels, and backlinks
      expect(sampleHtml.split(`id="${pair.sampleAnchor}"`)).toHaveLength(2);
      expect(sampleHtml).toContain(SAMPLE_CHAPTER_BADGE);
      expect(sampleHtml).toContain(`href="${pair.path}/"`);
      expect(sampleHtml).toContain(`href="/compare-cities/?pair=${pair.slug}"`);
      expect(sampleHtml).toContain(`data-label="Delta (A − B)"`);
      expect(sampleHtml).toContain('monograph-table--audit');
      expect(sampleHtml).toContain('data-label="Nominal rank"');
      expect(sampleHtml).toContain('data-label="Spread"');
      expect(sampleHtml).toContain('data-label="Stability"');

      // Default preset parity between CityPairPage and SampleReportPage
      const chapter = computeSampleChapterPair(pair.slug);
      const pairHtml = renderRoute(`${pair.path}/`).html.replaceAll('<!-- -->', '');
      const escapedSummary = chapter.formattedSummary.replaceAll('&', '&amp;');
      expect(sampleHtml).toContain(escapedSummary);
      expect(pairHtml).toContain(escapedSummary);
      expect(sampleHtml).toContain(`${chapter.cityA.name} (A)`);
      expect(sampleHtml).toContain(`${chapter.cityB.name} (B)`);

      for (const row of chapter.comparison.dimensionDiffs) {
        expect(pairHtml).toContain(`${row.scoreA} / 100`);
        expect(pairHtml).toContain(`${row.scoreB} / 100`);
        expect(sampleHtml).toContain(`${row.scoreA} / 100`);
        expect(sampleHtml).toContain(`${row.scoreB} / 100`);
      }

      const audit = computeSamplePairAudit(pair.slug);
      expect(audit.rows).toHaveLength(2);
      expect(audit.rows.map((r) => r.cityId)).toEqual([pair.aId, pair.bId]);
      for (const row of audit.rows) {
        expect(sampleHtml).toContain(`#${row.primaryRank}`);
        expect(sampleHtml).toContain(row.cityName);
      }
    }

    // Verify exact Taylor Swift (-15 / +19) and Albert Einstein (-32 / +19) overall deltas
    const [taylor, einstein] = getSampleArchivePresets();
    expect(taylor.id).toBe('taylor-swift');
    expect(einstein.id).toBe('albert-einstein');
    const taylorLisbon = computeSampleChapterPair('lisbon-vs-tokyo', taylor);
    const taylorTokyoNy = computeSampleChapterPair('tokyo-vs-new-york', taylor);
    const einsteinLisbon = computeSampleChapterPair('lisbon-vs-tokyo', einstein);
    const einsteinTokyoNy = computeSampleChapterPair('tokyo-vs-new-york', einstein);
    expect(taylorLisbon.comparison.overallDelta).toBe(-15);
    expect(taylorTokyoNy.comparison.overallDelta).toBe(19);
    expect(einsteinLisbon.comparison.overallDelta).toBe(-32);
    expect(einsteinTokyoNy.comparison.overallDelta).toBe(19);
    expect(einsteinLisbon.formattedSummary).not.toBe(taylorLisbon.formattedSummary);
  });

  it('preserves editorial prose, sample report link, and compare CTA without fake data when chapter preview fails', () => {
    const html = renderToStaticMarkup(
      createElement(CityPairPage, {
        slug: 'tokyo-vs-new-york',
        chapterLoader: () => {
          throw new Error('simulated chapter calculation failure');
        },
      }),
    );

    expect(html).toContain('Tokyo vs New York Astrocartography');
    expect(html).toContain('No placeholder scores are shown');
    expect(html).toContain('href="/sample-report/#tokyo-vs-new-york"');
    expect(html).toContain('href="/compare-cities/?pair=tokyo-vs-new-york"');
    expect(html).not.toContain('Composite overall');
  });
});

function stripTagsToText(markup: string): string {
  return markup
    .replace(/<\/?(?:p|div|h[1-6]|li|tr|td|th|section|aside|header|footer|br)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractColophonText(html: string): string {
  const match = html.match(/<aside[^>]*id="personal"[^>]*>([\s\S]*?)<\/aside>/);
  if (!match) {
    throw new Error('Missing SampleReportPage #personal colophon');
  }
  return stripTagsToText(match[1]);
}

function extractCompareOutputHtml(html: string): string {
  const match = html.match(/<section class="cc-output"[^>]*>([\s\S]*?)<\/section>/);
  if (!match) {
    throw new Error('Missing CompareCitiesPage .cc-output section');
  }
  return match[1];
}

describe('/compare-cities/ integration and unified Personal pricing contract', () => {
  it('places Explore city pairs after the results disclaimer and before the Personal offer, and keeps SSR pair-neutral', () => {
    const { html } = renderRoute('/compare-cities/');
    const outputHtml = extractCompareOutputHtml(html);

    // Static SSR serves /compare-cities/ and /compare-cities/?pair=... before JS executes:
    // never pre-select Lisbon/Tokyo or bake wrong scores into SSR HTML.
    expect(outputHtml).toContain('data-state="neutral"');
    expect(outputHtml).toContain('One chart, two places');
    expect(outputHtml).not.toContain('Fictional sample');
    expect(outputHtml).not.toContain('cc-bar');
    expect(outputHtml).not.toContain('Lisbon');
    expect(outputHtml).not.toContain('Tokyo');
    expect(outputHtml).not.toContain('New York');
    expect(html).not.toContain('role="alert"');
    expect(html).toContain('<option value="" selected="">Choose a city…</option>');
    expect(html).not.toMatch(/<option value="(?:lisbon|tokyo|new-york)" selected=/);

    expect(html).toContain('model weights');
    const disclaimerIdx = html.indexOf('class="cc-disclaimer"');
    const pairsIdx = html.indexOf('class="cc-pairs"');
    const offerIdx = html.indexOf('class="cc-offer"');
    expect(disclaimerIdx).toBeGreaterThan(-1);
    expect(pairsIdx).toBeGreaterThan(disclaimerIdx);
    expect(offerIdx).toBeGreaterThan(pairsIdx);
    expect(html).toContain('Explore city pairs');
    expect(html).toContain('href="/compare-cities/lisbon-vs-tokyo/"');
    expect(html).toContain('href="/compare-cities/tokyo-vs-new-york/"');
    expect(html).toContain('href="/sample-report/#lisbon-vs-tokyo"');
    expect(html).toContain('href="/sample-report/#tokyo-vs-new-york"');
    expect(html).toContain('Keep comparing for free');
  });

  it('resolves direct, whitelisted, SSR, and unrecognized ?pair= deep links accurately without wrong cities or scores', () => {
    expect(resolveComparePairState(null)).toEqual({ kind: 'neutral', reason: 'ssr' });

    const direct = resolveComparePairState('');
    expect(direct.kind).toBe('ready');
    if (direct.kind === 'ready') {
      expect([direct.pair[0].id, direct.pair[1].id, direct.slug]).toEqual(['lisbon', 'tokyo', null]);
    }

    const utmOnly = resolveComparePairState('?utm_source=qa');
    expect(utmOnly.kind).toBe('ready');
    if (utmOnly.kind === 'ready') {
      expect([utmOnly.pair[0].id, utmOnly.pair[1].id, utmOnly.slug]).toEqual(['lisbon', 'tokyo', null]);
    }

    const lisbonTokyo = resolveComparePairState('?pair=lisbon-vs-tokyo');
    expect(lisbonTokyo.kind).toBe('ready');
    if (lisbonTokyo.kind === 'ready') {
      expect([lisbonTokyo.pair[0].id, lisbonTokyo.pair[1].id, lisbonTokyo.slug]).toEqual([
        'lisbon',
        'tokyo',
        'lisbon-vs-tokyo',
      ]);
    }

    const tokyoNewYork = resolveComparePairState('?pair=tokyo-vs-new-york');
    expect(tokyoNewYork.kind).toBe('ready');
    if (tokyoNewYork.kind === 'ready') {
      expect([tokyoNewYork.pair[0].id, tokyoNewYork.pair[1].id, tokyoNewYork.slug]).toEqual([
        'tokyo',
        'new-york',
        'tokyo-vs-new-york',
      ]);
    }

    for (const badSearch of [
      '?pair=tokyo-vs-lisbon',
      '?pair=new-york-vs-tokyo',
      '?pair=lisbon-vs-lisbon',
      '?pair=london-vs-paris',
      '?pair=',
      '?pair=%3Cscript%3E',
    ]) {
      expect(resolveComparePairState(badSearch), badSearch).toEqual({
        kind: 'neutral',
        reason: 'unrecognized',
      });
    }

    // Rendered client HTML for direct /compare-cities/ and ?pair=lisbon-vs-tokyo -> Lisbon (A) vs Tokyo (B)
    for (const search of ['', '?pair=lisbon-vs-tokyo']) {
      const html = renderToStaticMarkup(createElement(CompareCitiesPage, { initialSearch: search }));
      const out = extractCompareOutputHtml(html);
      expect(out, search).toContain('Fictional sample — not your chart.');
      expect(out, search).toContain('A · Lisbon');
      expect(out, search).toContain('B · Tokyo');
      expect(out.match(/class="cc-bar"/g)).toHaveLength(8);
      expect(html).toContain('<option value="lisbon" selected="">Lisbon, Portugal</option>');
      expect(html).toContain('<option value="tokyo" selected="">Tokyo, Japan</option>');
    }

    // Rendered client HTML for ?pair=tokyo-vs-new-york -> Tokyo (A) vs New York (B), zero Lisbon in output
    const tnyHtml = renderToStaticMarkup(
      createElement(CompareCitiesPage, { initialSearch: '?pair=tokyo-vs-new-york' }),
    );
    const tnyOut = extractCompareOutputHtml(tnyHtml);
    expect(tnyOut).toContain('Fictional sample — not your chart.');
    expect(tnyOut).toContain('A · Tokyo');
    expect(tnyOut).toContain('B · New York');
    expect(tnyOut).not.toContain('Lisbon');
    expect(tnyOut.match(/class="cc-bar"/g)).toHaveLength(8);
    expect(tnyHtml).toContain('<option value="tokyo" selected="">Tokyo, Japan</option>');
    expect(tnyHtml).toContain('<option value="new-york" selected="">New York, United States</option>');

    // Rendered client HTML for unrecognized ?pair= -> neutral placeholder, never echoes invalid slug or shows wrong scores
    for (const badSlug of ['london-vs-paris', 'tokyo-vs-lisbon', '']) {
      const badHtml = renderToStaticMarkup(
        createElement(CompareCitiesPage, { initialSearch: `?pair=${badSlug}` }),
      );
      const badOut = extractCompareOutputHtml(badHtml);
      expect(badOut, badSlug).toContain('data-state="neutral"');
      expect(badOut, badSlug).toContain('That city-pair link was not recognized.');
      expect(badOut, badSlug).not.toContain('Fictional sample');
      expect(badOut, badSlug).not.toContain('cc-bar');
      expect(badOut, badSlug).not.toContain('Lisbon');
      expect(badOut, badSlug).not.toContain('Tokyo');
      expect(badOut, badSlug).not.toContain('New York');
      if (badSlug) {
        expect(badHtml, badSlug).not.toContain(badSlug);
      }
      expect(badHtml, badSlug).not.toContain('role="alert"');
    }
  });

  it('keeps raw SSR / no-JS HTML price-neutral across all four scoped routes before /api/pay/plan resolves', () => {
    const scopedRoutes = [
      '/compare-cities/',
      '/compare-cities/lisbon-vs-tokyo/',
      '/compare-cities/tokyo-vs-new-york/',
      '/sample-report/',
    ];

    for (const route of scopedRoutes) {
      const { html } = renderRoute(route);
      expect(html, `${route} SSR must emit neutral badge`).toContain(FALLBACK_PERSONAL_LABEL);
      expect(html, `${route} SSR must retain Start my personal map CTA`).toContain('Start my personal map');
      expect(html, `${route} SSR must link to /?intent=fresh-start`).toContain('href="/?intent=fresh-start"');
      expect(html, `${route} SSR must retain Keep comparing for free`).toContain('Keep comparing for free');
      expect(html, `${route} SSR must never advertise any dollar amount`).not.toMatch(/\$\d/);
    }
  });

  it('asserts full SampleReportPage body copy across personal-only, missing-each-SKU, all-open, owned, pending, and failed states', () => {
    const emptyHosted = {
      isLiveConfigured: false,
      priceVariant: 'standard' as const,
      urls: { personal: null, couples: null, circle: null },
    };
    const hostedPersonalOnlyStandard = {
      isLiveConfigured: true,
      priceVariant: 'standard' as const,
      urls: { personal: 'https://checkout.example.com/personal', couples: null, circle: null },
    };
    const hostedCouplesOnly = {
      isLiveConfigured: true,
      priceVariant: 'standard' as const,
      urls: { personal: null, couples: 'https://checkout.example.com/couples', circle: null },
    };
    const hostedPersonalOnlyMid = {
      isLiveConfigured: true,
      priceVariant: 'mid' as const,
      urls: { personal: 'https://checkout.example.com/personal', couples: null, circle: null },
    };

    const cases: {
      name: string;
      offer: ReturnType<typeof resolvePersonalOffer>;
      expectedBadge: string;
      expectedBodySnippet: string;
      expectedCta: string;
      expectedDollars: string[];
    }[] = [
      {
        name: 'personal-only via Waffo',
        offer: resolvePersonalOffer({
          billing: { phase: 'loaded', ready: true, products: ['personal'], access: [] },
          variant: 'standard',
          checkoutConfig: emptyHosted,
        }),
        expectedBadge: STANDARD_PERSONAL_LABEL,
        expectedBodySnippet:
          'Commissioning the complete one-time Personal digital edition ($19 one-time, no subscription, refund terms) includes all 20 Power Cities, 10 Crucible Avoidance Zones, your personal 2026–2027 Transit Calendar, ±15m Stability Audit Table and browser Print / Save as PDF layout.',
        expectedCta: 'Start my personal map',
        expectedDollars: ['$19', '$19'],
      },
      {
        name: 'missing couples (personal + personal_birthday only)',
        offer: resolvePersonalOffer({
          billing: {
            phase: 'loaded',
            ready: true,
            products: ['personal', 'personal_birthday'],
            access: [],
          },
          variant: 'standard',
          checkoutConfig: emptyHosted,
        }),
        expectedBadge: STANDARD_PERSONAL_LABEL,
        expectedBodySnippet:
          'Commissioning the complete one-time Personal digital edition ($19 one-time, no subscription, refund terms) includes all 20 Power Cities',
        expectedCta: 'Start my personal map',
        expectedDollars: ['$19', '$19'],
      },
      {
        name: 'missing birthday (personal + couples only)',
        offer: resolvePersonalOffer({
          billing: { phase: 'loaded', ready: true, products: ['personal', 'couples'], access: [] },
          variant: 'standard',
          checkoutConfig: emptyHosted,
        }),
        expectedBadge: STANDARD_PERSONAL_LABEL,
        expectedBodySnippet:
          'Commissioning the complete one-time Personal digital edition ($19 one-time, no subscription, refund terms) includes all 20 Power Cities',
        expectedCta: 'Start my personal map',
        expectedDollars: ['$19', '$19'],
      },
      {
        name: 'missing personal (couples + circle + birthday SKUs only)',
        offer: resolvePersonalOffer({
          billing: {
            phase: 'loaded',
            ready: true,
            products: ['couples', 'circle', 'personal_birthday', 'couples_birthday'],
            access: [],
          },
          variant: 'standard',
          checkoutConfig: emptyHosted,
        }),
        expectedBadge: FALLBACK_PERSONAL_LABEL,
        expectedBodySnippet:
          'The optional one-time Personal digital edition (refund terms) includes all 20 Power Cities',
        expectedCta: 'Start my personal map',
        expectedDollars: [],
      },
      {
        name: 'hosted channel missing personal URL (couples URL only)',
        offer: resolvePersonalOffer({
          billing: { phase: 'loaded', ready: false, products: [], access: [] },
          variant: 'standard',
          checkoutConfig: hostedCouplesOnly,
        }),
        expectedBadge: FALLBACK_PERSONAL_LABEL,
        expectedBodySnippet:
          'The optional one-time Personal digital edition (refund terms) includes all 20 Power Cities',
        expectedCta: 'Start my personal map',
        expectedDollars: [],
      },
      {
        name: 'hosted channel personal-only standard ($19)',
        offer: resolvePersonalOffer({
          billing: { phase: 'loaded', ready: false, products: [], access: [] },
          variant: 'standard',
          checkoutConfig: hostedPersonalOnlyStandard,
        }),
        expectedBadge: STANDARD_PERSONAL_LABEL,
        expectedBodySnippet:
          'Commissioning the complete one-time Personal digital edition ($19 one-time, no subscription, refund terms) includes all 20 Power Cities',
        expectedCta: 'Start my personal map',
        expectedDollars: ['$19', '$19'],
      },
      {
        name: 'hosted channel personal-only non-standard ($14.90)',
        offer: resolvePersonalOffer({
          billing: { phase: 'loaded', ready: false, products: [], access: [] },
          variant: 'mid',
          checkoutConfig: hostedPersonalOnlyMid,
        }),
        expectedBadge: 'Personal report · $14.90 one-time',
        expectedBodySnippet:
          'Commissioning the complete one-time Personal digital edition ($14.90 one-time, no subscription, refund terms) includes all 20 Power Cities',
        expectedCta: 'Start my personal map',
        expectedDollars: ['$14.90', '$14.90'],
      },
      {
        name: 'all SKUs enabled (personal, couples, circle + birthday add-ons)',
        offer: resolvePersonalOffer({
          billing: {
            phase: 'loaded',
            ready: true,
            products: [
              'personal',
              'couples',
              'circle',
              'personal_birthday',
              'couples_birthday',
              'circle_birthday',
            ],
            access: [],
          },
          variant: 'standard',
          checkoutConfig: emptyHosted,
        }),
        expectedBadge: STANDARD_PERSONAL_LABEL,
        expectedBodySnippet:
          'Commissioning the complete one-time Personal digital edition ($19 one-time, no subscription, refund terms) includes all 20 Power Cities',
        expectedCta: 'Start my personal map',
        expectedDollars: ['$19', '$19'],
      },
      {
        name: 'owned (purchased personal)',
        offer: resolvePersonalOffer({
          billing: {
            phase: 'loaded',
            ready: true,
            products: ['personal', 'couples', 'personal_birthday'],
            access: ['personal'],
          },
          variant: 'standard',
          checkoutConfig: emptyHosted,
        }),
        expectedBadge: OWNED_PERSONAL_LABEL,
        expectedBodySnippet:
          'Your unlocked Personal digital edition (terms) includes all 20 Power Cities',
        expectedCta: 'Open my report',
        expectedDollars: [],
      },
      {
        name: 'owned during loading/failed billing (owned priority)',
        offer: resolvePersonalOffer({
          billing: { phase: 'failed', ready: false, products: [], access: ['personal'] },
          variant: 'standard',
          checkoutConfig: emptyHosted,
        }),
        expectedBadge: OWNED_PERSONAL_LABEL,
        expectedBodySnippet:
          'Your unlocked Personal digital edition (terms) includes all 20 Power Cities',
        expectedCta: 'Open my report',
        expectedDollars: [],
      },
      {
        name: 'pending / loading / SSR',
        offer: resolvePersonalOffer({
          billing: { phase: 'loading', ready: false, products: [], access: [] },
          variant: 'standard',
          checkoutConfig: hostedPersonalOnlyStandard,
        }),
        expectedBadge: FALLBACK_PERSONAL_LABEL,
        expectedBodySnippet:
          'The optional one-time Personal digital edition (refund terms) includes all 20 Power Cities',
        expectedCta: 'Start my personal map',
        expectedDollars: [],
      },
      {
        name: 'failed billing fetch',
        offer: resolvePersonalOffer({
          billing: { phase: 'failed', ready: false, products: [], access: [] },
          variant: 'standard',
          checkoutConfig: emptyHosted,
        }),
        expectedBadge: FALLBACK_PERSONAL_LABEL,
        expectedBodySnippet:
          'The optional one-time Personal digital edition (refund terms) includes all 20 Power Cities',
        expectedCta: 'Start my personal map',
        expectedDollars: [],
      },
    ];

    for (const tc of cases) {
      const html = renderToStaticMarkup(
        createElement(SampleReportPage, { theme: 'nocturne', offerOverride: tc.offer }),
      );
      const colophon = extractColophonText(html);
      const fullText = stripTagsToText(html);

      expect(colophon, `${tc.name}: badge`).toContain(tc.expectedBadge);
      expect(colophon, `${tc.name}: full colophon prose`).toContain(tc.expectedBodySnippet);
      expect(colophon, `${tc.name}: CTA`).toContain(tc.expectedCta);
      expect(colophon, `${tc.name}: reenter note`).toContain(tc.offer.reenterNote);
      expect(colophon, `${tc.name}: no unverified Couples or birthday add-on quote`).not.toMatch(
        /Couples|\$29|\$7|\$49|birthday chapter is an optional/i,
      );
      expect(fullText.match(/\$\d[\d.]*/g) ?? [], `${tc.name}: exact page dollar tokens`).toEqual(
        tc.expectedDollars,
      );
    }
  });

  it('resolves all Personal offer states and priority rules consistently across all four pages', () => {
    const emptyHosted = {
      isLiveConfigured: false,
      priceVariant: 'standard' as const,
      urls: { personal: null, couples: null, circle: null },
    };
    const standardHosted = {
      isLiveConfigured: true,
      priceVariant: 'standard' as const,
      urls: { personal: 'https://checkout.example.com/personal', couples: null, circle: null },
    };

    // 0. Loading / SSR / pending / timed-out -> ALWAYS neutral (even if static standard tier or hosted URL exists)
    for (const cfg of [emptyHosted, standardHosted]) {
      const pending = resolvePersonalOffer({
        billing: { phase: 'loading', ready: false, products: [], access: [] },
        variant: 'standard',
        checkoutConfig: cfg,
      });
      expect(pending).toMatchObject({
        status: 'unverified',
        badgeLabel: FALLBACK_PERSONAL_LABEL,
        priceDisplay: null,
        ownsPersonal: false,
        ctaLabel: 'Start my personal map',
        ctaHref: '/?intent=fresh-start',
      });
    }

    // 1. Unpurchased, verified standard $19 (via Waffo)
    const standard = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: true, products: ['personal', 'couples'], access: [] },
      variant: 'standard',
      checkoutConfig: emptyHosted,
    });
    expect(standard).toMatchObject({
      status: 'standard',
      badgeLabel: STANDARD_PERSONAL_LABEL,
      priceDisplay: '$19',
      ownsPersonal: false,
      ctaLabel: 'Start my personal map',
      ctaHref: '/?intent=fresh-start',
    });

    // 1b. Waffo ready:false must still check independent hosted channel rather than falsely marking unavailable
    const hostedStandardWhenWaffoUnready = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: false, products: [], access: [] },
      variant: 'standard',
      checkoutConfig: standardHosted,
    });
    expect(hostedStandardWhenWaffoUnready).toMatchObject({
      status: 'standard',
      badgeLabel: STANDARD_PERSONAL_LABEL,
      priceDisplay: '$19',
      ownsPersonal: false,
    });

    // 2. Purchased / owned ALWAYS outranks loading, failure, unavailable, non-standard, or missing tiers
    const ownedCases = [
      resolvePersonalOffer({
        billing: { phase: 'loaded', ready: true, products: ['personal'], access: ['personal'] },
        variant: 'standard',
        checkoutConfig: emptyHosted,
      }),
      resolvePersonalOffer({
        billing: { phase: 'loading', ready: false, products: [], access: ['personal'] },
        variant: 'standard',
        checkoutConfig: emptyHosted,
      }),
      resolvePersonalOffer({
        billing: { phase: 'failed', ready: false, products: [], access: ['personal'] },
        variant: 'standard',
        checkoutConfig: emptyHosted,
      }),
      resolvePersonalOffer({
        billing: { phase: 'loaded', ready: false, products: [], access: ['personal'] },
        variant: 'mid',
        checkoutConfig: emptyHosted,
        tiers: [],
      }),
      resolvePersonalOffer({
        billing: { phase: 'failed', ready: false, products: [], access: [] },
        variant: 'standard',
        checkoutConfig: emptyHosted,
        ownsReportOverride: true,
      }),
    ];
    for (const owned of ownedCases) {
      expect(owned).toMatchObject({
        status: 'owned',
        badgeLabel: OWNED_PERSONAL_LABEL,
        priceDisplay: null,
        ownsPersonal: true,
        ctaLabel: 'Open my report',
        ctaHref: '/?intent=fresh-start',
      });
    }

    // 3a. Non-standard price variant conflicting with live Waffo $19 catalog -> View Personal options (never $19)
    const nonStandardConflict = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: true, products: ['personal'], access: [] },
      variant: 'mid',
      checkoutConfig: emptyHosted,
    });
    expect(nonStandardConflict).toMatchObject({
      status: 'unverified',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
    });

    // 3b. Non-standard hosted checkout variant -> displays verified non-standard price (never $19)
    const nonStandardHosted = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: false, products: [], access: [] },
      variant: 'mid',
      checkoutConfig: {
        isLiveConfigured: true,
        priceVariant: 'mid',
        urls: { personal: 'https://checkout.example.com/personal', couples: null, circle: null },
      },
    });
    expect(nonStandardHosted).toMatchObject({
      status: 'non-standard',
      badgeLabel: 'Personal report · $14.90 one-time',
      priceDisplay: '$14.90',
      ctaLabel: 'Start my personal map',
    });
    expect(nonStandardHosted.badgeLabel).not.toContain('$19');

    // 3c. Hosted variant mismatch or malformed tier display -> fallback neutral
    const hostedVariantMismatch = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: false, products: [], access: [] },
      variant: 'mid',
      checkoutConfig: standardHosted,
    });
    expect(hostedVariantMismatch).toMatchObject({
      status: 'unverified',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
    });

    const missingTier = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: true, products: ['personal'], access: [] },
      variant: 'standard',
      checkoutConfig: emptyHosted,
      tiers: [],
    });
    expect(missingTier).toMatchObject({
      status: 'unverified',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
    });

    // 4a. Unpurchasable (checkout not ready / SKU omitted and no hosted URL) -> View Personal options
    const unavailable = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: false, products: [], access: [] },
      variant: 'standard',
      checkoutConfig: emptyHosted,
    });
    expect(unavailable).toMatchObject({
      status: 'unavailable',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
      ctaLabel: 'Start my personal map',
    });

    // 4b. Billing failed without existing ownership -> View Personal options (failure never grants ownership)
    const failed = resolvePersonalOffer({
      billing: { phase: 'failed', ready: false, products: [], access: [] },
      variant: 'standard',
      checkoutConfig: emptyHosted,
    });
    expect(failed).toMatchObject({
      status: 'unverified',
      badgeLabel: FALLBACK_PERSONAL_LABEL,
      priceDisplay: null,
      ownsPersonal: false,
      ctaLabel: 'Start my personal map',
    });

    // Verify all 4 pages render every resolved state faithfully
    const allStates = [failed, standard, ownedCases[0], nonStandardHosted, unavailable];
    const renderFourPages = (view: (typeof allStates)[number]) => [
      {
        name: '/compare-cities/lisbon-vs-tokyo/',
        html: renderToStaticMarkup(createElement(CityPairPage, { slug: 'lisbon-vs-tokyo', offerOverride: view })),
      },
      {
        name: '/compare-cities/tokyo-vs-new-york/',
        html: renderToStaticMarkup(createElement(CityPairPage, { slug: 'tokyo-vs-new-york', offerOverride: view })),
      },
      {
        name: '/compare-cities/',
        html: renderToStaticMarkup(createElement(CompareCitiesPage, { offerOverride: view })),
      },
      {
        name: '/sample-report/',
        html: renderToStaticMarkup(createElement(SampleReportPage, { offerOverride: view })),
      },
    ];

    for (const view of allStates) {
      for (const { name, html } of renderFourPages(view)) {
        expect(html, `${name} [${view.status}] badge`).toContain(view.badgeLabel);
        expect(html, `${name} [${view.status}] cta`).toContain(view.ctaLabel);
        expect(html, `${name} [${view.status}] href`).toContain('href="/?intent=fresh-start"');
        expect(html, `${name} [${view.status}] keep comparing`).toContain('Keep comparing for free');
        expect(html, `${name} [${view.status}] reenter note`).toContain(view.reenterNote);
        if (view.status !== 'standard') {
          expect(html, `${name} [${view.status}] must not show $19`).not.toContain('$19');
        }
        if (view.status === 'owned') {
          expect(html, `${name} [owned] must not show $14.90`).not.toContain('$14.90');
        }
      }
    }
  });

  it('scopes strict analytics routing rules exclusively to the four target routes without changing global routes', () => {
    expect(normalizeAnalyticsPath('/compare-cities/?pair=lisbon-vs-tokyo')).toBe('/compare-cities');
    expect(normalizeAnalyticsPath('/compare-cities/lisbon-vs-tokyo/?utm_source=qa')).toBe(
      '/compare-cities/lisbon-vs-tokyo',
    );
    expect(normalizeAnalyticsPath('/sample-report/#tokyo-vs-new-york')).toBe('/sample-report');

    // Exact 3 no-telemetry content pages
    for (const p of [
      '/compare-cities/lisbon-vs-tokyo',
      '/compare-cities/lisbon-vs-tokyo/',
      '/compare-cities/lisbon-vs-tokyo/?utm_source=qa',
      '/compare-cities/tokyo-vs-new-york',
      '/compare-cities/tokyo-vs-new-york/',
      '/sample-report',
      '/sample-report/',
      '/sample-report/#lisbon-vs-tokyo',
      '/sample-report/#tokyo-vs-new-york',
    ]) {
      expect(isScopedNoTelemetryRoute(p), p).toBe(true);
      expect(isCompareToolRoute(p), p).toBe(false);
    }

    // Exact tool route (with or without trailing slash / pair query)
    for (const p of [
      '/compare-cities',
      '/compare-cities/',
      '/compare-cities/?pair=lisbon-vs-tokyo',
      '/compare-cities/?pair=tokyo-vs-new-york',
    ]) {
      expect(isCompareToolRoute(p), p).toBe(true);
      expect(isScopedNoTelemetryRoute(p), p).toBe(false);
    }

    // Non-scoped site routes remain untouched
    for (const p of ['/', '/help/', '/methodology/', '/lines/', '/es/', '/de/']) {
      expect(isScopedNoTelemetryRoute(p), p).toBe(false);
      expect(isCompareToolRoute(p), p).toBe(false);
    }
  });
});
