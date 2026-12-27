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
  computeBirthdayCities,
  computeBodyEclipticLon,
  computeCautionCities,
  computeChartFromBirthInput,
  computeChartSignature,
  computeGreatCircleArc,
  computeLocalSpaceLines,
  computeParanCrossings,
  computePersonalTransits,
  computePlanetaryLines,
  computeRelocatedChart,
  computeRelocatedDiff,
  computeSolarReturnUtc,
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
  type BirthInput,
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
  it('generates exactly 48 unique planetary lines (12 bodies x 4 angles)', () => {
    const lines = computePlanetaryLines(new Date('1992-06-21T14:30:00.000Z'));
    expect(lines).toHaveLength(48);

    const ids = new Set(lines.map((l) => l.id));
    expect(ids.size).toBe(48);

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
    expect(res.primaryLines).toHaveLength(48);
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

  it('keeps a shared endpoint once across runs and a later crossing in a short final run', () => {
    // There are 16 arcs before longitude zero and only three after it.
    const equator = Array.from({ length: 20 }, (_, i): [number, number] => [i - 16, 0]);
    const east = { ...lines[0], planet: 'Sun' as const, id: 'Sun-MC', segments: [equator] };
    const north = {
      ...lines[1], planet: 'Moon' as const, id: 'Moon-IC',
      segments: [
        [[0, -1], [0, 1]],
        [[2.5, 1], [2.5, -1]],
      ] as [number, number][][],
    };
    const crossings = computeParanCrossings([east, north]);
    expect(crossings.map(({ id }) => id)).toEqual(['Moon-IC_x_Sun-MC-1', 'Moon-IC_x_Sun-MC-2']);
    expect(crossings[0].lon).toBeCloseTo(0);
    expect(crossings[1].lon).toBeCloseTo(2.5);
    expect(computeParanCrossings([north, east])).toEqual(crossings);
  });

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
    expect(chart.planets).toHaveLength(12);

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
      expect(c.planets).toHaveLength(12);
      expect(c.houseCusps).toHaveLength(12);
    }
  });
});

describe('local space lines (computeLocalSpaceLines)', () => {
  it('generates 12 azimuth rays originating at the birth coordinates', () => {
    const rays = computeLocalSpaceLines(
      new Date('1995-05-10T16:00:00.000Z'),
      35.6762,
      139.6503,
      12000,
    );
    expect(rays).toHaveLength(12);
    const planets = new Set(rays.map((r) => r.planet));
    expect(planets.size).toBe(12);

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
    expect(rays).toHaveLength(12);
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
  it('computes all 48 planetary lines in under 50ms', () => {
    const dates = Array.from(
      { length: 10 },
      (_, i) => new Date(Date.UTC(1990 + i, i % 12, 15, i * 2, 30, 0)),
    );
    // Warm up JIT once.
    computePlanetaryLines(dates[0]);

    const t0 = performance.now();
    for (const d of dates) {
      const lines = computePlanetaryLines(d);
      expect(lines).toHaveLength(48);
    }
    const avgMs = (performance.now() - t0) / dates.length;
    console.info(`[perf] computePlanetaryLines (48 lines) avg: ${avgMs.toFixed(2)}ms`);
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

// ============================================================================
// V5 Engine Test Suites (48 Lines, Crucible Fix, Personal Transits, Diff, Solar Return)
// ============================================================================

const TAYLOR_SWIFT_BIRTH: BirthInput = {
  birthDate: '1989-12-13',
  birthTime: '05:17',
  tz: 'America/New_York',
  lat: 40.3356,
  lon: -75.9269,
  city: 'Reading, PA',
  country: 'United States',
};

const EINSTEIN_BIRTH: BirthInput = {
  birthDate: '1879-03-14',
  birthTime: '11:30',
  tz: 'Europe/Berlin',
  lat: 48.4011,
  lon: 9.9876,
  city: 'Ulm',
  country: 'Germany',
};

const COMPLIANCE_FORBIDDEN = [
  'paddle',
  'lemon squeezy',
  'astroclick',
  'astro*carto*graphy',
  'swiss ephemeris',
  'psychic',
  'fortune-telling',
];

describe('V5 48-line Chiron & NorthNode ephemeris', () => {
  it('verifies Chiron tropical longitude for Taylor Swift (1989-12-13) in Cancer (~14°-16° Cancer)', () => {
    const { timezone } = computeChartFromBirthInput(TAYLOR_SWIFT_BIRTH);
    const chironLon = computeBodyEclipticLon('Chiron', timezone.utcDate);
    // 14°–16° Cancer = 104°–106° tropical ecliptic longitude
    expect(chironLon).toBeGreaterThanOrEqual(104.0);
    expect(chironLon).toBeLessThanOrEqual(106.5);

    const chart = computeRelocatedChart(timezone.utcDate, 40.3356, -75.9269);
    const chiron = chart.planets.find((p) => p.planet === 'Chiron')!;
    expect(chiron.sign).toBe('Cancer');
    expect(chiron.degreeInSign).toBeGreaterThanOrEqual(14);
    expect(chiron.degreeInSign).toBeLessThanOrEqual(16.5);
  });

  it('verifies Chiron tropical longitude on 2026-01-01 in Aries (~21°-24° Aries)', () => {
    const lon2026 = computeBodyEclipticLon('Chiron', new Date('2026-01-01T00:00:00.000Z'));
    expect(lon2026).toBeGreaterThanOrEqual(20.5);
    expect(lon2026).toBeLessThanOrEqual(24.5);

    const chart = computeRelocatedChart(new Date('2026-01-01T00:00:00.000Z'), 51.5, -0.1);
    const chiron = chart.planets.find((p) => p.planet === 'Chiron')!;
    expect(chiron.sign).toBe('Aries');
  });

  it('verifies True Lunar NorthNode for Taylor Swift (1989-12-13) in Aquarius (~18°-20° Aquarius)', () => {
    const { timezone } = computeChartFromBirthInput(TAYLOR_SWIFT_BIRTH);
    const nodeLon = computeBodyEclipticLon('NorthNode', timezone.utcDate);
    // 18°–20° Aquarius = 318°–320° tropical ecliptic longitude
    expect(nodeLon).toBeGreaterThanOrEqual(317.8);
    expect(nodeLon).toBeLessThanOrEqual(320.2);

    const chart = computeRelocatedChart(timezone.utcDate, 40.3356, -75.9269);
    const node = chart.planets.find((p) => p.planet === 'NorthNode')!;
    expect(node.sign).toBe('Aquarius');
  });

  it('verifies True Lunar NorthNode on 2026-06-15 in Pisces (~1°-4° Pisces)', () => {
    const nodeLon = computeBodyEclipticLon('NorthNode', new Date('2026-06-15T00:00:00.000Z'));
    // 1°–4° Pisces = 331°–334° tropical ecliptic longitude
    expect(nodeLon).toBeGreaterThanOrEqual(331.0);
    expect(nodeLon).toBeLessThanOrEqual(334.0);

    const chart = computeRelocatedChart(new Date('2026-06-15T00:00:00.000Z'), 0, 0);
    const node = chart.planets.find((p) => p.planet === 'NorthNode')!;
    expect(node.sign).toBe('Pisces');
  });

  it('produces unbroken pole-to-pole MC/IC & crest-tangent ASC/DSC curves for Chiron and NorthNode', () => {
    const lines = computePlanetaryLines(new Date('1989-12-13T10:17:00.000Z'));
    const extraLines = lines.filter((l) => l.planet === 'Chiron' || l.planet === 'NorthNode');
    expect(extraLines).toHaveLength(8);

    for (const line of extraLines) {
      assertNoAntimeridianJump(line.segments);
      const pts = line.segments.flat();
      const lats = pts.map((p) => p[1]);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);

      if (line.angle === 'MC' || line.angle === 'IC') {
        expect(minLat).toBeLessThanOrEqual(-89);
        expect(maxLat).toBeGreaterThanOrEqual(89);
      } else {
        const crestLat = 90 - Math.abs(line.decDeg);
        expect(Math.abs(maxLat - crestLat)).toBeLessThanOrEqual(2);
        expect(Math.abs(minLat + crestLat)).toBeLessThanOrEqual(2);
      }
    }
  });

  it('includes Chiron and NorthNode in parans, local space rays, and scoring affinities', () => {
    const utc = new Date('1989-12-13T10:17:00.000Z');
    const lines = computePlanetaryLines(utc);
    const parans = computeParanCrossings(lines);
    expect(parans.some((p) => p.planetA === 'Chiron' || p.planetB === 'Chiron')).toBe(true);
    expect(parans.some((p) => p.planetA === 'NorthNode' || p.planetB === 'NorthNode')).toBe(true);

    const rays = computeLocalSpaceLines(utc, 40.3356, -75.9269);
    expect(rays.some((r) => r.planet === 'Chiron')).toBe(true);
    expect(rays.some((r) => r.planet === 'NorthNode')).toBe(true);

    const chironIc = lines.find((l) => l.id === 'Chiron-IC')!;
    const chironPt = chironIc.segments[0][Math.floor(chironIc.segments[0].length / 2)];
    const chironScore = scoreCity(lines, {
      id: 'chiron-pt',
      name: 'Chiron Sanctuary',
      country: 'Test',
      lat: chironPt[1],
      lon: chironPt[0],
    });
    const chironInf = chironScore.influences.find((i) => i.lineId === 'Chiron-IC')!;
    expect(chironInf.polarity).toBe('nuanced');
    expect(chironScore.scores.Peace).toBeGreaterThan(BASELINE_SCORE);

    const nodeMc = lines.find((l) => l.id === 'NorthNode-MC')!;
    const nodePt = nodeMc.segments[0][Math.floor(nodeMc.segments[0].length / 2)];
    const nodeScore = scoreCity(lines, {
      id: 'node-pt',
      name: 'Node Peak',
      country: 'Test',
      lat: nodePt[1],
      lon: nodePt[0],
    });
    const nodeInf = nodeScore.influences.find((i) => i.lineId === 'NorthNode-MC')!;
    expect(nodeInf.polarity).toBe('harmonious');
    expect(nodeScore.scores.Career).toBeGreaterThan(BASELINE_SCORE);
  });

  it('accepts all optional V5 lifestyle fields on CityLocation', () => {
    const lifestyleCity: CityLocation = {
      id: 'lisbon-v5',
      name: 'Lisbon',
      country: 'Portugal',
      lat: 38.7223,
      lon: -9.1393,
      walkableSafe: true,
      costTier: 'moderate',
      climateGroup: 'warm',
      terrain: 'coastal',
      nomadFriendly: true,
    };
    const lines = computePlanetaryLines(new Date('1989-12-13T10:17:00.000Z'));
    const res = scoreCity(lines, lifestyleCity);
    expect(res.city.walkableSafe).toBe(true);
    expect(res.city.costTier).toBe('moderate');
    expect(res.city.climateGroup).toBe('warm');
    expect(res.city.terrain).toBe('coastal');
    expect(res.city.nomadFriendly).toBe(true);
  });
});

describe('V5 malefic stacking paradox fix & crucible zones', () => {
  const allCities = relocationCities as CityLocation[];
  const { lines: taylorLines } = computeChartFromBirthInput(TAYLOR_SWIFT_BIRTH);
  const taylorRanked = scoreCities(taylorLines, allCities);

  it('prevents Taylor Swift Saturn-ASC Bergen (16 km) from ranking as #01 Power Sanctuary', () => {
    const bergen = taylorRanked.find((c) => c.city.name === 'Bergen')!;
    expect(bergen).toBeDefined();
    // Saturn ASC must remain visible as the #1 tightest influence (never hidden!)
    expect(bergen.influences[0].lineId).toBe('Saturn-ASC');
    expect(bergen.influences[0].distanceKm).toBeLessThan(25);
    // Strict orbWeight descending invariant
    for (let i = 1; i < bergen.influences.length; i++) {
      expect(bergen.influences[i - 1].orbWeight).toBeGreaterThanOrEqual(
        bergen.influences[i].orbWeight,
      );
    }
    // Crucible flagged & penalized cleanly below Power Sanctuary threshold
    expect(bergen.isCrucible).toBe(true);
    expect(bergen.overallScore).toBeLessThan(72);
    expect(bergen.sanctuaryScore).toBeDefined();
    expect(bergen.sanctuaryScore!).toBeLessThan(65);
    expect(taylorRanked[0].city.name).not.toBe('Bergen');
    expect(taylorRanked[0].isCrucible).toBe(false);
  });

  it('surfaces Bergen prominently in computeCautionCities and supports up to 12 ranked crucible zones', () => {
    const crucibles = computeCautionCities(taylorLines, allCities, 12);
    expect(crucibles.length).toBeGreaterThanOrEqual(8);
    expect(crucibles.length).toBeLessThanOrEqual(12);
    expect(crucibles.some((c) => c.city.name === 'Bergen')).toBe(true);

    for (let i = 1; i < crucibles.length; i++) {
      expect(crucibles[i - 1].frictionScore).toBeGreaterThanOrEqual(crucibles[i].frictionScore);
    }
    for (const item of crucibles) {
      const lower = `${item.headline} ${item.cautionNote}`.toLowerCase();
      for (const term of COMPLIANCE_FORBIDDEN) {
        expect(lower).not.toContain(term);
      }
    }
  });

  it('applies friction penalty to unmitigated Saturn/Pluto/Mars hits and computes valid sanctuaryScore everywhere', () => {
    for (const entry of taylorRanked) {
      expect(entry.overallScore).toBeGreaterThanOrEqual(0);
      expect(entry.overallScore).toBeLessThanOrEqual(100);
      expect(entry.sanctuaryScore).toBeDefined();
      expect(entry.sanctuaryScore!).toBeGreaterThanOrEqual(0);
      expect(entry.sanctuaryScore!).toBeLessThanOrEqual(100);
      expect(typeof entry.isCrucible).toBe('boolean');
    }

    // Synthetic city directly on Pluto-MC must be flagged as crucible
    const plutoMc = taylorLines.find((l) => l.id === 'Pluto-MC')!;
    const [pLon, pLat] = plutoMc.segments[0][Math.floor(plutoMc.segments[0].length / 2)];
    const plutoScore = scoreCity(taylorLines, {
      id: 'pluto-exact',
      name: 'Pluto Exact',
      country: 'Test',
      lat: pLat,
      lon: pLon,
    });
    expect(plutoScore.isCrucible).toBe(true);
    expect(plutoScore.overallScore).toBeLessThan(72);

    // Synthetic city directly on Venus-DSC should NOT be crucible and should have high sanctuaryScore
    const venusDsc = taylorLines.find((l) => l.id === 'Venus-DSC')!;
    const [vLon, vLat] = venusDsc.segments[0][Math.floor(venusDsc.segments[0].length / 2)];
    const venusScore = scoreCity(taylorLines, {
      id: 'venus-exact',
      name: 'Venus Exact',
      country: 'Test',
      lat: vLat,
      lon: vLon,
    });
    expect(venusScore.isCrucible).toBe(false);
    expect(venusScore.sanctuaryScore!).toBeGreaterThan(plutoScore.sanctuaryScore!);
  });
});

describe('V5 personal 2026-2027 transit engine (computePersonalTransits)', () => {
  const allCities = relocationCities as CityLocation[];
  const taylorLines = computeChartFromBirthInput(TAYLOR_SWIFT_BIRTH).lines;
  const einsteinLines = computeChartFromBirthInput(EINSTEIN_BIRTH).lines;
  const taylorTop = scoreCities(taylorLines, allCities).slice(0, 12);
  const einsteinTop = scoreCities(einsteinLines, allCities).slice(0, 12);

  it('computes 6-12 distinct real personal transit windows for Taylor Swift across 2026-2027', () => {
    const windows = computePersonalTransits(TAYLOR_SWIFT_BIRTH, taylorTop, 2026, 2027);
    expect(windows.length).toBeGreaterThanOrEqual(6);
    expect(windows.length).toBeLessThanOrEqual(12);

    const ids = new Set<string>();
    const outerPlanets = new Set(['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
    const validAspects = new Set(['conjunction', 'trine', 'square', 'opposition']);
    const validTones = new Set(['harmonious', 'dynamic', 'nuanced']);

    for (const w of windows) {
      expect(ids.has(w.id)).toBe(false);
      ids.add(w.id);
      expect(outerPlanets.has(w.transitPlanet)).toBe(true);
      expect(validAspects.has(w.aspect)).toBe(true);
      expect(validTones.has(w.tone)).toBe(true);
      expect(w.orbDeg).toBeGreaterThanOrEqual(0);
      expect(w.orbDeg).toBeLessThanOrEqual(2.0);
      expect(Date.parse(w.startIso)).toBeLessThanOrEqual(Date.parse(w.endIso));
      expect(w.monthLabel).toMatch(/202[67]/);
      expect(w.monthLabel).not.toMatch(/^Q[1-4]/);
      expect(w.note).not.toMatch(/\d{3,}\s*km/);

      if (w.targetType === 'relocated-angle') {
        expect(w.cityId).toBeTruthy();
        expect(w.cityName).toBeTruthy();
      }

      const lower = `${w.headline} ${w.note}`.toLowerCase();
      for (const term of COMPLIANCE_FORBIDDEN) {
        expect(lower).not.toContain(term);
      }
    }

    // Should include at least one merged multi-month range (e.g. "May–Jul 2027")
    expect(windows.some((w) => w.monthLabel.includes('–'))).toBe(true);
    // Should include both natal-planet and relocated-angle activations
    expect(windows.some((w) => w.targetType === 'natal-planet')).toBe(true);
    expect(windows.some((w) => w.targetType === 'relocated-angle')).toBe(true);
  });

  it('produces completely different personal transit calendars for Taylor Swift vs Albert Einstein', () => {
    const taylorWindows = computePersonalTransits(TAYLOR_SWIFT_BIRTH, taylorTop, 2026, 2027);
    const einsteinWindows = computePersonalTransits(EINSTEIN_BIRTH, einsteinTop, 2026, 2027);

    expect(einsteinWindows.length).toBeGreaterThanOrEqual(6);
    expect(einsteinWindows.length).toBeLessThanOrEqual(12);

    const taylorSigs = new Set(
      taylorWindows.map((w) => `${w.transitPlanet}|${w.aspect}|${w.targetLabel}|${w.monthLabel}`),
    );
    const einsteinSigs = new Set(
      einsteinWindows.map((w) => `${w.transitPlanet}|${w.aspect}|${w.targetLabel}|${w.monthLabel}`),
    );
    const overlap = [...taylorSigs].filter((s) => einsteinSigs.has(s));
    expect(overlap.length).toBeLessThanOrEqual(1);
    expect(taylorWindows.map((w) => w.id)).not.toEqual(einsteinWindows.map((w) => w.id));
  });

  it('handles empty topCities, invalid year range, and determinism cleanly', () => {
    const natalOnly = computePersonalTransits(TAYLOR_SWIFT_BIRTH, [], 2026, 2027);
    expect(natalOnly.length).toBeGreaterThanOrEqual(6);
    expect(natalOnly.every((w) => w.targetType === 'natal-planet')).toBe(true);
    expect(computePersonalTransits(TAYLOR_SWIFT_BIRTH, [], 2026, 2027)).toEqual(natalOnly);
    expect(computePersonalTransits(TAYLOR_SWIFT_BIRTH, taylorTop, 2028, 2026)).toEqual([]);
  });

  it('derives personalized highlights in computeTimingHighlights when birthInput is supplied', () => {
    const transitLines = computeTransitLines(new Date('2026-12-26T08:00:00.000Z'));
    const taylorHighlights = computeTimingHighlights(transitLines, taylorTop, TAYLOR_SWIFT_BIRTH);
    const einsteinHighlights = computeTimingHighlights(transitLines, einsteinTop, EINSTEIN_BIRTH);

    expect(taylorHighlights).toHaveLength(3);
    expect(einsteinHighlights).toHaveLength(3);
    expect(taylorHighlights).not.toEqual(einsteinHighlights);

    for (const h of [...taylorHighlights, ...einsteinHighlights]) {
      expect(h.quarter).toMatch(/202[67]/);
      expect(h.quarter).not.toMatch(/^Q[1-4]/);
      expect(h.theme).toContain('orb');
      expect(h.theme).not.toMatch(/\d{3,}\s*km/);
    }
  });
});

describe('V5 relocated house shift diff & aspect chords (computeRelocatedDiff)', () => {
  it('computes Natal -> Relocated Rising shift, all 12 house shifts, keyShifts, and <=5° aspects', () => {
    // Relocate Taylor Swift from Reading PA (40.34, -75.93) to Tokyo (35.68, 139.65)
    const diff = computeRelocatedDiff(TAYLOR_SWIFT_BIRTH, 35.6762, 139.6503);

    expect(diff.natalChart.planets).toHaveLength(12);
    expect(diff.relocatedChart.planets).toHaveLength(12);
    expect(diff.shifts).toHaveLength(12);
    expect(diff.risingShiftLabel).toBe(
      `${diff.natalChart.ascSign} Rising → ${diff.relocatedChart.ascSign} Rising`,
    );
    expect(diff.natalChart.ascSign).not.toBe(diff.relocatedChart.ascSign);

    for (const shift of diff.shifts) {
      expect(PLANETS).toContain(shift.planet);
      expect(shift.natalHouse).toBeGreaterThanOrEqual(1);
      expect(shift.natalHouse).toBeLessThanOrEqual(12);
      expect(shift.relocatedHouse).toBeGreaterThanOrEqual(1);
      expect(shift.relocatedHouse).toBeLessThanOrEqual(12);
      expect(shift.shifted).toBe(shift.natalHouse !== shift.relocatedHouse);
      expect(shift.summary.length).toBeGreaterThan(15);
    }

    // keyShifts must only contain shifted planets entering 1/4/7/10 or exiting 6/8/12
    expect(diff.keyShifts.length).toBeGreaterThan(0);
    for (const ks of diff.keyShifts) {
      expect(ks.shifted).toBe(true);
      const entersAngular = [1, 4, 7, 10].includes(ks.relocatedHouse);
      const exitsHidden = [6, 8, 12].includes(ks.natalHouse);
      expect(entersAngular || exitsHidden).toBe(true);
    }

    // Aspect chords strictly within <= 5° orb and sorted ascending by orbDeg
    expect(diff.aspects.length).toBeGreaterThan(0);
    const validAspects = new Set(['conjunction', 'sextile', 'square', 'trine', 'opposition']);
    for (let i = 0; i < diff.aspects.length; i++) {
      const asp = diff.aspects[i];
      expect(asp.planetA).not.toBe(asp.planetB);
      expect(validAspects.has(asp.aspect)).toBe(true);
      expect(asp.orbDeg).toBeGreaterThanOrEqual(0);
      expect(asp.orbDeg).toBeLessThanOrEqual(5.0);
      expect(['harmonious', 'dynamic', 'nuanced']).toContain(asp.tone);
      if (i > 0) {
        expect(diff.aspects[i - 1].orbDeg).toBeLessThanOrEqual(asp.orbDeg);
      }
    }
  });

  it('reports zero shifted houses when relocating to exact birthplace coordinates', () => {
    const samePlace = computeRelocatedDiff(
      TAYLOR_SWIFT_BIRTH,
      TAYLOR_SWIFT_BIRTH.lat!,
      TAYLOR_SWIFT_BIRTH.lon!,
    );
    expect(samePlace.risingShiftLabel).toContain('Steady');
    expect(samePlace.shifts.every((s) => !s.shifted)).toBe(true);
    expect(samePlace.keyShifts).toHaveLength(0);
    expect(samePlace.aspects.length).toBeGreaterThan(0);
  });

  it('defaults missing birth coordinates safely to (0, 0) and is deterministic', () => {
    const noCoords: BirthInput = {
      birthDate: '1992-06-21',
      birthTime: '14:30',
      tz: 'UTC',
    };
    const d1 = computeRelocatedDiff(noCoords, 38.7223, -9.1393);
    const d2 = computeRelocatedDiff(noCoords, 38.7223, -9.1393);
    expect(d1).toEqual(d2);
    expect(d1.natalChart.lat).toBe(0);
    expect(d1.natalChart.lon).toBe(0);
    expect(d1.shifts).toHaveLength(12);
  });
});

describe('V5 relocated solar return ("Birthday Map") engine', () => {
  const allCities = relocationCities as CityLocation[];

  function angularDiffDeg(a: number, b: number): number {
    const d = Math.abs(((a - b + 540) % 360) - 180);
    return d;
  }

  it('binary-searches exact Solar Return UTC to < 0.001° precision and computes all 48 lines', () => {
    const taylorUtc = localToUtc(
      TAYLOR_SWIFT_BIRTH.birthDate,
      TAYLOR_SWIFT_BIRTH.birthTime,
      TAYLOR_SWIFT_BIRTH.tz,
    ).utcDate;

    const sr2026 = computeSolarReturnUtc(taylorUtc, 2026);
    expect(sr2026.returnYear).toBe(2026);
    expect(sr2026.returnUtcIso).toBe(sr2026.returnUtc.toISOString());
    expect(angularDiffDeg(sr2026.natalSunLon, sr2026.returnSunLon)).toBeLessThan(0.001);
    expect(sr2026.returnUtc.getUTCFullYear()).toBe(2026);
    expect(sr2026.returnUtc.getUTCMonth()).toBe(11); // December
    expect(sr2026.lines).toHaveLength(48);

    // Also test leap-day & year-boundary births
    const leapBirth = new Date('1996-02-29T12:00:00.000Z');
    const srLeap = computeSolarReturnUtc(leapBirth, 2027);
    expect(angularDiffDeg(srLeap.natalSunLon, srLeap.returnSunLon)).toBeLessThan(0.001);
    expect(srLeap.lines).toHaveLength(48);

    const dec31Birth = new Date('1990-12-31T23:45:00.000Z');
    const srBoundary = computeSolarReturnUtc(dec31Birth, 2026);
    expect(angularDiffDeg(srBoundary.natalSunLon, srBoundary.returnSunLon)).toBeLessThan(0.001);
  });

  it('scores all 291 birthday cities, responds to focus modes, and penalizes Saturn/Mars/Pluto angular hits', () => {
    const taylorUtc = localToUtc(
      TAYLOR_SWIFT_BIRTH.birthDate,
      TAYLOR_SWIFT_BIRTH.birthTime,
      TAYLOR_SWIFT_BIRTH.tz,
    ).utcDate;
    const sr2026 = computeSolarReturnUtc(taylorUtc, 2026);

    const t0 = performance.now();
    const overall = computeBirthdayCities(sr2026, allCities, 'overall');
    const elapsedMs = performance.now() - t0;
    console.info(`[perf] computeBirthdayCities (${allCities.length} cities): ${elapsedMs.toFixed(2)}ms`);

    expect(overall).toHaveLength(allCities.length);
    expect(elapsedMs).toBeLessThan(50);

    for (let i = 0; i < overall.length; i++) {
      const b = overall[i];
      expect(b.birthdayScore).toBeGreaterThanOrEqual(0);
      expect(b.birthdayScore).toBeLessThanOrEqual(100);
      expect(ZODIAC_SIGNS).toContain(b.relocatedAscSign);
      expect(b.headline.length).toBeGreaterThan(5);
      expect(b.theme.length).toBeGreaterThan(20);
      if (i > 0) {
        expect(overall[i - 1].birthdayScore).toBeGreaterThanOrEqual(b.birthdayScore);
      }
      const lower = `${b.headline} ${b.theme}`.toLowerCase();
      for (const term of COMPLIANCE_FORBIDDEN) {
        expect(lower).not.toContain(term);
      }
    }

    // Focus modes produce distinct rankings
    const love = computeBirthdayCities(sr2026, allCities, 'love');
    const career = computeBirthdayCities(sr2026, allCities, 'career');
    const abundance = computeBirthdayCities(sr2026, allCities, 'abundance');
    const peace = computeBirthdayCities(sr2026, allCities, 'peace');

    expect(love).toHaveLength(allCities.length);
    expect(career).toHaveLength(allCities.length);
    expect(abundance).toHaveLength(allCities.length);
    expect(peace).toHaveLength(allCities.length);
    expect(love.slice(0, 5).map((c) => c.city.id)).not.toEqual(
      career.slice(0, 5).map((c) => c.city.id),
    );

    // Direct Jupiter-MC birthday destination must decisively outscore direct Saturn-ASC destination
    const jupMc = sr2026.lines.find((l) => l.id === 'Jupiter-MC')!;
    const satAsc = sr2026.lines.find((l) => l.id === 'Saturn-ASC')!;
    const [jLon, jLat] = jupMc.segments[0][Math.floor(jupMc.segments[0].length / 2)];
    const [sLon, sLat] = satAsc.segments[0][Math.floor(satAsc.segments[0].length / 2)];
    const pair = computeBirthdayCities(
      sr2026,
      [
        { id: 'sr-jup', name: 'Jupiter Birthday', country: 'Test', lat: jLat, lon: jLon },
        { id: 'sr-sat', name: 'Saturn Birthday', country: 'Test', lat: sLat, lon: sLon },
      ],
      'overall',
    );
    expect(pair[0].city.id).toBe('sr-jup');
    expect(pair[0].birthdayScore).toBeGreaterThan(pair[1].birthdayScore + 15);
  });

  it('handles empty city list and verifies determinism for computeBirthdayCities', () => {
    const sr = computeSolarReturnUtc(new Date('1992-06-21T14:30:00.000Z'), 2026);
    expect(computeBirthdayCities(sr, [])).toEqual([]);
    const run1 = computeBirthdayCities(sr, SAMPLE_CITIES, 'love');
    const run2 = computeBirthdayCities(sr, SAMPLE_CITIES, 'love');
    expect(run1).toEqual(run2);
  });

  it('keeps tight malefic mitigated when outweighed by a tighter Jupiter/Venus/Sun line (<= 120 km)', () => {
    // Construct synthetic lines: Venus-DSC directly on test city (0 km) and Saturn-MC ~95 km east.
    const baseLines = computePlanetaryLines(new Date('1994-08-18T11:20:00.000Z'));
    const venusDsc = baseLines.find((l) => l.id === 'Venus-DSC')!;
    const [vLon, vLat] = venusDsc.segments[0][Math.floor(venusDsc.segments[0].length / 2)];
    const satMcTemplate = baseLines.find((l) => l.id === 'Saturn-MC')!;
    // Place synthetic Saturn-MC ~95 km east of vLon at vLat.
    const degOffset = 95 / (111.32 * Math.max(0.2, Math.cos((vLat * Math.PI) / 180)));
    const satSubLon = normalizeLon(vLon + degOffset);
    const satRaHours = ((satSubLon / 15 + satMcTemplate.gmstHours) % 24 + 24) % 24;
    const patchedLines = [
      venusDsc,
      { ...satMcTemplate, raHours: satRaHours },
    ];

    const res = scoreCity(patchedLines, {
      id: 'mitigated-city',
      name: 'Mitigated City',
      country: 'Test',
      lat: vLat,
      lon: vLon,
    });
    expect(res.influences[0].lineId).toBe('Venus-DSC');
    expect(res.influences.some((i) => i.lineId === 'Saturn-MC')).toBe(true);
    expect(res.isCrucible).toBe(false);
    expect(res.overallScore).toBeGreaterThan(55);
  });

  it('computes distinct personal transit calendars for Frida Kahlo (1907) and handles single-year range', () => {
    const fridaBirth: BirthInput = {
      birthDate: '1907-07-06',
      birthTime: '08:30',
      tz: 'America/Mexico_City',
      lat: 19.3467,
      lon: -99.1617,
    };
    const fridaLines = computeChartFromBirthInput(fridaBirth).lines;
    const fridaTop = scoreCities(fridaLines, allCities).slice(0, 10);
    const frida2026 = computePersonalTransits(fridaBirth, fridaTop, 2026, 2026);
    expect(frida2026.length).toBeGreaterThanOrEqual(4);
    expect(frida2026.length).toBeLessThanOrEqual(12);
    for (const w of frida2026) {
      expect(w.monthLabel).toContain('2026');
      expect(w.monthLabel).not.toContain('2027');
      expect(w.orbDeg).toBeLessThanOrEqual(2.0);
    }
  });

  it('verifies Chiron & NorthNode appear cleanly in SIGNATURE_HEADLINES via computeChartSignature', () => {
    const lines = computePlanetaryLines(new Date('1989-12-13T10:17:00.000Z'));
    const chironMc = lines.find((l) => l.id === 'Chiron-MC')!;
    const [cLon, cLat] = chironMc.segments[0][Math.floor(chironMc.segments[0].length / 2)];
    const onlyChironScore = scoreCity([chironMc], {
      id: 'c-hub',
      name: 'Chiron Hub',
      country: 'Test',
      lat: cLat,
      lon: cLon,
    });
    const sigChiron = computeChartSignature([chironMc], [onlyChironScore], []);
    expect(sigChiron.dominantPlanet).toBe('Chiron');
    expect(sigChiron.headline).toBe('Mastery Forged Through Insight');

    const nodeDsc = lines.find((l) => l.id === 'NorthNode-DSC')!;
    const [nLon, nLat] = nodeDsc.segments[0][Math.floor(nodeDsc.segments[0].length / 2)];
    const onlyNodeScore = scoreCity([nodeDsc], {
      id: 'n-hub',
      name: 'Node Hub',
      country: 'Test',
      lat: nLat,
      lon: nLon,
    });
    const sigNode = computeChartSignature([nodeDsc], [onlyNodeScore], []);
    expect(sigNode.dominantPlanet).toBe('NorthNode');
    expect(sigNode.headline).toBe('Drawn to Fated Alliances');
  });

  it('verifies Chiron and NorthNode longitudes for J2000 epoch and Einstein 1879', () => {
    const chiron2000 = computeBodyEclipticLon('Chiron', new Date('2000-01-01T00:00:00.000Z'));
    // J2000 Chiron ~10.9° Sagittarius = 250.9°
    expect(chiron2000).toBeGreaterThan(249.5);
    expect(chiron2000).toBeLessThan(252.5);

    const node2000 = computeBodyEclipticLon('NorthNode', new Date('2000-01-01T00:00:00.000Z'));
    // J2000 True Node ~3.9° Leo = 123.9°
    expect(node2000).toBeGreaterThan(123.0);
    expect(node2000).toBeLessThan(125.0);

    const einsteinUtc = localToUtc(
      EINSTEIN_BIRTH.birthDate,
      EINSTEIN_BIRTH.birthTime,
      EINSTEIN_BIRTH.tz,
    ).utcDate;
    const nodeEinstein = computeBodyEclipticLon('NorthNode', einsteinUtc);
    // 1879-03-14 True Node ~2.6° Aquarius = 302.6°
    expect(nodeEinstein).toBeGreaterThan(301.5);
    expect(nodeEinstein).toBeLessThan(303.8);
  });
});
