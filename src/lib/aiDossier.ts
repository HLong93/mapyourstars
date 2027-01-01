import type {
  Angle,
  CautionCityResult,
  ChartSignature,
  CityScoreResult,
  Dimension,
  PersonalTransitWindow,
  Planet,
  RelocatedDiffResult,
  TimeSensitivityResult,
  ZodiacSign,
} from '../engine/types';

/* ============================================================================
   MapYourStars — Zero-PII AI Personalized 3-City Relocation Dossier Core
   Shared between Browser Studio / Sample Report and Cloudflare Pages Function.
   Strictly rejects birth dates, birth times, birthplaces, coordinates & emails.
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
  focus: DossierFocus;
  intent?: DossierIntent;
  subjectStyle: 'personal' | 'sample';
  signature?: {
    dominantPlanet: Planet;
    dominantAngle: Angle;
    primaryCorridor: string;
    headline: string;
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

export interface AiRelocationDossier {
  mode: 'live-ai' | 'deterministic-editorial';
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

const DATE_LEAK_RE =
  /\b(?:18|19|20)\d{2}[-/.](?:0?[1-9]|1[0-2])[-/.](?:0?[1-9]|[12]\d|3[01])\b|\b(?:0?[1-9]|[12]\d|3[01])[-/.](?:0?[1-9]|1[0-2])[-/.](?:18|19|20)\d{2}\b/;
const TIME_LEAK_RE =
  /\b(?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?\s*(?:am|pm|utc|gmt)?\b/i;
const EMAIL_LEAK_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const COORD_LEAK_RE = /-?\d{1,3}\.\d{3,}\s*°?\s*[NSEW]?/i;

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

function hasPiiLeak(text: string): boolean {
  return (
    DATE_LEAK_RE.test(text) ||
    TIME_LEAK_RE.test(text) ||
    EMAIL_LEAK_RE.test(text) ||
    COORD_LEAK_RE.test(text)
  );
}

function cleanSafeString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!trimmed || hasPiiLeak(trimmed)) return undefined;
  return trimmed.slice(0, maxLen);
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
 * Rejects any birth date, birth time, birthplace, coordinate, email, or personal name.
 */
export function sanitizeAiDossierInput(raw: unknown): SanitizedAiDossierInput | null {
  if (!isRecord(raw)) return null;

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
    const name = cleanSafeString(rawCity.name, 60);
    const country = cleanSafeString(rawCity.country, 60);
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

    topCities.push({
      name,
      country,
      vibe: cleanSafeString(rawCity.vibe, 72),
      climate: cleanSafeString(rawCity.climate, 64),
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
      const name = cleanSafeString(rawWarn.name, 60);
      const country = cleanSafeString(rawWarn.country, 60);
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
      const monthLabel = cleanSafeString(rawWin.monthLabel, 32);
      const transitPlanet = cleanPlanet(rawWin.transitPlanet);
      const aspect =
        typeof rawWin.aspect === 'string' &&
        VALID_ASPECTS.has(rawWin.aspect as SafeTransitWindowInput['aspect'])
          ? (rawWin.aspect as SafeTransitWindowInput['aspect'])
          : undefined;
      const targetLabel = cleanSafeString(rawWin.targetLabel, 48);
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
        cityName: cleanSafeString(rawWin.cityName, 60),
        tone,
      });
    }
  }

  let signature: SanitizedAiDossierInput['signature'];
  if (isRecord(raw.signature)) {
    const dominantPlanet = cleanPlanet(raw.signature.dominantPlanet);
    const dominantAngle = cleanAngle(raw.signature.dominantAngle);
    const primaryCorridor = cleanSafeString(raw.signature.primaryCorridor, 64);
    const headline = cleanSafeString(raw.signature.headline, 110);
    if (dominantPlanet && dominantAngle && primaryCorridor && headline) {
      signature = { dominantPlanet, dominantAngle, primaryCorridor, headline };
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

/**
 * Extracts strictly non-PII astrocartography telemetry from local browser engine results.
 * Birth date, birth time, birthplace, coordinates, and personal names are never included.
 */
export function buildSafeDossierPayload(params: {
  focus: DossierFocus;
  intent?: DossierIntent | null;
  subjectStyle?: 'personal' | 'sample';
  chartSignature: ChartSignature | null;
  topCities: CityScoreResult[];
  cautionCities: CautionCityResult[];
  personalTransits?: PersonalTransitWindow[];
  relocatedDiffsByCityId?: ReadonlyMap<string, RelocatedDiffResult>;
  paranCountsByCityId?: ReadonlyMap<string, number>;
  sensitivityResult?: TimeSensitivityResult | null;
}): SanitizedAiDossierInput {
  const topCities: SafeCityDossierInput[] = params.topCities.slice(0, 3).map((entry) => {
    const activeLines = entry.influences.filter((inf) => Math.round(inf.orbWeight * 100) > 0);
    const leadInf = activeLines[0] ?? entry.influences[0];
    const leadLine: SafeLineRef | undefined = leadInf
      ? {
          planet: leadInf.planet,
          angle: leadInf.angle,
          distanceKm: Math.round(leadInf.distanceKm),
          orbPercent: Math.round(leadInf.orbWeight * 100),
        }
      : entry.closestLine
        ? {
            planet: entry.closestLine.planet,
            angle: entry.closestLine.angle,
            distanceKm: Math.round(entry.closestLine.distanceKm),
            orbPercent: 0,
          }
        : undefined;

    const secondaryLines: SafeLineRef[] = activeLines.slice(1, 3).map((inf) => ({
      planet: inf.planet,
      angle: inf.angle,
      distanceKm: Math.round(inf.distanceKm),
      orbPercent: Math.round(inf.orbWeight * 100),
    }));

    const diff = params.relocatedDiffsByCityId?.get(entry.city.id);

    return {
      name: entry.city.name,
      country: entry.city.country,
      vibe: entry.city.vibe,
      climate: entry.city.climate,
      costTier: entry.city.costTier,
      terrain: entry.city.terrain,
      walkableSafe: entry.city.walkableSafe,
      nomadFriendly: entry.city.nomadFriendly,
      overallScore: Math.round(entry.overallScore),
      scores: {
        Career: Math.round(entry.scores.Career),
        Love: Math.round(entry.scores.Love),
        Wealth: Math.round(entry.scores.Wealth),
        Peace: Math.round(entry.scores.Peace),
        Nomad: Math.round(entry.scores.Nomad),
      },
      leadLine,
      secondaryLines,
      relocatedAscSign: diff?.relocatedChart.ascSign,
      relocatedMcSign: diff?.relocatedChart.mcSign,
      paranCount: params.paranCountsByCityId?.get(entry.city.id) ?? 0,
    };
  });

  const warningCities: SafeWarningCityInput[] = params.cautionCities
    .slice(0, 2)
    .map((item) => ({
      name: item.city.name,
      country: item.city.country,
      frictionScore: Math.round(item.frictionScore),
      planet: item.dominantLine.planet,
      angle: item.dominantLine.angle,
      distanceKm: Math.round(item.dominantLine.distanceKm),
    }));

  const transitWindows: SafeTransitWindowInput[] = (params.personalTransits ?? [])
    .slice(0, 4)
    .map((win) => ({
      monthLabel: win.monthLabel,
      transitPlanet: win.transitPlanet,
      aspect: win.aspect,
      targetLabel: win.targetLabel,
      cityName: win.cityName,
      tone: win.tone,
    }));

  return {
    focus: params.focus,
    intent: params.intent ?? undefined,
    subjectStyle: params.subjectStyle ?? 'personal',
    signature: params.chartSignature
      ? {
          dominantPlanet: params.chartSignature.dominantPlanet,
          dominantAngle: params.chartSignature.dominantAngle,
          primaryCorridor: params.chartSignature.primaryCorridor,
          headline: params.chartSignature.headline,
        }
      : undefined,
    topCities,
    warningCities,
    transitWindows,
    stabilitySummary: params.sensitivityResult
      ? {
          highCount: params.sensitivityResult.summary.highCount,
          mediumCount: params.sensitivityResult.summary.mediumCount,
          sensitiveCount: params.sensitivityResult.summary.sensitiveCount,
          averageSpread: Number(params.sensitivityResult.summary.averageSpread.toFixed(1)),
        }
      : undefined,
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
    love: 'effortless magnetism, lingering dinners, and romantic reciprocity where you feel courted rather than auditioning',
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
    watch: 'choose a calm, private residential street and move with deliberate boundaries so intensity turns into quiet strength',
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

function buildScoutRitual(city: SafeCityDossierInput, planet: Planet, rankIndex: number): string {
  if (city.terrain === 'coastal') {
    return `72-hour coastal check: Stay within walking distance of the water in ${city.name}, work one ordinary morning from a neighborhood café, and take an unhurried evening walk along the shoreline to feel how ${PLANET_DISPLAY[planet]} settles in your body.`;
  }
  if (city.terrain === 'mountain' || city.terrain === 'sanctuary') {
    return `4-day quiet immersion: Book a calm residential flat in ${city.name}, keep two afternoons completely unscheduled, and notice how clearly your next creative or personal decision lands once city noise drops away.`;
  }
  if (rankIndex === 0) {
    return `5-day anchor test: Work three normal weekdays from ${city.name}, meet one local peer for coffee, and track how energized you feel at 6 p.m. before pricing a 90-day stay.`;
  }
  if (rankIndex === 1) {
    return `Weekend contrast visit: Walk two distinct neighborhoods in ${city.name} at dawn and dusk—comparing its pace directly against your #01 sanctuary before committing to a longer lease.`;
  }
  return `Seasonal scouting stop: Pair a 7-day visit to ${city.name} with one concrete creative sprint or client meeting to verify how easily doors open on the ground.`;
}

function buildWarningNarrative(zone: SafeWarningCityInput): AiWarningZone {
  const planetName = PLANET_DISPLAY[zone.planet];
  const lineLabel = `${planetName} ${zone.angle}`;
  const key = `${zone.planet}-${zone.angle}`;

  let whatFeelsHeavy = `${lineLabel} passes ${zone.distanceKm} km from ${zone.name}, amplifying ${planetName.toLowerCase()}-toned pressure around your ${ANGLE_NOUN[zone.angle].toLowerCase()}. Projects or relationships can ask for twice the effort before they soften.`;
  let boundaryRule = `Test ${zone.name} with a bounded 14-to-30-day furnished stay before committing to an annual lease, and protect one unscheduled rest day each week.`;

  if (key === 'Saturn-MC' || key === 'Saturn-IC') {
    whatFeelsHeavy = `With ${lineLabel} just ${zone.distanceKm} km away, ${zone.name} raises the bar on responsibility and endurance. Work climbs steadily, yet life can feel stern if you arrive already running on fumes.`;
    boundaryRule = `Use ${zone.name} for deliberate apprenticeships or focused building sprints with clear end dates—and lock in warm local friendships during week one.`;
  } else if (key === 'Pluto-MC' || key === 'Pluto-IC' || key === 'Pluto-ASC' || key === 'Pluto-DSC') {
    whatFeelsHeavy = `${lineLabel} (${zone.distanceKm} km) pulls hidden dynamics to the surface quickly in ${zone.name}. Workplace politics or emotional intensity can feel magnified if you prefer quiet ease.`;
    boundaryRule = `Keep housing deeply private, put professional terms in writing early, and visit ${zone.name} intentionally for reinvention rather than casual rest.`;
  } else if (zone.planet === 'Mars') {
    whatFeelsHeavy = `${lineLabel} (${zone.distanceKm} km) runs hot in ${zone.name}, bringing kinetic urgency alongside lower patience for friction, noise, or slow bureaucracy.`;
    boundaryRule = `Channel ${zone.name} into bold 4-to-8-week creative launches, scout quiet residential streets first, and pause 24 hours before high-heat decisions.`;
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
  const cities = input.topCities.slice(0, 3);
  const lead = cities[0];
  const second = cities[1];
  const third = cities[2];

  const leadPlanet = lead.leadLine?.planet ?? input.signature?.dominantPlanet ?? 'Jupiter';
  const leadAngle = lead.leadLine?.angle ?? input.signature?.dominantAngle ?? 'ASC';
  const leadTexture = PLANET_TEXTURE[leadPlanet];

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

  const cityNamesList = joinListNaturally(cities.map((c) => c.name));
  const title =
    cities.length >= 3
      ? `${lead.name}, ${second.name} & ${third.name}: Your Three-Horizon Relocation Dossier`
      : `${lead.name}: Your Personalized Relocation Dossier`;

  const subtitle = `A calm, zero-PII editorial synthesis across ${focusPhrase} — anchored in ${PLANET_DISPLAY[leadPlanet]} ${leadAngle} geometry, caution guardrails, and a 12-month relocation cadence.`;

  const emotionalOpening =
    input.signature
      ? `You do not need to force yourself to bloom in soil that asks you to stay small. Your sky carries a ${PLANET_DISPLAY[input.signature.dominantPlanet]} ${input.signature.dominantAngle} signature across the ${input.signature.primaryCorridor} corridor — a pull toward ${leadTexture.tone}. Across 291 global destinations, ${cityNamesList} rise to the surface because their geometry meets the chapter you are actually ready to live.`
      : `Some cities feel like pushing uphill in heavy boots; others meet your stride halfway. Looking cleanly at your top planetary lines and relocated angles for ${focusPhrase}, ${cityNamesList} stand out for offering ${leadTexture.tone} without asking you to abandon your nervous system.`;

  const threeCityArc =
    cities.length >= 3
      ? `Think of these three cities as an intentional sequence rather than a single all-or-nothing bet: ${lead.name} (#01, score ${lead.overallScore}) is your clearest primary sanctuary; ${second.name} (#02, score ${second.overallScore}) balances the picture with a distinct emotional and professional tempo; and ${third.name} (#03, score ${third.overallScore}) offers a high-upside third horizon if climate, cost, or visa timing shifts.`
      : `${lead.name} (#01, score ${lead.overallScore}) leads your relocation chart with clean angular support${second ? `, while ${second.name} (#02, score ${second.overallScore}) serves as a strong second anchor.` : '.'}`;

  const cityChapters: AiCityChapter[] = cities.map((city, idx) => {
    const planet = city.leadLine?.planet ?? leadPlanet;
    const angle = city.leadLine?.angle ?? leadAngle;
    const tex = PLANET_TEXTURE[planet];
    const ascFlavor = city.relocatedAscSign
      ? `With a relocated ${city.relocatedAscSign} Rising, daily life in ${city.name} tilts toward ${SIGN_FLAVOR[city.relocatedAscSign]}.`
      : '';
    const mcFlavor = city.relocatedMcSign
      ? `Your relocated ${city.relocatedMcSign} Midheaven shapes how colleagues and clients read your work—emphasizing ${SIGN_FLAVOR[city.relocatedMcSign]}.`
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
      careerNarrative: `Career (${city.scores.Career}/100): Expect ${tex.career}. ${mcFlavor || `In ${city.name}, lean into work that lets your natural voice stay visible rather than buried in back-office busywork.`}`,
      loveNarrative: `Love & Belonging (${city.scores.Love}/100): Relationships here carry ${tex.love}. ${city.walkableSafe ? `Because ${city.name} offers walkable everyday streets, unplanned community moments happen naturally outside screens.` : `Invest deliberately in one recurring local circle—a studio, neighborhood table, or weekly walk—to let warmth compound.`}`,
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
        ? 'Caution zones are never forbidden places—they are high-gravity corridors where Saturn, Pluto, or Mars ask for clear boundaries, shorter trial stays, and extra emotional margin.'
        : 'Even without an intense Saturn, Pluto, or Mars line sitting directly on your shortlist, pacing any relocation with a 30-day furnished trial protects your energy and capital.',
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
                'A 15-minute rounding on a hospital birth certificate shifts horizon lines ~400 km, which can nudge a borderline city closer to a harder angle.',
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
      guidance: `Keep commitments light while taking a 5-to-10-day reconnaissance trip to ${t0?.cityName || lead.name}. Test neighborhoods on foot, sample local work hours, and journal how your energy shifts after day four.`,
    },
    {
      quarterLabel: 'Months 4–6',
      windowTitle: 'Compare & Test-Stay',
      activeTransit: t1
        ? `${t1.monthLabel} · ${PLANET_DISPLAY[t1.transitPlanet]} ${t1.aspect} ${t1.targetLabel}`
        : 'Side-by-side rhythm check',
      recommendedCity: t1?.cityName || second?.name || lead.name,
      guidance: `Contrast ${lead.name} against ${t1?.cityName || second?.name || lead.name} with a 30-day furnished stay. Track three concrete signals: deep-work output, genuine social warmth, and monthly burn rate.`,
    },
    {
      quarterLabel: 'Months 7–9',
      windowTitle: 'Commit & Plant Roots',
      activeTransit: t2
        ? `${t2.monthLabel} · ${PLANET_DISPLAY[t2.transitPlanet]} ${t2.aspect} ${t2.targetLabel}`
        : 'Primary relocation window',
      recommendedCity: t2?.cityName || lead.name,
      guidance: `Move from scouting to intentional anchoring in ${t2?.cityName || lead.name}. Lock in your preferred neighborhood, establish two recurring community anchors, and align career outreach with your strongest local angle.`,
    },
    {
      quarterLabel: 'Months 10–12',
      windowTitle: 'Harvest & Expand',
      activeTransit: t3
        ? `${t3.monthLabel} · ${PLANET_DISPLAY[t3.transitPlanet]} ${t3.aspect} ${t3.targetLabel}`
        : 'Consolidation & second-horizon check',
      recommendedCity: t3?.cityName || third?.name || second?.name || lead.name,
      guidance: `Review what opened naturally over the past nine months. Use ${t3?.cityName || third?.name || second?.name || lead.name} as a seasonal counterweight or creative retreat while consolidating the momentum you built in ${lead.name}.`,
    },
  ];

  const stabilityNote = input.stabilitySummary
    ? ` Across 291 cities, ${input.stabilitySummary.highCount} hold high stability under a ±15-minute birth-time check (average spread ${input.stabilitySummary.averageSpread} pts).`
    : '';

  const closingNote = `You remain the author of every flight, lease, and conversation—the map simply shows where the wind is already at your back.${stabilityNote} MapYourStars pairs deterministic VSOP87 astronomy with editorial commentary strictly for cultural self-reflection and travel exploration, not immigration, financial, legal, medical, or guaranteed life advice.`;

  return {
    mode: 'deterministic-editorial',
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
    closingNote,
  };
}

/* ============================================================================
   LLM Prompt Engineering & Strict Output Validation (Pluggable OpenAI-Compatible)
   ============================================================================ */

export function buildAiDossierSystemPrompt(): string {
  return [
    'You are the Senior Relocation Editor at MapYourStars, writing bespoke luxury editorial astrocartography dossiers in the voice of a warm, perceptive Kinfolk / Taschen travel essayist and grounded human confidant.',
    'STRICT EDITORIAL & COMPLIANCE RULES:',
    '1. Ground EVERY insight in the exact planets, angles (MC/IC/ASC/DSC), kilometer distances, orb percentages, relocated Rising/Midheaven signs, scores, lifestyle tags, warning lines, and transit windows supplied in the JSON input. Never invent lines or cities not in the input.',
    '2. Emotional warmth & friendliness: write directly to "you" with sensory specificity (how a Tuesday morning feels, how conversation lands, how your nervous system exhales). Avoid stiff astrological jargon walls, clichés, robotic lists, or generic hype.',
    '3. Strict epistemic honesty: astrocartography is symbolic self-reflection and travel inspiration—NEVER promise guaranteed wealth, fated soulmates, medical cures, or immigration/legal/financial advice.',
    '4. Strict privacy & compliance: NEVER include or invent birth dates, birth times, birthplaces, emails, or coordinates. NEVER use these banned words: Paddle, Lemon Squeezy, AstroClick, ASTRO*CARTO*GRAPHY, Swiss Ephemeris, psychic, fortune-telling.',
    '5. Respond with ONE valid JSON object matching the exact requested schema. No markdown fences, no commentary outside the JSON.',
  ].join('\n');
}

export function buildAiDossierUserPrompt(input: SanitizedAiDossierInput): string {
  const schemaExample = {
    title: 'Concise, evocative editorial dossier headline (max 95 chars)',
    subtitle: 'One warm framing sentence (max 180 chars)',
    emotionalOpening: '2-3 emotionally resonant sentences opening the dossier directly to the reader (max 420 chars)',
    threeCityArc: '2 sentences explaining how the 3 cities complement one another as a relocation strategy (max 340 chars)',
    cityChapters: [
      {
        rank: 1,
        cityName: 'Exact city name from input',
        country: 'Exact country from input',
        archetypeTitle: 'Short poetic role title, e.g. The Lead Sanctuary',
        score: 84,
        leadLineLabel: 'Exact planet + angle + km from input',
        emotionalAtmosphere: '2-3 sensory sentences describing how daily life feels here grounded in the exact line & relocated Rising sign (max 360 chars)',
        careerNarrative: '2 specific sentences on Career & calling referencing exact score, line, and relocated MC (max 320 chars)',
        loveNarrative: '2 specific sentences on Love & belonging referencing exact score, line, and lived warmth (max 320 chars)',
        wealthNarrative: '2 specific sentences on Wealth & rhythm referencing exact score, cost tier, and lifestyle traits (max 320 chars)',
        watchOut: '1 gentle, honest shadow note starting with "Hold gently:" (max 220 chars)',
        firstStepRitual: '1 concrete 72-hour or 14-day scout-trip action in this city (max 220 chars)',
      },
    ],
    warningLinesBrief: {
      headline: 'Calm, empowering title for warning/crucible lines (max 90 chars)',
      summary: '1-2 grounded sentences framing Saturn/Pluto/Mars caution lines as pacing guides rather than fear (max 260 chars)',
      zones: [
        {
          cityName: 'Exact warning city name from input',
          country: 'Exact country',
          lineLabel: 'Exact planet + angle',
          distanceKm: 42,
          whatFeelsHeavy: '1-2 honest sentences on what feels demanding here (max 240 chars)',
          boundaryRule: '1 concrete relocation/lease boundary rule (max 220 chars)',
        },
      ],
    },
    twelveMonthTimeline: [
      {
        quarterLabel: 'Months 1–3',
        windowTitle: 'Short title e.g. Scout & Listen',
        activeTransit: 'Exact transit month/aspect from input or seasonal label',
        recommendedCity: 'City name from input',
        guidance: '2 warm, practical timing sentences (max 240 chars)',
      },
    ],
    closingNote: '2 warm closing sentences reminding the reader of personal agency + symbolic reflection disclaimer (max 320 chars)',
  };

  return [
    'Compose a personalized 3-City Relocation Dossier from this strictly anonymized astrocartography telemetry:',
    JSON.stringify(input, null, 2),
    '',
    'Return ONLY a JSON object with this exact shape (include all supplied topCities in cityChapters, all supplied warningCities in warningLinesBrief.zones, and exactly 4 quarters in twelveMonthTimeline):',
    JSON.stringify(schemaExample, null, 2),
  ].join('\n');
}

function cleanNarrativeField(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/\bNorthNode\b/g, 'North Node').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  if (hasPiiLeak(cleaned)) return null;
  const lower = cleaned.toLowerCase();
  for (const term of BANNED_DOSSIER_TERMS) {
    if (lower.includes(term)) return null;
  }
  return cleaned.slice(0, maxLen);
}

/**
 * Validates and normalizes an LLM JSON candidate against our strict editorial,
 * privacy, and compliance contract. Falls back field-safely or rejects to fallback.
 */
export function validateAiDossierOutput(
  candidate: unknown,
  input: SanitizedAiDossierInput,
  modelLabel: string,
  nowIso = new Date().toISOString(),
): AiRelocationDossier | null {
  if (!isRecord(candidate)) return null;
  const fallback = buildDeterministicDossier(input, nowIso);

  const title = cleanNarrativeField(candidate.title, 140);
  const subtitle = cleanNarrativeField(candidate.subtitle, 240);
  const emotionalOpening = cleanNarrativeField(candidate.emotionalOpening, 600);
  const threeCityArc = cleanNarrativeField(candidate.threeCityArc, 500);
  const closingNote = cleanNarrativeField(candidate.closingNote, 480);

  if (!title || !subtitle || !emotionalOpening || !threeCityArc || !closingNote) {
    return null;
  }

  if (!Array.isArray(candidate.cityChapters) || candidate.cityChapters.length < input.topCities.length) {
    return null;
  }

  const cityChapters: AiCityChapter[] = [];
  for (let i = 0; i < input.topCities.length; i++) {
    const rawCh = candidate.cityChapters[i];
    const srcCity = input.topCities[i];
    const fbCh = fallback.cityChapters[i];
    if (!isRecord(rawCh)) return null;

    const archetypeTitle = cleanNarrativeField(rawCh.archetypeTitle, 80) ?? fbCh.archetypeTitle;
    const emotionalAtmosphere = cleanNarrativeField(rawCh.emotionalAtmosphere, 520);
    const careerNarrative = cleanNarrativeField(rawCh.careerNarrative, 460);
    const loveNarrative = cleanNarrativeField(rawCh.loveNarrative, 460);
    const wealthNarrative = cleanNarrativeField(rawCh.wealthNarrative, 460);
    const watchOut = cleanNarrativeField(rawCh.watchOut, 320);
    const firstStepRitual = cleanNarrativeField(rawCh.firstStepRitual, 320);

    if (
      !emotionalAtmosphere ||
      !careerNarrative ||
      !loveNarrative ||
      !wealthNarrative ||
      !watchOut ||
      !firstStepRitual
    ) {
      return null;
    }

    cityChapters.push({
      rank: i + 1,
      cityName: srcCity.name,
      country: srcCity.country,
      archetypeTitle,
      score: srcCity.overallScore,
      leadLineLabel: fbCh.leadLineLabel,
      emotionalAtmosphere,
      careerNarrative,
      loveNarrative,
      wealthNarrative,
      watchOut,
      firstStepRitual,
    });
  }

  const rawWarn = isRecord(candidate.warningLinesBrief) ? candidate.warningLinesBrief : null;
  const warnHeadline = rawWarn
    ? cleanNarrativeField(rawWarn.headline, 120) ?? fallback.warningLinesBrief.headline
    : fallback.warningLinesBrief.headline;
  const warnSummary = rawWarn
    ? cleanNarrativeField(rawWarn.summary, 380) ?? fallback.warningLinesBrief.summary
    : fallback.warningLinesBrief.summary;

  const warningZones: AiWarningZone[] = [];
  if (rawWarn && Array.isArray(rawWarn.zones) && input.warningCities.length > 0) {
    for (let i = 0; i < input.warningCities.length; i++) {
      const rawZ = rawWarn.zones[i];
      const srcW = input.warningCities[i];
      const fbZ = fallback.warningLinesBrief.zones[i];
      if (!isRecord(rawZ)) {
        warningZones.push(fbZ);
        continue;
      }
      const whatFeelsHeavy = cleanNarrativeField(rawZ.whatFeelsHeavy, 360) ?? fbZ.whatFeelsHeavy;
      const boundaryRule = cleanNarrativeField(rawZ.boundaryRule, 320) ?? fbZ.boundaryRule;
      warningZones.push({
        cityName: srcW.name,
        country: srcW.country,
        lineLabel: `${PLANET_DISPLAY[srcW.planet]} ${srcW.angle}`,
        distanceKm: srcW.distanceKm,
        whatFeelsHeavy,
        boundaryRule,
      });
    }
  } else {
    warningZones.push(...fallback.warningLinesBrief.zones);
  }

  const twelveMonthTimeline: AiTimingQuarter[] = [];
  if (Array.isArray(candidate.twelveMonthTimeline) && candidate.twelveMonthTimeline.length >= 4) {
    for (let i = 0; i < 4; i++) {
      const rawQ = candidate.twelveMonthTimeline[i];
      const fbQ = fallback.twelveMonthTimeline[i];
      if (!isRecord(rawQ)) {
        twelveMonthTimeline.push(fbQ);
        continue;
      }
      const windowTitle = cleanNarrativeField(rawQ.windowTitle, 64) ?? fbQ.windowTitle;
      const activeTransit = cleanNarrativeField(rawQ.activeTransit, 96) ?? fbQ.activeTransit;
      const recommendedCity = cleanNarrativeField(rawQ.recommendedCity, 64) ?? fbQ.recommendedCity;
      const guidance = cleanNarrativeField(rawQ.guidance, 360) ?? fbQ.guidance;
      twelveMonthTimeline.push({
        quarterLabel: fbQ.quarterLabel,
        windowTitle,
        activeTransit,
        recommendedCity,
        guidance,
      });
    }
  } else {
    twelveMonthTimeline.push(...fallback.twelveMonthTimeline);
  }

  return {
    mode: 'live-ai',
    modelLabel,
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
    closingNote,
  };
}
