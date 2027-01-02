import type {
  CautionCityResult,
  ChartSignature,
  CityScoreResult,
  PersonalTransitWindow,
  RelocatedDiffResult,
  TimeSensitivityResult,
} from '../engine/types';
import type {
  AiDossierLocale,
  DossierFocus,
  DossierIntent,
  SafeCityDossierInput,
  SafeLineRef,
  SafeTransitWindowInput,
  SafeWarningCityInput,
  SanitizedAiDossierInput,
} from '../../functions/_lib/ai-dossier-core';

export {
  BANNED_DOSSIER_TERMS,
  SYSTEM_PROMPT_BY_LOCALE,
  WATCH_OUT_PREFIX_BY_LOCALE,
  buildAiDossierSystemPrompt,
  buildAiDossierUserPrompt,
  buildDeterministicDossier,
  coerceToNarrativeString,
  getProviderDisplayLabel,
  hasEnglishLeakage,
  hasLocaleSafetyViolation,
  normalizeAiLocale,
  sanitizeAiDossierInput,
  validateAiDossierOutput,
  type AiCityChapter,
  type AiDossierLocale,
  type AiMonographBridgeTeaser,
  type AiRelocationDossier,
  type AiTimingQuarter,
  type AiWarningZone,
  type DossierFocus,
  type DossierIntent,
  type SafeCityDossierInput,
  type SafeLineRef,
  type SafeStabilitySummaryInput,
  type SafeTransitWindowInput,
  type SafeWarningCityInput,
  type SanitizedAiDossierInput,
} from '../../functions/_lib/ai-dossier-core';

/**
 * Extracts strictly non-PII astrocartography telemetry from local browser engine results.
 * Birth date, birth time, birthplace, coordinates, personal names, and free-text labels
 * (vibe/headline) are never included in the transmitted payload.
 */
export function buildSafeDossierPayload(params: {
  locale?: AiDossierLocale;
  focus: DossierFocus;
  intent?: DossierIntent | null;
  subjectStyle?: 'personal' | 'sample';
  chartSignature: ChartSignature | null;
  topCities: CityScoreResult[];
  cautionCities: CautionCityResult[];
  personalTransits?: PersonalTransitWindow[];
  relocatedDiffsByCityId?: ReadonlyMap<string, RelocatedDiffResult>;
  paranCountsByCityId?: ReadonlyMap<string, number>;
  sensitivityResult?: TimeSensitivityResult | null;
}): SanitizedAiDossierInput {
  const topCities: SafeCityDossierInput[] = params.topCities.slice(0, 3).map((entry) => {
    const activeLines = entry.influences.filter((inf) => Math.round(inf.orbWeight * 100) > 0);
    const leadInf = activeLines[0] ?? entry.influences[0];
    const leadLine: SafeLineRef | undefined = leadInf
      ? {
          planet: leadInf.planet,
          angle: leadInf.angle,
          distanceKm: Math.round(leadInf.distanceKm),
          orbPercent: Math.round(leadInf.orbWeight * 100),
        }
      : entry.closestLine
        ? {
            planet: entry.closestLine.planet,
            angle: entry.closestLine.angle,
            distanceKm: Math.round(entry.closestLine.distanceKm),
            orbPercent: 0,
          }
        : undefined;

    const secondaryLines: SafeLineRef[] = activeLines.slice(1, 3).map((inf) => ({
      planet: inf.planet,
      angle: inf.angle,
      distanceKm: Math.round(inf.distanceKm),
      orbPercent: Math.round(inf.orbWeight * 100),
    }));

    const diff = params.relocatedDiffsByCityId?.get(entry.city.id);

    return {
      name: entry.city.name,
      country: entry.city.country,
      climate: entry.city.climate,
      costTier: entry.city.costTier,
      terrain: entry.city.terrain,
      walkableSafe: entry.city.walkableSafe,
      nomadFriendly: entry.city.nomadFriendly,
      overallScore: Math.round(entry.overallScore),
      scores: {
        Career: Math.round(entry.scores.Career),
        Love: Math.round(entry.scores.Love),
        Wealth: Math.round(entry.scores.Wealth),
        Peace: Math.round(entry.scores.Peace),
        Nomad: Math.round(entry.scores.Nomad),
      },
      leadLine,
      secondaryLines,
      relocatedAscSign: diff?.relocatedChart.ascSign,
      relocatedMcSign: diff?.relocatedChart.mcSign,
      paranCount: params.paranCountsByCityId?.get(entry.city.id) ?? 0,
    };
  });

  const warningCities: SafeWarningCityInput[] = params.cautionCities
    .slice(0, 2)
    .map((item) => ({
      name: item.city.name,
      country: item.city.country,
      frictionScore: Math.round(item.frictionScore),
      planet: item.dominantLine.planet,
      angle: item.dominantLine.angle,
      distanceKm: Math.round(item.dominantLine.distanceKm),
    }));

  const transitWindows: SafeTransitWindowInput[] = (params.personalTransits ?? [])
    .slice(0, 4)
    .map((win) => ({
      monthLabel: win.monthLabel,
      transitPlanet: win.transitPlanet,
      aspect: win.aspect,
      targetLabel: win.targetLabel,
      cityName: win.cityName,
      tone: win.tone,
    }));

  return {
    ...(params.locale ? { locale: params.locale } : {}),
    focus: params.focus,
    intent: params.intent ?? undefined,
    subjectStyle: params.subjectStyle ?? 'personal',
    signature: params.chartSignature
      ? {
          dominantPlanet: params.chartSignature.dominantPlanet,
          dominantAngle: params.chartSignature.dominantAngle,
          primaryCorridor: params.chartSignature.primaryCorridor,
        }
      : undefined,
    topCities,
    warningCities,
    transitWindows,
    stabilitySummary: params.sensitivityResult
      ? {
          highCount: params.sensitivityResult.summary.highCount,
          mediumCount: params.sensitivityResult.summary.mediumCount,
          sensitiveCount: params.sensitivityResult.summary.sensitiveCount,
          averageSpread: Number(params.sensitivityResult.summary.averageSpread.toFixed(1)),
        }
      : undefined,
  };
}
