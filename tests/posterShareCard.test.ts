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
  DEFAULT_COUPLES_CARD_INSCRIPTION,
  DEFAULT_SOLO_CARD_INSCRIPTION,
  PUBLIC_BRAND_DOMAIN,
  buildSafeDefaultCardTitle,
  extractCorePlanetaryHighlights,
  findBirthPiiLeaks,
  resolvePosterMonographUpsell,
  sanitizePublicCardInscription,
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
  birthTime: '21:15',
  tz: 'Europe/Zurich',
  lat: 47.3769,
  lon: 8.5417,
  city: 'Winterthur',
  country: 'Switzerland',
};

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

describe('HLO-702 zero-PII sanitization & core planetary highlights', () => {
  it('redacts birth dates, birth times, GMST, timezones, coordinates, and birthplace cities from card inscriptions', () => {
    const dirtyCases = [
      'Atchison, KS — 1992-07-19 06:42 America/Chicago',
      'Born Dec 13, 1989 at 8:36 AM (40.34° N, 75.93° W)',
      '1992年7月19日 39.5631, -95.1216 GMST 04h 12m',
      'Atchison — Natal Atlas',
      '07/19/1992 06:42',
    ];

    for (const dirty of dirtyCases) {
      const cleaned = sanitizePublicCardInscription(
        dirty,
        PRIVATE_PRIMARY_BIRTH,
        DEFAULT_SOLO_CARD_INSCRIPTION,
        PRIVATE_PARTNER_BIRTH,
      );
      expect(cleaned, dirty).toBe(DEFAULT_SOLO_CARD_INSCRIPTION);
      expect(findBirthPiiLeaks([cleaned], PRIVATE_PRIMARY_BIRTH, PRIVATE_PARTNER_BIRTH)).toEqual([]);
    }

    // Preserves clean public theme inscriptions
    expect(
      sanitizePublicCardInscription(
        'Mediterranean Sun & Venus Sky',
        PRIVATE_PRIMARY_BIRTH,
        DEFAULT_SOLO_CARD_INSCRIPTION,
      ),
    ).toBe('Mediterranean Sun & Venus Sky');
  });

  it('builds safe default titles without leaking personal birthplace city names', () => {
    expect(buildSafeDefaultCardTitle({})).toBe(DEFAULT_SOLO_CARD_INSCRIPTION);
    expect(buildSafeDefaultCardTitle({ couplesMode: true })).toBe(DEFAULT_COUPLES_CARD_INSCRIPTION);
    expect(buildSafeDefaultCardTitle({ presetName: 'Taylor Swift' })).toBe('Taylor Swift Sky Card');
  });

  it('extracts 3 distinct core planetary highlights prioritizing Sun, Venus, and Jupiter when active', () => {
    const { lines } = computeChartFromBirthInput(PRIVATE_PRIMARY_BIRTH);
    const ranked = scoreCities(lines, RELOCATION_CITIES);
    const highlights = extractCorePlanetaryHighlights(ranked, lines, ALL_PLANETS, true, 3);

    expect(highlights).toHaveLength(3);
    expect(new Set(highlights.map((h) => h.planet)).size).toBe(3);
    // Sun, Venus, and Jupiter should surface as the headline trio when present in curated rankings
    expect(highlights.map((h) => h.planet)).toEqual(['Sun', 'Venus', 'Jupiter']);
    for (const hl of highlights) {
      expect(hl.cityName.length).toBeGreaterThan(1);
      expect(hl.theme.length).toBeGreaterThan(3);
    }

    // Respects active lens filter when useAllLines is false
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

describe('HLO-702 1080x1920 zero-PII canvas renderer audit across all 4 editions', () => {
  const editions: CanonicalPosterEdition[] = ['nocturne', 'boarding', 'atelier', 'couples'];
  const primaryChart = computeChartFromBirthInput(PRIVATE_PRIMARY_BIRTH);
  const partnerChart = computeChartFromBirthInput(PRIVATE_PARTNER_BIRTH);
  const topCities = scoreCities(primaryChart.lines, RELOCATION_CITIES);
  const topCoupleCities = scoreCouples(primaryChart.lines, partnerChart.lines, RELOCATION_CITIES);
  const topIds = new Set(topCities.slice(0, 10).map((c) => c.city.id));
  const cautionCities = computeCautionCities(primaryChart.lines, RELOCATION_CITIES, 5, topIds);

  it.each(editions)(
    'renders edition "%s" at 1080x1920 with zero PII even if hideBirthDetails=false and dirty inputs are supplied',
    async (edition) => {
      const { canvas, texts } = createRecordingCanvas();

      await renderObservatoryPoster(canvas, {
        edition,
        // Intentionally hostile PII inputs to prove hard renderer-level enforcement
        title: 'Atchison, KS 1992-07-19 06:42 (39.56° N, 95.12° W)',
        primaryLabel: 'Atchison, KS',
        partnerLabel: 'Winterthur 1994-11-03 21:15',
        birthInput: PRIVATE_PRIMARY_BIRTH,
        timezone: primaryChart.timezone,
        lines: primaryChart.lines,
        visiblePlanets: ALL_PLANETS,
        visibleAngles: ALL_ANGLES,
        useAllLines: true,
        topCities,
        couplesMode: edition === 'couples',
        partnerInput: PRIVATE_PARTNER_BIRTH,
        partnerLines: partnerChart.lines,
        topCoupleCities,
        hideBirthDetails: false,
        cautionCities,
        lifeMapEntries: [
          {
            name: 'Atchison',
            country: 'United States',
            lat: 39.5631,
            lon: -95.1216,
            kind: 'birthplace',
          },
          {
            name: 'Lisbon',
            country: 'Portugal',
            lat: 38.7223,
            lon: -9.1393,
            kind: 'dream',
          },
        ],
      });

      expect(canvas.width).toBe(1080);
      expect(canvas.height).toBe(1920);
      expect(texts.length).toBeGreaterThan(15);

      const joined = texts.join('\n');
      expect(findBirthPiiLeaks(texts, PRIVATE_PRIMARY_BIRTH, PRIVATE_PARTNER_BIRTH)).toEqual([]);
      expect(joined.toLowerCase()).not.toContain('atchison');
      expect(joined.toLowerCase()).not.toContain('winterthur');
      expect(joined.toLowerCase()).toContain(PUBLIC_BRAND_DOMAIN);

      if (edition === 'nocturne') {
        expect(joined).toContain('CORE PLANETARY LINES');
        expect(joined).toContain('TOP RECOMMENDED CITIES');
        expect(joined).toMatch(/\bSUN\s+(MC|IC|ASC|DSC)\b/);
        expect(joined).toMatch(/\bVENUS\s+(MC|IC|ASC|DSC)\b/);
        expect(joined).toMatch(/\bJUPITER\s+(MC|IC|ASC|DSC)\b/);
        const curatedTop3 = topCities.filter((c) => c.city.tier !== 'unfiltered').slice(0, 3);
        for (const item of curatedTop3) {
          expect(joined).toContain(item.city.name.toUpperCase());
        }
      }

      if (edition === 'couples') {
        expect(joined).not.toContain('━━  A SKY');
        expect(joined).toContain('YOUR SKY (CHAMPAGNE)');
      }
    },
  );

  it('keeps Edition III Lead Sanctuary and Next Horizon distinct when user has no logged Life Map chapters', async () => {
    const { canvas, texts } = createRecordingCanvas();
    await renderObservatoryPoster(canvas, {
      edition: 'atelier',
      title: 'My Celestial Atlas',
      birthInput: PRIVATE_PRIMARY_BIRTH,
      timezone: primaryChart.timezone,
      lines: primaryChart.lines,
      visiblePlanets: ALL_PLANETS,
      visibleAngles: ALL_ANGLES,
      useAllLines: true,
      topCities,
      couplesMode: false,
      hideBirthDetails: true,
      cautionCities,
      lifeMapEntries: [],
    });

    const mrz = texts.find((t) => t.startsWith('P<MYS<<')) ?? '';
    const match = mrz.match(/^P<MYS<<([A-Z]{3})<([A-Z]{3})<</);
    expect(match).not.toBeNull();
    expect(match?.[1]).not.toBe(match?.[2]);
    expect(findBirthPiiLeaks(texts, PRIVATE_PRIMARY_BIRTH)).toEqual([]);
  });
});

describe('HLO-702 verified $19 20-city PDF upsell and modal contract', () => {
  it('resolves verified $19 once, owned, and unavailable states against actual 20-city entitlements', () => {
    const emptyHosted = {
      isLiveConfigured: false,
      priceVariant: 'standard' as const,
      urls: { personal: null, couples: null, circle: null },
    };

    const standardOffer = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: true, products: ['personal'], access: [] },
      variant: 'standard',
      checkoutConfig: emptyHosted,
    });
    const standardUpsell = resolvePosterMonographUpsell({
      personalOffer: standardOffer,
      personalTier: { priceDisplay: '$19' },
      isUnlocked: false,
      hasMonographPreviewAction: true,
    });
    expect(standardUpsell.mode).toBe('offer');
    expect(standardUpsell.priceTag).toBe('$19 once');
    expect(standardUpsell.primaryCta).toBe('Unlock 20-city PDF report ($19 once)');
    expect(standardUpsell.description).toContain('20 ranked cities');
    expect(standardUpsell.description).not.toContain('15 ');
    expect(standardUpsell.secondaryCta).toBe('Read Chapter 1 free');

    const ownedOffer = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: true, products: ['personal'], access: ['personal'] },
      variant: 'standard',
      checkoutConfig: emptyHosted,
    });
    const ownedUpsell = resolvePosterMonographUpsell({
      personalOffer: ownedOffer,
      personalTier: { priceDisplay: '$19' },
      isUnlocked: true,
      hasMonographPreviewAction: true,
    });
    expect(ownedUpsell.mode).toBe('owned');
    expect(ownedUpsell.priceTag).toBeNull();
    expect(ownedUpsell.primaryCta).toBe('Open printable PDF monograph');
    expect(ownedUpsell.description).not.toMatch(/\$\d/);

    const unavailableOffer = resolvePersonalOffer({
      billing: { phase: 'loaded', ready: false, products: [], access: [] },
      variant: 'standard',
      checkoutConfig: emptyHosted,
    });
    const neutralUpsell = resolvePosterMonographUpsell({
      personalOffer: unavailableOffer,
      personalTier: { priceDisplay: '$19' },
      isUnlocked: false,
      hasMonographPreviewAction: true,
    });
    expect(neutralUpsell.mode).toBe('neutral');
    expect(neutralUpsell.priceTag).toBeNull();
    expect(neutralUpsell.primaryCta).not.toMatch(/\$\d/);
    expect(neutralUpsell.description).not.toMatch(/\$\d/);
  });

  it('renders PosterExportModal with free download unblocked, locked Zero-PII shield, and non-blocking 20-city PDF link', () => {
    const chart = computeChartFromBirthInput(PRIVATE_PRIMARY_BIRTH);
    const ranked = scoreCities(chart.lines, RELOCATION_CITIES);
    const html = renderToStaticMarkup(
      createElement(PosterExportModal, {
        open: true,
        onClose: () => {},
        defaultTitle: 'Atchison, KS — Natal Atlas',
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
    expect(html).toContain('data-zero-pii="true"');
    expect(html).toContain('Zero-PII share protection');
    expect(html).not.toContain('Show birth timestamp');
    expect(html).not.toContain('Atchison');
    expect(html).not.toContain('1992-07-19');
    expect(html).not.toContain('06:42');
    expect(html).toContain('Unlock 20-city PDF report ($19 once)');
    expect(html).toContain('Read Chapter 1 free');
  });
});
