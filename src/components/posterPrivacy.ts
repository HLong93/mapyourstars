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

const MONTH_NAME_RE =
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{2,4})?\b/gi;
const DAY_MONTH_RE =
  /\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?(?:,?\s+\d{2,4})?\b/gi;
const ISO_OR_NUMERIC_DATE_RE =
  /\b(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})\b/g;
const CJK_DATE_RE = /\d{2,4}\s*年\s*\d{1,2}\s*月(?:\s*\d{1,2}\s*[日号])?/g;
const CLOCK_TIME_RE =
  /(?!9:16\b)(?!16:9\b)\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:\s*(?:am|pm|utc|gmt|est|edt|cst|cdt|mst|mdt|pst|pdt|cet|cest|jst|bst|ist))?\b/gi;
const MERIDIEM_HOUR_RE = /\b(?:1[0-2]|0?[1-9])\s*(?:am|pm)\b/gi;
const GMST_RE = /\bGMST\s+\d{1,2}h(?:\s*\d{1,2}m)?\b/gi;
const DMS_OR_CARDINAL_COORD_RE =
  /\b\d{1,3}(?:\.\d+)?\s*°?\s*[NSEW]\b(?:\s*[,/]?\s*\d{1,3}(?:\.\d+)?\s*°?\s*[NSEW]\b)?/gi;
const DECIMAL_COORD_PAIR_RE = /[+-]?\d{1,2}\.\d{2,}\s*[,/]\s*[+-]?\d{1,3}\.\d{2,}/g;
const IANA_TZ_RE =
  /\b(?:Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific)\/[A-Za-z0-9_+-]+(?:\/[A-Za-z0-9_+-]+)?\b/g;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectBirthLocationTokens(input?: BirthInput): string[] {
  if (!input) return [];
  const rawTokens: string[] = [];
  const city = (input.city ?? '').trim();
  const country = (input.country ?? '').trim();
  const tz = (input.tz ?? '').trim();

  if (city) {
    rawTokens.push(city);
    const primaryCityPart = city.split(',')[0]?.trim();
    if (primaryCityPart && primaryCityPart.length >= 3) {
      rawTokens.push(primaryCityPart);
    }
  }
  if (city && country) {
    rawTokens.push(`${city}, ${country}`);
  }
  if (tz && tz.toUpperCase() !== 'UTC') {
    rawTokens.push(tz);
  }
  return [...new Set(rawTokens)].sort((a, b) => b.length - a.length);
}

/**
 * Strips any birth date, birth time, IANA timezone, GMST timestamp, exact lat/lon coordinates,
 * or private birthplace labels from user-editable or fallback card inscriptions.
 */
export function sanitizePublicCardInscription(
  raw: string | undefined,
  birthInput: BirthInput,
  fallback = DEFAULT_SOLO_CARD_INSCRIPTION,
  partnerInput?: BirthInput,
): string {
  let text = (raw ?? '').trim();
  if (!text) return fallback;

  // Strip explicit birth date / birth time exact matches first
  for (const input of [birthInput, partnerInput]) {
    if (!input) continue;
    const exactSecrets = [input.birthDate, input.birthTime].filter(
      (v): v is string => Boolean(v && v.trim().length >= 4),
    );
    for (const secret of exactSecrets) {
      text = text.replace(new RegExp(escapeRegex(secret.trim()), 'gi'), ' ');
    }
    for (const locToken of collectBirthLocationTokens(input)) {
      text = text.replace(new RegExp(`\\b${escapeRegex(locToken)}\\b`, 'gi'), ' ');
    }
  }

  // Strip generic date, clock time, GMST, coordinate, and timezone patterns
  text = text
    .replace(ISO_OR_NUMERIC_DATE_RE, ' ')
    .replace(MONTH_NAME_RE, ' ')
    .replace(DAY_MONTH_RE, ' ')
    .replace(CJK_DATE_RE, ' ')
    .replace(GMST_RE, ' ')
    .replace(CLOCK_TIME_RE, ' ')
    .replace(MERIDIEM_HOUR_RE, ' ')
    .replace(DMS_OR_CARDINAL_COORD_RE, ' ')
    .replace(DECIMAL_COORD_PAIR_RE, ' ')
    .replace(IANA_TZ_RE, ' ');

  // Normalize punctuation and discard empty/orphan framing words like "— Natal Atlas" or "Born at ( )"
  text = text
    .replace(/\(\s*[,·\-–—/:]*\s*\)/g, ' ')
    .replace(/\s*[—–|•·]\s*/g, ' · ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/^(?:·|,|\s|[-:&])+/, '')
    .replace(/(?:·|,|\s|[-:&])+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (
    !text ||
    /^(?:born(?:\s+(?:on|at|in))?|natal\s+atlas|personal\s+chart|atlas|your\s+sky|chart|horizon)$/i.test(
      text,
    ) ||
    text.length < 2
  ) {
    return fallback;
  }

  return text;
}

/**
 * Returns a clean, zero-PII default inscription for the modal input before editing.
 * Never embeds the user's private birthplace city name into the shareable title.
 */
export function buildSafeDefaultCardTitle(options: {
  presetName?: string | null;
  couplesMode?: boolean;
  partnerPresetName?: string | null;
}): string {
  if (options.couplesMode) {
    if (options.presetName && options.partnerPresetName) {
      return `${options.presetName} & ${options.partnerPresetName}`;
    }
    return DEFAULT_COUPLES_CARD_INSCRIPTION;
  }
  if (options.presetName && options.presetName.trim()) {
    return `${options.presetName.trim()} Sky Card`;
  }
  return DEFAULT_SOLO_CARD_INSCRIPTION;
}

/**
 * Sanitizes a traveler label for Couples Edition IV so private birthplace cities
 * never leak as monograms or labels.
 */
export function sanitizePublicTravelerLabel(
  raw: string | undefined,
  birthInput: BirthInput | undefined,
  fallback: string,
  otherBirthInput?: BirthInput,
): string {
  if (!raw || !raw.trim()) return fallback;
  const cleaned = sanitizePublicCardInscription(
    raw,
    birthInput ?? { birthDate: '', birthTime: '', tz: 'UTC' },
    '',
    otherBirthInput,
  );
  if (!cleaned || /^(?:personal chart|my celestial atlas|shared horizon atlas)$/i.test(cleaned)) {
    return fallback;
  }
  return cleaned;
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
    checkLiteral(`${prefix}.birthTime`, input.birthTime);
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
      }
    }
  }

  // Also flag any raw date, clock time, or GMST pattern anywhere in public share-card text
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
 */
export function resolvePosterMonographUpsell(options: {
  personalOffer: PersonalOfferView;
  personalTier: Pick<PricingTier, 'priceDisplay'>;
  isUnlocked: boolean;
  hasMonographPreviewAction: boolean;
}): PosterMonographUpsellView {
  const { personalOffer, personalTier, isUnlocked, hasMonographPreviewAction } = options;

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

  // If live billing loaded and explicitly turned off the Personal SKU, stay price-neutral.
  if (personalOffer.status === 'unavailable') {
    return {
      mode: 'neutral',
      badge: 'Full Relocation PDF Dossier',
      priceTag: null,
      title: 'Explore all 20 ranked cities in your printable PDF monograph',
      description:
        'Your free card highlights 3 top cities. The complete 30-page monograph covers ranks #01–#20, 10 crucible avoidance zones, and 2026–2027 transits.',
      primaryCta: 'View Personal PDF edition',
      secondaryCta: hasMonographPreviewAction ? 'Read Chapter 1 free' : null,
    };
  }

  const verifiedPrice = personalOffer.priceDisplay ?? personalTier.priceDisplay;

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
