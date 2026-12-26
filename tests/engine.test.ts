import { describe, expect, it } from 'vitest';
import {
  ANGLES,
  BASELINE_SCORE,
  DIMENSIONS,
  ORB_MAX_KM,
  PLANETS,
  ZODIAC_SIGNS,
  buildMysteryTeaser,
  compareCities,
  computeCautionCities,
  computeChartFromBirthInput,
  computeChartSignature,
  computeGreatCircleArc,
  computeLocalSpaceLines,
  computeParanCrossings,
  computePlanetaryLines,
  computeRelocatedChart,
  computeSolarTerminator,
  computeTimeSensitivity,
  computeTimingHighlights,
  computeTransitLines,
  distanceToLineKm,
  findParansForLatitude,
  haversineKm,
  localToUtc,
  normalizeLon,
  orbWeight,
  scoreCities,
  scoreCity,
  scoreCityTransits,
  scoreCouples,
  splitAtAntimeridian,
  type CityLocation,
} from '../src/engine';
import relocationCities from '../src/data/relocationCities.json';

const SAMPLE_CITIES: CityLocation[] = [
  { id: 'nyc', name: 'New York', country: 'United States', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
  { id: 'lon', name: 'London', country: 'United Kingdom', lat: 51.5074, lon: -0.1278, tz: 'Europe/London' },
  { id: 'tyo', name: 'Tokyo', country: 'Japan', lat: 35.6762, lon: 139.6503, tz: 'Asia/Tokyo' },
  { id: 'lis', name: 'Lisbon', country: 'Portugal', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon' },
  { id: 'syd', name: 'Sydney', country: 'Australia', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney' },
  { id: 'rio', name: 'Rio de Janeiro', country: 'Brazil', lat: -22.9068, lon: -43.1729, tz: 'America/Sao_Paulo' },
  { id: 'cpt', name: 'Cape Town', country: 'South Africa', lat: -33.9249, lon: 18.4241, tz: 'Africa/Johannesburg' },
  { id: 'mex', name: 'Mexico City', country: 'Mexico', lat: 19.4326, lon: -99.1332, tz: 'America/Mexico_City' },
];

describe('timezone resolution (Intl.DateTimeFormat)', () => {
  it('converts New York winter (EST) and summer (EDT) accurately', () => {
    const winter = localToUtc('2024-01-15', '12:00', 'America/New_York');
    expect(winter.utcIso).toBe('2024-01-15T17:00:00.000Z');
    expect(winter.offsetMinutes).toBe(-300);
    expect(winter.isDstAmbiguous).toBe(false);
    expect(winter.isDstNonExistent).toBe(false);
    expect(winter.isPre1970).toBe(false);

    const summer = localToUtc('2024-07-15', '12:00', 'America/New_York');
    expect(summer.utcIso).toBe('2024-07-15T16:00:00.000Z');
    expect(summer.offsetMinutes).toBe(-240);
    expect(summer.isDstAmbiguous).toBe(false);
    expect(summer.isDstNonExistent).toBe(false);
  });

  it('converts London GMT/BST and Tokyo JST accurately', () => {
    const lonWinter = localToUtc('2024-01-10', '09:30', 'Europe/London');
    expect(lonWinter.utcIso).toBe('2024-01-10T09:30:00.000Z');
    expect(lonWinter.offsetMinutes).toBe(0);

    const lonSummer = localToUtc('2024-07-10', '09:30', 'Europe/London');
    expect(lonSummer.utcIso).toBe('2024-07-10T08:30:00.000Z');
    expect(lonSummer.offsetMinutes).toBe(60);

    const tokyo = localToUtc('1995-04-02', '18:45', 'Asia/Tokyo');
    expect(tokyo.utcIso).toBe('1995-04-02T09:45:00.000Z');
    expect(tokyo.offsetMinutes).toBe(540);
    expect(tokyo.isDstAmbiguous).toBe(false);
    expect(tokyo.isDstNonExistent).toBe(false);
  });

  it('detects fall-back DST ambiguity in New York and London', () => {
    const nycFallBack = localToUtc('2024-11-03', '01:30', 'America/New_York');
    expect(nycFallBack.isDstAmbiguous).toBe(true);
    expect(nycFallBack.isDstNonExistent).toBe(false);
    expect(nycFallBack.ambiguousOffsetsMinutes).toEqual([-240, -300]);
    expect(nycFallBack.ambiguousUtcCandidates).toEqual([
      '2024-11-03T05:30:00.000Z',
      '2024-11-03T06:30:00.000Z',
    ]);
    expect(nycFallBack.notes.length).toBeGreaterThan(0);

    const londonFallBack = localToUtc('2024-10-27', '01:30', 'Europe/London');
    expect(londonFallBack.isDstAmbiguous).toBe(true);
    expect(londonFallBack.ambiguousOffsetsMinutes).toEqual([60, 0]);
  });

  it('detects spring-forward non-existent local time in New York', () => {
    const nycSpring = localToUtc('2024-03-10', '02:30', 'America/New_York');
    expect(nycSpring.isDstNonExistent).toBe(true);
    expect(nycSpring.isDstAmbiguous).toBe(false);
    expect(nycSpring.utcIso).toBe('2024-03-10T07:30:00.000Z');
    expect(nycSpring.offsetMinutes).toBe(-240);
  });

  it('flags pre-1970 historical birth dates', () => {
    const pre1970 = localToUtc('1965-08-14', '10:15', 'America/New_York');
    expect(pre1970.isPre1970).toBe(true);
    expect(pre1970.notes.some((n) => n.includes('1970'))).toBe(true);
  });

  it('rejects invalid IANA timezones', () => {
    expect(() => localToUtc('1990-05-10', '12:00', 'Invalid/Zone')).toThrow();
  });
});

describe('astrocartography planetary lines', () => {
  it('generates exactly 40 unique planetary lines (10 bodies x 4 angles)', () => {
    const lines = computePlanetaryLines(new Date('1992-06-21T14:30:00.000Z'));
    expect(lines).toHaveLength(40);

    const ids = new Set(lines.map((l) => l.id));
    expect(ids.size).toBe(40);

    for (const planet of PLANETS) {
      for (const angle of ANGLES) {
        expect(ids.has(`${planet}-${angle}`)).toBe(true);
      }
    }

    for (const line of lines) {
      expect(line.raHours).toBeGreaterThanOrEqual(0);
      expect(line.raHours).toBeLessThan(24);
      expect(line.decDeg).toBeGreaterThanOrEqual(-90);
      expect(line.decDeg).toBeLessThanOrEqual(90);
      expect(line.gmstHours).toBeGreaterThanOrEqual(0);
      expect(line.gmstHours).toBeLessThan(24);
      expect(line.segments.length).toBeGreaterThan(0);
    }
  });

  it('places Sun MC near Greenwich at equinox noon UTC and IC 180° opposite', () => {
    const lines = computePlanetaryLines(new Date('2025-03-20T12:00:00.000Z'));
    const sunMc = lines.find((l) => l.id === 'Sun-MC')!;
    const sunIc = lines.find((l) => l.id === 'Sun-IC')!;
    const sunAsc = lines.find((l) => l.id === 'Sun-ASC')!;
    const sunDsc = lines.find((l) => l.id === 'Sun-DSC')!;

    const mcLon = sunMc.segments[0][0][0];
    const icLon = sunIc.segments[0][0][0];
    // Equation of time on March 20 is ~7.5 min (~1.9°).
    expect(Math.abs(mcLon)).toBeLessThan(3);
    const diff = Math.abs(Math.abs(mcLon - icLon) - 180);
    expect(diff).toBeLessThan(0.01);

    // At equinox, Sun is rising (ASC) ~90° west of MC and setting (DSC) ~90° east of MC.
    const eqAscPt = sunAsc.segments.flat().find((p) => Math.abs(p[1]) < 1.0)!;
    const eqDscPt = sunDsc.segments.flat().find((p) => Math.abs(p[1]) < 1.0)!;
    expect(eqAscPt[0]).toBeCloseTo(mcLon - 90, 0);
    expect(eqDscPt[0]).toBeCloseTo(mcLon + 90, 0);
  });

  it('splits polylines at the ±180° antimeridian with no globe-spanning jumps', () => {
    const synthetic = splitAtAntimeridian([
      [175, 10],
      [178, 12],
      [-179, 14],
      [-176, 16],
    ]);
    expect(synthetic).toHaveLength(2);
    expect(synthetic[0][synthetic[0].length - 1][0]).toBe(180);
    expect(synthetic[1][0][0]).toBe(-180);

    // Sweep 6 different UTC hours across a year to ensure crossings are always cleanly split.
    const testDates = [
      '1990-01-01T00:00:00Z',
      '1996-05-14T04:15:00Z',
      '2001-09-22T09:30:00Z',
      '2008-12-21T13:45:00Z',
      '2015-03-10T18:00:00Z',
      '2024-07-04T22:20:00Z',
    ];

    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let maxDeltaLon = 0;
    let allFinite = true;

    for (const iso of testDates) {
      const lines = computePlanetaryLines(new Date(iso));
      for (const line of lines) {
        for (const seg of line.segments) {
          for (let i = 0; i < seg.length; i++) {
            const [lon, lat] = seg[i];
            if (!Number.isFinite(lon) || !Number.isFinite(lat)) allFinite = false;
            if (lon < minLon) minLon = lon;
            if (lon > maxLon) maxLon = lon;
            if (lat < minLat) minLat = lat;
            if (lat > maxLat) maxLat = lat;
            if (i > 0) {
              const dLon = Math.abs(lon - seg[i - 1][0]);
              if (dLon > maxDeltaLon) maxDeltaLon = dLon;
            }
          }
        }
      }
    }

    expect(allFinite).toBe(true);
    expect(minLon).toBeGreaterThanOrEqual(-180);
    expect(maxLon).toBeLessThanOrEqual(180);
    expect(minLat).toBeGreaterThanOrEqual(-90);
    expect(maxLat).toBeLessThanOrEqual(90);
    expect(maxDeltaLon).toBeLessThanOrEqual(180);
  });

  it('wraps MC/IC pole-to-pole (±89°) and ASC/DSC tangentially to exact ±(90° - |decDeg|) crests', () => {
    const testDates = [
      '1990-01-01T00:00:00Z',
      '1992-06-21T14:30:00Z',
      '2001-09-22T09:30:00Z',
      '2025-03-20T09:01:00Z',
    ];

    let maxDotVal = 0;
    for (const iso of testDates) {
      const lines = computePlanetaryLines(new Date(iso));
      for (const line of lines) {
        const pts = line.segments.flat();
        let minLat = Infinity;
        let maxLat = -Infinity;
        for (const p of pts) {
          if (p[1] < minLat) minLat = p[1];
          if (p[1] > maxLat) maxLat = p[1];
        }

        if (line.angle === 'MC' || line.angle === 'IC') {
          expect(minLat).toBeLessThanOrEqual(-89);
          expect(maxLat).toBeGreaterThanOrEqual(89);
        } else {
          const crestLat = 90 - Math.abs(line.decDeg);
          expect(Math.abs(maxLat - crestLat)).toBeLessThanOrEqual(2);
          expect(Math.abs(minLat + crestLat)).toBeLessThanOrEqual(2);

          // Verify orthogonality to planet zenith vector on the unit sphere.
          const deg2rad = Math.PI / 180;
          const subLon = normalizeLon((line.raHours - line.gmstHours) * 15) * deg2rad;
          const dec = line.decDeg * deg2rad;
          const sx = Math.cos(dec) * Math.cos(subLon);
          const sy = Math.cos(dec) * Math.sin(subLon);
          const sz = Math.sin(dec);
          for (const [lonDeg, latDeg] of pts) {
            const latR = latDeg * deg2rad;
            const lonR = lonDeg * deg2rad;
            const dotVal = Math.abs(
              sx * Math.cos(latR) * Math.cos(lonR) +
                sy * Math.cos(latR) * Math.sin(lonR) +
                sz * Math.sin(latR),
            );
            if (dotVal > maxDotVal) maxDotVal = dotVal;
          }
        }
      }
    }
    expect(maxDotVal).toBeLessThan(0.001);
  });
});

describe('distance, orb decay, scoring, comparison & couples', () => {
  it('computes accurate Haversine distance and smooth orb decay weights', () => {
    const nycToLondon = haversineKm(40.7128, -74.006, 51.5074, -0.1278);
    expect(nycToLondon).toBeGreaterThan(5500);
    expect(nycToLondon).toBeLessThan(5650);

    expect(orbWeight(0)).toBeCloseTo(1, 5);
    expect(orbWeight(ORB_MAX_KM / 2)).toBeCloseTo(0.5, 5);
    expect(orbWeight(ORB_MAX_KM)).toBe(0);
    expect(orbWeight(ORB_MAX_KM + 100)).toBe(0);
  });

  it('produces 5-dimension scores strictly within [0, 100] and favors points directly on Venus-DSC', () => {
    const lines = computePlanetaryLines(new Date('1994-08-18T11:20:00.000Z'));
    const scored = scoreCities(lines, SAMPLE_CITIES);
    expect(scored).toHaveLength(SAMPLE_CITIES.length);

    for (const item of scored) {
      expect(item.overallScore).toBeGreaterThanOrEqual(0);
      expect(item.overallScore).toBeLessThanOrEqual(100);
      for (const dim of DIMENSIONS) {
        expect(item.scores[dim]).toBeGreaterThanOrEqual(0);
        expect(item.scores[dim]).toBeLessThanOrEqual(100);
      }
      expect(item.closestLine).not.toBeNull();
    }

    // Place a test city directly on the Venus-DSC line.
    const venusDsc = lines.find((l) => l.id === 'Venus-DSC')!;
    const midPt = venusDsc.segments[0][Math.floor(venusDsc.segments[0].length / 2)];
    const onLineCity: CityLocation = {
      id: 'venus-point',
      name: 'Venus Point',
      country: 'Test',
      lat: midPt[1],
      lon: midPt[0],
    };
    const onLineScore = scoreCity(lines, onLineCity);
    expect(distanceToLineKm(onLineCity.lat, onLineCity.lon, venusDsc)).toBeLessThan(1);
    expect(onLineScore.influences.some((i) => i.lineId === 'Venus-DSC')).toBe(true);
    expect(onLineScore.scores.Love).toBeGreaterThan(BASELINE_SCORE);
  });

  it('never returns ghost 0% orbWeight influences from scoreCity', () => {
    const lines = computePlanetaryLines(new Date('1994-08-18T11:20:00.000Z'));
    const refLine = lines.find((l) => l.id === 'Mercury-ASC')!;
    const pts = refLine.segments[0];
    const [baseLon, baseLat] = pts[Math.floor(pts.length / 2)];

    // Sweep offsets from 0° to ~3.4° (~375 km) to hit the 325–349 km tail where rounded % would be 0.
    for (let step = 0; step <= 40; step++) {
      const probe: CityLocation = {
        id: `probe-${step}`,
        name: `Probe ${step}`,
        country: 'Test',
        lat: baseLat,
        lon: normalizeLon(baseLon + step * 0.085),
      };
      const result = scoreCity(lines, probe);
      for (const inf of result.influences) {
        expect(Math.round(inf.orbWeight * 100)).toBeGreaterThan(0);
      }
    }

    // Explicitly probe ~342 km due east of a meridian line (exact 0% ghost case).
    const sunMc = lines.find((l) => l.id === 'Sun-MC')!;
    const mcLon = sunMc.segments[0][0][0];
    const degPerKmEq = 1 / 111.32;
    const ghostCity: CityLocation = {
      id: 'ghost-342',
      name: 'Ghost 342km',
      country: 'Test',
      lat: 0,
      lon: normalizeLon(mcLon + 342 * degPerKmEq),
    };
    const ghostScore = scoreCity(lines, ghostCity);
    expect(ghostScore.influences.some((i) => i.lineId === 'Sun-MC')).toBe(false);
    for (const inf of ghostScore.influences) {
      expect(Math.round(inf.orbWeight * 100)).toBeGreaterThan(0);
    }
  });

  it('compares two cities transparently with exact dimension diffs', () => {
    const { lines } = computeChartFromBirthInput({
      birthDate: '1991-10-12',
      birthTime: '08:30',
      tz: 'Europe/London',
    });
    const cmp = compareCities(lines, SAMPLE_CITIES[0], SAMPLE_CITIES[1]);
    expect(cmp.dimensionDiffs).toHaveLength(5);
    expect(cmp.overallDelta).toBe(cmp.cityA.overallScore - cmp.cityB.overallScore);
    for (const diff of cmp.dimensionDiffs) {
      expect(diff.delta).toBe(diff.scoreA - diff.scoreB);
    }
    expect(cmp.summary.length).toBeGreaterThan(10);
  });

  it('computes couples compatibility intersections and echoing planets', () => {
    const chartA = computeChartFromBirthInput({
      birthDate: '1990-05-15',
      birthTime: '09:00',
      tz: 'America/New_York',
    });
    const chartB = computeChartFromBirthInput({
      birthDate: '1992-09-08',
      birthTime: '17:45',
      tz: 'Europe/London',
    });

    const coupleResults = scoreCouples(chartA.lines, chartB.lines, SAMPLE_CITIES);
    expect(coupleResults).toHaveLength(SAMPLE_CITIES.length);

    for (const res of coupleResults) {
      expect(res.coupleScore).toBeGreaterThanOrEqual(0);
      expect(res.coupleScore).toBeLessThanOrEqual(100);
      expect(res.balanceScore).toBeGreaterThanOrEqual(0);
      expect(res.balanceScore).toBeLessThanOrEqual(100);
      for (const dim of DIMENSIONS) {
        expect(res.scores[dim]).toBeGreaterThanOrEqual(0);
        expect(res.scores[dim]).toBeLessThanOrEqual(100);
      }
      // Verify sort order is descending by coupleScore.
    }
    for (let i = 1; i < coupleResults.length; i++) {
      expect(coupleResults[i - 1].coupleScore).toBeGreaterThanOrEqual(
        coupleResults[i].coupleScore,
      );
    }

    // Identical charts must echo every active planet in cities where they intersect.
    const sameCouple = scoreCouples(chartA.lines, chartA.lines, SAMPLE_CITIES);
    const active = sameCouple.find((c) => c.scoreA.influences.length > 0);
    if (active) {
      expect(active.hasIntersection).toBe(true);
      expect(active.balanceScore).toBe(100);
      expect(active.echoPlanets.length).toBeGreaterThan(0);
    }
  });
});

describe('birth-time sensitivity engine', () => {
  const birthInput = {
    birthDate: '1993-04-22',
    birthTime: '14:15',
    tz: 'America/New_York',
  };

  it('returns zero spread and high stability for deltaMinutes = 0', () => {
    const res = computeTimeSensitivity(birthInput, SAMPLE_CITIES, 0);
    expect(res.samples).toHaveLength(1);
    expect(res.primaryLines).toHaveLength(40);
    expect(res.summary.highCount).toBe(SAMPLE_CITIES.length);
    for (const c of res.cities) {
      expect(c.scoreSpread).toBe(0);
      expect(c.rankMin).toBe(c.primaryRank);
      expect(c.rankMax).toBe(c.primaryRank);
      expect(c.stability).toBe('high');
    }
  });

  it('evaluates -15m, nominal, and +15m samples accurately', () => {
    const res = computeTimeSensitivity(birthInput, SAMPLE_CITIES, 15);
    expect(res.samples.map((s) => s.label)).toEqual(['-15m', 'Nominal', '+15m']);
    for (const c of res.cities) {
      expect(c.sampleScores).toHaveLength(3);
      expect(c.scoreSpread).toBe(c.maxScore - c.minScore);
      expect(c.rankMin).toBeLessThanOrEqual(c.primaryRank);
      expect(c.rankMax).toBeGreaterThanOrEqual(c.primaryRank);
      expect(['high', 'medium', 'sensitive']).toContain(c.stability);
    }
  });

  it('samples 6 local times (02:00..22:00) for unknown birth time', () => {
    const res15 = computeTimeSensitivity(birthInput, SAMPLE_CITIES, 15);
    const resUnknown = computeTimeSensitivity(birthInput, SAMPLE_CITIES, 'unknown');

    expect(resUnknown.samples.map((s) => s.localTime)).toEqual([
      '02:00',
      '06:00',
      '10:00',
      '14:00',
      '18:00',
      '22:00',
    ]);
    for (const c of resUnknown.cities) {
      expect(c.sampleScores).toHaveLength(6);
      expect(c.minScore).toBeGreaterThanOrEqual(0);
      expect(c.maxScore).toBeLessThanOrEqual(100);
    }
    expect(resUnknown.summary.averageSpread).toBeGreaterThanOrEqual(res15.summary.averageSpread);
  });
});

function assertNoAntimeridianJump(segments: [number, number][][]) {
  for (const seg of segments) {
    for (let i = 0; i < seg.length; i++) {
      const [lon, lat] = seg[i];
      expect(Number.isFinite(lon)).toBe(true);
      expect(Number.isFinite(lat)).toBe(true);
      expect(lon).toBeGreaterThanOrEqual(-180);
      expect(lon).toBeLessThanOrEqual(180);
      expect(lat).toBeGreaterThanOrEqual(-90);
      expect(lat).toBeLessThanOrEqual(90);
      if (i > 0) {
        expect(Math.abs(lon - seg[i - 1][0])).toBeLessThanOrEqual(180);
      }
    }
  }
}

function pointInRing(lon: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

describe('solar terminator (computeSolarTerminator)', () => {
  it('places subsolar point near +23.4° on June solstice with night over South Pole', () => {
    const res = computeSolarTerminator(new Date('2025-06-21T12:00:00.000Z'));
    expect(res.subsolarLat).toBeGreaterThan(23.0);
    expect(res.subsolarLat).toBeLessThan(23.8);
    expect(Math.abs(res.subsolarLon)).toBeLessThan(2.0);
    expect(res.nightPolygon).toHaveLength(1);
    assertNoAntimeridianJump(res.nightPolygon);
    assertNoAntimeridianJump(res.terminatorLine);

    const ring = res.nightPolygon[0];
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    const antiLon = normalizeLon(res.subsolarLon + 180);
    expect(pointInRing(antiLon, -res.subsolarLat, ring)).toBe(true);
    expect(pointInRing(res.subsolarLon, res.subsolarLat, ring)).toBe(false);
    expect(pointInRing(0, -80, ring)).toBe(true);
    expect(pointInRing(0, 80, ring)).toBe(false);
  });

  it('places subsolar point near -23.4° on December solstice with night over North Pole', () => {
    const res = computeSolarTerminator(new Date('2025-12-21T12:00:00.000Z'));
    expect(res.subsolarLat).toBeLessThan(-23.0);
    expect(res.subsolarLat).toBeGreaterThan(-23.8);
    const ring = res.nightPolygon[0];
    assertNoAntimeridianJump(res.nightPolygon);
    assertNoAntimeridianJump(res.terminatorLine);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    expect(pointInRing(0, 80, ring)).toBe(true);
    expect(pointInRing(0, -80, ring)).toBe(false);
  });

  it('handles equinox cleanly with zero NaN and terminator orthogonal to subsolar vector', () => {
    const res = computeSolarTerminator(new Date('2025-03-20T09:01:00.000Z'));
    expect(Math.abs(res.subsolarLat)).toBeLessThan(0.5);
    assertNoAntimeridianJump(res.nightPolygon);
    assertNoAntimeridianJump(res.terminatorLine);

    const deg2rad = Math.PI / 180;
    const sLat = res.subsolarLat * deg2rad;
    const sLon = res.subsolarLon * deg2rad;
    const sx = Math.cos(sLat) * Math.cos(sLon);
    const sy = Math.cos(sLat) * Math.sin(sLon);
    const sz = Math.sin(sLat);

    for (const seg of res.terminatorLine) {
      for (const [lon, lat] of seg) {
        const pLat = lat * deg2rad;
        const pLon = lon * deg2rad;
        const dot =
          sx * Math.cos(pLat) * Math.cos(pLon) +
          sy * Math.cos(pLat) * Math.sin(pLon) +
          sz * Math.sin(pLat);
        expect(Math.abs(dot)).toBeLessThan(0.01);
      }
    }
  });
});

describe('paran crossings (computeParanCrossings & findParansForLatitude)', () => {
  const lines = computePlanetaryLines(new Date('1992-06-21T14:30:00.000Z'));
  const parans = computeParanCrossings(lines);

  it('computes real deduplicated crossings between distinct planets only', () => {
    expect(parans.length).toBeGreaterThanOrEqual(50);
    const ids = new Set<string>();
    for (const p of parans) {
      expect(p.planetA).not.toBe(p.planetB);
      expect(p.lat).toBeGreaterThanOrEqual(-90);
      expect(p.lat).toBeLessThanOrEqual(90);
      expect(p.lon).toBeGreaterThanOrEqual(-180);
      expect(p.lon).toBeLessThanOrEqual(180);
      expect(['harmonious', 'dynamic', 'nuanced']).toContain(p.tone);
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
    }
  });

  it('places every paran crossing accurately on both intersecting planetary lines', () => {
    const lineById = new Map(lines.map((l) => [l.id, l]));
    for (const p of parans.slice(0, 30)) {
      const lineA = lineById.get(`${p.planetA}-${p.angleA}`)!;
      const lineB = lineById.get(`${p.planetB}-${p.angleB}`)!;
      expect(distanceToLineKm(p.lat, p.lon, lineA)).toBeLessThan(1);
      expect(distanceToLineKm(p.lat, p.lon, lineB)).toBeLessThan(1);
    }
  });

  it('classifies paran tones deterministically (harmonious, dynamic, nuanced)', () => {
    const tones = new Set(parans.map((p) => p.tone));
    expect(tones.has('harmonious')).toBe(true);
    expect(tones.has('dynamic')).toBe(true);
    expect(tones.has('nuanced')).toBe(true);
    const venusJup = parans.find(
      (p) =>
        (p.planetA === 'Venus' && p.planetB === 'Jupiter') ||
        (p.planetA === 'Jupiter' && p.planetB === 'Venus'),
    );
    if (venusJup) {
      expect(venusJup.tone).toBe('harmonious');
    }
    const marsSat = parans.find(
      (p) =>
        (p.planetA === 'Mars' && p.planetB === 'Saturn') ||
        (p.planetA === 'Saturn' && p.planetB === 'Mars'),
    );
    if (marsSat) {
      expect(marsSat.tone).toBe('dynamic');
    }
  });

  it('filters and sorts latitude bands accurately with findParansForLatitude', () => {
    const targetLat = 40.7128;
    const defaultMatches = findParansForLatitude(targetLat, parans);
    const explicitMatches = findParansForLatitude(targetLat, parans, 1.0);
    expect(defaultMatches).toEqual(explicitMatches);

    for (let i = 0; i < defaultMatches.length; i++) {
      expect(Math.abs(defaultMatches[i].lat - targetLat)).toBeLessThanOrEqual(1.0);
      if (i > 0) {
        expect(Math.abs(defaultMatches[i].lat - targetLat)).toBeGreaterThanOrEqual(
          Math.abs(defaultMatches[i - 1].lat - targetLat) - 1e-9,
        );
      }
    }

    const wide = findParansForLatitude(targetLat, parans, 5.0);
    expect(wide.length).toBeGreaterThanOrEqual(defaultMatches.length);
  });

  it('is 100% deterministic across repeated computations', () => {
    const second = computeParanCrossings(lines);
    expect(second).toEqual(parans);
  });
});

describe('relocated Whole-Sign chart (computeRelocatedChart)', () => {
  it('computes accurate Tropical angles near equinox solar noon at Greenwich', () => {
    // On 2025-03-20 the Equation of Time is ~7.5 min, so local solar noon at Greenwich is ~12:08 UTC.
    const chart = computeRelocatedChart(new Date('2025-03-20T12:12:00.000Z'), 0, 0);
    // Sun is near 0° Aries -> MC near 0° Aries, ASC near 0° Cancer.
    expect(chart.mcLon).toBeLessThan(3.0);
    expect(chart.mcSign).toBe('Aries');
    expect(chart.ascLon).toBeGreaterThan(90);
    expect(chart.ascLon).toBeLessThan(93);
    expect((chart.icLon - chart.mcLon + 360) % 360).toBeCloseTo(180, 2);
    expect((chart.dscLon - chart.ascLon + 360) % 360).toBeCloseTo(180, 2);

    const sun = chart.planets.find((p) => p.planet === 'Sun')!;
    expect(sun.eclipticLon).toBeLessThan(1.5);
    expect(sun.sign).toBe('Aries');
    expect(sun.house).toBe(10);
    expect(sun.isAngular).toBe(true);
  });

  it('assigns exact Whole-Sign 12-house cusps and flags angular houses 1/4/7/10', () => {
    const chart = computeRelocatedChart(new Date('1994-08-18T11:20:00.000Z'), 40.7128, -74.006);
    expect(chart.houseCusps).toHaveLength(12);
    expect(chart.planets).toHaveLength(10);

    const ascSignIdx = ZODIAC_SIGNS.indexOf(chart.ascSign);
    expect(chart.houseCusps[0]).toBe(ascSignIdx * 30);
    for (let i = 1; i < 12; i++) {
      expect((chart.houseCusps[i] - chart.houseCusps[i - 1] + 360) % 360).toBe(30);
    }

    for (const p of chart.planets) {
      expect(ZODIAC_SIGNS).toContain(p.sign);
      expect(p.eclipticLon).toBeGreaterThanOrEqual(0);
      expect(p.eclipticLon).toBeLessThan(360);
      expect(p.degreeInSign).toBeGreaterThanOrEqual(0);
      expect(p.degreeInSign).toBeLessThan(30);
      expect(p.house).toBeGreaterThanOrEqual(1);
      expect(p.house).toBeLessThanOrEqual(12);
      const expectedHouse = ((ZODIAC_SIGNS.indexOf(p.sign) - ascSignIdx + 12) % 12) + 1;
      expect(p.house).toBe(expectedHouse);
      expect(p.isAngular).toBe([1, 4, 7, 10].includes(p.house));
    }

    expect(chart.angularPlanets).toEqual(chart.planets.filter((p) => p.isAngular));
  });

  it('places the Sun in House 4 (IC) when relocated 180° opposite the subsolar meridian', () => {
    const date = new Date('2025-03-20T12:12:00.000Z');
    const noonChart = computeRelocatedChart(date, 0, 0);
    const midnightChart = computeRelocatedChart(date, 0, 180);
    const sunNoon = noonChart.planets.find((p) => p.planet === 'Sun')!;
    const sunMidnight = midnightChart.planets.find((p) => p.planet === 'Sun')!;
    expect(sunNoon.house).toBe(10);
    expect(sunMidnight.house).toBe(4);
    expect(midnightChart.ascSign).not.toBe(noonChart.ascSign);
  });

  it('handles high latitudes safely without NaN or Infinity', () => {
    const north = computeRelocatedChart(new Date('2025-06-21T06:00:00.000Z'), 68.5, 25.0);
    const south = computeRelocatedChart(new Date('2025-12-21T18:00:00.000Z'), -68.5, 120.0);
    for (const c of [north, south]) {
      expect(Number.isFinite(c.ascLon)).toBe(true);
      expect(Number.isFinite(c.mcLon)).toBe(true);
      expect(c.planets).toHaveLength(10);
      expect(c.houseCusps).toHaveLength(12);
    }
  });
});

describe('local space lines (computeLocalSpaceLines)', () => {
  it('generates 10 azimuth rays originating at the birth coordinates', () => {
    const rays = computeLocalSpaceLines(
      new Date('1995-05-10T16:00:00.000Z'),
      35.6762,
      139.6503,
      12000,
    );
    expect(rays).toHaveLength(10);
    const planets = new Set(rays.map((r) => r.planet));
    expect(planets.size).toBe(10);

    for (const ray of rays) {
      expect(ray.azimuthDeg).toBeGreaterThanOrEqual(0);
      expect(ray.azimuthDeg).toBeLessThan(360);
      expect(ray.segments.length).toBeGreaterThan(0);
      assertNoAntimeridianJump(ray.segments);
      const start = ray.segments[0][0];
      expect(start[0]).toBeCloseTo(139.6503, 2);
      expect(start[1]).toBeCloseTo(35.6762, 2);
    }
  });

  it('splits Pacific-crossing local space rays cleanly across ±180°', () => {
    const rays = computeLocalSpaceLines(
      new Date('2000-01-01T00:00:00.000Z'),
      21.3069,
      -157.8583,
      15000,
    );
    for (const ray of rays) {
      assertNoAntimeridianJump(ray.segments);
    }
    expect(rays.some((r) => r.segments.length >= 2)).toBe(true);
  });

  it('handles zero maxRangeKm cleanly', () => {
    const rays = computeLocalSpaceLines(new Date('2024-01-01T00:00:00Z'), 51.5, -0.1, 0);
    expect(rays).toHaveLength(10);
    for (const ray of rays) {
      assertNoAntimeridianJump(ray.segments);
    }
  });
});

describe('planetary transit lines (computeTransitLines & scoreCityTransits)', () => {
  const targetDate = new Date('2026-12-26T08:00:00.000Z');

  it('defaults to the 5 outer planets (20 lines) and supports custom planet subsets', () => {
    const defaultLines = computeTransitLines(targetDate);
    expect(defaultLines).toHaveLength(20);
    const defaultPlanets = new Set(defaultLines.map((l) => l.planet));
    expect(defaultPlanets).toEqual(new Set(['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']));

    const subset = computeTransitLines(targetDate, ['Jupiter', 'Saturn']);
    expect(subset).toHaveLength(8);
    expect(new Set(subset.map((l) => l.planet))).toEqual(new Set(['Jupiter', 'Saturn']));
  });

  it('scores cities directly on Jupiter-MC with orbWeight ~1.0 and sorts descending', () => {
    const transitLines = computeTransitLines(targetDate);
    const jupMc = transitLines.find((l) => l.id === 'Jupiter-MC')!;
    const [lon, lat] = jupMc.segments[0][Math.floor(jupMc.segments[0].length / 2)];
    const activations = scoreCityTransits(transitLines, lat, lon);

    expect(activations.length).toBeGreaterThan(0);
    expect(activations[0].planet).toBe('Jupiter');
    expect(activations[0].angle).toBe('MC');
    expect(activations[0].distanceKm).toBeLessThan(1);
    expect(activations[0].orbWeight).toBeCloseTo(1, 2);
    expect(activations[0].tone).toBe('harmonious');

    for (let i = 1; i < activations.length; i++) {
      expect(activations[i - 1].orbWeight).toBeGreaterThanOrEqual(activations[i].orbWeight);
    }
  });
});

describe('great-circle arcs & additive CityLocation fields', () => {
  it('splits trans-Pacific arcs cleanly across ±180° and arches northward', () => {
    const tokyo: [number, number] = [139.6503, 35.6762];
    const sf: [number, number] = [-122.4194, 37.7749];
    const segments = computeGreatCircleArc(tokyo, sf, 80);
    expect(segments.length).toBeGreaterThanOrEqual(2);
    assertNoAntimeridianJump(segments);

    const maxLat = Math.max(...segments.flat().map((p) => p[1]));
    expect(maxLat).toBeGreaterThan(45);
  });

  it('handles coincident and near-antipodal arc endpoints gracefully', () => {
    const same = computeGreatCircleArc([10, 20], [10, 20], 16);
    assertNoAntimeridianJump(same);
    expect(same.length).toBe(1);

    const antipodal = computeGreatCircleArc([0, 0], [180, 0], 32);
    assertNoAntimeridianJump(antipodal);
    expect(antipodal.flat().length).toBeGreaterThan(10);
  });

  it('supports optional CityLocation metadata fields alongside minimal legacy records', () => {
    const enriched: CityLocation = {
      id: 'lis-v2',
      name: 'Lisbon',
      country: 'Portugal',
      lat: 38.7223,
      lon: -9.1393,
      tier: 'creative',
      vibe: 'Atlantic light & slow mornings',
      continent: 'Europe',
      climate: 'Mediterranean',
    };
    const lines = computePlanetaryLines(new Date('1994-08-18T11:20:00.000Z'));
    const result = scoreCity(lines, enriched);
    expect(result.city.tier).toBe('creative');
    expect(result.city.continent).toBe('Europe');
  });
});

describe('engine performance', () => {
  it('computes all 40 planetary lines in under 50ms', () => {
    const dates = Array.from(
      { length: 10 },
      (_, i) => new Date(Date.UTC(1990 + i, i % 12, 15, i * 2, 30, 0)),
    );
    // Warm up JIT once.
    computePlanetaryLines(dates[0]);

    const t0 = performance.now();
    for (const d of dates) {
      const lines = computePlanetaryLines(d);
      expect(lines).toHaveLength(40);
    }
    const avgMs = (performance.now() - t0) / dates.length;
    console.info(`[perf] computePlanetaryLines avg: ${avgMs.toFixed(2)}ms`);
    expect(avgMs).toBeLessThan(50);
  });

  it('scores couples across all 291 relocation cities in under 80ms with exact O(1) distanceToLineKm', () => {
    const allCities = relocationCities as CityLocation[];
    expect(allCities.length).toBeGreaterThanOrEqual(290);
    const linesA = computePlanetaryLines(new Date('1989-12-13T10:17:00.000Z'));
    const linesB = computePlanetaryLines(new Date('1992-07-04T21:40:00.000Z'));

    // Warm up JIT once.
    scoreCouples(linesA, linesB, allCities);

    const t0 = performance.now();
    const res = scoreCouples(linesA, linesB, allCities);
    const elapsedMs = performance.now() - t0;
    console.info(`[perf] scoreCouples (${allCities.length} cities): ${elapsedMs.toFixed(2)}ms`);
    expect(res).toHaveLength(allCities.length);
    expect(elapsedMs).toBeLessThan(80);
  });
});

describe('conversion astro-intelligence (caution, signature, timing, teaser)', () => {
  const birthDate = new Date('1992-06-21T14:30:00.000Z');
  const lines = computePlanetaryLines(birthDate);
  const allCities = relocationCities as CityLocation[];
  const rankedCities = scoreCities(lines, allCities).sort(
    (a, b) => b.overallScore - a.overallScore,
  );
  const parans = computeParanCrossings(lines);
  const transitLines = computeTransitLines(new Date('2026-12-26T08:00:00.000Z'));

  const FORBIDDEN_TERMS = [
    'paddle',
    'lemon squeezy',
    'astroclick',
    'astro*carto*graphy',
    'swiss ephemeris',
    'psychic',
    'fortune-telling',
    'guaranteed prediction',
  ];

  it('finds curated caution cities within 260 km of Saturn/Pluto/Mars with empowering copy', () => {
    const caution = computeCautionCities(lines, allCities, 3);
    expect(caution).toHaveLength(3);

    for (let i = 0; i < caution.length; i++) {
      const item = caution[i];
      expect(item.city.tier).not.toBe('unfiltered');
      expect(['Saturn', 'Pluto', 'Mars']).toContain(item.dominantLine.planet);
      expect(item.dominantLine.distanceKm).toBeLessThanOrEqual(260);
      expect(item.frictionScore).toBeGreaterThanOrEqual(1);
      expect(item.frictionScore).toBeLessThanOrEqual(100);
      expect(item.headline.length).toBeGreaterThan(5);
      expect(item.cautionNote.length).toBeGreaterThan(20);
      if (i > 0) {
        expect(caution[i - 1].frictionScore).toBeGreaterThanOrEqual(item.frictionScore);
      }
      const combined = `${item.headline} ${item.cautionNote}`.toLowerCase();
      for (const term of FORBIDDEN_TERMS) {
        expect(combined).not.toContain(term);
      }
      expect(combined).not.toMatch(/\b(cursed|doomed|fatal|disaster)\b/);
    }

    // Explicitly verify tier: 'unfiltered' cities directly on Pluto-MC are excluded.
    const plutoMc = lines.find((l) => l.id === 'Pluto-MC')!;
    const [lon, lat] = plutoMc.segments[0][Math.floor(plutoMc.segments[0].length / 2)];
    const filteredOut = computeCautionCities(lines, [
      { id: 'raw-unfiltered', name: 'Hidden Raw', country: 'Test', lat, lon, tier: 'unfiltered' },
    ]);
    expect(filteredOut).toHaveLength(0);

    // Determinism check.
    expect(computeCautionCities(lines, allCities, 3)).toEqual(caution);

    // Distinct planet-angle pairs across top 3 caution cities.
    const distinctLineIds = new Set(caution.map((c) => c.dominantLine.lineId));
    expect(distinctLineIds.size).toBe(3);

    // Never duplicates high-resonance power cities (overallScore >= 72) or excluded IDs.
    const powerIds = new Set(
      rankedCities.filter((c) => c.overallScore >= 72).map((c) => c.city.id),
    );
    for (const item of caution) {
      expect(powerIds.has(item.city.id)).toBe(false);
    }
    const excluded = new Set([caution[0].city.id, caution[1].city.id]);
    const afterExclude = computeCautionCities(lines, allCities, 3, excluded);
    for (const item of afterExclude) {
      expect(excluded.has(item.city.id)).toBe(false);
    }
  });

  it('synthesizes a deterministic ChartSignature with real counts from ranked cities & parans', () => {
    const sig = computeChartSignature(lines, rankedCities, parans);
    expect(PLANETS).toContain(sig.dominantPlanet);
    expect(ANGLES).toContain(sig.dominantAngle);
    expect(sig.headline.length).toBeGreaterThan(5);
    expect(sig.subline.length).toBeGreaterThan(20);
    expect(sig.primaryCorridor.length).toBeGreaterThan(4);
    expect(sig.powerCityCount).toBe(
      rankedCities.filter((c) => c.overallScore >= 72).length,
    );
    // Core caution count uses <= 125 km orb & overallScore < 68 (far tighter than broad 260 km scan).
    const broad260Count = computeCautionCities(
      lines,
      rankedCities.map((c) => c.city),
      rankedCities.length,
    ).length;
    expect(sig.cautionCityCount).toBeGreaterThanOrEqual(0);
    expect(sig.cautionCityCount).toBeLessThanOrEqual(broad260Count);
    expect(sig.paranCount).toBe(parans.length);

    const combined = `${sig.headline} ${sig.subline}`.toLowerCase();
    for (const term of FORBIDDEN_TERMS) {
      expect(combined).not.toContain(term);
    }

    expect(computeChartSignature(lines, rankedCities, parans)).toEqual(sig);
  });

  it('computes 3 concrete 2026-2027 outer-planet timing highlights matching top cities', () => {
    const topCities = rankedCities.slice(0, 12);
    const highlights = computeTimingHighlights(transitLines, topCities);
    expect(highlights).toHaveLength(3);

    const validOuter = new Set(['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
    const topNames = new Set(topCities.map((c) => c.city.name));
    const quarters = new Set<string>();
    const planets = new Set<string>();
    const themes = new Set<string>();

    for (const h of highlights) {
      expect(h.quarter).toMatch(/^Q[1-4] 202[67]$/);
      expect(validOuter.has(h.planet)).toBe(true);
      expect(topNames.has(h.cityName)).toBe(true);
      expect(h.theme).toMatch(/\d+\s*km/);
      quarters.add(h.quarter);
      planets.add(h.planet);
      themes.add(h.theme);

      const lower = h.theme.toLowerCase();
      for (const term of FORBIDDEN_TERMS) {
        expect(lower).not.toContain(term);
      }
    }
    expect(quarters.size).toBe(3);
    expect(planets.size).toBe(3);
    expect(themes.size).toBe(3);

    // Determinism & empty-input safety.
    expect(computeTimingHighlights(transitLines, topCities)).toEqual(highlights);
    expect(computeTimingHighlights([], topCities)).toEqual([]);
    expect(computeTimingHighlights(transitLines, [])).toEqual([]);
  });

  it('builds a real proximity-backed timing highlight when a top city sits directly on Jupiter-MC', () => {
    const jupMc = transitLines.find((l) => l.id === 'Jupiter-MC')!;
    const [lon, lat] = jupMc.segments[0][Math.floor(jupMc.segments[0].length / 2)];
    const exactScore = scoreCity(lines, {
      id: 'jup-hub',
      name: 'Meridian City',
      country: 'Testland',
      lat,
      lon,
    });
    const highlights = computeTimingHighlights(transitLines, [exactScore]);
    expect(highlights.length).toBeGreaterThanOrEqual(1);
    const jupHit = highlights.find(
      (h) => h.cityName === 'Meridian City' && h.planet === 'Jupiter',
    );
    expect(jupHit).toBeDefined();
    expect(jupHit!.theme).toMatch(/Jupiter MC within [01] km/);
  });

  it('builds mystery teasers for locked #4-#10 cities without leaking the city name', () => {
    const lockedSlice = rankedCities.slice(3, 10);
    expect(lockedSlice).toHaveLength(7);

    for (const entry of lockedSlice) {
      const teaser = buildMysteryTeaser(entry);
      expect(teaser.regionLabel.length).toBeGreaterThan(2);
      expect(teaser.hook.length).toBeGreaterThan(15);
      expect(teaser.planetBadges.length).toBeGreaterThanOrEqual(1);
      expect(teaser.planetBadges.length).toBeLessThanOrEqual(3);

      const cityNameLower = entry.city.name.toLowerCase();
      expect(teaser.regionLabel.toLowerCase()).not.toContain(cityNameLower);
      expect(teaser.hook.toLowerCase()).not.toContain(cityNameLower);

      if (entry.closestLine) {
        expect(teaser.hook).toMatch(/\d+\s*km/);
      }
      for (const badge of teaser.planetBadges) {
        expect(PLANETS).toContain(badge.planet);
        expect(ANGLES).toContain(badge.angle);
      }
    }
  });

  it('scrubs city name even if vibe or climate contains the city name directly', () => {
    const leakyCity = scoreCity(lines, {
      id: 'kyoto-test',
      name: 'Kyoto',
      country: 'Japan',
      lat: 35.0116,
      lon: 135.7681,
      continent: 'Asia',
      vibe: 'Kyoto temple calm',
      climate: 'Four crisp Japan seasons',
    });
    const teaser = buildMysteryTeaser(leakyCity);
    expect(teaser.regionLabel).toBe('Asia');
    expect(teaser.hook.toLowerCase()).not.toContain('kyoto');
    expect(teaser.hook.toLowerCase()).not.toContain('japan');

    // Preserves proper-noun casing in vibe and climate.
    const properCity = scoreCity(lines, {
      id: 'galway-test',
      name: 'Galway',
      country: 'Ireland',
      lat: 53.2707,
      lon: -9.0568,
      continent: 'Europe',
      vibe: 'Wild Atlantic Fiddle',
      climate: 'Dry sunny Mediterranean',
    });
    const properTeaser = buildMysteryTeaser(properCity);
    expect(properTeaser.hook).toContain('Wild Atlantic Fiddle');
    expect(properTeaser.hook).toContain('dry sunny Mediterranean');
  });
});
