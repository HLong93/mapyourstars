import {
  compareCities,
  computeChartFromBirthInput,
  type BirthInput,
  type CityComparisonResult,
  type CityLocation,
  type Dimension,
  type PlanetaryLine,
} from '../engine';
import {
  CELEBRITY_PRESETS,
  PRESET_DISCLAIMER,
  type CelebrityPreset,
} from '../data/celebrityPresets';
import {
  CITY_PAIRS,
  getCityPair,
  resolvePairCities,
  type CityPairSlug,
  type CityPairSpec,
} from '../data/cityPairs';

export const SAMPLE_ARCHIVE_IDS = ['taylor-swift', 'albert-einstein'] as const;

export const SAMPLE_CHAPTER_BADGE = 'Sample chapter · Not your personal report';

export { PRESET_DISCLAIMER };

export function getSampleArchivePresets(): CelebrityPreset[] {
  const matched = SAMPLE_ARCHIVE_IDS.map((id) =>
    CELEBRITY_PRESETS.find((preset) => preset.id === id),
  ).filter((preset): preset is CelebrityPreset => Boolean(preset));
  return matched.length > 0 ? matched : [CELEBRITY_PRESETS[0]];
}

export function getDefaultSamplePreset(): CelebrityPreset {
  return getSampleArchivePresets()[0];
}

export function presetToSampleBirthInput(preset: CelebrityPreset): BirthInput {
  return {
    birthDate: preset.birthDate,
    birthTime: preset.birthTime,
    tz: preset.tz,
    lat: preset.lat,
    lon: preset.lon,
    city: preset.city,
    country: preset.country,
  };
}

export function formatComparisonSummary(summary: string): string {
  return summary.replace(/\bby 1 pts\b/g, 'by 1 pt');
}

export function formatSignedDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `−${Math.abs(delta)}`;
  return '0';
}

export function describeDeltaLeader(
  delta: number,
  cityAName: string,
  cityBName: string,
): string {
  const abs = Math.abs(delta);
  const unit = abs === 1 ? 'pt' : 'pts';
  if (delta > 0) return `${cityAName} +${abs} ${unit}`;
  if (delta < 0) return `${cityBName} +${abs} ${unit}`;
  return 'Even (0 pts)';
}

export interface SampleChapterPairComparison {
  readonly pair: CityPairSpec;
  readonly preset: CelebrityPreset;
  readonly disclaimer: string;
  readonly badge: string;
  readonly cityA: CityLocation;
  readonly cityB: CityLocation;
  readonly comparison: CityComparisonResult;
  readonly formattedSummary: string;
  readonly teaserRow: {
    readonly dimension: Dimension;
    readonly label: string;
    readonly scoreA: number;
    readonly scoreB: number;
    readonly delta: number;
  };
}

export function buildSampleChapterPairFromLines(
  preset: CelebrityPreset,
  lines: PlanetaryLine[],
  pair: CityPairSpec,
): SampleChapterPairComparison {
  const { cityA, cityB } = resolvePairCities(pair);
  const comparison = compareCities(lines, cityA, cityB);
  const focusRow =
    comparison.dimensionDiffs.find((row) => row.dimension === pair.previewFocusDimension) ??
    comparison.dimensionDiffs[0];
  return {
    pair,
    preset,
    disclaimer: PRESET_DISCLAIMER,
    badge: SAMPLE_CHAPTER_BADGE,
    cityA,
    cityB,
    comparison,
    formattedSummary: formatComparisonSummary(comparison.summary),
    teaserRow: {
      dimension: focusRow.dimension,
      label: pair.previewFocusLabel,
      scoreA: focusRow.scoreA,
      scoreB: focusRow.scoreB,
      delta: focusRow.delta,
    },
  };
}

export function computeSampleChapterComparisons(
  preset: CelebrityPreset,
  lines: PlanetaryLine[],
): readonly SampleChapterPairComparison[] {
  return CITY_PAIRS.map((pair) => buildSampleChapterPairFromLines(preset, lines, pair));
}

export function computeSampleChapterPair(
  slug: CityPairSlug,
  preset: CelebrityPreset = getDefaultSamplePreset(),
): SampleChapterPairComparison {
  const pair = getCityPair(slug);
  if (!pair) {
    throw new Error(`Unknown city pair slug: ${slug}`);
  }
  const birthInput = presetToSampleBirthInput(preset);
  const { lines } = computeChartFromBirthInput(birthInput);
  return buildSampleChapterPairFromLines(preset, lines, pair);
}
