import type {
  Angle,
  BirthInput,
  CityScoreResult,
  Planet,
  PlanetaryLine,
} from '../engine/types';
import { PLANET_COLORS } from '../data/interpretations';
import type { PricingTier } from '../lib/checkout';
import type { PersonalOfferView } from '../lib/personalOffer';

/**
 * Pure Zero-PII sanitization & public share-card view-model helpers for MapYourStars 9:16 cards.
 *
 * Hard red line: exported public share cards MUST NEVER print:
 * - Birth date (year / month / day in numeric or month-name form)
 * - Birth time (24h / 12h clock or GMST sidereal time)
 * - Birth timezone identifier
 * - Birthplace city/country or exact birthplace latitude/longitude coordinates
 * - Partner birth date, birth time, or birthplace coordinates
 */

export const PUBLIC_BRAND_DOMAIN = 'mapyourstars.com';
export const DEFAULT_SOLO_CARD_INSCRIPTION = 'My Celestial Atlas';
export const DEFAULT_COUPLES_CARD_INSCRIPTION = 'Shared Horizon Atlas';
export const DEFAULT_BOARDING_INSCRIPTION = 'Celestial Horizon Pass';
export const DEFAULT_PASSPORT_INSCRIPTION = 'Celestial Atlas Holder';
export const DEFAULT_PRIMARY_TRAVELER_ALIAS = 'YOU';
export const DEFAULT_PARTNER_TRAVELER_ALIAS = 'CO-PILOT';

/**
 * Closed allowlist of fixed, zero-PII public card inscriptions for Editions I–III.
 * Custom primary/partner profile text or free-form user input is NEVER printed onto
 * public share cards; any value outside this closed allowlist fails closed to fallback.
 */
export const SAFE_PUBLIC_INSCRIPTIONS = [
  DEFAULT_SOLO_CARD_INSCRIPTION,
  DEFAULT_BOARDING_INSCRIPTION,
  DEFAULT_PASSPORT_INSCRIPTION,
  DEFAULT_COUPLES_CARD_INSCRIPTION,
  'Solar & Venus Horizon',
  'Midnight Meridian Folio',
  'Open Horizon Edition',
] as const;

const SAFE_PUBLIC_INSCRIPTION_LOOKUP = new Map<string, string>(
  SAFE_PUBLIC_INSCRIPTIONS.map((label) => [label.toLowerCase(), label]),
);

/**
 * Closed allowlist of fixed, zero-PII public traveler aliases for Edition IV.
 * Custom primary or companion profile names, nicknames, dates, times, or coordinates
 * are NEVER printed onto public share cards.
 */
export const SAFE_PUBLIC_TRAVELER_ALIASES = [
  DEFAULT_PRIMARY_TRAVELER_ALIAS,
  DEFAULT_PARTNER_TRAVELER_ALIAS,
  'TRAVELER A',
  'TRAVELER B',
  'PARTNER',
  'PRIMARY SKY',
  'SHARED SKY',
] as const;

const SAFE_TRAVELER_ALIAS_LOOKUP = new Map<string, string>(
  SAFE_PUBLIC_TRAVELER_ALIASES.map((label) => [label.toLowerCase(), label]),
);

export interface CorePlanetaryHighlight {
  readonly planet: Planet;
  readonly angle: Angle;
  readonly lineLabel: string;
  readonly theme: string;
  readonly cityName: string;
  readonly country: string;
  readonly distanceKm: number;
  readonly score: number;
}

const HEADLINE_PLANETS: readonly Planet[] = ['Sun', 'Venus', 'Jupiter'];

const PLANET_LINE_THEMES: Record<Planet, string> = {
  Sun: 'Radiance & Calling',
  Venus: 'Magnetism & Ease',
  Jupiter: 'Expansion & Luck',
  Moon: 'Belonging & Sanctuary',
  Mercury: 'Voice & Curiosity',
  Mars: 'Drive & Momentum',
  Saturn: 'Craft & Longevity',
  Uranus: 'Breakthrough & Freedom',
  Neptune: 'Imagination & Wonder',
  Pluto: 'Reinvention & Depth',
  Chiron: 'Wisdom & Restoration',
  NorthNode: 'Future Trajectory',
};

const ANGLE_SHORT_THEMES: Record<Angle, string> = {
  MC: 'Career & Visibility',
  IC: 'Home & Roots',
  ASC: 'Vitality & Presence',
  DSC: 'Allies & Love',
};

const ISO_OR_NUMERIC_DATE_RE =
  /\b(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|(?:18|19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))\b/g;
const CLOCK_TIME_RE =
  /(?!9:16\b)(?!16:9\b)\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:\s*(?:am|pm|utc|gmt|est|edt|cst|cdt|mst|mdt|pst|pdt|cet|cest|jst|bst|ist))?\b/gi;
const GMST_RE = /\bGMST\s+\d{1,2}h(?:\s*\d{1,2}m)?\b/gi;
const DMS_OR_CARDINAL_COORD_RE =
  /\b\d{1,3}(?:\.\d+)?\s*°?\s*[NSEW]\b(?:\s*[,/]?\s*\d{1,3}(?:\.\d+)?\s*°?\s*[NSEW]\b)?/gi;
const DECIMAL_COORD_PAIR_RE = /[+-]?\d{1,2}\.\d{2,}\s*(?:[,/]|\s)\s*[+-]?\d{1,3}\.\d{2,}/g;

function resolveSafeFallbackInscription(fallback: string): string {
  const normalized = (fallback ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  return SAFE_PUBLIC_INSCRIPTION_LOOKUP.get(normalized) ?? DEFAULT_SOLO_CARD_INSCRIPTION;
}

function resolveSafeFallbackTravelerAlias(fallback: string): string {
  const normalized = (fallback ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  return SAFE_TRAVELER_ALIAS_LOOKUP.get(normalized) ?? DEFAULT_PRIMARY_TRAVELER_ALIAS;
}

/**
 * Enforces fail-closed zero-PII card inscriptions for public Exports I–III.
 * Only fixed inscriptions in SAFE_PUBLIC_INSCRIPTIONS are allowed; any custom input
 * or string that cannot be proven safe immediately falls back to a fixed safe inscription.
 */
export function sanitizePublicCardInscription(
  raw: string | undefined,
  _birthInput?: BirthInput,
  fallback = DEFAULT_SOLO_CARD_INSCRIPTION,
  _partnerInput?: BirthInput,
): string {
  const safeFallback = resolveSafeFallbackInscription(fallback);
  const normalized = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (!normalized) return safeFallback;

  const exactSafe = SAFE_PUBLIC_INSCRIPTION_LOOKUP.get(normalized.toLowerCase());
  return exactSafe ?? safeFallback;
}

/**
 * Returns a fixed, zero-PII default inscription for public share cards.
 * Never embeds user, companion, or profile names into public card titles.
 */
export function buildSafeDefaultCardTitle(options: {
  presetName?: string | null;
  couplesMode?: boolean;
  partnerPresetName?: string | null;
}): string {
  if (options.couplesMode) {
    return DEFAULT_COUPLES_CARD_INSCRIPTION;
  }
  return DEFAULT_SOLO_CARD_INSCRIPTION;
}

/**
 * Enforces fail-closed zero-PII traveler aliases for Couples Edition IV.
 * Only fixed public aliases in SAFE_PUBLIC_TRAVELER_ALIASES are allowed; custom primary
 * or companion profile labels (names, dates, times, coordinates, or cities) immediately
 * fall back to fixed safe aliases ('YOU' / 'CO-PILOT').
 */
export function sanitizePublicTravelerLabel(
  raw: string | undefined,
  _birthInput: BirthInput | undefined,
  fallback: string = DEFAULT_PRIMARY_TRAVELER_ALIAS,
  _otherBirthInput?: BirthInput,
): string {
  const safeFallback = resolveSafeFallbackTravelerAlias(fallback);
  const normalized = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (!normalized) return safeFallback;

  const exactSafe = SAFE_TRAVELER_ALIAS_LOOKUP.get(normalized.toLowerCase());
  return exactSafe ?? safeFallback;
}

/**
 * Extracts 3 public-safe Core Planetary Line highlights (prioritizing Sun / Venus / Jupiter
 * when strongly active across the user's curated destinations, then filling with the strongest
 * remaining active planetary lines) for the 9:16 social share card.
 */
export function extractCorePlanetaryHighlights(
  topCities: readonly CityScoreResult[],
  lines: readonly PlanetaryLine[],
  visiblePlanets?: ReadonlySet<Planet>,
  useAllLines = true,
  count = 3,
): CorePlanetaryHighlight[] {
  const curated = topCities.filter((c) => c.city.tier !== 'unfiltered');
  const pool = curated.length >= 6 ? curated : topCities;

  const isPlanetAllowed = (planet: Planet): boolean =>
    useAllLines || !visiblePlanets || visiblePlanets.size === 0 || visiblePlanets.has(planet);

  // Find the single strongest curated city resonance for each planet
  const bestByPlanet = new Map<Planet, CorePlanetaryHighlight>();

  for (const cityResult of pool) {
    const candidates =
      cityResult.influences.length > 0
        ? cityResult.influences
        : cityResult.closestLine
          ? [cityResult.closestLine]
          : [];

    for (const inf of candidates) {
      if (!isPlanetAllowed(inf.planet)) continue;
      const planetLabel =
        PLANET_COLORS[inf.planet]?.label ??
        (inf.planet === 'NorthNode' ? 'North Node' : inf.planet);
      const rankMetric =
        cityResult.overallScore * 1.4 - Math.min(inf.distanceKm, 450) * 0.22;
      const existing = bestByPlanet.get(inf.planet);
      const existingMetric = existing
        ? existing.score * 1.4 - Math.min(existing.distanceKm, 450) * 0.22
        : -Infinity;

      if (!existing || rankMetric > existingMetric) {
        bestByPlanet.set(inf.planet, {
          planet: inf.planet,
          angle: inf.angle,
          lineLabel: `${planetLabel} ${inf.angle}`,
          theme: PLANET_LINE_THEMES[inf.planet] ?? ANGLE_SHORT_THEMES[inf.angle],
          cityName: cityResult.city.name,
          country: cityResult.city.country,
          distanceKm: Math.round(inf.distanceKm),
          score: cityResult.overallScore,
        });
      }
    }
  }

  const picked: CorePlanetaryHighlight[] = [];
  const usedPlanets = new Set<Planet>();

  // 1. Prioritize Sun, Venus, Jupiter whenever they have real resonances in the user's map
  for (const headlinePlanet of HEADLINE_PLANETS) {
    if (picked.length >= count) break;
    const match = bestByPlanet.get(headlinePlanet);
    if (match) {
      picked.push(match);
      usedPlanets.add(headlinePlanet);
    }
  }

  // 2. Fill any remaining slots with the strongest other active planetary lines
  if (picked.length < count) {
    const remaining = [...bestByPlanet.values()]
      .filter((item) => !usedPlanets.has(item.planet))
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.distanceKm - b.distanceKm ||
          a.lineLabel.localeCompare(b.lineLabel),
      );
    for (const item of remaining) {
      if (picked.length >= count) break;
      picked.push(item);
      usedPlanets.add(item.planet);
    }
  }

  // 3. Fallback when topCities is sparse: pull distinct available planetary lines cleanly
  if (picked.length < count) {
    const fallbackCity = pool[0]?.city;
    for (const line of lines) {
      if (picked.length >= count) break;
      if (!isPlanetAllowed(line.planet) || usedPlanets.has(line.planet)) continue;
      const planetLabel =
        PLANET_COLORS[line.planet]?.label ??
        (line.planet === 'NorthNode' ? 'North Node' : line.planet);
      picked.push({
        planet: line.planet,
        angle: line.angle,
        lineLabel: `${planetLabel} ${line.angle}`,
        theme: PLANET_LINE_THEMES[line.planet] ?? ANGLE_SHORT_THEMES[line.angle],
        cityName: fallbackCity?.name ?? 'Open Horizon',
        country: fallbackCity?.country ?? '',
        distanceKm: 0,
        score: pool[0]?.overallScore ?? 75,
      });
      usedPlanets.add(line.planet);
    }
  }

  return picked;
}

/**
 * Formats a public destination location string (country & optional region)
 * without exposing raw latitude/longitude coordinates on social share cards.
 */
export function formatPublicCityRegion(country: string, region?: string): string {
  const cleanCountry = (country || '').trim();
  const cleanRegion = (region || '').trim();
  if (cleanCountry && cleanRegion && cleanRegion.toLowerCase() !== cleanCountry.toLowerCase()) {
    return `${cleanCountry.toUpperCase()}  ·  ${cleanRegion.toUpperCase()}`;
  }
  return (cleanCountry || 'GLOBAL DESTINATION').toUpperCase();
}

/**
 * Builds the zero-PII public card telemetry badge text (never includes birth date,
 * birth time, timezone, GMST, or birthplace).
 */
export function buildPublicCardTelemetry(
  useAllLines: boolean,
  activePlanetCount: number,
  editionTag?: string,
): string {
  const lineScope = useAllLines
    ? '48 PLANETARY LINES'
    : `${Math.max(1, activePlanetCount)} ACTIVE PLANET${activePlanetCount === 1 ? '' : 'S'}`;
  return editionTag
    ? `${lineScope}   ·   ${editionTag}   ·   ZERO-PII PUBLIC CARD`
    : `${lineScope}   ·   ZERO-PII PUBLIC CARD`;
}

/**
 * Audits an array of rendered canvas strings and returns any detected birth PII leaks.
 * Used in unit tests and regression suites to guarantee the zero-PII red line.
 */
export function findBirthPiiLeaks(
  renderedStrings: readonly string[],
  birthInput: BirthInput,
  partnerInput?: BirthInput,
): string[] {
  const leaks: string[] = [];
  const joined = renderedStrings.join('\n');

  const checkLiteral = (label: string, value: string | undefined) => {
    const v = (value ?? '').trim();
    if (!v || v.length < 3) return;
    if (joined.toLowerCase().includes(v.toLowerCase())) {
      leaks.push(`${label}:${v}`);
    }
  };

  for (const [prefix, input] of [
    ['primary', birthInput],
    ['partner', partnerInput],
  ] as const) {
    if (!input) continue;
    checkLiteral(`${prefix}.birthDate`, input.birthDate);
    checkLiteral(`${prefix}.birthDateCompact`, input.birthDate?.replace(/[^0-9]/g, ''));
    checkLiteral(`${prefix}.birthTime`, input.birthTime);
    checkLiteral(`${prefix}.birthTimeCompact`, input.birthTime?.replace(/[^0-9]/g, ''));
    if (input.tz && input.tz.toUpperCase() !== 'UTC') {
      checkLiteral(`${prefix}.tz`, input.tz);
    }
    if (input.lat !== undefined && input.lon !== undefined) {
      for (const decimals of [1, 2, 3, 4]) {
        const latAbs = Math.abs(input.lat).toFixed(decimals);
        const lonAbs = Math.abs(input.lon).toFixed(decimals);
        const latHem = input.lat >= 0 ? 'N' : 'S';
        const lonHem = input.lon >= 0 ? 'E' : 'W';
        checkLiteral(`${prefix}.lat(${decimals})`, `${latAbs}° ${latHem}`);
        checkLiteral(`${prefix}.latCompact(${decimals})`, `${latAbs}°${latHem}`);
        checkLiteral(`${prefix}.lon(${decimals})`, `${lonAbs}° ${lonHem}`);
        checkLiteral(`${prefix}.lonCompact(${decimals})`, `${lonAbs}°${lonHem}`);
        checkLiteral(`${prefix}.pair(${decimals})`, `${input.lat.toFixed(decimals)}, ${input.lon.toFixed(decimals)}`);
        checkLiteral(`${prefix}.pairSpace(${decimals})`, `${input.lat.toFixed(decimals)} ${input.lon.toFixed(decimals)}`);
        if (decimals >= 2) {
          checkLiteral(`${prefix}.latRaw(${decimals})`, input.lat.toFixed(decimals));
          checkLiteral(`${prefix}.lonRaw(${decimals})`, input.lon.toFixed(decimals));
        }
      }
    }
  }

  // Also flag any raw date, clock time, coordinate pair, or GMST pattern anywhere in public share-card text
  if (ISO_OR_NUMERIC_DATE_RE.test(joined)) {
    leaks.push('pattern:numeric-date');
  }
  ISO_OR_NUMERIC_DATE_RE.lastIndex = 0;

  if (CLOCK_TIME_RE.test(joined)) {
    leaks.push('pattern:clock-time');
  }
  CLOCK_TIME_RE.lastIndex = 0;

  if (GMST_RE.test(joined)) {
    leaks.push('pattern:gmst-timestamp');
  }
  GMST_RE.lastIndex = 0;

  if (DMS_OR_CARDINAL_COORD_RE.test(joined)) {
    leaks.push('pattern:cardinal-coordinates');
  }
  DMS_OR_CARDINAL_COORD_RE.lastIndex = 0;

  if (DECIMAL_COORD_PAIR_RE.test(joined)) {
    leaks.push('pattern:decimal-coordinates');
  }
  DECIMAL_COORD_PAIR_RE.lastIndex = 0;

  return [...new Set(leaks)];
}

export interface PosterMonographUpsellView {
  readonly mode: 'owned' | 'offer' | 'neutral';
  readonly badge: string;
  readonly priceTag: string | null;
  readonly title: string;
  readonly description: string;
  readonly primaryCta: string;
  readonly secondaryCta: string | null;
}

/**
 * Resolves the low-friction Monograph PDF conversion block inside PosterExportModal,
 * cross-checked against actual live entitlements (20 ranked cities, 10 crucible zones,
 * 30-page interactive + printable PDF, $19 one-time standard Personal tier).
 *
 * Strictly hides dollar amounts and purchase promises whenever /api/pay/plan is
 * unverified (loading/pending/404/503/failed/mismatch) or unavailable.
 */
export function resolvePosterMonographUpsell(options: {
  personalOffer: PersonalOfferView;
  personalTier?: Pick<PricingTier, 'priceDisplay'>;
  isUnlocked: boolean;
  hasMonographPreviewAction: boolean;
}): PosterMonographUpsellView {
  const { personalOffer, isUnlocked, hasMonographPreviewAction } = options;

  if (isUnlocked || personalOffer.ownsPersonal) {
    return {
      mode: 'owned',
      badge: 'Personal Monograph · Unlocked',
      priceTag: null,
      title: 'Your 20-city relocation PDF monograph is ready',
      description:
        'All 20 ranked sanctuaries, 10 crucible zones, and your printable 30-page PDF layout are already unlocked in this browser.',
      primaryCta: 'Open printable PDF monograph',
      secondaryCta: null,
    };
  }

  const isVerifiedPurchasable =
    (personalOffer.status === 'standard' || personalOffer.status === 'non-standard') &&
    Boolean(personalOffer.priceDisplay);

  if (!isVerifiedPurchasable) {
    return {
      mode: 'neutral',
      badge: 'Full Relocation PDF Dossier',
      priceTag: null,
      title: 'Preview the 20-city relocation monograph',
      description:
        'Your free 9:16 card highlights 3 top cities. The complete 30-page monograph covers ranks #01–#20, 10 crucible avoidance zones, and 2026–2027 transits.',
      primaryCta: hasMonographPreviewAction ? 'Read Chapter 1 free' : 'View Personal PDF edition',
      secondaryCta: null,
    };
  }

  const verifiedPrice = personalOffer.priceDisplay!;

  return {
    mode: 'offer',
    badge: 'Complete 20-City Relocation PDF',
    priceTag: `${verifiedPrice} once`,
    title: 'Want ranks #04–#20 in a printable relocation PDF?',
    description: `Keep your free 9:16 card — or unlock the full 30-page monograph with all 20 ranked cities, 10 crucible zones, and 2026–2027 transits (${verifiedPrice} one-time, no subscription).`,
    primaryCta: `Unlock 20-city PDF report (${verifiedPrice} once)`,
    secondaryCta: hasMonographPreviewAction ? 'Read Chapter 1 free' : null,
  };
}
