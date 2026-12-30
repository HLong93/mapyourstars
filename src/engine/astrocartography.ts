import * as Astronomy from 'astronomy-engine';
import { localToUtc } from './timezone';
import type {
  Angle,
  BirthInput,
  CityComparisonResult,
  CityLocation,
  CityScoreResult,
  CitySensitivityResult,
  ClosestLineRef,
  CoupleCityScoreResult,
  CoupleSharedLine,
  DeltaMinutes,
  Dimension,
  DimensionDiff,
  DimensionScores,
  LineInfluence,
  LngLat,
  Planet,
  PlanetaryLine,
  SensitivitySample,
  Stability,
  TimeSensitivityResult,
  TimezoneResolution,
} from './types';

export const PLANETS: readonly Planet[] = [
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
] as const;

export const ANGLES: readonly Angle[] = ['MC', 'IC', 'ASC', 'DSC'] as const;

export const DIMENSIONS: readonly Dimension[] = [
  'Career',
  'Love',
  'Wealth',
  'Peace',
  'Nomad',
] as const;

/** Maximum distance (km) for orb-weighted planetary line influence. */
export const ORB_MAX_KM = 350;

/** Baseline neutral score on [0, 100] when no lines are within ORB_MAX_KM. */
export const BASELINE_SCORE = 45;

export const EARTH_RADIUS_KM = 6371.0088;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const HORIZON_THETA_MIN = -90;
const HORIZON_THETA_MAX = 90;
const HORIZON_THETA_STEP = 1.5;
const MERIDIAN_LAT_MIN = -89.5;
const MERIDIAN_LAT_MAX = 89.5;
const MERIDIAN_LAT_STEP = 2.5;
export const UNKNOWN_SAMPLE_HOURS = [2, 6, 10, 14, 18, 22] as const;

export const PLANET_TO_BODY: Partial<Record<Planet, Astronomy.Body>> = {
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

// JPL/MPC J2000 osculating Keplerian elements for 2060 Chiron
const CHIRON_A = 13.698;
const CHIRON_E = 0.3792;
const CHIRON_SQRT_1_MINUS_E2 = Math.sqrt(1 - CHIRON_E * CHIRON_E);
const CHIRON_I_RAD = 6.931 * DEG2RAD;
const CHIRON_OMEGA_NODE_RAD = 209.328 * DEG2RAD;
const CHIRON_ARG_PERI_RAD = 339.32 * DEG2RAD;
const CHIRON_TP_JD = 2450128.2;
const CHIRON_PERIOD_DAYS = 18518.18;
const CHIRON_MEAN_MOTION = (2 * Math.PI) / CHIRON_PERIOD_DAYS;

const CHIRON_COS_O = Math.cos(CHIRON_OMEGA_NODE_RAD);
const CHIRON_SIN_O = Math.sin(CHIRON_OMEGA_NODE_RAD);
const CHIRON_COS_W = Math.cos(CHIRON_ARG_PERI_RAD);
const CHIRON_SIN_W = Math.sin(CHIRON_ARG_PERI_RAD);
const CHIRON_COS_I = Math.cos(CHIRON_I_RAD);
const CHIRON_SIN_I = Math.sin(CHIRON_I_RAD);

const CHIRON_PX = CHIRON_COS_O * CHIRON_COS_W - CHIRON_SIN_O * CHIRON_SIN_W * CHIRON_COS_I;
const CHIRON_PY = CHIRON_SIN_O * CHIRON_COS_W + CHIRON_COS_O * CHIRON_SIN_W * CHIRON_COS_I;
const CHIRON_PZ = CHIRON_SIN_W * CHIRON_SIN_I;
const CHIRON_QX = -CHIRON_COS_O * CHIRON_SIN_W - CHIRON_SIN_O * CHIRON_COS_W * CHIRON_COS_I;
const CHIRON_QY = -CHIRON_SIN_O * CHIRON_SIN_W + CHIRON_COS_O * CHIRON_COS_W * CHIRON_COS_I;
const CHIRON_QZ = CHIRON_COS_W * CHIRON_SIN_I;

const ROT_ECL_EQJ = Astronomy.Rotation_ECL_EQJ();
const DEFAULT_GEOCENTRIC_OBSERVER = new Astronomy.Observer(0, 0, 0);

function norm360(deg: number): number {
  const x = ((deg % 360) + 360) % 360;
  return x >= 360 ? 0 : x;
}

/**
 * Deterministic Keplerian local ephemeris for 2060 Chiron using JPL/MPC J2000 elements.
 * Converts heliocentric J2000 ecliptic vector into J2000 equatorial (EQJ), subtracts Earth's
 * heliocentric EQJ vector, and rotates to True Ecliptic of Date (ECT) & True Equator of Date (EQD).
 */
export function computeChironCoordinates(utcDate: Date): {
  raHours: number;
  decDeg: number;
  eclipticLon: number;
  eclipticLat: number;
} {
  const time = Astronomy.MakeTime(utcDate);
  const jdTt = time.tt + 2451545.0;

  let M = CHIRON_MEAN_MOTION * (jdTt - CHIRON_TP_JD);
  M = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

  // Solve Kepler's equation M = E - e sin(E) via Newton-Raphson.
  let E = M + CHIRON_E * Math.sin(M);
  for (let iter = 0; iter < 12; iter++) {
    const f = E - CHIRON_E * Math.sin(E) - M;
    const fp = 1 - CHIRON_E * Math.cos(E);
    const dE = f / fp;
    E -= dE;
    if (Math.abs(dE) < 1e-12) break;
  }

  const xOrb = CHIRON_A * (Math.cos(E) - CHIRON_E);
  const yOrb = CHIRON_A * CHIRON_SQRT_1_MINUS_E2 * Math.sin(E);

  const helioEcl = new Astronomy.Vector(
    xOrb * CHIRON_PX + yOrb * CHIRON_QX,
    xOrb * CHIRON_PY + yOrb * CHIRON_QY,
    xOrb * CHIRON_PZ + yOrb * CHIRON_QZ,
    time,
  );

  const helioEqj = Astronomy.RotateVector(ROT_ECL_EQJ, helioEcl);
  const earthEqj = Astronomy.HelioVector(Astronomy.Body.Earth, time);
  const geoEqj = new Astronomy.Vector(
    helioEqj.x - earthEqj.x,
    helioEqj.y - earthEqj.y,
    helioEqj.z - earthEqj.z,
    time,
  );

  const geoEct = Astronomy.RotateVector(Astronomy.Rotation_EQJ_ECT(time), geoEqj);
  const eclipticLon = norm360(Math.atan2(geoEct.y, geoEct.x) * RAD2DEG);
  const eclipticLat = Math.atan2(geoEct.z, Math.hypot(geoEct.x, geoEct.y)) * RAD2DEG;

  const geoEqd = Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(time), geoEqj);
  const eq = Astronomy.EquatorFromVector(geoEqd);

  return {
    raHours: eq.ra,
    decDeg: eq.dec,
    eclipticLon,
    eclipticLat,
  };
}

/**
 * Deterministic Meeus Astronomical Algorithms (Ch. 47) True Lunar Ascending Node ephemeris.
 * Computes mean node + principal periodic lunar perturbations + nutation in longitude (β = 0°),
 * then converts to geocentric true equatorial (RA, Dec) via true obliquity of date.
 */
export function computeNorthNodeCoordinates(utcDate: Date): {
  raHours: number;
  decDeg: number;
  eclipticLon: number;
  eclipticLat: number;
} {
  const time = Astronomy.MakeTime(utcDate);
  const T = time.tt / 36525.0;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;

  // Mean longitude of the Moon's ascending node (Meeus Ch. 47)
  const omegaMean = norm360(
    125.0445479 -
      1934.1362891 * T +
      0.0020754 * T2 +
      T3 / 467441.0 -
      T4 / 60616000.0,
  );

  // Fundamental Delaunay lunar/solar arguments (Meeus Ch. 47)
  const D =
    norm360(
      297.8501921 +
        445267.1114034 * T -
        0.0018819 * T2 +
        T3 / 545868.0 -
        T4 / 113065000.0,
    ) * DEG2RAD;
  const M =
    norm360(
      357.5291092 +
        35999.0502909 * T -
        0.0001536 * T2 +
        T3 / 24490000.0,
    ) * DEG2RAD;
  const Mp =
    norm360(
      134.9633964 +
        477198.8675055 * T +
        0.0087414 * T2 +
        T3 / 69699.0 -
        T4 / 14712000.0,
    ) * DEG2RAD;
  const F =
    norm360(
      93.272095 +
        483202.0175233 * T -
        0.0036539 * T2 -
        T3 / 3526000.0 +
        T4 / 863310000.0,
    ) * DEG2RAD;

  // Periodic perturbation terms for True Ascending Lunar Node
  const deltaOmega =
    -1.4979 * Math.sin(2 * (D - F)) -
    0.15 * Math.sin(M) -
    0.1226 * Math.sin(2 * D) +
    0.1176 * Math.sin(2 * F) -
    0.0801 * Math.sin(2 * (Mp - F));

  const tilt = Astronomy.e_tilt(time);
  const dpsiDeg = tilt.dpsi / 3600.0;
  const eclipticLon = norm360(omegaMean + deltaOmega + dpsiDeg);

  // Convert (λ, β = 0°) on True Ecliptic of Date to True Equator of Date (RA, Dec)
  const eps = tilt.tobl * DEG2RAD;
  const lam = eclipticLon * DEG2RAD;
  const raRad = Math.atan2(Math.sin(lam) * Math.cos(eps), Math.cos(lam));
  const decRad = Math.asin(clamp(Math.sin(eps) * Math.sin(lam), -1, 1));
  const raHours = norm360(raRad * RAD2DEG) / 15;
  const decDeg = decRad * RAD2DEG;

  return {
    raHours,
    decDeg,
    eclipticLon,
    eclipticLat: 0,
  };
}

/**
 * Computes apparent true-equator-of-date (RA hours, Dec deg) for any of the 12 supported bodies.
 */
export function computeBodyEquatorial(
  planet: Planet,
  utcDate: Date,
  observer: Astronomy.Observer = DEFAULT_GEOCENTRIC_OBSERVER,
): { raHours: number; decDeg: number } {
  if (planet === 'Chiron') {
    const c = computeChironCoordinates(utcDate);
    return { raHours: c.raHours, decDeg: c.decDeg };
  }
  if (planet === 'NorthNode') {
    const n = computeNorthNodeCoordinates(utcDate);
    return { raHours: n.raHours, decDeg: n.decDeg };
  }
  const body = PLANET_TO_BODY[planet]!;
  const eq = Astronomy.Equator(body, utcDate, observer, true, true);
  return { raHours: eq.ra, decDeg: eq.dec };
}

/**
 * Computes apparent Tropical ecliptic longitude [0, 360) for any of the 12 supported bodies.
 */
export function computeBodyEclipticLon(planet: Planet, utcDate: Date): number {
  if (planet === 'Sun') {
    return norm360(Astronomy.SunPosition(utcDate).elon);
  }
  if (planet === 'Moon') {
    return norm360(Astronomy.EclipticGeoMoon(utcDate).lon);
  }
  if (planet === 'Chiron') {
    return computeChironCoordinates(utcDate).eclipticLon;
  }
  if (planet === 'NorthNode') {
    return computeNorthNodeCoordinates(utcDate).eclipticLon;
  }
  const body = PLANET_TO_BODY[planet]!;
  const vec = Astronomy.GeoVector(body, utcDate, true);
  return norm360(Astronomy.Ecliptic(vec).elon);
}

/**
 * Normalizes any longitude in degrees into [-180, 180].
 */
export function normalizeLon(lon: number): number {
  let x = ((lon + 180) % 360 + 360) % 360 - 180;
  if (x === -180 && lon > 0) x = 180;
  return x;
}

/**
 * Wraps an angular difference into (-180, 180].
 */
function shortestDeltaLon(fromLon: number, toLon: number): number {
  let d = toLon - fromLon;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

/**
 * Splits a continuous polyline into segments that never jump across the ±180° antimeridian.
 * Interpolates the exact crossing latitude at -180° / +180° so edges align cleanly.
 * Guarantees |Δlon| <= 180° between every pair of adjacent vertices in every returned segment.
 */
export function splitAtAntimeridian(points: LngLat[]): LngLat[][] {
  if (points.length === 0) return [];
  if (points.length === 1) return [[[normalizeLon(points[0][0]), points[0][1]]]];

  const segments: LngLat[][] = [];
  let current: LngLat[] = [[normalizeLon(points[0][0]), points[0][1]]];

  for (let i = 1; i < points.length; i++) {
    const prev = current[current.length - 1];
    const nextLon = normalizeLon(points[i][0]);
    const nextLat = points[i][1];
    const rawDiff = nextLon - prev[0];

    if (Math.abs(rawDiff) > 180) {
      // Crossed the antimeridian between prev and next.
      // Solve exact great-circle crossing with the y = 0 antimeridian plane on the unit sphere.
      const exitLon = rawDiff < 0 ? 180 : -180;
      const enterLon = -exitLon;
      const a = toUnitVec(prev[1], prev[0]);
      const b = toUnitVec(nextLat, nextLon);
      const dy = b[1] - a[1];
      let crossLat: number;
      if (Math.abs(dy) > 1e-12 && a[1] * b[1] <= 0) {
        const u = Math.min(1, Math.max(0, -a[1] / dy));
        const px = a[0] + u * (b[0] - a[0]);
        const py = a[1] + u * (b[1] - a[1]);
        const pz = a[2] + u * (b[2] - a[2]);
        crossLat = Number(
          clamp(Math.atan2(pz, Math.hypot(px, py)) * RAD2DEG, -89.95, 89.95).toFixed(4),
        );
      } else {
        const dLon = shortestDeltaLon(prev[0], nextLon);
        const distToEdge = exitLon - prev[0];
        const t = Math.abs(dLon) > 1e-12 ? Math.min(1, Math.max(0, distToEdge / dLon)) : 0.5;
        crossLat = Number((prev[1] + t * (nextLat - prev[1])).toFixed(4));
      }

      current.push([exitLon, crossLat]);
      if (current.length >= 2) {
        segments.push(current);
      }
      current = [[enterLon, crossLat], [nextLon, nextLat]];
    } else {
      current.push([nextLon, nextLat]);
    }
  }

  if (current.length >= 2) {
    segments.push(current);
  } else if (current.length === 1 && segments.length === 0) {
    segments.push(current);
  }

  return segments;
}

/**
 * Computes great-circle distance (km) between two WGS84 points using the Haversine formula.
 */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const phi1 = lat1 * DEG2RAD;
  const phi2 = lat2 * DEG2RAD;
  const dPhi = (lat2 - lat1) * DEG2RAD;
  const dLambda = shortestDeltaLon(lon1, lon2) * DEG2RAD;

  const sinDPhi = Math.sin(dPhi / 2);
  const sinDLambda = Math.sin(dLambda / 2);
  const a = sinDPhi * sinDPhi + Math.cos(phi1) * Math.cos(phi2) * sinDLambda * sinDLambda;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return EARTH_RADIUS_KM * c;
}

type Vec3 = [number, number, number];

function toUnitVec(latDeg: number, lonDeg: number): Vec3 {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const cosLat = Math.cos(lat);
  return [cosLat * Math.cos(lon), cosLat * Math.sin(lon), Math.sin(lat)];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Computes the exact O(1) closed-form shortest spherical distance (km) from (lat, lon)
 * to a PlanetaryLine's great-circle half-meridian (MC/IC) or horizon semicircle (ASC/DSC).
 * Zero polyline iteration and C0-continuous across semicircle boundaries.
 */
export function distanceToLineKm(lat: number, lon: number, line: PlanetaryLine): number {
  const subLonDeg = (line.raHours - line.gmstHours) * 15;

  if (line.angle === 'MC' || line.angle === 'IC') {
    const meridianLon = normalizeLon(subLonDeg + (line.angle === 'IC' ? 180 : 0));
    const dLon = Math.abs(shortestDeltaLon(meridianLon, lon));
    if (dLon <= 90) {
      const sinDist = Math.abs(Math.cos(lat * DEG2RAD) * Math.sin(dLon * DEG2RAD));
      return Math.asin(clamp(sinDist, 0, 1)) * EARTH_RADIUS_KM;
    }
    return (90 - Math.abs(lat)) * DEG2RAD * EARTH_RADIUS_KM;
  }

  // Horizon semicircle (ASC or DSC) orthogonal to zenith vector s(dec, subLon).
  const latRad = lat * DEG2RAD;
  const lonRad = lon * DEG2RAD;
  const cosLat = Math.cos(latRad);
  const px = cosLat * Math.cos(lonRad);
  const py = cosLat * Math.sin(lonRad);
  const pz = Math.sin(latRad);

  const decRad = line.decDeg * DEG2RAD;
  const subLonRad = subLonDeg * DEG2RAD;
  const sinDec = Math.sin(decRad);
  const cosDec = Math.cos(decRad);
  const sinLon = Math.sin(subLonRad);
  const cosLon = Math.cos(subLonRad);

  // Orthonormal east vector e_east = (-sinLon, cosLon, 0).
  const dotEast = py * cosLon - px * sinLon;
  const sign = line.angle === 'ASC' ? -1 : 1;

  if (dotEast * sign >= 0) {
    // Point lies on the active hemisphere of the horizon semicircle.
    const dotS = px * (cosDec * cosLon) + py * (cosDec * sinLon) + pz * sinDec;
    return Math.abs(Math.asin(clamp(dotS, -1, 1))) * EARTH_RADIUS_KM;
  }

  // Point lies on the opposite hemisphere; closest point is north or south crest ±n_crest.
  // n_crest = (-sinDec * cosLon, -sinDec * sinLon, cosDec).
  const dotCrest =
    px * (-sinDec * cosLon) + py * (-sinDec * sinLon) + pz * cosDec;
  return Math.acos(clamp(Math.abs(dotCrest), 0, 1)) * EARTH_RADIUS_KM;
}

/**
 * Smooth raised-cosine orb attenuation weight in [0, 1].
 * Returns 1.0 directly on the line (0 km), 0.5 at 175 km, and 0.0 at >= 350 km.
 */
export function orbWeight(distanceKm: number, maxOrbKm: number = ORB_MAX_KM): number {
  if (distanceKm <= 0) return 1;
  if (distanceKm >= maxOrbKm) return 0;
  return 0.5 * (1 + Math.cos((Math.PI * distanceKm) / maxOrbKm));
}

function buildMeridianSegments(lonDeg: number): LngLat[][] {
  const lon = Number(normalizeLon(lonDeg).toFixed(4));
  const pts: LngLat[] = [];
  for (let lat = MERIDIAN_LAT_MIN; lat < MERIDIAN_LAT_MAX - 1e-9; lat += MERIDIAN_LAT_STEP) {
    pts.push([lon, Number(lat.toFixed(4))]);
  }
  pts.push([lon, MERIDIAN_LAT_MAX]);
  return [pts];
}

/**
 * Builds split horizon (ASC or DSC) great-circle segments directly on the unit sphere
 * orthogonal to the planet's zenith vector s = toUnitVec(decDeg, subLon).
 * - subLon = (RA - GMST) * 15 (the MC meridian longitude)
 * - e_east = (-sin(subLon), cos(subLon), 0) points east along the equator
 * - n_crest = cross(s, e_east) points toward the northern crest +(90° - |decDeg|)
 * - ASC (sign = -1): rising semicircle west of MC (equator crossing at subLon - 90°)
 * - DSC (sign = +1): setting semicircle east of MC (equator crossing at subLon + 90°)
 * Both arcs are ordered south-to-north and meet tangentially at ±(90° - |decDeg|).
 */
function buildHorizonSegments(
  raHours: number,
  decDeg: number,
  gmstHours: number,
  side: 'ASC' | 'DSC',
): LngLat[][] {
  const subLonDeg = (raHours - gmstHours) * 15;
  const subLonRad = subLonDeg * DEG2RAD;
  const decRad = decDeg * DEG2RAD;

  const sinDec = Math.sin(decRad);
  const cosDec = Math.cos(decRad);
  const sinLon = Math.sin(subLonRad);
  const cosLon = Math.cos(subLonRad);

  // Unit zenith vector s = toUnitVec(decDeg, subLonDeg).
  const s: Vec3 = [cosDec * cosLon, cosDec * sinLon, sinDec];
  // Orthonormal equatorial basis vector pointing East from subLon.
  const eEast: Vec3 = [-sinLon, cosLon, 0];
  // Orthonormal crest vector pointing toward +(90° - |decDeg|).
  const nCrest = cross(s, eEast);

  const sign = side === 'ASC' ? -1 : 1;
  const fallbackPoleLon = Number(normalizeLon(subLonDeg + sign * 90).toFixed(4));
  const run: LngLat[] = [];

  for (
    let thetaDeg = HORIZON_THETA_MIN;
    thetaDeg <= HORIZON_THETA_MAX + 1e-9;
    thetaDeg += HORIZON_THETA_STEP
  ) {
    const theta = Math.min(HORIZON_THETA_MAX, thetaDeg) * DEG2RAD;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta) * sign;

    const x = sinT * nCrest[0] + cosT * eEast[0];
    const y = sinT * nCrest[1] + cosT * eEast[1];
    const z = clamp(sinT * nCrest[2] + cosT * eEast[2], -1, 1);

    const lat = Number(clamp(Math.asin(z) * RAD2DEG, -89.95, 89.95).toFixed(4));
    const xyLen = Math.hypot(x, y);
    const lon =
      xyLen < 1e-9
        ? fallbackPoleLon
        : Number(normalizeLon(Math.atan2(y, x) * RAD2DEG).toFixed(4));

    run.push([lon, lat]);
  }

  return splitAtAntimeridian(run);
}

/**
 * Computes all 48 astrocartography planetary lines (12 celestial bodies × 4 angles)
 * for an exact UTC Date using VSOP87 `astronomy-engine` for the 10 planets plus
 * deterministic Keplerian Chiron & Meeus Ch. 47 True Lunar North Node ephemerides.
 */
export function computePlanetaryLines(utcDate: Date): PlanetaryLine[] {
  const observer = DEFAULT_GEOCENTRIC_OBSERVER;
  const gmstHours = Astronomy.SiderealTime(utcDate); // Apparent Greenwich Sidereal Time [0, 24)
  const lines: PlanetaryLine[] = [];

  for (const planet of PLANETS) {
    // True equator of date with aberration matches apparent sidereal time (GAST).
    const { raHours, decDeg } = computeBodyEquatorial(planet, utcDate, observer);

    const mcLonDeg = normalizeLon((raHours - gmstHours) * 15);
    const icLonDeg = normalizeLon(mcLonDeg + 180);

    lines.push({
      id: `${planet}-MC`,
      planet,
      angle: 'MC',
      raHours,
      decDeg,
      gmstHours,
      segments: buildMeridianSegments(mcLonDeg),
    });

    lines.push({
      id: `${planet}-IC`,
      planet,
      angle: 'IC',
      raHours,
      decDeg,
      gmstHours,
      segments: buildMeridianSegments(icLonDeg),
    });

    lines.push({
      id: `${planet}-ASC`,
      planet,
      angle: 'ASC',
      raHours,
      decDeg,
      gmstHours,
      segments: buildHorizonSegments(raHours, decDeg, gmstHours, 'ASC'),
    });

    lines.push({
      id: `${planet}-DSC`,
      planet,
      angle: 'DSC',
      raHours,
      decDeg,
      gmstHours,
      segments: buildHorizonSegments(raHours, decDeg, gmstHours, 'DSC'),
    });
  }

  return lines;
}

/**
 * Convenience wrapper: converts a BirthInput (with IANA timezone) into UTC and computes all 48 lines.
 */
export function computeChartFromBirthInput(birthInput: BirthInput): {
  timezone: TimezoneResolution;
  lines: PlanetaryLine[];
} {
  const timezone = localToUtc(birthInput.birthDate, birthInput.birthTime, birthInput.tz);
  const lines = computePlanetaryLines(timezone.utcDate);
  return { timezone, lines };
}

/**
 * Transparent, documented affinity weights (points added/subtracted at exact 0 km orb,
 * scaled by raised-cosine orbWeight in [0, 1] over 0–350 km).
 *
 * Positive values indicate supportive traditional resonance; negative values reflect
 * intensity/friction that calls for conscious pacing.
 */
type AffinityProfile = Partial<Record<Dimension, number>>;

export const PLANET_BASE_AFFINITY: Readonly<Record<Planet, Readonly<AffinityProfile>>> = {
  Sun: { Career: 18, Love: 10, Wealth: 12, Peace: 6, Nomad: 14 },
  Moon: { Career: 2, Love: 16, Wealth: 6, Peace: 24, Nomad: 6 },
  Mercury: { Career: 14, Love: 6, Wealth: 10, Peace: 4, Nomad: 20 },
  Venus: { Career: 10, Love: 26, Wealth: 18, Peace: 20, Nomad: 10 },
  Mars: { Career: 14, Love: 4, Wealth: 6, Peace: -10, Nomad: 12 },
  Jupiter: { Career: 22, Love: 14, Wealth: 26, Peace: 14, Nomad: 24 },
  Saturn: { Career: 16, Love: -6, Wealth: 8, Peace: -8, Nomad: -6 },
  Uranus: { Career: 8, Love: -4, Wealth: 4, Peace: -10, Nomad: 24 },
  Neptune: { Career: -4, Love: 10, Wealth: -4, Peace: 12, Nomad: 12 },
  Pluto: { Career: 12, Love: -6, Wealth: 8, Peace: -14, Nomad: 4 },
  Chiron: { Career: 6, Love: 12, Wealth: 2, Peace: 14, Nomad: 8 },
  NorthNode: { Career: 16, Love: 14, Wealth: 10, Peace: 8, Nomad: 14 },
};

const MALEFIC_ORB_KM = 120;
const CRUCIBLE_ORB_KM = 90;
const CRUCIBLE_OVERALL_CAP = 66;
const MALEFIC_PLANETS = new Set<Planet>(['Saturn', 'Pluto', 'Mars']);
const BENEFIC_ANCHOR_PLANETS = new Set<Planet>(['Jupiter', 'Venus', 'Sun']);
const MALEFIC_SEVERITY: Partial<Record<Planet, number>> = {
  Saturn: 1.0,
  Pluto: 1.05,
  Mars: 0.88,
};

export const ANGLE_MULTIPLIERS: Readonly<Record<Angle, Readonly<Record<Dimension, number>>>> = {
  MC: { Career: 1.55, Love: 0.75, Wealth: 1.25, Peace: 0.65, Nomad: 0.95 },
  IC: { Career: 0.65, Love: 1.15, Wealth: 0.95, Peace: 1.55, Nomad: 0.7 },
  ASC: { Career: 1.2, Love: 1.25, Wealth: 1.05, Peace: 0.95, Nomad: 1.45 },
  DSC: { Career: 0.95, Love: 1.55, Wealth: 1.05, Peace: 1.0, Nomad: 1.0 },
};

function getLineContributions(
  planet: Planet,
  angle: Angle,
  weight: number,
): Partial<Record<Dimension, number>> {
  const base = PLANET_BASE_AFFINITY[planet];
  const mult = ANGLE_MULTIPLIERS[angle];
  const contributions: Partial<Record<Dimension, number>> = {};

  for (const dim of DIMENSIONS) {
    const raw = (base[dim] ?? 0) * mult[dim] * weight;
    if (Math.abs(raw) >= 0.1) {
      contributions[dim] = Number(raw.toFixed(2));
    }
  }
  return contributions;
}

function classifyPolarity(planet: Planet): LineInfluence['polarity'] {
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

/**
 * Applies smooth diminishing saturation to accumulated dimension deltas around BASELINE_SCORE,
 * keeping every final score cleanly in [0, 100].
 */
function finalizeScore(rawDelta: number): number {
  let score: number;
  if (rawDelta >= 0) {
    // Asymptotically approaches 100 while preserving strong differentiation near 1–2 exact lines.
    const headroom = 100 - BASELINE_SCORE;
    score = BASELINE_SCORE + headroom * (1 - Math.exp(-rawDelta / 38));
  } else {
    // Gentle floor curve approaching 5 without collapsing abruptly to zero.
    const floorRoom = BASELINE_SCORE - 5;
    score = BASELINE_SCORE - floorRoom * (1 - Math.exp(rawDelta / 38));
  }
  return Math.round(clamp(score, 0, 100));
}

function averageScores(scores: DimensionScores): number {
  let sum = 0;
  for (const dim of DIMENSIONS) {
    sum += scores[dim];
  }
  return Math.round(clamp(sum / DIMENSIONS.length, 0, 100));
}

/**
 * Scores a single city against a set of 48 planetary lines.
 * Detects exact angular malefic hits (Saturn/Pluto/Mars <= 120 km) that are not
 * outweighed by a tight (<= 120 km) Jupiter/Venus/Sun line, applying an authentic
 * friction penalty to overallScore and flagging dominant (< 90 km) hits as Crucibles.
 */
export function scoreCity(lines: PlanetaryLine[], city: CityLocation): CityScoreResult {
  const rawSums: Record<Dimension, number> = {
    Career: 0,
    Love: 0,
    Wealth: 0,
    Peace: 0,
    Nomad: 0,
  };
  const influences: LineInfluence[] = [];
  let closestLine: ClosestLineRef | null = null;

  for (const line of lines) {
    const distanceKm = distanceToLineKm(city.lat, city.lon, line);
    if (!closestLine || distanceKm < closestLine.distanceKm) {
      closestLine = {
        lineId: line.id,
        planet: line.planet,
        angle: line.angle,
        distanceKm: Number(distanceKm.toFixed(1)),
      };
    }

    if (distanceKm < ORB_MAX_KM) {
      const weight = orbWeight(distanceKm, ORB_MAX_KM);
      const roundedWeight = Number(weight.toFixed(4));
      if (Math.round(roundedWeight * 100) === 0) continue;
      const contributions = getLineContributions(line.planet, line.angle, weight);
      for (const dim of DIMENSIONS) {
        rawSums[dim] += contributions[dim] ?? 0;
      }
      influences.push({
        lineId: line.id,
        planet: line.planet,
        angle: line.angle,
        distanceKm: Number(distanceKm.toFixed(1)),
        orbWeight: roundedWeight,
        contributions,
        polarity: classifyPolarity(line.planet),
      });
    }
  }

  influences.sort((a, b) => b.orbWeight - a.orbWeight || a.distanceKm - b.distanceKm);

  const scores: DimensionScores = {
    Career: finalizeScore(rawSums.Career),
    Love: finalizeScore(rawSums.Love),
    Wealth: finalizeScore(rawSums.Wealth),
    Peace: finalizeScore(rawSums.Peace),
    Nomad: finalizeScore(rawSums.Nomad),
  };

  // Evaluate tight angular malefic friction (Malefic Stacking Paradox fix)
  const tightMalefics = influences.filter(
    (inf) => MALEFIC_PLANETS.has(inf.planet) && inf.distanceKm <= MALEFIC_ORB_KM,
  );
  const tightBenefics = influences.filter(
    (inf) => BENEFIC_ANCHOR_PLANETS.has(inf.planet) && inf.distanceKm <= MALEFIC_ORB_KM,
  );

  const bestTightMalefic = tightMalefics[0] ?? null;
  const bestTightBenefic = tightBenefics[0] ?? null;
  const isUnmitigatedMalefic = Boolean(
    bestTightMalefic &&
      (!bestTightBenefic || bestTightBenefic.orbWeight < bestTightMalefic.orbWeight),
  );

  const dominantLine = influences[0] ?? null;
  const isCrucible = Boolean(
    dominantLine &&
      MALEFIC_PLANETS.has(dominantLine.planet) &&
      dominantLine.distanceKm < CRUCIBLE_ORB_KM &&
      (!bestTightBenefic || bestTightBenefic.orbWeight < dominantLine.orbWeight),
  );

  let frictionPenalty = 0;
  if (isUnmitigatedMalefic) {
    let maleficForce = 0;
    for (const m of tightMalefics) {
      const proximity = Math.pow(clamp(1 - m.distanceKm / MALEFIC_ORB_KM, 0, 1), 0.75);
      maleficForce += proximity * (MALEFIC_SEVERITY[m.planet] ?? 0.9);
    }
    let beneficRelief = 0;
    for (const b of tightBenefics) {
      const proximity = Math.pow(clamp(1 - b.distanceKm / MALEFIC_ORB_KM, 0, 1), 0.75);
      beneficRelief += proximity * 0.65;
    }
    const netFriction = Math.max(0, maleficForce - beneficRelief);
    frictionPenalty = Math.round(Math.min(28, netFriction * 22));
  }

  const rawOverall = averageScores(scores);
  const penalizedOverall = Math.round(clamp(rawOverall - frictionPenalty, 0, 100));
  const overallScore = isCrucible
    ? Math.min(penalizedOverall, CRUCIBLE_OVERALL_CAP)
    : penalizedOverall;

  const baseSanctuary = 0.45 * overallScore + 0.35 * scores.Peace + 0.2 * scores.Love;
  const sanctuaryPenalty = isCrucible ? 14 : Math.round(frictionPenalty * 0.5);
  const sanctuaryScore = Math.round(clamp(baseSanctuary - sanctuaryPenalty, 0, 100));

  return {
    city,
    overallScore,
    scores,
    influences,
    closestLine,
    isCrucible,
    sanctuaryScore,
  };
}

/**
 * Scores and ranks an array of cities against a chart's 48 planetary lines.
 * Returns results sorted by `overallScore` descending (ties broken by city name).
 */
export function scoreCities(lines: PlanetaryLine[], cities: CityLocation[]): CityScoreResult[] {
  const results = cities.map((city) => scoreCity(lines, city));
  results.sort(
    (a, b) => b.overallScore - a.overallScore || a.city.name.localeCompare(b.city.name),
  );
  return results;
}

/**
 * Side-by-side comparison of two cities for a single natal chart.
 */
export function compareCities(
  lines: PlanetaryLine[],
  cityA: CityLocation,
  cityB: CityLocation,
): CityComparisonResult {
  const scoreA = scoreCity(lines, cityA);
  const scoreB = scoreCity(lines, cityB);
  const advantagesA: Dimension[] = [];
  const advantagesB: Dimension[] = [];

  const dimensionDiffs: DimensionDiff[] = DIMENSIONS.map((dimension) => {
    const a = scoreA.scores[dimension];
    const b = scoreB.scores[dimension];
    const delta = a - b;
    const winner: 'A' | 'B' | 'tie' = delta > 0 ? 'A' : delta < 0 ? 'B' : 'tie';
    if (delta >= 3) advantagesA.push(dimension);
    if (delta <= -3) advantagesB.push(dimension);
    return { dimension, scoreA: a, scoreB: b, delta, winner };
  });

  const overallDelta = scoreA.overallScore - scoreB.overallScore;
  const overallWinner: 'A' | 'B' | 'tie' =
    overallDelta > 0 ? 'A' : overallDelta < 0 ? 'B' : 'tie';

  let summary: string;
  if (overallWinner === 'tie') {
    summary = `${cityA.name} and ${cityB.name} tie overall (${scoreA.overallScore}).`;
  } else {
    const leader = overallWinner === 'A' ? cityA.name : cityB.name;
    const runner = overallWinner === 'A' ? cityB.name : cityA.name;
    const topDims = overallWinner === 'A' ? advantagesA : advantagesB;
    const dimClause = topDims.length > 0 ? ` led by ${topDims.slice(0, 2).join(' & ')}` : '';
    summary = `${leader} edges ${runner} by ${Math.abs(overallDelta)} pts overall${dimClause}.`;
  }

  return {
    cityA: scoreA,
    cityB: scoreB,
    dimensionDiffs,
    overallDelta,
    overallWinner,
    advantagesA,
    advantagesB,
    summary,
  };
}

/**
 * Evaluates shared relocation compatibility for two charts across a list of cities.
 * Balances individual scores, rewards mutual active-line intersections within 350 km,
 * and surfaces echoing planets shared by both partners in the same city.
 */
export function scoreCouples(
  linesA: PlanetaryLine[],
  linesB: PlanetaryLine[],
  cities: CityLocation[],
): CoupleCityScoreResult[] {
  const results: CoupleCityScoreResult[] = cities.map((city) => {
    const scoreA = scoreCity(linesA, city);
    const scoreB = scoreCity(linesB, city);

    const hasIntersection = scoreA.influences.length > 0 && scoreB.influences.length > 0;
    const planetsA = new Set(scoreA.influences.map((inf) => inf.planet));
    const echoPlanets: Planet[] = [];
    const seenEcho = new Set<Planet>();
    for (const inf of scoreB.influences) {
      if (planetsA.has(inf.planet) && !seenEcho.has(inf.planet)) {
        seenEcho.add(inf.planet);
        echoPlanets.push(inf.planet);
      }
    }

    const sharedLines: CoupleSharedLine[] = [
      ...scoreA.influences.map((inf) => ({
        partner: 'A' as const,
        lineId: inf.lineId,
        planet: inf.planet,
        angle: inf.angle,
        distanceKm: inf.distanceKm,
        orbWeight: inf.orbWeight,
      })),
      ...scoreB.influences.map((inf) => ({
        partner: 'B' as const,
        lineId: inf.lineId,
        planet: inf.planet,
        angle: inf.angle,
        distanceKm: inf.distanceKm,
        orbWeight: inf.orbWeight,
      })),
    ].sort((a, b) => b.orbWeight - a.orbWeight || a.distanceKm - b.distanceKm);

    const scores: DimensionScores = {
      Career: 0,
      Love: 0,
      Wealth: 0,
      Peace: 0,
      Nomad: 0,
    };

    for (const dim of DIMENSIONS) {
      const a = scoreA.scores[dim];
      const b = scoreB.scores[dim];
      // Blend arithmetic mean (70%) and minimum (30%) so one partner isn't sacrificed for the other.
      const blended = 0.7 * ((a + b) / 2) + 0.3 * Math.min(a, b);
      scores[dim] = Math.round(clamp(blended, 0, 100));
    }

    const gap = Math.abs(scoreA.overallScore - scoreB.overallScore);
    const balanceScore = Math.round(clamp(100 - gap * 1.5, 0, 100));
    const intersectionBonus = hasIntersection ? Math.min(6, 3 + echoPlanets.length * 1.5) : 0;
    const rawCouple =
      0.7 * ((scoreA.overallScore + scoreB.overallScore) / 2) +
      0.3 * Math.min(scoreA.overallScore, scoreB.overallScore) +
      intersectionBonus;

    return {
      city,
      coupleScore: Math.round(clamp(rawCouple, 0, 100)),
      scores,
      scoreA,
      scoreB,
      balanceScore,
      hasIntersection,
      sharedLines,
      echoPlanets,
    };
  });

  results.sort(
    (a, b) =>
      b.coupleScore - a.coupleScore ||
      Number(b.hasIntersection) - Number(a.hasIntersection) ||
      a.city.name.localeCompare(b.city.name),
  );
  return results;
}

function formatHHmmFromDate(date: Date, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  });
  const parts = fmt.formatToParts(date);
  const hh = (parts.find((p) => p.type === 'hour')?.value ?? '00').padStart(2, '0');
  const mm = (parts.find((p) => p.type === 'minute')?.value ?? '00').padStart(2, '0');
  return `${hh === '24' ? '00' : hh}:${mm}`;
}

function rankMapFromScores(results: CityScoreResult[]): Map<string, number> {
  const sorted = [...results].sort(
    (a, b) => b.overallScore - a.overallScore || a.city.name.localeCompare(b.city.name),
  );
  const map = new Map<string, number>();
  sorted.forEach((r, idx) => {
    map.set(r.city.id, idx + 1);
  });
  return map;
}

function classifyStability(scoreSpread: number): Stability {
  if (scoreSpread <= 5) return 'high';
  if (scoreSpread <= 14) return 'medium';
  return 'sensitive';
}

/**
 * Birth-time sensitivity analyzer.
 * - `0`: evaluates nominal birth time only (spread = 0, stability = 'high').
 * - `5 | 15 | 30`: evaluates t - Δ, t, t + Δ (shifted directly in UTC to stay continuous across midnight/DST).
 * - `'unknown'`: samples 6 local times on the birth date (02:00, 06:00, 10:00, 14:00, 18:00, 22:00).
 */
export function computeTimeSensitivity(
  birthInput: BirthInput,
  cities: CityLocation[],
  deltaMinutes: DeltaMinutes,
): TimeSensitivityResult {
  const primaryTimezone = localToUtc(birthInput.birthDate, birthInput.birthTime, birthInput.tz);
  const primaryLines = computePlanetaryLines(primaryTimezone.utcDate);
  const samples: SensitivitySample[] = [];

  if (deltaMinutes === 'unknown') {
    for (const h of UNKNOWN_SAMPLE_HOURS) {
      const localTime = `${String(h).padStart(2, '0')}:00`;
      const tzRes = localToUtc(birthInput.birthDate, localTime, birthInput.tz);
      samples.push({
        label: localTime,
        localTime,
        timezone: tzRes,
        lines: computePlanetaryLines(tzRes.utcDate),
      });
    }
  } else if (deltaMinutes === 0) {
    samples.push({
      label: 'Exact',
      localTime: birthInput.birthTime,
      offsetMinutes: 0,
      timezone: primaryTimezone,
      lines: primaryLines,
    });
  } else {
    const offsets = [-deltaMinutes, 0, deltaMinutes];
    for (const off of offsets) {
      if (off === 0) {
        samples.push({
          label: 'Nominal',
          localTime: birthInput.birthTime,
          offsetMinutes: 0,
          timezone: primaryTimezone,
          lines: primaryLines,
        });
      } else {
        const shiftedDate = new Date(primaryTimezone.utcDate.getTime() + off * 60_000);
        const shiftedTz: TimezoneResolution = {
          ...primaryTimezone,
          utcDate: shiftedDate,
          utcIso: shiftedDate.toISOString(),
        };
        const label = off > 0 ? `+${off}m` : `${off}m`;
        samples.push({
          label,
          localTime: formatHHmmFromDate(shiftedDate, birthInput.tz),
          offsetMinutes: off,
          timezone: shiftedTz,
          lines: computePlanetaryLines(shiftedDate),
        });
      }
    }
  }

  const primaryResults = scoreCities(primaryLines, cities);
  const primaryById = new Map(primaryResults.map((r) => [r.city.id, r]));
  const primaryRanks = rankMapFromScores(primaryResults);

  const sampleScoreSets = samples.map((sample) => {
    const scored = scoreCities(sample.lines, cities);
    return {
      label: sample.label,
      byId: new Map(scored.map((r) => [r.city.id, r])),
      ranks: rankMapFromScores(scored),
    };
  });

  let highCount = 0;
  let mediumCount = 0;
  let sensitiveCount = 0;
  let spreadSum = 0;

  const cityResults: CitySensitivityResult[] = primaryResults.map((primary) => {
    const id = primary.city.id;
    let minScore = Infinity;
    let maxScore = -Infinity;
    let rankMin = Infinity;
    let rankMax = -Infinity;

    const dimMin: DimensionScores = {
      Career: Infinity,
      Love: Infinity,
      Wealth: Infinity,
      Peace: Infinity,
      Nomad: Infinity,
    };
    const dimMax: DimensionScores = {
      Career: -Infinity,
      Love: -Infinity,
      Wealth: -Infinity,
      Peace: -Infinity,
      Nomad: -Infinity,
    };

    const sampleScores = sampleScoreSets.map((set) => {
      const scored = set.byId.get(id)!;
      const rank = set.ranks.get(id)!;
      if (scored.overallScore < minScore) minScore = scored.overallScore;
      if (scored.overallScore > maxScore) maxScore = scored.overallScore;
      if (rank < rankMin) rankMin = rank;
      if (rank > rankMax) rankMax = rank;
      for (const dim of DIMENSIONS) {
        const v = scored.scores[dim];
        if (v < dimMin[dim]) dimMin[dim] = v;
        if (v > dimMax[dim]) dimMax[dim] = v;
      }
      return {
        label: set.label,
        overallScore: scored.overallScore,
        rank,
      };
    });

    const scoreSpread = Math.max(0, maxScore - minScore);
    const rankSpread = Math.max(0, rankMax - rankMin);
    const stability = classifyStability(scoreSpread);

    if (stability === 'high') highCount++;
    else if (stability === 'medium') mediumCount++;
    else sensitiveCount++;
    spreadSum += scoreSpread;

    const dimensionSpreads: DimensionScores = {
      Career: Math.max(0, dimMax.Career - dimMin.Career),
      Love: Math.max(0, dimMax.Love - dimMin.Love),
      Wealth: Math.max(0, dimMax.Wealth - dimMin.Wealth),
      Peace: Math.max(0, dimMax.Peace - dimMin.Peace),
      Nomad: Math.max(0, dimMax.Nomad - dimMin.Nomad),
    };

    const nominal = primaryById.get(id)!;
    return {
      city: nominal.city,
      primaryScore: nominal.overallScore,
      primaryRank: primaryRanks.get(id)!,
      primaryScores: nominal.scores,
      minScore,
      maxScore,
      scoreSpread,
      rankMin,
      rankMax,
      rankSpread,
      stability,
      dimensionSpreads,
      sampleScores,
    };
  });

  return {
    deltaMinutes,
    primaryTimezone,
    primaryLines,
    samples,
    cities: cityResults,
    summary: {
      highCount,
      mediumCount,
      sensitiveCount,
      averageSpread:
        cityResults.length > 0 ? Number((spreadSum / cityResults.length).toFixed(1)) : 0,
    },
  };
}
