import * as Astronomy from 'astronomy-engine';
import {
  ORB_MAX_KM,
  PLANETS,
  computePlanetaryLines,
  distanceToLineKm,
  normalizeLon,
  orbWeight,
  scoreCity,
  splitAtAntimeridian,
} from './astrocartography';
import type {
  Angle,
  CautionCityResult,
  ChartSignature,
  CityLocation,
  CityScoreResult,
  LineInfluence,
  LngLat,
  LocalSpaceRay,
  MysteryTeaser,
  ParanCrossing,
  Planet,
  PlanetaryLine,
  RelocatedChartResult,
  RelocatedPlanetPosition,
  SolarTerminatorResult,
  TimingHighlight,
  TransitActivation,
  ZodiacSign,
} from './types';

const EARTH_RADIUS_KM = 6371.0088;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const DEFAULT_TRANSIT_PLANETS: readonly Planet[] = [
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
] as const;

export const ZODIAC_SIGNS: readonly ZodiacSign[] = [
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
] as const;

const PLANET_TO_BODY: Record<Planet, Astronomy.Body> = {
  Sun: Astronomy.Body.Sun,
  Moon: Astronomy.Body.Moon,
  Mercury: Astronomy.Body.Mercury,
  Venus: Astronomy.Body.Venus,
  Mars: Astronomy.Body.Mars,
  Jupiter: Astronomy.Body.Jupiter,
  Saturn: Astronomy.Body.Saturn,
  Uranus: Astronomy.Body.Uranus,
  Neptune: Astronomy.Body.Neptune,
  Pluto: Astronomy.Body.Pluto,
};

type Vec3 = [number, number, number];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function norm360(deg: number): number {
  const x = ((deg % 360) + 360) % 360;
  return x >= 360 ? 0 : x;
}

function shortestDeltaLon(fromLon: number, toLon: number): number {
  let d = toLon - fromLon;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function toUnitVec(latDeg: number, lonDeg: number): Vec3 {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return [cosLat * Math.cos(lon), cosLat * Math.sin(lon), Math.sin(lat)];
}

function fromUnitVec(v: Vec3): LngLat {
  const lat = Math.asin(clamp(v[2], -1, 1)) * RAD2DEG;
  const lon = Math.atan2(v[1], v[0]) * RAD2DEG;
  return [Number(normalizeLon(lon).toFixed(4)), Number(clamp(lat, -89.9, 89.9).toFixed(4))];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalizeVec(v: Vec3): Vec3 {
  const len = Math.sqrt(dot(v, v));
  if (len < 1e-12) return [1, 0, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

function classifyPlanetTone(planet: Planet): 'harmonious' | 'dynamic' | 'nuanced' {
  if (planet === 'Venus' || planet === 'Jupiter' || planet === 'Sun' || planet === 'Moon') {
    return 'harmonious';
  }
  if (planet === 'Mars' || planet === 'Saturn' || planet === 'Pluto' || planet === 'Uranus') {
    return 'dynamic';
  }
  return 'nuanced';
}

function classifyParanTone(
  planetA: Planet,
  planetB: Planet,
): 'harmonious' | 'dynamic' | 'nuanced' {
  const a = classifyPlanetTone(planetA);
  const b = classifyPlanetTone(planetB);
  if (a === 'harmonious' && b === 'harmonious') return 'harmonious';
  if (a === 'dynamic' && b === 'dynamic') return 'dynamic';
  if (
    (a === 'dynamic' && b === 'nuanced') ||
    (a === 'nuanced' && b === 'dynamic')
  ) {
    return 'dynamic';
  }
  return 'nuanced';
}

function lonToZodiac(eclipticLon: number): { sign: ZodiacSign; degreeInSign: number } {
  const normalized = norm360(eclipticLon);
  const signIndex = Math.floor(normalized / 30) % 12;
  const degreeInSign = Number((normalized - signIndex * 30).toFixed(4));
  return {
    sign: ZODIAC_SIGNS[signIndex],
    degreeInSign,
  };
}

/**
 * Computes the exact subsolar point, solar terminator curve, and closed GeoJSON
 * night hemisphere polygon at a given UTC Date using VSOP87 coordinates.
 * All returned polylines/rings are split cleanly so every adjacent vertex pair
 * satisfies |Δlon| <= 180°.
 */
export function computeSolarTerminator(utcDate: Date): SolarTerminatorResult {
  const observer = new Astronomy.Observer(0, 0, 0);
  const gmstHours = Astronomy.SiderealTime(utcDate);
  const sunEq = Astronomy.Equator(Astronomy.Body.Sun, utcDate, observer, true, true);
  const subsolarLat = clamp(sunEq.dec, -90, 90);
  const subsolarLon = normalizeLon((sunEq.ra - gmstHours) * 15);

  // Build exact great-circle terminator curve via orthonormal basis perpendicular to subsolar vector.
  const s = toUnitVec(subsolarLat, subsolarLon);
  const ref: Vec3 = Math.abs(s[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = normalizeVec(cross(ref, s));
  const v = normalizeVec(cross(s, u));

  const terminatorSamples = 360;
  const rawTerminator: LngLat[] = [];
  for (let i = 0; i <= terminatorSamples; i++) {
    const theta = (i / terminatorSamples) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    const pt: Vec3 = [
      u[0] * cosT + v[0] * sinT,
      u[1] * cosT + v[1] * sinT,
      u[2] * cosT + v[2] * sinT,
    ];
    rawTerminator.push(fromUnitVec(pt));
  }
  const terminatorLine = splitAtAntimeridian(rawTerminator);

  // Build closed night hemisphere polygon wrapping around the dark pole.
  // Near equinox (|lat| < 0.05°), nudge tan(subsolarLat) slightly off zero so the curve stays finite.
  const effectiveLat =
    Math.abs(subsolarLat) < 0.05
      ? subsolarLat >= 0
        ? 0.05
        : -0.05
      : subsolarLat;
  const tanSubLat = Math.tan(effectiveLat * DEG2RAD);
  const darkPolarLat = subsolarLat >= 0 ? -89.9 : 89.9;
  const step = 2;

  const ring: LngLat[] = [];
  for (let lon = -180; lon <= 180; lon += step) {
    const dLonRad = (lon - subsolarLon) * DEG2RAD;
    const lat = clamp(Math.atan(-Math.cos(dLonRad) / tanSubLat) * RAD2DEG, -89.9, 89.9);
    ring.push([lon, Number(lat.toFixed(4))]);
  }
  // Walk back along the dark pole in 2° increments so every adjacent edge satisfies |Δlon| <= 180°.
  for (let lon = 180; lon >= -180; lon -= step) {
    ring.push([lon, darkPolarLat]);
  }
  // Close ring explicitly.
  ring.push([ring[0][0], ring[0][1]]);

  // Ensure RFC 7946 counter-clockwise exterior winding for the night interior.
  const orderedRing = darkPolarLat < 0 ? ring.reverse() : ring;

  return {
    subsolarLat: Number(subsolarLat.toFixed(4)),
    subsolarLon: Number(subsolarLon.toFixed(4)),
    nightPolygon: [orderedRing],
    terminatorLine,
  };
}

interface SegBBox {
  va: Vec3;
  vb: Vec3;
  n: Vec3;
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

function flattenSegmentsWithBBox(line: PlanetaryLine): SegBBox[] {
  const out: SegBBox[] = [];
  for (const seg of line.segments) {
    for (let i = 1; i < seg.length; i++) {
      const a = seg[i - 1];
      const b = seg[i];
      const va = toUnitVec(a[1], a[0]);
      const vb = toUnitVec(b[1], b[0]);
      const n = cross(va, vb);
      if (dot(n, n) < 1e-12) continue;
      out.push({
        va,
        vb,
        n,
        minLon: Math.min(a[0], b[0]),
        maxLon: Math.max(a[0], b[0]),
        minLat: Math.min(a[1], b[1]),
        maxLat: Math.max(a[1], b[1]),
      });
    }
  }
  return out;
}

function isOnMinorArc(c: Vec3, va: Vec3, vb: Vec3, n: Vec3, eps: number): boolean {
  return dot(cross(va, c), n) >= -eps && dot(cross(c, vb), n) >= -eps;
}

/**
 * Computes exact spherical intersection of two minor great-circle arcs (matches distanceToLineKm).
 */
function intersectSegments(s1: SegBBox, s2: SegBBox): LngLat | null {
  if (
    s1.maxLon < s2.minLon - 1e-6 ||
    s2.maxLon < s1.minLon - 1e-6 ||
    s1.maxLat < s2.minLat - 1e-6 ||
    s2.maxLat < s1.minLat - 1e-6
  ) {
    return null;
  }

  const axis = cross(s1.n, s2.n);
  const axisLen = Math.sqrt(dot(axis, axis));
  if (axisLen < 1e-12) return null;

  const c1: Vec3 = [axis[0] / axisLen, axis[1] / axisLen, axis[2] / axisLen];
  const eps = 1e-9;

  if (isOnMinorArc(c1, s1.va, s1.vb, s1.n, eps) && isOnMinorArc(c1, s2.va, s2.vb, s2.n, eps)) {
    return fromUnitVec(c1);
  }

  const c2: Vec3 = [-c1[0], -c1[1], -c1[2]];
  if (isOnMinorArc(c2, s1.va, s1.vb, s1.n, eps) && isOnMinorArc(c2, s2.va, s2.vb, s2.n, eps)) {
    return fromUnitVec(c2);
  }

  return null;
}

/**
 * Computes real planetary line crossings (parans) by intersecting all split
 * polyline segments across distinct planets. Results are deduplicated and
 * deterministically ordered.
 */
export function computeParanCrossings(lines: PlanetaryLine[]): ParanCrossing[] {
  const indexed = lines.map((line) => ({
    line,
    boxes: flattenSegmentsWithBBox(line),
  }));

  const crossings: ParanCrossing[] = [];

  for (let i = 0; i < indexed.length; i++) {
    for (let j = i + 1; j < indexed.length; j++) {
      const first = indexed[i];
      const second = indexed[j];
      if (first.line.planet === second.line.planet) continue;

      // Keep canonical line order for deterministic IDs.
      const swap = first.line.id.localeCompare(second.line.id) > 0;
      const lineA = swap ? second.line : first.line;
      const lineB = swap ? first.line : second.line;

      const pairHits: LngLat[] = [];
      for (const b1 of first.boxes) {
        for (const b2 of second.boxes) {
          const hit = intersectSegments(b1, b2);
          if (!hit) continue;

          const isDup = pairHits.some(
            (existing) =>
              Math.abs(existing[1] - hit[1]) < 0.5 &&
              Math.abs(shortestDeltaLon(existing[0], hit[0])) < 0.5,
          );
          if (!isDup) {
            pairHits.push(hit);
          }
        }
      }

      const tone = classifyParanTone(lineA.planet, lineB.planet);
      pairHits.forEach((hit, idx) => {
        const lat = Number(hit[1].toFixed(4));
        const lon = Number(hit[0].toFixed(4));
        const suffix = pairHits.length > 1 ? `-${idx + 1}` : '';
        crossings.push({
          id: `${lineA.id}_x_${lineB.id}${suffix}`,
          planetA: lineA.planet,
          angleA: lineA.angle,
          planetB: lineB.planet,
          angleB: lineB.angle,
          lat,
          lon,
          tone,
        });
      });
    }
  }

  crossings.sort((a, b) => a.lat - b.lat || a.lon - b.lon || a.id.localeCompare(b.id));
  return crossings;
}

/**
 * Finds all paran crossings whose latitude lies within ±orbDeg of the given city latitude,
 * sorted by proximity to that latitude band.
 */
export function findParansForLatitude(
  lat: number,
  parans: ParanCrossing[],
  orbDeg: number = 1.0,
): ParanCrossing[] {
  return parans
    .filter((p) => Math.abs(p.lat - lat) <= orbDeg)
    .sort((a, b) => {
      const diff = Math.abs(a.lat - lat) - Math.abs(b.lat - lat);
      if (Math.abs(diff) > 1e-9) return diff;
      return a.id.localeCompare(b.id);
    });
}

function computeBodyEclipticLon(planet: Planet, utcDate: Date): number {
  if (planet === 'Sun') {
    return norm360(Astronomy.SunPosition(utcDate).elon);
  }
  if (planet === 'Moon') {
    return norm360(Astronomy.EclipticGeoMoon(utcDate).lon);
  }
  const vec = Astronomy.GeoVector(PLANET_TO_BODY[planet], utcDate, true);
  return norm360(Astronomy.Ecliptic(vec).elon);
}

/**
 * Computes a true Tropical relocated natal chart for any geographic coordinate (lat, lon)
 * at an exact UTC instant using Whole-Sign 12-house assignment.
 */
export function computeRelocatedChart(
  utcDate: Date,
  lat: number,
  lon: number,
): RelocatedChartResult {
  const astroTime = new Astronomy.AstroTime(utcDate);
  const gmstHours = Astronomy.SiderealTime(utcDate);
  const lstDeg = norm360(gmstHours * 15 + lon);
  const obliquityDeg = Astronomy.e_tilt(astroTime).tobl;

  const lst = lstDeg * DEG2RAD;
  const eps = obliquityDeg * DEG2RAD;
  const phi = clamp(lat, -89.9, 89.9) * DEG2RAD;

  // Midheaven (MC) and Imum Coeli (IC) ecliptic longitudes.
  const mcLonRaw = Math.atan2(Math.sin(lst), Math.cos(lst) * Math.cos(eps)) * RAD2DEG;
  const mcLon = Number(norm360(mcLonRaw).toFixed(4));
  const icLon = Number(norm360(mcLon + 180).toFixed(4));

  // Rising horizon (Ascendant) and Descendant ecliptic longitudes.
  const ascLonRaw =
    Math.atan2(Math.cos(lst), -(Math.sin(eps) * Math.tan(phi) + Math.cos(eps) * Math.sin(lst))) *
    RAD2DEG;
  const ascLon = Number(norm360(ascLonRaw).toFixed(4));
  const dscLon = Number(norm360(ascLon + 180).toFixed(4));

  const ascZ = lonToZodiac(ascLon);
  const mcZ = lonToZodiac(mcLon);

  const ascSignIndex = Math.floor(norm360(ascLon) / 30) % 12;
  const houseCusps = Array.from({ length: 12 }, (_, idx) =>
    norm360((ascSignIndex + idx) * 30),
  );

  const planets: RelocatedPlanetPosition[] = PLANETS.map((planet) => {
    const eclipticLon = Number(computeBodyEclipticLon(planet, utcDate).toFixed(4));
    const { sign, degreeInSign } = lonToZodiac(eclipticLon);
    const signIndex = Math.floor(norm360(eclipticLon) / 30) % 12;
    const house = ((signIndex - ascSignIndex + 12) % 12) + 1;
    const isAngular = house === 1 || house === 4 || house === 7 || house === 10;

    return {
      planet,
      eclipticLon,
      sign,
      degreeInSign,
      house,
      isAngular,
    };
  });

  const angularPlanets = planets.filter((p) => p.isAngular);

  return {
    lat,
    lon,
    ascLon,
    ascSign: ascZ.sign,
    ascDegree: ascZ.degreeInSign,
    mcLon,
    mcSign: mcZ.sign,
    mcDegree: mcZ.degreeInSign,
    dscLon,
    icLon,
    houseCusps,
    planets,
    angularPlanets,
  };
}

/**
 * Computes Local Space horizontal azimuth lines radiating from an origin location
 * along each planet's true topocentric bearing at the birth UTC instant.
 */
export function computeLocalSpaceLines(
  utcDate: Date,
  originLat: number,
  originLon: number,
  maxRangeKm: number = 12000,
): LocalSpaceRay[] {
  const observer = new Astronomy.Observer(originLat, originLon, 0);
  const phi1 = clamp(originLat, -89.9, 89.9) * DEG2RAD;
  const lam1 = normalizeLon(originLon) * DEG2RAD;
  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const stepKm = 250;
  const safeRange = Math.max(0, maxRangeKm);

  return PLANETS.map((planet) => {
    const eq = Astronomy.Equator(PLANET_TO_BODY[planet], utcDate, observer, true, true);
    const hor = Astronomy.Horizon(utcDate, observer, eq.ra, eq.dec, 'normal');
    const azimuthDeg = Number(norm360(hor.azimuth).toFixed(4));
    const bearing = azimuthDeg * DEG2RAD;
    const cosB = Math.cos(bearing);
    const sinB = Math.sin(bearing);

    const points: LngLat[] = [];
    for (let d = 0; d < safeRange; d += stepKm) {
      const delta = d / EARTH_RADIUS_KM;
      const sinDelta = Math.sin(delta);
      const cosDelta = Math.cos(delta);
      const sinPhi2 = clamp(sinPhi1 * cosDelta + cosPhi1 * sinDelta * cosB, -1, 1);
      const phi2 = Math.asin(sinPhi2);
      const lam2 =
        lam1 + Math.atan2(sinB * sinDelta * cosPhi1, cosDelta - sinPhi1 * sinPhi2);
      points.push([
        Number(normalizeLon(lam2 * RAD2DEG).toFixed(4)),
        Number(clamp(phi2 * RAD2DEG, -89.9, 89.9).toFixed(4)),
      ]);
    }
    // Always include exact end distance.
    const endDelta = safeRange / EARTH_RADIUS_KM;
    const sinEndPhi = clamp(
      sinPhi1 * Math.cos(endDelta) + cosPhi1 * Math.sin(endDelta) * cosB,
      -1,
      1,
    );
    const endPhi = Math.asin(sinEndPhi);
    const endLam =
      lam1 +
      Math.atan2(sinB * Math.sin(endDelta) * cosPhi1, Math.cos(endDelta) - sinPhi1 * sinEndPhi);
    points.push([
      Number(normalizeLon(endLam * RAD2DEG).toFixed(4)),
      Number(clamp(endPhi * RAD2DEG, -89.9, 89.9).toFixed(4)),
    ]);

    return {
      planet,
      azimuthDeg,
      segments: splitAtAntimeridian(points),
    };
  });
}

/**
 * Computes live or historical planetary transit lines for a target date.
 * Defaults to the five outer planets (Jupiter, Saturn, Uranus, Neptune, Pluto).
 */
export function computeTransitLines(
  targetDate: Date,
  planets: Planet[] = [...DEFAULT_TRANSIT_PLANETS],
): PlanetaryLine[] {
  const allowed = new Set<Planet>(planets);
  return computePlanetaryLines(targetDate).filter((line) => allowed.has(line.planet));
}

/**
 * Evaluates active planetary transit lines within the 350 km orb of a city coordinate,
 * sorted by raised-cosine orb weight descending.
 */
export function scoreCityTransits(
  transitLines: PlanetaryLine[],
  lat: number,
  lon: number,
): TransitActivation[] {
  const activations: TransitActivation[] = [];

  for (const line of transitLines) {
    const distanceKm = distanceToLineKm(lat, lon, line);
    if (distanceKm < ORB_MAX_KM) {
      const weight = orbWeight(distanceKm, ORB_MAX_KM);
      activations.push({
        planet: line.planet,
        angle: line.angle,
        distanceKm: Number(distanceKm.toFixed(1)),
        orbWeight: Number(weight.toFixed(4)),
        tone: classifyPlanetTone(line.planet),
      });
    }
  }

  activations.sort((a, b) => b.orbWeight - a.orbWeight || a.distanceKm - b.distanceKm);
  return activations;
}

/**
 * Computes a spherical slerp great-circle arc between two [lon, lat] points,
 * split cleanly across the ±180° antimeridian.
 */
export function computeGreatCircleArc(
  from: LngLat,
  to: LngLat,
  steps: number = 64,
): LngLat[][] {
  const nSteps = Math.max(1, Math.floor(steps));
  const v0 = toUnitVec(from[1], from[0]);
  const v1 = toUnitVec(to[1], to[0]);
  const d = clamp(dot(v0, v1), -1, 1);
  const omega = Math.acos(d);

  if (omega < 1e-6) {
    return splitAtAntimeridian([
      [normalizeLon(from[0]), clamp(from[1], -89.9, 89.9)],
      [normalizeLon(to[0]), clamp(to[1], -89.9, 89.9)],
    ]);
  }

  const sinOmega = Math.sin(omega);
  const points: LngLat[] = [];

  if (sinOmega < 1e-6) {
    // Near-antipodal points: construct an arbitrary orthonormal axis for a clean semicircle.
    const ref: Vec3 = Math.abs(v0[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const axis = normalizeVec(cross(ref, v0));
    for (let i = 0; i <= nSteps; i++) {
      const angle = (i / nSteps) * omega;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const p: Vec3 = [
        v0[0] * cosA + axis[0] * sinA,
        v0[1] * cosA + axis[1] * sinA,
        v0[2] * cosA + axis[2] * sinA,
      ];
      points.push(fromUnitVec(p));
    }
  } else {
    for (let i = 0; i <= nSteps; i++) {
      const t = i / nSteps;
      const w0 = Math.sin((1 - t) * omega) / sinOmega;
      const w1 = Math.sin(t * omega) / sinOmega;
      const p: Vec3 = [
        w0 * v0[0] + w1 * v1[0],
        w0 * v0[1] + w1 * v1[1],
        w0 * v0[2] + w1 * v1[2],
      ];
      points.push(fromUnitVec(normalizeVec(p)));
    }
  }

  return splitAtAntimeridian(points);
}

const CAUTION_ORB_KM = 260;
const CORE_CAUTION_ORB_KM = 65;
const CORE_CAUTION_SCORE_CEILING = 62;
const POWER_CITY_SCORE_THRESHOLD = 72;
const TIMING_REGIONAL_ORB_KM = 500;

const HARMONIOUS_SIGNATURE_PLANETS = new Set<Planet>([
  'Sun',
  'Venus',
  'Jupiter',
  'Moon',
  'Mercury',
]);

const TENSION_PLANETS: readonly Planet[] = ['Saturn', 'Pluto', 'Mars'] as const;

const TENSION_PLANET_WEIGHT: Partial<Record<Planet, number>> = {
  Pluto: 1.0,
  Saturn: 0.94,
  Mars: 0.86,
};

const TENSION_ANGLE_WEIGHT: Record<Angle, number> = {
  MC: 1.08,
  ASC: 1.04,
  DSC: 0.98,
  IC: 0.94,
};

const CAUTION_COPY: Record<
  string,
  { headline: string; note: (km: number) => string }
> = {
  'Saturn-MC': {
    headline: 'Structure over shortcuts',
    note: (km) =>
      `Saturn tracks ${km} km from your Midheaven here — ambition feels sharper, so favor steady craft, realistic timelines, and protected rest.`,
  },
  'Saturn-IC': {
    headline: 'Deep roots, measured pace',
    note: (km) =>
      `Saturn sits ${km} km from your IC line — home life invites quiet discipline and honest boundaries rather than rushing comfort.`,
  },
  'Saturn-ASC': {
    headline: 'Earned confidence zone',
    note: (km) =>
      `Saturn passes ${km} km from your Ascendant — expectations can feel heightened, rewarding patience, clarity, and self-respect.`,
  },
  'Saturn-DSC': {
    headline: 'Intentional commitments',
    note: (km) =>
      `Saturn runs ${km} km from your Descendant — relationships lean toward accountability and depth, inviting clear agreements from the start.`,
  },
  'Pluto-MC': {
    headline: 'High-stakes reinvention',
    note: (km) =>
      `Pluto tracks ${km} km from your Midheaven — public direction carries extra intensity, best navigated with transparency and strategic patience.`,
  },
  'Pluto-IC': {
    headline: 'Quiet inner reset',
    note: (km) =>
      `Pluto lies ${km} km from your IC line — emotional patterns surface faster here, creating room for grounded reflection and deliberate change.`,
  },
  'Pluto-ASC': {
    headline: 'Magnetic personal shift',
    note: (km) =>
      `Pluto passes ${km} km from your Ascendant — presence feels unmistakable; protect your autonomy and let growth unfold on your own cadence.`,
  },
  'Pluto-DSC': {
    headline: 'Transformative dynamics',
    note: (km) =>
      `Pluto runs ${km} km from your Descendant — partnerships invite honesty over politeness, rewarding calm boundaries and mutual respect.`,
  },
  'Mars-MC': {
    headline: 'Fast-moving pressure',
    note: (km) =>
      `Mars tracks ${km} km from your Midheaven — drive runs high and friction flares quickly, so direct energy into clear priorities and cool pacing.`,
  },
  'Mars-IC': {
    headline: 'Restless home frequency',
    note: (km) =>
      `Mars lies ${km} km from your IC line — domestic rhythm feels brisk; anchor routines with movement, fresh air, and unhurried evenings.`,
  },
  'Mars-ASC': {
    headline: 'Bold friction & momentum',
    note: (km) =>
      `Mars passes ${km} km from your Ascendant — initiative spikes alongside impatience, so pause briefly before reacting to small setbacks.`,
  },
  'Mars-DSC': {
    headline: 'Candid mirror energy',
    note: (km) =>
      `Mars runs ${km} km from your Descendant — conversations can be direct and energizing; listen for shared intent before defending a point.`,
  },
};

/**
 * Deterministically identifies curated destinations (tier !== 'unfiltered') sitting
 * closest to high-intensity Saturn, Pluto, or Mars lines within 260 km.
 * Excludes any IDs in `excludeCityIds` and filters out high-resonance power cities
 * (`overallScore >= 72`) so Caution Zones stay distinct from top matches.
 * Prefers distinct planet-angle pairs across returned cards.
 */
export function computeCautionCities(
  lines: PlanetaryLine[],
  cities: CityLocation[],
  count: number = 3,
  excludeCityIds?: ReadonlySet<string>,
): CautionCityResult[] {
  if (count <= 0 || lines.length === 0 || cities.length === 0) return [];

  const tensionSet = new Set<Planet>(TENSION_PLANETS);
  const tensionLines = lines.filter((line) => tensionSet.has(line.planet));
  if (tensionLines.length === 0) return [];

  const candidates: CautionCityResult[] = [];

  for (const city of cities) {
    if (city.tier === 'unfiltered') continue;
    if (excludeCityIds?.has(city.id)) continue;

    let bestLine: PlanetaryLine | null = null;
    let bestDist = Infinity;
    let bestIntensity = -1;
    let matchCount = 0;

    for (const line of tensionLines) {
      const dist = distanceToLineKm(city.lat, city.lon, line);
      if (dist > CAUTION_ORB_KM) continue;

      matchCount += 1;
      const w = orbWeight(dist, CAUTION_ORB_KM);
      const planetW = TENSION_PLANET_WEIGHT[line.planet] ?? 0.85;
      const angleW = TENSION_ANGLE_WEIGHT[line.angle];
      const intensity = w * planetW * angleW;

      if (
        intensity > bestIntensity ||
        (Math.abs(intensity - bestIntensity) < 1e-9 && dist < bestDist)
      ) {
        bestIntensity = intensity;
        bestDist = dist;
        bestLine = line;
      }
    }

    if (!bestLine) continue;

    const cityScore = scoreCity(lines, city);
    if (cityScore.overallScore >= POWER_CITY_SCORE_THRESHOLD) continue;

    const roundedDist = Number(bestDist.toFixed(1));
    const dominantLine: LineInfluence =
      cityScore.influences.find((inf) => inf.lineId === bestLine!.id) ?? {
        lineId: bestLine.id,
        planet: bestLine.planet,
        angle: bestLine.angle,
        distanceKm: roundedDist,
        orbWeight: Number(orbWeight(bestDist, ORB_MAX_KM).toFixed(4)),
        contributions: {},
        polarity: 'dynamic',
      };

    const cappedPeak = clamp(bestIntensity, 0, 1);
    const stackingBonus = Math.min(0.06, Math.max(0, matchCount - 1) * 0.03);
    const frictionScore = Math.round(clamp((0.30 + 0.62 * cappedPeak + stackingBonus) * 100, 1, 98));

    const copy = CAUTION_COPY[`${bestLine.planet}-${bestLine.angle}`] ?? {
      headline: 'High-intensity growth zone',
      note: (km: number) =>
        `${bestLine!.planet} passes ${km} km from your ${bestLine!.angle} line — move deliberately here and leave room for reflection.`,
    };

    candidates.push({
      city,
      frictionScore,
      dominantLine,
      headline: copy.headline,
      cautionNote: copy.note(Math.round(dominantLine.distanceKm)),
    });
  }

  candidates.sort(
    (a, b) =>
      b.frictionScore - a.frictionScore ||
      a.dominantLine.distanceKm - b.dominantLine.distanceKm ||
      a.city.id.localeCompare(b.city.id),
  );

  // Prefer distinct planet-angle pairs across returned cards so copy never repeats unnecessarily.
  const picked: CautionCityResult[] = [];
  const usedIds = new Set<string>();
  const usedLineIds = new Set<string>();

  for (const cand of candidates) {
    if (picked.length >= count) break;
    if (usedLineIds.has(cand.dominantLine.lineId)) continue;
    usedLineIds.add(cand.dominantLine.lineId);
    usedIds.add(cand.city.id);
    picked.push(cand);
  }

  if (picked.length < count) {
    for (const cand of candidates) {
      if (picked.length >= count) break;
      if (usedIds.has(cand.city.id)) continue;
      usedIds.add(cand.city.id);
      picked.push(cand);
    }
  }

  return picked;
}

const SIGNATURE_HEADLINES: Record<Planet, Partial<Record<Angle, string>>> = {
  Sun: {
    MC: 'Built for Visible Leadership',
    IC: 'Warmth Anchored at the Core',
    ASC: 'Radiant Personal Momentum',
    DSC: 'Energized by Shared Light',
  },
  Moon: {
    MC: 'Public Instinct & Empathy',
    IC: 'Anchored by Restorative Belonging',
    ASC: 'Guided by Emotional Rhythm',
    DSC: 'Attuned Through Close Ties',
  },
  Mercury: {
    MC: 'Wired for Ideas & Exchange',
    IC: 'Curious Minds, Calm Base',
    ASC: 'Agile Voice in Motion',
    DSC: 'Connected by Sharp Dialogue',
  },
  Venus: {
    MC: 'Crafted for Taste & Resonance',
    IC: 'Beauty Shaped From Home',
    ASC: 'Graceful Magnetic Presence',
    DSC: 'Drawn to Magnetic Partnerships',
  },
  Mars: {
    MC: 'Driven by Bold Execution',
    IC: 'Restless Energy, Grounded Root',
    ASC: 'Direct Momentum on Arrival',
    DSC: 'Sharpened Through Candor',
  },
  Jupiter: {
    MC: 'Built for Broad Horizons',
    IC: 'Generous Space to Grow',
    ASC: 'Expansive First Impressions',
    DSC: 'Elevated by Open Alliances',
  },
  Saturn: {
    MC: 'Crafted for Lasting Mastery',
    IC: 'Steady Foundations First',
    ASC: 'Composed Under Pressure',
    DSC: 'Grounded in Clear Commitments',
  },
  Uranus: {
    MC: 'Original Paths Over Convention',
    IC: 'Reimagining What Home Means',
    ASC: 'Fresh Perspective on Contact',
    DSC: 'Sparked by Unconventional Bonds',
  },
  Neptune: {
    MC: 'Guided by Creative Vision',
    IC: 'Soft Tides & Quiet Wonder',
    ASC: 'Poetic Atmospheric Sensitivity',
    DSC: 'Dream-Led Human Resonance',
  },
  Pluto: {
    MC: 'Focused on Deep Reinvention',
    IC: 'Transforming Private Roots',
    ASC: 'Unmistakable Quiet Intensity',
    DSC: 'Catalyzed by Honest Depth',
  },
};

function formatMeridianLabel(lonDeg: number): string {
  const rounded = Math.round(normalizeLon(lonDeg));
  if (rounded === 0) return '0°';
  if (rounded === 180 || rounded === -180) return '180°';
  return rounded > 0 ? `${rounded}°E` : `${Math.abs(rounded)}°W`;
}

function circularMeanLon(lons: number[]): number {
  let sinSum = 0;
  let cosSum = 0;
  for (const lon of lons) {
    const r = lon * DEG2RAD;
    sinSum += Math.sin(r);
    cosSum += Math.cos(r);
  }
  if (Math.hypot(sinSum, cosSum) < 1e-6) return lons[0] ?? 0;
  return normalizeLon(Math.atan2(sinSum, cosSum) * RAD2DEG);
}

function inferLongitudeCorridor(lonDeg: number): string {
  const lon = normalizeLon(lonDeg);
  if (lon >= -25 && lon <= 40) return 'Europe–Africa Meridian';
  if (lon > 40 && lon <= 95) return 'Indian Ocean & Eurasia Meridian';
  if (lon > 95 && lon <= 165) return 'Asia–Pacific Meridian';
  if (lon > 165 || lon < -140) return 'Pacific Rim Meridian';
  return 'Americas Meridian';
}

/**
 * Synthesizes a bespoke personal sky signature from the user's actual ranked cities,
 * dominant planetary corridor, high-resonance power-city count, caution count, and parans.
 */
export function computeChartSignature(
  lines: PlanetaryLine[],
  rankedCities: CityScoreResult[],
  parans: ParanCrossing[],
): ChartSignature {
  const powerCityCount = rankedCities.filter(
    (c) => c.overallScore >= POWER_CITY_SCORE_THRESHOLD,
  ).length;

  // Count core high-intensity caution zones (<= 125 km from Saturn/Pluto/Mars & score < 68)
  // so signature metrics feel grounded and realistic rather than inflated.
  const tensionSet = new Set<Planet>(TENSION_PLANETS);
  const tensionLines = lines.filter((line) => tensionSet.has(line.planet));
  let cautionCityCount = 0;
  for (const entry of rankedCities) {
    if (entry.city.tier === 'unfiltered') continue;
    if (entry.overallScore >= CORE_CAUTION_SCORE_CEILING) continue;
    const isCoreCaution = tensionLines.some(
      (line) => distanceToLineKm(entry.city.lat, entry.city.lon, line) <= CORE_CAUTION_ORB_KM,
    );
    if (isCoreCaution) cautionCityCount += 1;
  }
  const paranCount = parans.length;

  const tally = new Map<string, { planet: Planet; angle: Angle; weight: number }>();
  const topSlice = rankedCities.slice(0, 5);

  topSlice.forEach((entry, idx) => {
    const rankWeight = 6 - idx;
    for (const inf of entry.influences) {
      const toneBoost = HARMONIOUS_SIGNATURE_PLANETS.has(inf.planet) ? 1.5 : 1.0;
      const contrib = rankWeight * inf.orbWeight * toneBoost;
      const prev = tally.get(inf.lineId);
      if (prev) {
        prev.weight += contrib;
      } else {
        tally.set(inf.lineId, {
          planet: inf.planet,
          angle: inf.angle,
          weight: contrib,
        });
      }
    }
  });

  let dominantPlanet: Planet = 'Sun';
  let dominantAngle: Angle = 'MC';

  if (tally.size > 0) {
    const sorted = [...tally.entries()].sort(
      (a, b) => b[1].weight - a[1].weight || a[0].localeCompare(b[0]),
    );
    dominantPlanet = sorted[0][1].planet;
    dominantAngle = sorted[0][1].angle;
  } else if (rankedCities[0]?.closestLine) {
    dominantPlanet = rankedCities[0].closestLine.planet;
    dominantAngle = rankedCities[0].closestLine.angle;
  } else if (lines[0]) {
    dominantPlanet = lines[0].planet;
    dominantAngle = lines[0].angle;
  }

  const domLine = lines.find(
    (l) => l.planet === dominantPlanet && l.angle === dominantAngle,
  );

  let meridianLon = 0;
  if (domLine && (domLine.angle === 'MC' || domLine.angle === 'IC')) {
    const subLon = (domLine.raHours - domLine.gmstHours) * 15;
    meridianLon = normalizeLon(subLon + (domLine.angle === 'IC' ? 180 : 0));
  } else if (topSlice.length > 0) {
    meridianLon = circularMeanLon(topSlice.slice(0, 3).map((c) => c.city.lon));
  } else if (domLine) {
    const subLon = (domLine.raHours - domLine.gmstHours) * 15;
    meridianLon = normalizeLon(subLon + (domLine.angle === 'ASC' ? -90 : 90));
  }

  const continentCounts = new Map<string, number>();
  for (const entry of rankedCities.slice(0, 3)) {
    const c = entry.city.continent;
    if (!c) continue;
    continentCounts.set(c, (continentCounts.get(c) ?? 0) + 1);
  }
  const sortedContinents = [...continentCounts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );

  let primaryCorridor: string;
  if (sortedContinents.length > 0 && sortedContinents[0][1] >= 2) {
    primaryCorridor = `${sortedContinents[0][0]} Corridor (${formatMeridianLabel(meridianLon)})`;
  } else if (sortedContinents.length >= 2) {
    primaryCorridor = `${sortedContinents[0][0]} – ${sortedContinents[1][0]} Arc`;
  } else {
    primaryCorridor = `${inferLongitudeCorridor(meridianLon)} (${formatMeridianLabel(meridianLon)})`;
  }

  const headline =
    SIGNATURE_HEADLINES[dominantPlanet]?.[dominantAngle] ??
    `Led by ${dominantPlanet} ${dominantAngle}`;

  const powerWord = powerCityCount === 1 ? 'city' : 'cities';
  const cautionWord = cautionCityCount === 1 ? 'zone' : 'zones';
  const paranWord = paranCount === 1 ? 'crossing' : 'crossings';

  const subline = `Your ${dominantPlanet} ${dominantAngle} signature highlights ${powerCityCount} high-resonance ${powerWord} along the ${primaryCorridor}, balanced by ${cautionCityCount} high-intensity ${cautionWord} and ${paranCount} latitude ${paranWord}.`;

  return {
    headline,
    subline,
    dominantPlanet,
    dominantAngle,
    primaryCorridor,
    powerCityCount,
    cautionCityCount,
    paranCount,
  };
}

const TIMING_QUARTERS_2026_2027: readonly string[] = [
  'Q3 2026',
  'Q4 2026',
  'Q1 2027',
  'Q2 2027',
  'Q3 2027',
  'Q4 2027',
] as const;

const OUTER_PLANET_QUARTER_PREF: Partial<Record<Planet, number>> = {
  Jupiter: 0,
  Saturn: 1,
  Uranus: 2,
  Neptune: 3,
  Pluto: 4,
};

const TIMING_THEME_BY_PLANET: Partial<Record<Planet, string>> = {
  Jupiter: 'reflective window for expansion, learning, and open doors',
  Saturn: 'steady stretch for long-term commitments and craft',
  Uranus: 'agile period for fresh routines and unexpected turns',
  Neptune: 'imaginative phase favoring rest, art, and intuition',
  Pluto: 'focused chapter for editing priorities and deep renewal',
};

const TIMING_ANGLE_THEME: Record<Angle, string> = {
  MC: 'shaping public direction and career visibility',
  IC: 'anchoring home base and restorative rhythms',
  ASC: 'resetting personal pace and first impressions',
  DSC: 'refining key partnerships and collaborative flow',
};

/**
 * Computes up to 3 concrete 2026–2027 outer-planet timing highlights matching
 * the user's top cities using real `scoreCityTransits` proximity.
 * Prioritizes 3 distinct outer planets across distinct cities before repeating any planet.
 */
export function computeTimingHighlights(
  transitLines: PlanetaryLine[],
  topCities: CityScoreResult[],
): TimingHighlight[] {
  if (transitLines.length === 0 || topCities.length === 0) return [];

  interface Candidate {
    cityName: string;
    planet: Planet;
    angle: Angle;
    distanceKm: number;
    orbWeight: number;
    tier: 'in-orb' | 'regional' | 'distant';
  }

  const inOrbCandidates: Candidate[] = [];
  const regionalCandidates: Candidate[] = [];
  const distantCandidates: Candidate[] = [];

  for (const entry of topCities) {
    const activations = scoreCityTransits(transitLines, entry.city.lat, entry.city.lon);
    const seenIds = new Set<string>();
    for (const act of activations) {
      seenIds.add(`${act.planet}-${act.angle}`);
      inOrbCandidates.push({
        cityName: entry.city.name,
        planet: act.planet,
        angle: act.angle,
        distanceKm: act.distanceKm,
        orbWeight: act.orbWeight,
        tier: 'in-orb',
      });
    }

    for (const line of transitLines) {
      if (seenIds.has(line.id)) continue;
      const dist = distanceToLineKm(entry.city.lat, entry.city.lon, line);
      const roundedDist = Number(dist.toFixed(1));
      if (dist <= TIMING_REGIONAL_ORB_KM) {
        regionalCandidates.push({
          cityName: entry.city.name,
          planet: line.planet,
          angle: line.angle,
          distanceKm: roundedDist,
          orbWeight: 0,
          tier: 'regional',
        });
      } else {
        distantCandidates.push({
          cityName: entry.city.name,
          planet: line.planet,
          angle: line.angle,
          distanceKm: roundedDist,
          orbWeight: 0,
          tier: 'distant',
        });
      }
    }
  }

  inOrbCandidates.sort(
    (a, b) =>
      b.orbWeight - a.orbWeight ||
      a.distanceKm - b.distanceKm ||
      a.cityName.localeCompare(b.cityName) ||
      a.planet.localeCompare(b.planet),
  );

  const byDistance = (a: Candidate, b: Candidate) =>
    a.distanceKm - b.distanceKm ||
    a.cityName.localeCompare(b.cityName) ||
    a.planet.localeCompare(b.planet);

  regionalCandidates.sort(byDistance);
  distantCandidates.sort(byDistance);

  const chosen: Candidate[] = [];
  const usedKeys = new Set<string>();
  const usedPlanets = new Set<Planet>();
  const usedCities = new Set<string>();

  const tryPick = (
    pool: Candidate[],
    requireUniquePlanet: boolean,
    requireUniqueCity: boolean,
  ) => {
    for (const cand of pool) {
      if (chosen.length >= 3) return;
      const key = `${cand.cityName}|${cand.planet}|${cand.angle}`;
      if (usedKeys.has(key)) continue;
      if (requireUniquePlanet && usedPlanets.has(cand.planet)) continue;
      if (requireUniqueCity && usedCities.has(cand.cityName)) continue;
      usedKeys.add(key);
      usedPlanets.add(cand.planet);
      usedCities.add(cand.cityName);
      chosen.push(cand);
    }
  };

  // Pass 1: prioritize 3 distinct outer planets across distinct cities (up to 500 km before repeating a planet).
  tryPick(inOrbCandidates, true, true);
  tryPick(regionalCandidates, true, true);
  tryPick(distantCandidates, true, true);
  // Pass 2: allow repeating city if fewer than 3 cities were supplied, still keeping distinct planets.
  tryPick(inOrbCandidates, true, false);
  tryPick(regionalCandidates, true, false);
  tryPick(distantCandidates, true, false);
  // Pass 3: only repeat a planet if fewer than 3 outer planets exist in `transitLines`.
  tryPick(inOrbCandidates, false, true);
  tryPick(regionalCandidates, false, true);
  tryPick(inOrbCandidates, false, false);
  tryPick(regionalCandidates, false, false);
  tryPick(distantCandidates, false, false);

  const usedQuarterIdx = new Set<number>();
  const highlights: (TimingHighlight & { qIdx: number })[] = chosen.map((cand) => {
    let qIdx = OUTER_PLANET_QUARTER_PREF[cand.planet] ?? 0;
    while (usedQuarterIdx.has(qIdx) && qIdx < TIMING_QUARTERS_2026_2027.length - 1) {
      qIdx += 1;
    }
    if (usedQuarterIdx.has(qIdx)) {
      for (let i = 0; i < TIMING_QUARTERS_2026_2027.length; i++) {
        if (!usedQuarterIdx.has(i)) {
          qIdx = i;
          break;
        }
      }
    }
    usedQuarterIdx.add(qIdx);

    const km = Math.round(cand.distanceKm);
    const angleTheme = TIMING_ANGLE_THEME[cand.angle];
    const planetTheme =
      TIMING_THEME_BY_PLANET[cand.planet] ?? 'reflective window for pacing and perspective';
    const descriptor =
      cand.planet === 'Saturn' && cand.angle !== 'IC'
        ? angleTheme
        : cand.tier === 'in-orb'
          ? `${planetTheme}, ${angleTheme}`
          : `${angleTheme} (${planetTheme})`;
    const proximityPhrase =
      cand.tier === 'distant'
        ? `${cand.planet} ${cand.angle} near ${km} km`
        : `${cand.planet} ${cand.angle} within ${km} km`;

    return {
      qIdx,
      quarter: TIMING_QUARTERS_2026_2027[qIdx],
      planet: cand.planet,
      cityName: cand.cityName,
      theme: `${proximityPhrase} — ${descriptor}.`,
    };
  });

  highlights.sort((a, b) => a.qIdx - b.qIdx);
  return highlights.map(({ quarter, planet, cityName, theme }) => ({
    quarter,
    planet,
    cityName,
    theme,
  }));
}

function collectBlockedTokens(city: CityLocation): string[] {
  const blocked = new Set<string>();
  const addPhrases = [city.name, city.country];
  for (const phrase of addPhrases) {
    if (!phrase) continue;
    const cleaned = phrase.toLowerCase().trim();
    if (cleaned.length >= 3) blocked.add(cleaned);
    for (const token of cleaned.split(/[^a-z0-9\u00c0-\u024f]+/i)) {
      if (token.length >= 4) blocked.add(token);
    }
  }
  return [...blocked];
}

function leaksCityIdentity(text: string, blockedTokens: string[]): boolean {
  const lower = text.toLowerCase();
  return blockedTokens.some((tok) => lower.includes(tok));
}

function scrubIdentity(text: string, blockedTokens: string[], fallback: string): string {
  return leaksCityIdentity(text, blockedTokens) ? fallback : text;
}

function inferLatitudeRegion(lat: number): string {
  if (lat >= 45) return 'Northern High-Latitude';
  if (lat >= 23.5) return 'Northern Temperate Belt';
  if (lat > -23.5) return 'Tropical Latitude Band';
  if (lat > -45) return 'Southern Temperate Belt';
  return 'Southern High-Latitude';
}

const LEADING_COMMON_ADJECTIVES = new Set([
  'Four',
  'Warm',
  'Mild',
  'Crisp',
  'Dry',
  'Cool',
  'Hot',
  'Soft',
  'Brisk',
  'Long',
  'Bright',
  'Humid',
  'Temperate',
  'Changeable',
  'Subtropical',
  'Tropical',
  'Sunny',
  'Spring-like',
  'Year-round',
]);

function formatClimateHint(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^([A-Za-z-]+)(\s.*)?$/);
  if (match && LEADING_COMMON_ADJECTIVES.has(match[1])) {
    return `${match[1].toLowerCase()}${match[2] ?? ''}`;
  }
  return trimmed;
}

/**
 * Builds a truthful, non-spoiling mystery teaser for locked ranked destinations (#4–#10).
 * Hints at continent, climate, vibe (preserving proper-noun casing), and exact planetary
 * proximity without leaking city name.
 */
export function buildMysteryTeaser(score: CityScoreResult): MysteryTeaser {
  const { city, influences, closestLine } = score;
  const blocked = collectBlockedTokens(city);

  const rawRegion = city.continent ? city.continent : inferLatitudeRegion(city.lat);
  const regionLabel = scrubIdentity(rawRegion, blocked, inferLatitudeRegion(city.lat));

  const safeClimate =
    city.climate && !leaksCityIdentity(city.climate, blocked)
      ? formatClimateHint(city.climate)
      : null;
  const safeVibe =
    city.vibe && !leaksCityIdentity(city.vibe, blocked)
      ? city.vibe.trim()
      : null;

  const badgeSeen = new Set<string>();
  const planetBadges: { planet: Planet; angle: Angle }[] = [];
  for (const inf of influences) {
    const key = `${inf.planet}-${inf.angle}`;
    if (badgeSeen.has(key)) continue;
    badgeSeen.add(key);
    planetBadges.push({ planet: inf.planet, angle: inf.angle });
    if (planetBadges.length >= 3) break;
  }
  if (planetBadges.length === 0 && closestLine) {
    planetBadges.push({ planet: closestLine.planet, angle: closestLine.angle });
  }

  const descriptorParts: string[] = [];
  if (safeVibe) descriptorParts.push(safeVibe);
  if (safeClimate) descriptorParts.push(safeClimate);

  const descriptorLead =
    descriptorParts.length > 0
      ? descriptorParts.join(' · ')
      : 'Distinctive atmosphere';

  const proximityTail = closestLine
    ? `your ${closestLine.planet} ${closestLine.angle} line passes ${Math.round(closestLine.distanceKm)} km away`
    : 'mapped directly to your birth sky';

  const rawHook = `${descriptorLead} — ${proximityTail}.`;
  const hook = scrubIdentity(rawHook, blocked, `Distinctive destination — ${proximityTail}.`);

  return {
    regionLabel,
    hook,
    planetBadges,
  };
}
