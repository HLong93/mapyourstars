import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  APPROXIMATE_TIME_BRACKETS,
  compareCities,
  computeBirthTimeStability,
  computePlanetaryLines,
  computeRelocationVerdict,
  scoreCity,
  type CityLocation,
  type CityScoreResult,
  type PlanetaryLine,
} from '../src/engine';
import { ArrivalHero } from '../src/components/ArrivalHero';
import { PlaceDossier, type PlaceDossierProps } from '../src/components/PlaceDossier';

const SAMPLE_CITY: CityLocation = {
  id: 'lisbon',
  name: 'Lisbon',
  country: 'Portugal',
  lat: 38.7223,
  lon: -9.1393,
  tz: 'Europe/Lisbon',
};

const COMPARE_CITY: CityLocation = {
  id: 'tokyo',
  name: 'Tokyo',
  country: 'Japan',
  lat: 35.6762,
  lon: 139.6503,
  tz: 'Asia/Tokyo',
};

function makeSyntheticLine(
  planet: PlanetaryLine['planet'],
  angle: PlanetaryLine['angle'],
  lon: number,
): PlanetaryLine {
  const seg: [number, number][] = [];
  for (let lat = -60; lat <= 60; lat += 10) {
    seg.push([lon, lat]);
  }
  const meridianLon = angle === 'IC' ? lon - 180 : lon;
  return {
    id: `${planet}-${angle}`,
    planet,
    angle,
    raHours: ((meridianLon / 15) % 24 + 24) % 24,
    decDeg: 0,
    gmstHours: 0,
    segments: [seg],
  };
}

function makeCityScore(overrides: Partial<CityScoreResult>): CityScoreResult {
  return {
    city: SAMPLE_CITY,
    overallScore: 78,
    scores: {
      Career: 76,
      Love: 80,
      Wealth: 75,
      Peace: 79,
      Nomad: 78,
    },
    influences: [
      {
        lineId: 'Venus-MC',
        planet: 'Venus',
        angle: 'MC',
        distanceKm: 60,
        orbWeight: 0.9,
        contributions: { Love: 18, Career: 12 },
        polarity: 'harmonious',
      },
    ],
    closestLine: {
      lineId: 'Venus-MC',
      planet: 'Venus',
      angle: 'MC',
      distanceKm: 60,
    },
    isCrucible: false,
    sanctuaryScore: 78,
    ...overrides,
  };
}

function makeDossierBaseProps(
  cityScore: CityScoreResult,
  lines: PlanetaryLine[],
  overrides: Partial<PlaceDossierProps> = {},
): PlaceDossierProps {
  return {
    open: true,
    onToggleOpen: () => {},
    theme: 'nocturne',
    activeTab: 'destinies',
    onChangeTab: () => {},
    detailView: { kind: 'place' },
    onCloseDetail: () => {},
    continentFilter: 'All',
    onChangeContinentFilter: () => {},
    focusDim: 'Overall',
    onChangeFocusDim: () => {},
    chartSignature: {
      headline: 'Venusian Meridian',
      subline: 'Test signature',
      dominantPlanet: 'Venus',
      dominantAngle: 'MC',
      primaryCorridor: 'Atlantic Arc',
      powerCityCount: 10,
      cautionCityCount: 3,
      paranCount: 2,
    },
    cautionCities: [],
    timingHighlights: [],
    birthplaceScore: null,
    rankedCities: [cityScore],
    allCities: [SAMPLE_CITY, COMPARE_CITY],
    activePlaceScore: cityScore,
    effectiveUtcDate: new Date('1992-07-19T12:00:00.000Z'),
    primaryLines: lines,
    visiblePlanets: new Set(['Sun', 'Moon', 'Venus', 'Jupiter', 'Saturn', 'Pluto', 'Mars']),
    visibleAngles: new Set(['MC', 'IC', 'ASC', 'DSC']),
    parans: [],
    transitLines: [],
    showParans: false,
    onToggleParans: () => {},
    showTransits: false,
    onToggleTransits: () => {},
    onFlyToCity: () => {},
    onSelectPlaceForDeepRead: () => {},
    onInspectLineFromPlace: () => {},
    onCompareWithCity: () => {},
    onOpenBoardingPass: () => {},
    lifeMapEntries: [],
    onUpsertLifeMap: () => {},
    onRemoveLifeMap: () => {},
    onFrameLifeMapOnGlobe: () => {},
    birthplaceCity: SAMPLE_CITY,
    compareCityA: SAMPLE_CITY,
    compareCityB: COMPARE_CITY,
    onChangeCompareA: () => {},
    onChangeCompareB: () => {},
    onSwapCompare: () => {},
    onFrameCompareOnMap: () => {},
    comparison: compareCities(lines, SAMPLE_CITY, COMPARE_CITY),
    primaryLabel: 'Your Sky · Lisbon',
    companions: [],
    onAddCompanion: () => {},
    onRemoveCompanion: () => {},
    onUpdateCompanion: () => {},
    showTogetherLines: false,
    onToggleTogetherLines: () => {},
    rankedCoupleCities: [],
    rankedGroupCities: [],
    onBuildSyncUrl: () => 'https://mapyourstars.com/',
    importedSyncNotice: null,
    isUnlocked: false,
    onOpenUnlock: () => {},
    onOpenSampleReport: () => {},
    deltaMinutes: 0,
    ...overrides,
  };
}

describe('HLO-1352 relocationVerdict engine', () => {
  it('defines all four approximate birth-time brackets', () => {
    expect(APPROXIMATE_TIME_BRACKETS.map((b) => b.label)).toEqual([
      'Early Morning (~06:00)',
      'Midday (~12:00)',
      'Evening (~18:00)',
      'Late Night (~23:00)',
    ]);
    expect(APPROXIMATE_TIME_BRACKETS.map((b) => b.time)).toEqual([
      '06:00',
      '12:00',
      '18:00',
      '23:00',
    ]);
  });

  it('classifies Thrive / Long-Term Base when score >= 72 with no tight Saturn/Pluto/Mars', () => {
    const line = makeSyntheticLine('Venus', 'MC', -9.1);
    const verdict = computeRelocationVerdict({
      cityScore: makeCityScore({ overallScore: 72 }),
      effectiveUtcDate: new Date('1992-07-19T12:00:00.000Z'),
      primaryLines: [line],
      shiftedLines: {
        minus15: [makeSyntheticLine('Venus', 'MC', -9.8)],
        plus15: [makeSyntheticLine('Venus', 'MC', -8.4)],
      },
    });
    expect(verdict.tier).toBe('thrive-base');
    expect(verdict.badgeLabel).toBe('Thrive / Long-Term Base');
    expect(verdict.tone).toBe('stable');
    expect(verdict.stability.tier).toBe('high-stability');
    expect(verdict.stability.badgeLabel).toBe('High Stability (±15m)');
  });

  it('classifies High-Leverage Sprint / Career Crucible when MC/Sun/Jupiter pairs with Saturn/Pluto/Mars <= 260 km', () => {
    const saturnLine = makeSyntheticLine('Saturn', 'MC', -10.8);
    const verdict = computeRelocationVerdict({
      cityScore: makeCityScore({
        overallScore: 68,
        influences: [
          {
            lineId: 'Saturn-MC',
            planet: 'Saturn',
            angle: 'MC',
            distanceKm: 190,
            orbWeight: 0.45,
            contributions: { Career: 6, Peace: -8 },
            polarity: 'dynamic',
          },
          {
            lineId: 'Jupiter-MC',
            planet: 'Jupiter',
            angle: 'MC',
            distanceKm: 140,
            orbWeight: 0.65,
            contributions: { Career: 18, Wealth: 14 },
            polarity: 'harmonious',
          },
        ],
        closestLine: {
          lineId: 'Jupiter-MC',
          planet: 'Jupiter',
          angle: 'MC',
          distanceKm: 140,
        },
      }),
      effectiveUtcDate: new Date('1992-07-19T12:00:00.000Z'),
      primaryLines: [saturnLine, makeSyntheticLine('Jupiter', 'MC', -8.2)],
      shiftedLines: {
        minus15: [saturnLine, makeSyntheticLine('Jupiter', 'MC', -9.0)],
        plus15: [saturnLine, makeSyntheticLine('Jupiter', 'MC', -7.4)],
      },
    });
    expect(verdict.tier).toBe('high-leverage-sprint');
    expect(verdict.badgeLabel).toBe('High-Leverage Sprint / Career Crucible');
    expect(verdict.survivalPlaybook.triggerLineLabel).toBe('Saturn MC');
    expect(verdict.survivalPlaybook.action).toContain('12–24 month sprint');
    expect(verdict.survivalPlaybook.action.toLowerCase()).not.toContain('doomed');
  });

  it('classifies Short-Term Visit / Protective Pacing when Saturn/Pluto/Mars hits IC/ASC <= 150 km and score < 64', () => {
    for (const [planet, expectedToken] of [
      ['Saturn', '12–24 month'],
      ['Pluto', 'emotional and financial boundaries'],
      ['Mars', 'high drive into defined projects'],
    ] as const) {
      const line = makeSyntheticLine(planet, 'IC', -9.1);
      const verdict = computeRelocationVerdict({
        cityScore: makeCityScore({
          overallScore: 54,
          isCrucible: true,
          influences: [
            {
              lineId: `${planet}-IC`,
              planet,
              angle: 'IC',
              distanceKm: 80,
              orbWeight: 0.85,
              contributions: { Peace: -16 },
              polarity: 'dynamic',
            },
          ],
          closestLine: {
            lineId: `${planet}-IC`,
            planet,
            angle: 'IC',
            distanceKm: 80,
          },
        }),
        effectiveUtcDate: new Date('1992-07-19T12:00:00.000Z'),
        primaryLines: [line],
        shiftedLines: { minus15: [line], plus15: [line] },
      });

      expect(verdict.tier).toBe('short-term-pacing');
      expect(verdict.badgeLabel).toBe('Short-Term Visit / Protective Pacing');
      expect(verdict.tone).toBe('sensitive');
      expect(verdict.survivalPlaybook.triggerLineLabel).toBe(`${planet} IC`);
      expect(verdict.survivalPlaybook.action).toContain(expectedToken);
    }
  });

  it('flags Time-Sensitive Zone when ±15m shifts lines >= 180 km OR approximate deltaMinutes is active', () => {
    const score = makeCityScore({});
    const baseLine = makeSyntheticLine('Venus', 'MC', -9.1);

    const largeShift = computeBirthTimeStability({
      city: SAMPLE_CITY,
      cityScore: score,
      effectiveUtcDate: new Date('1992-07-19T12:00:00.000Z'),
      primaryLines: [baseLine],
      deltaMinutes: 0,
      shiftedLines: {
        minus15: [makeSyntheticLine('Venus', 'MC', -12.6)], // > 250 km shift at 38.7N
        plus15: [makeSyntheticLine('Venus', 'MC', -5.6)],
      },
    });
    expect(largeShift.tier).toBe('time-sensitive');
    expect(largeShift.maxShiftKm).toBeGreaterThanOrEqual(180);
    expect(largeShift.badgeLabel).toContain(`Time-Sensitive Zone (±15m shifts lines by ~${largeShift.maxShiftKm} km)`);
    expect(largeShift.isApproximateInput).toBe(false);

    const approxForced = computeBirthTimeStability({
      city: SAMPLE_CITY,
      cityScore: score,
      effectiveUtcDate: new Date('1992-07-19T12:00:00.000Z'),
      primaryLines: [baseLine],
      deltaMinutes: 30,
      shiftedLines: {
        minus15: [makeSyntheticLine('Venus', 'MC', -9.3)],
        plus15: [makeSyntheticLine('Venus', 'MC', -8.9)],
      },
    });
    expect(approxForced.tier).toBe('time-sensitive');
    expect(approxForced.isApproximateInput).toBe(true);
    expect(approxForced.detailNote).toContain('±30m');
  });

  it('works end-to-end with real VSOP87 planetary lines', () => {
    const utc = new Date('1992-07-19T12:00:00.000Z');
    const lines = computePlanetaryLines(utc);
    const cityScore = scoreCity(lines, SAMPLE_CITY);
    const verdict = computeRelocationVerdict({
      cityScore,
      effectiveUtcDate: utc,
      primaryLines: lines,
      deltaMinutes: 30,
    });
    expect(['thrive-base', 'high-leverage-sprint', 'short-term-pacing']).toContain(verdict.tier);
    expect(verdict.stability.tier).toBe('time-sensitive');
    expect(verdict.stability.maxShiftKm).toBeGreaterThan(0);
    expect(verdict.survivalPlaybook.action.length).toBeGreaterThan(20);
  });
});

describe('HLO-1352 UI SSR contracts', () => {
  it('ArrivalHero renders 4 approximate time capsules, ±30m hint, and preserves HLO-1025 shortcut', () => {
    const html = renderToStaticMarkup(
      createElement(ArrivalHero, {
        birthInput: { birthDate: '1992-07-19', birthTime: '12:00', tz: 'Europe/Lisbon' },
        onChangeBirthInput: () => {},
        activePresetId: null,
        onSelectPreset: () => {},
        timezone: {
          utcDate: new Date('1992-07-19T11:00:00.000Z'),
          utcIso: '1992-07-19T11:00:00.000Z',
          offsetMinutes: 60,
          isDstAmbiguous: false,
          isDstNonExistent: false,
          isPre1970: false,
          notes: [],
        },
        preferEarlierDst: true,
        onChangePreferEarlierDst: () => {},
        deltaMinutes: 30,
        onChangeDeltaMinutes: () => {},
        onToggleUnsureTime: () => {},
        onEnterStudio: () => {},
        onNavigate: () => {},
        onOpenUnlock: () => {},
        onPrepareStudio: () => {},
      }),
    );

    expect(html).toContain('Not sure of exact minute?');
    expect(html).toContain('Early Morning (~06:00)');
    expect(html).toContain('Midday (~12:00)');
    expect(html).toContain('Evening (~18:00)');
    expect(html).toContain('Late Night (~23:00)');
    expect(html).toContain('Showing ±30m sensitivity band — confirm exact minute on your birth certificate before major moves.');
    expect(html).toContain("Don&#x27;t know your birth time? Explore an example sky");
  });

  it('PlaceDossier renders Relocation Verdict, Stability badge, Survival Playbook, and $19/$29 bridge with data-shipsite-cta', () => {
    const utc = new Date('1992-07-19T12:00:00.000Z');
    const lines = computePlanetaryLines(utc);
    const cityScore = scoreCity(lines, SAMPLE_CITY);

    const personalHtml = renderToStaticMarkup(
      createElement(PlaceDossier, makeDossierBaseProps(cityScore, lines, { deltaMinutes: 30 })),
    );
    expect(personalHtml).toContain('Relocation Decision Checkup');
    expect(personalHtml).toContain('Time-Sensitive Zone');
    expect(personalHtml).toContain('Showing ±30m sensitivity band');
    expect(personalHtml).toContain('data-shipsite-cta="place-verdict-monograph"');
    expect(personalHtml).toContain('Full ±15m Birth-Time Stability Audit Table');
    expect(personalHtml).toContain('All 20 Ranked Sanctuaries');
    expect(personalHtml).toContain('Top 10 Crucible Avoidance Map');
    expect(personalHtml).toContain('2026–2027 Month-by-Month Timing Calendar');
    expect(personalHtml).toContain('Unlock Personal Celestial Monograph ($19)');
    expect(personalHtml).toContain('One-time $19 · Never renews · 14-day refund · For reflection only');

    const couplesHtml = renderToStaticMarkup(
      createElement(
        PlaceDossier,
        makeDossierBaseProps(cityScore, lines, { activeTab: 'together', deltaMinutes: 0 }),
      ),
    );
    expect(couplesHtml).toContain('Unlock Couples Edition ($29)');
    expect(couplesHtml).toContain('One-time $29 · Never renews · 14-day refund · For reflection only');
  });
});
