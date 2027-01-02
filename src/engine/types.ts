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

export type Stability = 'high' | 'medium' | 'sensitive';

export type DeltaMinutes = 0 | 5 | 15 | 30 | 'unknown';

/** [longitude, latitude] in degrees (WGS84 / GeoJSON order) */
export type LngLat = [number, number];

export interface BirthInput {
  /** Local birth date in YYYY-MM-DD format */
  birthDate: string;
  /** Local birth time in HH:mm (24-hour) format */
  birthTime: string;
  /** IANA timezone identifier, e.g. 'America/New_York' */
  tz: string;
  /** Optional birth location coordinates & labels */
  lat?: number;
  lon?: number;
  city?: string;
  country?: string;
}

export interface TimezoneResolution {
  utcDate: Date;
  utcIso: string;
  /** UTC offset at utcDate in minutes (e.g. -240 for EDT, +540 for JST) */
  offsetMinutes: number;
  /** True when the local wall time occurs twice (fall-back DST transition) */
  isDstAmbiguous: boolean;
  /** True when the local wall time does not exist (spring-forward DST gap) */
  isDstNonExistent: boolean;
  /** True when birth year is prior to 1970 (historical tzdb rules may be approximate) */
  isPre1970: boolean;
  /** Matching UTC offsets in minutes when isDstAmbiguous is true [earlier, later] */
  ambiguousOffsetsMinutes?: [number, number];
  /** Matching UTC ISO strings when isDstAmbiguous is true [earlier, later] */
  ambiguousUtcCandidates?: [string, string];
  /** Concise human-readable diagnostic notes for UI display */
  notes: string[];
}

export interface LocalTimeInZone {
  /** True when the city/target IANA timezone is valid and formatted locally */
  hasValidTimeZone: boolean;
  /** Canonical trimmed IANA timezone identifier when valid, otherwise null */
  timeZone: string | null;
  /** UTC calendar date in YYYY-MM-DD */
  utcDate: string;
  /** UTC 24-hour clock time in HH:mm */
  utcTime: string;
  /** Combined UTC label: YYYY-MM-DD HH:mm UTC */
  utcDateTime: string;
  /** Local wall-clock date in YYYY-MM-DD when timezone is valid, otherwise null */
  localDate: string | null;
  /** Local wall-clock 24-hour time in HH:mm when timezone is valid, otherwise null */
  localTime: string | null;
  /** Combined local wall-clock label: YYYY-MM-DD HH:mm when valid, otherwise null */
  localDateTime: string | null;
  /** Offset from UTC in minutes at this exact instant (reflects DST), otherwise null */
  offsetMinutes: number | null;
  /** Formatted UTC offset such as UTC+02:00 or UTC-10:00, otherwise null */
  offsetLabel: string | null;
  /** Calendar-day difference relative to UTC date (e.g. -1, 0, +1), otherwise null */
  dayOffsetFromUtc: number | null;
  /** Clear human-readable day relationship relative to UTC, otherwise null */
  dayShiftLabel: string | null;
}

export interface CityLocation {
  id: string;
  name: string;
  country: string;
  countryCode?: string;
  region?: string;
  lat: number;
  lon: number;
  tz?: string;
  population?: number;
  tagline?: string;
  highlights?: string[];
  tier?: 'iconic' | 'creative' | 'sanctuary' | 'hidden-gem' | 'unfiltered';
  vibe?: string;
  continent?:
    | 'Europe'
    | 'North America'
    | 'Asia'
    | 'Latin America'
    | 'Oceania'
    | 'Africa & Middle East';
  climate?: string;
  walkableSafe?: boolean;
  costTier?: 'value' | 'moderate' | 'premium';
  climateGroup?: 'warm' | 'four-seasons' | 'cool';
  terrain?: 'coastal' | 'mountain' | 'metropolis' | 'sanctuary';
  nomadFriendly?: boolean;
}

export interface PlanetaryLine {
  /** Identifier in the form `${planet}-${angle}`, e.g. 'Venus-DSC' */
  id: string;
  planet: Planet;
  angle: Angle;
  /** Geocentric apparent right ascension in hours [0, 24) */
  raHours: number;
  /** Geocentric apparent declination in degrees [-90, 90] */
  decDeg: number;
  /** Greenwich apparent sidereal time in hours [0, 24) */
  gmstHours: number;
  /**
   * Polyline segments split across the ±180° antimeridian.
   * Every adjacent point pair within a segment satisfies |Δlon| <= 180°.
   */
  segments: LngLat[][];
}

export type DimensionScores = Record<Dimension, number>;

export interface LineInfluence {
  lineId: string;
  planet: Planet;
  angle: Angle;
  /** Shortest spherical distance from the city to this line in kilometers */
  distanceKm: number;
  /** Smooth raised-cosine orb weight in [0, 1] (1.0 at 0 km, 0.0 at >= 350 km) */
  orbWeight: number;
  /** Per-dimension signed contributions before saturation/clamping */
  contributions: Partial<Record<Dimension, number>>;
  /** Qualitative tone based on net affinity across dimensions */
  polarity: 'harmonious' | 'dynamic' | 'nuanced';
}

export interface ClosestLineRef {
  lineId: string;
  planet: Planet;
  angle: Angle;
  distanceKm: number;
}

export interface CityScoreResult {
  city: CityLocation;
  overallScore: number;
  scores: DimensionScores;
  /** Lines within the 350 km orb, sorted by orbWeight descending */
  influences: LineInfluence[];
  /** Nearest planetary line regardless of distance */
  closestLine: ClosestLineRef | null;
  /** True when the dominant tight line (< 90 km) is an unmitigated Saturn/Pluto/Mars angular hit */
  isCrucible?: boolean;
  /** Restorative sanctuary readiness score in [0, 100] */
  sanctuaryScore?: number;
}

export interface DimensionDiff {
  dimension: Dimension;
  scoreA: number;
  scoreB: number;
  /** scoreA - scoreB */
  delta: number;
  winner: 'A' | 'B' | 'tie';
}

export interface CityComparisonResult {
  cityA: CityScoreResult;
  cityB: CityScoreResult;
  dimensionDiffs: DimensionDiff[];
  overallDelta: number;
  overallWinner: 'A' | 'B' | 'tie';
  advantagesA: Dimension[];
  advantagesB: Dimension[];
  summary: string;
}

export interface CoupleSharedLine {
  partner: 'A' | 'B';
  lineId: string;
  planet: Planet;
  angle: Angle;
  distanceKm: number;
  orbWeight: number;
}

export interface CoupleCityScoreResult {
  city: CityLocation;
  coupleScore: number;
  scores: DimensionScores;
  scoreA: CityScoreResult;
  scoreB: CityScoreResult;
  /** Balance score in [0, 100]; higher means both partners benefit evenly */
  balanceScore: number;
  /** True when both partners have at least one planetary line within 350 km */
  hasIntersection: boolean;
  /** Active lines from both charts within 350 km, sorted by orbWeight descending */
  sharedLines: CoupleSharedLine[];
  /** Planets that are active (within 350 km) for both partners in this city */
  echoPlanets: Planet[];
}

export interface SensitivitySample {
  label: string;
  localTime: string;
  offsetMinutes?: number;
  timezone: TimezoneResolution;
  lines: PlanetaryLine[];
}

export interface CitySensitivityResult {
  city: CityLocation;
  primaryScore: number;
  primaryRank: number;
  primaryScores: DimensionScores;
  minScore: number;
  maxScore: number;
  scoreSpread: number;
  rankMin: number;
  rankMax: number;
  rankSpread: number;
  stability: Stability;
  dimensionSpreads: DimensionScores;
  sampleScores: {
    label: string;
    overallScore: number;
    rank: number;
  }[];
}

export interface TimeSensitivityResult {
  deltaMinutes: DeltaMinutes;
  primaryTimezone: TimezoneResolution;
  primaryLines: PlanetaryLine[];
  samples: SensitivitySample[];
  cities: CitySensitivityResult[];
  summary: {
    highCount: number;
    mediumCount: number;
    sensitiveCount: number;
    averageSpread: number;
  };
}

/** Compact birthplace tuple format used by src/data/birthplaces.json */
export type BirthplaceTuple = [
  name: string,
  admin1: string,
  countryCode: string,
  lat: number,
  lon: number,
  tz: string,
];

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

export interface SolarTerminatorResult {
  subsolarLat: number;
  subsolarLon: number;
  nightPolygon: LngLat[][];
  terminatorLine: LngLat[][];
}

export interface ParanCrossing {
  id: string;
  planetA: Planet;
  angleA: Angle;
  planetB: Planet;
  angleB: Angle;
  lat: number;
  lon: number;
  tone: 'harmonious' | 'dynamic' | 'nuanced';
}

export interface RelocatedPlanetPosition {
  planet: Planet;
  eclipticLon: number;
  sign: ZodiacSign;
  degreeInSign: number;
  house: number;
  isAngular: boolean;
}

export interface RelocatedChartResult {
  lat: number;
  lon: number;
  ascLon: number;
  ascSign: ZodiacSign;
  ascDegree: number;
  mcLon: number;
  mcSign: ZodiacSign;
  mcDegree: number;
  dscLon: number;
  icLon: number;
  houseCusps: number[];
  planets: RelocatedPlanetPosition[];
  angularPlanets: RelocatedPlanetPosition[];
}

export interface LocalSpaceRay {
  planet: Planet;
  azimuthDeg: number;
  segments: LngLat[][];
}

export interface TransitActivation {
  planet: Planet;
  angle: Angle;
  distanceKm: number;
  orbWeight: number;
  tone: 'harmonious' | 'dynamic' | 'nuanced';
}

export interface CautionCityResult {
  city: CityLocation;
  frictionScore: number;
  dominantLine: LineInfluence;
  headline: string;
  cautionNote: string;
}

export interface ChartSignature {
  headline: string;
  subline: string;
  dominantPlanet: Planet;
  dominantAngle: Angle;
  primaryCorridor: string;
  powerCityCount: number;
  cautionCityCount: number;
  paranCount: number;
}

export interface TimingHighlight {
  quarter: string;
  planet: Planet;
  cityName: string;
  theme: string;
}

export interface MysteryTeaser {
  regionLabel: string;
  hook: string;
  planetBadges: { planet: Planet; angle: Angle }[];
}

export interface PersonalTransitWindow {
  id: string;
  monthLabel: string;
  startIso: string;
  endIso: string;
  transitPlanet: Planet;
  aspect: 'conjunction' | 'trine' | 'square' | 'opposition';
  targetLabel: string;
  targetType: 'natal-planet' | 'relocated-angle';
  cityId?: string;
  cityName?: string;
  orbDeg: number;
  tone: 'harmonious' | 'dynamic' | 'nuanced';
  headline: string;
  note: string;
}

export interface RelocatedHouseShift {
  planet: Planet;
  natalHouse: number;
  relocatedHouse: number;
  shifted: boolean;
  summary: string;
}

export interface RelocatedAspect {
  planetA: Planet;
  planetB: Planet;
  aspect: 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition';
  orbDeg: number;
  tone: 'harmonious' | 'dynamic' | 'nuanced';
}

export interface RelocatedDiffResult {
  natalChart: RelocatedChartResult;
  relocatedChart: RelocatedChartResult;
  risingShiftLabel: string;
  shifts: RelocatedHouseShift[];
  keyShifts: RelocatedHouseShift[];
  aspects: RelocatedAspect[];
}

export interface SolarReturnResult {
  returnYear: number;
  returnUtc: Date;
  returnUtcIso: string;
  natalSunLon: number;
  returnSunLon: number;
  lines: PlanetaryLine[];
}

export interface BirthdayCityResult {
  city: CityLocation;
  birthdayScore: number;
  headline: string;
  theme: string;
  dominantLine: LineInfluence | null;
  relocatedAscSign: ZodiacSign;
}
