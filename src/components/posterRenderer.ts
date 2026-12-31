import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type {
  Angle,
  BirthInput,
  CautionCityResult,
  CityLocation,
  CityScoreResult,
  CoupleCityScoreResult,
  LngLat,
  Planet,
  PlanetaryLine,
  RelocatedChartResult,
  SolarTerminatorResult,
  TimezoneResolution,
  ZodiacSign,
} from '../engine/types';
import {
  DIMENSIONS,
  computeCautionCities,
  computeGreatCircleArc,
  computeRelocatedChart,
  computeSolarTerminator,
  haversineKm,
  scoreCity,
} from '../engine';
import {
  ANGLE_STYLES,
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
  PLANET_GLYPHS,
  getCityAnswerSummary,
  getRelocatedRisingShiftNarrative,
} from '../data/interpretations';
import {
  DEFAULT_BOARDING_INSCRIPTION,
  DEFAULT_PARTNER_TRAVELER_ALIAS,
  DEFAULT_PASSPORT_INSCRIPTION,
  DEFAULT_PRIMARY_TRAVELER_ALIAS,
  DEFAULT_SOLO_CARD_INSCRIPTION,
  PUBLIC_BRAND_DOMAIN,
  buildPublicCardTelemetry,
  extractCorePlanetaryHighlights,
  formatPublicCityRegion,
  sanitizePublicCardInscription,
  sanitizePublicTravelerLabel,
  type CorePlanetaryHighlight,
} from './posterPrivacy';

// ============================================================================
// Cached Dynamic Geo Assets — NEVER statically bundled into initial JS payload
// ============================================================================

type WorldLandGeo = FeatureCollection<Polygon | MultiPolygon>;
type NightLightPoint = [number, number, number];

interface PosterGeoAssets {
  worldLand: WorldLandGeo;
  nightLights: NightLightPoint[];
}

let cachedWorldLand: WorldLandGeo | null = null;
let worldLandPromise: Promise<WorldLandGeo> | null = null;

let cachedNightLights: NightLightPoint[] | null = null;
let nightLightsPromise: Promise<NightLightPoint[]> | null = null;

async function loadWorldLand(): Promise<WorldLandGeo> {
  if (cachedWorldLand) return cachedWorldLand;
  if (!worldLandPromise) {
    worldLandPromise = import('../data/worldLand.json').then((mod) => {
      cachedWorldLand = (mod.default ?? mod) as unknown as WorldLandGeo;
      return cachedWorldLand;
    });
  }
  return worldLandPromise;
}

async function loadNightLights(): Promise<NightLightPoint[]> {
  if (cachedNightLights) return cachedNightLights;
  if (!nightLightsPromise) {
    nightLightsPromise = import('../data/nightLights.json').then((mod) => {
      cachedNightLights = (mod.default ?? mod) as unknown as NightLightPoint[];
      return cachedNightLights;
    });
  }
  return nightLightsPromise;
}

export async function preloadPosterGeoAssets(): Promise<void> {
  await Promise.all([loadWorldLand(), loadNightLights()]);
}

// ============================================================================
// Public Types & Backward-Compatible Edition Aliases
// ============================================================================

export type CanonicalPosterEdition = 'nocturne' | 'boarding' | 'atelier' | 'couples';

/**
 * Backward-compatible edition union supporting both V5 canonical keys
 * ('nocturne' | 'boarding' | 'atelier' | 'couples') and legacy V4 aliases
 * ('parchment' | 'boarding-pass').
 */
export type PosterEdition = CanonicalPosterEdition | 'parchment' | 'boarding-pass';

export function normalizePosterEdition(edition?: PosterEdition): CanonicalPosterEdition {
  if (edition === 'boarding' || edition === 'boarding-pass') return 'boarding';
  if (edition === 'atelier' || edition === 'parchment') return 'atelier';
  if (edition === 'couples') return 'couples';
  return 'nocturne';
}

export interface PosterLifeMapEntry {
  name: string;
  country: string;
  lat: number;
  lon: number;
  kind: string;
}

export interface PosterRenderOptions {
  edition?: PosterEdition;
  title: string;
  subtitle?: string;
  birthInput: BirthInput;
  timezone: TimezoneResolution;
  lines: PlanetaryLine[];
  visiblePlanets: ReadonlySet<Planet>;
  visibleAngles: ReadonlySet<Angle>;
  useAllLines: boolean;
  topCities: CityScoreResult[];
  couplesMode: boolean;
  partnerInput?: BirthInput;
  partnerLines?: PlanetaryLine[];
  topCoupleCities?: CoupleCityScoreResult[];
  /** Legacy option retained for compatibility; zero-PII redaction is strictly enforced on all exported cards. */
  hideBirthDetails?: boolean;
  /** Target city for Edition II (Relocated Alter-Ego Boarding Pass) */
  boardingCity?: CityScoreResult | null;
  /** Active visual theme (tints archival paper/obsidian editions) */
  theme?: 'nocturne' | 'parchment';
  /** Optional precomputed birth-moment Solar Terminator */
  solarTerminator?: SolarTerminatorResult | null;
  /** Optional precomputed Relocated Chart for the boarding pass city */
  relocatedChart?: RelocatedChartResult | null;
  /** Optional offline night-lights clusters [lon, lat, intensity] */
  nightLights?: NightLightPoint[];
  /** V5 optional ranked crucible / caution cities */
  cautionCities?: CautionCityResult[];
  /** V5 optional logged Life Map chapters for Edition III Celestial Passport */
  lifeMapEntries?: PosterLifeMapEntry[];
  /** V5 optional precomputed Natal Rising sign for Edition II Alter-Ego Pass */
  natalRisingSign?: ZodiacSign;
  /** V5 optional Traveler B label for Edition IV Couples card */
  partnerLabel?: string;
  /** V5 optional Traveler A label for Edition III & IV cards */
  primaryLabel?: string;
}

// ============================================================================
// 12-Body Mineral Colors, Labels & Goosebumps Viral Copy Tables
// ============================================================================

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const FALLBACK_PLANET_DARK: Record<Planet, string> = {
  Sun: '#D4A857',
  Moon: '#C9CDD4',
  Mercury: '#7FB2B8',
  Venus: '#C98A95',
  Mars: '#B86A5E',
  Jupiter: '#6E93B8',
  Saturn: '#8E939C',
  Uranus: '#6AA89E',
  Neptune: '#8A86B5',
  Pluto: '#9B6E7B',
  Chiron: '#D98C7A',
  NorthNode: '#74C7B8',
};

const FALLBACK_PLANET_GLYPHS: Record<Planet, string> = {
  Sun: '☉',
  Moon: '☽',
  Mercury: '☿',
  Venus: '♀',
  Mars: '♂',
  Jupiter: '♃',
  Saturn: '♄',
  Uranus: '♅',
  Neptune: '♆',
  Pluto: '♇',
  Chiron: '⚷',
  NorthNode: '☊',
};

function getPlanetColor(planet: Planet, isParchment = false): string {
  if (isParchment) {
    return PARCHMENT_PLANET_COLORS[planet] ?? FALLBACK_PLANET_DARK[planet];
  }
  return PLANET_COLORS[planet]?.color ?? FALLBACK_PLANET_DARK[planet];
}

function getPlanetLabel(planet: Planet): string {
  return PLANET_COLORS[planet]?.label ?? (planet === 'NorthNode' ? 'North Node' : planet);
}

function getPlanetGlyph(planet: Planet): string {
  return PLANET_GLYPHS[planet] ?? FALLBACK_PLANET_GLYPHS[planet];
}

/**
 * 48 concise Goosebumps one-liners (12 bodies × 4 angles) tuned for 9:16 viral cards.
 * Voice: Co-Star stark honesty × Pattern self-recognition × Chani warmth.
 */
const SANCTUARY_POSTER_HOOKS: Record<string, string> = {
  'Sun-MC': 'Where your work catches fire in daylight',
  'Sun-IC': 'Where private mornings refuel your whole spine',
  'Sun-ASC': 'Where you walk in unmistakably awake',
  'Sun-DSC': 'Where the right table mirrors your brightest self',

  'Moon-MC': 'Where emotional honesty becomes your public edge',
  'Moon-IC': 'Where your shoulders exhale before unpacking',
  'Moon-ASC': 'Where every street lands straight in your chest',
  'Moon-DSC': 'Where small talk fades before the first course',

  'Mercury-MC': 'Where your sharpest ideas finally catch the room',
  'Mercury-IC': 'Where racing mental tabs settle into clear order',
  'Mercury-ASC': 'Where every walk sparks your next chapter',
  'Mercury-DSC': 'Where one conversation reroutes the whole year',

  'Venus-MC': 'Where your taste opens every locked door',
  'Venus-IC': 'Where ordinary mornings feel too lovely to rush',
  'Venus-ASC': 'Where ease arrives before you audition',
  'Venus-DSC': 'Where the armor drops without asking',

  'Mars-MC': 'Where you ship a year of work in one season',
  'Mars-IC': 'Where stagnant walls crack wide open fast',
  'Mars-ASC': 'Where courage wakes up before doubt does',
  'Mars-DSC': 'Where sparks refuse polite apathy',

  'Jupiter-MC': 'Where local ceilings quietly disappear',
  'Jupiter-IC': 'Where scarcity finally loosens in your chest',
  'Jupiter-ASC': 'Where strangers hand you unlocked doors',
  'Jupiter-DSC': 'Where the right allies double your horizon',

  'Saturn-MC': 'Where you forge authority that outlives applause',
  'Saturn-IC': 'Where you build lasting roots from stone',
  'Saturn-ASC': 'Where excuses vanish and real spine takes over',
  'Saturn-DSC': 'Where only winter-proof promises survive',

  'Uranus-MC': 'Where an overdue pivot breaks your ceiling open',
  'Uranus-IC': 'Where home finally catches fresh air',
  'Uranus-ASC': 'Where serendipity rewires every stale script',
  'Uranus-DSC': 'Where electric outsiders wake up the whole room',

  'Neptune-MC': 'Where imagination outruns every spreadsheet',
  'Neptune-IC': 'Where hurry dissolves into twilight stillness',
  'Neptune-ASC': 'Where light and sound land in high definition',
  'Neptune-DSC': 'Where unspoken tenderness melts old walls',

  'Pluto-MC': 'Where cosmetic ambition burns down to real leverage',
  'Pluto-IC': 'Where old ghosts clear so a true life starts',
  'Pluto-ASC': 'Where the room shifts before you speak a word',
  'Pluto-DSC': 'Where mirrors run deep and half-truths fail',

  'Chiron-MC': 'Where your hardest lessons become your truest voice',
  'Chiron-IC': 'Where an old private ache softens into shelter',
  'Chiron-ASC': 'Where dropping the armor disarms the whole street',
  'Chiron-DSC': 'Where candid mirrors mend an old pattern',

  'NorthNode-MC': 'Where a calling waits past what you already mastered',
  'NorthNode-IC': 'Where you claim the roots your future needs',
  'NorthNode-ASC': 'Where you meet the next version of yourself',
  'NorthNode-DSC': 'Where fateful allies bend your five-year arc',
};

const CRUCIBLE_POSTER_HOOKS: Record<string, string> = {
  'Saturn-MC': 'Earned twice, never free.',
  'Saturn-IC': 'Heavier behind closed doors than it looks on paper.',
  'Saturn-ASC': 'Every room asks you to prove you belong.',
  'Saturn-DSC': 'Love here demands receipts, not promises.',
  'Pluto-MC': 'Ambition turns all-or-nothing overnight.',
  'Pluto-IC': 'Old ghosts unpack before your suitcases do.',
  'Pluto-ASC': 'Powerful for reinvention — exhausting to blend in.',
  'Pluto-DSC': "Relationships here don't stay polite for long.",
  'Mars-MC': 'High voltage for ambition. Thin margin for rest.',
  'Mars-IC': 'Great for momentum. Brutal for rest.',
  'Mars-ASC': 'Your pulse runs ten beats faster from day one.',
  'Mars-DSC': 'Chemistry and friction share the exact same wire.',
};

const COUPLE_ECHO_HOOKS: Partial<Record<Planet, string>> = {
  Venus: 'Where both charts exhale at the same table — warmth without keeping score.',
  Jupiter: 'Where both horizons widen at once — generous timing and shared tailwind.',
  Sun: 'Where neither of you shrinks — bright energy that amplifies you both.',
  Moon: 'Where an unfamiliar street feels like home to both nervous systems fast.',
  Mercury: 'Where late dinners turn into the best plans either of you made all year.',
  Chiron: 'Where honest conversation softens old bruises into real partnership.',
  NorthNode: 'Where crossing latitudes together bends both trajectories forward.',
};

const COUPLE_SKIP_HOOKS: Partial<Record<Planet, string>> = {
  Saturn: 'Heavy Saturn meridian — built for paying dues together, not an easy escape.',
  Pluto: 'High-voltage Pluto corridor — intense mirrors, zero chill for small arguments.',
  Mars: 'Live Mars wire — electric for a 48-hour dare, chaotic for splitting rent.',
};

function getSanctuaryHook(city: CityScoreResult): string {
  const inf = city.influences[0] ?? city.closestLine;
  if (inf) {
    const key = `${inf.planet}-${inf.angle}`;
    if (SANCTUARY_POSTER_HOOKS[key]) return SANCTUARY_POSTER_HOOKS[key];
  }
  if (city.city.vibe) return city.city.vibe;
  return 'Where the sky clears so your own cadence leads';
}

function getCrucibleHook(caution: CautionCityResult): string {
  const key = `${caution.dominantLine.planet}-${caution.dominantLine.angle}`;
  return CRUCIBLE_POSTER_HOOKS[key] ?? caution.headline;
}

// ============================================================================
// Spherical Projection, Deterministic PRNG & Typography Helpers
// ============================================================================

interface OrthoResult {
  x: number;
  y: number;
  visible: boolean;
  cosC: number;
}

function projectOrtho(
  lon: number,
  lat: number,
  centerLon: number,
  centerLat: number,
  cx: number,
  cy: number,
  r: number,
): OrthoResult {
  const phi = lat * DEG2RAD;
  const phi0 = centerLat * DEG2RAD;
  const dLam = (lon - centerLon) * DEG2RAD;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const sinPhi0 = Math.sin(phi0);
  const cosPhi0 = Math.cos(phi0);
  const cosDLam = Math.cos(dLam);
  const sinDLam = Math.sin(dLam);

  const cosC = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLam;
  const x = cx + r * cosPhi * sinDLam;
  const y = cy - r * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLam);
  return { x, y, visible: cosC >= 0, cosC };
}

function seededRand(seed: number): () => number {
  let s = Math.abs(Math.floor(seed)) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function toCityCode(name: string): string {
  return name
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startPx: number,
  minPx: number,
  fontBuilder: (px: number) => string,
): number {
  let px = startPx;
  ctx.font = fontBuilder(px);
  while (ctx.measureText(text).width > maxWidth && px > minPx) {
    px -= 2;
    ctx.font = fontBuilder(px);
  }
  return px;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  let idx = 0;

  while (idx < words.length) {
    const word = words[idx];
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
      idx += 1;
    } else if (!current) {
      lines.push(word);
      idx += 1;
      if (lines.length >= maxLines) break;
    } else {
      lines.push(current);
      current = '';
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  const truncated = idx < words.length;
  if (lines.length > 0 && (truncated || ctx.measureText(lines[lines.length - 1]).width > maxWidth)) {
    let last = lines[lines.length - 1].replace(/[.,;:\-–—]+$/, '');
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

function pickCuratedTop(cities: CityScoreResult[], count = 3): CityScoreResult[] {
  const curated = cities.filter((c) => c.city.tier !== 'unfiltered');
  return (curated.length >= count ? curated : cities).slice(0, count);
}

function resolveCautionCity(
  options: PosterRenderOptions,
  excludeIds: ReadonlySet<string>,
): CautionCityResult | null {
  if (options.cautionCities && options.cautionCities.length > 0) {
    const clean = options.cautionCities.find((c) => !excludeIds.has(c.city.id));
    if (clean) return clean;
    return options.cautionCities[0];
  }
  const pool = options.topCities.map((item) => item.city);
  const computed = computeCautionCities(options.lines, pool, 3, excludeIds);
  if (computed.length > 0) return computed[0];
  return null;
}

function resolveNatalRising(options: PosterRenderOptions): ZodiacSign | null {
  if (options.natalRisingSign) return options.natalRisingSign;
  if (options.birthInput.lat === undefined || options.birthInput.lon === undefined) return null;
  try {
    return computeRelocatedChart(
      options.timezone.utcDate,
      options.birthInput.lat,
      options.birthInput.lon,
    ).ascSign;
  } catch {
    return null;
  }
}

function computeSphericalMidpoint(points: { lat: number; lon: number }[]): { lat: number; lon: number } {
  if (points.length === 0) return { lat: 24, lon: 10 };
  let x = 0;
  let y = 0;
  let z = 0;
  for (const pt of points) {
    const phi = pt.lat * DEG2RAD;
    const lam = pt.lon * DEG2RAD;
    x += Math.cos(phi) * Math.cos(lam);
    y += Math.cos(phi) * Math.sin(lam);
    z += Math.sin(phi);
  }
  const len = Math.hypot(x, y, z);
  if (len < 1e-6) return { lat: points[0].lat, lon: points[0].lon };
  const lat = Math.asin(Math.max(-1, Math.min(1, z / len))) * RAD2DEG;
  const lon = Math.atan2(y, x) * RAD2DEG;
  return { lat: Math.max(-30, Math.min(38, lat)), lon };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
  ctx.lineTo(x + rad, y + h);
  ctx.arcTo(x, y + h, x, y + h - rad, rad);
  ctx.lineTo(x, y + rad);
  ctx.arcTo(x, y, x + rad, y, rad);
  ctx.closePath();
}

// ============================================================================
// Crisp Monochrome Canvas2D Vector Glyphs (12 Zodiac Signs + 12 Bodies)
// Guarantees ZERO OS purple emoji boxes or missing-glyph tofu across platforms
// ============================================================================

function drawZodiacVectorGlyph(
  ctx: CanvasRenderingContext2D,
  sign: string,
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = r * 0.78;
  ctx.beginPath();

  switch (sign) {
    case 'Aries':
      ctx.moveTo(0, s * 0.9);
      ctx.lineTo(0, -s * 0.15);
      ctx.moveTo(0, -s * 0.15);
      ctx.bezierCurveTo(-s * 0.05, -s * 1.0, -s * 1.0, -s * 0.95, -s * 0.85, -s * 0.18);
      ctx.moveTo(0, -s * 0.15);
      ctx.bezierCurveTo(s * 0.05, -s * 1.0, s * 1.0, -s * 0.95, s * 0.85, -s * 0.18);
      break;
    case 'Taurus':
      ctx.arc(0, s * 0.25, s * 0.56, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.78, -s * 0.78);
      ctx.quadraticCurveTo(0, -s * 0.15, s * 0.78, -s * 0.78);
      break;
    case 'Gemini':
      ctx.moveTo(-s * 0.72, -s * 0.82);
      ctx.quadraticCurveTo(0, -s * 0.56, s * 0.72, -s * 0.82);
      ctx.moveTo(-s * 0.72, s * 0.82);
      ctx.quadraticCurveTo(0, s * 0.56, s * 0.72, s * 0.82);
      ctx.moveTo(-s * 0.34, -s * 0.68);
      ctx.lineTo(-s * 0.34, s * 0.68);
      ctx.moveTo(s * 0.34, -s * 0.68);
      ctx.lineTo(s * 0.34, s * 0.68);
      break;
    case 'Cancer':
      ctx.arc(-s * 0.42, -s * 0.22, s * 0.28, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.42, -s * 0.5);
      ctx.quadraticCurveTo(s * 0.28, -s * 0.86, s * 0.82, -s * 0.16);
      ctx.moveTo(s * 0.7, s * 0.22);
      ctx.arc(s * 0.42, s * 0.22, s * 0.28, 0, Math.PI * 2);
      ctx.moveTo(s * 0.42, s * 0.5);
      ctx.quadraticCurveTo(-s * 0.28, s * 0.86, -s * 0.82, s * 0.16);
      break;
    case 'Leo':
      ctx.arc(-s * 0.46, s * 0.28, s * 0.3, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.22, s * 0.08);
      ctx.bezierCurveTo(-s * 0.15, -s * 0.9, s * 0.68, -s * 0.88, s * 0.56, -s * 0.02);
      ctx.bezierCurveTo(s * 0.48, s * 0.46, s * 0.3, s * 0.82, s * 0.8, s * 0.68);
      break;
    case 'Virgo':
      ctx.moveTo(-s * 0.72, -s * 0.62);
      ctx.lineTo(-s * 0.72, s * 0.48);
      ctx.moveTo(-s * 0.72, -s * 0.25);
      ctx.quadraticCurveTo(-s * 0.36, -s * 0.82, -s * 0.2, -s * 0.2);
      ctx.lineTo(-s * 0.2, s * 0.48);
      ctx.moveTo(-s * 0.2, -s * 0.25);
      ctx.quadraticCurveTo(s * 0.16, -s * 0.82, s * 0.32, -s * 0.2);
      ctx.lineTo(s * 0.32, s * 0.55);
      ctx.quadraticCurveTo(s * 0.32, s * 0.88, s * 0.78, s * 0.72);
      ctx.moveTo(s * 0.32, -s * 0.18);
      ctx.quadraticCurveTo(s * 0.9, -s * 0.62, s * 0.74, s * 0.1);
      ctx.quadraticCurveTo(s * 0.58, s * 0.56, s * 0.02, s * 0.72);
      break;
    case 'Libra':
      ctx.moveTo(-s * 0.84, s * 0.56);
      ctx.lineTo(s * 0.84, s * 0.56);
      ctx.moveTo(-s * 0.84, s * 0.16);
      ctx.lineTo(-s * 0.38, s * 0.16);
      ctx.arc(0, s * 0.12, s * 0.38, Math.PI, 0, false);
      ctx.lineTo(s * 0.84, s * 0.16);
      break;
    case 'Scorpio':
      ctx.moveTo(-s * 0.76, -s * 0.62);
      ctx.lineTo(-s * 0.76, s * 0.48);
      ctx.moveTo(-s * 0.76, -s * 0.24);
      ctx.quadraticCurveTo(-s * 0.4, -s * 0.82, -s * 0.22, -s * 0.18);
      ctx.lineTo(-s * 0.22, s * 0.48);
      ctx.moveTo(-s * 0.22, -s * 0.24);
      ctx.quadraticCurveTo(s * 0.16, -s * 0.82, s * 0.32, -s * 0.18);
      ctx.lineTo(s * 0.32, s * 0.36);
      ctx.quadraticCurveTo(s * 0.34, s * 0.78, s * 0.82, s * 0.62);
      ctx.moveTo(s * 0.56, s * 0.36);
      ctx.lineTo(s * 0.86, s * 0.62);
      ctx.lineTo(s * 0.58, s * 0.86);
      break;
    case 'Sagittarius':
      ctx.moveTo(-s * 0.72, s * 0.72);
      ctx.lineTo(s * 0.72, -s * 0.72);
      ctx.moveTo(s * 0.18, -s * 0.72);
      ctx.lineTo(s * 0.72, -s * 0.72);
      ctx.lineTo(s * 0.72, -s * 0.18);
      ctx.moveTo(-s * 0.58, -s * 0.04);
      ctx.lineTo(s * 0.04, s * 0.58);
      break;
    case 'Capricorn':
      ctx.moveTo(-s * 0.72, -s * 0.56);
      ctx.lineTo(-s * 0.44, -s * 0.56);
      ctx.lineTo(-s * 0.44, s * 0.46);
      ctx.moveTo(-s * 0.44, -s * 0.2);
      ctx.quadraticCurveTo(-s * 0.06, -s * 0.78, s * 0.12, -s * 0.12);
      ctx.lineTo(s * 0.12, s * 0.58);
      ctx.quadraticCurveTo(s * 0.12, s * 0.88, s * 0.58, s * 0.76);
      ctx.moveTo(s * 0.54, s * 0.16);
      ctx.arc(s * 0.48, s * 0.42, s * 0.28, -Math.PI * 0.5, Math.PI * 1.5, false);
      break;
    case 'Aquarius':
      ctx.moveTo(-s * 0.82, -s * 0.18);
      ctx.lineTo(-s * 0.42, -s * 0.52);
      ctx.lineTo(0, -s * 0.18);
      ctx.lineTo(s * 0.42, -s * 0.52);
      ctx.lineTo(s * 0.82, -s * 0.18);
      ctx.moveTo(-s * 0.82, s * 0.42);
      ctx.lineTo(-s * 0.42, s * 0.08);
      ctx.lineTo(0, s * 0.42);
      ctx.lineTo(s * 0.42, s * 0.08);
      ctx.lineTo(s * 0.82, s * 0.42);
      break;
    case 'Pisces':
      ctx.moveTo(-s * 0.56, -s * 0.78);
      ctx.quadraticCurveTo(-s * 0.1, 0, -s * 0.56, s * 0.78);
      ctx.moveTo(s * 0.56, -s * 0.78);
      ctx.quadraticCurveTo(s * 0.1, 0, s * 0.56, s * 0.78);
      ctx.moveTo(-s * 0.8, 0);
      ctx.lineTo(s * 0.8, 0);
      break;
    default:
      ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPlanetVectorGlyph(
  ctx: CanvasRenderingContext2D,
  planet: Planet,
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.4, r * 0.17);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = r * 0.82;
  ctx.beginPath();

  switch (planet) {
    case 'Sun':
      ctx.arc(0, 0, s * 0.74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.5, s * 0.16), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    case 'Moon':
      ctx.arc(s * 0.12, 0, s * 0.72, Math.PI * 0.32, Math.PI * 1.68, false);
      ctx.quadraticCurveTo(-s * 0.25, 0, s * 0.12 + Math.cos(Math.PI * 0.32) * s * 0.72, Math.sin(Math.PI * 0.32) * s * 0.72);
      break;
    case 'Venus':
      ctx.arc(0, -s * 0.24, s * 0.44, 0, Math.PI * 2);
      ctx.moveTo(0, s * 0.2);
      ctx.lineTo(0, s * 0.86);
      ctx.moveTo(-s * 0.34, s * 0.56);
      ctx.lineTo(s * 0.34, s * 0.56);
      break;
    case 'Mars':
      ctx.arc(-s * 0.18, s * 0.18, s * 0.46, 0, Math.PI * 2);
      ctx.moveTo(s * 0.15, -s * 0.15);
      ctx.lineTo(s * 0.72, -s * 0.72);
      ctx.moveTo(s * 0.26, -s * 0.72);
      ctx.lineTo(s * 0.72, -s * 0.72);
      ctx.lineTo(s * 0.72, -s * 0.26);
      break;
    case 'Mercury':
      ctx.arc(0, -s * 0.1, s * 0.38, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.4, -s * 0.74);
      ctx.quadraticCurveTo(0, -s * 0.36, s * 0.4, -s * 0.74);
      ctx.moveTo(0, s * 0.28);
      ctx.lineTo(0, s * 0.86);
      ctx.moveTo(-s * 0.3, s * 0.6);
      ctx.lineTo(s * 0.3, s * 0.6);
      break;
    case 'Jupiter':
      ctx.moveTo(-s * 0.55, -s * 0.35);
      ctx.quadraticCurveTo(-s * 0.1, -s * 0.88, s * 0.15, -s * 0.35);
      ctx.quadraticCurveTo(s * 0.32, s * 0.05, -s * 0.52, s * 0.32);
      ctx.lineTo(s * 0.62, s * 0.32);
      ctx.moveTo(s * 0.28, -s * 0.45);
      ctx.lineTo(s * 0.28, s * 0.82);
      break;
    case 'Saturn':
      ctx.moveTo(-s * 0.52, -s * 0.56);
      ctx.lineTo(s * 0.05, -s * 0.56);
      ctx.moveTo(-s * 0.26, -s * 0.82);
      ctx.lineTo(-s * 0.26, s * 0.56);
      ctx.moveTo(-s * 0.26, -s * 0.08);
      ctx.quadraticCurveTo(s * 0.42, -s * 0.42, s * 0.34, s * 0.28);
      ctx.quadraticCurveTo(s * 0.28, s * 0.78, s * 0.65, s * 0.76);
      break;
    case 'Uranus':
      ctx.arc(0, s * 0.42, s * 0.32, 0, Math.PI * 2);
      ctx.moveTo(0, s * 0.1);
      ctx.lineTo(0, -s * 0.78);
      ctx.moveTo(-s * 0.52, -s * 0.78);
      ctx.lineTo(-s * 0.52, -s * 0.05);
      ctx.moveTo(s * 0.52, -s * 0.78);
      ctx.lineTo(s * 0.52, -s * 0.05);
      ctx.moveTo(-s * 0.52, -s * 0.42);
      ctx.lineTo(s * 0.52, -s * 0.42);
      break;
    case 'Neptune':
      ctx.moveTo(0, -s * 0.78);
      ctx.lineTo(0, s * 0.84);
      ctx.moveTo(-s * 0.56, -s * 0.54);
      ctx.quadraticCurveTo(-s * 0.52, s * 0.22, 0, s * 0.22);
      ctx.quadraticCurveTo(s * 0.52, s * 0.22, s * 0.56, -s * 0.54);
      ctx.moveTo(-s * 0.36, s * 0.54);
      ctx.lineTo(s * 0.36, s * 0.54);
      break;
    case 'Pluto':
      ctx.arc(0, -s * 0.48, s * 0.28, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.52, -s * 0.42);
      ctx.quadraticCurveTo(-s * 0.48, s * 0.16, 0, s * 0.16);
      ctx.quadraticCurveTo(s * 0.48, s * 0.16, s * 0.52, -s * 0.42);
      ctx.moveTo(0, s * 0.16);
      ctx.lineTo(0, s * 0.84);
      ctx.moveTo(-s * 0.36, s * 0.54);
      ctx.lineTo(s * 0.36, s * 0.54);
      break;
    case 'Chiron':
      // Chiron key glyph (⚷): bottom oval + vertical stem + K arms
      ctx.arc(0, s * 0.44, s * 0.34, 0, Math.PI * 2);
      ctx.moveTo(0, s * 0.1);
      ctx.lineTo(0, -s * 0.82);
      ctx.moveTo(0, -s * 0.34);
      ctx.lineTo(s * 0.54, -s * 0.78);
      ctx.moveTo(0, -s * 0.34);
      ctx.lineTo(s * 0.54, s * 0.06);
      break;
    case 'NorthNode':
      // Lunar North Node (☊): ascending omega arch with twin lower rings
      ctx.arc(-s * 0.54, s * 0.46, s * 0.24, 0, Math.PI * 2);
      ctx.moveTo(s * 0.78, s * 0.46);
      ctx.arc(s * 0.54, s * 0.46, s * 0.24, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.46, s * 0.22);
      ctx.bezierCurveTo(-s * 0.82, -s * 0.84, s * 0.82, -s * 0.84, s * 0.46, s * 0.22);
      break;
    default:
      ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// Decorative Cartographic Ornaments
// ============================================================================

function drawCornerTicks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  const corners: [number, number, number, number][] = [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * len, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * len);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

function drawAstrolabeEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  stroke: string,
  accent: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -r * 1.28);
  ctx.lineTo(0, r * 1.28);
  ctx.moveTo(-r * 1.28, 0);
  ctx.lineTo(r * 1.28, 0);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r * 0.16), 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();
}

function drawIntertwinedRingsEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  colorA: string,
  colorB: string,
) {
  ctx.save();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = colorA;
  ctx.beginPath();
  ctx.arc(cx - r * 0.48, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = colorB;
  ctx.beginPath();
  ctx.arc(cx + r * 0.48, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  drawCompassStar(ctx, cx, cy, r * 0.42, '#F5EFE3', colorA);
  ctx.restore();
}

function drawCompassStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.3;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

function traceOrthoRing(
  ctx: CanvasRenderingContext2D,
  ring: number[][],
  centerLon: number,
  centerLat: number,
  cx: number,
  cy: number,
  r: number,
) {
  if (ring.length < 3) return;
  let anyVisible = false;
  const pts: OrthoResult[] = [];
  for (let i = 0; i < ring.length; i++) {
    const p = projectOrtho(ring[i][0], ring[i][1], centerLon, centerLat, cx, cy, r);
    if (p.visible) anyVisible = true;
    pts.push(p);
  }
  if (!anyVisible) return;

  for (let i = 0; i < pts.length; i++) {
    let { x, y } = pts[i];
    if (!pts[i].visible) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      x = cx + (dx / dist) * (r + 1.5);
      y = cy + (dy / dist) * (r + 1.5);
    }
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

interface GlobeMarker {
  city: { name: string; lat: number; lon: number };
  badge?: string;
  isOrigin?: boolean;
  isCrucible?: boolean;
  accentColor?: string;
}

interface GlobeArc {
  segments: LngLat[][];
  color: string;
  dashed?: boolean;
  width?: number;
}

interface OrthoGlobeConfig {
  cx: number;
  cy: number;
  r: number;
  centerLon: number;
  centerLat: number;
  assets: PosterGeoAssets;
  options: PosterRenderOptions;
  solarTerminator?: SolarTerminatorResult | null;
  markers?: GlobeMarker[];
  arcs?: GlobeArc[];
  isParchment?: boolean;
  dualColors?: { primary: string; secondary: string };
  secondaryLines?: PlanetaryLine[];
  showCrosshairAtCenter?: boolean;
  showAngleLines?: boolean;
  lineAlphaScale?: number;
}

function drawOrthoGlobe(ctx: CanvasRenderingContext2D, cfg: OrthoGlobeConfig) {
  const {
    cx,
    cy,
    r,
    centerLon,
    centerLat,
    assets,
    options,
    solarTerminator = null,
    markers = [],
    arcs = [],
    isParchment = false,
    dualColors,
    secondaryLines,
    showCrosshairAtCenter = false,
    showAngleLines = true,
    lineAlphaScale = 1,
  } = cfg;

  const brassColor = isParchment ? '#7A5822' : '#E0BE78';

  // Outer atmospheric halo
  if (!isParchment) {
    const halo = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * 1.24);
    halo.addColorStop(0, 'rgba(92, 134, 198, 0.22)');
    halo.addColorStop(0.38, 'rgba(224, 190, 120, 0.14)');
    halo.addColorStop(1, 'rgba(5, 9, 20, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer brass armillary bezel ring + degree ticks
  ctx.save();
  ctx.strokeStyle = isParchment ? 'rgba(122, 88, 34, 0.36)' : 'rgba(224, 190, 120, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 17, 0, Math.PI * 2);
  ctx.stroke();

  for (let deg = 0; deg < 360; deg += 5) {
    const a = deg * DEG2RAD;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const rIn = r + (isMajor ? 5 : isMid ? 8 : 11);
    const rOut = r + 17;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.strokeStyle = isMajor
      ? isParchment
        ? 'rgba(122, 88, 34, 0.56)'
        : 'rgba(224, 190, 120, 0.56)'
      : isParchment
        ? 'rgba(122, 88, 34, 0.18)'
        : 'rgba(224, 190, 120, 0.18)';
    ctx.lineWidth = isMajor ? 1.25 : 0.75;
    ctx.stroke();
  }
  ctx.restore();

  // Clip strictly inside sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Ocean gradient
  if (isParchment) {
    const ocean = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r * 1.05);
    ocean.addColorStop(0, '#EFE6D7');
    ocean.addColorStop(0.65, '#E4D8C5');
    ocean.addColorStop(1, '#D5C5AE');
    ctx.fillStyle = ocean;
  } else {
    const ocean = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.1, cx, cy, r * 1.04);
    ocean.addColorStop(0, '#13213D');
    ocean.addColorStop(0.58, '#091122');
    ocean.addColorStop(1, '#040812');
    ctx.fillStyle = ocean;
  }
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Spherical 20° graticule
  ctx.strokeStyle = isParchment ? 'rgba(122, 88, 34, 0.14)' : 'rgba(224, 190, 120, 0.1)';
  ctx.lineWidth = 0.7;
  for (let lon = -180; lon < 180; lon += 20) {
    ctx.beginPath();
    let drawing = false;
    for (let lat = -84; lat <= 84; lat += 5) {
      const p = projectOrtho(lon, lat, centerLon, centerLat, cx, cy, r);
      if (p.visible) {
        if (!drawing) {
          ctx.moveTo(p.x, p.y);
          drawing = true;
        } else ctx.lineTo(p.x, p.y);
      } else drawing = false;
    }
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 20) {
    ctx.beginPath();
    let drawing = false;
    for (let lon = -180; lon <= 180; lon += 5) {
      const p = projectOrtho(lon, lat, centerLon, centerLat, cx, cy, r);
      if (p.visible) {
        if (!drawing) {
          ctx.moveTo(p.x, p.y);
          drawing = true;
        } else ctx.lineTo(p.x, p.y);
      } else drawing = false;
    }
    ctx.strokeStyle =
      lat === 0
        ? isParchment
          ? 'rgba(122, 88, 34, 0.3)'
          : 'rgba(224, 190, 120, 0.24)'
        : isParchment
          ? 'rgba(122, 88, 34, 0.12)'
          : 'rgba(224, 190, 120, 0.09)';
    ctx.lineWidth = lat === 0 ? 1.0 : 0.65;
    ctx.stroke();
  }

  // Land polygons from dynamically imported Natural Earth data
  ctx.beginPath();
  for (const feature of assets.worldLand.features) {
    const geom = feature.geometry;
    if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) {
        traceOrthoRing(ctx, ring, centerLon, centerLat, cx, cy, r);
      }
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        for (const ring of poly) {
          traceOrthoRing(ctx, ring, centerLon, centerLat, cx, cy, r);
        }
      }
    }
  }
  ctx.fillStyle = isParchment ? '#D6C6AE' : '#15223B';
  ctx.fill();
  ctx.strokeStyle = isParchment ? 'rgba(115, 91, 64, 0.72)' : 'rgba(224, 190, 120, 0.42)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Offline night-city light stippling (dark editions)
  if (!isParchment && assets.nightLights.length > 0) {
    const subLatRad = (solarTerminator?.subsolarLat ?? 0) * DEG2RAD;
    const subLon = solarTerminator?.subsolarLon ?? 0;
    for (let i = 0; i < assets.nightLights.length; i++) {
      const [lon, lat, intensity] = assets.nightLights[i];
      const p = projectOrtho(lon, lat, centerLon, centerLat, cx, cy, r);
      if (!p.visible || p.cosC < 0.05) continue;
      const dotSun =
        Math.sin(lat * DEG2RAD) * Math.sin(subLatRad) +
        Math.cos(lat * DEG2RAD) * Math.cos(subLatRad) * Math.cos((lon - subLon) * DEG2RAD);
      const nightBoost = solarTerminator ? (dotSun < 0.05 ? 1.2 : 0.45) : 0.85;
      const alpha = Math.min(0.84, (0.18 + intensity * 0.6) * nightBoost * Math.min(1, p.cosC * 1.4));
      const dotR = 0.8 + intensity * 1.35;
      ctx.fillStyle = `rgba(244, 211, 142, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Birth-moment twilight crescent shadow (dark editions)
  if (!isParchment && solarTerminator) {
    const sunVecLat = solarTerminator.subsolarLat * DEG2RAD;
    const sunVecLon = solarTerminator.subsolarLon;
    const step = 4;
    ctx.save();
    const imgW = Math.ceil((r * 2) / step);
    const cosPhi0 = Math.cos(centerLat * DEG2RAD);
    const sinPhi0 = Math.sin(centerLat * DEG2RAD);
    for (let gx = 0; gx < imgW; gx++) {
      const x = cx - r + gx * step;
      const nx = (x - cx) / r;
      for (let gy = 0; gy < imgW; gy++) {
        const y = cy - r + gy * step;
        const ny = (cy - y) / r;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1.0) continue;
        const nz = Math.sqrt(1 - r2);
        const latRad = Math.asin(Math.max(-1, Math.min(1, nz * sinPhi0 + ny * cosPhi0)));
        const lon = centerLon + Math.atan2(nx, nz * cosPhi0 - ny * sinPhi0) * RAD2DEG;
        const dotSun =
          Math.sin(latRad) * Math.sin(sunVecLat) +
          Math.cos(latRad) * Math.cos(sunVecLat) * Math.cos((lon - sunVecLon) * DEG2RAD);
        if (dotSun < 0.08) {
          const depth = Math.max(0, Math.min(1, (0.08 - dotSun) / 0.34));
          ctx.fillStyle = `rgba(3, 6, 14, ${(depth * 0.4).toFixed(3)})`;
          ctx.fillRect(x, y, step + 0.5, step + 0.5);
        }
      }
    }
    ctx.restore();

    for (const seg of solarTerminator.terminatorLine) {
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < seg.length; i++) {
        const p = projectOrtho(seg[i][0], seg[i][1], centerLon, centerLat, cx, cy, r);
        if (p.visible) {
          if (!drawing) {
            ctx.moveTo(p.x, p.y);
            drawing = true;
          } else ctx.lineTo(p.x, p.y);
        } else drawing = false;
      }
      ctx.strokeStyle = 'rgba(244, 211, 142, 0.38)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Silk planetary arcs (48 bodies or active lens)
  const drawPlanetaryLines = (
    lines: PlanetaryLine[],
    overrideColor?: string,
    isSecondary = false,
  ) => {
    for (const line of lines) {
      if (
        !options.useAllLines &&
        (!options.visiblePlanets.has(line.planet) || !options.visibleAngles.has(line.angle))
      ) {
        continue;
      }
      const color = overrideColor ?? getPlanetColor(line.planet, isParchment);
      const style = ANGLE_STYLES[line.angle];
      const dash = isSecondary
        ? [5, 5]
        : style.dashArray
          ? style.dashArray.map((n) => n * 2.0)
          : [];

      for (const seg of line.segments) {
        if (seg.length < 2) continue;
        if (!isParchment) {
          ctx.save();
          ctx.beginPath();
          let drawing = false;
          for (let i = 0; i < seg.length; i++) {
            const p = projectOrtho(seg[i][0], seg[i][1], centerLon, centerLat, cx, cy, r);
            if (p.visible) {
              if (!drawing) {
                ctx.moveTo(p.x, p.y);
                drawing = true;
              } else ctx.lineTo(p.x, p.y);
            } else drawing = false;
          }
          ctx.strokeStyle = color;
          ctx.globalAlpha = (isSecondary ? 0.16 : 0.2) * lineAlphaScale;
          ctx.lineWidth = 5.4 * style.widthScale;
          ctx.setLineDash([]);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.beginPath();
        let drawing = false;
        for (let i = 0; i < seg.length; i++) {
          const p = projectOrtho(seg[i][0], seg[i][1], centerLon, centerLat, cx, cy, r);
          if (p.visible) {
            if (!drawing) {
              ctx.moveTo(p.x, p.y);
              drawing = true;
            } else ctx.lineTo(p.x, p.y);
          } else drawing = false;
        }
        ctx.strokeStyle = color;
        ctx.globalAlpha = (isSecondary ? 0.72 : 0.92) * lineAlphaScale;
        ctx.lineWidth = (isSecondary ? 1.45 : 1.75) * style.widthScale;
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  if (showAngleLines) {
    if (secondaryLines && secondaryLines.length > 0) {
      drawPlanetaryLines(secondaryLines, dualColors?.secondary ?? '#E091A3', true);
    }
    drawPlanetaryLines(options.lines, dualColors?.primary, false);
  }

  // Elevated Great-Circle Journey / Dual Convergence Arcs
  for (const arc of arcs) {
    for (const seg of arc.segments) {
      if (seg.length < 2) continue;
      // Soft luminous glow underneath arc
      ctx.save();
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < seg.length; i++) {
        const p = projectOrtho(seg[i][0], seg[i][1], centerLon, centerLat, cx, cy, r);
        if (p.visible) {
          if (!drawing) {
            ctx.moveTo(p.x, p.y);
            drawing = true;
          } else ctx.lineTo(p.x, p.y);
        } else drawing = false;
      }
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = isParchment ? 0.26 : 0.34;
      ctx.lineWidth = (arc.width ?? 2.6) * 2.8;
      ctx.stroke();

      // Crisp arc filament
      ctx.globalAlpha = 0.96;
      ctx.lineWidth = arc.width ?? 2.5;
      ctx.setLineDash(arc.dashed ? [7, 5] : []);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Destination crosshair reticle (Edition II)
  if (showCrosshairAtCenter) {
    ctx.save();
    ctx.strokeStyle = brassColor;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
    ctx.fillStyle = isParchment ? '#1F1913' : '#F5EFE4';
    ctx.fill();
    ctx.strokeStyle = brassColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  // Inner spherical depth limb
  const limb = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r);
  limb.addColorStop(0, 'rgba(5, 9, 20, 0)');
  limb.addColorStop(0.84, isParchment ? 'rgba(90, 70, 44, 0.14)' : 'rgba(5, 9, 20, 0.22)');
  limb.addColorStop(1, isParchment ? 'rgba(90, 70, 44, 0.28)' : 'rgba(130, 175, 230, 0.26)');
  ctx.fillStyle = limb;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  ctx.restore();

  // Outer brass sphere rim
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = isParchment ? 'rgba(122, 88, 34, 0.68)' : 'rgba(224, 190, 120, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Plot visible city markers with collision-aware editorial pill labels
  const boxes: { x: number; y: number; w: number; h: number }[] = [];
  for (const m of markers) {
    const p = projectOrtho(m.city.lon, m.city.lat, centerLon, centerLat, cx, cy, r);
    if (!p.visible || p.cosC < 0.08) continue;

    if (m.isOrigin) {
      drawCompassStar(ctx, p.x, p.y, 9.5, isParchment ? '#FAF5EB' : '#F5EFE4', m.accentColor ?? brassColor);
      continue;
    }

    const pinColor = m.isCrucible
      ? '#E28876'
      : m.accentColor ?? (isParchment ? '#8C3526' : '#E0BE78');

    ctx.save();
    if (m.isCrucible) {
      // Diamond crucible marker
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(24, 10, 14, 0.94)';
      ctx.fillRect(-6.5, -6.5, 13, 13);
      ctx.strokeStyle = pinColor;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-6.5, -6.5, 13, 13);
      ctx.restore();
      ctx.save();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = isParchment ? 'rgba(247, 241, 232, 0.94)' : 'rgba(6, 11, 21, 0.92)';
      ctx.fill();
      ctx.strokeStyle = pinColor;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = isParchment ? pinColor : '#F5EFE4';
      ctx.fill();
    }

    const label = m.badge ? `${m.badge} ${m.city.name}` : m.city.name;
    ctx.font = '600 14px "Hanken Grotesk", system-ui, sans-serif';
    const bw = ctx.measureText(label).width + 16;
    const bh = 23;
    let lx = p.x + 13;
    let ly = p.y - 11;
    if (lx + bw > cx + r + 42) lx = p.x - 13 - bw;

    const overlaps = (x: number, y: number) =>
      boxes.some(
        (b) => x < b.x + b.w + 4 && x + bw + 4 > b.x && y < b.y + b.h + 4 && y + bh + 4 > b.y,
      );
    if (overlaps(lx, ly)) {
      const tries: [number, number][] = [
        [lx, p.y + 15],
        [lx, p.y - 36],
        [p.x - 13 - bw, p.y - 11],
        [p.x - 13 - bw, p.y + 15],
      ];
      for (const [tx, ty] of tries) {
        if (!overlaps(tx, ty)) {
          lx = tx;
          ly = ty;
          break;
        }
      }
    }
    boxes.push({ x: lx, y: ly, w: bw, h: bh });

    ctx.fillStyle = isParchment
      ? 'rgba(247, 241, 232, 0.95)'
      : m.isCrucible
        ? 'rgba(28, 12, 18, 0.94)'
        : 'rgba(6, 11, 21, 0.92)';
    ctx.fillRect(lx, ly, bw, bh);
    ctx.strokeStyle = m.isCrucible
      ? 'rgba(226, 136, 118, 0.72)'
      : isParchment
        ? 'rgba(122, 88, 34, 0.56)'
        : 'rgba(224, 190, 120, 0.56)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx, ly, bw, bh);

    ctx.textAlign = 'left';
    ctx.fillStyle = isParchment ? '#1F1913' : m.isCrucible ? '#F8DDD5' : '#F5EFE4';
    ctx.fillText(label, lx + 8, ly + 16);
    ctx.restore();
  }
}

function drawAngleLegendStrip(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y: number,
  width: number,
  lineColor: string,
  textColor: string,
) {
  const items: { label: string; dash: number[] }[] = [
    { label: 'MC Meridian', dash: [] },
    { label: 'IC Roots', dash: [3, 4] },
    { label: 'ASC Rising', dash: [10, 5] },
    { label: 'DSC Setting', dash: [12, 4, 3, 4] },
  ];
  const step = width / items.length;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = '500 14px "Hanken Grotesk", system-ui, sans-serif';
  items.forEach((item, idx) => {
    const ix = x0 + idx * step + 10;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ix, y - 4);
    ctx.lineTo(ix + 24, y - 4);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.8;
    ctx.setLineDash(item.dash);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = textColor;
    ctx.fillText(item.label, ix + 32, y);
  });
  ctx.restore();
}

function buildPrivacyTelemetry(options: PosterRenderOptions, editionTag?: string): string {
  // Hard zero-PII enforcement: NEVER print birth date, birth time, timezone, birthplace, or GMST.
  return buildPublicCardTelemetry(
    options.useAllLines,
    options.visiblePlanets.size,
    editionTag,
  );
}

function drawBrandReturnFooter(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  palette: {
    accent: string;
    ink: string;
    muted: string;
    rule: string;
  },
  subline = 'Free 3D Astrocartography  ·  48 Planetary Lines  ·  Zero-PII Share Card',
) {
  const ruleY = H - 122;
  ctx.save();
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(76, ruleY);
  ctx.lineTo(W - 76, ruleY);
  ctx.stroke();

  const brandText = PUBLIC_BRAND_DOMAIN;
  ctx.font = '600 22px "Bodoni Moda", Georgia, serif';
  const brandW = ctx.measureText(brandText).width;
  const brandY = H - 86;

  // Flanking subtle engraved brass astrolabe dots
  drawAstrolabeEmblem(ctx, W / 2 - brandW / 2 - 24, brandY - 7, 7, palette.muted, palette.accent);
  drawAstrolabeEmblem(ctx, W / 2 + brandW / 2 + 24, brandY - 7, 7, palette.muted, palette.accent);

  ctx.textAlign = 'center';
  ctx.fillStyle = palette.accent;
  ctx.fillText(brandText, W / 2, brandY);

  ctx.fillStyle = palette.muted;
  ctx.font = '400 13.5px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText(subline, W / 2, H - 58);
  ctx.restore();
}

function drawCorePlanetaryHighlightsStrip(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  totalW: number,
  highlights: readonly CorePlanetaryHighlight[],
) {
  if (highlights.length === 0) return;

  const headerY = y0;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#E0BE78';
  ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('CORE PLANETARY LINES', x0, headerY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#9BA9C2';
  ctx.font = '400 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('SIGNATURE HIGHLIGHTS', x0 + totalW, headerY);

  ctx.strokeStyle = 'rgba(224, 190, 120, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, headerY + 12);
  ctx.lineTo(x0 + totalW, headerY + 12);
  ctx.stroke();

  const gap = 14;
  const count = Math.min(3, highlights.length);
  const cardW = (totalW - gap * (count - 1)) / count;
  const cardY = headerY + 24;
  const cardH = 114;

  highlights.slice(0, count).forEach((hl, idx) => {
    const cx = x0 + idx * (cardW + gap);
    const pColor = getPlanetColor(hl.planet, false);

    ctx.save();
    drawRoundedRectPath(ctx, cx, cardY, cardW, cardH, 6);
    const grad = ctx.createLinearGradient(cx, cardY, cx, cardY + cardH);
    grad.addColorStop(0, 'rgba(17, 27, 49, 0.94)');
    grad.addColorStop(1, 'rgba(9, 15, 30, 0.96)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 190, 120, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Mineral pigment top accent filament
    ctx.fillStyle = pColor;
    ctx.fillRect(cx + 16, cardY, cardW - 32, 2.5);

    // Planet vector emblem + Line label (e.g. Sun MC, Venus ASC, Jupiter DSC)
    drawPlanetVectorGlyph(ctx, hl.planet, cx + 28, cardY + 34, 10.5, pColor);
    ctx.textAlign = 'left';
    fitFontSize(
      ctx,
      hl.lineLabel.toUpperCase(),
      cardW - 58,
      16.5,
      13,
      (px) => `600 ${px}px "Azeret Mono", ui-monospace, monospace`,
    );
    ctx.fillStyle = pColor;
    ctx.fillText(hl.lineLabel.toUpperCase(), cx + 48, cardY + 40);

    // Concise public theme line
    ctx.fillStyle = '#F5EFE4';
    ctx.font = 'italic 20px "EB Garamond", Georgia, serif';
    const themeLine = wrapTextLines(ctx, hl.theme, cardW - 32, 1)[0] ?? hl.theme;
    ctx.fillText(themeLine, cx + 18, cardY + 70);

    // Highlighted public destination city + orb distance
    const cityTag =
      hl.distanceKm > 0 ? `${hl.cityName}  ·  ${hl.distanceKm} km` : hl.cityName;
    ctx.fillStyle = '#9BA9C2';
    ctx.font = '500 13px "Hanken Grotesk", system-ui, sans-serif';
    const fittedCity = wrapTextLines(ctx, cityTag, cardW - 32, 1)[0] ?? cityTag;
    ctx.fillText(fittedCity, cx + 18, cardY + 98);
    ctx.restore();
  });
}

function drawStarfieldTop(ctx: CanvasRenderingContext2D, W: number, maxY: number, seed: number) {
  const rand = seededRand(seed);
  for (let i = 0; i < 210; i++) {
    const sx = rand() * W;
    const sy = rand() * maxY;
    const sr = 0.45 + Math.pow(rand(), 2.8) * 1.7;
    const fadeStart = maxY * 0.78;
    const fade = sy > fadeStart ? Math.max(0, (maxY - sy) / (maxY - fadeStart)) : 1;
    const alpha = (0.14 + rand() * 0.56) * fade;
    if (alpha < 0.03) continue;
    ctx.fillStyle =
      i % 8 === 0
        ? `rgba(224, 190, 120, ${alpha.toFixed(2)})`
        : `rgba(238, 242, 250, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ============================================================================
// EDITION I — 'nocturne': 3 Sanctuaries + 1 Crucible ("Where My Stars Come Alive")
// ============================================================================

function renderSanctuariesCrucibleEdition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  options: PosterRenderOptions,
  assets: PosterGeoAssets,
) {
  const curatedTop = pickCuratedTop(options.topCities, 3);
  const topIds = new Set(curatedTop.map((c) => c.city.id));
  const crucible = resolveCautionCity(options, topIds);
  const coreHighlights = extractCorePlanetaryHighlights(
    options.topCities,
    options.lines,
    options.visiblePlanets,
    options.useAllLines,
    3,
  );

  // 1. Midnight Obsidian Backdrop
  const bg = ctx.createRadialGradient(W / 2, 490, 100, W / 2, 580, 1260);
  bg.addColorStop(0, '#0F1B33');
  bg.addColorStop(0.42, '#060B17');
  bg.addColorStop(1, '#04070F');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawStarfieldTop(ctx, W, 780, 19891213 + curatedTop.reduce((acc, c) => acc + c.overallScore, 0));

  // Calm obsidian reading plate under ledger
  const ledgerVeil = ctx.createLinearGradient(0, 710, 0, 820);
  ledgerVeil.addColorStop(0, 'rgba(5, 9, 20, 0)');
  ledgerVeil.addColorStop(1, 'rgba(5, 9, 20, 0.96)');
  ctx.fillStyle = ledgerVeil;
  ctx.fillRect(42, 710, W - 84, H - 752);

  // Engraved Champagne Brass double frame
  ctx.strokeStyle = 'rgba(224, 190, 120, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(32, 32, W - 64, H - 64);
  ctx.strokeStyle = 'rgba(224, 190, 120, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  drawCornerTicks(ctx, 32, 32, W - 64, H - 64, 16, '#E0BE78');

  // 2. Editorial Luxury Masthead (Zero-PII guaranteed)
  drawAstrolabeEmblem(ctx, W / 2, 74, 11, 'rgba(245, 239, 228, 0.55)', '#E0BE78');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#E0BE78';
  ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('MAPYOURSTARS   ·   CELESTIAL SKY SHARE CARD', W / 2, 112);

  const headline = 'WHERE MY STARS COME ALIVE';
  fitFontSize(
    ctx,
    headline,
    W - 144,
    50,
    36,
    (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
  );
  ctx.fillStyle = '#F5EFE4';
  ctx.fillText(headline, W / 2, 170);

  const customSub = sanitizePublicCardInscription(
    options.title,
    options.birthInput,
    DEFAULT_SOLO_CARD_INSCRIPTION,
    options.partnerInput,
  );
  ctx.fillStyle = '#C3CDE0';
  ctx.font = 'italic 22px "EB Garamond", Georgia, serif';
  ctx.fillText(customSub, W / 2, 204);

  ctx.fillStyle = 'rgba(224, 190, 120, 0.84)';
  ctx.font = '400 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(buildPrivacyTelemetry(options), W / 2, 230);

  // 3. Engraved Dark Globe Vignette (Centered on public top destinations — ZERO birthplace pin)
  const focusPts = curatedTop.map((c) => ({ lat: c.city.lat, lon: c.city.lon }));
  const center =
    curatedTop[0]
      ? {
          lon: curatedTop[0].city.lon,
          lat: Math.max(-26, Math.min(34, curatedTop[0].city.lat * 0.65)),
        }
      : computeSphericalMidpoint(focusPts);

  let solarTerminator = options.solarTerminator ?? null;
  if (!solarTerminator) {
    try {
      solarTerminator = computeSolarTerminator(options.timezone.utcDate);
    } catch {
      solarTerminator = null;
    }
  }

  const markers: GlobeMarker[] = [];
  curatedTop.forEach((c, i) => {
    markers.push({
      city: c.city,
      badge: `0${i + 1}`,
      accentColor: '#E0BE78',
    });
  });
  if (crucible) {
    markers.push({
      city: crucible.city,
      badge: '×',
      isCrucible: true,
      accentColor: '#E28876',
    });
  }

  drawOrthoGlobe(ctx, {
    cx: W / 2,
    cy: 466,
    r: 194,
    centerLon: center.lon,
    centerLat: center.lat,
    assets,
    options,
    solarTerminator,
    markers,
  });

  drawAngleLegendStrip(ctx, 76, 706, W - 152, '#E0BE78', '#9BA9C2');

  // 4. Core Planetary Line Highlights Strip (Sun / Venus / Jupiter & strongest active lines)
  drawCorePlanetaryHighlightsStrip(ctx, 76, 746, W - 152, coreHighlights);

  // 5. Top 3 Recommended City Cards
  ctx.textAlign = 'left';
  ctx.fillStyle = '#E0BE78';
  ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('TOP RECOMMENDED CITIES', 76, 926);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#9BA9C2';
  ctx.font = '400 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('RESONANCE INDEX', W - 76, 926);

  ctx.strokeStyle = 'rgba(224, 190, 120, 0.38)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(76, 938);
  ctx.lineTo(W - 76, 938);
  ctx.stroke();

  let rowY = 954;
  const cardH = 158;
  const cardGap = 14;
  const cityCardW = W - 152;

  curatedTop.forEach((item, idx) => {
    const inf = item.influences[0] ?? item.closestLine;
    const pColor = inf ? getPlanetColor(inf.planet, false) : '#E0BE78';
    const lineTag = inf
      ? `${getPlanetLabel(inf.planet).toUpperCase()} ${inf.angle}  ·  ${Math.round(inf.distanceKm)} KM`
      : 'OPEN HORIZON  ·  NEUTRAL SKY';
    const hook = `“${getSanctuaryHook(item)}”`;

    // Inset astronomical folio card plate
    ctx.save();
    drawRoundedRectPath(ctx, 76, rowY, cityCardW, cardH, 6);
    const plateGrad = ctx.createLinearGradient(76, rowY, 76 + cityCardW, rowY + cardH);
    plateGrad.addColorStop(0, idx === 0 ? 'rgba(20, 31, 56, 0.94)' : 'rgba(12, 20, 38, 0.92)');
    plateGrad.addColorStop(1, 'rgba(7, 13, 26, 0.95)');
    ctx.fillStyle = plateGrad;
    ctx.fill();
    ctx.strokeStyle =
      idx === 0 ? 'rgba(224, 190, 120, 0.44)' : 'rgba(224, 190, 120, 0.22)';
    ctx.lineWidth = idx === 0 ? 1.3 : 1;
    ctx.stroke();

    // Left mineral accent rule keyed to dominant planet
    ctx.fillStyle = pColor;
    ctx.fillRect(76, rowY + 14, 3.5, cardH - 28);
    ctx.restore();

    // Rank number
    ctx.textAlign = 'left';
    ctx.fillStyle = '#E0BE78';
    ctx.font = '600 18px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(`0${idx + 1}`, 98, rowY + 40);

    // City Name
    const cityUpper = item.city.name.toUpperCase();
    fitFontSize(
      ctx,
      cityUpper,
      cityCardW - 220,
      34,
      24,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.fillStyle = '#F5EFE4';
    ctx.fillText(cityUpper, 144, rowY + 42);

    // Country & Region (ZERO raw lat/lon coordinates)
    ctx.fillStyle = '#9BA9C2';
    ctx.font = '400 13px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(
      formatPublicCityRegion(item.city.country, item.city.region),
      144,
      rowY + 66,
    );

    // Planet vector glyph + exact line badge
    if (inf) {
      drawPlanetVectorGlyph(ctx, inf.planet, 152, rowY + 93, 8.5, pColor);
      ctx.fillStyle = pColor;
      ctx.font = '600 14px "Azeret Mono", ui-monospace, monospace';
      ctx.fillText(lineTag, 169, rowY + 98);
    } else {
      ctx.fillStyle = '#E0BE78';
      ctx.font = '600 14px "Azeret Mono", ui-monospace, monospace';
      ctx.fillText(lineTag, 144, rowY + 98);
    }

    // Score Stamp Medallion (right)
    const scx = 76 + cityCardW - 56;
    const scy = rowY + 56;
    ctx.beginPath();
    ctx.arc(scx, scy, 32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 18, 35, 0.94)';
    ctx.fill();
    ctx.strokeStyle = '#E0BE78';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(scx, scy, 26, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(224, 190, 120, 0.34)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F5EFE4';
    ctx.font = '600 26px "Bodoni Moda", Georgia, serif';
    ctx.fillText(String(item.overallScore), scx, scy + 6);
    ctx.fillStyle = '#9BA9C2';
    ctx.font = '500 9px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('MATCH', scx, scy + 19);

    // Goosebumps one-liner quote
    ctx.textAlign = 'left';
    ctx.fillStyle = '#EAE2D3';
    ctx.font = 'italic 21px "EB Garamond", Georgia, serif';
    const hookLines = wrapTextLines(ctx, hook, cityCardW - 168, 2);
    hookLines.forEach((ln, li) => {
      ctx.fillText(ln, 144, rowY + 128 + li * 22);
    });

    rowY += cardH + cardGap;
  });

  // 6. Honest CRUCIBLE City Callout (Zero-PII: public city & country only)
  const cardX = 76;
  const cardY = 1480;
  const cardW = W - 152;
  const crucH = 278;

  ctx.save();
  drawRoundedRectPath(ctx, cardX, cardY, cardW, crucH, 6);
  const crucGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + crucH);
  crucGrad.addColorStop(0, '#190D14');
  crucGrad.addColorStop(1, '#0F0911');
  ctx.fillStyle = crucGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 136, 118, 0.58)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Left vertical terracotta accent bar
  ctx.fillStyle = '#E28876';
  ctx.fillRect(cardX, cardY + 18, 4, crucH - 36);
  ctx.restore();

  if (crucible) {
    const cPlanet = crucible.dominantLine.planet;
    const cAngle = crucible.dominantLine.angle;
    const cKm = Math.round(crucible.dominantLine.distanceKm);
    const cColor = getPlanetColor(cPlanet, false);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#E28876';
    ctx.font = '600 13px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('CRUCIBLE ZONE   ·   THE HONEST WARNING', cardX + 26, cardY + 36);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#F0C7BE';
    ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(
      `${getPlanetLabel(cPlanet).toUpperCase()} ${cAngle}  ·  ${cKm} KM`,
      cardX + cardW - 26,
      cardY + 36,
    );

    ctx.strokeStyle = 'rgba(226, 136, 118, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cardX + 26, cardY + 50);
    ctx.lineTo(cardX + cardW - 26, cardY + 50);
    ctx.stroke();

    // Planet vector emblem + CRUCIBLE: CITY
    drawPlanetVectorGlyph(ctx, cPlanet, cardX + 42, cardY + 90, 12, cColor);
    const crucTitle = `CRUCIBLE: ${crucible.city.name.toUpperCase()}`;
    fitFontSize(
      ctx,
      crucTitle,
      cardW - 140,
      36,
      24,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F8EFE8';
    ctx.fillText(crucTitle, cardX + 64, cardY + 100);

    ctx.fillStyle = '#C9A8A1';
    ctx.font = '400 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(
      `${formatPublicCityRegion(crucible.city.country, crucible.city.region)}   ·   FRICTION ${crucible.frictionScore}`,
      cardX + 64,
      cardY + 126,
    );

    // Honest Goosebumps Crucible Hook
    const crucQuote = `“${getCrucibleHook(crucible)}”`;
    ctx.fillStyle = '#FCEAE4';
    ctx.font = 'italic 25px "EB Garamond", Georgia, serif';
    const qLines = wrapTextLines(ctx, crucQuote, cardW - 56, 2);
    qLines.forEach((ln, i) => {
      ctx.fillText(ln, cardX + 26, cardY + 170 + i * 29);
    });

    // Grounded agency note
    const noteY = cardY + 170 + qLines.length * 29 + 10;
    ctx.fillStyle = '#BBA5A1';
    ctx.font = '400 15px "Hanken Grotesk", system-ui, sans-serif';
    const nLines = wrapTextLines(ctx, crucible.cautionNote, cardW - 56, 2);
    nLines.forEach((ln, i) => {
      if (noteY + i * 20 < cardY + crucH - 12) {
        ctx.fillText(ln, cardX + 26, noteY + i * 20);
      }
    });
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#E28876';
    ctx.font = '600 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('CRUCIBLE ZONE   ·   CLEAR MERIDIAN', cardX + 26, cardY + 42);
    ctx.fillStyle = '#F5EFE4';
    ctx.font = '600 32px "Bodoni Moda", Georgia, serif';
    ctx.fillText('NO HARD CRUCIBLE IN TOP RANGE', cardX + 26, cardY + 106);
    ctx.fillStyle = '#C9A8A1';
    ctx.font = 'italic 23px "EB Garamond", Georgia, serif';
    ctx.fillText(
      '“Your primary hubs sit outside harsh Saturn, Pluto, and Mars crosshairs.”',
      cardX + 26,
      cardY + 160,
    );
  }

  // 7. Restrained Brand Return Watermark Colophon
  drawBrandReturnFooter(ctx, W, H, {
    accent: '#E0BE78',
    ink: '#F5EFE4',
    muted: 'rgba(155, 169, 194, 0.82)',
    rule: 'rgba(224, 190, 120, 0.24)',
  });
}

// ============================================================================
// EDITION II — 'boarding': Relocated Alter-Ego Pass (Flighty-Grade First Class)
// ============================================================================

function renderAlterEgoBoardingPassEdition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  options: PosterRenderOptions,
  assets: PosterGeoAssets,
) {
  const isParchment = options.theme === 'parchment';
  const curatedTop = pickCuratedTop(options.topCities, 3);
  const target = options.boardingCity ?? curatedTop[0] ?? options.topCities[0];
  if (!target) return;

  const bgOuter = isParchment ? '#E3D7C5' : '#04070F';
  const cardBg = isParchment ? '#F7F1E7' : '#0A1120';
  const stubBg = isParchment ? '#EFE6D7' : '#070D1A';
  const plaqueBg = isParchment ? 'rgba(232, 220, 200, 0.72)' : 'rgba(15, 25, 46, 0.9)';
  const ink = isParchment ? '#1F1913' : '#F5EFE4';
  const muted = isParchment ? '#5A4B3C' : '#9BA9C2';
  const accent = isParchment ? '#7A5822' : '#E0BE78';
  const rule = isParchment ? 'rgba(122, 88, 34, 0.28)' : 'rgba(224, 190, 120, 0.28)';
  const ruleStrong = isParchment ? 'rgba(122, 88, 34, 0.62)' : 'rgba(224, 190, 120, 0.58)';

  // Outer mat
  ctx.fillStyle = bgOuter;
  ctx.fillRect(0, 0, W, H);

  if (!isParchment) {
    drawStarfieldTop(ctx, W, H, 4242 + Math.round(target.city.lon * 10));
  }

  // Ticket silhouette with semicircular perforated tear notches
  const tx = 64;
  const ty = 58;
  const tw = W - 128;
  const th = H - 116;
  const perfY = 1468;
  const notchR = 26;

  const traceTicket = () => {
    ctx.beginPath();
    ctx.moveTo(tx + 24, ty);
    ctx.lineTo(tx + tw - 24, ty);
    ctx.arcTo(tx + tw, ty, tx + tw, ty + 24, 24);
    ctx.lineTo(tx + tw, perfY - notchR);
    ctx.arc(tx + tw, perfY, notchR, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(tx + tw, ty + th - 24);
    ctx.arcTo(tx + tw, ty + th, tx + tw - 24, ty + th, 24);
    ctx.lineTo(tx + 24, ty + th);
    ctx.arcTo(tx, ty + th, tx, ty + th - 24, 24);
    ctx.lineTo(tx, perfY + notchR);
    ctx.arc(tx, perfY, notchR, Math.PI / 2, -Math.PI / 2, true);
    ctx.lineTo(tx, ty + 24);
    ctx.arcTo(tx, ty, tx + 24, ty, 24);
    ctx.closePath();
  };

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 16;
  traceTicket();
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.restore();

  // Stub shaded zone
  ctx.save();
  traceTicket();
  ctx.clip();
  ctx.fillStyle = stubBg;
  ctx.fillRect(tx, perfY, tw, ty + th - perfY);
  ctx.restore();

  // Engraved outer & inner borders
  ctx.save();
  traceTicket();
  ctx.strokeStyle = ruleStrong;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.strokeRect(tx + 20, ty + 20, tw - 40, perfY - ty - 42);

  // Carrier header strip (strictly zero-PII: never embeds birthplace or timestamp)
  const destCode = toCityCode(target.city.name);
  const hashNum = (Math.abs(Math.round(target.city.lat * 17 + target.city.lon * 13)) % 900) + 100;
  const serial = `MYS-${destCode}-${hashNum}`;

  drawAstrolabeEmblem(ctx, tx + 64, ty + 70, 14, muted, accent);
  ctx.textAlign = 'left';
  ctx.fillStyle = ink;
  ctx.font = '600 22px "Bodoni Moda", Georgia, serif';
  ctx.fillText('MapYourStars', tx + 96, ty + 67);
  ctx.fillStyle = accent;
  ctx.font = '500 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('EDITION II  ·  RELOCATED ALTER-EGO PASS', tx + 96, ty + 88);

  ctx.textAlign = 'right';
  ctx.fillStyle = ink;
  ctx.font = '500 14.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(serial, tx + tw - 46, ty + 68);
  ctx.fillStyle = muted;
  ctx.font = '400 12px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('FIRST CLASS · ZERO-PII PASS', tx + tw - 46, ty + 88);

  ctx.strokeStyle = rule;
  ctx.beginPath();
  ctx.moveTo(tx + 44, ty + 114);
  ctx.lineTo(tx + tw - 44, ty + 114);
  ctx.stroke();

  // Flighty Route Strip (public destination only — never prints birthplace city)
  ctx.textAlign = 'center';
  ctx.fillStyle = muted;
  ctx.font = '500 15px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(`NATAL SKY   ─────  ✦  ─────   ${destCode}`, W / 2, ty + 150);

  // Monumental Destination City Name
  const cityUpper = target.city.name.toUpperCase();
  fitFontSize(
    ctx,
    cityUpper,
    tw - 108,
    88,
    46,
    (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
  );
  ctx.fillStyle = ink;
  ctx.fillText(cityUpper, W / 2, ty + 240);

  ctx.fillStyle = accent;
  ctx.font = '500 17px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(
    formatPublicCityRegion(target.city.country, target.city.region),
    W / 2,
    ty + 278,
  );

  // Compute Relocated Chart + Natal Rising Sign for the Alter-Ego Headline!
  let reloc: RelocatedChartResult | null = options.relocatedChart ?? null;
  if (!reloc) {
    try {
      reloc = computeRelocatedChart(options.timezone.utcDate, target.city.lat, target.city.lon);
    } catch {
      reloc = null;
    }
  }
  const natalRising = resolveNatalRising(options);

  // PROMINENT ALTER-EGO PLAQUE
  const pqX = tx + 44;
  const pqY = ty + 306;
  const pqW = tw - 88;
  const pqH = 192;

  ctx.save();
  drawRoundedRectPath(ctx, pqX, pqY, pqW, pqH, 5);
  ctx.fillStyle = plaqueBg;
  ctx.fill();
  ctx.strokeStyle = ruleStrong;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  if (reloc) {
    const relocSign = reloc.ascSign;
    const alterHeadline = natalRising
      ? `NATAL ${natalRising.toUpperCase()} RISING  →  IN ${cityUpper}: ${relocSign.toUpperCase()} RISING`
      : `IN ${cityUpper}: ${relocSign.toUpperCase()} RISING  ·  ${reloc.mcSign.toUpperCase()} MC`;

    // Top eyebrow with flanking zodiac vector seals
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = '600 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(
      natalRising
        ? `HORIZON IDENTITY SHIFT   ·   ${natalRising.toUpperCase()} → ${relocSign.toUpperCase()}`
        : `RELOCATED HORIZON SEAL   ·   ${relocSign.toUpperCase()} RISING`,
      W / 2,
      pqY + 34,
    );

    if (natalRising) {
      drawZodiacVectorGlyph(ctx, natalRising, pqX + 42, pqY + 46, 15, muted);
      drawZodiacVectorGlyph(ctx, relocSign, pqX + pqW - 42, pqY + 46, 17, accent);
    } else {
      drawZodiacVectorGlyph(ctx, relocSign, pqX + 42, pqY + 46, 16, accent);
      drawZodiacVectorGlyph(ctx, reloc.mcSign, pqX + pqW - 42, pqY + 46, 16, accent);
    }

    // Main bold Alter-Ego Headline (auto-scaled to never clip)
    fitFontSize(
      ctx,
      alterHeadline,
      pqW - 56,
      30,
      19,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.fillStyle = ink;
    ctx.fillText(alterHeadline, W / 2, pqY + 86);

    // Goosebumps shift subline
    const shiftNarrative = natalRising
      ? getRelocatedRisingShiftNarrative(natalRising, relocSign, target.city.name)
      : {
          headline: `In ${target.city.name}, ${relocSign} Rising steps straight to the front.`,
          body: getSanctuaryHook(target),
        };
    ctx.fillStyle = isParchment ? '#3C3024' : '#E7DEC9';
    ctx.font = 'italic 23px "EB Garamond", Georgia, serif';
    const shiftLines = wrapTextLines(ctx, `“${shiftNarrative.headline}”`, pqW - 56, 2);
    shiftLines.forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, pqY + 130 + idx * 28);
    });
  }

  // Centerpiece Mini Orthographic Globe focused directly on destination
  const miniR = 198;
  const miniCy = ty + 738;
  drawOrthoGlobe(ctx, {
    cx: W / 2,
    cy: miniCy,
    r: miniR,
    centerLon: target.city.lon,
    centerLat: target.city.lat,
    assets,
    options,
    isParchment,
    showCrosshairAtCenter: true,
    lineAlphaScale: 0.95,
  });

  // Engraved Circular Relocated Zodiac Seal stamped beside lower-right globe quadrant
  if (reloc) {
    const sealCx = tx + tw - 118;
    const sealCy = miniCy + 132;
    const sealR = 54;
    ctx.save();
    ctx.beginPath();
    ctx.arc(sealCx, sealCy, sealR, 0, Math.PI * 2);
    ctx.fillStyle = isParchment ? '#F4ECE0' : '#0B1325';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sealCx, sealCy, sealR - 7, 0, Math.PI * 2);
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    drawZodiacVectorGlyph(ctx, reloc.ascSign, sealCx, sealCy - 10, 17, accent);
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    ctx.font = '600 11.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(reloc.ascSign.toUpperCase(), sealCx, sealCy + 22);
    ctx.fillStyle = muted;
    ctx.font = '400 10px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(`ASC ${Math.round(reloc.ascDegree)}°`, sealCx, sealCy + 36);
    ctx.restore();
  }

  // Flighty-Grade Planetary Gate Telemetry Grid
  const gateY = ty + 984;
  ctx.strokeStyle = rule;
  ctx.beginPath();
  ctx.moveTo(tx + 44, gateY);
  ctx.lineTo(tx + tw - 44, gateY);
  ctx.stroke();

  const closest = target.influences[0] ?? target.closestLine;
  const gatePlanetLabel = closest ? `${getPlanetLabel(closest.planet).toUpperCase()} ${closest.angle}` : 'OPEN SKY';
  const gateKm = closest ? `${Math.round(closest.distanceKm)} KM` : '350+ KM';

  // 3 clean columns
  const col1X = tx + 46;
  const col2X = tx + tw * 0.44;
  const col3X = tx + tw - 46;

  // Vertical rules
  ctx.strokeStyle = rule;
  ctx.beginPath();
  ctx.moveTo(tx + tw * 0.41, gateY + 18);
  ctx.lineTo(tx + tw * 0.41, gateY + 128);
  ctx.moveTo(tx + tw * 0.72, gateY + 18);
  ctx.lineTo(tx + tw * 0.72, gateY + 128);
  ctx.stroke();

  // Col 1: Planetary Gate
  ctx.textAlign = 'left';
  ctx.fillStyle = muted;
  ctx.font = '500 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('PLANETARY GATE', col1X, gateY + 34);

  if (closest) {
    const pColor = getPlanetColor(closest.planet, isParchment);
    drawPlanetVectorGlyph(ctx, closest.planet, col1X + 12, gateY + 72, 12, pColor);
    fitFontSize(
      ctx,
      gatePlanetLabel,
      tw * 0.31,
      28,
      19,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.fillStyle = ink;
    ctx.fillText(gatePlanetLabel, col1X + 34, gateY + 81);
  } else {
    ctx.fillStyle = ink;
    ctx.font = '600 26px "Bodoni Moda", Georgia, serif';
    ctx.fillText('OPEN HORIZON', col1X, gateY + 81);
  }
  ctx.fillStyle = accent;
  ctx.font = '400 14.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(`${gateKm} FROM CENTER`, col1X, gateY + 114);

  // Col 2: Relocated Angles
  ctx.textAlign = 'left';
  ctx.fillStyle = muted;
  ctx.font = '500 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('RELOCATED ANGLES', col2X, gateY + 34);

  if (reloc) {
    ctx.fillStyle = ink;
    ctx.font = '600 25px "Bodoni Moda", Georgia, serif';
    ctx.fillText(`ASC ${reloc.ascSign}`, col2X, gateY + 78);
    ctx.fillStyle = accent;
    ctx.font = '400 15px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(`MC ${reloc.mcSign.toUpperCase()} ${Math.round(reloc.mcDegree)}°`, col2X, gateY + 114);
  }

  // Col 3: Match Index
  ctx.textAlign = 'right';
  ctx.fillStyle = muted;
  ctx.font = '500 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('MATCH INDEX', col3X, gateY + 34);

  ctx.fillStyle = accent;
  ctx.font = '600 58px "Bodoni Moda", Georgia, serif';
  ctx.fillText(String(target.overallScore), col3X, gateY + 94);

  ctx.fillStyle = muted;
  ctx.font = '400 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('OF 100 SCORE', col3X, gateY + 118);

  // 5-Dimension Telemetry Bars
  const dimY = gateY + 154;
  ctx.strokeStyle = rule;
  ctx.beginPath();
  ctx.moveTo(tx + 44, dimY);
  ctx.lineTo(tx + tw - 44, dimY);
  ctx.stroke();

  const barAreaW = tw - 88;
  const colW = barAreaW / 5;
  DIMENSIONS.forEach((dim, i) => {
    const bx = tx + 44 + i * colW;
    const bw = colW - 18;
    const val = target.scores[dim];
    ctx.textAlign = 'left';
    ctx.fillStyle = muted;
    ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(dim.toUpperCase(), bx, dimY + 38);
    ctx.textAlign = 'right';
    ctx.fillStyle = ink;
    ctx.font = '600 14.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(String(val), bx + bw, dimY + 38);
    ctx.fillStyle = isParchment ? 'rgba(90, 75, 60, 0.16)' : 'rgba(155, 169, 194, 0.2)';
    ctx.fillRect(bx, dimY + 48, bw, 5.5);
    ctx.fillStyle = accent;
    ctx.fillRect(bx, dimY + 48, Math.max(4, (bw * val) / 100), 5.5);
  });

  // Tabular gate summary line above tear perforation
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '500 14px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(
    `GATE: ${gatePlanetLabel}   ·   ${gateKm}   ·   MATCH ${target.overallScore}   ·   48 LINES VSOP87`,
    W / 2,
    perfY - 38,
  );

  // Perforated Tear Line
  ctx.save();
  ctx.strokeStyle = ruleStrong;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([10, 9]);
  ctx.beginPath();
  ctx.moveTo(tx + notchR + 10, perfY);
  ctx.lineTo(tx + tw - notchR - 10, perfY);
  ctx.stroke();
  ctx.restore();

  // Lower Tear-Off Stub (strictly zero-PII: never prints birth date, birth time, or origin)
  const stubY = perfY + 46;
  ctx.textAlign = 'left';
  ctx.fillStyle = muted;
  ctx.font = '500 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('TRAVELER INSCRIPTION', tx + 48, stubY);

  const travelerName = sanitizePublicCardInscription(
    options.title,
    options.birthInput,
    DEFAULT_BOARDING_INSCRIPTION,
    options.partnerInput,
  );
  ctx.fillStyle = ink;
  ctx.font = '600 28px "Bodoni Moda", Georgia, serif';
  ctx.fillText(travelerName, tx + 48, stubY + 38);

  ctx.fillStyle = muted;
  ctx.font = '400 13.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('ZERO-PII SHARE PASS  ·  BIRTH DATE, TIME & ORIGIN OMITTED', tx + 48, stubY + 66);

  // Concise verdict note inside stub
  const answer = getCityAnswerSummary(target);
  ctx.fillStyle = isParchment ? '#4B3D2F' : '#CBD4E4';
  ctx.font = 'italic 21px "EB Garamond", Georgia, serif';
  const verdictLines = wrapTextLines(ctx, answer.verdict, tw - 96, 2);
  verdictLines.forEach((ln, i) => {
    ctx.fillText(ln, tx + 48, stubY + 104 + i * 26);
  });

  // Artistic Meridian-Tick Barcode (seeded strictly from public destination geometry & score — never birth time)
  const bcX = tx + 48;
  const bcY = stubY + 174;
  const bcW = tw - 96;
  const bcH = 66;
  const randBar = seededRand(
    Math.abs(Math.round((target.city.lat + 90) * 97 + (target.city.lon + 180) * 41)) +
      target.overallScore * 31,
  );
  let bxCursor = bcX;
  while (bxCursor < bcX + bcW - 4) {
    const barW = randBar() > 0.65 ? 5 : randBar() > 0.3 ? 3 : 1.5;
    const isTall = randBar() > 0.16;
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.28 + randBar() * 0.62;
    ctx.fillRect(bxCursor, bcY, barW, isTall ? bcH : bcH * 0.68);
    bxCursor += barW + (randBar() > 0.5 ? 5 : 3);
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.fillStyle = muted;
  ctx.font = '400 13px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(
    `${serial}   ·   ${gatePlanetLabel}   ·   ${gateKm}   ·   ${PUBLIC_BRAND_DOMAIN}`,
    W / 2,
    bcY + bcH + 28,
  );
}

// ============================================================================
// EDITION III — 'atelier': My Celestial Passport (Flighty Passport Logbook)
// ============================================================================

interface PassportWaypoint {
  name: string;
  country: string;
  lat: number;
  lon: number;
  role: string;
  scoreResult: CityScoreResult;
}

function buildPassportData(options: PosterRenderOptions): {
  waypoints: PassportWaypoint[];
  loggedCount: number;
  isUserLogged: boolean;
  totalArcKm: number;
  proven: PassportWaypoint;
  nextHorizon: PassportWaypoint;
} {
  const curatedTop = pickCuratedTop(options.topCities, 4);
  // Strict zero-PII: NEVER include birthInput/partnerInput birthplace locations on public passport cards.
  const privateInputs = [options.birthInput, options.partnerInput].filter(
    (input): input is BirthInput => Boolean(input),
  );
  const matchesPrivateBirthplace = (e: PosterLifeMapEntry): boolean => {
    const entryName = e.name.trim().toLowerCase();
    for (const input of privateInputs) {
      if (
        input.lat !== undefined &&
        input.lon !== undefined &&
        haversineKm(input.lat, input.lon, e.lat, e.lon) < 25
      ) {
        return true;
      }
      const birthCity = (input.city ?? '').trim().toLowerCase();
      const birthPrimary = birthCity.split(',')[0]?.trim() ?? '';
      if (entryName && (entryName === birthCity || (birthPrimary && entryName === birthPrimary))) {
        return true;
      }
    }
    return false;
  };
  const rawEntries = (options.lifeMapEntries ?? []).filter(
    (e) =>
      e &&
      typeof e.lat === 'number' &&
      typeof e.lon === 'number' &&
      e.name &&
      e.kind.toLowerCase() !== 'birthplace' &&
      !matchesPrivateBirthplace(e),
  );

  const scorePoint = (pt: { name: string; country: string; lat: number; lon: number }): CityScoreResult => {
    const match = options.topCities.find(
      (c) =>
        c.city.name.toLowerCase() === pt.name.toLowerCase() ||
        haversineKm(c.city.lat, c.city.lon, pt.lat, pt.lon) < 40,
    );
    if (match) return match;
    const cityLoc: CityLocation = {
      id: `pass-${pt.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      name: pt.name,
      country: pt.country || '',
      lat: pt.lat,
      lon: pt.lon,
    };
    return scoreCity(options.lines, cityLoc);
  };

  const waypoints: PassportWaypoint[] = [];
  const pushUnique = (pt: { name: string; country: string; lat: number; lon: number }, role: string) => {
    const dup = waypoints.some((w) => haversineKm(w.lat, w.lon, pt.lat, pt.lon) < 35);
    if (dup) return;
    waypoints.push({
      ...pt,
      role,
      scoreResult: scorePoint(pt),
    });
  };

  for (const entry of rawEntries) {
    const k = entry.kind.toLowerCase();
    const role =
      k === 'lived'
        ? 'PROVEN CHAPTER'
        : k === 'dream'
          ? 'NEXT HORIZON'
          : 'LOGGED STOP';
    pushUnique(entry, role);
  }

  // Ensure at least 4 rich stamped stops by topping up with top public sanctuaries
  let sanctuaryIdx = 0;
  while (waypoints.length < 4 && sanctuaryIdx < curatedTop.length) {
    const top = curatedTop[sanctuaryIdx];
    const hasLoggedChapters = rawEntries.length > 0;
    const role = hasLoggedChapters
      ? sanctuaryIdx === 0 && !waypoints.some((w) => w.role === 'NEXT HORIZON')
        ? 'NEXT HORIZON'
        : `HORIZON #0${sanctuaryIdx + 1}`
      : sanctuaryIdx === 0
        ? 'LEAD SANCTUARY'
        : sanctuaryIdx === 1
          ? 'NEXT HORIZON'
          : `HORIZON #0${sanctuaryIdx + 1}`;
    pushUnique(
      {
        name: top.city.name,
        country: top.city.country,
        lat: top.city.lat,
        lon: top.city.lon,
      },
      role,
    );
    sanctuaryIdx += 1;
  }

  // Compute total Great-Circle Arc Kilometers along the chronological sequence
  let totalArcKm = 0;
  for (let i = 1; i < waypoints.length; i++) {
    totalArcKm += haversineKm(
      waypoints[i - 1].lat,
      waypoints[i - 1].lon,
      waypoints[i].lat,
      waypoints[i].lon,
    );
  }

  const proven =
    waypoints.find((w) => w.role === 'PROVEN CHAPTER') ??
    waypoints.find((w) => w.role === 'LOGGED STOP') ??
    waypoints.find((w) => w.role === 'LEAD SANCTUARY') ??
    waypoints[0];

  const nextHorizon =
    waypoints.find((w) => w.role === 'NEXT HORIZON' && w.name !== proven?.name) ??
    waypoints.find((w) => w.name !== proven?.name) ??
    waypoints[waypoints.length - 1];

  return {
    waypoints,
    loggedCount: rawEntries.length > 0 ? rawEntries.length : waypoints.length,
    isUserLogged: rawEntries.length > 0,
    totalArcKm: Math.round(totalArcKm),
    proven,
    nextHorizon,
  };
}

function drawPassportStampCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  wp: PassportWaypoint,
  stampIndex: number,
  palette: {
    surface: string;
    ink: string;
    muted: string;
    accent: string;
    rule: string;
    isParchment: boolean;
  },
) {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, 5);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Inner archival dashed customs frame
  ctx.strokeStyle = palette.rule;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 0.9;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(x + 9, y + 9, w - 18, h - 18);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Circular vintage customs emblem stamped in top-right corner
  const scx = x + w - 50;
  const scy = y + 50;
  const inf = wp.scoreResult.influences[0] ?? wp.scoreResult.closestLine;
  const pColor = inf ? getPlanetColor(inf.planet, palette.isParchment) : palette.accent;

  ctx.save();
  ctx.translate(scx, scy);
  ctx.rotate(stampIndex % 2 === 0 ? -0.14 : 0.12);
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, Math.PI * 2);
  ctx.strokeStyle = pColor;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 23, 0, Math.PI * 2);
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (inf) {
    drawPlanetVectorGlyph(ctx, inf.planet, 0, -4, 9.5, pColor);
    ctx.textAlign = 'center';
    ctx.fillStyle = pColor;
    ctx.font = '600 9.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(inf.angle, 0, 16);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = palette.accent;
    ctx.font = '600 11px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(toCityCode(wp.name), 0, 4);
  }
  ctx.restore();

  // Role tag
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.accent;
  ctx.font = '600 12px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(wp.role, x + 22, y + 36);

  // City Name
  const nameUpper = wp.name.toUpperCase();
  fitFontSize(
    ctx,
    nameUpper,
    w - 114,
    30,
    20,
    (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
  );
  ctx.fillStyle = palette.ink;
  ctx.fillText(nameUpper, x + 22, y + 76);

  // Country / Region (ZERO raw lat/lon coordinates)
  ctx.fillStyle = palette.muted;
  ctx.font = '400 13px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(
    formatPublicCityRegion(wp.country, wp.scoreResult.city.region),
    x + 22,
    y + 104,
  );

  // Active planetary line readout
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x + 22, y + 122);
  ctx.lineTo(x + w - 22, y + 122);
  ctx.stroke();

  const lineText = inf
    ? `${getPlanetLabel(inf.planet).toUpperCase()} ${inf.angle}  ·  ${Math.round(inf.distanceKm)} KM`
    : 'OPEN HORIZON  ·  SELF-AUTHORED';
  ctx.fillStyle = pColor;
  ctx.font = '600 14px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(lineText, x + 22, y + 150);

  // Short poetic chapter line
  ctx.fillStyle = palette.ink;
  ctx.font = 'italic 19.5px "EB Garamond", Georgia, serif';
  const hookLines = wrapTextLines(ctx, `“${getSanctuaryHook(wp.scoreResult)}”`, w - 44, 2);
  hookLines.forEach((ln, i) => {
    ctx.fillText(ln, x + 22, y + 184 + i * 24);
  });

  ctx.restore();
}

function renderCelestialPassportEdition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  options: PosterRenderOptions,
  assets: PosterGeoAssets,
) {
  const isParchment = options.theme === 'parchment';
  const passport = buildPassportData(options);

  const ink = isParchment ? '#1F1913' : '#F5EFE4';
  const muted = isParchment ? '#5A4B3C' : '#9BA9C2';
  const accent = isParchment ? '#7A5822' : '#E0BE78';
  const rule = isParchment ? 'rgba(122, 88, 34, 0.34)' : 'rgba(224, 190, 120, 0.3)';
  const surface = isParchment ? 'rgba(248, 243, 234, 0.84)' : 'rgba(11, 19, 36, 0.88)';

  // 1. Archival Obsidian or Pressed Vellum Backdrop
  if (isParchment) {
    const vellum = ctx.createRadialGradient(W / 2, H * 0.42, 180, W / 2, H * 0.5, 1180);
    vellum.addColorStop(0, '#F7F1E8');
    vellum.addColorStop(0.65, '#F1E8DA');
    vellum.addColorStop(1, '#E2D4BF');
    ctx.fillStyle = vellum;
    ctx.fillRect(0, 0, W, H);
  } else {
    const bg = ctx.createRadialGradient(W / 2, 620, 120, W / 2, 660, 1240);
    bg.addColorStop(0, '#111C33');
    bg.addColorStop(0.5, '#070C18');
    bg.addColorStop(1, '#040710');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    drawStarfieldTop(ctx, W, 920, 7731 + passport.totalArcKm);
  }

  // Passport folio double border + stitched left binding dots
  ctx.strokeStyle = isParchment ? 'rgba(122, 88, 34, 0.58)' : 'rgba(224, 190, 120, 0.44)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(32, 32, W - 64, H - 64);
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  drawCornerTicks(ctx, 32, 32, W - 64, H - 64, 16, accent);

  // Subtle bookbinding stitch marks along left spine
  ctx.save();
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1.2;
  for (let sy = 96; sy < H - 96; sy += 38) {
    ctx.beginPath();
    ctx.moveTo(52, sy);
    ctx.lineTo(52, sy + 14);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Passport Masthead
  drawAstrolabeEmblem(ctx, W / 2, 82, 12.5, muted, accent);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '500 14px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('MAPYOURSTARS   ·   EDITION III   ·   CELESTIAL PASSPORT', W / 2, 122);

  ctx.fillStyle = ink;
  ctx.font = '600 54px "Bodoni Moda", Georgia, serif';
  ctx.fillText('MY CELESTIAL PASSPORT', W / 2, 184);

  const holder = sanitizePublicCardInscription(
    options.title,
    options.birthInput,
    DEFAULT_PASSPORT_INSCRIPTION,
    options.partnerInput,
  );
  ctx.fillStyle = muted;
  ctx.font = '400 14px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(
    `HOLDER: ${holder.toUpperCase()}   ·   ${buildPrivacyTelemetry(options)}`,
    W / 2,
    220,
  );

  // 3. Flighty Passport 4-Metric Telemetry Ribbon
  const ribX = 76;
  const ribY = 248;
  const ribW = W - 152;
  const ribH = 92;

  ctx.strokeStyle = rule;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(ribX, ribY);
  ctx.lineTo(ribX + ribW, ribY);
  ctx.moveTo(ribX, ribY + ribH);
  ctx.lineTo(ribX + ribW, ribY + ribH);
  ctx.stroke();

  const stats: { value: string; label: string }[] = [
    {
      value: String(passport.loggedCount),
      label: passport.isUserLogged ? 'CITIES LOGGED' : 'HORIZONS MAPPED',
    },
    {
      value: passport.totalArcKm.toLocaleString('en-US'),
      label: 'ARC KM',
    },
    {
      value: (passport.proven?.name || 'LEAD').toUpperCase(),
      label: passport.isUserLogged ? 'PROVEN CHAPTER' : 'LEAD SANCTUARY',
    },
    {
      value: (passport.nextHorizon?.name || 'HORIZON').toUpperCase(),
      label: 'NEXT HORIZON',
    },
  ];

  const statColW = ribW / 4;
  stats.forEach((st, idx) => {
    const cxCol = ribX + statColW * idx + statColW / 2;
    if (idx > 0) {
      ctx.strokeStyle = rule;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ribX + statColW * idx, ribY + 14);
      ctx.lineTo(ribX + statColW * idx, ribY + ribH - 14);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    fitFontSize(
      ctx,
      st.value,
      statColW - 20,
      idx < 2 ? 32 : 24,
      16,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.fillStyle = idx === 3 ? accent : ink;
    ctx.fillText(st.value, cxCol, ribY + 46);

    ctx.fillStyle = muted;
    ctx.font = '500 11.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(st.label, cxCol, ribY + 74);
  });

  // 4. Centerpiece 3D Arc Globe
  const center = computeSphericalMidpoint(passport.waypoints);
  const arcs: GlobeArc[] = [];
  for (let i = 1; i < passport.waypoints.length; i++) {
    const from = passport.waypoints[i - 1];
    const to = passport.waypoints[i];
    const segs = computeGreatCircleArc([from.lon, from.lat], [to.lon, to.lat], 56);
    const isNextLeg = to.role === 'NEXT HORIZON';
    arcs.push({
      segments: segs,
      color: isNextLeg ? (isParchment ? '#9C3526' : '#F2D08A') : accent,
      dashed: isNextLeg,
      width: isNextLeg ? 2.6 : 2.1,
    });
  }

  const markers: GlobeMarker[] = passport.waypoints.slice(0, 6).map((wp, idx) => ({
    city: { name: wp.name, lat: wp.lat, lon: wp.lon },
    badge: wp.role === 'NEXT HORIZON' ? '✦' : `0${idx + 1}`,
    accentColor: wp.role === 'NEXT HORIZON' ? (isParchment ? '#9C3526' : '#F4D48E') : accent,
  }));

  drawOrthoGlobe(ctx, {
    cx: W / 2,
    cy: 616,
    r: 234,
    centerLon: center.lon,
    centerLat: center.lat,
    assets,
    options,
    markers,
    arcs,
    isParchment,
    lineAlphaScale: 0.62,
  });

  // 5. Stamped Destination Seals 2×2 Grid
  ctx.textAlign = 'left';
  ctx.fillStyle = accent;
  ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('STAMPED DESTINATION SEALS', 76, 916);

  ctx.textAlign = 'right';
  ctx.fillStyle = muted;
  ctx.font = '400 12.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('GREAT-CIRCLE PASSAGES  ·  48 PLANETARY LINES', W - 76, 916);

  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(76, 930);
  ctx.lineTo(W - 76, 930);
  ctx.stroke();

  const stampsToDraw = passport.waypoints.slice(0, 4);
  const gap = 24;
  const cardW = (W - 152 - gap) / 2;
  const cardH = 248;
  const gridTop = 954;

  stampsToDraw.forEach((wp, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = 76 + col * (cardW + gap);
    const sy = gridTop + row * (cardH + gap);
    drawPassportStampCard(ctx, sx, sy, cardW, cardH, wp, idx, {
      surface,
      ink,
      muted,
      accent,
      rule,
      isParchment,
    });
  });

  // 6. Proven Chapter -> Next Horizon Archival Logbook Strip
  const logY = 1506;
  const logH = 236;
  ctx.save();
  drawRoundedRectPath(ctx, 76, logY, W - 152, logH, 6);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.restore();

  // Center vertical divider
  ctx.strokeStyle = rule;
  ctx.beginPath();
  ctx.moveTo(W / 2, logY + 22);
  ctx.lineTo(W / 2, logY + logH - 22);
  ctx.stroke();

  const drawLogHalf = (x0: number, colW: number, eyebrow: string, wp: PassportWaypoint | undefined, isNext: boolean) => {
    if (!wp) return;
    const inf = wp.scoreResult.influences[0] ?? wp.scoreResult.closestLine;
    const lineSummary = inf
      ? `${getPlanetLabel(inf.planet).toUpperCase()} ${inf.angle} · ${Math.round(inf.distanceKm)} KM`
      : 'OPEN SKY CHAPTER';

    ctx.textAlign = 'left';
    ctx.fillStyle = isNext ? accent : muted;
    ctx.font = '600 12.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(eyebrow, x0, logY + 40);

    fitFontSize(
      ctx,
      wp.name.toUpperCase(),
      colW - 12,
      32,
      22,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.fillStyle = ink;
    ctx.fillText(wp.name.toUpperCase(), x0, logY + 82);

    ctx.fillStyle = inf ? getPlanetColor(inf.planet, isParchment) : accent;
    ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(lineSummary, x0, logY + 112);

    ctx.fillStyle = isParchment ? '#3C3024' : '#DDD5C7';
    ctx.font = 'italic 20.5px "EB Garamond", Georgia, serif';
    const copy = isNext
      ? `“${getSanctuaryHook(wp.scoreResult)}”`
      : `“${getCityAnswerSummary(wp.scoreResult).verdict}”`;
    const lines = wrapTextLines(ctx, copy, colW - 8, 3);
    lines.forEach((ln, i) => {
      ctx.fillText(ln, x0, logY + 148 + i * 25);
    });
  };

  const halfColW = (W - 152) / 2 - 48;
  drawLogHalf(
    104,
    halfColW,
    passport.isUserLogged ? 'PROVEN CHAPTER' : 'LEAD SANCTUARY',
    passport.proven,
    false,
  );
  drawLogHalf(W / 2 + 28, halfColW, 'NEXT HORIZON  ✦', passport.nextHorizon, true);

  // 7. Machine-Readable Passport MRZ Colophon + Brand Return Watermark
  const mrzCode = `P<MYS<<${toCityCode(passport.proven?.name || 'MYS')}<${toCityCode(passport.nextHorizon?.name || 'SKY')}<<${String(passport.loggedCount).padStart(2, '0')}STOPS<<${passport.totalArcKm}KM<<ZERO-PII`;
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '400 13.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(mrzCode, W / 2, H - 104);

  ctx.fillStyle = muted;
  ctx.font = '500 14px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText(
    `${PUBLIC_BRAND_DOMAIN}   ·   Zero-PII Celestial Passport  ·  Birth date, time & coordinates omitted`,
    W / 2,
    H - 68,
  );
}

// ============================================================================
// EDITION IV — 'couples': Where Our Stars Collide (Dual-Arc Shared Horizon)
// ============================================================================

function pickCouplesSkipCity(
  options: PosterRenderOptions,
  excludeIds: ReadonlySet<string>,
): { city: CityLocation; lineBadge: string; planet: Planet; note: string } | null {
  const tension = new Set<Planet>(['Saturn', 'Pluto', 'Mars']);
  const couplePool = options.topCoupleCities ?? [];

  // 1. Prefer a curated city where BOTH or either partner hits tight Saturn/Pluto/Mars friction
  let bestMutual: { city: CityLocation; planet: Planet; angle: Angle; km: number; isMutual: boolean; score: number } | null = null;
  for (const item of couplePool) {
    if (item.city.tier === 'unfiltered' || excludeIds.has(item.city.id)) continue;
    const hardLines = item.sharedLines.filter((l) => tension.has(l.planet) && l.distanceKm <= 200);
    if (hardLines.length === 0) continue;
    const hasA = hardLines.some((l) => l.partner === 'A');
    const hasB = hardLines.some((l) => l.partner === 'B');
    const isMutual = hasA && hasB;
    const tightest = hardLines.sort((a, b) => a.distanceKm - b.distanceKm)[0];
    const score = (isMutual ? 100 : 0) + (200 - tightest.distanceKm) + (100 - item.coupleScore);
    if (!bestMutual || score > bestMutual.score) {
      bestMutual = {
        city: item.city,
        planet: tightest.planet,
        angle: tightest.angle,
        km: Math.round(tightest.distanceKm),
        isMutual,
        score,
      };
    }
  }

  if (bestMutual) {
    const pName = getPlanetLabel(bestMutual.planet).toUpperCase();
    const prefix = bestMutual.isMutual ? 'MUTUAL ' : '';
    return {
      city: bestMutual.city,
      planet: bestMutual.planet,
      lineBadge: `${prefix}${pName} ${bestMutual.angle} · ${bestMutual.km} KM`,
      note:
        COUPLE_SKIP_HOOKS[bestMutual.planet] ??
        'High-friction corridor — electric for a wild weekend, exhausting for a joint lease.',
    };
  }

  // 2. Fallback to cautionCities or computed caution city
  const cruc = resolveCautionCity(options, excludeIds);
  if (cruc) {
    const p = cruc.dominantLine.planet;
    return {
      city: cruc.city,
      planet: p,
      lineBadge: `${getPlanetLabel(p).toUpperCase()} ${cruc.dominantLine.angle} · ${Math.round(cruc.dominantLine.distanceKm)} KM`,
      note:
        COUPLE_SKIP_HOOKS[p] ??
        getCrucibleHook(cruc),
    };
  }
  return null;
}

function renderCouplesCollisionEdition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  options: PosterRenderOptions,
  assets: PosterGeoAssets,
) {
  const CHAMPAGNE = '#E0BE78';
  const ROSE_GOLD = '#E091A3';

  const hasLiveCouples = Boolean(options.topCoupleCities && options.topCoupleCities.length > 0);
  const topCouples = (options.topCoupleCities ?? [])
    .filter((c) => c.city.tier !== 'unfiltered')
    .slice(0, 3);
  const fallbackSoloTop = pickCuratedTop(options.topCities, 3);

  const monoA = sanitizePublicTravelerLabel(
    options.primaryLabel,
    options.birthInput,
    DEFAULT_PRIMARY_TRAVELER_ALIAS,
    options.partnerInput,
  );
  const monoB = sanitizePublicTravelerLabel(
    hasLiveCouples ? options.partnerLabel : undefined,
    options.partnerInput,
    DEFAULT_PARTNER_TRAVELER_ALIAS,
    options.birthInput,
  );

  // 1. Deep Obsidian + Rose/Champagne Nebula Wash
  const bg = ctx.createRadialGradient(W * 0.36, 510, 60, W / 2, 620, 1260);
  bg.addColorStop(0, '#16162A');
  bg.addColorStop(0.45, '#080C18');
  bg.addColorStop(1, '#04060D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawStarfieldTop(ctx, W, 840, 202609 + (topCouples[0]?.coupleScore ?? fallbackSoloTop[0]?.overallScore ?? 77));

  // Framed double border (Champagne outer, Rose inner)
  ctx.strokeStyle = 'rgba(224, 190, 120, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(32, 32, W - 64, H - 64);
  ctx.strokeStyle = 'rgba(224, 145, 163, 0.2)';
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  drawCornerTicks(ctx, 32, 32, W - 64, H - 64, 16, CHAMPAGNE);

  // 2. Masthead
  drawIntertwinedRingsEmblem(ctx, W / 2, 84, 13, CHAMPAGNE, ROSE_GOLD);

  ctx.textAlign = 'center';
  ctx.fillStyle = CHAMPAGNE;
  ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText('MAPYOURSTARS   ·   EDITION IV   ·   SHARED HORIZON', W / 2, 126);

  const headline = 'WHERE OUR STARS COLLIDE';
  fitFontSize(
    ctx,
    headline,
    W - 140,
    52,
    36,
    (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
  );
  ctx.fillStyle = '#F5EFE4';
  ctx.fillText(headline, W / 2, 186);

  // Monogram subtitle with dual champagne/rose-gold dots
  const pairLine = `${monoA}  ×  ${monoB}   ·   SHARED HORIZON`;
  ctx.font = '600 17px "Azeret Mono", ui-monospace, monospace';
  const pairW = ctx.measureText(pairLine).width;
  ctx.fillStyle = CHAMPAGNE;
  ctx.beginPath();
  ctx.arc(W / 2 - pairW / 2 - 16, 219, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ROSE_GOLD;
  ctx.beginPath();
  ctx.arc(W / 2 + pairW / 2 + 16, 219, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F0E6D8';
  ctx.fillText(pairLine, W / 2, 224);

  ctx.fillStyle = 'rgba(155, 169, 194, 0.85)';
  ctx.font = '400 13px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(
    hasLiveCouples
      ? buildPrivacyTelemetry(options, 'DUAL CONVERGENCE')
      : 'SOLO PREVIEW  ·  OPEN TOGETHER TAB TO INTERTWINE A SECOND BIRTH SKY',
    W / 2,
    252,
  );

  // 3. Dual-Arc Orthographic Globe (Zero-PII: arcs connect public destination hubs, never birthplace coords)
  const leadCity = hasLiveCouples ? topCouples[0]?.city : fallbackSoloTop[0]?.city;
  const secondCity = hasLiveCouples ? topCouples[1]?.city : fallbackSoloTop[1]?.city;
  const thirdCity = hasLiveCouples ? topCouples[2]?.city : fallbackSoloTop[2]?.city;
  const centerLon = leadCity?.lon ?? 12;
  const centerLat = Math.max(-26, Math.min(34, (leadCity?.lat ?? 32) * 0.68));

  const dualArcs: GlobeArc[] = [];
  if (leadCity && secondCity) {
    dualArcs.push({
      segments: computeGreatCircleArc(
        [secondCity.lon, secondCity.lat],
        [leadCity.lon, leadCity.lat],
        52,
      ),
      color: CHAMPAGNE,
      width: 2.5,
    });
  }
  if (leadCity && thirdCity) {
    dualArcs.push({
      segments: computeGreatCircleArc(
        [thirdCity.lon, thirdCity.lat],
        [leadCity.lon, leadCity.lat],
        52,
      ),
      color: ROSE_GOLD,
      dashed: true,
      width: 2.5,
    });
  }

  const markers: GlobeMarker[] = [];
  if (hasLiveCouples) {
    topCouples.forEach((item, i) => {
      markers.push({
        city: item.city,
        badge: `#${i + 1}`,
        accentColor: i === 0 ? ROSE_GOLD : CHAMPAGNE,
      });
    });
  } else {
    fallbackSoloTop.forEach((item, i) => {
      markers.push({
        city: item.city,
        badge: `#${i + 1}`,
        accentColor: i === 0 ? ROSE_GOLD : CHAMPAGNE,
      });
    });
  }

  const excludeSkipIds = new Set(markers.map((m) => m.city.name));
  const topIds = new Set(
    hasLiveCouples ? topCouples.map((c) => c.city.id) : fallbackSoloTop.map((c) => c.city.id),
  );
  const skipTarget = pickCouplesSkipCity(options, topIds);
  if (skipTarget && !excludeSkipIds.has(skipTarget.city.name)) {
    markers.push({
      city: skipTarget.city,
      badge: '×',
      isCrucible: true,
      accentColor: '#E28876',
    });
  }

  drawOrthoGlobe(ctx, {
    cx: W / 2,
    cy: 522,
    r: 214,
    centerLon,
    centerLat,
    assets,
    options,
    markers,
    arcs: dualArcs,
    dualColors: { primary: CHAMPAGNE, secondary: ROSE_GOLD },
    secondaryLines: options.partnerLines,
    lineAlphaScale: 0.78,
  });

  // Dual Sky Legend beneath Globe
  ctx.save();
  ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  const legY = 776;
  const legLabelA = monoA === 'YOU' ? 'YOUR SKY' : `${monoA} SKY`;
  const legLabelB = monoB === 'CO-PILOT' ? 'CO-PILOT SKY' : `${monoB} SKY`;
  ctx.fillStyle = CHAMPAGNE;
  ctx.fillText(`━━  ${legLabelA} (CHAMPAGNE)`, W * 0.29, legY);
  ctx.fillStyle = ROSE_GOLD;
  ctx.fillText(`┄┄  ${legLabelB} (ROSE GOLD)`, W * 0.71, legY);
  ctx.restore();

  // 4. Hero #1 Shared Horizon Plaque
  const heroX = 76;
  const heroY = 812;
  const heroW = W - 152;
  const heroH = 314;

  ctx.save();
  drawRoundedRectPath(ctx, heroX, heroY, heroW, heroH, 6);
  const heroBg = ctx.createLinearGradient(heroX, heroY, heroX + heroW, heroY + heroH);
  heroBg.addColorStop(0, 'rgba(18, 22, 42, 0.96)');
  heroBg.addColorStop(1, 'rgba(12, 14, 28, 0.96)');
  ctx.fillStyle = heroBg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 190, 120, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Top champagne-to-rose luminous hairline
  const topBar = ctx.createLinearGradient(heroX, heroY, heroX + heroW, heroY);
  topBar.addColorStop(0, CHAMPAGNE);
  topBar.addColorStop(1, ROSE_GOLD);
  ctx.fillStyle = topBar;
  ctx.fillRect(heroX + 1, heroY, heroW - 2, 3);
  ctx.restore();

  if (hasLiveCouples && topCouples[0]) {
    const best = topCouples[0];
    const echoPlanet = best.echoPlanets[0] ?? null;
    const echoLabel = echoPlanet
      ? `✦ ECHO: ${getPlanetLabel(echoPlanet).toUpperCase()}`
      : best.hasIntersection
        ? '✦ DUAL CONVERGENCE'
        : '✦ SHARED HORIZON';

    ctx.textAlign = 'left';
    ctx.fillStyle = CHAMPAGNE;
    ctx.font = '600 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('#1 SHARED HORIZON', heroX + 28, heroY + 40);

    // Echo Planet Pill Badge (right)
    ctx.font = '600 13px "Azeret Mono", ui-monospace, monospace';
    const pillW = ctx.measureText(echoLabel).width + 28;
    const pillX = heroX + heroW - 28 - pillW;
    ctx.save();
    drawRoundedRectPath(ctx, pillX, heroY + 20, pillW, 28, 14);
    ctx.fillStyle = 'rgba(224, 145, 163, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 145, 163, 0.68)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#F7D2DC';
    ctx.fillText(echoLabel, pillX + pillW / 2, heroY + 39);

    // City Name (left) + % HARMONY (right)
    const cityUpper = best.city.name.toUpperCase();
    fitFontSize(
      ctx,
      cityUpper,
      heroW - 270,
      58,
      34,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F5EFE4';
    ctx.fillText(cityUpper, heroX + 28, heroY + 114);

    ctx.textAlign = 'right';
    ctx.fillStyle = CHAMPAGNE;
    ctx.font = '600 62px "Bodoni Moda", Georgia, serif';
    ctx.fillText(`${best.coupleScore}%`, heroX + heroW - 28, heroY + 112);
    ctx.fillStyle = ROSE_GOLD;
    ctx.font = '600 12.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('HARMONY', heroX + heroW - 28, heroY + 136);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#9BA9C2';
    ctx.font = '400 15px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(
      `${formatPublicCityRegion(best.city.country, best.city.region)}   ·   BALANCE ${best.balanceScore}%`,
      heroX + 28,
      heroY + 148,
    );

    // Partner A x Partner B Line Pairing Strip
    const lineA = best.sharedLines.find((l) => l.partner === 'A');
    const lineB = best.sharedLines.find((l) => l.partner === 'B');
    const pairTextA = lineA
      ? `${monoA}: ${getPlanetLabel(lineA.planet)} ${lineA.angle} (${Math.round(lineA.distanceKm)} km)`
      : `${monoA} Score ${best.scoreA.overallScore}`;
    const pairTextB = lineB
      ? `${monoB}: ${getPlanetLabel(lineB.planet)} ${lineB.angle} (${Math.round(lineB.distanceKm)} km)`
      : `${monoB} Score ${best.scoreB.overallScore}`;

    ctx.strokeStyle = 'rgba(224, 190, 120, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(heroX + 28, heroY + 170);
    ctx.lineTo(heroX + heroW - 28, heroY + 170);
    ctx.stroke();

    ctx.fillStyle = CHAMPAGNE;
    ctx.font = '500 14.5px "Azeret Mono", ui-monospace, monospace';
    const halfPairMax = heroW / 2 - 44;
    const fittedA = wrapTextLines(ctx, `● ${pairTextA}`, halfPairMax, 1)[0] ?? `● ${pairTextA}`;
    const fittedB = wrapTextLines(ctx, `● ${pairTextB}`, halfPairMax, 1)[0] ?? `● ${pairTextB}`;
    ctx.fillText(fittedA, heroX + 28, heroY + 202);
    ctx.fillStyle = ROSE_GOLD;
    ctx.fillText(fittedB, heroX + heroW / 2 + 12, heroY + 202);

    // Goosebumps Couples Hook
    const coupleQuote =
      (echoPlanet && COUPLE_ECHO_HOOKS[echoPlanet]) ||
      'Where both charts soften at the exact same table — effortless warmth without keeping score.';
    ctx.fillStyle = '#EAE2D3';
    ctx.font = 'italic 24px "EB Garamond", Georgia, serif';
    const cLines = wrapTextLines(ctx, `“${coupleQuote}”`, heroW - 56, 2);
    cLines.forEach((ln, i) => {
      ctx.fillText(ln, heroX + 28, heroY + 248 + i * 30);
    });
  } else if (fallbackSoloTop[0]) {
    const best = fallbackSoloTop[0];
    const inf = best.influences[0] ?? best.closestLine;
    const echoLabel = inf
      ? `✦ LEAD: ${getPlanetLabel(inf.planet).toUpperCase()}`
      : '✦ SHARED PREVIEW';

    ctx.textAlign = 'left';
    ctx.fillStyle = CHAMPAGNE;
    ctx.font = '600 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('#1 SHARED HORIZON PREVIEW', heroX + 28, heroY + 40);

    ctx.textAlign = 'right';
    ctx.fillStyle = ROSE_GOLD;
    ctx.font = '600 13px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(echoLabel, heroX + heroW - 28, heroY + 40);

    const cityUpper = best.city.name.toUpperCase();
    fitFontSize(
      ctx,
      cityUpper,
      heroW - 260,
      58,
      34,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F5EFE4';
    ctx.fillText(cityUpper, heroX + 28, heroY + 114);

    ctx.textAlign = 'right';
    ctx.fillStyle = CHAMPAGNE;
    ctx.font = '600 62px "Bodoni Moda", Georgia, serif';
    ctx.fillText(`${best.overallScore}%`, heroX + heroW - 28, heroY + 112);
    ctx.fillStyle = ROSE_GOLD;
    ctx.font = '600 12.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('HARMONY', heroX + heroW - 28, heroY + 136);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#9BA9C2';
    ctx.font = '400 15px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(
      formatPublicCityRegion(best.city.country, best.city.region),
      heroX + 28,
      heroY + 150,
    );

    ctx.fillStyle = '#EAE2D3';
    ctx.font = 'italic 24px "EB Garamond", Georgia, serif';
    const lines = wrapTextLines(ctx, `“${getSanctuaryHook(best)}”`, heroW - 56, 2);
    lines.forEach((ln, i) => {
      ctx.fillText(ln, heroX + 28, heroY + 216 + i * 30);
    });

    ctx.fillStyle = ROSE_GOLD;
    ctx.font = '400 14px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(
      'TIP: ADD A PARTNER OR BEST FRIEND IN THE TOGETHER TAB FOR LIVE ECHO PLANETS',
      heroX + 28,
      heroY + 286,
    );
  }

  // 5. Runners-Up #02 & #03 Compact Dual Ledger
  const runnersY = 1154;
  const runnerH = 132;
  const runnerGap = 18;
  const runnerItems = hasLiveCouples
    ? topCouples.slice(1, 3).map((item, i) => ({
        rank: i + 2,
        name: item.city.name,
        country: item.city.country,
        score: item.coupleScore,
        echo: item.echoPlanets[0] ? `ECHO: ${getPlanetLabel(item.echoPlanets[0]).toUpperCase()}` : null,
        detail:
          item.sharedLines
            .slice(0, 2)
            .map(
              (l) =>
                `${l.partner === 'A' ? monoA : monoB} ${getPlanetGlyph(l.planet)} ${getPlanetLabel(l.planet)} ${l.angle} (${Math.round(l.distanceKm)} km)`,
            )
            .join('   ·   ') || `${monoA} ${item.scoreA.overallScore} · ${monoB} ${item.scoreB.overallScore} · Balance ${item.balanceScore}%`,
      }))
    : fallbackSoloTop.slice(1, 3).map((item, i) => {
        const inf = item.influences[0] ?? item.closestLine;
        return {
          rank: i + 2,
          name: item.city.name,
          country: item.city.country,
          score: item.overallScore,
          echo: null,
          detail: inf
            ? `${getPlanetLabel(inf.planet)} ${inf.angle} (${Math.round(inf.distanceKm)} km) · “${getSanctuaryHook(item)}”`
            : `“${getSanctuaryHook(item)}”`,
        };
      });

  runnerItems.forEach((row, idx) => {
    const ry = runnersY + idx * (runnerH + runnerGap);
    ctx.save();
    drawRoundedRectPath(ctx, 76, ry, W - 152, runnerH, 5);
    ctx.fillStyle = 'rgba(12, 18, 34, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 190, 120, 0.24)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = CHAMPAGNE;
    ctx.font = '600 19px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(`0${row.rank}`, 102, ry + 48);

    const cityUpper = row.name.toUpperCase();
    fitFontSize(
      ctx,
      cityUpper,
      W - 440,
      34,
      24,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.fillStyle = '#F5EFE4';
    ctx.fillText(cityUpper, 154, ry + 50);

    const cityW = ctx.measureText(cityUpper).width;
    ctx.fillStyle = '#9BA9C2';
    ctx.font = '400 14.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(row.country.toUpperCase(), 170 + cityW, ry + 48);

    if (row.echo) {
      ctx.textAlign = 'right';
      ctx.fillStyle = ROSE_GOLD;
      ctx.font = '600 12.5px "Azeret Mono", ui-monospace, monospace';
      ctx.fillText(`✦ ${row.echo}`, W - 210, ry + 48);
    }

    ctx.textAlign = 'right';
    ctx.fillStyle = CHAMPAGNE;
    ctx.font = '600 36px "Bodoni Moda", Georgia, serif';
    ctx.fillText(`${row.score}%`, W - 102, ry + 54);
    ctx.fillStyle = '#9BA9C2';
    ctx.font = '500 10.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('HARMONY', W - 102, ry + 72);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#CBD4E4';
    ctx.font = '400 16px "Hanken Grotesk", system-ui, sans-serif';
    const dLines = wrapTextLines(ctx, row.detail, W - 310, 1);
    if (dLines[0]) ctx.fillText(dLines[0], 154, ry + 98);
  });

  // 6. Witty SKIP TOGETHER Warning Callout (Built for Tagging a Partner/Bestie)
  const skipX = 76;
  const skipY = 1466;
  const skipW = W - 152;
  const skipH = 286;

  ctx.save();
  drawRoundedRectPath(ctx, skipX, skipY, skipW, skipH, 6);
  const skipGrad = ctx.createLinearGradient(skipX, skipY, skipX + skipW, skipY + skipH);
  skipGrad.addColorStop(0, '#1C0D16');
  skipGrad.addColorStop(1, '#110912');
  ctx.fillStyle = skipGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(224, 145, 163, 0.56)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = ROSE_GOLD;
  ctx.fillRect(skipX, skipY + 20, 4, skipH - 40);
  ctx.restore();

  if (skipTarget) {
    ctx.textAlign = 'left';
    ctx.fillStyle = ROSE_GOLD;
    ctx.font = '600 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('SKIP TOGETHER   ·   MUTUAL FRICTION CALLOUT', skipX + 28, skipY + 42);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#F4CED7';
    ctx.font = '500 13.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(skipTarget.lineBadge, skipX + skipW - 28, skipY + 42);

    ctx.strokeStyle = 'rgba(224, 145, 163, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(skipX + 28, skipY + 58);
    ctx.lineTo(skipX + skipW - 28, skipY + 58);
    ctx.stroke();

    drawPlanetVectorGlyph(
      ctx,
      skipTarget.planet,
      skipX + 44,
      skipY + 102,
      13,
      getPlanetColor(skipTarget.planet, false),
    );

    const skipHeadline = `SKIP TOGETHER: ${skipTarget.city.name.toUpperCase()}`;
    fitFontSize(
      ctx,
      skipHeadline,
      skipW - 140,
      40,
      26,
      (px) => `600 ${px}px "Bodoni Moda", Georgia, serif`,
    );
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FAF0EC';
    ctx.fillText(skipHeadline, skipX + 68, skipY + 114);

    ctx.fillStyle = '#CFAAB5';
    ctx.font = '400 14.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(
      formatPublicCityRegion(skipTarget.city.country, skipTarget.city.region),
      skipX + 68,
      skipY + 144,
    );

    ctx.fillStyle = '#F9E6EB';
    ctx.font = 'italic 26px "EB Garamond", Georgia, serif';
    const skipLines = wrapTextLines(ctx, `“${skipTarget.note}”`, skipW - 56, 2);
    skipLines.forEach((ln, i) => {
      ctx.fillText(ln, skipX + 28, skipY + 194 + i * 32);
    });

    ctx.fillStyle = 'rgba(224, 190, 120, 0.78)';
    ctx.font = '500 12.5px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('TAG YOUR CO-PILOT BEFORE BOOKING FLIGHTS', skipX + 28, skipY + skipH - 22);
  }

  // 7. Restrained Brand Return Watermark Colophon
  drawBrandReturnFooter(
    ctx,
    W,
    H,
    {
      accent: CHAMPAGNE,
      ink: '#F5EFE4',
      muted: 'rgba(155, 169, 194, 0.82)',
      rule: 'rgba(224, 190, 120, 0.24)',
    },
    'Shared Horizon Astrocartography  ·  48 Planetary Lines  ·  Zero-PII Share Card',
  );
}

// ============================================================================
// Public Async Renderer Entrypoint (1080×1920 Lossless 9:16 PNG Canvas)
// ============================================================================

/**
 * Pure client-side HTML5 Canvas renderer producing 4 cult-worthy 1080×1920 (9:16)
 * collectible editions with cached dynamic geo-data imports, zero external
 * network assets, and zero CORS taint.
 */
export async function renderObservatoryPoster(
  canvas: HTMLCanvasElement,
  options: PosterRenderOptions,
): Promise<void> {
  const [worldLand, defaultNightLights] = await Promise.all([
    loadWorldLand(),
    options.nightLights && options.nightLights.length > 0
      ? Promise.resolve(options.nightLights)
      : loadNightLights(),
  ]);

  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const assets: PosterGeoAssets = {
    worldLand,
    nightLights:
      options.nightLights && options.nightLights.length > 0
        ? options.nightLights
        : defaultNightLights,
  };

  const edition = normalizePosterEdition(options.edition);
  if (edition === 'boarding') {
    renderAlterEgoBoardingPassEdition(ctx, W, H, options, assets);
  } else if (edition === 'atelier') {
    renderCelestialPassportEdition(ctx, W, H, options, assets);
  } else if (edition === 'couples') {
    renderCouplesCollisionEdition(ctx, W, H, options, assets);
  } else {
    renderSanctuariesCrucibleEdition(ctx, W, H, options, assets);
  }
}
