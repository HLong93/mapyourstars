import * as Astronomy from 'astronomy-engine';
import {
  ORB_MAX_KM,
  PLANETS,
  computePlanetaryLines,
  distanceToLineKm,
  normalizeLon,
  orbWeight,
  splitAtAntimeridian,
} from './astrocartography';
import type {
  LngLat,
  LocalSpaceRay,
  ParanCrossing,
  Planet,
  PlanetaryLine,
  RelocatedChartResult,
  RelocatedPlanetPosition,
  SolarTerminatorResult,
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
