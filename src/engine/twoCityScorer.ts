import { ANGLES, PLANETS, computePlanetaryLines, distanceToLineKm, haversineKm, orbWeight, scoreCity } from './astrocartography';
import { localToUtc } from './timezone';
import type { BirthInput, CityLocation, PlanetaryLine, TimezoneResolution } from './types';

// Product labels are lenses on the existing atlas, not new weights or an overall score.
export const AXES = [
  { key: 'Career', label: 'Career', meaning: 'Work and public visibility' },
  { key: 'Wealth', label: 'Lifestyle', meaning: 'Material resources, using the Wealth score' },
  { key: 'Love', label: 'Connections', meaning: 'Social bonds, using the Love score' },
  { key: 'Peace', label: 'Stability', meaning: 'A sense of calm, using the Peace score' },
] as const;
export const CORE = ['Sun', 'Venus', 'Jupiter', 'Saturn'] as const;
export type Fold = 'earlier' | 'later';

type Resolution =
  | { kind: 'invalid' | 'gap' | 'future' }
  | { kind: 'fold'; time: TimezoneResolution }
  | { kind: 'ready'; time: TimezoneResolution };

export function resolveBirth(input: BirthInput, fold?: Fold): Resolution {
  if (!/^\d{2}:\d{2}$/.test(input.birthTime) || /^[+-]/.test(input.tz)) return { kind: 'invalid' };
  try {
    const time = localToUtc(input.birthDate, input.birthTime, input.tz, { preferEarlierDst: fold !== 'later' });
    if (time.isDstNonExistent) return { kind: 'gap' };
    if (time.isDstAmbiguous && !fold) return { kind: 'fold', time };
    if (time.utcDate.getTime() > Date.now()) return { kind: 'future' };
    return { kind: 'ready', time };
  } catch {
    // Parser diagnostics can contain the raw date. Never expose or log them.
    return { kind: 'invalid' };
  }
}

export function pairError(a: CityLocation, b: CityLocation): string | null {
  if ([a, b].some(({ lat, lon }) => !Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180)) {
    return 'Check the latitude and longitude of both places.';
  }
  if (a.id === b.id || haversineKm(a.lat, a.lon, b.lat, b.lon) < 0.1) {
    return 'Choose two different places at least 100 metres apart.';
  }
  return null;
}

function readCity(lines: PlanetaryLine[], city: CityLocation) {
  const { scores, influences } = scoreCity(lines, city);
  const distances = lines.map(({ id, planet, angle }, i) => {
    const km = distanceToLineKm(city.lat, city.lon, lines[i]);
    if (!Number.isFinite(km)) throw new Error('INVALID_DISTANCE');
    return { id, planet, angle, km, weight: orbWeight(km) };
  });
  const nearest = CORE.map(planet => distances.filter(d => d.planet === planet).sort((a, b) => a.km - b.km)[0]);
  return { city, scores, influences, distances, nearest };
}

export type CityReading = ReturnType<typeof readCity>;

// This cache belongs to a single submitted birth moment. Editing or clearing it
// drops the entire closure. Swapping destinations doesn't recalculate the sky.
export function createScorer(lines: PlanetaryLine[]) {
  const expected = new Set(PLANETS.flatMap(p => ANGLES.map(a => `${p}-${a}`)));
  for (const line of lines) {
    if (line.id !== `${line.planet}-${line.angle}` || !expected.delete(line.id) ||
        ![line.raHours, line.decDeg, line.gmstHours].every(Number.isFinite)) {
      throw new Error('EPHEMERIS_UNAVAILABLE');
    }
  }
  if (expected.size) throw new Error('EPHEMERIS_UNAVAILABLE');
  const cache = new WeakMap<CityLocation, CityReading>();
  function read(city: CityLocation) {
    const reading = cache.get(city) ?? readCity(lines, city);
    cache.set(city, reading);
    return reading;
  }
  return (a: CityLocation, b: CityLocation) => {
    if (pairError(a, b)) throw new Error('INVALID_PAIR');
    const left = read(a);
    const right = read(b);
    const rows = AXES.map(axis => ({ ...axis, delta: left.scores[axis.key] - right.scores[axis.key] }));
    return { left, right, rows };
  };
}

export function birthSky(time: TimezoneResolution) {
  return createScorer(computePlanetaryLines(time.utcDate));
}

export type Comparison = ReturnType<ReturnType<typeof createScorer>>;
