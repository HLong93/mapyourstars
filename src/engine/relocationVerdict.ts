import { computePlanetaryLines, distanceToLineKm } from './astrocartography';
import type {
  CautionCityResult,
  CityLocation,
  CityScoreResult,
  DeltaMinutes,
  ParanCrossing,
  Planet,
  PlanetaryLine,
  RelocatedDiffResult,
} from './types';

export interface ApproximateTimeBracket {
  id: 'early-morning' | 'midday' | 'evening' | 'late-night';
  label: string;
  shortLabel: string;
  time: string;
}

export const APPROXIMATE_TIME_BRACKETS: readonly ApproximateTimeBracket[] = [
  { id: 'early-morning', label: 'Early Morning (~06:00)', shortLabel: 'Early Morning', time: '06:00' },
  { id: 'midday', label: 'Midday (~12:00)', shortLabel: 'Midday', time: '12:00' },
  { id: 'evening', label: 'Evening (~18:00)', shortLabel: 'Evening', time: '18:00' },
  { id: 'late-night', label: 'Late Night (~23:00)', shortLabel: 'Late Night', time: '23:00' },
] as const;

export type RelocationVerdictTier =
  | 'thrive-base'
  | 'high-leverage-sprint'
  | 'short-term-pacing';

export type StabilityConfidenceTier = 'high-stability' | 'time-sensitive';

export interface BirthTimeStabilityAudit {
  tier: StabilityConfidenceTier;
  badgeLabel: string;
  detailNote: string;
  nearestLineId: string | null;
  nearestLineLabel: string | null;
  maxShiftKm: number;
  isApproximateInput: boolean;
  deltaMinutes: DeltaMinutes;
}

export interface RelocationVerdictResult {
  tier: RelocationVerdictTier;
  badgeLabel: string;
  tone: 'stable' | 'medium' | 'sensitive';
  summary: string;
  survivalPlaybook: {
    title: string;
    action: string;
    triggerLineLabel: string | null;
  };
  contextSignals: string[];
  stability: BirthTimeStabilityAudit;
}

export interface BirthTimeStabilityInput {
  city: CityLocation;
  cityScore: CityScoreResult;
  effectiveUtcDate: Date;
  primaryLines: PlanetaryLine[];
  deltaMinutes?: DeltaMinutes;
  shiftedLines?: { minus15: PlanetaryLine[]; plus15: PlanetaryLine[] };
}

export interface RelocationVerdictInput {
  cityScore: CityScoreResult;
  effectiveUtcDate: Date;
  primaryLines: PlanetaryLine[];
  deltaMinutes?: DeltaMinutes;
  cautionCity?: CautionCityResult | null;
  relocatedDiff?: RelocatedDiffResult | null;
  placeParans?: ParanCrossing[];
  shiftedLines?: { minus15: PlanetaryLine[]; plus15: PlanetaryLine[] };
}

const CHALLENGE_PLANETS: ReadonlySet<Planet> = new Set<Planet>([
  'Saturn',
  'Pluto',
  'Mars',
]);

const STABILITY_SHIFT_THRESHOLD_KM = 180;

function formatPlanetLabel(planet: Planet): string {
  return planet === 'NorthNode' ? 'North Node' : planet;
}

function formatLineLabel(planet: Planet, angle: string): string {
  return `${formatPlanetLabel(planet)} ${angle}`;
}

function getCrucibleSurvivalCopy(
  planet: Planet,
  angle: string,
): { title: string; action: string } {
  if (planet === 'Saturn') {
    if (angle === 'IC') {
      return {
        title: 'Boundary strategy for Saturn IC',
        action:
          'Treat this city as a structured 12–24 month chapter with intentional warmth at home, weekly social anchors, and hard recovery rituals rather than expecting an effortless sanctuary.',
      };
    }
    if (angle === 'ASC') {
      return {
        title: 'Boundary strategy for Saturn ASC',
        action:
          'Treat this city as a disciplined 12–24 month sprint—set clear workload caps, protect sleep and pacing, and schedule regular restorative breaks away.',
      };
    }
    if (angle === 'DSC') {
      return {
        title: 'Boundary strategy for Saturn DSC',
        action:
          'Slow down new commitments and keep agreements written and mutual; pair serious partnerships with spacious personal downtime rather than over-carrying others.',
      };
    }
    return {
      title: 'Boundary strategy for Saturn MC',
      action:
        'Treat this city as a structured 12–24 month sprint with hard recovery rituals, clear workload caps, and scheduled off-grid breaks rather than an effortless sanctuary.',
    };
  }

  if (planet === 'Pluto') {
    return {
      title: `Boundary strategy for Pluto ${angle}`,
      action:
        'Build strict emotional and financial boundaries before arriving—pair deep career or identity reinvention with trusted outside anchors and planned decompression trips.',
    };
  }

  return {
    title: `Boundary strategy for Mars ${angle}`,
    action:
      'Channel the high drive into defined projects and physical training while keeping evenings calm; avoid reactive lease or conflict decisions during peak stress weeks.',
  };
}

/**
 * Compares t ± 15 minutes against the city's nearest primary planetary line
 * to quantify how sensitive the local reading is to birth-time precision.
 */
export function computeBirthTimeStability(
  input: BirthTimeStabilityInput,
): BirthTimeStabilityAudit {
  const {
    city,
    cityScore,
    effectiveUtcDate,
    primaryLines,
    deltaMinutes = 0,
    shiftedLines,
  } = input;

  const isApproximateInput = deltaMinutes !== 0;
  const nearestRef = cityScore.closestLine ?? cityScore.influences[0] ?? null;

  if (!nearestRef) {
    if (isApproximateInput) {
      return {
        tier: 'time-sensitive',
        badgeLabel: 'Time-Sensitive Zone (±15m shifts lines by ~0 km)',
        detailNote:
          deltaMinutes === 30
            ? 'Your ±30m approximate window is active. Confirm the exact minute on your birth certificate before major moves.'
            : 'Approximate birth-time mode is active. Confirm your exact minute before signing a long-term lease.',
        nearestLineId: null,
        nearestLineLabel: null,
        maxShiftKm: 0,
        isApproximateInput: true,
        deltaMinutes,
      };
    }
    return {
      tier: 'high-stability',
      badgeLabel: 'High Stability (±15m)',
      detailNote:
        'No tight primary line sits beside this coordinate, so ±15m shifts produce minimal change here.',
      nearestLineId: null,
      nearestLineLabel: null,
      maxShiftKm: 0,
      isApproximateInput: false,
      deltaMinutes,
    };
  }

  const primaryLine =
    primaryLines.find((line) => line.id === nearestRef.lineId) ?? null;

  const minus15 =
    shiftedLines?.minus15 ??
    computePlanetaryLines(new Date(effectiveUtcDate.getTime() - 15 * 60_000));
  const plus15 =
    shiftedLines?.plus15 ??
    computePlanetaryLines(new Date(effectiveUtcDate.getTime() + 15 * 60_000));

  const lineMinus = minus15.find((line) => line.id === nearestRef.lineId) ?? null;
  const linePlus = plus15.find((line) => line.id === nearestRef.lineId) ?? null;

  let maxShiftKm = 0;
  if (primaryLine && lineMinus && linePlus) {
    const d0 = distanceToLineKm(city.lat, city.lon, primaryLine);
    const dMinus = distanceToLineKm(city.lat, city.lon, lineMinus);
    const dPlus = distanceToLineKm(city.lat, city.lon, linePlus);
    maxShiftKm = Math.round(Math.max(Math.abs(dMinus - d0), Math.abs(dPlus - d0)));
  }

  const nearestLineLabel = formatLineLabel(nearestRef.planet, nearestRef.angle);

  if (!isApproximateInput && maxShiftKm < STABILITY_SHIFT_THRESHOLD_KM) {
    return {
      tier: 'high-stability',
      badgeLabel: 'High Stability (±15m)',
      detailNote: `Nearest line (${nearestLineLabel}) shifts by ~${maxShiftKm} km across ±15m, keeping this reading steady for reflection.`,
      nearestLineId: nearestRef.lineId,
      nearestLineLabel,
      maxShiftKm,
      isApproximateInput: false,
      deltaMinutes,
    };
  }

  const approxClause =
    deltaMinutes === 30
      ? 'Your ±30m approximate window is active—confirm the exact minute on your birth certificate before major moves.'
      : isApproximateInput
        ? 'An approximate birth-time window is active—verify your exact minute before signing a long-term lease.'
        : `Across ±15m, ${nearestLineLabel} shifts by ~${maxShiftKm} km—confirm your exact birth minute before major moves.`;

  return {
    tier: 'time-sensitive',
    badgeLabel: `Time-Sensitive Zone (±15m shifts lines by ~${maxShiftKm} km)`,
    detailNote: approxClause,
    nearestLineId: nearestRef.lineId,
    nearestLineLabel,
    maxShiftKm,
    isApproximateInput,
    deltaMinutes,
  };
}

/**
 * Computes a deterministic, non-fatalistic relocation decision verdict plus
 * a grounded boundary/pacing playbook and ±15m birth-time stability audit.
 */
export function computeRelocationVerdict(
  input: RelocationVerdictInput,
): RelocationVerdictResult {
  const {
    cityScore,
    effectiveUtcDate,
    primaryLines,
    deltaMinutes = 0,
    cautionCity = null,
    relocatedDiff = null,
    placeParans = [],
    shiftedLines,
  } = input;

  const stability = computeBirthTimeStability({
    city: cityScore.city,
    cityScore,
    effectiveUtcDate,
    primaryLines,
    deltaMinutes,
    shiftedLines,
  });

  const malefics150 = cityScore.influences.filter(
    (inf) => CHALLENGE_PLANETS.has(inf.planet) && inf.distanceKm <= 150,
  );
  const malefics260 = cityScore.influences.filter(
    (inf) => CHALLENGE_PLANETS.has(inf.planet) && inf.distanceKm <= 260,
  );
  const maleficIcAsc150 = malefics150.filter(
    (inf) => inf.angle === 'IC' || inf.angle === 'ASC',
  );
  const hasStrongLift =
    cityScore.influences.some(
      (inf) =>
        inf.distanceKm <= 320 &&
        (inf.angle === 'MC' || inf.planet === 'Sun' || inf.planet === 'Jupiter'),
    ) || cityScore.scores.Career >= 68;

  const leadMalefic =
    malefics260[0] ??
    (cautionCity && CHALLENGE_PLANETS.has(cautionCity.dominantLine.planet)
      ? cautionCity.dominantLine
      : null);

  let tier: RelocationVerdictTier;
  let tone: 'stable' | 'medium' | 'sensitive';
  let badgeLabel: string;
  let summary: string;

  if (maleficIcAsc150.length > 0 && cityScore.overallScore < 64) {
    const tightLine = formatLineLabel(
      maleficIcAsc150[0].planet,
      maleficIcAsc150[0].angle,
    );
    tier = 'short-term-pacing';
    tone = 'sensitive';
    badgeLabel = 'Short-Term Visit / Protective Pacing';
    summary = `${tightLine} sits within ${Math.round(maleficIcAsc150[0].distanceKm)} km of your home or rising horizon. Better approached as a paced stay with strong routines—for reflection only, never a verdict on what you can build here.`;
  } else if (cityScore.overallScore >= 72 && malefics150.length === 0) {
    tier = 'thrive-base';
    tone = 'stable';
    badgeLabel = 'Thrive / Long-Term Base';
    summary = `Balanced resonance (${cityScore.overallScore}/100) with no Saturn, Pluto, or Mars line within 150 km. A supportive backdrop to test longer stays, creative momentum, and grounded daily living.`;
  } else if (malefics260.length > 0 && hasStrongLift) {
    const pressureLine = formatLineLabel(
      malefics260[0].planet,
      malefics260[0].angle,
    );
    tier = 'high-leverage-sprint';
    tone = 'medium';
    badgeLabel = 'High-Leverage Sprint / Career Crucible';
    summary = `Strong upward leverage mixes with ${pressureLine} within ${Math.round(malefics260[0].distanceKm)} km. Often productive for focused ambition or study when you pair effort with clear boundaries.`;
  } else if (malefics260.length > 0) {
    if (cityScore.overallScore < 64 || cityScore.isCrucible) {
      const pressureLine = formatLineLabel(
        malefics260[0].planet,
        malefics260[0].angle,
      );
      tier = 'short-term-pacing';
      tone = 'sensitive';
      badgeLabel = 'Short-Term Visit / Protective Pacing';
      summary = `${pressureLine} tracks within ${Math.round(malefics260[0].distanceKm)} km while overall ease runs softer (${cityScore.overallScore}/100). Keep stays scoped, test the rhythm in person first, and protect your baseline energy.`;
    } else {
      const pressureLine = formatLineLabel(
        malefics260[0].planet,
        malefics260[0].angle,
      );
      tier = 'high-leverage-sprint';
      tone = 'medium';
      badgeLabel = 'High-Leverage Sprint / Career Crucible';
      summary = `${pressureLine} sits nearby (${Math.round(malefics260[0].distanceKm)} km), adding structure and intensity alongside usable momentum (${cityScore.overallScore}/100). Plan milestones deliberately.`;
    }
  } else if (cityScore.overallScore >= 58) {
    tier = 'thrive-base';
    tone = 'stable';
    badgeLabel = 'Thrive / Long-Term Base';
    summary = `Clear of tight Saturn, Pluto, or Mars lines within 260 km (${cityScore.overallScore}/100). A steady, low-friction canvas where your own choices set the tempo.`;
  } else {
    tier = 'short-term-pacing';
    tone = 'medium';
    badgeLabel = 'Short-Term Visit / Protective Pacing';
    summary = `An open-horizon sky with softer planetary amplification (${cityScore.overallScore}/100) and no tight tension line within 260 km. Best explored through a scouting trip before committing long-term.`;
  }

  let survivalPlaybook: RelocationVerdictResult['survivalPlaybook'];
  if (leadMalefic) {
    const copy = getCrucibleSurvivalCopy(leadMalefic.planet, leadMalefic.angle);
    survivalPlaybook = {
      title: copy.title,
      action: copy.action,
      triggerLineLabel: formatLineLabel(leadMalefic.planet, leadMalefic.angle),
    };
  } else if (tier === 'thrive-base') {
    const leadBenefic = cityScore.influences[0] ?? null;
    survivalPlaybook = {
      title: 'Grounding rhythm tip',
      action: leadBenefic
        ? `Sample everyday routines across two seasons to feel how ${formatLineLabel(leadBenefic.planet, leadBenefic.angle)} shows up in your work, rest, and friendships before locking a multi-year plan.`
        : 'Sample everyday routines across two seasons—errands, commute, and quiet evenings—to verify that the real-world pace matches your chart reflection.',
      triggerLineLabel: leadBenefic
        ? formatLineLabel(leadBenefic.planet, leadBenefic.angle)
        : null,
    };
  } else {
    survivalPlaybook = {
      title: 'Scouting stay pacing',
      action:
        'Start with a 1–3 week scouting visit to test local pace, cost, and social energy firsthand before treating this city as a permanent base.',
      triggerLineLabel: null,
    };
  }

  const contextSignals: string[] = [];
  if (relocatedDiff?.risingShiftLabel) {
    contextSignals.push(`Relocated Rising: ${relocatedDiff.risingShiftLabel}`);
  }
  if (placeParans.length > 0) {
    const p = placeParans[0];
    contextSignals.push(
      `Latitude paran: ${formatPlanetLabel(p.planetA)} ${p.angleA} × ${formatPlanetLabel(p.planetB)} ${p.angleB}`,
    );
  }

  return {
    tier,
    badgeLabel,
    tone,
    summary,
    survivalPlaybook,
    contextSignals,
    stability,
  };
}
