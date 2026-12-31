import rawCities from './relocationCities.json';
import type { CityLocation, Dimension } from '../engine/types';

export type CityPairSlug = 'lisbon-vs-tokyo' | 'tokyo-vs-new-york';

export type CityPairCityId = 'lisbon' | 'tokyo' | 'new-york';

export interface CityPairChecklistItem {
  readonly title: string;
  readonly detail: string;
}

export interface CityPairLineLens {
  readonly axisLabel: string;
  readonly engineDimension: Dimension;
  readonly focusAngles: string;
  readonly explanation: string;
}

export interface CityPairSpec {
  readonly slug: CityPairSlug;
  readonly aId: 'lisbon' | 'tokyo';
  readonly bId: 'tokyo' | 'new-york';
  readonly scenario: 'remote-work' | 'cross-day-contact';
  readonly sampleAnchor: CityPairSlug;
  readonly path: `/compare-cities/${CityPairSlug}`;
  readonly h1: string;
  readonly title: string;
  readonly description: string;
  readonly breadcrumbLabel: string;
  readonly otherSlug: CityPairSlug;
  readonly pairLinkSummary: string;
  readonly heroSubline: string;
  readonly clockHeadline: string;
  readonly clockSummary: string;
  readonly clockDstNote: string;
  readonly cityAClockRole: string;
  readonly cityBClockRole: string;
  readonly clockRelativeLabels: readonly [string, string];
  readonly contrastParagraphs: readonly string[];
  readonly readingIntro: string;
  readonly lineLenses: readonly [CityPairLineLens, CityPairLineLens];
  readonly readingCaution: string;
  readonly previewFocusDimension: Dimension;
  readonly previewFocusLabel: string;
  readonly previewBridgeNote: string;
  readonly checkIntro: string;
  readonly checklist: readonly [CityPairChecklistItem, CityPairChecklistItem, CityPairChecklistItem];
}

export const REFERENCE_CLOCK_ISO = '2027-01-15T15:00:00Z';
export const REFERENCE_CLOCK_UTC = new Date(REFERENCE_CLOCK_ISO);

export const HERO_FIRST_ANSWER =
  'Neither city wins for everyone. Compare both places using the same birth chart.';

export const CITY_PAIRS: readonly CityPairSpec[] = [
  {
    slug: 'lisbon-vs-tokyo',
    aId: 'lisbon',
    bId: 'tokyo',
    scenario: 'remote-work',
    sampleAnchor: 'lisbon-vs-tokyo',
    path: '/compare-cities/lisbon-vs-tokyo',
    h1: 'Lisbon vs Tokyo Astrocartography',
    title: 'Lisbon vs Tokyo Astrocartography: A Relocation Comparison | MapYourStars',
    description:
      'Compare Lisbon and Tokyo on one birth chart for remote work: Europe/Lisbon vs Asia/Tokyo clocks, Career and Stability scores, and a sample Chapter IV preview.',
    breadcrumbLabel: 'Lisbon vs Tokyo',
    otherSlug: 'tokyo-vs-new-york',
    pairLinkSummary: 'Remote work clocks (Europe/Lisbon vs Asia/Tokyo), Career and Stability',
    heroSubline:
      'Weighing Atlantic Europe against Japan for remote work? Start with how the same UTC workday lands on each clock, then compare Career visibility against Stability on one birth chart.',
    clockHeadline: 'One remote stand-up across Atlantic and Pacific clocks',
    clockSummary:
      'At 15:00 UTC on 15 Jan 2027, a live call with London or New York sits inside Lisbon’s mid-afternoon workday while pushing Tokyo into 00:00 on the following calendar day.',
    clockDstNote:
      'This snapshot uses 15 Jan 2027, 15:00 UTC. Europe/Lisbon shifts clocks seasonally for daylight saving while Asia/Tokyo stays on standard time all year, so the hour difference is not fixed year-round.',
    cityAClockRole: 'Mid-afternoon overlap with European and US East Coast teams',
    cityBClockRole: 'Midnight rollover on the next calendar date after most trains stop',
    clockRelativeLabels: ['Same calendar date as UTC', 'Next calendar day (+1 day vs Lisbon & UTC)'],
    contrastParagraphs: [
      'Lisbon (38.72°N, 9.13°W) and Tokyo (35.69°N, 139.69°E) sit nearly 149 degrees of longitude apart. On a single birth sky, rotating that far east places completely different planets near the Midheaven (MC), Imum Coeli (IC), Ascendant (ASC), and Descendant (DSC).',
      'That is why work visibility and daily recovery often pull in opposite directions between the two cities. A chart with Sun, Jupiter, or Saturn close to the Midheaven in one city can raise Career weight while leaving Stability near the 45-point neutral baseline—or even lowering it if Mars or Saturn sits inside 350 km. Meanwhile the other city may feel quieter on the Peace/Stability axis without placing a strong career line overhead.',
    ],
    readingIntro:
      'Run both cities on the exact same birth date, local birth time, and birthplace in the free comparison tool, then inspect Career alongside Stability before looking at Lifestyle or Connections.',
    lineLenses: [
      {
        axisLabel: 'Career',
        engineDimension: 'Career',
        focusAngles: 'MC (Midheaven) & ASC lines within 350 km',
        explanation:
          'Tracks public visibility, vocational momentum, and external output. Strong Sun, Jupiter, or Mercury MC corridors lift the score, yet intense pace does not automatically equal day-to-day ease.',
      },
      {
        axisLabel: 'Stability',
        engineDimension: 'Peace',
        focusAngles: 'IC (Imum Coeli) & Moon / Venus corridors',
        explanation:
          'Mapped from the atlas Peace dimension to reflect quiet grounding and nervous-system rest. Tight Mars, Saturn, or Pluto lines inside 350 km can pull Stability below the 45-point neutral line even when Career reads high.',
      },
    ],
    readingCaution:
      'Scores run from 0 to 100 with 45 as neutral and represent symbolic raised-cosine model weights (fading to zero at 350 km)—never statistical probabilities, income forecasts, or relocation guarantees. Because 15 minutes of birth-time uncertainty shifts longitudes by 3.75° (~330 km at mid-latitudes), check whether a score depends on a single tight line before treating it as stable.',
    previewFocusDimension: 'Career',
    previewFocusLabel: 'Career',
    previewBridgeNote:
      'Below is one live row from Chapter IV of the public-archive sample monograph (Taylor Swift) comparing Lisbon and Tokyo, followed by an expandable ledger with all five monograph dimensions and the ±15-minute birth-time audit.',
    checkIntro:
      'Astrocartography highlights symbolic questions to test—not legal, financial, or practical answers. Verify these ground realities independently before choosing a remote base.',
    checklist: [
      {
        title: 'Test both winter and summer meeting schedules',
        detail:
          'Run a full week of real client or team calls against Europe/Lisbon (which observes seasonal clock changes) and Asia/Tokyo (no daylight saving) to see whether recurring stand-ups erode sleep or evening recovery.',
      },
      {
        title: 'Check residential workspace and late-evening transit',
        detail:
          'Confirm upload reliability in the actual neighborhood you would rent and check how you would get home if international meetings end late at night.',
      },
      {
        title: 'Verify visas, taxes, housing costs, and local rules separately',
        detail:
          'MapYourStars does not evaluate immigration permits, rent markets, tax residency, or neighborhood safety. Confirm official government requirements and real lease quotes during a short trial stay.',
      },
    ],
  },
  {
    slug: 'tokyo-vs-new-york',
    aId: 'tokyo',
    bId: 'new-york',
    scenario: 'cross-day-contact',
    sampleAnchor: 'tokyo-vs-new-york',
    path: '/compare-cities/tokyo-vs-new-york',
    h1: 'Tokyo vs New York Astrocartography',
    title: 'Tokyo vs New York Astrocartography: A Relocation Comparison | MapYourStars',
    description:
      'Compare Tokyo and New York on one birth chart across a date-line split: next-day clock shifts, Connections vs Career readings, and a sample Chapter IV table.',
    breadcrumbLabel: 'Tokyo vs New York',
    otherSlug: 'lisbon-vs-tokyo',
    pairLinkSummary: 'Cross-day contact (Asia/Tokyo vs America/New_York), Connections and Career',
    heroSubline:
      'Balancing life or clients across Japan and the US East Coast? Check how one UTC timestamp lands on two different calendar days, then separate Connections warmth from Career traction on one birth chart.',
    clockHeadline: 'One check-in across two different calendar days',
    clockSummary:
      'At 15:00 UTC on 15 Jan 2027, New York is mid-morning on Friday (10:00) while Tokyo has already crossed into midnight on Saturday (00:00, 16 Jan)—putting callers on different calendar dates.',
    clockDstNote:
      'This snapshot uses 15 Jan 2027, 15:00 UTC. America/New_York switches between standard and daylight time while Asia/Tokyo does not observe daylight saving, so the offset changes between winter and summer.',
    cityAClockRole: 'Midnight on the next day—Friday morning in New York is Saturday in Tokyo',
    cityBClockRole: 'Mid-morning on the previous calendar day relative to Tokyo',
    clockRelativeLabels: ['Next calendar day (+1 day vs New York & UTC)', 'Previous calendar day vs Tokyo (same date as UTC)'],
    contrastParagraphs: [
      'Tokyo (35.69°N, 139.69°E) and New York (40.71°N, 74.01°W) span roughly 146 degrees across the Pacific, creating an everyday cross-date rhythm for family calls, creative collaborators, and distributed teams. Any comparison starts with which side absorbs early mornings or late nights.',
      'On the astrocartography layer, inspect Connections beside Career—and keep them distinct. A nearby Venus line (especially Venus DSC or Venus ASC) can lift Connections by pointing to warmth, hospitality, or aesthetic affinity, yet a Venus line is not a substitute for hiring demand, work authorization, or career traction. Conversely, a strong Midheaven (MC) line may lift Career weight in one metropolis without automatically creating easy social belonging.',
    ],
    readingIntro:
      'Compute both destinations from one birth moment on the free comparison page, then inspect Connections and Career side by side before opening the full 48-line distance table.',
    lineLenses: [
      {
        axisLabel: 'Connections',
        engineDimension: 'Love',
        focusAngles: 'DSC (Descendant), Venus & Moon lines within 350 km',
        explanation:
          'Mapped from the atlas Love dimension to describe social warmth, reciprocity, and one-on-one ease. A close Venus line can raise Connections without implying job offers, commercial leverage, or guaranteed relationships.',
      },
      {
        axisLabel: 'Career',
        engineDimension: 'Career',
        focusAngles: 'MC (Midheaven), Sun, Jupiter & Saturn corridors',
        explanation:
          'Reflects public ambition, visibility, and structured effort. Check whether Saturn, Mars, or Pluto also pass within 350 km so you can see where career pressure trades off against Stability.',
      },
    ],
    readingCaution:
      'All four scores (0–100, neutral 45) are deterministic raised-cosine model weights inside a 350 km orb—not probabilities of landing work, meeting a partner, or thriving socially. Inspect every active line in the breakdown rather than judging either city from a single Venus or Jupiter mention.',
    previewFocusDimension: 'Love',
    previewFocusLabel: 'Love (Connections lens)',
    previewBridgeNote:
      'Below is one live row from Chapter IV of the public-archive sample monograph (Taylor Swift) comparing Tokyo and New York, followed by an expandable ledger with all five monograph dimensions and the ±15-minute birth-time audit.',
    checkIntro:
      'A relocation map frames personal reflection; it cannot measure local job markets, rent contracts, or visa eligibility. Check these practical points before committing to either side of the Pacific.',
    checklist: [
      {
        title: 'Plan around cross-day deadlines and family contact',
        detail:
          'Verify how often work or family requires live calls across America/New_York and Asia/Tokyo, and confirm who handles early-morning or late-night slots as US daylight saving shifts the gap.',
      },
      {
        title: 'Separate local career demand from symbolic Venus or Jupiter lines',
        detail:
          'Check actual industry hiring, language fluency expectations, sponsorship paths, and local professional networks in your field rather than inferring career opportunity from a favorable relational line.',
      },
      {
        title: 'Audit leases, healthcare, and total monthly costs on the ground',
        detail:
          'Confirm upfront move-in fees, guarantor or credit rules, insurance coverage, and neighborhood transit through official sources and an in-person test visit before signing a long-term lease.',
      },
    ],
  },
] as const;

const ALL_CITIES = rawCities as CityLocation[];
const CITY_BY_ID = new Map<string, CityLocation>(ALL_CITIES.map((city) => [city.id, city]));
const PAIR_BY_SLUG = new Map<string, CityPairSpec>(CITY_PAIRS.map((pair) => [pair.slug, pair]));

export const CITY_PAIR_PATHS: readonly string[] = CITY_PAIRS.map((pair) => pair.path);

export function getCityPair(slug: string | null | undefined): CityPairSpec | undefined {
  if (!slug) return undefined;
  return PAIR_BY_SLUG.get(slug);
}

export function getCityPairByPath(pathname: string): CityPairSpec | undefined {
  const normalized = pathname.split(/[?#]/, 1)[0].replace(/\/+$/, '');
  if (!normalized.startsWith('/compare-cities/')) return undefined;
  const slug = normalized.slice('/compare-cities/'.length);
  if (!slug || slug.includes('/')) return undefined;
  return getCityPair(slug);
}

/**
 * Resolves a whitelisted pair from a query string (?pair=...).
 * Unknown, reversed, or malformed values silently return undefined and are never echoed.
 */
export function getCityPairFromSearch(search: string): CityPairSpec | undefined {
  if (!search) return undefined;
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('pair');
    return getCityPair(raw);
  } catch {
    return undefined;
  }
}

/**
 * Returns a clean "?pair={slug}" query string ONLY when the input search contains
 * an exact whitelisted pair slug; returns "" otherwise so unverified params never forward.
 */
export function getWhitelistedPairQuery(search: string): string {
  const pair = getCityPairFromSearch(search);
  return pair ? `?pair=${pair.slug}` : '';
}

export function resolvePairCities(pair: CityPairSpec): {
  cityA: CityLocation;
  cityB: CityLocation;
} {
  const cityA = CITY_BY_ID.get(pair.aId);
  const cityB = CITY_BY_ID.get(pair.bId);
  if (!cityA || !cityB) {
    throw new Error(`Missing whitelisted city in relocationCities.json for pair: ${pair.slug}`);
  }
  return { cityA, cityB };
}

export interface CityClockSnapshot {
  readonly tz: string;
  readonly weekday: string;
  readonly dateLabel: string;
  readonly timeLabel: string;
  readonly fullLabel: string;
  readonly isoInstant: string;
}

/**
 * Formats a deterministic UTC reference instant (default 2027-01-15 15:00 UTC)
 * in the city's IANA timezone via Intl.DateTimeFormat with h23 (00:00..23:59).
 */
export function formatCityClockSnapshot(
  tz: string,
  utcDate: Date = REFERENCE_CLOCK_UTC,
): CityClockSnapshot {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(utcDate).map((part) => [part.type, part.value]),
  );
  const weekday = parts.weekday ?? '';
  const dateLabel = `${parts.day ?? ''} ${parts.month ?? ''} ${parts.year ?? ''}`.trim();
  const timeLabel = `${parts.hour ?? '00'}:${parts.minute ?? '00'}`;
  return {
    tz,
    weekday,
    dateLabel,
    timeLabel,
    fullLabel: `${weekday}, ${dateLabel} · ${timeLabel}`,
    isoInstant: utcDate.toISOString(),
  };
}
