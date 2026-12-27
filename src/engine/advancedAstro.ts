import * as Astronomy from 'astronomy-engine';
import {
  ORB_MAX_KM,
  PLANETS,
  computeBodyEclipticLon,
  computeBodyEquatorial,
  computePlanetaryLines,
  distanceToLineKm,
  normalizeLon,
  orbWeight,
  scoreCity,
  splitAtAntimeridian,
} from './astrocartography';
import { localToUtc } from './timezone';
import type {
  Angle,
  BirthInput,
  BirthdayCityResult,
  CautionCityResult,
  ChartSignature,
  CityLocation,
  CityScoreResult,
  LineInfluence,
  LngLat,
  LocalSpaceRay,
  MysteryTeaser,
  ParanCrossing,
  PersonalTransitWindow,
  Planet,
  PlanetaryLine,
  RelocatedAspect,
  RelocatedChartResult,
  RelocatedDiffResult,
  RelocatedHouseShift,
  RelocatedPlanetPosition,
  SolarReturnResult,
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
  if (
    planet === 'Venus' ||
    planet === 'Jupiter' ||
    planet === 'Sun' ||
    planet === 'Moon' ||
    planet === 'NorthNode'
  ) {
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

interface Bounds {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

interface SegBBox extends Bounds {
  va: Vec3;
  vb: Vec3;
  n: Vec3;
}

// Reject whole runs of neighboring segments before testing individual arcs.
// Never reorder candidates: the first hit wins when two crossings are close.
function indexSegments(line: PlanetaryLine) {
  const boxes = flattenSegmentsWithBBox(line);
  const runs: (Bounds & { start: number; end: number })[] = [];
  for (let start = 0; start < boxes.length; start += 16) {
    const end = Math.min(start + 16, boxes.length);
    let { minLon, maxLon, minLat, maxLat } = boxes[start];
    for (let i = start + 1; i < end; i++) {
      const box = boxes[i];
      minLon = Math.min(minLon, box.minLon);
      maxLon = Math.max(maxLon, box.maxLon);
      minLat = Math.min(minLat, box.minLat);
      maxLat = Math.max(maxLat, box.maxLat);
    }
    runs.push({ start, end, minLon, maxLon, minLat, maxLat });
  }
  return { line, boxes, runs };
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

function disjoint(s1: Bounds, s2: Bounds): boolean {
  return (
    s1.maxLon < s2.minLon - 1e-6 ||
    s2.maxLon < s1.minLon - 1e-6 ||
    s1.maxLat < s2.minLat - 1e-6 ||
    s2.maxLat < s1.minLat - 1e-6
  );
}

/** Exact spherical intersection of two minor great-circle arcs. */
function intersectSegments(s1: SegBBox, s2: SegBBox): LngLat | null {
  if (disjoint(s1, s2)) return null;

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
  const indexed = lines.map(indexSegments);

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
      for (const runA of first.runs) {
        const nearby = second.runs.filter((runB) => !disjoint(runA, runB));
        if (!nearby.length) continue;
        for (let a = runA.start; a < runA.end; a++) {
          const b1 = first.boxes[a];
          for (const runB of nearby) {
            if (disjoint(b1, runB)) continue;
            for (let b = runB.start; b < runB.end; b++) {
              const hit = intersectSegments(b1, second.boxes[b]);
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

/**
 * Fast closed-form Tropical Ascendant & Midheaven calculation from precomputed GMST and obliquity.
 */
function computeAnglesFromSidereal(
  gmstHours: number,
  obliquityDeg: number,
  lat: number,
  lon: number,
): { ascLon: number; mcLon: number; dscLon: number; icLon: number } {
  const lstDeg = norm360(gmstHours * 15 + lon);
  const lst = lstDeg * DEG2RAD;
  const eps = obliquityDeg * DEG2RAD;
  const phi = clamp(lat, -89.9, 89.9) * DEG2RAD;

  const mcLonRaw = Math.atan2(Math.sin(lst), Math.cos(lst) * Math.cos(eps)) * RAD2DEG;
  const mcLon = Number(norm360(mcLonRaw).toFixed(4));
  const icLon = Number(norm360(mcLon + 180).toFixed(4));

  const ascLonRaw =
    Math.atan2(Math.cos(lst), -(Math.sin(eps) * Math.tan(phi) + Math.cos(eps) * Math.sin(lst))) *
    RAD2DEG;
  const ascLon = Number(norm360(ascLonRaw).toFixed(4));
  const dscLon = Number(norm360(ascLon + 180).toFixed(4));

  return { ascLon, mcLon, dscLon, icLon };
}

/**
 * Computes a true Tropical relocated natal chart for any geographic coordinate (lat, lon)
 * at an exact UTC instant using Whole-Sign 12-house assignment across all 12 celestial bodies.
 */
export function computeRelocatedChart(
  utcDate: Date,
  lat: number,
  lon: number,
): RelocatedChartResult {
  const astroTime = new Astronomy.AstroTime(utcDate);
  const gmstHours = Astronomy.SiderealTime(utcDate);
  const obliquityDeg = Astronomy.e_tilt(astroTime).tobl;
  const { ascLon, mcLon, dscLon, icLon } = computeAnglesFromSidereal(
    gmstHours,
    obliquityDeg,
    lat,
    lon,
  );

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
    const eq = computeBodyEquatorial(planet, utcDate, observer);
    const hor = Astronomy.Horizon(utcDate, observer, eq.raHours, eq.decDeg, 'normal');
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
const MODERATE_POWER_CITY_THRESHOLD = 64;
const FALLBACK_POWER_CITY_THRESHOLD = 58;
const TIMING_REGIONAL_ORB_KM = 500;

const HARMONIOUS_SIGNATURE_PLANETS = new Set<Planet>([
  'Sun',
  'Venus',
  'Jupiter',
  'Moon',
  'Mercury',
  'NorthNode',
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
    headline: 'Nothing comes free here—only what you earn twice',
    note: (km) =>
      `Saturn crosses ${km} km from your Midheaven. This city strips away luck and applause to test what you can build when nobody is clapping. Come here to forge mastery—not to catch a break.`,
  },
  'Saturn-IC': {
    headline: 'Home feels heavier than it looks on paper',
    note: (km) =>
      `Saturn sits ${km} km beneath your home meridian. You can build lasting roots here, yet solitude arrives faster than warmth and old family weight surfaces early. Guard your inner circle before signing a long lease.`,
  },
  'Saturn-ASC': {
    headline: 'Every room asks you to prove you belong',
    note: (km) =>
      `Saturn tracks ${km} km from your rising horizon. Small talk falls flat and shortcuts stop working—you grow a formidable spine here, but self-criticism runs loud whenever you forget how to exhale.`,
  },
  'Saturn-DSC': {
    headline: 'Love here demands receipts, not promises',
    note: (km) =>
      `Saturn crosses ${km} km from your Descendant. Casual connections cool fast while serious commitments get stress-tested early. Stay for people who show up in winter, not just sunlit weekends.`,
  },
  'Pluto-MC': {
    headline: 'Ambition turns all-or-nothing overnight',
    note: (km) =>
      `Pluto cuts ${km} km from your Midheaven. Half-hearted careers cannot survive this longitude—power dynamics run close to the surface, pushing you to claim real authority or walk away cleanly.`,
  },
  'Pluto-IC': {
    headline: 'Old ghosts unpack before your suitcases do',
    note: (km) =>
      `Pluto runs ${km} km beneath your roots meridian. You do not come here for an easy escape; buried memories and outgrown chapters rise to be cleared. Deeply liberating when you are ready—exhausting if you only wanted sun.`,
  },
  'Pluto-ASC': {
    headline: 'You walk in and the air shifts',
    note: (km) =>
      `Pluto sits ${km} km from your Ascendant. People react to your presence intensely—drawn in or strangely guarded before you even speak. Powerful for reinvention, tiring when you just want to blend into the street.`,
  },
  'Pluto-DSC': {
    headline: "Relationships here don't stay polite for long",
    note: (km) =>
      `Pluto sits ${km} km from your Descendant. People you meet in this city act as mirrors for everything you usually keep guarded—magnetic, unforgettable, and allergic to half-truths. Bring clear boundaries, or leave the drama to the skyline.`,
  },
  'Mars-MC': {
    headline: 'High voltage for ambition, thin margin for rest',
    note: (km) =>
      `Mars tracks ${km} km from your Midheaven. Momentum hits like espresso—you can ship a year's work in a season, yet friction with rivals or impatience with slow systems spikes fast. Pace the sprint before it paces you.`,
  },
  'Mars-IC': {
    headline: 'Great for momentum. Brutal for rest.',
    note: (km) =>
      `Mars cuts ${km} km beneath your home meridian. Even serene apartments can feel strangely wired here, like your nervous system never fully locks the door at night. Visit for a bold sprint; think twice before signing a two-year lease.`,
  },
  'Mars-ASC': {
    headline: 'Your pulse runs ten beats faster here',
    note: (km) =>
      `Mars crosses ${km} km from your Ascendant. Courage and edge arrive fast, burning off hesitation—yet minor delays spark quick heat. Give that adrenaline a physical track before it picks fights for you.`,
  },
  'Mars-DSC': {
    headline: 'Sparks fly fast—and stay sharp',
    note: (km) =>
      `Mars runs ${km} km from your Descendant. Chemistry and friction share the exact same wire here, drawing bold, unfiltered people who never let you stay passive. Exhilarating when honest; draining when competitive.`,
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
    if (!cityScore.isCrucible && cityScore.overallScore >= POWER_CITY_SCORE_THRESHOLD) continue;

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
    const crucibleBoost = cityScore.isCrucible ? 0.05 : 0;
    const frictionScore = Math.round(
      clamp((0.3 + 0.62 * cappedPeak + stackingBonus + crucibleBoost) * 100, 1, 98),
    );

    const copy = CAUTION_COPY[`${bestLine.planet}-${bestLine.angle}`] ?? {
      headline: 'High-pressure proving ground',
      note: (km: number) =>
        `${formatPlanetName(bestLine!.planet)} crosses ${km} km from your ${bestLine!.angle} angle — this longitude asks for grit and clear boundaries rather than effortless ease.`,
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

  // Prefer distinct planet-angle pairs for the leading summary slots (up to 4, guaranteeing
  // 3 distinct lines for 3-card previews), then fill remaining monograph slots (up to 12+)
  // strictly by highest frictionScore & tightest orb so exact crucible hits are never buried.
  const distinctQuota = Math.min(count, 4);
  const picked: CautionCityResult[] = [];
  const usedIds = new Set<string>();
  const usedLineIds = new Set<string>();

  for (const cand of candidates) {
    if (picked.length >= distinctQuota) break;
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

  picked.sort(
    (a, b) =>
      b.frictionScore - a.frictionScore ||
      a.dominantLine.distanceKm - b.dominantLine.distanceKm ||
      a.city.id.localeCompare(b.city.id),
  );

  return picked;
}

const SIGNATURE_HEADLINES: Record<Planet, Partial<Record<Angle, string>>> = {
  Sun: {
    MC: "You weren't made to stay small in quiet rooms.",
    IC: 'Your real power switches on behind closed doors.',
    ASC: "You don't enter a city to blend into the wallpaper.",
    DSC: 'You recognize yourself brightest across the right table.',
  },
  Moon: {
    MC: 'People trust you because your work has a pulse.',
    IC: "Your compass isn't status; it's where your shoulders finally drop.",
    ASC: 'You read the mood of a street before you check the map.',
    DSC: 'Intimacy is how you measure whether a place is real.',
  },
  Mercury: {
    MC: 'Your voice travels farther the moment you stop editing it down.',
    IC: 'You need a window, a notebook, and space to hear yourself think.',
    ASC: 'You think fastest when the scenery changes.',
    DSC: 'One unforgettable conversation can reroute your whole year.',
  },
  Venus: {
    MC: "Taste is not a hobby for you—it's how you lead.",
    IC: "Beauty isn't vanity; it's how your nervous system exhales.",
    ASC: 'When you stop forcing, the right rooms open on their own.',
    DSC: 'Certain horizons bring the people who finally meet your depth.',
  },
  Mars: {
    MC: 'Comfort bores you faster than hard work ever could.',
    IC: 'You outgrow stagnant walls long before you pack a bag.',
    ASC: 'Action clears your head faster than a month of overthinking.',
    DSC: 'Polite chemistry leaves you cold; you want someone who matches your fire.',
  },
  Jupiter: {
    MC: 'Your life expands the moment you stop sizing it to local limits.',
    IC: 'You need high ceilings, open sky, and room to dream big.',
    ASC: "Strangers hand you doors you didn't even know were unlocked.",
    DSC: 'The right allies double the scale of what you dare imagine.',
  },
  Saturn: {
    MC: "You'd rather build something undeniable than chase quick applause.",
    IC: "Home has never been handed to you—you build it from stone.",
    ASC: "Pressure doesn't break you—it clarifies what stays.",
    DSC: "You'd rather stand alone than entertain half-kept promises.",
  },
  Uranus: {
    MC: 'The script everyone handed you was never built to fit.',
    IC: "Home isn't an address for you—it's freedom with a front door.",
    ASC: 'You wake up clearest the moment routine breaks open.',
    DSC: 'Ordinary company puts you to sleep; you wake up around originals.',
  },
  Neptune: {
    MC: 'Your best work arrives when you trust instinct over formulas.',
    IC: 'Water, twilight, and silence repair what speed wears thin.',
    ASC: 'You feel every city in high definition—choose your atmosphere wisely.',
    DSC: "You don't just meet people; you step inside their whole inner weather.",
  },
  Pluto: {
    MC: "You didn't come here for surface titles—you came to change the room.",
    IC: "Every move you make sheds a skin you've already outlived.",
    ASC: 'Rooms notice you before you speak—and some cities know how to hold that.',
    DSC: 'Surface bonds bore you; you only remember the ones that changed you.',
  },
  Chiron: {
    MC: 'Mastery Forged Through Insight',
    IC: 'What once hurt at home becomes the sanctuary you build for others.',
    ASC: 'Your honesty disarms rooms that rehearsed confidence never reaches.',
    DSC: 'The people who mend you rarely arrive wearing perfection.',
  },
  NorthNode: {
    MC: 'Your next chapter waits outside the reputation you already mastered.',
    IC: 'Direction stops feeling distant the moment you claim where you belong.',
    ASC: "You only meet who you're becoming once you leave the familiar script.",
    DSC: 'Drawn to Fated Alliances',
  },
};

const SIGNATURE_PULL_CLAUSE: Record<Planet, string> = {
  Sun: 'where your work stops hiding behind modesty and catches real light',
  Moon: 'where your nervous system unclenches and daily life feels unmistakably yours',
  Mercury: 'where restlessness sharpens into clarity instead of noise',
  Venus: 'where armor drops and warmth arrives without chasing',
  Mars: 'where hesitation burns off and bold decisions land cleanly',
  Jupiter: 'where horizons widen and luck meets preparation halfway',
  Saturn: 'where discipline turns into lasting authority you can stand on',
  Uranus: 'where stale scripts snap open and reinvention feels natural',
  Neptune: 'where imagination deepens and life recovers its cinematic pulse',
  Pluto: 'where surface clutter burns away and real leverage comes into focus',
  Chiron: 'where hard-won honesty becomes your rarest medicine',
  NorthNode: 'where unfamiliar ground pulls you straight into your next chapter',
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
  const strongSanctuaries = rankedCities.filter(
    (c) => c.overallScore >= POWER_CITY_SCORE_THRESHOLD,
  ).length;
  const nonCrucibleCities = rankedCities.filter(
    (c) => c.city.tier !== 'unfiltered' && !c.isCrucible,
  );
  const moderateSanctuaries = nonCrucibleCities.filter(
    (c) => c.overallScore >= MODERATE_POWER_CITY_THRESHOLD,
  ).length;
  const powerCityCount =
    strongSanctuaries > 0
      ? strongSanctuaries
      : moderateSanctuaries > 0
        ? moderateSanctuaries
        : nonCrucibleCities.filter((c) => c.overallScore >= FALLBACK_POWER_CITY_THRESHOLD).length;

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

  const domLabel = formatPlanetName(dominantPlanet);
  const powerWord = powerCityCount === 1 ? 'power sanctuary' : 'power sanctuaries';
  const cautionWord = cautionCityCount === 1 ? 'crucible zone' : 'crucible zones';
  const paranWord = paranCount === 1 ? 'latitude crossing' : 'latitude crossings';
  const pullClause = SIGNATURE_PULL_CLAUSE[dominantPlanet];

  const subline =
    cautionCityCount > 0
      ? `Your ${domLabel} ${dominantAngle} pull lights up ${powerCityCount} ${powerWord} along the ${primaryCorridor}—places ${pullClause}. Your sky also marks ${cautionCityCount} ${cautionWord} where life asks twice the effort for half the ease.`
      : `Your ${domLabel} ${dominantAngle} pull lights up ${powerCityCount} ${powerWord} along the ${primaryCorridor}—places ${pullClause}, woven across ${paranCount} celestial ${paranWord}.`;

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

const TIMING_VIVID_BY_PAIR: Partial<Record<Planet, Record<Angle, string>>> = {
  Jupiter: {
    MC: 'doors widen around your public work—say yes to the room that felt one size too big',
    IC: 'space opens around home and belonging, offering a lighter floor to stand on',
    ASC: 'a rare stretch of tailwind where bold leaps and fresh introductions land cleanly',
    DSC: 'generous allies and unexpected partnerships stretch the scale of your next move',
  },
  Saturn: {
    MC: 'ambition turns serious—what you build with patience here outlives the season',
    IC: 'roots and private boundaries ask for real architecture instead of makeshift fixes',
    ASC: 'distractions fall away so your time, posture, and standards finally lock in',
    DSC: 'relationships show their real weight—keep what holds under pressure, release what wobbles',
  },
  Uranus: {
    MC: 'a sudden creative pivot shakes loose an outgrown title and opens an original lane',
    IC: 'your definition of home breaks format—flexible stays or an abrupt move feel liberating',
    ASC: 'restless lightning hits your daily rhythm, daring you to shed a stale routine overnight',
    DSC: 'unpredictable people enter sideways and wake up conversations that had gone numb',
  },
  Neptune: {
    MC: 'imagination outruns spreadsheets—art and instinct lead, so put every agreement in writing',
    IC: 'the pull toward water, silence, and deep sleep grows louder than every external errand',
    ASC: 'your radar turns porous and cinematic—guard your morning perimeter so you keep what is yours',
    DSC: 'romantic and creative magnetism runs deep; let steady reality catch up with first impressions',
  },
  Pluto: {
    MC: 'surface ambition burns off, leaving the one calling you can no longer pretend not to want',
    IC: 'old family scripts rise to be retired for good, clearing space for a truer home',
    ASC: 'an irreversible shedding of who you used to perform as in unfamiliar rooms',
    DSC: 'guarded dynamics crack open into raw honesty—bonds either deepen or complete cleanly',
  },
};

/**
 * Computes up to 3 concrete 2026–2027 outer-planet timing highlights matching
 * the user's top cities. When `birthInput` is supplied, derives highlights
 * directly from `computePersonalTransits` (true natal & relocated angle aspects,
 * real month ranges, zero out-of-orb km noise). Without `birthInput`, preserves
 * backward-compatible transit-line proximity ranking.
 */
export function computeTimingHighlights(
  transitLines: PlanetaryLine[],
  topCities: CityScoreResult[],
  birthInput?: BirthInput,
): TimingHighlight[] {
  if (birthInput) {
    const personal = computePersonalTransits(birthInput, topCities, 2026, 2027);
    if (personal.length === 0) return [];

    const picked: PersonalTransitWindow[] = [];
    const usedPlanets = new Set<Planet>();

    for (const win of personal) {
      if (picked.length >= 3) break;
      if (usedPlanets.has(win.transitPlanet)) continue;
      usedPlanets.add(win.transitPlanet);
      picked.push(win);
    }
    if (picked.length < 3) {
      for (const win of personal) {
        if (picked.length >= 3) break;
        if (picked.includes(win)) continue;
        picked.push(win);
      }
    }

    return picked.map((win) => ({
      quarter: win.monthLabel,
      planet: win.transitPlanet,
      cityName: win.cityName ?? topCities[0]?.city.name ?? 'Personal Chart',
      theme: `${win.headline} (${win.orbDeg.toFixed(1)}° orb) — ${win.note}`,
    }));
  }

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
    const descriptor =
      TIMING_VIVID_BY_PAIR[cand.planet]?.[cand.angle] ??
      'a decisive shift in how this longitude meets your timing';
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

const TEASER_EMOTIONAL_HOOK: Record<Planet, Record<Angle, string>> = {
  Sun: {
    MC: 'where you stop shrinking to make rooms comfortable',
    IC: 'where private life glows warmer than public applause',
    ASC: 'where you step outside and feel unmistakably awake',
    DSC: 'where the right company brings your brightest self forward',
  },
  Moon: {
    MC: 'where your work carries an emotional pulse people remember',
    IC: 'where your nervous system unclenches before you even unpack',
    ASC: 'where the light and street cadence feel weirdly familiar',
    DSC: 'where closeness forms without the usual small-talk wall',
  },
  Mercury: {
    MC: 'where your sharpest ideas finally catch an audience',
    IC: 'where racing thoughts settle into pages worth keeping',
    ASC: 'where every walk sparks a conversation that shifts your plans',
    DSC: 'where quick minds meet yours mid-sentence',
  },
  Venus: {
    MC: 'where beauty and taste open doors faster than hustle',
    IC: 'where everyday mornings feel like something you want to keep',
    ASC: 'where your armor drops and ease arrives without chasing',
    DSC: 'where love and warmth meet you halfway instead of making you audition',
  },
  Mars: {
    MC: 'where hesitation burns off and bold work ships fast',
    IC: 'where stagnant routines break open into urgent reinvention',
    ASC: 'where courage spikes the moment your shoes hit the pavement',
    DSC: 'where unfiltered chemistry refuses to stay polite',
  },
  Jupiter: {
    MC: 'where opportunity scales past the ceiling you outgrew',
    IC: 'where life feels roomier, luckier, and strangely generous',
    ASC: "where strangers hand you doors you didn't know were open",
    DSC: 'where allies widen the entire scale of your next chapter',
  },
  Saturn: {
    MC: 'where discipline turns into mastery nobody can take from you',
    IC: 'where solitude strips away clutter until real roots hold',
    ASC: 'where shortcuts vanish and your real spine comes forward',
    DSC: 'where promises get tested until only what is real remains',
  },
  Uranus: {
    MC: 'where a sudden creative turn breaks you out of an old script',
    IC: "where home stops looking like anyone else's blueprint",
    ASC: 'where serendipity rewires your week before you can plan it',
    DSC: 'where eccentric allies rearrange how you see your future',
  },
  Neptune: {
    MC: 'where imagination leads and work feels almost cinematic',
    IC: 'where twilight, water, and silence restore what speed wore down',
    ASC: 'where color, music, and intuition register twice as vividly',
    DSC: 'where unspoken tenderness pulls you past ordinary defenses',
  },
  Pluto: {
    MC: 'where surface titles fall away and real leverage begins',
    IC: 'where an old chapter closes cleanly so a deeper life starts',
    ASC: 'where rooms feel your presence before you say a word',
    DSC: 'where magnetic encounters rewrite what you thought you wanted',
  },
  Chiron: {
    MC: 'where hard-won truth turns into your most trusted voice',
    IC: 'where an old ache finally softens into genuine sanctuary',
    ASC: 'where dropping the armor draws out startling warmth',
    DSC: 'where candid mirrors mend patterns you carried for years',
  },
  NorthNode: {
    MC: 'where a calling waits just past what you already mastered',
    IC: 'where future belonging pulls harder than familiar habits',
    ASC: "where you meet the version of yourself you've been circling",
    DSC: 'where fateful allies bend the arc of your next five years',
  },
};

/**
 * Builds a truthful, non-spoiling mystery teaser for locked ranked destinations (#4–#20).
 * Hints at continent, climate, vibe (preserving proper-noun casing), and exact planetary
 * proximity with an evocative emotional hook without leaking city name.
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

  const leadLine = influences[0] ?? closestLine;
  const emotionalPull = leadLine
    ? TEASER_EMOTIONAL_HOOK[leadLine.planet][leadLine.angle]
    : 'mapped directly to an uncluttered stretch of your birth sky';

  const proximityTail = leadLine
    ? `${formatPlanetName(leadLine.planet)} ${leadLine.angle} (${Math.round(leadLine.distanceKm)} km) — ${emotionalPull}`
    : emotionalPull;

  const rawHook =
    descriptorParts.length > 0
      ? `${descriptorParts.join(' · ')} · ${proximityTail}.`
      : `Hidden horizon · ${proximityTail}.`;
  const hook = scrubIdentity(rawHook, blocked, `Hidden horizon · ${proximityTail}.`);

  return {
    regionLabel,
    hook,
    planetBadges,
  };
}

// ============================================================================
// V5 Engine: Personal Month-by-Month Transits, Relocated Diff & Solar Return
// ============================================================================

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const TRANSIT_ASPECTS: readonly {
  name: PersonalTransitWindow['aspect'];
  angleDeg: number;
  weight: number;
}[] = [
  { name: 'conjunction', angleDeg: 0, weight: 1.3 },
  { name: 'opposition', angleDeg: 180, weight: 1.12 },
  { name: 'trine', angleDeg: 120, weight: 1.08 },
  { name: 'square', angleDeg: 90, weight: 1.05 },
] as const;

const PERSONAL_TRANSIT_ORB_DEG = 2.0;

const NATAL_TARGET_WEIGHT: Record<Planet, number> = {
  Sun: 1.35,
  Moon: 1.3,
  Venus: 1.22,
  Mars: 1.12,
  Mercury: 1.1,
  Jupiter: 1.15,
  Saturn: 1.15,
  NorthNode: 1.08,
  Chiron: 1.02,
  Uranus: 0.92,
  Neptune: 0.9,
  Pluto: 0.95,
};

const TRANSIT_PLANET_WEIGHT: Partial<Record<Planet, number>> = {
  Jupiter: 1.18,
  Saturn: 1.16,
  Pluto: 1.12,
  Uranus: 1.06,
  Neptune: 1.02,
};

function formatPlanetName(planet: Planet): string {
  return planet === 'NorthNode' ? 'North Node' : planet;
}

function shortestAngularSeparation(lonA: number, lonB: number): number {
  const diff = Math.abs(norm360(lonA) - norm360(lonB));
  return diff > 180 ? 360 - diff : diff;
}

function formatMonthRangeLabel(
  startYear: number,
  startMonthIdx: number,
  endYear: number,
  endMonthIdx: number,
): string {
  if (startYear === endYear && startMonthIdx === endMonthIdx) {
    return `${MONTH_SHORT[startMonthIdx]} ${startYear}`;
  }
  if (startYear === endYear) {
    return `${MONTH_SHORT[startMonthIdx]}–${MONTH_SHORT[endMonthIdx]} ${startYear}`;
  }
  return `${MONTH_SHORT[startMonthIdx]} ${startYear}–${MONTH_SHORT[endMonthIdx]} ${endYear}`;
}

function classifyTransitTone(
  transitPlanet: Planet,
  aspect: PersonalTransitWindow['aspect'],
): PersonalTransitWindow['tone'] {
  if (aspect === 'trine') return 'harmonious';
  if (aspect === 'conjunction') {
    if (transitPlanet === 'Jupiter') return 'harmonious';
    if (transitPlanet === 'Neptune') return 'nuanced';
    return 'dynamic';
  }
  // square / opposition
  if (transitPlanet === 'Jupiter' || transitPlanet === 'Neptune') return 'nuanced';
  return 'dynamic';
}

const TRANSIT_PLANET_HEADLINE: Partial<
  Record<Planet, Record<PersonalTransitWindow['aspect'], string>>
> = {
  Jupiter: {
    conjunction: 'A Door Swings Wide',
    trine: 'Tailwind & Opening',
    square: 'Outgrowing the Old Scale',
    opposition: 'Horizon Expansion Mirror',
  },
  Saturn: {
    conjunction: 'Building What Endures',
    trine: 'Steady Spine & Mastery',
    square: 'The Honesty Checkpoint',
    opposition: 'Reality Meets Commitment',
  },
  Uranus: {
    conjunction: 'Lightning Breaks the Script',
    trine: 'Electric Fresh Air',
    square: 'Restless Course Correction',
    opposition: 'Waking Up Through Contrast',
  },
  Neptune: {
    conjunction: 'The Veil Thins',
    trine: 'Deep Creative Current',
    square: 'Separating Dream From Fog',
    opposition: 'Mirror of Longing',
  },
  Pluto: {
    conjunction: 'Point of No Return',
    trine: 'Claiming Deeper Power',
    square: 'Shedding What No Longer Fits',
    opposition: 'Truth Under Pressure',
  },
};

const TRANSIT_PLANET_ASPECT_FEEL: Partial<
  Record<Planet, Record<PersonalTransitWindow['aspect'], string>>
> = {
  Jupiter: {
    conjunction: 'opportunities arrive faster than caution can talk you out of them—say yes while the timing is warm',
    trine: 'momentum flows with unusual ease, rewarding bold pitches, travel, and generous leaps',
    square: 'your current container starts feeling one size too small; stretch boldly while keeping the numbers honest',
    opposition: 'other people and wider horizons mirror back how much bigger your life is ready to get',
  },
  Saturn: {
    conjunction: 'half-measures stop working so you can lay a foundation that holds for the next decade',
    trine: 'patient effort finally clicks into visible proof—steady promises compound cleanly here',
    square: 'friction exposes where you have over-given or under-structured; trim the excess and keep the steel',
    opposition: 'outside pressure tests what you truly stand behind—meet it with calm facts, not panic',
  },
  Uranus: {
    conjunction: "an overdue pivot clicks overnight, trading predictability for air you didn't realize you were starving for",
    trine: 'original ideas and unscripted detours land cleanly without uprooting your whole foundation',
    square: 'boredom turns loud; something rigid is ready to be rewritten before it snaps on its own',
    opposition: 'unexpected encounters jolt stale patterns awake and show you a freer way to move',
  },
  Neptune: {
    conjunction: 'intuition, art, and emotional porosity peak—let wonder breathe while keeping real agreements on paper',
    trine: 'creative flow softens hard edges, making music, water, and open time feel deeply clarifying',
    square: 'glamour fades where you need clarity; ask direct questions before betting on a mirage',
    opposition: 'longing rises in sharp relief, revealing where fantasy needs to meet lived reality',
  },
  Pluto: {
    conjunction: 'surface clutter strips away until only undeniable truth and real leverage remain',
    trine: 'deep resolve steadies beneath the surface, letting you move heavy pieces without drama',
    square: 'power struggles or stale loyalties hit their expiry date—release what drains you and reclaim your voltage',
    opposition: 'intense mirrors show where you handed away agency, inviting a cleaner, stronger stance',
  },
};

function buildPersonalTransitCopy(
  transitPlanet: Planet,
  aspect: PersonalTransitWindow['aspect'],
  targetLabel: string,
  targetType: 'natal-planet' | 'relocated-angle',
  cityName: string | undefined,
  orbDeg: number,
  monthLabel: string,
): { headline: string; note: string } {
  const baseHeadline =
    TRANSIT_PLANET_HEADLINE[transitPlanet]?.[aspect] ??
    `${transitPlanet} ${aspect} ${targetLabel}`;
  const orbText = `${orbDeg.toFixed(1)}° orb`;
  const aspectWord =
    aspect === 'conjunction'
      ? 'meets'
      : aspect === 'trine'
        ? 'opens cleanly to'
        : aspect === 'square'
          ? 'pressures'
          : 'faces across from';
  const feel =
    TRANSIT_PLANET_ASPECT_FEEL[transitPlanet]?.[aspect] ??
    'a genuine turning point keyed directly to your natal sky';

  if (targetType === 'relocated-angle' && cityName) {
    const headline = `${baseHeadline} in ${cityName}`;
    const note = `During ${monthLabel}, transiting ${transitPlanet} ${aspectWord} your ${cityName} ${targetLabel} (${orbText}): ${feel}.`;
    return { headline, note };
  }

  const headline = `${baseHeadline} · ${targetLabel}`;
  const note = `Across ${monthLabel}, transiting ${transitPlanet} ${aspectWord} your ${targetLabel} (${orbText}): ${feel}.`;
  return { headline, note };
}

/**
 * Computes true personal month-by-month outer-planet transits (Jupiter, Saturn,
 * Uranus, Neptune, Pluto) across `startYear..endYear` (15th of each month)
 * against the user's real natal planet longitudes and top 10 cities' relocated
 * ASC/MC/DSC/IC longitudes within <= 2.0° orb.
 * Merges consecutive active months into clean ranges and returns 6–12 distinct,
 * high-significance personal timing windows.
 */
export function computePersonalTransits(
  birthInput: BirthInput,
  topCities: CityScoreResult[],
  startYear: number = 2026,
  endYear: number = 2027,
): PersonalTransitWindow[] {
  if (endYear < startYear) return [];

  const { utcDate } = localToUtc(birthInput.birthDate, birthInput.birthTime, birthInput.tz);
  const astroTime = new Astronomy.AstroTime(utcDate);
  const gmstHours = Astronomy.SiderealTime(utcDate);
  const obliquityDeg = Astronomy.e_tilt(astroTime).tobl;

  interface TargetPoint {
    key: string;
    targetLabel: string;
    targetType: 'natal-planet' | 'relocated-angle';
    lon: number;
    weight: number;
    cityId?: string;
    cityName?: string;
    axis?: 'ASC-DSC' | 'MC-IC';
    angle?: Angle;
  }

  const targets: TargetPoint[] = [];

  for (const planet of PLANETS) {
    const lon = computeBodyEclipticLon(planet, utcDate);
    targets.push({
      key: `natal:${planet}`,
      targetLabel: `Natal ${formatPlanetName(planet)}`,
      targetType: 'natal-planet',
      lon,
      weight: NATAL_TARGET_WEIGHT[planet] ?? 1.0,
    });
  }

  const citySlice = topCities.slice(0, 10);
  citySlice.forEach((entry, rankIdx) => {
    const { ascLon, mcLon, dscLon, icLon } = computeAnglesFromSidereal(
      gmstHours,
      obliquityDeg,
      entry.city.lat,
      entry.city.lon,
    );
    const rankFactor = 1.18 - rankIdx * 0.03;
    const angleDefs: { angle: Angle; lon: number; axis: 'ASC-DSC' | 'MC-IC'; mult: number }[] = [
      { angle: 'MC', lon: mcLon, axis: 'MC-IC', mult: 1.08 },
      { angle: 'ASC', lon: ascLon, axis: 'ASC-DSC', mult: 1.06 },
      { angle: 'DSC', lon: dscLon, axis: 'ASC-DSC', mult: 0.98 },
      { angle: 'IC', lon: icLon, axis: 'MC-IC', mult: 0.96 },
    ];
    for (const def of angleDefs) {
      targets.push({
        key: `city:${entry.city.id}:${def.angle}`,
        targetLabel: `Relocated ${def.angle}`,
        targetType: 'relocated-angle',
        lon: def.lon,
        weight: rankFactor * def.mult,
        cityId: entry.city.id,
        cityName: entry.city.name,
        axis: def.axis,
        angle: def.angle,
      });
    }
  });

  // Step month-by-month across Jan startYear – Dec endYear (15th of each month).
  interface MonthHit {
    monthOrdinal: number;
    year: number;
    monthIdx: number;
    orbDeg: number;
  }

  interface HitSeries {
    transitPlanet: Planet;
    aspect: PersonalTransitWindow['aspect'];
    aspectWeight: number;
    target: TargetPoint;
    months: MonthHit[];
  }

  const seriesMap = new Map<string, HitSeries>();

  let monthOrdinal = 0;
  for (let year = startYear; year <= endYear; year++) {
    for (let monthIdx = 0; monthIdx < 12; monthIdx++) {
      const sampleDate = new Date(Date.UTC(year, monthIdx, 15, 12, 0, 0));

      for (const tp of DEFAULT_TRANSIT_PLANETS) {
        const transitLon = computeBodyEclipticLon(tp, sampleDate);

        for (const target of targets) {
          const sep = shortestAngularSeparation(transitLon, target.lon);
          let bestAspect: (typeof TRANSIT_ASPECTS)[number] | null = null;
          let bestOrb = Infinity;

          for (const asp of TRANSIT_ASPECTS) {
            const orb = Math.abs(sep - asp.angleDeg);
            if (orb <= PERSONAL_TRANSIT_ORB_DEG && orb < bestOrb) {
              bestOrb = orb;
              bestAspect = asp;
            }
          }

          if (!bestAspect) continue;

          // Deduplicate relocated axis reflections (e.g. opposition DSC === conjunction ASC;
          // square DSC === square ASC; opposition IC === conjunction MC; square IC === square MC).
          if (target.targetType === 'relocated-angle') {
            if (bestAspect.name === 'opposition') continue;
            if (bestAspect.name === 'square' && (target.angle === 'DSC' || target.angle === 'IC')) {
              continue;
            }
          }

          const seriesKey = `${tp}|${bestAspect.name}|${target.key}`;
          let series = seriesMap.get(seriesKey);
          if (!series) {
            series = {
              transitPlanet: tp,
              aspect: bestAspect.name,
              aspectWeight: bestAspect.weight,
              target,
              months: [],
            };
            seriesMap.set(seriesKey, series);
          }
          series.months.push({
            monthOrdinal,
            year,
            monthIdx,
            orbDeg: bestOrb,
          });
        }
      }

      monthOrdinal += 1;
    }
  }

  // Merge consecutive months into contiguous windows and keep the tightest pass per unique series.
  interface ScoredWindow {
    window: PersonalTransitWindow;
    significance: number;
    startOrdinal: number;
    dedupeTopicKey: string;
  }

  const candidates: ScoredWindow[] = [];

  for (const series of seriesMap.values()) {
    const runs: MonthHit[][] = [];
    let currentRun: MonthHit[] = [];

    for (const hit of series.months) {
      if (
        currentRun.length === 0 ||
        hit.monthOrdinal === currentRun[currentRun.length - 1].monthOrdinal + 1
      ) {
        currentRun.push(hit);
      } else {
        runs.push(currentRun);
        currentRun = [hit];
      }
    }
    if (currentRun.length > 0) runs.push(currentRun);

    // Choose the single tightest contiguous pass for this unique transit-aspect-target series.
    let bestRun = runs[0];
    let bestMinOrb = Math.min(...bestRun.map((m) => m.orbDeg));
    for (let i = 1; i < runs.length; i++) {
      const runOrb = Math.min(...runs[i].map((m) => m.orbDeg));
      if (
        runOrb < bestMinOrb - 1e-6 ||
        (Math.abs(runOrb - bestMinOrb) <= 1e-6 && runs[i].length > bestRun.length)
      ) {
        bestRun = runs[i];
        bestMinOrb = runOrb;
      }
    }

    const first = bestRun[0];
    const last = bestRun[bestRun.length - 1];
    const monthLabel = formatMonthRangeLabel(
      first.year,
      first.monthIdx,
      last.year,
      last.monthIdx,
    );
    const startIso = new Date(Date.UTC(first.year, first.monthIdx, 1, 0, 0, 0)).toISOString();
    const endIso = new Date(Date.UTC(last.year, last.monthIdx + 1, 0, 23, 59, 59)).toISOString();
    const orbDeg = Number(bestMinOrb.toFixed(2));
    const tone = classifyTransitTone(series.transitPlanet, series.aspect);
    const { headline, note } = buildPersonalTransitCopy(
      series.transitPlanet,
      series.aspect,
      series.target.targetLabel,
      series.target.targetType,
      series.target.cityName,
      orbDeg,
      monthLabel,
    );

    const tightness = (PERSONAL_TRANSIT_ORB_DEG + 0.15 - orbDeg) / (PERSONAL_TRANSIT_ORB_DEG + 0.15);
    const planetW = TRANSIT_PLANET_WEIGHT[series.transitPlanet] ?? 1.0;
    const durationBoost = 1 + Math.min(0.18, (bestRun.length - 1) * 0.04);
    const significance = tightness * planetW * series.aspectWeight * series.target.weight * durationBoost;

    const idSlug = [
      series.transitPlanet.toLowerCase(),
      series.aspect,
      series.target.key.replace(/[^a-z0-9]+/gi, '-').toLowerCase(),
      `${first.year}-${String(first.monthIdx + 1).padStart(2, '0')}`,
    ].join('_');

    candidates.push({
      window: {
        id: idSlug,
        monthLabel,
        startIso,
        endIso,
        transitPlanet: series.transitPlanet,
        aspect: series.aspect,
        targetLabel: series.target.targetLabel,
        targetType: series.target.targetType,
        ...(series.target.cityId ? { cityId: series.target.cityId } : {}),
        ...(series.target.cityName ? { cityName: series.target.cityName } : {}),
        orbDeg,
        tone,
        headline,
        note,
      },
      significance,
      startOrdinal: first.monthOrdinal,
      dedupeTopicKey: `${series.transitPlanet}|${series.aspect}|${series.target.targetLabel}`,
    });
  }

  candidates.sort(
    (a, b) =>
      b.significance - a.significance ||
      a.window.orbDeg - b.window.orbDeg ||
      a.startOrdinal - b.startOrdinal ||
      a.window.id.localeCompare(b.window.id),
  );

  // Curate 6–12 distinct, balanced windows across transit planets, natal targets, and top cities.
  const MAX_WINDOWS = 12;
  const picked: ScoredWindow[] = [];
  const pickedIds = new Set<string>();
  const planetCounts = new Map<Planet, number>();
  const cityCounts = new Map<string, number>();
  const topicCounts = new Map<string, number>();
  let natalCount = 0;
  let cityAngleCount = 0;

  const canPick = (
    item: ScoredWindow,
    maxPerPlanet: number,
    maxPerCity: number,
    maxNatal: number,
    maxCityAngle: number,
    uniqueTopic: boolean,
  ): boolean => {
    if (pickedIds.has(item.window.id)) return false;
    const pCount = planetCounts.get(item.window.transitPlanet) ?? 0;
    if (pCount >= maxPerPlanet) return false;
    if (uniqueTopic && (topicCounts.get(item.dedupeTopicKey) ?? 0) >= 1) return false;
    if (item.window.targetType === 'natal-planet') {
      if (natalCount >= maxNatal) return false;
    } else {
      if (cityAngleCount >= maxCityAngle) return false;
      if (item.window.cityId && (cityCounts.get(item.window.cityId) ?? 0) >= maxPerCity) {
        return false;
      }
    }
    return true;
  };

  const accept = (item: ScoredWindow) => {
    picked.push(item);
    pickedIds.add(item.window.id);
    planetCounts.set(
      item.window.transitPlanet,
      (planetCounts.get(item.window.transitPlanet) ?? 0) + 1,
    );
    topicCounts.set(item.dedupeTopicKey, (topicCounts.get(item.dedupeTopicKey) ?? 0) + 1);
    if (item.window.targetType === 'natal-planet') {
      natalCount += 1;
    } else {
      cityAngleCount += 1;
      if (item.window.cityId) {
        cityCounts.set(item.window.cityId, (cityCounts.get(item.window.cityId) ?? 0) + 1);
      }
    }
  };

  // Pass 1: Strict diversity (balanced natal + relocated city angles, <=3/planet, <=1/city, unique topic).
  for (const cand of candidates) {
    if (picked.length >= MAX_WINDOWS) break;
    if (canPick(cand, 3, 1, 7, 5, true)) accept(cand);
  }
  // Pass 2: Relax city/natal split slightly while keeping strong variety.
  for (const cand of candidates) {
    if (picked.length >= MAX_WINDOWS) break;
    if (canPick(cand, 4, 2, 10, 8, true)) accept(cand);
  }
  // Pass 3: Fill remaining up to 12 if needed.
  for (const cand of candidates) {
    if (picked.length >= MAX_WINDOWS) break;
    if (canPick(cand, 6, 4, 12, 12, false)) accept(cand);
  }

  picked.sort(
    (a, b) =>
      b.significance - a.significance ||
      a.window.orbDeg - b.window.orbDeg ||
      a.startOrdinal - b.startOrdinal ||
      a.window.id.localeCompare(b.window.id),
  );

  return picked.map((p) => p.window);
}

const HOUSE_THEMES: Record<number, string> = {
  1: 'identity, presence & fresh starts',
  2: 'resources, self-worth & material steadiness',
  3: 'voice, writing & local exchange',
  4: 'home, ancestry & private sanctuary',
  5: 'creativity, romance & play',
  6: 'daily rhythm, health & devotion',
  7: 'partnership, magnetism & alliance',
  8: 'depth, shared trust & alchemy',
  9: 'horizons, travel & meaning',
  10: 'calling, authority & public visibility',
  11: 'community, allies & future vision',
  12: 'solitude, intuition & deep exhale',
};

const ANGULAR_HOUSES = new Set<number>([1, 4, 7, 10]);
const HIDDEN_CADENT_HOUSES = new Set<number>([6, 8, 12]);

const KEY_SHIFT_PLANET_PRIORITY: Record<Planet, number> = {
  Sun: 12,
  Moon: 11,
  Venus: 10,
  Jupiter: 9,
  Mercury: 8,
  Mars: 7,
  NorthNode: 6,
  Saturn: 5,
  Chiron: 4,
  Uranus: 3,
  Neptune: 2,
  Pluto: 1,
};

const RELOCATED_ASPECT_DEFS: readonly {
  name: RelocatedAspect['aspect'];
  angleDeg: number;
}[] = [
  { name: 'conjunction', angleDeg: 0 },
  { name: 'sextile', angleDeg: 60 },
  { name: 'square', angleDeg: 90 },
  { name: 'trine', angleDeg: 120 },
  { name: 'opposition', angleDeg: 180 },
] as const;

const RELOCATED_ASPECT_ORB_DEG = 5.0;

function formatOrdinalHouse(h: number): string {
  if (h === 1) return '1st';
  if (h === 2) return '2nd';
  if (h === 3) return '3rd';
  return `${h}th`;
}

/**
 * Computes the complete Natal → Relocated Whole-Sign chart comparison for any
 * target destination, including Rising sign shift, all 12 house shifts, key
 * angular/cadent breakthroughs, and tight (<= 5°) relocated aspect chords.
 */
export function computeRelocatedDiff(
  birthInput: BirthInput,
  targetLat: number,
  targetLon: number,
): RelocatedDiffResult {
  const { utcDate } = localToUtc(birthInput.birthDate, birthInput.birthTime, birthInput.tz);
  const natalLat = birthInput.lat ?? 0;
  const natalLon = birthInput.lon ?? 0;

  const natalChart = computeRelocatedChart(utcDate, natalLat, natalLon);
  const relocatedChart = computeRelocatedChart(utcDate, targetLat, targetLon);

  const risingShiftLabel =
    natalChart.ascSign === relocatedChart.ascSign
      ? `${natalChart.ascSign} Rising (Steady)`
      : `${natalChart.ascSign} Rising → ${relocatedChart.ascSign} Rising`;

  const natalByPlanet = new Map<Planet, RelocatedPlanetPosition>(
    natalChart.planets.map((p) => [p.planet, p]),
  );

  const shifts: RelocatedHouseShift[] = relocatedChart.planets.map((relPos) => {
    const natPos = natalByPlanet.get(relPos.planet)!;
    const natalHouse = natPos.house;
    const relocatedHouse = relPos.house;
    const shifted = natalHouse !== relocatedHouse;
    const label = formatPlanetName(relPos.planet);
    const theme = HOUSE_THEMES[relocatedHouse] ?? 'relocated focus';

    let summary: string;
    if (!shifted) {
      summary = `${label} stays anchored in your ${formatOrdinalHouse(relocatedHouse)} house (${theme}).`;
    } else if (HIDDEN_CADENT_HOUSES.has(natalHouse) && ANGULAR_HOUSES.has(relocatedHouse)) {
      summary = `${label} steps out of the hidden ${formatOrdinalHouse(natalHouse)} house onto the angular ${formatOrdinalHouse(relocatedHouse)} house stage (${theme}).`;
    } else if (ANGULAR_HOUSES.has(relocatedHouse)) {
      summary = `${label} moves from the ${formatOrdinalHouse(natalHouse)} into the angular ${formatOrdinalHouse(relocatedHouse)} house (${theme}).`;
    } else if (HIDDEN_CADENT_HOUSES.has(natalHouse)) {
      summary = `${label} lifts out of the ${formatOrdinalHouse(natalHouse)} house into the ${formatOrdinalHouse(relocatedHouse)} house (${theme}).`;
    } else {
      summary = `${label} shifts from the ${formatOrdinalHouse(natalHouse)} house to the ${formatOrdinalHouse(relocatedHouse)} house (${theme}).`;
    }

    return {
      planet: relPos.planet,
      natalHouse,
      relocatedHouse,
      shifted,
      summary,
    };
  });

  const keyShifts = shifts
    .filter(
      (s) =>
        s.shifted &&
        (ANGULAR_HOUSES.has(s.relocatedHouse) || HIDDEN_CADENT_HOUSES.has(s.natalHouse)),
    )
    .sort((a, b) => {
      const score = (s: RelocatedHouseShift) => {
        const enterAngular = ANGULAR_HOUSES.has(s.relocatedHouse) ? 2 : 0;
        const exitHidden = HIDDEN_CADENT_HOUSES.has(s.natalHouse) ? 1 : 0;
        return (enterAngular + exitHidden) * 100 + (KEY_SHIFT_PLANET_PRIORITY[s.planet] ?? 0);
      };
      return score(b) - score(a) || a.planet.localeCompare(b.planet);
    });

  // Pairwise major aspects (<= 5° orb) for wheel aspect chords.
  const aspects: RelocatedAspect[] = [];
  const pts = relocatedChart.planets;
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i];
      const b = pts[j];
      const sep = shortestAngularSeparation(a.eclipticLon, b.eclipticLon);

      let matched: (typeof RELOCATED_ASPECT_DEFS)[number] | null = null;
      let minOrb = Infinity;
      for (const def of RELOCATED_ASPECT_DEFS) {
        const orb = Math.abs(sep - def.angleDeg);
        if (orb <= RELOCATED_ASPECT_ORB_DEG && orb < minOrb) {
          minOrb = orb;
          matched = def;
        }
      }

      if (!matched) continue;

      const tone: RelocatedAspect['tone'] =
        matched.name === 'trine' || matched.name === 'sextile'
          ? 'harmonious'
          : matched.name === 'square' || matched.name === 'opposition'
            ? 'dynamic'
            : classifyParanTone(a.planet, b.planet);

      aspects.push({
        planetA: a.planet,
        planetB: b.planet,
        aspect: matched.name,
        orbDeg: Number(minOrb.toFixed(2)),
        tone,
      });
    }
  }

  aspects.sort(
    (a, b) =>
      a.orbDeg - b.orbDeg ||
      a.planetA.localeCompare(b.planetA) ||
      a.planetB.localeCompare(b.planetB),
  );

  return {
    natalChart,
    relocatedChart,
    risingShiftLabel,
    shifts,
    keyShifts,
    aspects,
  };
}

/**
 * Binary-searches (40 iterations, < 0.001° precision) the exact UTC instant in
 * `targetYear` when the transiting Tropical Sun returns to `natalSunLon`, then
 * computes all 48 Solar Return astrocartography lines at that exact instant.
 */
export function computeSolarReturnUtc(
  natalUtc: Date,
  targetYear: number,
): SolarReturnResult {
  const natalSunLon = norm360(Astronomy.SunPosition(natalUtc).elon);

  // Start near the calendar birthday in targetYear and bracket ±4 days (strictly spans ±3.9°).
  const centerMs = Date.UTC(
    targetYear,
    natalUtc.getUTCMonth(),
    natalUtc.getUTCDate(),
    natalUtc.getUTCHours(),
    natalUtc.getUTCMinutes(),
    natalUtc.getUTCSeconds(),
  );
  const fourDaysMs = 4 * 86_400_000;
  let lowMs = centerMs - fourDaysMs;
  let highMs = centerMs + fourDaysMs;

  // Ensure signed delta is negative at lowMs and positive at highMs even near edge leap dates.
  const sunDeltaAt = (ms: number): number => {
    const lon = norm360(Astronomy.SunPosition(new Date(ms)).elon);
    return shortestDeltaLon(natalSunLon, lon);
  };

  while (sunDeltaAt(lowMs) > 0) lowMs -= 2 * 86_400_000;
  while (sunDeltaAt(highMs) < 0) highMs += 2 * 86_400_000;

  for (let iter = 0; iter < 40; iter++) {
    const midMs = 0.5 * (lowMs + highMs);
    const delta = sunDeltaAt(midMs);
    if (delta < 0) {
      lowMs = midMs;
    } else {
      highMs = midMs;
    }
  }

  const returnUtc = new Date(Math.round(0.5 * (lowMs + highMs)));
  const returnSunLon = norm360(Astronomy.SunPosition(returnUtc).elon);
  const lines = computePlanetaryLines(returnUtc);

  return {
    returnYear: targetYear,
    returnUtc,
    returnUtcIso: returnUtc.toISOString(),
    natalSunLon: Number(natalSunLon.toFixed(6)),
    returnSunLon: Number(returnSunLon.toFixed(6)),
    lines,
  };
}

export type BirthdayFocus = 'overall' | 'love' | 'career' | 'abundance' | 'peace';

const BIRTHDAY_PLANET_BONUS: Record<BirthdayFocus, Partial<Record<Planet, number>>> = {
  overall: {
    Jupiter: 20,
    Venus: 17,
    Sun: 16,
    NorthNode: 11,
    Moon: 9,
    Mercury: 6,
    Chiron: 5,
    Saturn: -22,
    Pluto: -20,
    Mars: -16,
    Uranus: -4,
    Neptune: 2,
  },
  love: {
    Venus: 26,
    Moon: 16,
    Jupiter: 14,
    NorthNode: 12,
    Sun: 10,
    Chiron: 8,
    Neptune: 6,
    Saturn: -24,
    Pluto: -18,
    Mars: -15,
    Uranus: -8,
  },
  career: {
    Sun: 24,
    Jupiter: 22,
    NorthNode: 15,
    Mercury: 12,
    Venus: 10,
    Saturn: -16,
    Pluto: -16,
    Mars: -14,
    Neptune: -6,
  },
  abundance: {
    Jupiter: 28,
    Venus: 20,
    Sun: 14,
    NorthNode: 10,
    Mercury: 8,
    Saturn: -22,
    Pluto: -18,
    Mars: -16,
    Neptune: -6,
  },
  peace: {
    Moon: 24,
    Venus: 22,
    Chiron: 16,
    Jupiter: 14,
    Neptune: 10,
    Sun: 8,
    Saturn: -24,
    Pluto: -24,
    Mars: -22,
    Uranus: -14,
  },
};

const BIRTHDAY_ANGLE_MULT: Record<BirthdayFocus, Record<Angle, number>> = {
  overall: { MC: 1.15, ASC: 1.18, DSC: 1.08, IC: 1.02 },
  love: { DSC: 1.32, ASC: 1.15, IC: 1.12, MC: 0.88 },
  career: { MC: 1.35, ASC: 1.18, DSC: 0.92, IC: 0.85 },
  abundance: { MC: 1.24, ASC: 1.18, DSC: 1.08, IC: 1.0 },
  peace: { IC: 1.32, DSC: 1.12, ASC: 1.02, MC: 0.86 },
};

const BIRTHDAY_HEADLINE_BY_PLANET: Record<Planet, string> = {
  Jupiter: 'A Year That Refuses Small Ceilings',
  Venus: 'A Year of Sweetness & Magnetism',
  Sun: 'A Year You Step Into Full Light',
  Moon: 'A Year That Feels Like Coming Home',
  Mercury: 'A Year of Sharp Turns & Big Conversations',
  NorthNode: 'A Year That Rewrites Your Trajectory',
  Chiron: 'A Year Old Weight Turns to Wisdom',
  Neptune: 'A Year of Intuition & Creative Drift',
  Uranus: 'A Year You Break the Old Script',
  Mars: 'A Year of Unapologetic Momentum',
  Saturn: 'A Year Built on Solid Stone',
  Pluto: 'A Year of Unflinching Reinvention',
};

const BIRTHDAY_FOCUS_PHRASE: Record<BirthdayFocus, string> = {
  overall: 'a solar year that feels genuinely alive',
  love: 'magnetism, tenderness, and real reciprocity',
  career: 'undeniable visibility and career momentum',
  abundance: 'wider doors and tangible expansion',
  peace: 'nervous-system calm and emotional room to breathe',
};

/**
 * Scores all destination cities for a Relocated Solar Return ("Birthday Map"),
 * emphasizing Jupiter/Venus/Sun angular peaks according to `focus` and penalizing
 * Saturn/Mars/Pluto angular friction. Returns all cities sorted descending by `birthdayScore`.
 */
export function computeBirthdayCities(
  solarReturn: SolarReturnResult,
  cities: CityLocation[],
  focus: BirthdayFocus = 'overall',
): BirthdayCityResult[] {
  if (cities.length === 0) return [];

  const astroTime = new Astronomy.AstroTime(solarReturn.returnUtc);
  const gmstHours = Astronomy.SiderealTime(solarReturn.returnUtc);
  const obliquityDeg = Astronomy.e_tilt(astroTime).tobl;

  const planetWeights = BIRTHDAY_PLANET_BONUS[focus];
  const angleMults = BIRTHDAY_ANGLE_MULT[focus];

  const results: BirthdayCityResult[] = cities.map((city) => {
    const scored = scoreCity(solarReturn.lines, city);
    const { ascLon } = computeAnglesFromSidereal(gmstHours, obliquityDeg, city.lat, city.lon);
    const relocatedAscSign = lonToZodiac(ascLon).sign;

    // Pick focus-aligned base score.
    let focusBase: number;
    switch (focus) {
      case 'love':
        focusBase = 0.55 * scored.scores.Love + 0.25 * scored.scores.Peace + 0.2 * scored.overallScore;
        break;
      case 'career':
        focusBase = 0.6 * scored.scores.Career + 0.2 * scored.scores.Wealth + 0.2 * scored.overallScore;
        break;
      case 'abundance':
        focusBase = 0.6 * scored.scores.Wealth + 0.2 * scored.scores.Career + 0.2 * scored.overallScore;
        break;
      case 'peace':
        focusBase = 0.6 * scored.scores.Peace + 0.2 * scored.scores.Love + 0.2 * (scored.sanctuaryScore ?? scored.overallScore);
        break;
      default:
        focusBase = 0.65 * scored.overallScore + 0.35 * (scored.sanctuaryScore ?? scored.overallScore);
        break;
    }

    let angularDelta = 0;
    let hasTightBenefic = false;
    let hasTightMalefic = false;

    for (const inf of scored.influences) {
      const pWeight = planetWeights[inf.planet] ?? 0;
      const aMult = angleMults[inf.angle];
      // Boost/penalize angular tightness sharply inside 200 km.
      const proximityFactor = inf.distanceKm <= 180 ? 1.15 : 0.85;
      angularDelta += pWeight * aMult * inf.orbWeight * proximityFactor * 0.65;

      if (
        (inf.planet === 'Jupiter' || inf.planet === 'Venus' || inf.planet === 'Sun') &&
        inf.distanceKm <= 160
      ) {
        hasTightBenefic = true;
      }
      if (
        (inf.planet === 'Saturn' || inf.planet === 'Mars' || inf.planet === 'Pluto') &&
        inf.distanceKm <= 160
      ) {
        hasTightMalefic = true;
      }
    }

    let rawBirthday = focusBase + angularDelta;
    if (hasTightBenefic && !hasTightMalefic) rawBirthday += 5;
    if (scored.isCrucible) rawBirthday = Math.min(rawBirthday - 8, 58);

    const birthdayScore = Math.round(clamp(rawBirthday, 0, 100));
    const dominantLine = scored.influences[0] ?? null;

    const headline = dominantLine
      ? BIRTHDAY_HEADLINE_BY_PLANET[dominantLine.planet]
      : `${relocatedAscSign} Rising Solar Year`;

    const theme = dominantLine
      ? `${relocatedAscSign} Rising with Solar Return ${formatPlanetName(dominantLine.planet)} ${dominantLine.angle} (${Math.round(dominantLine.distanceKm)} km) — sets the tone for ${BIRTHDAY_FOCUS_PHRASE[focus]} across ${solarReturn.returnYear}.`
      : `${relocatedAscSign} Rising brings a steady, uncluttered canvas for ${BIRTHDAY_FOCUS_PHRASE[focus]} across ${solarReturn.returnYear}.`;

    return {
      city,
      birthdayScore,
      headline,
      theme,
      dominantLine,
      relocatedAscSign,
    };
  });

  results.sort(
    (a, b) =>
      b.birthdayScore - a.birthdayScore ||
      a.city.name.localeCompare(b.city.name),
  );

  return results;
}
