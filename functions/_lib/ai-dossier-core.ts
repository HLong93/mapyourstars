import {
  ALLOWED_DOSSIER_CITIES,
  ALLOWED_DOSSIER_CLIMATES,
  ALLOWED_DOSSIER_COUNTRIES,
} from './ai-dossier-atlas';
import {
  ES_SYSTEM_PROMPT,
  PT_BR_SYSTEM_PROMPT,
  buildLocalizedDeterministicDossier,
  getProviderDisplayLabel,
  hasLocaleSafetyViolation,
  normalizeAiLocale,
  normalizeLocalizedWatchOut,
  type AiDossierLocale,
} from './ai-dossier-i18n';

export {
  getProviderDisplayLabel,
  hasEnglishLeakage,
  hasLocaleSafetyViolation,
  normalizeAiLocale,
  WATCH_OUT_PREFIX_BY_LOCALE,
  type AiDossierLocale,
} from './ai-dossier-i18n';

export type Planet =
  | 'Sun'
  | 'Moon'
  | 'Mercury'
  | 'Venus'
  | 'Mars'
  | 'Jupiter'
  | 'Saturn'
  | 'Uranus'
  | 'Neptune'
  | 'Pluto'
  | 'Chiron'
  | 'NorthNode';

export type Angle = 'MC' | 'IC' | 'ASC' | 'DSC';

export type Dimension = 'Career' | 'Love' | 'Wealth' | 'Peace' | 'Nomad';

export type ZodiacSign =
  | 'Aries'
  | 'Taurus'
  | 'Gemini'
  | 'Cancer'
  | 'Leo'
  | 'Virgo'
  | 'Libra'
  | 'Scorpio'
  | 'Sagittarius'
  | 'Capricorn'
  | 'Aquarius'
  | 'Pisces';

/* ============================================================================
   MapYourStars — Zero-PII AI Personalized 3-City Relocation Dossier Core
   Shared between Browser Studio / Sample Report and Cloudflare Pages Function.
   Strictly rejects birth dates, birth times, birthplaces, coordinates, emails,
   phone numbers, URLs/handles, personal names, and untrusted free-text fields.
   ============================================================================ */

export type DossierFocus = 'Overall' | Dimension;
export type DossierIntent =
  | 'fresh-start'
  | 'love'
  | 'career'
  | 'abundance'
  | 'past-city';

export interface SafeLineRef {
  planet: Planet;
  angle: Angle;
  distanceKm: number;
  orbPercent: number;
}

export interface SafeCityDossierInput {
  name: string;
  country: string;
  vibe?: string;
  climate?: string;
  costTier?: 'value' | 'moderate' | 'premium';
  terrain?: 'coastal' | 'mountain' | 'metropolis' | 'sanctuary';
  walkableSafe?: boolean;
  nomadFriendly?: boolean;
  overallScore: number;
  scores: Record<Dimension, number>;
  leadLine?: SafeLineRef;
  secondaryLines: SafeLineRef[];
  relocatedAscSign?: ZodiacSign;
  relocatedMcSign?: ZodiacSign;
  paranCount: number;
}

export interface SafeWarningCityInput {
  name: string;
  country: string;
  frictionScore: number;
  planet: Planet;
  angle: Angle;
  distanceKm: number;
}

export interface SafeTransitWindowInput {
  monthLabel: string;
  transitPlanet: Planet;
  aspect: 'conjunction' | 'trine' | 'square' | 'opposition';
  targetLabel: string;
  cityName?: string;
  tone: 'harmonious' | 'dynamic' | 'nuanced';
}

export interface SafeStabilitySummaryInput {
  highCount: number;
  mediumCount: number;
  sensitiveCount: number;
  averageSpread: number;
}

export interface SanitizedAiDossierInput {
  locale?: AiDossierLocale;
  focus: DossierFocus;
  intent?: DossierIntent;
  subjectStyle: 'personal' | 'sample';
  signature?: {
    dominantPlanet: Planet;
    dominantAngle: Angle;
    primaryCorridor: string;
    headline?: string;
  };
  topCities: SafeCityDossierInput[];
  warningCities: SafeWarningCityInput[];
  transitWindows: SafeTransitWindowInput[];
  stabilitySummary?: SafeStabilitySummaryInput;
}

export interface AiCityChapter {
  rank: number;
  cityName: string;
  country: string;
  archetypeTitle: string;
  score: number;
  leadLineLabel: string;
  emotionalAtmosphere: string;
  careerNarrative: string;
  loveNarrative: string;
  wealthNarrative: string;
  watchOut: string;
  firstStepRitual: string;
}

export interface AiWarningZone {
  cityName: string;
  country: string;
  lineLabel: string;
  distanceKm: number;
  whatFeelsHeavy: string;
  boundaryRule: string;
}

export interface AiTimingQuarter {
  quarterLabel: string;
  windowTitle: string;
  activeTransit: string;
  recommendedCity: string;
  guidance: string;
}

export interface AiMonographBridgeTeaser {
  city4To20Hook: string;
  timingCliffhanger: string;
}

export interface AiRelocationDossier {
  mode: 'live-ai' | 'deterministic-editorial';
  locale: AiDossierLocale;
  modelLabel: string;
  generatedAtIso: string;
  focus: DossierFocus;
  title: string;
  subtitle: string;
  emotionalOpening: string;
  threeCityArc: string;
  cityChapters: AiCityChapter[];
  warningLinesBrief: {
    headline: string;
    summary: string;
    zones: AiWarningZone[];
  };
  twelveMonthTimeline: AiTimingQuarter[];
  monographBridgeTeaser: AiMonographBridgeTeaser;
  closingNote: string;
}

const VALID_PLANETS = new Set<Planet>([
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

const VALID_ANGLES = new Set<Angle>(['MC', 'IC', 'ASC', 'DSC']);

const VALID_FOCUSES = new Set<DossierFocus>([
  'Overall',
  'Career',
  'Love',
  'Wealth',
  'Peace',
  'Nomad',
]);

const VALID_INTENTS = new Set<DossierIntent>([
  'fresh-start',
  'love',
  'career',
  'abundance',
  'past-city',
]);

const VALID_SIGNS = new Set<ZodiacSign>([
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
]);

const VALID_ASPECTS = new Set<SafeTransitWindowInput['aspect']>([
  'conjunction',
  'trine',
  'square',
  'opposition',
]);

const VALID_TONES = new Set<SafeTransitWindowInput['tone']>([
  'harmonious',
  'dynamic',
  'nuanced',
]);

const MONTH_NAME_GROUP =
  '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';

const DATE_LEAK_RE = new RegExp(
  [
    /\b(?:18|19|20)\d{2}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])\b/.source,
    /\b(?:0?[1-9]|[12]\d|3[01])[-/.](?:0?[1-9]|1[0-2])[-/.](?:18|19|20)\d{2}\b/.source,
    /\b(?:18|19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\b/.source,
    `\\b${MONTH_NAME_GROUP}\\s+(?:0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?,?\\s+(?:18|19|20)?\\d{2}\\b`,
    `\\b(?:0?[1-9]|[12]\\d|3[01])(?:st|nd|rd|th)?\\s+${MONTH_NAME_GROUP},?\\s+(?:18|19|20)\\d{2}\\b`,
  ].join('|'),
  'i',
);

const TIME_LEAK_RE =
  /\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\s*(?:am|pm|utc|gmt)?\b|\b(?:0?[1-9]|1[0-2])\s*(?:am|pm)\b/i;

const EMAIL_LEAK_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

const PHONE_CANDIDATE_RE = /(?:\+|00)?[\d(][\d\s().-]{6,}\d/g;
const YEAR_RANGE_RE = /^(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}$/;

const SSN_OR_ID_RE = /\b\d{3}-\d{2}-\d{4}\b|\b\d{5,}\b/;

const COORD_LEAK_RE =
  /-?\d{1,3}\.\d{3,}\s*°?\s*[NSEW]?|-?\d{1,3}\.\d{2,}\s*°?\s*[NSEW]|-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+|\b\d{1,3}°\s*\d{1,2}['′]/i;

const URL_OR_HANDLE_RE = /https?:\/\/|www\.|(?:^|\s)@[a-z0-9_]{2,}/i;

const PII_LABEL_RE =
  /\b(?:born|dob|birthdate|birth\s*date|birth\s*time|birthplace|my\s+name|full\s+name|call\s+me|phone|mobile|cell|tel|whatsapp|telegram|ssn|passport|street|avenue|blvd|apt|zip\s*code|mr\.|mrs\.|ms\.|dr\.)\b/i;

const OUTPUT_TIME_LEAK_RE =
  /\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\s*(?:am|pm|utc|gmt)?\b|\b(?:0?[1-9]|1[0-2])\s*(?:am|pm)\s*(?:utc|gmt)\b/i;

const OUTPUT_PII_LABEL_RE =
  /\b(?:dob|birthdate|birth\s*date|birth\s*time|birthplace|my\s+name|full\s+name|call\s+me|phone\s*(?:number|#|:)|whatsapp|telegram|ssn|passport|zip\s*code)\b/i;

const PLACE_NAME_RE = /^[\p{L}][\p{L}\s'.\-&,()]{1,59}$/u;

const CORRIDOR_REGION =
  '(?:Europe|Western Europe|Northern Europe|Southern Europe|Eastern Europe|Asia|East Asia|Southeast Asia|South Asia|Central Asia|North America|South America|Latin America|Central America|Oceania|Africa|Middle East|Africa & Middle East|Europe–Africa|Europe-Africa|Indian Ocean & Eurasia|Asia–Pacific|Asia-Pacific|Pacific Rim|Americas|Global|Mediterranean|Atlantic|Pacific|Nordic|Caribbean)';

const CORRIDOR_ALLOWLIST_RE = new RegExp(
  `^${CORRIDOR_REGION}(?:\\s*[–-]\\s*${CORRIDOR_REGION})?(?:\\s+(?:Corridor|Arc|Meridian|Meridian Corridor))?(?:\\s*\\((?:0°|180°|[1-9]\\d?°[EW]|1[0-7]\\d°[EW])\\))?$`,
);

const MONTH_LABEL_RE = /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+20[2-3]\d$/;
const TARGET_LABEL_RE =
  /^(?:Natal|Relocated)\s+(?:Sun|Moon|Mercury|Venus|Mars|Jupiter|Saturn|Uranus|Neptune|Pluto|Chiron|North Node|Ascendant|Midheaven|ASC|DSC|MC|IC)$/i;

export const BANNED_DOSSIER_TERMS = [
  'paddle',
  'lemon squeezy',
  'astroclick',
  'astro*carto*graphy',
  'swiss ephemeris',
  'psychic',
  'fortune-telling',
  'guaranteed results',
  '100% accurate',
  'delve',
  'tapestry',
  'vibrant',
  'embark',
  'elevate',
  'seamless',
  'seamlessly',
  'unlock the power',
  'unlock your full potential',
  'revolutionize',
  'game-changer',
  'testament',
  'symphony',
  'unleash',
  'navigate the complexities',
  'cosmic dance',
  "in today's fast-paced",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function clampScore(value: unknown, fallback = 50): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function clampKm(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(20050, Math.round(value)));
}

function hasPhoneLeak(text: string): boolean {
  PHONE_CANDIDATE_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PHONE_CANDIDATE_RE.exec(text)) !== null) {
    const candidate = match[0].trim();
    if (YEAR_RANGE_RE.test(candidate)) continue;
    const digits = candidate.replace(/\D/g, '');
    if (digits.length >= 7) return true;
  }
  return false;
}

function hasPiiLeak(text: string): boolean {
  return (
    DATE_LEAK_RE.test(text) ||
    TIME_LEAK_RE.test(text) ||
    EMAIL_LEAK_RE.test(text) ||
    hasPhoneLeak(text) ||
    SSN_OR_ID_RE.test(text) ||
    COORD_LEAK_RE.test(text) ||
    URL_OR_HANDLE_RE.test(text) ||
    PII_LABEL_RE.test(text)
  );
}

function hasOutputPiiLeak(text: string): boolean {
  return (
    DATE_LEAK_RE.test(text) ||
    OUTPUT_TIME_LEAK_RE.test(text) ||
    EMAIL_LEAK_RE.test(text) ||
    hasPhoneLeak(text) ||
    SSN_OR_ID_RE.test(text) ||
    COORD_LEAK_RE.test(text) ||
    URL_OR_HANDLE_RE.test(text) ||
    OUTPUT_PII_LABEL_RE.test(text)
  );
}

function normalizeWhitespace(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return trimmed || undefined;
}

function cleanPlaceName(value: unknown, maxLen: number): string | undefined {
  const trimmed = normalizeWhitespace(value);
  if (!trimmed || trimmed.length > maxLen) return undefined;
  if (/\d/.test(trimmed) || hasPiiLeak(trimmed) || !PLACE_NAME_RE.test(trimmed)) return undefined;
  return trimmed;
}

function foldPlaceKey(text: string): string {
  return text
    .replace(/ø/gi, 'o')
    .replace(/ł/gi, 'l')
    .replace(/İ/g, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function cleanCityName(value: unknown, maxLen: number): string | undefined {
  const cleaned = cleanPlaceName(value, maxLen);
  if (!cleaned || !ALLOWED_DOSSIER_CITIES.has(foldPlaceKey(cleaned))) return undefined;
  return cleaned;
}

function cleanCountryName(value: unknown, maxLen: number): string | undefined {
  const cleaned = cleanPlaceName(value, maxLen);
  if (!cleaned || !ALLOWED_DOSSIER_COUNTRIES.has(foldPlaceKey(cleaned))) return undefined;
  return cleaned;
}

function cleanCorridor(value: unknown): string | undefined {
  const trimmed = normalizeWhitespace(value);
  if (!trimmed || trimmed.length > 64 || hasPiiLeak(trimmed)) return undefined;
  return CORRIDOR_ALLOWLIST_RE.test(trimmed) ? trimmed : undefined;
}

function isCleanHeadlineIfProvided(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true;
  const trimmed = normalizeWhitespace(value);
  if (!trimmed || trimmed.length > 110) return false;
  if (/\d/.test(trimmed) || hasPiiLeak(trimmed)) return false;
  return true;
}

function cleanClimate(value: unknown): string | undefined {
  const trimmed = normalizeWhitespace(value);
  if (!trimmed || trimmed.length > 64) return undefined;
  if (/\d/.test(trimmed) || hasPiiLeak(trimmed)) return undefined;
  if (!ALLOWED_DOSSIER_CLIMATES.has(foldPlaceKey(trimmed))) return undefined;
  return trimmed;
}

function cleanMonthLabel(value: unknown): string | undefined {
  const trimmed = normalizeWhitespace(value);
  if (!trimmed || !MONTH_LABEL_RE.test(trimmed)) return undefined;
  return trimmed;
}

function cleanTargetLabel(value: unknown): string | undefined {
  const trimmed = normalizeWhitespace(value);
  if (!trimmed || !TARGET_LABEL_RE.test(trimmed)) return undefined;
  return trimmed;
}

function cleanPlanet(value: unknown): Planet | undefined {
  return typeof value === 'string' && VALID_PLANETS.has(value as Planet)
    ? (value as Planet)
    : undefined;
}

function cleanAngle(value: unknown): Angle | undefined {
  return typeof value === 'string' && VALID_ANGLES.has(value as Angle)
    ? (value as Angle)
    : undefined;
}

function cleanSign(value: unknown): ZodiacSign | undefined {
  return typeof value === 'string' && VALID_SIGNS.has(value as ZodiacSign)
    ? (value as ZodiacSign)
    : undefined;
}

function sanitizeLineRef(raw: unknown): SafeLineRef | undefined {
  if (!isRecord(raw)) return undefined;
  const planet = cleanPlanet(raw.planet);
  const angle = cleanAngle(raw.angle);
  if (!planet || !angle) return undefined;
  return {
    planet,
    angle,
    distanceKm: clampKm(raw.distanceKm),
    orbPercent: clampScore(raw.orbPercent, 0),
  };
}

/**
 * Strict server & client allowlist sanitizer for AI relocation dossier requests.
 * Rejects any birth date, birth time, birthplace, coordinate, email, phone number,
 * URL/handle, personal name, or untrusted free-text label (vibe/headline).
 */
export function sanitizeAiDossierInput(raw: unknown): SanitizedAiDossierInput | null {
  if (!isRecord(raw)) return null;

  const locale = normalizeAiLocale(raw.locale);

  const focus: DossierFocus =
    typeof raw.focus === 'string' && VALID_FOCUSES.has(raw.focus as DossierFocus)
      ? (raw.focus as DossierFocus)
      : 'Overall';

  const intent: DossierIntent | undefined =
    typeof raw.intent === 'string' && VALID_INTENTS.has(raw.intent as DossierIntent)
      ? (raw.intent as DossierIntent)
      : undefined;

  const subjectStyle: 'personal' | 'sample' =
    raw.subjectStyle === 'sample' ? 'sample' : 'personal';

  if (!Array.isArray(raw.topCities)) return null;

  const topCities: SafeCityDossierInput[] = [];
  for (const rawCity of raw.topCities.slice(0, 3)) {
    if (!isRecord(rawCity)) continue;
    const name = cleanCityName(rawCity.name, 60);
    const country = cleanCountryName(rawCity.country, 60);
    if (!name || !country) continue;

    const rawScores = isRecord(rawCity.scores) ? rawCity.scores : {};
    const scores: Record<Dimension, number> = {
      Career: clampScore(rawScores.Career, 50),
      Love: clampScore(rawScores.Love, 50),
      Wealth: clampScore(rawScores.Wealth, 50),
      Peace: clampScore(rawScores.Peace, 50),
      Nomad: clampScore(rawScores.Nomad, 50),
    };

    const secondaryLines: SafeLineRef[] = Array.isArray(rawCity.secondaryLines)
      ? rawCity.secondaryLines
          .map(sanitizeLineRef)
          .filter((item): item is SafeLineRef => Boolean(item))
          .slice(0, 2)
      : [];

    const costTier =
      rawCity.costTier === 'value' ||
      rawCity.costTier === 'moderate' ||
      rawCity.costTier === 'premium'
        ? rawCity.costTier
        : undefined;

    const terrain =
      rawCity.terrain === 'coastal' ||
      rawCity.terrain === 'mountain' ||
      rawCity.terrain === 'metropolis' ||
      rawCity.terrain === 'sanctuary'
        ? rawCity.terrain
        : undefined;

    // Never forward untrusted free-text `vibe` to deterministic templates or upstream LLMs.
    topCities.push({
      name,
      country,
      climate: cleanClimate(rawCity.climate),
      costTier,
      terrain,
      walkableSafe: rawCity.walkableSafe === true ? true : undefined,
      nomadFriendly: rawCity.nomadFriendly === true ? true : undefined,
      overallScore: clampScore(rawCity.overallScore, 60),
      scores,
      leadLine: sanitizeLineRef(rawCity.leadLine),
      secondaryLines,
      relocatedAscSign: cleanSign(rawCity.relocatedAscSign),
      relocatedMcSign: cleanSign(rawCity.relocatedMcSign),
      paranCount:
        typeof rawCity.paranCount === 'number' && Number.isFinite(rawCity.paranCount)
          ? Math.max(0, Math.min(20, Math.round(rawCity.paranCount)))
          : 0,
    });
  }

  if (topCities.length === 0) return null;

  const warningCities: SafeWarningCityInput[] = [];
  if (Array.isArray(raw.warningCities)) {
    for (const rawWarn of raw.warningCities.slice(0, 2)) {
      if (!isRecord(rawWarn)) continue;
      const name = cleanCityName(rawWarn.name, 60);
      const country = cleanCountryName(rawWarn.country, 60);
      const planet = cleanPlanet(rawWarn.planet);
      const angle = cleanAngle(rawWarn.angle);
      if (!name || !country || !planet || !angle) continue;
      warningCities.push({
        name,
        country,
        frictionScore: clampScore(rawWarn.frictionScore, 65),
        planet,
        angle,
        distanceKm: clampKm(rawWarn.distanceKm),
      });
    }
  }

  const transitWindows: SafeTransitWindowInput[] = [];
  if (Array.isArray(raw.transitWindows)) {
    for (const rawWin of raw.transitWindows.slice(0, 6)) {
      if (!isRecord(rawWin)) continue;
      const monthLabel = cleanMonthLabel(rawWin.monthLabel);
      const transitPlanet = cleanPlanet(rawWin.transitPlanet);
      const aspect =
        typeof rawWin.aspect === 'string' &&
        VALID_ASPECTS.has(rawWin.aspect as SafeTransitWindowInput['aspect'])
          ? (rawWin.aspect as SafeTransitWindowInput['aspect'])
          : undefined;
      const targetLabel = cleanTargetLabel(rawWin.targetLabel);
      const tone =
        typeof rawWin.tone === 'string' &&
        VALID_TONES.has(rawWin.tone as SafeTransitWindowInput['tone'])
          ? (rawWin.tone as SafeTransitWindowInput['tone'])
          : 'nuanced';
      if (!monthLabel || !transitPlanet || !aspect || !targetLabel) continue;
      transitWindows.push({
        monthLabel,
        transitPlanet,
        aspect,
        targetLabel,
        cityName: cleanCityName(rawWin.cityName, 60),
        tone,
      });
    }
  }

  let signature: SanitizedAiDossierInput['signature'];
  if (isRecord(raw.signature)) {
    const dominantPlanet = cleanPlanet(raw.signature.dominantPlanet);
    const dominantAngle = cleanAngle(raw.signature.dominantAngle);
    const primaryCorridor = cleanCorridor(raw.signature.primaryCorridor);
    const headlineClean = isCleanHeadlineIfProvided(raw.signature.headline);
    // Drop the entire signature if headline/corridor fails hygiene, and omit headline from output.
    if (dominantPlanet && dominantAngle && primaryCorridor && headlineClean) {
      signature = { dominantPlanet, dominantAngle, primaryCorridor };
    }
  }

  let stabilitySummary: SafeStabilitySummaryInput | undefined;
  if (isRecord(raw.stabilitySummary)) {
    const highCount = Number(raw.stabilitySummary.highCount);
    const mediumCount = Number(raw.stabilitySummary.mediumCount);
    const sensitiveCount = Number(raw.stabilitySummary.sensitiveCount);
    const averageSpread = Number(raw.stabilitySummary.averageSpread);
    if (
      Number.isFinite(highCount) &&
      Number.isFinite(mediumCount) &&
      Number.isFinite(sensitiveCount) &&
      Number.isFinite(averageSpread)
    ) {
      stabilitySummary = {
        highCount: Math.max(0, Math.min(500, Math.round(highCount))),
        mediumCount: Math.max(0, Math.min(500, Math.round(mediumCount))),
        sensitiveCount: Math.max(0, Math.min(500, Math.round(sensitiveCount))),
        averageSpread: Math.max(0, Math.min(100, Number(averageSpread.toFixed(1)))),
      };
    }
  }

  return {
    locale,
    focus,
    intent,
    subjectStyle,
    signature,
    topCities,
    warningCities,
    transitWindows,
    stabilitySummary,
  };
}

/* ============================================================================
   Planet, Angle & Sign Editorial Vocabularies for Deterministic Synthesis
   ============================================================================ */

const PLANET_DISPLAY: Record<Planet, string> = {
  Sun: 'Sun',
  Moon: 'Moon',
  Mercury: 'Mercury',
  Venus: 'Venus',
  Mars: 'Mars',
  Jupiter: 'Jupiter',
  Saturn: 'Saturn',
  Uranus: 'Uranus',
  Neptune: 'Neptune',
  Pluto: 'Pluto',
  Chiron: 'Chiron',
  NorthNode: 'North Node',
};

const ANGLE_NOUN: Record<Angle, string> = {
  MC: 'Midheaven (public calling)',
  IC: 'Imum Coeli (private sanctuary)',
  ASC: 'Ascendant (embodied presence)',
  DSC: 'Descendant (magnetism and partnership)',
};

// Distinct opening-letter phrasing so emotionalOpening never repeats cityChapters[0].emotionalAtmosphere verbatim.
const OPENING_MERIDIAN_PULL: Record<Planet, string> = {
  Sun: 'claiming center stage in daylight rather than muting your output',
  Moon: 'building a quieter home cadence that steadies your inner weather',
  Mercury: 'trading sluggish routines for sharper exchanges and quick learning',
  Venus: 'gracious rooms, balanced exchange, and unhurried everyday beauty',
  Mars: 'replacing hesitation with brisk execution and honest momentum',
  Jupiter: 'backing wider horizons where small introductions compound fast',
  Saturn: 'choosing durable structure and long-horizon craft over noise',
  Uranus: 'leaving predictable scripts behind for inventive autonomy',
  Neptune: 'following atmospheric depth while anchoring imagination in clarity',
  Pluto: 'stepping into candid reinvention and leaving outgrown roles behind',
  Chiron: 'turning hard-won insight into steady mentorship and grounded ease',
  NorthNode: 'moving toward unfamiliar ground that sharpens your next chapter',
};

const PLANET_TEXTURE: Record<Planet, { tone: string; career: string; love: string; wealth: string; watch: string }> = {
  Sun: {
    tone: 'golden clarity where you stop shrinking to fit the room',
    career: 'visible authorship, leadership rooms that actually recognize your name, and projects you are proud to sign',
    love: 'warm, generous affection with partners who enjoy seeing you bright rather than subdued',
    wealth: 'earnings tied directly to reputation, creative visibility, and owning the center of your craft',
    watch: 'protect quiet unperformed evenings so visibility stays nourishing instead of turning into constant performance',
  },
  Moon: {
    tone: 'nervous-system softness that feels like coming home to a place you barely visited before',
    career: 'human-centered leadership, hospitality, intuitive advisory work, and rhythms that honor energy cycles',
    love: 'deep domestic tenderness, chosen-family dinners, and relationships where emotional safety comes before spectacle',
    wealth: 'steady prosperity built through real estate, sanctuary spaces, community trust, and sustainable pacing',
    watch: 'curate your neighborhood and flat carefully because your mood absorbs the texture of the streets immediately outside your door',
  },
  Mercury: {
    tone: 'electric curiosity, crisp conversation, and ideas landing faster than you can notebook them',
    career: 'writing, teaching, product strategy, negotiation, and rapid cross-cultural networking that opens side doors',
    love: 'playful banter, late-night café walks, and partners who meet your mind halfway before anything else',
    wealth: 'agile multi-stream income, advisory deals, publishing, and fast feedback loops that reward sharp communication',
    watch: 'build screen-free morning walks so mental momentum turns into finished work rather than scattered tabs',
  },
  Venus: {
    tone: 'an unforced exhale of aesthetic grace, kindness from strangers, and days that taste better',
    career: 'brand artistry, design, diplomacy, luxury hospitality, and collaborations won through taste and trust rather than brute force',
    love: 'unhurried magnetism, lingering dinners, and romantic reciprocity where you feel courted rather than auditioning',
    wealth: 'value-aligned abundance where clients pay willingly for quality, beauty, and ease of collaboration',
    watch: 'keep one concrete milestone on the calendar each month so pleasure fuels creation instead of drifting into pleasant inertia',
  },
  Mars: {
    tone: 'decisive kinetic nerve that turns long-delayed intentions into immediate motion',
    career: 'bold launches, athletic stamina, founder sprints, and cutting cleanly through polite bureaucracy',
    love: 'unmistakable chemistry and direct honesty that leaves zero guesswork about who wants to be there',
    wealth: 'high-initiative upside earned through decisive negotiation and taking first-mover territory',
    watch: 'schedule deliberate decompression and physical outlets so sharp ambition never spills into avoidable friction with neighbors or collaborators',
  },
  Jupiter: {
    tone: 'wide-horizon generosity where small introductions quietly grow into life-altering chapters',
    career: 'international reach, publishing, teaching, executive growth, and mentors who open doors without gatekeeping',
    love: 'joyful, expansive companionship built around curiosity, travel, humor, and shared optimism',
    wealth: 'compounding tailwinds, cross-border opportunities, and bigger rooms where your ceiling lifts naturally',
    watch: 'say yes selectively—abundance multiplies fastest here when you commit to two flagship bets instead of ten shiny detours',
  },
  Saturn: {
    tone: 'quiet architectural gravity that strips away fluff and rewards what is genuinely built to last',
    career: 'durable mastery, respected credentials, institutional trust, and legacy work that compounds year after year',
    love: 'loyal, grown-up commitment where reliability matters far more than surface charm',
    wealth: 'patient equity, disciplined savings, and long-horizon assets built stone by stone',
    watch: 'treat the first 60 days as a structured test-stay with protected rest days so discipline builds authority instead of quiet exhaustion',
  },
  Uranus: {
    tone: 'liberating fresh air that breaks stale patterns within weeks of unpacking',
    career: 'frontier technology, original studio ventures, unconventional roles, and breakthroughs impossible in traditional corridors',
    love: 'magnetic, surprising encounters with fiercely independent minds who give you breathing room',
    wealth: 'asymmetric upside from original IP, remote leverage, and inventive models rather than rigid ladders',
    watch: 'keep a grounding weekly ritual and an emergency buffer so exhilarating change stays liberating rather than unmoored',
  },
  Neptune: {
    tone: 'cinematic light, heightened creative sensitivity, and borders softening between work and wonder',
    career: 'film, music, healing arts, visual storytelling, and atmosphere-rich creative direction',
    love: 'poetic soul-resonance and tender empathy that rewards clear, unhurried communication',
    wealth: 'income flowing from imagination, art, and sanctuary experiences—paired with written contracts to keep numbers crisp',
    watch: 'verify lease details, pricing, and commitments in writing before signing; keep one pragmatic friend as your sounding board',
  },
  Pluto: {
    tone: 'unflinching emotional depth that invites you to shed an old skin and claim real authorship',
    career: 'executive reinvention, turnaround leadership, deep research, and stepping out of small roles permanently',
    love: 'transformative, all-in intimacy that honors truth and discards polite pretense',
    wealth: 'high-stakes restructuring, strategic equity, and rebuilding financial power from the foundation up',
    watch: 'choose calm, private residential blocks and move with deliberate boundaries so intensity turns into quiet strength',
  },
  Chiron: {
    tone: 'gentle honesty where old tender patterns finally loosen and turn into earned wisdom',
    career: 'mentorship, therapeutic craft, thoughtful teaching, and work that heals what you once navigated yourself',
    love: 'compassionate, unguarded closeness where imperfections are met with warmth rather than judgment',
    wealth: 'sustainable livelihood rooted in authentic specialty work people trust deeply',
    watch: 'pace your emotional generosity here—give from overflow rather than trying to repair everyone around you',
  },
  NorthNode: {
    tone: 'quiet magnetic pull toward the future version of you that has been waiting for a bigger stage',
    career: 'pivotal introductions, right-time invitations, and stepping into a chapter that feels unmistakably next',
    love: 'fated-feeling meetings with people who pull you forward rather than back into familiar scripts',
    wealth: 'growth unlocked through new networks, emerging geographies, and trusting the road less rehearsed',
    watch: 'expect a brief stretch of healthy unfamiliarity during month one—that mild stretch is how you know you left autopilot behind',
  },
};

const SIGN_FLAVOR: Record<ZodiacSign, string> = {
  Aries: 'direct initiative and brisk fresh-start momentum',
  Taurus: 'tactile comfort, unhurried meals, and durable craft',
  Gemini: 'lively conversation, neighborhood bookstores, and intellectual agility',
  Cancer: 'warm domestic sanctuary and emotionally loyal circles',
  Leo: 'expressive confidence, creative warmth, and generous visibility',
  Virgo: 'clean daily rituals, sharp craftsmanship, and peaceful order',
  Libra: 'social grace, visual harmony, and balanced partnerships',
  Scorpio: 'quiet intensity, fierce loyalty, and strategic focus',
  Sagittarius: 'open horizons, candid humor, and cross-cultural curiosity',
  Capricorn: 'composed authority, long-range architecture, and earned respect',
  Aquarius: 'original community, breathing space, and future-facing ideas',
  Pisces: 'poetic softness, creative intuition, and unhurried wonder',
};

const CITY_ARCHETYPES = [
  'The Lead Sanctuary',
  'The Creative Counterweight',
  'The Rising Horizon',
] as const;

function formatLineBadge(line?: SafeLineRef): string {
  if (!line) return 'Open quiet horizon';
  const label = `${PLANET_DISPLAY[line.planet]} ${line.angle}`;
  return line.orbPercent > 0
    ? `${label} · ${line.distanceKm} km (${line.orbPercent}% orb)`
    : `Nearest ${label} · ${line.distanceKm} km`;
}

function joinListNaturally(items: string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

function describeCostAndLifestyle(city: SafeCityDossierInput): string {
  const traits: string[] = [];
  if (city.costTier === 'value') traits.push('value-friendly living costs that stretch your runway');
  else if (city.costTier === 'moderate') traits.push('moderate, balanced living costs');
  else if (city.costTier === 'premium') traits.push('a premium cost tier best paired with strong income or intentional savings');
  if (city.walkableSafe) traits.push('walkable everyday streets');
  if (city.nomadFriendly) traits.push('strong remote-work infrastructure');
  if (city.climate) traits.push(`${city.climate.charAt(0).toLowerCase()}${city.climate.slice(1)}`);
  if (traits.length === 0) return 'a distinctive urban rhythm worth testing on foot before signing a long lease';
  return joinListNaturally(traits);
}

function describeCityTradeoff(city: SafeCityDossierInput): string {
  const parts: string[] = [];
  if (city.costTier) parts.push(`${city.costTier} cost`);
  if (city.terrain) parts.push(`${city.terrain} setting`);
  if (city.leadLine) parts.push(`${PLANET_DISPLAY[city.leadLine.planet]} ${city.leadLine.angle}`);
  return parts.length > 0 ? parts.join(', ') : `score ${city.overallScore}`;
}

function buildScoutRitual(city: SafeCityDossierInput, planet: Planet, rankIndex: number): string {
  if (city.terrain === 'coastal') {
    return `72-hour coastal check: Stay within walking distance of the water in ${city.name}. Work one ordinary morning from a local café, then walk the shoreline at dusk to feel how ${PLANET_DISPLAY[planet]} lands.`;
  }
  if (city.terrain === 'mountain' || city.terrain === 'sanctuary') {
    return `4-day quiet immersion: Book a calm flat in ${city.name}. Leave two afternoons unscheduled and track how clearly your next decision lands once city noise drops.`;
  }
  if (rankIndex === 0) {
    return `5-day anchor test: Work three normal weekdays from ${city.name}, meet one local peer for coffee, and check your energy at 6 p.m. before pricing a 90-day stay.`;
  }
  if (rankIndex === 1) {
    return `Weekend contrast visit: Walk two distinct neighborhoods in ${city.name} at dawn and dusk. Compare its pace directly against your #01 sanctuary before signing a lease.`;
  }
  return `Seasonal scouting stop: Pair a 7-day visit to ${city.name} with one concrete creative sprint or client meeting to test how easily doors open on the ground.`;
}

function buildWarningNarrative(zone: SafeWarningCityInput): AiWarningZone {
  const planetName = PLANET_DISPLAY[zone.planet];
  const lineLabel = `${planetName} ${zone.angle}`;
  const key = `${zone.planet}-${zone.angle}`;

  let whatFeelsHeavy = `${lineLabel} passes ${zone.distanceKm} km from ${zone.name}, intensifying ${planetName.toLowerCase()} pressure around your ${ANGLE_NOUN[zone.angle].toLowerCase()}. Progress can demand extra patience before things soften.`;
  let boundaryRule = `Test ${zone.name} with a bounded 14-to-30-day furnished stay before any annual lease, and protect one unscheduled rest day weekly.`;

  if (key === 'Saturn-MC' || key === 'Saturn-IC') {
    whatFeelsHeavy = `With ${lineLabel} just ${zone.distanceKm} km away, ${zone.name} raises the bar on responsibility and endurance. Work climbs steadily, yet life feels stern if you arrive depleted.`;
    boundaryRule = `Use ${zone.name} for focused building sprints with clear end dates. Lock in warm local friendships during week one.`;
  } else if (key === 'Pluto-MC' || key === 'Pluto-IC' || key === 'Pluto-ASC' || key === 'Pluto-DSC') {
    whatFeelsHeavy = `${lineLabel} (${zone.distanceKm} km) pulls hidden dynamics to the surface quickly in ${zone.name}. Workplace politics or emotional intensity can feel sharp if you prefer quiet ease.`;
    boundaryRule = `Keep housing deeply private and put terms in writing early. Visit ${zone.name} for deliberate reinvention rather than casual rest.`;
  } else if (zone.planet === 'Mars') {
    whatFeelsHeavy = `${lineLabel} (${zone.distanceKm} km) runs hot in ${zone.name}, bringing sharp urgency alongside lower patience for noise, friction, or slow bureaucracy.`;
    boundaryRule = `Channel ${zone.name} into bold 4-to-8-week launches. Scout quiet residential blocks first and pause a full day before heated decisions.`;
  }

  return {
    cityName: zone.name,
    country: zone.country,
    lineLabel,
    distanceKm: zone.distanceKm,
    whatFeelsHeavy,
    boundaryRule,
  };
}

/**
 * Rich, emotionally warm, deterministic editorial 3-City Relocation Dossier.
 * Works instantaneously with zero external API keys AND serves as the guaranteed
 * fallback whenever an upstream OpenAI-compatible model is unset or unavailable.
 */
export function buildDeterministicDossier(
  input: SanitizedAiDossierInput,
  nowIso = new Date().toISOString(),
): AiRelocationDossier {
  const locale = normalizeAiLocale(input.locale);
  if (locale !== 'en') {
    return buildLocalizedDeterministicDossier(input, locale, nowIso);
  }
  const cities = input.topCities.slice(0, 3);
  const lead = cities[0];
  const second = cities[1];
  const third = cities[2];

  const leadPlanet = lead.leadLine?.planet ?? input.signature?.dominantPlanet ?? 'Jupiter';
  const leadAngle = lead.leadLine?.angle ?? input.signature?.dominantAngle ?? 'ASC';
  const openingPlanet = input.signature?.dominantPlanet ?? leadPlanet;
  const openingPull = OPENING_MERIDIAN_PULL[openingPlanet];

  const focusPhrase =
    input.focus === 'Overall'
      ? 'relocation clarity'
      : input.focus === 'Love'
        ? 'love and emotional belonging'
        : input.focus === 'Career'
          ? 'career calling and visibility'
          : input.focus === 'Wealth'
            ? 'material flow and long-term leverage'
            : input.focus === 'Peace'
              ? 'restorative peace'
              : 'remote-work freedom';

  const isSingleCity = cities.length === 1;
  const riseVerb = isSingleCity ? 'rises' : 'rise';
  const standVerb = isSingleCity ? 'stands' : 'stand';
  const cityPossessive = isSingleCity ? 'its' : 'their';

  const cityNamesList = joinListNaturally(cities.map((c) => c.name));
  const title =
    cities.length >= 3
      ? `${lead.name}, ${second.name} & ${third.name}: Your Three-Horizon Relocation Dossier`
      : cities.length === 2
        ? `${lead.name} & ${second.name}: Your Two-Horizon Relocation Dossier`
        : `${lead.name}: Your Personalized Relocation Dossier`;

  const subtitle = `A calm, zero-PII editorial synthesis across ${focusPhrase}, anchored in ${PLANET_DISPLAY[leadPlanet]} ${leadAngle} geometry and practical pacing.`;

  const emotionalOpening =
    input.signature
      ? `You do not need to force yourself to bloom in soil that keeps you small. Your sky carries a ${PLANET_DISPLAY[input.signature.dominantPlanet]} ${input.signature.dominantAngle} signature across the ${input.signature.primaryCorridor} corridor, favoring ${openingPull}. Across 291 global destinations, ${cityNamesList} ${riseVerb} to the surface because ${cityPossessive} geometry meets the chapter you are actually ready to live.`
      : `Some cities feel like pushing uphill in heavy boots, while others meet your stride halfway. Looking cleanly at your top planetary lines for ${focusPhrase}, ${cityNamesList} ${standVerb} out by favoring ${openingPull}.`;

  const threeCityArc =
    cities.length >= 3
      ? `${lead.name} (#01, score ${lead.overallScore}; ${describeCityTradeoff(lead)}) leads as your clearest primary anchor. ${second.name} (#02, score ${second.overallScore}; ${describeCityTradeoff(second)}) contrasts it with a distinct pace and daily trade-off. ${third.name} (#03, score ${third.overallScore}; ${describeCityTradeoff(third)}) holds a flexible third option if climate, budget, or timing shifts.`
      : `${lead.name} (#01, score ${lead.overallScore}) leads your relocation chart with clean angular support${second ? `, while ${second.name} (#02, score ${second.overallScore}) serves as a strong second anchor.` : '.'}`;

  const cityChapters: AiCityChapter[] = cities.map((city, idx) => {
    const planet = city.leadLine?.planet ?? leadPlanet;
    const angle = city.leadLine?.angle ?? leadAngle;
    const tex = PLANET_TEXTURE[planet];
    const ascFlavor = city.relocatedAscSign
      ? `With a relocated ${city.relocatedAscSign} Rising, daily life in ${city.name} tilts toward ${SIGN_FLAVOR[city.relocatedAscSign]}.`
      : '';
    const mcFlavor = city.relocatedMcSign
      ? `Your relocated ${city.relocatedMcSign} Midheaven shapes how colleagues read your work, emphasizing ${SIGN_FLAVOR[city.relocatedMcSign]}.`
      : '';
    const secondaryNote =
      city.secondaryLines.length > 0
        ? ` Secondary support from ${city.secondaryLines.map((l) => `${PLANET_DISPLAY[l.planet]} ${l.angle} (${l.distanceKm} km)`).join(' and ')} adds texture beneath the headline line.`
        : '';
    const paranNote =
      city.paranCount > 0
        ? ` ${city.paranCount} latitude paran ${city.paranCount === 1 ? 'crossing reinforces' : 'crossings reinforce'} this latitude band.`
        : '';

    const lifestyleDesc = describeCostAndLifestyle(city);

    return {
      rank: idx + 1,
      cityName: city.name,
      country: city.country,
      archetypeTitle: CITY_ARCHETYPES[idx] ?? `Horizon #0${idx + 1}`,
      score: city.overallScore,
      leadLineLabel: formatLineBadge(city.leadLine),
      emotionalAtmosphere: `${city.name} meets you with ${tex.tone}. ${city.leadLine ? `Its lead signature is ${PLANET_DISPLAY[planet]} on the ${ANGLE_NOUN[angle]} at ${city.leadLine.distanceKm} km.` : 'Its calm, uncrowded sky leaves room for self-directed focus.'} ${ascFlavor}${secondaryNote}${paranNote}`.trim(),
      careerNarrative: `Career (${city.scores.Career}/100): Expect ${tex.career}. ${mcFlavor || `In ${city.name}, lean into work that keeps your natural voice visible.`}`,
      loveNarrative: `Love & Belonging (${city.scores.Love}/100): Relationships here carry ${tex.love}. ${city.walkableSafe ? `Walkable everyday streets in ${city.name} help unplanned warmth happen outside screens.` : `Invest in one recurring local circle to let trust compound.`}`,
      wealthNarrative: `Wealth & Rhythm (${city.scores.Wealth}/100): Material flow aligns with ${tex.wealth}. Practically, ${city.name} pairs this sky with ${lifestyleDesc}.`,
      watchOut: `Hold gently: ${tex.watch.charAt(0).toUpperCase()}${tex.watch.slice(1)}.`,
      firstStepRitual: buildScoutRitual(city, planet, idx),
    };
  });

  const warningZones = input.warningCities.slice(0, 2).map(buildWarningNarrative);
  const warningLinesBrief = {
    headline:
      warningZones.length > 0
        ? `Warning Lines to Pace Carefully (${warningZones.map((z) => z.cityName).join(' & ')})`
        : 'Crucible Guardrails & High-Friction Pacing',
    summary:
      warningZones.length > 0
        ? 'Caution zones are never forbidden places. They mark high-gravity corridors where Saturn, Pluto, or Mars ask for clear boundaries and shorter trial stays.'
        : 'Even without an intense Saturn, Pluto, or Mars line sitting directly on your shortlist, a 30-day furnished trial protects your energy and budget.',
    zones:
      warningZones.length > 0
        ? warningZones
        : [
            {
              cityName: lead.name,
              country: lead.country,
              lineLabel: 'Birth-time sensitivity buffer',
              distanceKm: 0,
              whatFeelsHeavy:
                'A 15-minute rounding on a hospital record shifts horizon lines roughly 400 km, which can nudge a borderline city toward a harder angle.',
              boundaryRule:
                'Check the ±15m stability dial before signing a multi-year lease so your shortlist holds firm under small clock uncertainties.',
            },
          ],
  };

  const monthRank = (label: string): number => {
    const yearMatch = label.match(/\b(20\d{2})\b/);
    const year = yearMatch ? Number(yearMatch[1]) : 2027;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mIdx = months.findIndex((m) => label.includes(m));
    return year * 12 + (mIdx >= 0 ? mIdx : 6);
  };
  const sortedTransits = [...input.transitWindows].sort(
    (a, b) => monthRank(a.monthLabel) - monthRank(b.monthLabel),
  );
  const t0 = sortedTransits[0];
  const t1 = sortedTransits[1];
  const t2 = sortedTransits[2];
  const t3 = sortedTransits[3];

  const twelveMonthTimeline: AiTimingQuarter[] = [
    {
      quarterLabel: 'Months 1–3',
      windowTitle: 'Scout & Listen',
      activeTransit: t0
        ? `${t0.monthLabel} · ${PLANET_DISPLAY[t0.transitPlanet]} ${t0.aspect} ${t0.targetLabel}`
        : 'Opening reconnaissance quarter',
      recommendedCity: t0?.cityName || lead.name,
      guidance: `Keep commitments light while taking a 5-to-10-day scouting trip to ${t0?.cityName || lead.name}. Test neighborhoods on foot and log your energy after day four.`,
    },
    {
      quarterLabel: 'Months 4–6',
      windowTitle: 'Compare & Test-Stay',
      activeTransit: t1
        ? `${t1.monthLabel} · ${PLANET_DISPLAY[t1.transitPlanet]} ${t1.aspect} ${t1.targetLabel}`
        : 'Side-by-side rhythm check',
      recommendedCity: t1?.cityName || second?.name || lead.name,
      guidance: `Contrast ${lead.name} against ${t1?.cityName || second?.name || lead.name} with a 30-day furnished stay. Track deep-work output, social warmth, and monthly burn rate.`,
    },
    {
      quarterLabel: 'Months 7–9',
      windowTitle: 'Commit & Plant Roots',
      activeTransit: t2
        ? `${t2.monthLabel} · ${PLANET_DISPLAY[t2.transitPlanet]} ${t2.aspect} ${t2.targetLabel}`
        : 'Primary relocation window',
      recommendedCity: t2?.cityName || lead.name,
      guidance: `Move from scouting to anchoring in ${t2?.cityName || lead.name}. Lock in your preferred neighborhood and align outreach with your strongest local angle.`,
    },
    {
      quarterLabel: 'Months 10–12',
      windowTitle: 'Harvest & Expand',
      activeTransit: t3
        ? `${t3.monthLabel} · ${PLANET_DISPLAY[t3.transitPlanet]} ${t3.aspect} ${t3.targetLabel}`
        : 'Consolidation & second-horizon check',
      recommendedCity: t3?.cityName || third?.name || second?.name || lead.name,
      guidance: `Review what opened naturally over the past nine months. Use ${t3?.cityName || third?.name || second?.name || lead.name} as a seasonal counterweight while consolidating momentum in ${lead.name}.`,
    },
  ];

  const monographBridgeTeaser: AiMonographBridgeTeaser = {
    city4To20Hook: input.stabilitySummary
      ? `Your top three are only page one: 17 more ranked cities (#04–#20) surface quieter, lower-cost backups while flagging ${input.stabilitySummary.sensitiveCount} clock-sensitive destinations under a ±15-minute birth-time check.`
      : `Your top three are only page one: 17 more ranked cities (#04–#20) uncover quieter, lower-cost and lens-specific backups audited across a ±15-minute birth-time window.`,
    timingCliffhanger: t1
      ? `Q2–Q4 windows—starting with ${t1.monthLabel}'s ${PLANET_DISPLAY[t1.transitPlanet]} ${t1.aspect} ${t1.targetLabel}—separate the months built for a 72-hour scout from the window meant for signing a lease.`
      : `Q2–Q4 windows separate the months built for a 72-hour scout from the window meant for signing a lease across all 20 ranked cities.`,
  };

  const stabilityNote = input.stabilitySummary
    ? ` Across 291 cities, ${input.stabilitySummary.highCount} hold high stability under a ±15-minute birth-time check (average spread ${input.stabilitySummary.averageSpread} pts).`
    : '';

  const closingNote = `You remain the author of every flight, lease, and conversation—the map simply shows where the wind sits at your back.${stabilityNote} MapYourStars pairs deterministic VSOP87 astronomy with editorial commentary strictly for cultural self-reflection and travel exploration, not immigration, financial, legal, medical, or guaranteed life advice.`;

  return {
    mode: 'deterministic-editorial',
    locale: 'en',
    modelLabel: 'Deterministic Observatory Edition',
    generatedAtIso: nowIso,
    focus: input.focus,
    title,
    subtitle,
    emotionalOpening,
    threeCityArc,
    cityChapters,
    warningLinesBrief,
    twelveMonthTimeline,
    monographBridgeTeaser,
    closingNote,
  };
}

/* ============================================================================
   LLM Prompt Engineering & Strict Output Validation (Pluggable OpenAI-Compatible)
   KV-Cache static-prefix layout: immutable system rules first, compact JSON last.
   ============================================================================ */

const EN_SYSTEM_PROMPT = [
  'You are the Senior Relocation Editor at MapYourStars, writing bespoke editorial astrocartography dossiers in the voice of a perceptive Kinfolk / Monocle travel essayist paired with a pragmatic relocation advisor.',
  '',
  'SCENE RESONANCE & EMOTIONAL HOOK CRAFT:',
  '- Ground EVERY paragraph in the exact planets, angles (MC/IC/ASC/DSC), kilometer distances, orb percentages, relocated Rising/MC signs, scores, costTier, terrain, warningCities, and transitWindows provided in the user JSON. Never invent a city, planet line, distance, or transit date not present in the input.',
  '- Replace vague astrology filler ("embrace your journey", "positive energy", "cosmic potential") with lived, sensory weekday scenes: 9 a.m. deep-work clarity, how tired your shoulders feel walking home at 6 p.m., neighborhood café warmth after week three, and real rent runway.',
  '- Lead emotionalOpening with unmistakable recognition: contrast the quiet drain of living in a city that looks smart on paper yet resists ordinary Tuesdays against why this shortlist shifts the daily gravity.',
  '- Zero repetition: never reuse the same metaphor or phrase between emotionalOpening and cityChapters[0].emotionalAtmosphere.',
  '- Readability: crisp, magazine-grade prose (14-20 words average per sentence; max 28 words).',
  '- Contrast cities decisively: explain WHY City #01 beats City #02 on one concrete life priority, and what exact cost, climate, or pace trade-off makes City #02 or #03 a smarter backup.',
  '- Natural free-to-paid PDF dossier bridge: make monographBridgeTeaser feel like a calm advisor pointing to the next page of their own map—cite their exact stabilitySummary clock-sensitive count, the #04-#20 hidden backups, and the exact Q2-Q4 transit that distinguishes a 72-hour scout from signing a lease. Never use pushy sales hype or invent prices.',
  '',
  'HARD COMPLIANCE & ANTI-CLICHE RULES:',
  '- Epistemic honesty: symbolic self-reflection and travel exploration ONLY. Never promise guaranteed income, soulmates, visa approval, medical healing, or legal/financial/immigration advice.',
  '- Zero PII: NEVER include or invent birth dates, birth times, birthplaces, coordinates, emails, phone numbers, or personal names.',
  '- FORBIDDEN BRANDS & WORDS (strictly rejected if output contains any): Paddle, Lemon Squeezy, AstroClick, ASTRO*CARTO*GRAPHY, Swiss Ephemeris, psychic, fortune-telling, guaranteed results, 100% accurate, delve, tapestry, vibrant, embark, elevate, seamless, seamlessly, unlock the power, unlock your full potential, revolutionize, game-changer, testament, symphony, unleash, navigate the complexities, cosmic dance.',
  '',
  'STRICT JSON OUTPUT CONTRACT & CONCISE WORD BUDGET:',
  '- Return ONE valid minified JSON object with NO markdown fences and NO commentary before or after the braces.',
  '- Every text field MUST be a single plain JSON string — NEVER wrap a text value in a JSON array like ["..."] or markdown bullet list.',
  '- CONCISE WORD BUDGET (TARGET <=620 WORDS TOTAL FOR 3 CITIES, <=460 WORDS FOR 1 CITY): keep every field crisp so the full JSON completes cleanly in one fast pass with zero padding.',
  '- Keep output tight for the Free Preview layout: write FULL narratives for City #01 (rank 1), write ONLY concise contrast cards (rank, cityName, country, archetypeTitle, 1-2 sentence emotionalAtmosphere; OMIT careerNarrative, loveNarrative, wealthNarrative, watchOut, and firstStepRitual on ranks 2-3) for Cities #02 and #03 when present, include ONLY the top 1 primary warning zone in warningLinesBrief.zones, and write guidance for Months 1-3 (Q1) ONLY while keeping Months 4-12 (Q2-Q4) concise (quarterLabel, windowTitle, activeTransit, recommendedCity; OMIT guidance on Q2-Q4).',
  '{"title":"<=80 chars evocative headline naming the top cities","subtitle":"1 crisp sentence anchoring lead planet/angle and focus (<=140 chars)","emotionalOpening":"2-3 grounded sentences directly addressing \'you\' with lived daily-contrast resonance (45-65 words, zero phrase overlap with cityChapters)","threeCityArc":"2 sentences contrasting City #01 vs #02 vs #03 lived trade-offs (35-55 words)","cityChapters":[{"rank":1,"cityName":"exact","country":"exact","archetypeTitle":"3-4 words","score":88,"leadLineLabel":"exact","emotionalAtmosphere":"2-3 sensory lived-day sentences grounded in lead line + relocated Ascendant (42-60 words)","careerNarrative":"2 specific sentences citing exact Career score, line, and relocated MC (30-45 words)","loveNarrative":"2 specific sentences citing exact Love score and lived social rhythm (30-45 words)","wealthNarrative":"2 specific sentences citing exact Wealth score, costTier, and practical runway (30-45 words)","watchOut":"Starts with \'Hold gently:\' (<=26 words)","firstStepRitual":"Concrete 72-hour or 5-day scouting test in this city (<=28 words)"},{"rank":2,"cityName":"exact (if supplied)","country":"exact","archetypeTitle":"3-4 words","emotionalAtmosphere":"1-2 crisp sentences contrasting its daily feel and trade-off against City #01 (20-32 words)"}],"warningLinesBrief":{"headline":"<=75 chars","summary":"1-2 calm pacing sentences naming how friction lines feel in ordinary weeks (<=32 words)","zones":[{"cityName":"exact top warning city","country":"exact","lineLabel":"exact","distanceKm":29,"whatFeelsHeavy":"1-2 honest, recognizable sentences (<=30 words)","boundaryRule":"1 concrete lease/stay guardrail (<=26 words)"}]},"twelveMonthTimeline":[{"quarterLabel":"Months 1-3","windowTitle":"<=4 words","activeTransit":"exact transit from input or seasonal label","recommendedCity":"exact city from input","guidance":"2 practical scouting sentences (<=32 words)"},{"quarterLabel":"Months 4-6","windowTitle":"<=4 words","activeTransit":"exact transit or seasonal label","recommendedCity":"exact city from input"}],"monographBridgeTeaser":{"city4To20Hook":"1 specific editorial sentence bridging naturally from top 3 to the full 20-city print-ready PDF monograph using the user\'s exact stabilitySummary count (<=32 words)","timingCliffhanger":"1 specific sentence naming the Q2-Q4 transit in the input that separates a scout trip from signing a lease (<=30 words)"},"closingNote":"2 calm sentences affirming personal agency + symbolic reflection disclaimer (<=42 words)"}',
].join('\n');

export const SYSTEM_PROMPT_BY_LOCALE: Record<AiDossierLocale, string> = {
  en: EN_SYSTEM_PROMPT,
  es: ES_SYSTEM_PROMPT,
  'pt-BR': PT_BR_SYSTEM_PROMPT,
};

export function buildAiDossierSystemPrompt(locale: AiDossierLocale = 'en'): string {
  return SYSTEM_PROMPT_BY_LOCALE[normalizeAiLocale(locale)];
}

export function buildAiDossierUserPrompt(input: SanitizedAiDossierInput): string {
  const locale = normalizeAiLocale(input.locale);
  // Emit a compact telemetry object omitting any optional untrusted free-text fields.
  const compactPayload = {
    ...(locale !== 'en' ? { locale } : {}),
    focus: input.focus,
    ...(input.intent ? { intent: input.intent } : {}),
    subjectStyle: input.subjectStyle,
    ...(input.signature
      ? {
          signature: {
            dominantPlanet: input.signature.dominantPlanet,
            dominantAngle: input.signature.dominantAngle,
            primaryCorridor: input.signature.primaryCorridor,
          },
        }
      : {}),
    topCities: input.topCities.map((city) => ({
      name: city.name,
      country: city.country,
      ...(city.climate ? { climate: city.climate } : {}),
      ...(city.costTier ? { costTier: city.costTier } : {}),
      ...(city.terrain ? { terrain: city.terrain } : {}),
      ...(city.walkableSafe ? { walkableSafe: true } : {}),
      ...(city.nomadFriendly ? { nomadFriendly: true } : {}),
      overallScore: city.overallScore,
      scores: city.scores,
      ...(city.leadLine ? { leadLine: city.leadLine } : {}),
      secondaryLines: city.secondaryLines,
      ...(city.relocatedAscSign ? { relocatedAscSign: city.relocatedAscSign } : {}),
      ...(city.relocatedMcSign ? { relocatedMcSign: city.relocatedMcSign } : {}),
      paranCount: city.paranCount,
    })),
    warningCities: input.warningCities,
    transitWindows: input.transitWindows,
    ...(input.stabilitySummary ? { stabilitySummary: input.stabilitySummary } : {}),
  };

  if (locale === 'es') {
    return `Redacta el JSON del dosier personalizado de MapYourStars en español latinoamericano neutro (usando "tú", cero inglés en los valores, claves JSON en inglés exacto; narrativa completa para Ciudad #01, tarjetas breves para #02/#03 si existen, top 1 zona de cautela y 4 trimestres concisos con guía solo en Q1) a partir de esta telemetría cero PII:\n${JSON.stringify(compactPayload)}`;
  }
  if (locale === 'pt-BR') {
    return `Redija o JSON do dossiê personalizado MapYourStars em português do Brasil (usando "você", zero inglês nos valores, chaves JSON em inglês exato; narrativa completa para Cidade #01, cartões breves para #02/#03 se existirem, top 1 zona de cautela e 4 trimestres concisos com orientação apenas no Q1) a partir desta telemetria zero PII:\n${JSON.stringify(compactPayload)}`;
  }
  return `Compose the MapYourStars personalized relocation dossier JSON strictly from this zero-PII telemetry (full narrative for City #01, concise contrast cards for Cities #02/#03 if supplied, top 1 primary warning zone, and 4 concise quarters with full guidance on Q1 only):\n${JSON.stringify(compactPayload)}`;
}

/**
 * Normalizes LLM text fields that models such as Mistral Small 3.1 24B occasionally
 * emit as single- or multi-element arrays (e.g. ["..."] or ["Sentence 1.", "Sentence 2."])
 * or wrapped text objects into one clean flat string.
 */
export function coerceToNarrativeString(value: unknown, depth = 0): string | null {
  if (depth > 3 || value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const unfenced = value
      .replace(/^```(?:json|markdown|md|text)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    return unfenced || null;
  }
  if (Array.isArray(value)) {
    const parts: string[] = [];
    for (const item of value) {
      const text = coerceToNarrativeString(item, depth + 1);
      if (text) parts.push(text);
    }
    return parts.length > 0 ? parts.join(' ') : null;
  }
  if (isRecord(value)) {
    for (const key of ['text', 'content', 'value', 'body'] as const) {
      if (key in value) {
        const text = coerceToNarrativeString(value[key], depth + 1);
        if (text) return text;
      }
    }
  }
  return null;
}

type FieldInspection =
  | { status: 'ok'; value: string }
  | { status: 'missing' }
  | { status: 'rejected' };

function inspectNarrativeField(
  value: unknown,
  maxLen: number,
  locale: AiDossierLocale = 'en',
  allowedProperNouns: readonly string[] = [],
  checkLanguage = true,
): FieldInspection {
  const coerced = coerceToNarrativeString(value);
  if (!coerced) return { status: 'missing' };
  const cleaned = coerced.replace(/\bNorthNode\b/g, 'North Node').replace(/\s+/g, ' ').trim();
  if (!cleaned) return { status: 'missing' };
  if (hasOutputPiiLeak(cleaned)) return { status: 'rejected' };
  const lower = cleaned.toLowerCase().replace(/[\u2018\u2019]/g, "'");
  for (const term of BANNED_DOSSIER_TERMS) {
    if (lower.includes(term)) return { status: 'rejected' };
  }
  if (checkLanguage && hasLocaleSafetyViolation(cleaned, locale, allowedProperNouns)) {
    return { status: 'rejected' };
  }
  return { status: 'ok', value: cleaned.slice(0, maxLen) };
}

function unwrapCandidateObject(candidate: unknown): Record<string, unknown> | null {
  if (isRecord(candidate)) return candidate;
  if (Array.isArray(candidate) && candidate.length === 1 && isRecord(candidate[0])) {
    return candidate[0];
  }
  return null;
}

function normalizeRecordList(rawList: unknown): unknown[] {
  if (Array.isArray(rawList)) {
    const flat: unknown[] = [];
    for (const item of rawList) {
      if (Array.isArray(item) && item.length === 1 && isRecord(item[0])) {
        flat.push(item[0]);
      } else {
        flat.push(item);
      }
    }
    return flat;
  }
  if (isRecord(rawList)) {
    return Object.values(rawList);
  }
  return [];
}

function findMatchingRecordByCity(
  list: unknown[],
  cityName: string,
  positionalIndex: number,
  usedIndices: Set<number>,
  allCityKeys: ReadonlySet<string>,
): Record<string, unknown> | null {
  const targetKey = foldPlaceKey(cityName);
  for (let idx = 0; idx < list.length; idx++) {
    if (usedIndices.has(idx)) continue;
    const item = list[idx];
    if (!isRecord(item)) continue;
    const rawName = coerceToNarrativeString(item.cityName ?? item.name);
    if (rawName && foldPlaceKey(rawName) === targetKey) {
      usedIndices.add(idx);
      return item;
    }
  }
  const positional = list[positionalIndex];
  if (!usedIndices.has(positionalIndex) && isRecord(positional)) {
    const rawPosName = coerceToNarrativeString(positional.cityName ?? positional.name);
    const posKey = rawPosName ? foldPlaceKey(rawPosName) : '';
    const belongsToOtherCity = Boolean(posKey && posKey !== targetKey && allCityKeys.has(posKey));
    if (!belongsToOtherCity) {
      usedIndices.add(positionalIndex);
      return positional;
    }
  }
  return null;
}

/**
 * Validates and normalizes an LLM JSON candidate against our strict editorial,
 * privacy, anti-slop, and compliance contract. Coerces Mistral-style string arrays
 * cleanly, falls back missing fields safely to deterministic prose, and rejects
 * immediately if ANY field leaks PII or banned AI-slop terms.
 */
export function validateAiDossierOutput(
  candidate: unknown,
  input: SanitizedAiDossierInput,
  modelLabel: string,
  nowIso = new Date().toISOString(),
): AiRelocationDossier | null {
  const root = unwrapCandidateObject(candidate);
  if (!root) return null;
  const locale = normalizeAiLocale(input.locale);
  const allowedProperNouns = [
    ...input.topCities.flatMap((c) => [c.name, c.country]),
    ...input.warningCities.flatMap((w) => [w.name, w.country]),
  ];
  const inspect = (value: unknown, maxLen: number, checkLanguage = true) =>
    inspectNarrativeField(value, maxLen, locale, allowedProperNouns, checkLanguage);
  const fallback = buildDeterministicDossier(input, nowIso);

  const titleCheck = inspect(root.title, 140);
  const subtitleCheck = inspect(root.subtitle, 240);
  const openingCheck = inspect(root.emotionalOpening, 600);
  const arcCheck = inspect(root.threeCityArc, 500);
  const closingCheck = inspect(root.closingNote, 480);

  if (
    titleCheck.status === 'rejected' ||
    subtitleCheck.status === 'rejected' ||
    openingCheck.status === 'rejected' ||
    arcCheck.status === 'rejected' ||
    closingCheck.status === 'rejected'
  ) {
    return null;
  }

  // Require a genuine live emotionalOpening so empty or truncated JSON fails over cleanly.
  if (openingCheck.status !== 'ok') {
    return null;
  }

  const title = titleCheck.status === 'ok' ? titleCheck.value : fallback.title;
  const subtitle = subtitleCheck.status === 'ok' ? subtitleCheck.value : fallback.subtitle;
  const emotionalOpening = openingCheck.value;
  const threeCityArc = arcCheck.status === 'ok' ? arcCheck.value : fallback.threeCityArc;
  const closingNote = closingCheck.status === 'ok' ? closingCheck.value : fallback.closingNote;

  const rawChapters = normalizeRecordList(root.cityChapters);
  const usedChapterIndices = new Set<number>();
  const topCityKeys = new Set(input.topCities.map((c) => foldPlaceKey(c.name)));
  const cityChapters: AiCityChapter[] = [];
  let liveChapterCount = 0;

  for (let i = 0; i < input.topCities.length; i++) {
    const srcCity = input.topCities[i];
    const fbCh = fallback.cityChapters[i];
    const rawCh = findMatchingRecordByCity(
      rawChapters,
      srcCity.name,
      i,
      usedChapterIndices,
      topCityKeys,
    );
    if (!rawCh) {
      cityChapters.push(fbCh);
      continue;
    }

    const archetypeCheck = inspect(rawCh.archetypeTitle, 80);
    const atmosphereCheck = inspect(rawCh.emotionalAtmosphere, 520);
    const careerCheck = inspect(rawCh.careerNarrative, 460);
    const loveCheck = inspect(rawCh.loveNarrative, 460);
    const wealthCheck = inspect(rawCh.wealthNarrative, 460);
    const watchCheck = inspect(rawCh.watchOut, 320);
    const ritualCheck = inspect(rawCh.firstStepRitual, 320);

    if (
      archetypeCheck.status === 'rejected' ||
      atmosphereCheck.status === 'rejected' ||
      careerCheck.status === 'rejected' ||
      loveCheck.status === 'rejected' ||
      wealthCheck.status === 'rejected' ||
      watchCheck.status === 'rejected' ||
      ritualCheck.status === 'rejected'
    ) {
      return null;
    }

    if (atmosphereCheck.status === 'ok') {
      liveChapterCount += 1;
    }

    cityChapters.push({
      rank: i + 1,
      cityName: srcCity.name,
      country: srcCity.country,
      archetypeTitle: archetypeCheck.status === 'ok' ? archetypeCheck.value : fbCh.archetypeTitle,
      score: srcCity.overallScore,
      leadLineLabel: fbCh.leadLineLabel,
      emotionalAtmosphere:
        atmosphereCheck.status === 'ok' ? atmosphereCheck.value : fbCh.emotionalAtmosphere,
      careerNarrative: careerCheck.status === 'ok' ? careerCheck.value : fbCh.careerNarrative,
      loveNarrative: loveCheck.status === 'ok' ? loveCheck.value : fbCh.loveNarrative,
      wealthNarrative: wealthCheck.status === 'ok' ? wealthCheck.value : fbCh.wealthNarrative,
      watchOut:
        watchCheck.status === 'ok'
          ? normalizeLocalizedWatchOut(watchCheck.value, locale)
          : fbCh.watchOut,
      firstStepRitual: ritualCheck.status === 'ok' ? ritualCheck.value : fbCh.firstStepRitual,
    });
  }

  // Require at least one live city narrative so a shell object never masquerades as live-ai.
  if (liveChapterCount === 0) {
    return null;
  }

  const rawWarn = unwrapCandidateObject(root.warningLinesBrief);
  const warnHeadlineCheck = rawWarn
    ? inspect(rawWarn.headline, 120)
    : ({ status: 'missing' } as const);
  const warnSummaryCheck = rawWarn
    ? inspect(rawWarn.summary, 380)
    : ({ status: 'missing' } as const);

  if (warnHeadlineCheck.status === 'rejected' || warnSummaryCheck.status === 'rejected') {
    return null;
  }

  const warnHeadline =
    warnHeadlineCheck.status === 'ok'
      ? warnHeadlineCheck.value
      : fallback.warningLinesBrief.headline;
  const warnSummary =
    warnSummaryCheck.status === 'ok' ? warnSummaryCheck.value : fallback.warningLinesBrief.summary;

  const warningZones: AiWarningZone[] = [];
  const rawWarnZones = rawWarn ? normalizeRecordList(rawWarn.zones) : [];
  if (rawWarnZones.length > 0 && input.warningCities.length > 0) {
    const usedWarnIndices = new Set<number>();
    const warnCityKeys = new Set(input.warningCities.map((w) => foldPlaceKey(w.name)));
    for (let i = 0; i < input.warningCities.length; i++) {
      const srcW = input.warningCities[i];
      const fbZ = fallback.warningLinesBrief.zones[i];
      const rawZ = findMatchingRecordByCity(
        rawWarnZones,
        srcW.name,
        i,
        usedWarnIndices,
        warnCityKeys,
      );
      if (!rawZ) {
        warningZones.push(fbZ);
        continue;
      }
      const heavyCheck = inspect(rawZ.whatFeelsHeavy, 360);
      const boundaryCheck = inspect(rawZ.boundaryRule, 320);
      if (heavyCheck.status === 'rejected' || boundaryCheck.status === 'rejected') {
        return null;
      }
      warningZones.push({
        cityName: srcW.name,
        country: srcW.country,
        lineLabel: fbZ.lineLabel,
        distanceKm: srcW.distanceKm,
        whatFeelsHeavy: heavyCheck.status === 'ok' ? heavyCheck.value : fbZ.whatFeelsHeavy,
        boundaryRule: boundaryCheck.status === 'ok' ? boundaryCheck.value : fbZ.boundaryRule,
      });
    }
  } else {
    warningZones.push(...fallback.warningLinesBrief.zones);
  }

  const twelveMonthTimeline: AiTimingQuarter[] = [];
  const rawQuarters = normalizeRecordList(root.twelveMonthTimeline);
  for (let i = 0; i < 4; i++) {
    const rawQ = rawQuarters[i];
    const fbQ = fallback.twelveMonthTimeline[i];
    if (!isRecord(rawQ)) {
      twelveMonthTimeline.push(fbQ);
      continue;
    }
    const windowCheck = inspect(rawQ.windowTitle, 64);
    const transitCheck = inspect(rawQ.activeTransit, 96, false);
    const recCityCheck = inspect(rawQ.recommendedCity, 64, false);
    const guidanceCheck = inspect(rawQ.guidance, 360);
    if (
      windowCheck.status === 'rejected' ||
      transitCheck.status === 'rejected' ||
      recCityCheck.status === 'rejected' ||
      guidanceCheck.status === 'rejected'
    ) {
      return null;
    }
    twelveMonthTimeline.push({
      quarterLabel: fbQ.quarterLabel,
      windowTitle: windowCheck.status === 'ok' ? windowCheck.value : fbQ.windowTitle,
      activeTransit: transitCheck.status === 'ok' ? transitCheck.value : fbQ.activeTransit,
      recommendedCity: recCityCheck.status === 'ok' ? recCityCheck.value : fbQ.recommendedCity,
      guidance: guidanceCheck.status === 'ok' ? guidanceCheck.value : fbQ.guidance,
    });
  }

  const rawTeaser = unwrapCandidateObject(root.monographBridgeTeaser);
  const hookCheck = rawTeaser
    ? inspect(rawTeaser.city4To20Hook, 260)
    : ({ status: 'missing' } as const);
  const cliffCheck = rawTeaser
    ? inspect(rawTeaser.timingCliffhanger, 240)
    : ({ status: 'missing' } as const);
  if (hookCheck.status === 'rejected' || cliffCheck.status === 'rejected') {
    return null;
  }

  const monographBridgeTeaser: AiMonographBridgeTeaser = {
    city4To20Hook:
      hookCheck.status === 'ok' ? hookCheck.value : fallback.monographBridgeTeaser.city4To20Hook,
    timingCliffhanger:
      cliffCheck.status === 'ok'
        ? cliffCheck.value
        : fallback.monographBridgeTeaser.timingCliffhanger,
  };

  return {
    mode: 'live-ai',
    locale,
    modelLabel: modelLabel || getProviderDisplayLabel(locale),
    generatedAtIso: nowIso,
    focus: input.focus,
    title,
    subtitle,
    emotionalOpening,
    threeCityArc,
    cityChapters,
    warningLinesBrief: {
      headline: warnHeadline,
      summary: warnSummary,
      zones: warningZones,
    },
    twelveMonthTimeline,
    monographBridgeTeaser,
    closingNote,
  };
}
