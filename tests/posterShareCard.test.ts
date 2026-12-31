import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import relocationCitiesRaw from '../src/data/relocationCities.json';
import {
  computeCautionCities,
  computeChartFromBirthInput,
  scoreCities,
  scoreCouples,
  type Angle,
  type BirthInput,
  type CityLocation,
  type Planet,
} from '../src/engine';
import {
  DEFAULT_BOARDING_INSCRIPTION,
  DEFAULT_COUPLES_CARD_INSCRIPTION,
  DEFAULT_PARTNER_TRAVELER_ALIAS,
  DEFAULT_PASSPORT_INSCRIPTION,
  DEFAULT_PRIMARY_TRAVELER_ALIAS,
  DEFAULT_SOLO_CARD_INSCRIPTION,
  PUBLIC_BRAND_DOMAIN,
  SAFE_PUBLIC_INSCRIPTIONS,
  buildSafeDefaultCardTitle,
  extractCorePlanetaryHighlights,
  resolvePosterMonographUpsell,
  sanitizePublicCardInscription,
  sanitizePublicTravelerLabel,
} from '../src/components/posterPrivacy';
import {
  renderObservatoryPoster,
  type CanonicalPosterEdition,
} from '../src/components/posterRenderer';
import { PosterExportModal } from '../src/components/PosterExportModal';
import { resolvePersonalOffer } from '../src/lib/personalOffer';

const RELOCATION_CITIES = relocationCitiesRaw as unknown as CityLocation[];

const ALL_PLANETS = new Set<Planet>([
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'Chiron',
  'NorthNode',
]);
const ALL_ANGLES = new Set<Angle>(['MC', 'IC', 'ASC', 'DSC']);

const PRIVATE_PRIMARY_BIRTH: BirthInput = {
  birthDate: '1992-07-19',
  birthTime: '06:42',
  tz: 'America/Chicago',
  lat: 39.5631,
  lon: -95.1216,
  city: 'Atchison, KS',
  country: 'United States',
};

const PRIVATE_PARTNER_BIRTH: BirthInput = {
  birthDate: '1994-11-03',
  birthTime: '14:35',
  tz: 'Europe/Zurich',
  lat: 47.3769,
  lon: 8.5417,
  city: 'Winterthur',
  country: 'Switzerland',
};

/**
 * Independent PII audit oracle built strictly inside the test suite (never reusing
 * production sanitizer regexes) to check compact digits, coordinates, standard dates/times,
 * custom profile names, and private birthplaces in rendered text output.
 */
function assertNoIndependentPiiLeaks(
  renderedStrings: readonly string[],
  forbiddenLiterals: readonly string[],
) {
  const joined = renderedStrings.join('\n');
  const lower = joined.toLowerCase();

  for (const token of forbiddenLiterals) {
    expect(lower, `forbidden literal leaked: ${token}`).not.toContain(token.toLowerCase());
  }

  // Independent structural checks (compact YYYYMMDD, decimal coordinates, clock times)
  expect(joined, 'compact 8-digit date leaked').not.toMatch(/\b(?:18|19|20)\d{6}\b/);
  expect(joined, 'decimal coordinate leaked').not.toMatch(/-?\d{1,3}\.\d{2,}/);
  expect(joined, 'clock time leaked').not.toMatch(/(?!9:16\b)(?!16:9\b)\b\d{1,2}:\d{2}\b/);
  expect(joined, 'ISO or slash date leaked').not.toMatch(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/);
  expect(joined, 'US slash date leaked').not.toMatch(/\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/);
  expect(joined, 'cardinal coordinate leaked').not.toMatch(/\b\d{1,3}(?:\.\d+)?°\s*[NSEW]\b/i);
  expect(joined, 'GMST timestamp leaked').not.toMatch(/\bGMST\b/i);
}

const FORBIDDEN_TEST_TOKENS = [
  '19920719',
  '1992-07-19',
  '07/19/1992',
  '1992',
  '0642',
  '06:42',
  '39.5631',
  '-95.1216',
  '95.1216',
  '39.56',
  '95.12',
  '1435',
  '14:35',
  '19941103',
  '1994-11-03',
  '1994',
  '47.3769',
  '8.5417',
  '47.38',
  '8.54',
  'atchison',
  'winterthur',
  'america/chicago',
  'europe/zurich',
  'jordan rivera',
  'alex chen',
  'custom secret',
];

function createRecordingCanvas() {
  const texts: string[] = [];
  const gradientStub = { addColorStop: () => {} };

  const ctx = {
    font: '16px sans-serif',
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    textAlign: 'left',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetY: 0,
    save: () => {},
    restore: () => {},
    translate: () => {},
    rotate: () => {},
    clip: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    arc: () => {},
    arcTo: () => {},
    bezierCurveTo: () => {},
    quadraticCurveTo: () => {},
    rect: () => {},
    fill: () => {},
    stroke: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    setLineDash: () => {},
    createLinearGradient: () => gradientStub,
    createRadialGradient: () => gradientStub,
    measureText: (str: string) => ({ width: str.length * 9 }),
    fillText: (str: string) => {
      texts.push(String(str));
    },
    strokeText: (str: string) => {
      texts.push(String(str));
    },
  };

  const canvas = {
    width: 0,
    height: 0,
    getContext: (kind: string) => (kind === '2d' ? ctx : null),
  } as unknown as HTMLCanvasElement;

  return { canvas, texts };
}

describe('HLO-748 P0 fail-closed public card inscriptions & traveler aliases', () => {
  it('fails closed to fixed safe inscriptions for compact digits, coordinates, standard dates, and any custom text', () => {
    const hostileCases = [
      '19920719 0642 39.5631 -95.1216',
      '1435',
      '19920719',
      '0642',
      '39.5631 -95.1216',
      'Atchison, KS — 1992-07-19 06:42 America/Chicago',
      'Born Dec 13, 1989 at 8:36 AM (40.34° N, 75.93° W)',
      '1992年7月19日 39.5631, -95.1216 GMST 04h 12m',
      'Atchison — Natal Atlas',
      '07/19/1992 06:42',
      'Jordan Rivera',
      'Alex Chen 1435',
      'Custom Secret Note',
      'Taylor Swift Sky Card',
    ];

    for (const hostile of hostileCases) {
      const cleaned = sanitizePublicCardInscription(
        hostile,
        PRIVATE_PRIMARY_BIRTH,
        DEFAULT_SOLO_CARD_INSCRIPTION,
        PRIVATE_PARTNER_BIRTH,
      );
      expect(cleaned, hostile).toBe(DEFAULT_SOLO_CARD_INSCRIPTION);
      assertNoIndependentPiiLeaks([cleaned], FORBIDDEN_TEST_TOKENS);
    }

    // Allows only fixed inscriptions from the closed allowlist
    for (const preset of SAFE_PUBLIC_INSCRIPTIONS) {
      expect(
        sanitizePublicCardInscription(
          preset,
          PRIVATE_PRIMARY_BIRTH,
          DEFAULT_SOLO_CARD_INSCRIPTION,
        ),
      ).toBe(preset);
    }
  });

  it('fails closed to fixed safe traveler aliases for Edition IV primary/partner inputs', () => {
    const hostileLabels = [
      '19920719 0642 39.5631 -95.1216',
      '1435',
      'Alex Chen',
      'Jordan Rivera',
      'Atchison, KS',
      'Winterthur 1994-11-03 14:35',
      'Taylor Swift',
      'Princess Diana',
    ];

    for (const label of hostileLabels) {
      expect(
        sanitizePublicTravelerLabel(
          label,
          PRIVATE_PRIMARY_BIRTH,
          DEFAULT_PRIMARY_TRAVELER_ALIAS,
          PRIVATE_PARTNER_BIRTH,
        ),
        label,
      ).toBe('YOU');
      expect(
        sanitizePublicTravelerLabel(
          label,
          PRIVATE_PARTNER_BIRTH,
          DEFAULT_PARTNER_TRAVELER_ALIAS,
          PRIVATE_PRIMARY_BIRTH,
        ),
        label,
      ).toBe('CO-PILOT');
    }

    expect(
      sanitizePublicTravelerLabel('Traveler A', PRIVATE_PRIMARY_BIRTH, 'YOU'),
    ).toBe('TRAVELER A');
    expect(
      sanitizePublicTravelerLabel('Co-Pilot', PRIVATE_PARTNER_BIRTH, 'CO-PILOT'),
    ).toBe('CO-PILOT');
  });

  it('builds fixed safe default titles without embedding profile or preset names', () => {
    expect(buildSafeDefaultCardTitle({})).toBe(DEFAULT_SOLO_CARD_INSCRIPTION);
    expect(buildSafeDefaultCardTitle({ couplesMode: true })).toBe(DEFAULT_COUPLES_CARD_INSCRIPTION);
    expect(
      buildSafeDefaultCardTitle({
        presetName: '19920719 0642 39.5631 -95.1216',
        partnerPresetName: '1435',
        couplesMode: true,
      }),
    ).toBe(DEFAULT_COUPLES_CARD_INSCRIPTION);
    expect(buildSafeDefaultCardTitle({ presetName: 'Taylor Swift' })).toBe(
      DEFAULT_SOLO_CARD_INSCRIPTION,
    );
  });

  it('extracts 3 distinct core planetary highlights prioritizing Sun, Venus, and Jupiter when active', () => {
    const { lines } = computeChartFromBirthInput(PRIVATE_PRIMARY_BIRTH);
    const ranked = scoreCities(lines, RELOCATION_CITIES);
    const highlights = extractCorePlanetaryHighlights(ranked, lines, ALL_PLANETS, true, 3);

    expect(highlights).toHaveLength(3);
    expect(new Set(highlights.map((h) => h.planet)).size).toBe(3);
    expect(highlights.map((h) => h.planet)).toEqual(['Sun', 'Venus', 'Jupiter']);

    const filtered = extractCorePlanetaryHighlights(
      ranked,
      lines,
      new Set<Planet>(['Venus', 'Moon', 'Mercury']),
      false,
      3,
    );
    expect(filtered).toHaveLength(3);
    expect(filtered.every((h) => ['Venus', 'Moon', 'Mercury'].includes(h.planet))).toBe(true);
  });
});

describe('HLO-748 P0 1080x1920 canvas audit across Solo and Together modes for all 4 editions', () => {
  const editions: CanonicalPosterEdition[] = ['nocturne', 'boarding', 'atelier', 'couples'];
  const primaryChart = computeChartFromBirthInput(PRIVATE_PRIMARY_BIRTH);
  const partnerChart = computeChartFromBirthInput(PRIVATE_PARTNER_BIRTH);
  const topCities = scoreCities(primaryChart.lines, RELOCATION_CITIES);
  const topCoupleCities = scoreCouples(primaryChart.lines, partnerChart.lines, RELOCATION_CITIES);
  const topIds = new Set(topCities.slice(0, 10).map((c) => c.city.id));
  const cautionCities = computeCautionCities(primaryChart.lines, RELOCATION_CITIES, 5, topIds);

  const hostileMatrix = [
    {
      label: 'compact digits & space-separated coords',
      title: '19920719 0642 39.5631 -95.1216',
      primaryLabel: '19920719 0642 39.5631 -95.1216',
      partnerLabel: '1435',
    },
    {
      label: 'standard dates, times & custom names',
      title: 'Jordan Rivera — Atchison, KS 1992-07-19 06:42 (39.56° N, 95.12° W)',
      primaryLabel: 'Jordan Rivera Atchison, KS',
      partnerLabel: 'Alex Chen Winterthur 1994-11-03 14:35',
    },
  ];

  it.each(
    editions.flatMap((edition) =>
      (['solo', 'together'] as const).flatMap((mode) =>
        hostileMatrix.map((payload) => ({ edition, mode, payload })),
      ),
    ),
  )(
    'edition=$edition mode=$mode ($payload.label) prints fixed safe inscriptions/aliases identically to clean baseline',
    async ({ edition, mode, payload }) => {
      const isTogether = mode === 'together';
      const commonOptions = {
        edition,
        birthInput: PRIVATE_PRIMARY_BIRTH,
        timezone: primaryChart.timezone,
        lines: primaryChart.lines,
        visiblePlanets: ALL_PLANETS,
        visibleAngles: ALL_ANGLES,
        useAllLines: true,
        topCities,
        couplesMode: isTogether,
        partnerInput: isTogether ? PRIVATE_PARTNER_BIRTH : undefined,
        partnerLines: isTogether ? partnerChart.lines : undefined,
        topCoupleCities: isTogether ? topCoupleCities : undefined,
        hideBirthDetails: false,
        cautionCities,
        lifeMapEntries: [
          {
            name: 'Atchison',
            country: 'United States',
            lat: 39.5631,
            lon: -95.1216,
            kind: 'lived',
          },
          ...(isTogether
            ? [
                {
                  name: 'Winterthur',
                  country: 'Switzerland',
                  lat: 47.3769,
                  lon: 8.5417,
                  kind: 'visited',
                },
              ]
            : []),
          {
            name: 'Lisbon',
            country: 'Portugal',
            lat: 38.7223,
            lon: -9.1393,
            kind: 'dream',
          },
        ],
      };

      const cleanRun = createRecordingCanvas();
      await renderObservatoryPoster(cleanRun.canvas, {
        ...commonOptions,
        title: '',
        primaryLabel: undefined,
        partnerLabel: undefined,
      });

      const hostileRun = createRecordingCanvas();
      await renderObservatoryPoster(hostileRun.canvas, {
        ...commonOptions,
        title: payload.title,
        primaryLabel: payload.primaryLabel,
        partnerLabel: payload.partnerLabel,
      });

      expect(hostileRun.canvas.width).toBe(1080);
      expect(hostileRun.canvas.height).toBe(1920);
      expect(hostileRun.texts.length).toBeGreaterThan(15);

      // Strongest non-regex proof: hostile custom title/profile labels produce the EXACT
      // same rendered text stream as a neutral clean render.
      expect(hostileRun.texts).toEqual(cleanRun.texts);

      // Independent oracle verification (does NOT use production regexes)
      assertNoIndependentPiiLeaks(hostileRun.texts, FORBIDDEN_TEST_TOKENS);

      const joined = hostileRun.texts.join('\n');
      expect(joined.toLowerCase()).toContain(PUBLIC_BRAND_DOMAIN);

      if (edition === 'nocturne') {
        expect(joined).toContain(DEFAULT_SOLO_CARD_INSCRIPTION);
        expect(joined).toContain('CORE PLANETARY LINES');
        expect(joined).toContain('TOP RECOMMENDED CITIES');
      } else if (edition === 'boarding') {
        expect(joined).toContain(DEFAULT_BOARDING_INSCRIPTION);
      } else if (edition === 'atelier') {
        expect(joined).toContain(`HOLDER: ${DEFAULT_PASSPORT_INSCRIPTION.toUpperCase()}`);
      } else if (edition === 'couples') {
        expect(joined).toContain('YOU  ×  CO-PILOT   ·   SHARED HORIZON');
        expect(joined).toContain('YOUR SKY (CHAMPAGNE)');
        expect(joined).toContain('CO-PILOT SKY (ROSE GOLD)');
      }
    },
  );
});

describe('HLO-748 P1 billing failure/unverified neutrality & normal purchasable parity', () => {
  const emptyHosted = {
    isLiveConfigured: false,
    priceVariant: 'standard' as const,
    urls: { personal: null, couples: null, circle: null },
  };

  it('shows zero dollar amounts and zero purchase promises when /api/pay/plan is unverified (loading), 404/503 (failed), or unavailable', () => {
    const blockedScenarios = [
      {
        name: 'unverified (loading / pending)',
        billing: { phase: 'loading' as const, ready: false, products: [], access: [] },
      },
      {
        name: '404 / 503 failed plan check',
        billing: { phase: 'failed' as const, ready: false, products: [], access: [] },
      },
      {
        name: 'loaded but unavailable SKU',
        billing: { phase: 'loaded' as const, ready: false, products: [], access: [] },
      },
    ];

    for (const scenario of blockedScenarios) {
      const offer = resolvePersonalOffer({
        billing: scenario.billing,
        variant: 'standard',
        checkoutConfig: emptyHosted,
      });
      const upsell = resolvePosterMonographUpsell({
        personalOffer: offer,
        personalTier: { priceDisplay: '$19' },
        isUnlocked: false,
        hasMonographPreviewAction: true,
      });

      expect(upsell.mode, scenario.name).toBe('neutral');
      expect(upsell.priceTag, scenario.name).toBeNull();
      expect(upsell.primaryCta, scenario.name).toBe('Read Chapter 1 free');
      expect(upsell.secondaryCta, scenario.name).toBeNull();

      const allCopy = [upsell.badge, upsell.title, upsell.description, upsell.primaryCta].join(' ');
      expect(allCopy, `${scenario.name} leaked price`).not.toMatch(/\$\d|\bonce\b|one-time/i);
      expect(allCopy, `${scenario.name} leaked purchase promise`).not.toMatch(
        /\b(unlock|buy|purchase|checkout|order)\b/i,
      );
    }
  });

  it('preserves normal purchasable $19 once offer and owned unlocked state without regression', () => {
    const standardOffer = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: true, products: ['personal'], access: [] },
      variant: 'standard',
      checkoutConfig: emptyHosted,
    });
    const standardUpsell = resolvePosterMonographUpsell({
      personalOffer: standardOffer,
      isUnlocked: false,
      hasMonographPreviewAction: true,
    });
    expect(standardUpsell.mode).toBe('offer');
    expect(standardUpsell.priceTag).toBe('$19 once');
    expect(standardUpsell.primaryCta).toBe('Unlock 20-city PDF report ($19 once)');
    expect(standardUpsell.description).toContain('20 ranked cities');
    expect(standardUpsell.secondaryCta).toBe('Read Chapter 1 free');

    const ownedOffer = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: true, products: ['personal'], access: ['personal'] },
      variant: 'standard',
      checkoutConfig: emptyHosted,
    });
    const ownedUpsell = resolvePosterMonographUpsell({
      personalOffer: ownedOffer,
      isUnlocked: true,
      hasMonographPreviewAction: true,
    });
    expect(ownedUpsell.mode).toBe('owned');
    expect(ownedUpsell.priceTag).toBeNull();
    expect(ownedUpsell.primaryCta).toBe('Open printable PDF monograph');
  });

  it('renders PosterExportModal SSR (unverified plan) with fixed safe select, zero PII, zero price, and free Chapter 1 preview', () => {
    const chart = computeChartFromBirthInput(PRIVATE_PRIMARY_BIRTH);
    const ranked = scoreCities(chart.lines, RELOCATION_CITIES);
    const html = renderToStaticMarkup(
      createElement(PosterExportModal, {
        open: true,
        onClose: () => {},
        defaultTitle: '19920719 0642 39.5631 -95.1216',
        primaryLabel: 'Atchison, KS 1992-07-19',
        partnerLabel: '1435',
        birthInput: PRIVATE_PRIMARY_BIRTH,
        timezone: chart.timezone,
        lines: chart.lines,
        visiblePlanets: ALL_PLANETS,
        visibleAngles: ALL_ANGLES,
        topCities: ranked,
        couplesMode: false,
        onOpenUnlock: () => {},
        onOpenMonograph: () => {},
      }),
    );

    expect(html).toContain('Share your 9:16 sky card');
    expect(html).toContain('Download 9:16 PNG (Free)');
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('data-zero-pii="true"');
    expect(html).toContain('<select id="poster-title-input"');
    expect(html).not.toContain('<input id="poster-title-input"');
    // Unverified plan during initial/SSR render must NOT display $19 or purchase CTA
    expect(html).toContain('data-upsell-mode="neutral"');
    expect(html).toContain('Read Chapter 1 free');
    expect(html).not.toMatch(/\$\d/);
    expect(html).not.toContain('Unlock 20-city PDF report');
    // Hostile props must never appear in modal markup or visible text
    const htmlWithoutStyles = html.replace(/<style>[\s\S]*?<\/style>/g, '');
    const visibleModalText = htmlWithoutStyles.replace(/<[^>]+>/g, ' ');
    assertNoIndependentPiiLeaks([visibleModalText], FORBIDDEN_TEST_TOKENS);
    for (const token of FORBIDDEN_TEST_TOKENS) {
      expect(htmlWithoutStyles.toLowerCase(), `raw HTML leaked ${token}`).not.toContain(
        token.toLowerCase(),
      );
    }
  });
});
