import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import relocationCitiesRaw from '../src/data/relocationCities.json';
import {
  computeCautionCities,
  computeChartFromBirthInput,
  computeParanCrossings,
  scoreCities,
  scoreCouples,
  type BirthInput,
  type CityLocation,
} from '../src/engine';
import { MonographReader } from '../src/components/MonographReader';
import { resolveMonographOffers, type BillingSnapshot } from '../src/lib/personalOffer';

const RELOCATION_CITIES = relocationCitiesRaw as unknown as CityLocation[];

const SAMPLE_PRIMARY_BIRTH: BirthInput = {
  birthDate: '1992-07-19',
  birthTime: '06:42',
  tz: 'America/Chicago',
  lat: 39.5631,
  lon: -95.1216,
  city: 'Kansas City',
  country: 'United States',
};

const SAMPLE_PARTNER_BIRTH: BirthInput = {
  birthDate: '1994-11-03',
  birthTime: '14:35',
  tz: 'Europe/Zurich',
  lat: 47.3769,
  lon: 8.5417,
  city: 'Zurich',
  country: 'Switzerland',
};

const EMPTY_HOSTED = {
  isLiveConfigured: false,
  priceVariant: 'standard' as const,
  urls: { personal: null, couples: null, circle: null },
};

function extractSection(html: string, startMarker: string, endTag: string): string {
  const start = html.indexOf(startMarker);
  expect(start, `missing marker: ${startMarker}`).toBeGreaterThanOrEqual(0);
  const end = html.indexOf(endTag, start);
  expect(end, `missing end tag ${endTag} after ${startMarker}`).toBeGreaterThan(start);
  return html.slice(start, end + endTag.length);
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

describe('HLO-762 P1 #1 — resolveMonographOffers per-product verified purchasable state', () => {
  it('fails closed for both personal and couples on plan pending, 404/503 failed, unavailable, returning, or owned', () => {
    const blockedCases: Array<{ name: string; billing: BillingSnapshot; isUnlocked?: boolean }> = [
      {
        name: 'plan pending (loading)',
        billing: { phase: 'loading', ready: false, products: [], access: [] },
      },
      {
        name: 'plan 404 / 503 (failed)',
        billing: { phase: 'failed', ready: false, products: [], access: [] },
      },
      {
        name: 'plan 200 setup / unavailable',
        billing: { phase: 'loaded', ready: false, products: [], access: [] },
      },
      {
        name: 'plan returning from checkout',
        billing: {
          phase: 'loaded',
          ready: true,
          products: ['personal', 'couples'],
          access: [],
          returning: true,
        },
      },
      {
        name: 'already unlocked prop',
        billing: { phase: 'loaded', ready: true, products: ['personal', 'couples'], access: [] },
        isUnlocked: true,
      },
      {
        name: 'already has verified access grant',
        billing: {
          phase: 'loaded',
          ready: true,
          products: ['personal', 'couples'],
          access: ['personal'],
        },
      },
    ];

    for (const c of blockedCases) {
      const offers = resolveMonographOffers({
        billing: c.billing,
        variant: 'standard',
        checkoutConfig: EMPTY_HOSTED,
        isUnlocked: c.isUnlocked ?? false,
      });
      expect(offers.personal, `${c.name} personal`).toEqual({
        purchasable: false,
        priceDisplay: null,
      });
      expect(offers.couples, `${c.name} couples`).toEqual({
        purchasable: false,
        priceDisplay: null,
      });
    }
  });

  it('verifies personal and couples products independently on 200 /api/pay/plan responses', () => {
    const personalOnly = resolveMonographOffers({
      billing: { phase: 'loaded', ready: true, products: ['personal'], access: [] },
      variant: 'standard',
      checkoutConfig: EMPTY_HOSTED,
    });
    expect(personalOnly.personal).toEqual({ purchasable: true, priceDisplay: '$19' });
    expect(personalOnly.couples).toEqual({ purchasable: false, priceDisplay: null });

    const couplesOnly = resolveMonographOffers({
      billing: { phase: 'loaded', ready: true, products: ['couples'], access: [] },
      variant: 'standard',
      checkoutConfig: EMPTY_HOSTED,
    });
    expect(couplesOnly.personal).toEqual({ purchasable: false, priceDisplay: null });
    expect(couplesOnly.couples).toEqual({ purchasable: true, priceDisplay: '$29' });

    const bothLive = resolveMonographOffers({
      billing: { phase: 'loaded', ready: true, products: ['personal', 'couples', 'circle'], access: [] },
      variant: 'standard',
      checkoutConfig: EMPTY_HOSTED,
    });
    expect(bothLive.personal).toEqual({ purchasable: true, priceDisplay: '$19' });
    expect(bothLive.couples).toEqual({ purchasable: true, priceDisplay: '$29' });
  });
});

describe('HLO-762 P1 #1 — MonographReader top bar & end-of-chapter purchase gating', () => {
  const primaryChart = computeChartFromBirthInput(SAMPLE_PRIMARY_BIRTH);
  const partnerChart = computeChartFromBirthInput(SAMPLE_PARTNER_BIRTH);
  const scoredCities = scoreCities(primaryChart.lines, RELOCATION_CITIES);
  const cautionCities = computeCautionCities(primaryChart.lines, RELOCATION_CITIES, 10);
  const parans = computeParanCrossings(primaryChart.lines);
  const coupleResults = scoreCouples(primaryChart.lines, partnerChart.lines, RELOCATION_CITIES);

  function renderReader(billingSnapshot?: BillingSnapshot, includeCouples = true) {
    return renderToStaticMarkup(
      createElement(MonographReader, {
        open: true,
        onClose: () => {},
        chartLabel: 'Sample Traveler',
        birthInput: SAMPLE_PRIMARY_BIRTH,
        timezone: primaryChart.timezone,
        lines: primaryChart.lines,
        scoredCities,
        cautionCities,
        parans,
        personalTransits: [],
        sensitivityResult: null,
        solarReturn: null,
        birthdayCities: [],
        coupleResults: includeCouples ? coupleResults : undefined,
        partnerLabel: includeCouples ? 'Partner Sky' : undefined,
        isUnlocked: false,
        onRequestUnlock: () => {},
        billingSnapshot,
      }),
    );
  }

  it('hides prices and purchase promises in toolbar and lock veil when plan is pending, 404/503 failed, or unavailable while keeping Chapter I preview', () => {
    const blockedSnapshots: Array<{ name: string; snapshot?: BillingSnapshot }> = [
      { name: 'SSR default / plan pending', snapshot: undefined },
      {
        name: 'explicit plan pending (loading)',
        snapshot: { phase: 'loading', ready: false, products: [], access: [] },
      },
      {
        name: 'plan 404 / 503 (failed)',
        snapshot: { phase: 'failed', ready: false, products: [], access: [] },
      },
      {
        name: 'plan 200 unavailable',
        snapshot: { phase: 'loaded', ready: false, products: [], access: [] },
      },
    ];

    for (const item of blockedSnapshots) {
      const html = renderReader(item.snapshot, true);
      const toolbarHtml = extractSection(html, '<header class="monograph-toolbar">', '</header>');
      const veilHtml = extractSection(html, '<section id="monograph-lock-veil"', '</section>');
      const toolbarText = stripTags(toolbarHtml);
      const veilText = stripTags(veilHtml);

      // Toolbar: no price, no commission/unlock CTA; keeps Print & Close
      expect(toolbarText, `${item.name} toolbar price leak`).not.toMatch(/\$\d/);
      expect(toolbarText, `${item.name} toolbar purchase promise`).not.toMatch(
        /\b(commission|unlock|buy|purchase|checkout|order|one-time)\b/i,
      );
      expect(toolbarText).toContain('Print / Save as PDF');
      expect(toolbarText).toContain('Close');
      expect(toolbarHtml).toContain('class="monograph-btn monograph-btn--ghost monograph-toolbar__close"');

      // End-of-chapter veil: neutral mode, zero prices, zero purchase promises
      expect(veilHtml, `${item.name} veil mode`).toContain('data-monograph-offer-mode="neutral"');
      expect(veilText, `${item.name} veil price leak`).not.toMatch(/\$\d|\bonce\b|one-time/i);
      expect(veilText, `${item.name} veil purchase promise`).not.toMatch(
        /\b(commission|unlock|buy|purchase|checkout|order|payment|refund|auto-renews|upgrade credit|ready to bind)\b/i,
      );
      expect(veilText).toContain('Chapter I Free Preview Complete');
      expect(veilText).toContain('Return to Chapter I Preview');
      expect(veilText).toContain('Return to Atlas Studio');

      // Free preview chapters remain intact
      expect(html).toContain('id="monograph-ch-0"');
      expect(html).toContain('id="monograph-ch-1"');
      expect(html).toContain('Where Your Sky Lands First');
    }
  });

  it('restores exact purchasable $19 personal and $29 couples entries on normal 200 live plan', () => {
    const html = renderReader(
      { phase: 'loaded', ready: true, products: ['personal', 'couples', 'circle'], access: [] },
      true,
    );
    const toolbarHtml = extractSection(html, '<header class="monograph-toolbar">', '</header>');
    const veilHtml = extractSection(html, '<section id="monograph-lock-veil"', '</section>');

    expect(stripTags(toolbarHtml)).toContain('Commission Full Edition — $19');
    expect(stripTags(toolbarHtml)).toContain('Print / Save as PDF');
    expect(stripTags(toolbarHtml)).toContain('Close');

    expect(veilHtml).toContain('data-monograph-offer-mode="offer"');
    const veilText = stripTags(veilHtml);
    expect(veilText).toContain('Your Complete 30-Page Monograph Is Ready to Bind.');
    expect(veilText).toContain('Commission Complete 30-Page Edition — $19');
    expect(veilText).toContain('Couples &amp; Shared Horizons — $29');
    expect(veilText).toContain('One-time payment · Never auto-renews');
    expect(veilText).toContain('14-day satisfaction refund');
    expect(veilText).toContain(
      'Already purchased? Email hello@mapyourstars.com with your receipt before upgrading',
    );
    expect(veilText).not.toContain('100% upgrade credit');
  });

  it('gates each product independently when 200 plan lists only personal or only couples', () => {
    // Only personal purchasable -> hides $29 Couples button even when coupleResults are present
    const personalOnlyHtml = renderReader(
      { phase: 'loaded', ready: true, products: ['personal'], access: [] },
      true,
    );
    const pToolbar = stripTags(
      extractSection(personalOnlyHtml, '<header class="monograph-toolbar">', '</header>'),
    );
    const pVeil = stripTags(
      extractSection(personalOnlyHtml, '<section id="monograph-lock-veil"', '</section>'),
    );
    expect(pToolbar).toContain('Commission Full Edition — $19');
    expect(pVeil).toContain('Commission Complete 30-Page Edition — $19');
    expect(pVeil).not.toContain('$29');
    expect(pVeil).not.toContain('Couples &amp; Shared Horizons —');

    // Only couples purchasable -> hides $19 toolbar & veil personal CTAs, keeps $29 Couples CTA when coupleResults exist
    const couplesOnlyHtml = renderReader(
      { phase: 'loaded', ready: true, products: ['couples'], access: [] },
      true,
    );
    const cToolbar = stripTags(
      extractSection(couplesOnlyHtml, '<header class="monograph-toolbar">', '</header>'),
    );
    const cVeil = stripTags(
      extractSection(couplesOnlyHtml, '<section id="monograph-lock-veil"', '</section>'),
    );
    expect(cToolbar).not.toMatch(/\$\d/);
    expect(cToolbar).not.toContain('Commission Full Edition');
    expect(cVeil).not.toContain('$19');
    expect(cVeil).toContain('Couples &amp; Shared Horizons — $29');

    // Only couples purchasable with solo chart (no coupleResults) -> neutral veil, zero purchase buttons
    const couplesSoloHtml = renderReader(
      { phase: 'loaded', ready: true, products: ['couples'], access: [] },
      false,
    );
    const csVeilHtml = extractSection(couplesSoloHtml, '<section id="monograph-lock-veil"', '</section>');
    expect(csVeilHtml).toContain('data-monograph-offer-mode="neutral"');
    expect(stripTags(csVeilHtml)).not.toMatch(/\$\d/);
  });
});

describe('HLO-762 P1 #2 & #3 — mobile reader toolbar wrap & studio paid-status non-overlap CSS', () => {
  it('monograph.css wraps mobile reader toolbar and pins Close into the top grid area', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/monograph.css'), 'utf8');
    expect(css).toContain("grid-template-areas:\n      'title close'\n      'actions actions';");
    expect(css).toContain('.monograph-toolbar__close');
    expect(css).toContain('flex-wrap: wrap;');
    expect(css).toContain('touch-action: manipulation;');
  });

  it('app.css relocates .mys-paid-status--studio away from the bottom mobile peek bar', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toContain('.mys-paid-status--studio');
    expect(css).toContain('top:calc(var(--topbar-height) + 88px);');
    expect(css).toContain('bottom:auto;');
  });
});
