import {
  computeTimeSensitivity,
  type CityLocation,
  type CitySensitivityResult,
  type TimeSensitivityResult,
} from '../engine';
import type { CelebrityPreset } from '../data/celebrityPresets';
import rawCities from '../data/relocationCities.json';
import { getCityPair, type CityPairSlug } from '../data/cityPairs';
import { getDefaultSamplePreset, presetToSampleBirthInput } from './sampleChapter';

const ALL_CITIES = rawCities as CityLocation[];

export interface SamplePairAuditRow {
  readonly cityId: string;
  readonly cityName: string;
  readonly country: string;
  readonly primaryRank: number;
  readonly minus15: number | null;
  readonly nominal: number;
  readonly plus15: number | null;
  readonly scoreSpread: number;
  readonly stability: CitySensitivityResult['stability'];
}

export interface SampleChapterAuditData {
  readonly presetId: string;
  readonly presetName: string;
  readonly rankedCount: number;
  readonly summary: TimeSensitivityResult['summary'];
  readonly rows: readonly SamplePairAuditRow[];
}

export function extractAuditRow(entry: CitySensitivityResult): SamplePairAuditRow {
  const minus15 = entry.sampleScores.find((sample) => sample.label === '-15m')?.overallScore ?? null;
  const nominal =
    entry.sampleScores.find((sample) => sample.label === 'Nominal')?.overallScore ??
    entry.primaryScore;
  const plus15 = entry.sampleScores.find((sample) => sample.label === '+15m')?.overallScore ?? null;
  return {
    cityId: entry.city.id,
    cityName: entry.city.name,
    country: entry.city.country,
    primaryRank: entry.primaryRank,
    minus15,
    nominal,
    plus15,
    scoreSpread: entry.scoreSpread,
    stability: entry.stability,
  };
}

export function computeSamplePairAudit(
  slug: CityPairSlug,
  preset: CelebrityPreset = getDefaultSamplePreset(),
): SampleChapterAuditData {
  const pair = getCityPair(slug);
  if (!pair) {
    throw new Error(`Unknown city pair slug: ${slug}`);
  }
  const birthInput = presetToSampleBirthInput(preset);
  const sensitivity = computeTimeSensitivity(birthInput, ALL_CITIES, 15);
  const byId = new Map(sensitivity.cities.map((entry) => [entry.city.id, entry]));
  const rows = [pair.aId, pair.bId]
    .map((id) => byId.get(id))
    .filter((entry): entry is CitySensitivityResult => Boolean(entry))
    .map(extractAuditRow);

  if (rows.length !== 2) {
    throw new Error(`Unable to resolve ±15m stability rows for pair: ${slug}`);
  }

  return {
    presetId: preset.id,
    presetName: preset.name,
    rankedCount: ALL_CITIES.length,
    summary: sensitivity.summary,
    rows,
  };
}
