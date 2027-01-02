import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Bookmark,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Compass,
  Copy,
  Crosshair,
  FileText,
  Globe,
  Link2,
  Lock,
  MapPin,
  Orbit,
  Plus,
  Printer,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Ticket,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  Angle,
  BirthInput,
  CautionCityResult,
  ChartSignature,
  CityComparisonResult,
  CityLocation,
  CityScoreResult,
  CoupleCityScoreResult,
  DeltaMinutes,
  Dimension,
  ParanCrossing,
  PersonalTransitWindow,
  Planet,
  PlanetaryLine,
  RelocatedAspect,
  RelocatedChartResult,
  RelocatedDiffResult,
  RelocatedHouseShift,
  RelocatedPlanetPosition,
  TimingHighlight,
  TransitActivation,
} from '../engine/types';
import {
  DIMENSIONS,
  buildMysteryTeaser,
  computePlanetaryLines,
  computeRelocatedChart,
  computeRelocationVerdict,
  distanceToLineKm,
  findParansForLatitude,
  haversineKm,
  normalizeLon,
  scoreCity,
  scoreCityTransits,
} from '../engine';
import {
  ANGLE_STYLES,
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
  PLANET_GLYPHS,
  getCityAnswerSummary,
  getLineInterpretation,
  getParanNarrative,
  getPastCityProofNarrative,
  getRelocatedRisingShiftNarrative,
  getRelocatedSignNarrative,
  getTransitNarrative,
} from '../data/interpretations';
import { CELEBRITY_PRESETS } from '../data/celebrityPresets';
import { getCheckoutConfig, getPricingTiers } from '../lib/checkout';
import {
  BirthplaceSearch,
  formatCoordinate,
  type SelectedBirthplace,
} from './BirthplaceSearch';
import { RelocatedWheel } from './RelocatedWheel';
import { EmailSummaryCard } from './EmailSummaryCard';
import type { StudioTheme } from './TopBar';

function PrintReadingButton() {
  return (
    <button type="button" className="btn btn--sm no-print" onClick={() => window.print()}>
      <Printer size={13} aria-hidden="true" />
      Print / Save as PDF
    </button>
  );
}

export type DossierTab = 'destinies' | 'lifemap' | 'compare' | 'together';
export type FocusDimension = 'Overall' | Dimension;
export type ContinentFilter =
  | 'All'
  | 'Europe'
  | 'North America'
  | 'Asia'
  | 'Latin America'
  | 'Oceania'
  | 'Africa & Middle East';

export type ClimateFilter = 'all' | 'warm' | 'four-seasons' | 'cool';
export type TerrainFilter = 'all' | 'coastal' | 'mountain' | 'metropolis' | 'sanctuary';

export type FolioDetail =
  | { kind: 'place' }
  | { kind: 'line'; lineId: string; returnToPlace?: boolean };

export interface LifeMapEntry {
  id: string;
  cityId: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  kind: 'lived' | 'visited' | 'dream';
  note: string;
  addedAt: number;
}

export interface CompanionProfile {
  id: string;
  label: string;
  birthInput: BirthInput;
}

export interface GroupCityResult {
  city: CityLocation;
  groupScore: number;
  balanceScore: number;
  scores: Record<Dimension, number>;
  travelerScores: { id: string; label: string; overall: number }[];
  echoPlanets: Planet[];
}

export interface PlaceDossierProps {
  open: boolean;
  onToggleOpen: () => void;
  theme: StudioTheme;
  activeTab: DossierTab;
  onChangeTab: (tab: DossierTab) => void;
  detailView: FolioDetail | null;
  onCloseDetail: () => void;

  // Destinies filters, cosmic signature, ranked power cities & caution zones
  continentFilter: ContinentFilter;
  onChangeContinentFilter: (c: ContinentFilter) => void;
  focusDim: FocusDimension;
  onChangeFocusDim: (d: FocusDimension) => void;
  chartSignature: ChartSignature | null;
  cautionCities: CautionCityResult[];
  timingHighlights: TimingHighlight[];
  birthplaceScore: CityScoreResult | null;
  rankedCities: CityScoreResult[];
  allCities: CityLocation[];

  // Active Place & Line readings
  activePlaceScore: CityScoreResult | null;
  effectiveUtcDate: Date;
  primaryLines: PlanetaryLine[];
  visiblePlanets: ReadonlySet<Planet>;
  visibleAngles: ReadonlySet<Angle>;
  parans: ParanCrossing[];
  transitLines: PlanetaryLine[];
  showParans: boolean;
  onToggleParans: () => void;
  showTransits: boolean;
  onToggleTransits: () => void;

  // Actions
  onFlyToCity: (city: CityLocation) => void;
  onSelectPlaceForDeepRead: (city: CityLocation) => void;
  onInspectLineFromPlace: (lineId: string) => void;
  onCompareWithCity: (city: CityLocation) => void;
  onOpenBoardingPass: (city: CityLocation) => void;

  // Life Map
  lifeMapEntries: LifeMapEntry[];
  onUpsertLifeMap: (
    city: Pick<CityLocation, 'id' | 'name' | 'country' | 'lat' | 'lon'>,
    kind: 'lived' | 'visited' | 'dream',
    note?: string,
  ) => void;
  onRemoveLifeMap: (entryId: string) => void;
  onFrameLifeMapOnGlobe: () => void;
  birthplaceCity: CityLocation | null;

  // Compare
  compareCityA: CityLocation;
  compareCityB: CityLocation;
  onChangeCompareA: (city: CityLocation) => void;
  onChangeCompareB: (city: CityLocation) => void;
  onSwapCompare: () => void;
  onFrameCompareOnMap: () => void;
  comparison: CityComparisonResult;

  // Together (2-4 Travelers + #sync=)
  primaryLabel: string;
  companions: CompanionProfile[];
  onAddCompanion: () => void;
  onRemoveCompanion: (id: string) => void;
  onUpdateCompanion: (id: string, patch: Partial<CompanionProfile>) => void;
  showTogetherLines: boolean;
  onToggleTogetherLines: () => void;
  rankedCoupleCities: CoupleCityScoreResult[];
  rankedGroupCities: GroupCityResult[];
  onBuildSyncUrl: (initialsOnly: boolean) => string;
  importedSyncNotice: string | null;

  // Unlock
  isUnlocked: boolean;
  onOpenUnlock: () => void;
  onOpenSampleReport: () => void;

  // V5 Optional Upgrades (all optional so existing callers compile unchanged)
  personalTransits?: PersonalTransitWindow[];
  activeRelocatedDiff?: RelocatedDiffResult | null;
  deltaMinutes?: DeltaMinutes;
  onOpenMonograph?: (chapter?: number) => void;
  onOpenAiDossier?: () => void;
  initialPastCityPrompt?: boolean;
  onOpenBirthdayMap?: () => void;
  onOpenGroupTrip?: () => void;
}

const CONTINENT_OPTIONS: { value: ContinentFilter; label: string }[] = [
  { value: 'All', label: 'All Regions' },
  { value: 'Europe', label: 'Europe' },
  { value: 'North America', label: 'North America' },
  { value: 'Asia', label: 'Asia' },
  { value: 'Latin America', label: 'Latin America' },
  { value: 'Oceania', label: 'Oceania' },
  { value: 'Africa & Middle East', label: 'Africa & Middle East' },
];

const FOCUS_OPTIONS: FocusDimension[] = ['Overall', ...DIMENSIONS];

const CLIMATE_OPTIONS: { value: ClimateFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'warm', label: 'Warm' },
  { value: 'four-seasons', label: '4 Seasons' },
  { value: 'cool', label: 'Cool' },
];

const TERRAIN_OPTIONS: { value: TerrainFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'coastal', label: 'Coastal' },
  { value: 'mountain', label: 'Mountain' },
  { value: 'metropolis', label: 'Metropolis' },
  { value: 'sanctuary', label: 'Sanctuary' },
];

const TABS: { id: DossierTab; label: string }[] = [
  { id: 'destinies', label: 'Destinies' },
  { id: 'lifemap', label: 'Life Map' },
  { id: 'compare', label: 'Compare' },
  { id: 'together', label: 'Together' },
];

const ORDINAL_HOUSES = [
  '',
  '1st',
  '2nd',
  '3rd',
  '4th',
  '5th',
  '6th',
  '7th',
  '8th',
  '9th',
  '10th',
  '11th',
  '12th',
] as const;

const ANGULAR_HOUSE_NUMS = new Set<number>([1, 4, 7, 10]);
const HIDDEN_HOUSE_NUMS = new Set<number>([6, 8, 12]);

const HOUSE_THEMES_SHORT: Record<number, string> = {
  1: 'self & visibility',
  2: 'income & self-worth',
  3: 'voice & daily circle',
  4: 'home & sanctuary',
  5: 'romance & creation',
  6: 'craft & routine',
  7: 'partnership & mirrors',
  8: 'depth & shared ties',
  9: 'horizons & study',
  10: 'calling & public stage',
  11: 'allies & future aims',
  12: 'solitude & inner life',
};

const KEY_SHIFT_PRIORITY: Record<Planet, number> = {
  Sun: 12,
  Moon: 11,
  Venus: 10,
  Jupiter: 9,
  Mercury: 8,
  Mars: 7,
  NorthNode: 6,
  Saturn: 5,
  Chiron: 4,
  Uranus: 3,
  Neptune: 2,
  Pluto: 1,
};

const ASPECT_DEFS: readonly { name: RelocatedAspect['aspect']; angleDeg: number }[] = [
  { name: 'conjunction', angleDeg: 0 },
  { name: 'sextile', angleDeg: 60 },
  { name: 'square', angleDeg: 90 },
  { name: 'trine', angleDeg: 120 },
  { name: 'opposition', angleDeg: 180 },
];

const ASPECT_LABELS: Record<PersonalTransitWindow['aspect'], string> = {
  conjunction: 'Conjunct',
  trine: 'Trine',
  square: 'Square',
  opposition: 'Opposite',
};

/**
 * Spoiler-free realistic typographic silhouettes blurred behind glass
 * so DOM inspection never leaks locked destination names while visual blur looks authentic.
 */
const BLUR_SILHOUETTES = [
  'Valenora',
  'Solmaris',
  'Aurelia',
  'Caelmont',
  'Marisole',
  'Veridian',
  'Lumenia',
  'Corvella',
  'Terenia',
];

function getPlanetColor(planet: Planet, theme: StudioTheme): string {
  return theme === 'parchment'
    ? PARCHMENT_PLANET_COLORS[planet]
    : PLANET_COLORS[planet].color;
}

function formatPlanetName(planet: Planet): string {
  return PLANET_COLORS[planet]?.label ?? (planet === 'NorthNode' ? 'North Node' : planet);
}

function formatOrdinalHouse(h: number): string {
  return ORDINAL_HOUSES[h] ?? `${h}th`;
}

function formatCompareSummary(summary: string): string {
  return summary.replace(/\bby 1 pts\b/g, 'by 1 pt');
}

function formatSignedLon(lon: number): string {
  const dir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lon).toFixed(1)}° ${dir}`;
}

function formatSignedLat(lat: number): string {
  const dir = lat >= 0 ? 'N' : 'S';
  return `${Math.abs(lat).toFixed(1)}° ${dir}`;
}

function getCityLifestyleTags(city: CityLocation): string[] {
  const tags: string[] = [];
  if (city.walkableSafe) tags.push('Walkable');
  if (city.costTier === 'value') tags.push('Value');
  else if (city.costTier === 'moderate') tags.push('Mid-Cost');
  if (city.terrain) {
    const tMap: Record<NonNullable<CityLocation['terrain']>, string> = {
      coastal: 'Coastal',
      mountain: 'Mountain',
      metropolis: 'Metropolis',
      sanctuary: 'Sanctuary',
    };
    tags.push(tMap[city.terrain]);
  }
  if (city.climateGroup) {
    const cMap: Record<NonNullable<CityLocation['climateGroup']>, string> = {
      warm: 'Warm',
      'four-seasons': '4 Seasons',
      cool: 'Cool',
    };
    tags.push(cMap[city.climateGroup]);
  }
  if (city.nomadFriendly) tags.push('Nomad Ready');
  return tags;
}

function shortestAngularSep(a: number, b: number): number {
  let d = Math.abs((a - b) % 360);
  if (d > 180) d = 360 - d;
  return d;
}

/**
 * Deterministic fallback builder for RelocatedDiffResult when a caller has not passed
 * `activeRelocatedDiff` (or when evaluating an ad-hoc Past City Proof destination).
 */
function buildRelocatedDiffFromCharts(
  effectiveUtcDate: Date,
  natalLat: number,
  natalLon: number,
  targetLat: number,
  targetLon: number,
): RelocatedDiffResult | null {
  try {
    const natalChart = computeRelocatedChart(effectiveUtcDate, natalLat, natalLon);
    const relocatedChart = computeRelocatedChart(effectiveUtcDate, targetLat, targetLon);
    const risingShiftLabel =
      natalChart.ascSign === relocatedChart.ascSign
        ? `${natalChart.ascSign} Rising (Steady)`
        : `${natalChart.ascSign} Rising → ${relocatedChart.ascSign} Rising`;

    const natalMap = new Map<Planet, RelocatedPlanetPosition>(
      natalChart.planets.map((p) => [p.planet, p]),
    );

    const shifts: RelocatedHouseShift[] = relocatedChart.planets.map((relPos) => {
      const natPos = natalMap.get(relPos.planet);
      const natalHouse = natPos?.house ?? relPos.house;
      const relocatedHouse = relPos.house;
      const shifted = natalHouse !== relocatedHouse;
      const pName = formatPlanetName(relPos.planet);
      const theme = HOUSE_THEMES_SHORT[relocatedHouse] ?? 'relocated focus';

      const summary = !shifted
        ? `${pName} stays anchored in your ${formatOrdinalHouse(relocatedHouse)} house (${theme}).`
        : `${pName} shifts from your ${formatOrdinalHouse(natalHouse)} into your ${formatOrdinalHouse(relocatedHouse)} house (${theme}).`;

      return {
        planet: relPos.planet,
        natalHouse,
        relocatedHouse,
        shifted,
        summary,
      };
    });

    const keyShifts = shifts
      .filter(
        (s) =>
          s.shifted &&
          (ANGULAR_HOUSE_NUMS.has(s.relocatedHouse) || HIDDEN_HOUSE_NUMS.has(s.natalHouse)),
      )
      .sort((a, b) => {
        const rank = (s: RelocatedHouseShift) =>
          (ANGULAR_HOUSE_NUMS.has(s.relocatedHouse) ? 200 : 0) +
          (HIDDEN_HOUSE_NUMS.has(s.natalHouse) ? 100 : 0) +
          (KEY_SHIFT_PRIORITY[s.planet] ?? 0);
        return rank(b) - rank(a) || a.planet.localeCompare(b.planet);
      });

    const aspects: RelocatedAspect[] = [];
    const pts = relocatedChart.planets;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const sep = shortestAngularSep(pts[i].eclipticLon, pts[j].eclipticLon);
        let best: { name: RelocatedAspect['aspect']; orb: number } | null = null;
        for (const def of ASPECT_DEFS) {
          const orb = Math.abs(sep - def.angleDeg);
          if (orb <= 5.0 && (!best || orb < best.orb)) {
            best = { name: def.name, orb };
          }
        }
        if (!best) continue;
        const tone: RelocatedAspect['tone'] =
          best.name === 'trine' || best.name === 'sextile'
            ? 'harmonious'
            : best.name === 'square' || best.name === 'opposition'
              ? 'dynamic'
              : 'nuanced';
        aspects.push({
          planetA: pts[i].planet,
          planetB: pts[j].planet,
          aspect: best.name,
          orbDeg: Number(best.orb.toFixed(2)),
          tone,
        });
      }
    }

    aspects.sort((a, b) => a.orbDeg - b.orbDeg);

    return {
      natalChart,
      relocatedChart,
      risingShiftLabel,
      shifts,
      keyShifts,
      aspects,
    };
  } catch {
    return null;
  }
}

/**
 * Reusable Brushed-Gold / Antique-Bronze Radial Match Ring SVG.
 * Renders crisp horological micro-bezel + gradient progress arc around tabular score.
 */
function ScoreRing({
  score,
  size = 'md',
  tone = 'gold',
  label,
}: {
  score: number;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'gold' | 'caution' | 'accentB';
  label?: string;
}) {
  const gradId = useId();
  const px = size === 'lg' ? 54 : size === 'md' ? 46 : 38;
  const stroke = size === 'lg' ? 2.8 : size === 'md' ? 2.5 : 2.2;
  const outerPad = size === 'sm' ? 2 : 4;
  const r = (px - stroke * 2 - outerPad) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const dashOffset = circ * (1 - clamped / 100);

  const trackColor =
    tone === 'caution'
      ? 'var(--ring-caution-track)'
      : tone === 'accentB'
        ? 'var(--ring-b-track)'
        : 'var(--ring-track)';

  return (
    <div className={`score-ring score-ring--${size} score-ring--${tone}`}>
      <div className="score-ring__dial" style={{ width: px, height: px }}>
        <svg
          width={px}
          height={px}
          viewBox={`0 0 ${px} ${px}`}
          className="score-ring__svg"
          aria-hidden="true"
        >
          <defs>
            {tone === 'caution' ? (
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--ring-caution-start)" />
                <stop offset="100%" stopColor="var(--ring-caution-end)" />
              </linearGradient>
            ) : tone === 'accentB' ? (
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--ring-b-start)" />
                <stop offset="100%" stopColor="var(--ring-b-end)" />
              </linearGradient>
            ) : (
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--ring-grad-start)" />
                <stop offset="52%" stopColor="var(--ring-grad-mid)" />
                <stop offset="100%" stopColor="var(--ring-grad-end)" />
              </linearGradient>
            )}
          </defs>

          {size !== 'sm' && (
            <circle
              cx={px / 2}
              cy={px / 2}
              r={r + 2.6}
              fill="none"
              stroke={trackColor}
              strokeWidth="0.7"
              strokeDasharray="1.3 2.8"
            />
          )}

          <circle
            cx={px / 2}
            cy={px / 2}
            r={r}
            fill="none"
            stroke={trackColor}
            strokeWidth={stroke}
          />

          <circle
            cx={px / 2}
            cy={px / 2}
            r={r}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${px / 2} ${px / 2})`}
            className="score-ring__arc"
          />
        </svg>
        <span className="score-ring__value tabular">{clamped}</span>
      </div>
      {label && <span className="score-ring__label">{label}</span>}
    </div>
  );
}

function ConstellationRadar({
  cityAName,
  cityBName,
  scoresA,
  scoresB,
}: {
  cityAName: string;
  cityBName: string;
  scoresA: Record<Dimension, number>;
  scoresB: Record<Dimension, number>;
}) {
  const cx = 150;
  const cy = 128;
  const maxR = 68;
  const axes = DIMENSIONS;

  const pointFor = (idx: number, value: number): [number, number] => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
    const r = (Math.max(0, Math.min(100, value)) / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  };

  const labelPosFor = (
    idx: number,
  ): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / axes.length;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const r = Math.abs(cos) > 0.7 ? maxR + 15 : maxR + 19;
    const anchor: 'start' | 'middle' | 'end' =
      cos > 0.6 ? 'start' : cos < -0.6 ? 'end' : 'middle';
    return {
      x: cx + r * cos,
      y: cy + r * sin + (sin > 0.5 ? 5 : sin < -0.5 ? -1 : 3),
      anchor,
    };
  };

  const ringPolygons = [25, 50, 75, 100].map((level) =>
    axes
      .map((_, i) => {
        const [x, y] = pointFor(i, level);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' '),
  );

  const polyA = axes
    .map((dim, i) => {
      const [x, y] = pointFor(i, scoresA[dim]);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const polyB = axes
    .map((dim, i) => {
      const [x, y] = pointFor(i, scoresB[dim]);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <figure
      className="radar-figure"
      aria-label={`5-axis constellation comparison of ${cityAName} and ${cityBName}`}
    >
      <svg viewBox="-18 0 336 256" className="radar-svg" role="img">
        {ringPolygons.map((pts, idx) => (
          <polygon
            key={idx}
            points={pts}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth={idx === 3 ? '1.15' : '0.8'}
            strokeDasharray={idx === 1 ? '2.5 2.5' : undefined}
          />
        ))}

        {axes.map((dim, i) => {
          const [ex, ey] = pointFor(i, 100);
          const lbl = labelPosFor(i);
          return (
            <g key={dim}>
              <line
                x1={cx}
                y1={cy}
                x2={ex}
                y2={ey}
                stroke="var(--border-subtle)"
                strokeWidth="0.9"
              />
              <text x={lbl.x} y={lbl.y} textAnchor={lbl.anchor} className="radar-svg__label">
                {dim}
              </text>
            </g>
          );
        })}

        <polygon
          className="radar-svg__city-b"
          points={polyB}
          fill="var(--tone-accent-b)"
          fillOpacity="0.16"
          stroke="var(--tone-accent-b)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />

        <polygon
          points={polyA}
          fill="var(--brass)"
          fillOpacity="0.2"
          stroke="var(--brass)"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {axes.map((dim, i) => {
          const [ax, ay] = pointFor(i, scoresA[dim]);
          const [bx, by] = pointFor(i, scoresB[dim]);
          return (
            <g key={`v-${dim}`}>
              <circle cx={bx} cy={by} r="3" fill="var(--tone-accent-b)" />
              <circle cx={ax} cy={ay} r="3.4" fill="var(--brass)" />
            </g>
          );
        })}
      </svg>

      <figcaption className="radar-legend">
        <span className="radar-legend__item">
          <span className="radar-legend__swatch radar-legend__swatch--a" />
          <span>{cityAName}</span>
        </span>
        <span className="radar-legend__item">
          <span className="radar-legend__swatch radar-legend__swatch--b" />
          <span>{cityBName}</span>
        </span>
      </figcaption>
    </figure>
  );
}

export const PlaceDossier = memo(function PlaceDossier({
  open,
  onToggleOpen,
  theme,
  activeTab,
  onChangeTab,
  detailView,
  onCloseDetail,
  continentFilter,
  onChangeContinentFilter,
  focusDim,
  onChangeFocusDim,
  chartSignature,
  cautionCities,
  timingHighlights,
  birthplaceScore,
  rankedCities,
  allCities,
  activePlaceScore,
  effectiveUtcDate,
  primaryLines,
  visiblePlanets,
  visibleAngles,
  parans,
  transitLines,
  showParans,
  onToggleParans,
  showTransits,
  onToggleTransits,
  onFlyToCity,
  onSelectPlaceForDeepRead,
  onInspectLineFromPlace,
  onCompareWithCity,
  onOpenBoardingPass,
  lifeMapEntries,
  onUpsertLifeMap,
  onRemoveLifeMap,
  onFrameLifeMapOnGlobe,
  birthplaceCity,
  compareCityA,
  compareCityB,
  onChangeCompareA,
  onChangeCompareB,
  onSwapCompare,
  onFrameCompareOnMap,
  comparison,
  primaryLabel,
  companions,
  onAddCompanion,
  onRemoveCompanion,
  onUpdateCompanion,
  showTogetherLines,
  onToggleTogetherLines,
  rankedCoupleCities,
  rankedGroupCities,
  onBuildSyncUrl,
  importedSyncNotice,
  isUnlocked,
  onOpenUnlock,
  onOpenSampleReport,
  personalTransits,
  activeRelocatedDiff,
  deltaMinutes = 0,
  onOpenMonograph,
  onOpenAiDossier,
  initialPastCityPrompt = false,
  onOpenBirthdayMap,
  onOpenGroupTrip,
}: PlaceDossierProps) {
  // Retain lens props in signature without altering honest tightest-line card reporting
  void visiblePlanets;
  void visibleAngles;

  // Scrollable dossier body ref for automatic scrollTop = 0 resets
  const bodyRef = useRef<HTMLDivElement>(null);
  const pastProofSectionRef = useRef<HTMLElement>(null);
  const pastSearchWrapRef = useRef<HTMLDivElement>(null);
  const pastInputRef = useRef<HTMLInputElement>(null);

  // V5 Practical Lifestyle Filter state (filters all 291 destinations live)
  const [lifestyleExpanded, setLifestyleExpanded] = useState(false);
  const [filterWalkable, setFilterWalkable] = useState(false);
  const [filterHighValue, setFilterHighValue] = useState(false);
  const [filterNomad, setFilterNomad] = useState(false);
  const [climateFilter, setClimateFilter] = useState<ClimateFilter>('all');
  const [terrainFilter, setTerrainFilter] = useState<TerrainFilter>('all');

  // V5 Guided Past City Proof state
  const [pastQuery, setPastQuery] = useState('');
  const [pastMenuOpen, setPastMenuOpen] = useState(false);
  const [pastActiveIdx, setPastActiveIdx] = useState(0);
  const [testedPastCity, setTestedPastCity] = useState<CityLocation | null>(null);
  const [proofFeedback, setProofFeedback] = useState<'accurate' | 'partly' | 'unexpected' | null>(
    null,
  );
  const [proofSavedCityId, setProofSavedCityId] = useState<string | null>(null);

  // Local state for Life Map quick-add
  const [lmQuery, setLmQuery] = useState('');
  const [lmSelectedCityId, setLmSelectedCityId] = useState<string>('');
  const [lmKind, setLmKind] = useState<'lived' | 'visited' | 'dream'>('lived');
  const [lmNote, setLmNote] = useState('');

  // Local state for Together privacy invite copy
  const [initialsOnly, setInitialsOnly] = useState(true);
  const [copiedSync, setCopiedSync] = useState(false);
  const [expandedCompanionId, setExpandedCompanionId] = useState<string | null>(null);

  // 1. Automatic scrollTop = 0 reset on EVERY tab, detail view, or active city change
  const detailKind = detailView?.kind ?? '';
  const detailLineId = detailView?.kind === 'line' ? detailView.lineId : '';
  const activeCityId = activePlaceScore?.city.id ?? '';

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [activeTab, detailKind, detailLineId, activeCityId]);

  // 2. Auto-focus Guided Past City Proof when user arrives via "Test a Past City" intent
  useEffect(() => {
    if (!initialPastCityPrompt || !open || detailView !== null || activeTab !== 'destinies') return;
    const raf = requestAnimationFrame(() => {
      pastProofSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      pastInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [initialPastCityPrompt, open, detailView, activeTab]);

  // Close Past City autocomplete menu on outside click
  useEffect(() => {
    if (!pastMenuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (pastSearchWrapRef.current && !pastSearchWrapRef.current.contains(e.target as Node)) {
        setPastMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [pastMenuOpen]);

  // Active lifestyle filter count & live filtering across rankedCities
  const activeLifestyleCount =
    (filterWalkable ? 1 : 0) +
    (filterHighValue ? 1 : 0) +
    (filterNomad ? 1 : 0) +
    (climateFilter !== 'all' ? 1 : 0) +
    (terrainFilter !== 'all' ? 1 : 0);

  const resetLifestyleFilters = () => {
    setFilterWalkable(false);
    setFilterHighValue(false);
    setFilterNomad(false);
    setClimateFilter('all');
    setTerrainFilter('all');
  };

  const filteredRankedCities = useMemo(() => {
    if (activeLifestyleCount === 0) return rankedCities;
    return rankedCities.filter((item) => {
      const c = item.city;
      if (filterWalkable && !c.walkableSafe) return false;
      if (filterHighValue && c.costTier !== 'value') return false;
      if (filterNomad && !c.nomadFriendly) return false;
      if (climateFilter !== 'all' && c.climateGroup !== climateFilter) return false;
      if (terrainFilter !== 'all' && c.terrain !== terrainFilter) return false;
      return true;
    });
  }, [
    rankedCities,
    activeLifestyleCount,
    filterWalkable,
    filterHighValue,
    filterNomad,
    climateFilter,
    terrainFilter,
  ]);

  const visibleCount = isUnlocked ? 20 : 3;
  const displayedCities = filteredRankedCities.slice(0, visibleCount);
  const lockedPreviewCities = useMemo(
    () => filteredRankedCities.slice(3, 10),
    [filteredRankedCities],
  );

  // Precompute deterministic non-spoiling mystery teasers for locked #04–#10
  const lockedTeasers = useMemo(
    () =>
      lockedPreviewCities.map((item, idx) => ({
        item,
        rank: idx + 4,
        teaser: buildMysteryTeaser(item),
        silhouette: BLUR_SILHOUETTES[idx % BLUR_SILHOUETTES.length],
      })),
    [lockedPreviewCities],
  );

  // Past City Proof autocomplete matches across all 291 destinations
  const pastCityMatches = useMemo(() => {
    const q = pastQuery.trim().toLowerCase();
    if (!q) {
      return allCities.filter((c) => c.tier !== 'unfiltered').slice(0, 7);
    }
    const prefix: CityLocation[] = [];
    const contains: CityLocation[] = [];
    for (const c of allCities) {
      const nameL = c.name.toLowerCase();
      const full = `${nameL} ${c.country.toLowerCase()}`;
      if (nameL.startsWith(q)) prefix.push(c);
      else if (full.includes(q)) contains.push(c);
      if (prefix.length >= 8) break;
    }
    return [...prefix, ...contains].slice(0, 8);
  }, [allCities, pastQuery]);

  // Past City Proof computed score, parans, relocated diff, and narrative receipt
  const pastCityProof = useMemo(() => {
    if (!testedPastCity) return null;
    const score = scoreCity(primaryLines, testedPastCity);
    const paransNear = findParansForLatitude(testedPastCity.lat, parans, 1.5);
    const diff = birthplaceCity
      ? buildRelocatedDiffFromCharts(
          effectiveUtcDate,
          birthplaceCity.lat,
          birthplaceCity.lon,
          testedPastCity.lat,
          testedPastCity.lon,
        )
      : null;
    const narrative = getPastCityProofNarrative(score, diff, paransNear.length);
    return {
      city: testedPastCity,
      score,
      paransNear,
      diff,
      narrative,
    };
  }, [testedPastCity, primaryLines, parans, birthplaceCity, effectiveUtcDate]);

  const handleSelectPastCity = (city: CityLocation) => {
    setTestedPastCity(city);
    setPastQuery(city.name);
    setPastMenuOpen(false);
    setProofFeedback(null);
    setProofSavedCityId(null);
    onFlyToCity(city);
  };

  const pricing = useMemo(() => {
    const cfg = getCheckoutConfig();
    return getPricingTiers(cfg.priceVariant);
  }, []);
  const personalTier = pricing[0];
  const couplesTier = pricing[1];
  const isCouplesContext = activeTab === 'together';
  const verdictBridgeTier = isCouplesContext ? couplesTier : personalTier;

  // Curated dropdown list for Compare tab (identical sorted options for both City A & City B)
  const compareDropdownCities = useMemo(() => {
    const curated = allCities
      .filter((c) => c.tier !== 'unfiltered')
      .sort((a, b) => a.name.localeCompare(b.name));
    const extras = [compareCityA, compareCityB].filter(
      (c) => !curated.some((item) => item.id === c.id),
    );
    return [...extras, ...curated];
  }, [allCities, compareCityA, compareCityB]);

  // Active Place Story data
  const placeTarget = activePlaceScore ?? filteredRankedCities[0] ?? rankedCities[0] ?? null;
  const leadSanctuaryCity = rankedCities[0]?.city ?? placeTarget?.city ?? null;

  const activePlaceCaution = useMemo(() => {
    if (!placeTarget) return null;
    return cautionCities.find((c) => c.city.id === placeTarget.city.id) ?? null;
  }, [cautionCities, placeTarget]);

  const placeActiveInfluences = useMemo(() => {
    if (!placeTarget) return [];
    return placeTarget.influences.filter((inf) => Math.round(inf.orbWeight * 100) > 0);
  }, [placeTarget]);

  const placeAnswer = useMemo(
    () => (placeTarget ? getCityAnswerSummary(placeTarget) : null),
    [placeTarget],
  );

  const placeRelocated: RelocatedChartResult | null = useMemo(() => {
    if (!placeTarget || detailView?.kind !== 'place') return null;
    try {
      return computeRelocatedChart(
        effectiveUtcDate,
        placeTarget.city.lat,
        placeTarget.city.lon,
      );
    } catch {
      return null;
    }
  }, [effectiveUtcDate, placeTarget, detailView]);

  // Use supplied activeRelocatedDiff if matching active place, else compute deterministically
  const effectiveRelocatedDiff: RelocatedDiffResult | null = useMemo(() => {
    if (!placeTarget || detailView?.kind !== 'place') return null;
    if (
      activeRelocatedDiff &&
      Math.abs(activeRelocatedDiff.relocatedChart.lat - placeTarget.city.lat) < 0.08 &&
      Math.abs(activeRelocatedDiff.relocatedChart.lon - placeTarget.city.lon) < 0.08
    ) {
      return activeRelocatedDiff;
    }
    if (!birthplaceCity) return activeRelocatedDiff ?? null;
    return buildRelocatedDiffFromCharts(
      effectiveUtcDate,
      birthplaceCity.lat,
      birthplaceCity.lon,
      placeTarget.city.lat,
      placeTarget.city.lon,
    );
  }, [placeTarget, detailView, activeRelocatedDiff, birthplaceCity, effectiveUtcDate]);

  const placeRisingShiftNarrative = useMemo(() => {
    if (!effectiveRelocatedDiff || !placeTarget) return null;
    return getRelocatedRisingShiftNarrative(
      effectiveRelocatedDiff.natalChart.ascSign,
      effectiveRelocatedDiff.relocatedChart.ascSign,
      placeTarget.city.name,
    );
  }, [effectiveRelocatedDiff, placeTarget]);

  const placeHouseShiftPills = useMemo(() => {
    if (!effectiveRelocatedDiff) return [];
    const primary = effectiveRelocatedDiff.keyShifts.filter((s) => s.shifted);
    if (primary.length > 0) return primary.slice(0, 6);
    return effectiveRelocatedDiff.shifts.filter((s) => s.shifted).slice(0, 5);
  }, [effectiveRelocatedDiff]);

  const placeParans: ParanCrossing[] = useMemo(() => {
    if (!placeTarget || detailView?.kind !== 'place') return [];
    return findParansForLatitude(placeTarget.city.lat, parans, 1.5).slice(0, 4);
  }, [placeTarget, parans, detailView]);

  const effectiveUtcMs = effectiveUtcDate.getTime();
  const shiftedLines15m = useMemo(() => {
    if (detailView?.kind !== 'place') return undefined;
    return {
      minus15: computePlanetaryLines(new Date(effectiveUtcMs - 15 * 60_000)),
      plus15: computePlanetaryLines(new Date(effectiveUtcMs + 15 * 60_000)),
    };
  }, [detailView?.kind, effectiveUtcMs]);

  const placeRelocationVerdict = useMemo(() => {
    if (!placeTarget || detailView?.kind !== 'place') return null;
    return computeRelocationVerdict({
      cityScore: placeTarget,
      effectiveUtcDate,
      primaryLines,
      deltaMinutes,
      cautionCity: activePlaceCaution,
      relocatedDiff: effectiveRelocatedDiff,
      placeParans,
      shiftedLines: shiftedLines15m,
    });
  }, [
    placeTarget,
    detailView?.kind,
    effectiveUtcDate,
    primaryLines,
    deltaMinutes,
    activePlaceCaution,
    effectiveRelocatedDiff,
    placeParans,
    shiftedLines15m,
  ]);

  // Prioritize TRUE personal 2026-2027 transits matching this city + personal natal windows
  const placePersonalTransits: PersonalTransitWindow[] = useMemo(() => {
    if (!placeTarget || detailView?.kind !== 'place' || !personalTransits?.length) return [];
    const citySpecific = personalTransits.filter(
      (t) =>
        t.cityId === placeTarget.city.id ||
        (t.cityName && t.cityName.toLowerCase() === placeTarget.city.name.toLowerCase()),
    );
    const natalWide = personalTransits.filter((t) => t.targetType === 'natal-planet');
    const seen = new Set<string>();
    const combined: PersonalTransitWindow[] = [];
    for (const item of [...citySpecific, ...natalWide, ...personalTransits]) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      combined.push(item);
      if (combined.length >= 6) break;
    }
    return combined;
  }, [placeTarget, detailView, personalTransits]);

  const placeFallbackTransits: TransitActivation[] = useMemo(() => {
    if (!placeTarget || detailView?.kind !== 'place' || placePersonalTransits.length > 0) {
      return [];
    }
    return scoreCityTransits(
      transitLines,
      placeTarget.city.lat,
      placeTarget.city.lon,
    ).slice(0, 4);
  }, [placeTarget, transitLines, detailView, placePersonalTransits.length]);

  const existingPlaceLifeMap = useMemo(() => {
    if (!placeTarget) return null;
    return lifeMapEntries.find((e) => e.cityId === placeTarget.city.id) ?? null;
  }, [lifeMapEntries, placeTarget]);

  // Active Planetary Line Reading data (Unified inside THIS Right Folio — ZERO left popup!)
  const inspectedLineData = useMemo(() => {
    if (detailView?.kind !== 'line') return null;
    const rawId = detailView.lineId;
    const cleanId = rawId.includes(':')
      ? rawId.split(':').pop() ?? rawId
      : rawId.replace(/^transit-/, '');

    const matchedLine =
      primaryLines.find((l) => l.id === rawId || l.id === cleanId) ??
      transitLines.find((l) => l.id === cleanId) ??
      null;

    let planet: Planet | null = matchedLine?.planet ?? null;
    let angle: Angle | null = matchedLine?.angle ?? null;

    if (!planet || !angle) {
      const parts = cleanId.split('-');
      if (parts.length === 2) {
        planet = parts[0] as Planet;
        angle = parts[1] as Angle;
      }
    }

    if (!planet || !angle || !PLANET_COLORS[planet] || !ANGLE_STYLES[angle]) {
      return null;
    }

    const interp = getLineInterpretation(planet, angle);
    const meta = PLANET_COLORS[planet];
    const angleMeta = ANGLE_STYLES[angle];

    let resonantCities: { city: CityLocation; distanceKm: number }[] = [];
    if (matchedLine) {
      const curated = allCities.filter((c) => c.tier !== 'unfiltered');
      resonantCities = curated
        .map((city) => ({
          city,
          distanceKm: distanceToLineKm(city.lat, city.lon, matchedLine),
        }))
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, 3);
    }

    return {
      line: matchedLine,
      planet,
      angle,
      interp,
      meta,
      angleMeta,
      resonantCities,
      isTransit: rawId.startsWith('transit-'),
    };
  }, [detailView, primaryLines, transitLines, allCities]);

  // Compare Relocated charts (computed only when Compare tab is visible)
  const compareRelocated = useMemo(() => {
    if (detailView !== null || activeTab !== 'compare') return null;
    try {
      return {
        a: computeRelocatedChart(effectiveUtcDate, compareCityA.lat, compareCityA.lon),
        b: computeRelocatedChart(effectiveUtcDate, compareCityB.lat, compareCityB.lon),
      };
    } catch {
      return null;
    }
  }, [detailView, activeTab, effectiveUtcDate, compareCityA, compareCityB]);

  // Life Map stats & city filter
  const lmCityOptions = useMemo(() => {
    const q = lmQuery.trim().toLowerCase();
    const curated = allCities.filter((c) => c.tier !== 'unfiltered');
    if (!q) return curated.slice(0, 40);
    return allCities
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q),
      )
      .slice(0, 40);
  }, [allCities, lmQuery]);

  const lifeMapStats = useMemo(() => {
    let lived = 0;
    let visited = 0;
    let dream = 0;
    let totalKm = 0;
    for (let i = 0; i < lifeMapEntries.length; i++) {
      const e = lifeMapEntries[i];
      if (e.kind === 'lived') lived++;
      else if (e.kind === 'visited') visited++;
      else dream++;
      if (i > 0) {
        totalKm += haversineKm(
          lifeMapEntries[i - 1].lat,
          lifeMapEntries[i - 1].lon,
          e.lat,
          e.lon,
        );
      }
    }
    return { lived, visited, dream, totalKm: Math.round(totalKm) };
  }, [lifeMapEntries]);

  const lifeMapScoresById = useMemo(() => {
    if (detailView !== null || activeTab !== 'lifemap') {
      return new Map<string, CityScoreResult>();
    }
    const map = new Map<string, CityScoreResult>();
    for (const entry of lifeMapEntries) {
      map.set(
        entry.id,
        scoreCity(primaryLines, {
          id: entry.cityId,
          name: entry.name,
          country: entry.country,
          lat: entry.lat,
          lon: entry.lon,
        }),
      );
    }
    return map;
  }, [detailView, activeTab, lifeMapEntries, primaryLines]);

  const handleAddLifeMapStop = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen =
      allCities.find((c) => c.id === lmSelectedCityId) ?? lmCityOptions[0];
    if (!chosen) return;
    onUpsertLifeMap(chosen, lmKind, lmNote.trim());
    setLmNote('');
    setLmQuery('');
    setLmSelectedCityId('');
  };

  const handleCopySyncLink = async () => {
    const url = onBuildSyncUrl(initialsOnly);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSync(true);
      setTimeout(() => setCopiedSync(false), 2600);
    } catch {
      if (typeof window !== 'undefined') {
        const hashIdx = url.indexOf('#');
        if (hashIdx >= 0) window.location.hash = url.slice(hashIdx + 1);
      }
      setCopiedSync(true);
      setTimeout(() => setCopiedSync(false), 2600);
    }
  };

  const handleOpenChapterOne = () => {
    if (onOpenMonograph) {
      onOpenMonograph(1);
    } else {
      onOpenSampleReport();
    }
  };

  const activeTabLabel = TABS.find((t) => t.id === activeTab)?.label ?? 'Destinies';
  const backButtonLabel =
    detailView?.kind === 'line' && detailView.returnToPlace && placeTarget
      ? `Back to ${placeTarget.city.name}`
      : `Back to ${activeTabLabel}`;

  const mobilePeekLabel =
    detailView?.kind === 'line' && inspectedLineData
      ? `${formatPlanetName(inspectedLineData.planet)} ${inspectedLineData.angle}`
      : placeTarget
        ? `${placeTarget.city.name} · ${placeTarget.overallScore}`
        : 'Open Atlas Folio';

  const freeCaution = cautionCities[0] ?? null;
  const lockedCautions = cautionCities.slice(1, 3);
  const leadScore = rankedCities[0]?.overallScore ?? 81;
  const leadTiming = timingHighlights[0] ?? null;
  const birthplaceTarget = birthplaceCity ?? birthplaceScore?.city ?? null;

  // Render helper for the Guided Past City Proof Receipt card (placed high when prompted)
  const renderPastCityProofCard = () => (
    <section
      ref={pastProofSectionRef}
      className={`past-proof-card ${initialPastCityPrompt ? 'past-proof-card--spotlight' : ''}`}
      aria-label="Past City Retrospective Proof"
    >
      <div className="past-proof-card__eyebrow">
        <MapPin size={12} className="accent-icon" aria-hidden="true" />
        <span>Past City Proof</span>
      </div>

      <h3 className="past-proof-card__prompt">
        Before you trust where to go next—test a city you already know.
      </h3>

      <p className="past-proof-card__sub">
        Type where you lived, fell in love, or felt mysteriously drained. Watch the sky explain that
        chapter.
      </p>

      <div className="past-proof-controls" ref={pastSearchWrapRef}>
        <div className="past-proof-input-box">
          <Search size={13} className="past-proof-input-box__icon" aria-hidden="true" />
          <input
            ref={pastInputRef}
            type="text"
            className="obs-input obs-input--sm past-proof-input"
            placeholder="Search 291 destinations (e.g. London, New York)…"
            value={pastQuery}
            aria-label="Test a past city you already know"
            aria-expanded={pastMenuOpen}
            onFocus={() => {
              setPastMenuOpen(true);
              setPastActiveIdx(0);
            }}
            onChange={(e) => {
              setPastQuery(e.target.value);
              setPastMenuOpen(true);
              setPastActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (!pastMenuOpen) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setPastActiveIdx((prev) =>
                  Math.min(prev + 1, Math.max(0, pastCityMatches.length - 1)),
                );
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setPastActiveIdx((prev) => Math.max(prev - 1, 0));
              } else if (e.key === 'Enter' && pastCityMatches[pastActiveIdx]) {
                e.preventDefault();
                handleSelectPastCity(pastCityMatches[pastActiveIdx]);
              } else if (e.key === 'Escape') {
                setPastMenuOpen(false);
              }
            }}
          />
          {pastQuery && (
            <button
              type="button"
              className="past-proof-input-box__clear"
              aria-label="Clear past city search"
              onClick={() => {
                setPastQuery('');
                setTestedPastCity(null);
                setProofFeedback(null);
                setPastMenuOpen(true);
                pastInputRef.current?.focus();
              }}
            >
              <X size={12} aria-hidden="true" />
            </button>
          )}
        </div>

        {birthplaceTarget && (
          <button
            type="button"
            className="btn btn--sm past-proof-birth-btn"
            onClick={() => handleSelectPastCity(birthplaceTarget)}
          >
            <Crosshair size={12} aria-hidden="true" />
            <span>Test My Birthplace</span>
          </button>
        )}

        {pastMenuOpen && (
          <div className="search-dropdown past-proof-dropdown folio-scroll" role="listbox">
            {pastCityMatches.length === 0 ? (
              <div className="search-empty">No matching city in the 291-destination archive.</div>
            ) : (
              pastCityMatches.map((city, idx) => (
                <button
                  key={city.id}
                  type="button"
                  role="option"
                  aria-selected={idx === pastActiveIdx}
                  className={`search-option ${idx === pastActiveIdx ? 'search-option--active' : ''}`}
                  onMouseEnter={() => setPastActiveIdx(idx)}
                  onClick={() => handleSelectPastCity(city)}
                >
                  <span className="search-option__primary">
                    {city.name}, {city.country}
                  </span>
                  <span className="search-option__secondary">
                    {city.vibe || city.continent || 'Global destination'}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Goosebumps Retrospective Proof Receipt */}
      {pastCityProof && (
        <div className="past-proof-receipt" aria-live="polite">
          <div className="past-proof-receipt__stamp">
            <span className="past-proof-receipt__tone">{pastCityProof.narrative.toneLabel}</span>
            <span className="mono tabular past-proof-receipt__coords">
              {formatCoordinate(pastCityProof.city.lat, pastCityProof.city.lon)}
            </span>
          </div>

          <div className="past-proof-receipt__head">
            <div className="past-proof-receipt__city-wrap">
              <div className="past-proof-receipt__city">{pastCityProof.city.name}</div>
              <div className="past-proof-receipt__country">
                {pastCityProof.city.country || 'Tested coordinate'}
                {pastCityProof.score.isCrucible && (
                  <span className="crucible-pill crucible-pill--inline">Crucible</span>
                )}
              </div>
            </div>
            <ScoreRing
              score={pastCityProof.score.overallScore}
              size="sm"
              tone={pastCityProof.score.isCrucible ? 'caution' : 'gold'}
            />
          </div>

          <h4 className="past-proof-receipt__headline">{pastCityProof.narrative.headline}</h4>
          <p className="past-proof-receipt__verdict">{pastCityProof.narrative.verdict}</p>

          {/* Exact Astronomical Evidence Lines + Relocated Rising Shift */}
          <div className="past-proof-evidence">
            {pastCityProof.score.influences.length > 0 ? (
              pastCityProof.score.influences.slice(0, 3).map((inf) => (
                <div key={inf.lineId} className="past-proof-evidence__row">
                  <span className="past-proof-evidence__planet">
                    <span
                      className="line-dot"
                      style={{ backgroundColor: getPlanetColor(inf.planet, theme) }}
                      aria-hidden="true"
                    />
                    <span>
                      {PLANET_GLYPHS[inf.planet]} {formatPlanetName(inf.planet)} {inf.angle}
                    </span>
                  </span>
                  <span className="mono tabular past-proof-evidence__km">
                    {Math.round(inf.distanceKm)} km · {Math.round(inf.orbWeight * 100)}%
                  </span>
                </div>
              ))
            ) : pastCityProof.score.closestLine ? (
              <div className="past-proof-evidence__row">
                <span className="past-proof-evidence__planet">
                  <span
                    className="line-dot"
                    style={{
                      backgroundColor: getPlanetColor(
                        pastCityProof.score.closestLine.planet,
                        theme,
                      ),
                    }}
                    aria-hidden="true"
                  />
                  <span>
                    Nearest {PLANET_GLYPHS[pastCityProof.score.closestLine.planet]}{' '}
                    {formatPlanetName(pastCityProof.score.closestLine.planet)}{' '}
                    {pastCityProof.score.closestLine.angle}
                  </span>
                </span>
                <span className="mono tabular past-proof-evidence__km">
                  {Math.round(pastCityProof.score.closestLine.distanceKm)} km
                </span>
              </div>
            ) : null}

            {pastCityProof.diff && (
              <div className="past-proof-evidence__row past-proof-evidence__row--shift">
                <span className="past-proof-evidence__label">Relocated Horizon</span>
                <span className="past-proof-evidence__shift">
                  {pastCityProof.diff.risingShiftLabel}
                </span>
              </div>
            )}

            {pastCityProof.paransNear.length > 0 && (
              <div className="past-proof-evidence__row past-proof-evidence__row--shift">
                <span className="past-proof-evidence__label">Latitude Crossings</span>
                <span className="mono tabular past-proof-evidence__km">
                  {pastCityProof.paransNear.length} active{' '}
                  {pastCityProof.paransNear.length === 1 ? 'paran' : 'parans'}
                </span>
              </div>
            )}
          </div>

          <p className="past-proof-receipt__reflection">
            {pastCityProof.narrative.reflectionPrompt}
          </p>

          {/* Interactive Lived-Experience Validation Toggle */}
          <div className="past-proof-feedback">
            <span className="past-proof-feedback__label">Does this match what you lived?</span>
            <div className="past-proof-feedback__pills" role="group" aria-label="Match validation">
              {(
                [
                  { id: 'accurate', label: 'Eerily accurate' },
                  { id: 'partly', label: 'Partly' },
                  { id: 'unexpected', label: 'Unexpected' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip-btn ${proofFeedback === opt.id ? 'chip-btn--active' : ''}`}
                  aria-pressed={proofFeedback === opt.id}
                  onClick={() => setProofFeedback(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {proofFeedback && (
              <p className="past-proof-feedback__note">
                {proofFeedback === 'accurate'
                  ? 'Recorded. The exact same celestial lines map your locked #04–#20 horizons.'
                  : proofFeedback === 'partly'
                    ? 'Try nudging the bottom time dial by ±10–15 minutes — even a slight hospital rounding shifts horizon lines ~250 km.'
                    : 'Subtle relocated house shifts or a rounded birth minute often explain the surprise — inspect the full relocated wheel below.'}
              </p>
            )}
          </div>

          <div className="past-proof-receipt__actions">
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => {
                onUpsertLifeMap(
                  pastCityProof.city,
                  'lived',
                  proofFeedback === 'accurate'
                    ? 'Verified via Past City Proof · Eerily accurate'
                    : 'Tested via Past City Proof',
                );
                setProofSavedCityId(pastCityProof.city.id);
              }}
            >
              {proofSavedCityId === pastCityProof.city.id ? (
                <>
                  <Check size={12} aria-hidden="true" />
                  <span>Saved to Life Map</span>
                </>
              ) : (
                <>
                  <Bookmark size={12} aria-hidden="true" />
                  <span>Save to Life Map</span>
                </>
              )}
            </button>
            <button
              type="button"
              className="btn btn--brass btn--sm"
              onClick={() => onSelectPlaceForDeepRead(pastCityProof.city)}
            >
              <span>Read Full Place Story</span>
              <ArrowRight size={12} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );

  return (
    <div className={`dossier-wrap ${open ? 'dossier-wrap--open' : 'dossier-wrap--collapsed'}`}>
      {/* Desktop collapsed handle */}
      {!open && (
        <button
          type="button"
          className="dossier-reopen-desktop"
          onClick={onToggleOpen}
          aria-label="Open Atlas Folio panel"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          <span>Atlas Folio</span>
        </button>
      )}

      {/* Mobile collapsed peek bar */}
      {!open && (
        <div className="dossier-mobile-peek">
          <button
            type="button"
            className="dossier-mobile-peek__trigger"
            onClick={onToggleOpen}
            aria-label="Expand Atlas Folio sheet"
          >
            <span className="dossier-mobile-peek__handle" aria-hidden="true" />
            <div className="dossier-mobile-peek__row">
              <div className="dossier-mobile-peek__info">
                <Compass size={15} className="accent-icon" aria-hidden="true" />
                <span className="dossier-mobile-peek__title">{mobilePeekLabel}</span>
              </div>
              <span className="dossier-mobile-peek__cta">
                <span>Open</span>
                <ChevronUp size={15} aria-hidden="true" />
              </span>
            </div>
          </button>
        </div>
      )}

      {/* Unified Right Folio Panel */}
      {open && (
        <aside className="dossier-panel" aria-label="Atlas Folio and Celestial Readings">
          <button
            type="button"
            className="dossier-mobile-bar"
            onClick={onToggleOpen}
            aria-label="Collapse Atlas Folio sheet"
          >
            <span className="dossier-mobile-peek__handle" aria-hidden="true" />
          </button>

          {/* Top Bar: Either 4 Clean Tabs OR Unified ← Back Header */}
          <div className="dossier-head">
            {detailView ? (
              <div className="dossier-detail-head">
                <button
                  type="button"
                  className="dossier-back-btn"
                  onClick={onCloseDetail}
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>{backButtonLabel}</span>
                </button>
              </div>
            ) : (
              <div className="dossier-tabs" role="tablist" aria-label="Atlas folio sections">
                {TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    className={`dossier-tab ${activeTab === tab.id ? 'dossier-tab--active' : ''}`}
                    onClick={() => onChangeTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="dossier-collapse-btn"
              onClick={onToggleOpen}
              aria-label="Collapse Atlas Folio"
              title="Collapse panel"
            >
              <ChevronRight
                size={16}
                className="dossier-collapse-btn__desktop"
                aria-hidden="true"
              />
              <ChevronDown
                size={16}
                className="dossier-collapse-btn__mobile"
                aria-hidden="true"
              />
            </button>
          </div>

          <div ref={bodyRef} className="dossier-body folio-scroll">
            {deltaMinutes !== 0 && (
              <div className="dossier-sensitivity-banner" role="note">
                <Clock size={12} aria-hidden="true" />
                <span>
                  {deltaMinutes === 'unknown'
                    ? 'Approximate birth-time window active — confirm exact minute on your birth certificate before major moves.'
                    : `Showing ±${deltaMinutes}m sensitivity band — confirm exact birth minute before major moves.`}
                </span>
              </div>
            )}

            {/* =================================================================
                UNIFIED DETAIL SURFACE A: PLACE STORY
               ================================================================= */}
            {detailView?.kind === 'place' && placeTarget && placeAnswer && (
              <div className="dossier-view">
                <header className="place-hero">
                  <div className="place-hero__top">
                    <div className="place-hero__identity">
                      <div className="place-hero__title-row">
                        <h2 className="place-hero__name">{placeTarget.city.name}</h2>
                        {placeTarget.isCrucible && (
                          <span className="crucible-pill">Crucible</span>
                        )}
                      </div>
                      <div className="place-hero__meta">
                        <span>{placeTarget.city.country}</span>
                        {!placeTarget.city.name.startsWith('Open Horizon') && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="mono tabular">
                              {formatCoordinate(placeTarget.city.lat, placeTarget.city.lon)}
                            </span>
                          </>
                        )}
                      </div>
                      {getCityLifestyleTags(placeTarget.city).length > 0 && (
                        <div className="place-hero__lifestyle">
                          {getCityLifestyleTags(placeTarget.city).join(' · ')}
                        </div>
                      )}
                    </div>
                    <ScoreRing
                      score={placeTarget.overallScore}
                      size="lg"
                      tone={placeTarget.isCrucible ? 'caution' : 'gold'}
                      label="Resonance"
                    />
                  </div>

                  {/* Secondary Actions Live Cleanly Here */}
                  <div className="place-hero__actions">
                    <button
                      type="button"
                      className="btn btn--brass btn--sm"
                      onClick={() => onOpenBoardingPass(placeTarget.city)}
                    >
                      <Ticket size={13} aria-hidden="true" />
                      <span>Boarding Pass</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => onCompareWithCity(placeTarget.city)}
                    >
                      <ArrowLeftRight size={13} aria-hidden="true" />
                      <span>Compare</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => onFlyToCity(placeTarget.city)}
                      aria-label={`Center Earth on ${placeTarget.city.name}`}
                    >
                      <Crosshair size={13} aria-hidden="true" />
                      <span>Center</span>
                    </button>
                    <PrintReadingButton />
                  </div>

                  <div className="lifemap-quick-row">
                    <span className="lifemap-quick-row__label">
                      <Bookmark size={12} aria-hidden="true" />
                      <span>Log to Life Map</span>
                    </span>
                    <div className="lifemap-quick-row__pills">
                      {(['lived', 'visited', 'dream'] as const).map((kind) => {
                        const active = existingPlaceLifeMap?.kind === kind;
                        return (
                          <button
                            key={kind}
                            type="button"
                            className={`chip-btn ${active ? 'chip-btn--active' : ''}`}
                            aria-pressed={active}
                            onClick={() => onUpsertLifeMap(placeTarget.city, kind)}
                          >
                            {kind === 'lived' ? 'Lived' : kind === 'visited' ? 'Visited' : 'Dream'}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </header>

                {/* Relocation Decision Checkup Verdict + Stability Audit + Survival Playbook */}
                {placeRelocationVerdict && (
                  <section
                    className={`place-section verdict-card verdict-card--${placeRelocationVerdict.tone}`}
                    aria-label="Relocation decision verdict"
                  >
                    <div className="verdict-card__eyebrow">Relocation Decision Checkup</div>
                    <div className="verdict-card__badges">
                      <span
                        className={`verdict-badge verdict-badge--${placeRelocationVerdict.tone}`}
                      >
                        {placeRelocationVerdict.badgeLabel}
                      </span>
                      <span
                        className={`stability-badge stability-badge--${placeRelocationVerdict.stability.tier}`}
                      >
                        <Clock size={11} aria-hidden="true" />
                        <span>{placeRelocationVerdict.stability.badgeLabel}</span>
                      </span>
                    </div>
                    <p className="verdict-card__summary">{placeRelocationVerdict.summary}</p>
                    <div className="verdict-playbook">
                      <div className="verdict-playbook__title">
                        <span>{placeRelocationVerdict.survivalPlaybook.title}</span>
                        {placeRelocationVerdict.survivalPlaybook.triggerLineLabel && (
                          <span className="verdict-playbook__line mono">
                            {placeRelocationVerdict.survivalPlaybook.triggerLineLabel}
                          </span>
                        )}
                      </div>
                      <p className="verdict-playbook__action">
                        {placeRelocationVerdict.survivalPlaybook.action}
                      </p>
                    </div>
                    <p className="verdict-card__stability-note">
                      {placeRelocationVerdict.stability.detailNote}
                    </p>
                    {placeRelocationVerdict.contextSignals.length > 0 && (
                      <div className="verdict-signals mono">
                        {placeRelocationVerdict.contextSignals.map((sig) => (
                          <span key={sig} className="verdict-signals__chip">
                            {sig}
                          </span>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* Natural Monograph Conversion Bridge (non-blocking, transparent one-time pricing) */}
                {placeRelocationVerdict && !isUnlocked && (
                  <section
                    className="place-section verdict-bridge-card"
                    aria-label="Unlock full monograph edition"
                  >
                    <div className="verdict-bridge-card__eyebrow">
                      {placeRelocationVerdict.stability.tier === 'time-sensitive'
                        ? `Audit ${placeTarget.city.name} before committing`
                        : placeRelocationVerdict.tier === 'thrive-base'
                          ? `See all 20 cities like ${placeTarget.city.name}`
                          : `Plan your ${placeTarget.city.name} pacing & timing`}
                    </div>
                    <h3 className="verdict-bridge-card__title">
                      {isCouplesContext
                        ? `Unlock the ${verdictBridgeTier.priceDisplay} Couples Edition`
                        : `Unlock the ${verdictBridgeTier.priceDisplay} Personal Celestial Monograph`}
                    </h3>
                    <ul className="verdict-bridge-card__list">
                      <li>Full ±15m Birth-Time Stability Audit Table</li>
                      <li>All 20 Ranked Sanctuaries</li>
                      <li>Top 10 Crucible Avoidance Map</li>
                      <li>2026–2027 Month-by-Month Timing Calendar</li>
                    </ul>
                    <button
                      type="button"
                      className="btn btn--brass btn--full"
                      data-shipsite-cta="place-verdict-monograph"
                      onClick={onOpenUnlock}
                    >
                      <Lock size={13} aria-hidden="true" />
                      <span>
                        {isCouplesContext
                          ? `Unlock Couples Edition (${verdictBridgeTier.priceDisplay})`
                          : `Unlock Personal Celestial Monograph (${verdictBridgeTier.priceDisplay})`}
                      </span>
                    </button>
                    <p className="verdict-bridge-card__guarantee">
                      One-time {verdictBridgeTier.priceDisplay} · Never renews · 14-day refund · For reflection only
                      {!isCouplesContext && ` · Couples Edition ${couplesTier.priceDisplay}`}
                    </p>
                  </section>
                )}

                {/* Shadow & Caution Guidance if this city is an active intensity zone */}
                {activePlaceCaution && (
                  <section
                    className="place-caution-callout"
                    aria-label="Shadow and caution reflection"
                  >
                    <div className="place-caution-callout__head">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>
                        {activePlaceCaution.headline} ·{' '}
                        {PLANET_GLYPHS[activePlaceCaution.dominantLine.planet]}{' '}
                        {formatPlanetName(activePlaceCaution.dominantLine.planet)}{' '}
                        {activePlaceCaution.dominantLine.angle}
                      </span>
                    </div>
                    <p className="place-caution-callout__body">
                      {activePlaceCaution.cautionNote}
                    </p>
                  </section>
                )}

                {/* Plain-English Verdict (Chani-style "Hold gently:") */}
                <section className="place-section place-verdict">
                  <div className="place-verdict__tag">{placeAnswer.vibeTag}</div>
                  <p className="place-verdict__text">{placeAnswer.verdict}</p>
                  <p className="place-verdict__watch">
                    <strong>Hold gently:</strong> {placeAnswer.watchOut}
                  </p>
                </section>

                {/* Flighty "First Chapter Free" CTA inside Place Story */}
                <button
                  type="button"
                  className="chapter-free-btn"
                  onClick={handleOpenChapterOne}
                >
                  <div className="chapter-free-btn__main">
                    <span className="chapter-free-btn__eyebrow">
                      <FileText size={12} className="accent-icon" aria-hidden="true" />
                      <span>{isUnlocked ? 'Unlocked edition' : 'Complimentary Preview'}</span>
                    </span>
                    <span className="chapter-free-btn__title">
                      {isUnlocked ? 'Read My Monograph · Print or save PDF' : 'Read Chapter 1 Free — Your #1 City Monograph'}
                    </span>
                    {leadSanctuaryCity && (
                      <span className="chapter-free-btn__sub">
                        Open {leadSanctuaryCity.name} in full print-edition layout
                      </span>
                    )}
                  </div>
                  <ChevronRight size={15} className="accent-icon" aria-hidden="true" />
                </button>

                {/* Active Planetary Lines (100% honest, strictly sorted by tightness) */}
                <section className="place-section">
                  <h3 className="place-section__title">Active planetary lines</h3>
                  {placeActiveInfluences.length > 0 ? (
                    <div className="orb-list">
                      {placeActiveInfluences.slice(0, 5).map((inf) => {
                        const interp = getLineInterpretation(inf.planet, inf.angle);
                        const pct = Math.round(inf.orbWeight * 100);
                        return (
                          <div key={inf.lineId} className="orb-item">
                            <div className="orb-item__head">
                              <button
                                type="button"
                                className="orb-item__link"
                                onClick={() => onInspectLineFromPlace(inf.lineId)}
                              >
                                <span
                                  className="line-dot"
                                  style={{ backgroundColor: getPlanetColor(inf.planet, theme) }}
                                  aria-hidden="true"
                                />
                                <span>
                                  {PLANET_GLYPHS[inf.planet]} {formatPlanetName(inf.planet)}{' '}
                                  {inf.angle}
                                </span>
                              </button>
                              <span className="orb-item__dist mono tabular">
                                {Math.round(inf.distanceKm)} km · {pct}%
                              </span>
                            </div>
                            <div className="orb-bar">
                              <div
                                className="orb-bar__fill"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: getPlanetColor(inf.planet, theme),
                                }}
                              />
                            </div>
                            {interp && <p className="orb-item__theme">{interp.theme}</p>}
                          </div>
                        );
                      })}
                    </div>
                  ) : placeTarget.closestLine ? (
                    <p className="place-quiet">
                      Open horizon: no planetary line runs within active orb here. Nearest meridian
                      or horizon curve is{' '}
                      <button
                        type="button"
                        className="inline-action"
                        onClick={() => onInspectLineFromPlace(placeTarget.closestLine!.lineId)}
                      >
                        {formatPlanetName(placeTarget.closestLine.planet)}{' '}
                        {placeTarget.closestLine.angle}
                      </button>{' '}
                      at{' '}
                      <span className="mono tabular">
                        {Math.round(placeTarget.closestLine.distanceKm)} km
                      </span>{' '}
                      — an uncrowded sky shaped primarily by your own pace.
                    </p>
                  ) : null}
                </section>

                {/* Relocated Alter-Ego Shift Narrative + House Shift Pills + Upgraded Wheel */}
                {placeRelocated && (
                  <section className="place-section">
                    <h3 className="place-section__title">Relocated birth chart &amp; alter-ego</h3>

                    {effectiveRelocatedDiff && placeRisingShiftNarrative && (
                      <div className="alter-ego-card">
                        <div className="alter-ego-card__badge mono">
                          {effectiveRelocatedDiff.risingShiftLabel}
                        </div>
                        <h4 className="alter-ego-card__headline">
                          {placeRisingShiftNarrative.headline}
                        </h4>
                        <p className="alter-ego-card__body">{placeRisingShiftNarrative.body}</p>

                        {placeHouseShiftPills.length > 0 && (
                          <div className="house-shift-group">
                            <span className="house-shift-group__label">
                              Natal → Relocated house shifts
                            </span>
                            <div className="house-shift-pills">
                              {placeHouseShiftPills.map((shift) => {
                                const pColor = getPlanetColor(shift.planet, theme);
                                return (
                                  <span
                                    key={shift.planet}
                                    className="house-shift-pill"
                                    title={shift.summary}
                                  >
                                    <span
                                      className="house-shift-pill__glyph"
                                      style={{ color: pColor }}
                                      aria-hidden="true"
                                    >
                                      {PLANET_GLYPHS[shift.planet]}
                                    </span>
                                    <span className="house-shift-pill__name">
                                      {formatPlanetName(shift.planet)}
                                    </span>
                                    <span className="house-shift-pill__houses mono tabular">
                                      {formatOrdinalHouse(shift.natalHouse)} →{' '}
                                      {formatOrdinalHouse(shift.relocatedHouse)} House
                                    </span>
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="relocated-wheel-wrap">
                      <RelocatedWheel
                        chart={placeRelocated}
                        cityName={placeTarget.city.name}
                        theme={theme}
                        diff={effectiveRelocatedDiff}
                        compact
                      />
                    </div>

                    <div className="relocated-angles">
                      <div className="relocated-angle">
                        <div className="relocated-angle__head">
                          <span className="relocated-angle__code mono">ASC</span>
                          <span className="relocated-angle__sign">
                            {placeRelocated.ascSign}{' '}
                            <span className="mono tabular">
                              {Math.floor(placeRelocated.ascDegree)}°
                            </span>
                          </span>
                        </div>
                        <p className="relocated-angle__copy">
                          {getRelocatedSignNarrative(placeRelocated.ascSign, 'ASC')}
                        </p>
                      </div>

                      <div className="relocated-angle">
                        <div className="relocated-angle__head">
                          <span className="relocated-angle__code mono">MC</span>
                          <span className="relocated-angle__sign">
                            {placeRelocated.mcSign}{' '}
                            <span className="mono tabular">
                              {Math.floor(placeRelocated.mcDegree)}°
                            </span>
                          </span>
                        </div>
                        <p className="relocated-angle__copy">
                          {getRelocatedSignNarrative(placeRelocated.mcSign, 'MC')}
                        </p>
                      </div>
                    </div>
                  </section>
                )}

                {/* Paran Latitude Crossings */}
                <section className="place-section">
                  <div className="place-section__head">
                    <h3 className="place-section__title">Latitude crossings (Parans)</h3>
                    <button type="button" className="inline-action" onClick={onToggleParans}>
                      {showParans ? 'Hide on Earth' : 'Show on Earth'}
                    </button>
                  </div>
                  {placeParans.length > 0 ? (
                    <div className="narrative-list">
                      {placeParans.map((p) => {
                        const story = getParanNarrative(
                          p.planetA,
                          p.angleA,
                          p.planetB,
                          p.angleB,
                        );
                        return (
                          <div key={p.id} className="narrative-item">
                            <div className="narrative-item__head">
                              <span className="narrative-item__title">{story.headline}</span>
                              <span className="narrative-item__meta mono tabular">
                                {formatSignedLat(p.lat)}
                              </span>
                            </div>
                            <p className="narrative-item__body">{story.body}</p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="place-quiet">
                      No exact planetary latitude crossing sits within 1.5° of{' '}
                      <span className="mono tabular">{formatSignedLat(placeTarget.city.lat)}</span>.
                    </p>
                  )}
                </section>

                {/* TRUE Personal 2026–2027 Month-by-Month Transit Windows */}
                <section className="place-section">
                  <div className="place-section__head">
                    <h3 className="place-section__title">2026–2027 personal timing windows</h3>
                    <button type="button" className="inline-action" onClick={onToggleTransits}>
                      {showTransits ? 'Hide transit layer' : 'Show on Earth'}
                    </button>
                  </div>

                  {placePersonalTransits.length > 0 ? (
                    <div className="personal-transit-list">
                      {placePersonalTransits.map((win) => {
                        const isForThisCity =
                          win.cityId === placeTarget.city.id ||
                          (win.cityName &&
                            win.cityName.toLowerCase() === placeTarget.city.name.toLowerCase());
                        return (
                          <article
                            key={win.id}
                            className={`transit-window-card transit-window-card--${win.tone}`}
                          >
                            <div className="transit-window-card__top">
                              <span className="transit-window-card__month mono tabular">
                                <CalendarClock size={11} aria-hidden="true" />
                                <span>{win.monthLabel}</span>
                              </span>
                              <span className="transit-window-card__scope">
                                {isForThisCity
                                  ? `${placeTarget.city.name} Angle`
                                  : win.targetType === 'natal-planet'
                                    ? 'Natal Sky'
                                    : win.cityName || 'Relocated Angle'}
                              </span>
                            </div>

                            <div className="transit-window-card__aspect">
                              <span
                                className="line-dot"
                                style={{
                                  backgroundColor: getPlanetColor(win.transitPlanet, theme),
                                }}
                                aria-hidden="true"
                              />
                              <span className="transit-window-card__aspect-text">
                                {PLANET_GLYPHS[win.transitPlanet]}{' '}
                                {formatPlanetName(win.transitPlanet)} {ASPECT_LABELS[win.aspect]}{' '}
                                {win.targetLabel}
                              </span>
                              <span className="mono tabular transit-window-card__orb">
                                {win.orbDeg.toFixed(1)}°
                              </span>
                            </div>

                            <div className="transit-window-card__headline">{win.headline}</div>
                            <p className="transit-window-card__note">{win.note}</p>
                          </article>
                        );
                      })}
                    </div>
                  ) : placeFallbackTransits.length > 0 ? (
                    <div className="narrative-list">
                      {placeFallbackTransits.map((t) => (
                        <div key={`${t.planet}-${t.angle}`} className="narrative-item">
                          <div className="narrative-item__head">
                            <span className="narrative-item__title">
                              <Orbit size={12} className="accent-icon" aria-hidden="true" />{' '}
                              {formatPlanetName(t.planet)} {t.angle}
                            </span>
                            <span className="narrative-item__meta mono tabular">
                              {Math.round(t.distanceKm)} km
                            </span>
                          </div>
                          <p className="narrative-item__body">
                            {getTransitNarrative(t.planet, t.angle)}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="place-quiet">
                      No tight outer-planet transit strikes this coordinate in 2026–2027, keeping
                      your natal planetary lines steady and uncluttered.
                    </p>
                  )}
                </section>
              </div>
            )}

            {/* =================================================================
                UNIFIED DETAIL SURFACE B: PLANETARY LINE READING (NO Left Popup!)
               ================================================================= */}
            {detailView?.kind === 'line' && inspectedLineData && (
              <div className="dossier-view">
                <header className="line-reading-hero">
                  <div className="line-reading-hero__badge">
                    <span
                      className="line-dot"
                      style={{
                        backgroundColor: getPlanetColor(inspectedLineData.planet, theme),
                      }}
                      aria-hidden="true"
                    />
                    <span
                      className="line-reading-hero__glyph"
                      style={{ color: getPlanetColor(inspectedLineData.planet, theme) }}
                      aria-hidden="true"
                    >
                      {inspectedLineData.meta.glyph}
                    </span>
                    <span>
                      {inspectedLineData.isTransit ? '2026–2027 Transit · ' : ''}
                      {formatPlanetName(inspectedLineData.planet)} ·{' '}
                      {inspectedLineData.angleMeta.label}
                    </span>
                  </div>
                  <h2 className="line-reading-hero__title">{inspectedLineData.interp.title}</h2>
                  <p className="line-reading-hero__theme">{inspectedLineData.interp.theme}</p>
                </header>

                <section className="place-section">
                  <p className="line-reading__energy">{inspectedLineData.interp.energy}</p>
                </section>

                <section className="place-section">
                  <h3 className="place-section__title">How this line feels</h3>
                  <ul className="line-reading__list">
                    {inspectedLineData.interp.opportunities.map((opp) => (
                      <li key={opp}>{opp}</li>
                    ))}
                  </ul>
                  <p className="place-verdict__watch">
                    <strong>Hold gently:</strong> {inspectedLineData.interp.watchouts}
                  </p>
                </section>

                {inspectedLineData.line && (
                  <div className="line-reading__astro">
                    <div>
                      <span>Declination</span>
                      <strong className="mono tabular">
                        {formatSignedLat(inspectedLineData.line.decDeg)}
                      </strong>
                    </div>
                    <div>
                      <span>Sub-planetary lon</span>
                      <strong className="mono tabular">
                        {formatSignedLon(
                          normalizeLon(
                            (inspectedLineData.line.raHours -
                              inspectedLineData.line.gmstHours) *
                              15,
                          ),
                        )}
                      </strong>
                    </div>
                    <div>
                      <span>Angle arena</span>
                      <strong>{inspectedLineData.angleMeta.arena}</strong>
                    </div>
                    <div>
                      <span>Pigment</span>
                      <strong>{inspectedLineData.meta.pigment}</strong>
                    </div>
                  </div>
                )}

                {inspectedLineData.resonantCities.length > 0 && (
                  <section className="place-section">
                    <h3 className="place-section__title">Cities near this trajectory</h3>
                    <div className="city-ledger">
                      {inspectedLineData.resonantCities.map(({ city, distanceKm }) => (
                        <button
                          key={city.id}
                          type="button"
                          className="city-entry-btn"
                          onClick={() => onSelectPlaceForDeepRead(city)}
                        >
                          <div className="city-entry__head">
                            <div>
                              <div className="city-entry__name">{city.name}</div>
                              <div className="city-entry__sub">
                                <span>{city.country}</span>
                                {city.vibe && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="city-entry__vibe">{city.vibe}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <span className="orb-item__dist mono tabular">
                              {Math.round(distanceKm)} km
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* =================================================================
                TAB 1: DESTINIES — Editorial Signature + Lifestyle Filters + Lead Sanctuary + Past City Proof
               ================================================================= */}
            {!detailView && activeTab === 'destinies' && (
              <div className="dossier-view dossier-view--destinies">
                {/* Refined Editorial Region & Focus Hairline Select Bar */}
                <div className="destinies-filter-bar" role="group" aria-label="Filter destinies">
                  <div className="destinies-select-group">
                    <label className="destinies-select-label" htmlFor="destinies-region">
                      Region
                    </label>
                    <select
                      id="destinies-region"
                      className="obs-select destinies-select"
                      value={continentFilter}
                      onChange={(e) =>
                        onChangeContinentFilter(e.target.value as ContinentFilter)
                      }
                    >
                      {CONTINENT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="destinies-select-group">
                    <label className="destinies-select-label" htmlFor="destinies-focus">
                      Focus
                    </label>
                    <select
                      id="destinies-focus"
                      className="obs-select destinies-select"
                      value={focusDim}
                      onChange={(e) => onChangeFocusDim(e.target.value as FocusDimension)}
                    >
                      {FOCUS_OPTIONS.map((dim) => (
                        <option key={dim} value={dim}>
                          {dim}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Practical Lifestyle Filter Strip for all 291 Cities */}
                <div className="lifestyle-filter-strip" aria-label="Practical lifestyle filters">
                  <div className="lifestyle-filter-strip__head">
                    <button
                      type="button"
                      className="lifestyle-filter-toggle"
                      aria-expanded={lifestyleExpanded}
                      onClick={() => setLifestyleExpanded((prev) => !prev)}
                    >
                      <SlidersHorizontal size={12} className="accent-icon" aria-hidden="true" />
                      <span>Lifestyle Filters</span>
                      {activeLifestyleCount > 0 && (
                        <span className="lifestyle-count-badge mono tabular">
                          {activeLifestyleCount}
                        </span>
                      )}
                      {lifestyleExpanded ? (
                        <ChevronUp size={13} aria-hidden="true" />
                      ) : (
                        <ChevronDown size={13} aria-hidden="true" />
                      )}
                    </button>

                    <div className="lifestyle-filter-strip__right">
                      <span className="lifestyle-match-count mono tabular">
                        {filteredRankedCities.length} cities
                      </span>
                      {activeLifestyleCount > 0 && (
                        <button
                          type="button"
                          className="inline-action"
                          onClick={resetLifestyleFilters}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Always-reachable quick toggles */}
                  <div className="lifestyle-quick-toggles" role="group" aria-label="Quick lifestyle toggles">
                    <button
                      type="button"
                      className={`chip-btn ${filterWalkable ? 'chip-btn--active' : ''}`}
                      aria-pressed={filterWalkable}
                      onClick={() => setFilterWalkable((v) => !v)}
                    >
                      Walkable &amp; Safe
                    </button>
                    <button
                      type="button"
                      className={`chip-btn ${filterHighValue ? 'chip-btn--active' : ''}`}
                      aria-pressed={filterHighValue}
                      onClick={() => setFilterHighValue((v) => !v)}
                    >
                      High Value
                    </button>
                    <button
                      type="button"
                      className={`chip-btn ${filterNomad ? 'chip-btn--active' : ''}`}
                      aria-pressed={filterNomad}
                      onClick={() => setFilterNomad((v) => !v)}
                    >
                      Nomad Ready
                    </button>
                  </div>

                  {/* Collapsible Climate & Terrain Pill Groups */}
                  {lifestyleExpanded && (
                    <div className="lifestyle-expanded-rows">
                      <div className="lifestyle-pill-group">
                        <span className="lifestyle-pill-group__label">Climate</span>
                        <div className="lifestyle-pill-row" role="group" aria-label="Climate filter">
                          {CLIMATE_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`chip-btn chip-btn--subtle ${
                                climateFilter === opt.value ? 'chip-btn--active' : ''
                              }`}
                              aria-pressed={climateFilter === opt.value}
                              onClick={() => setClimateFilter(opt.value)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="lifestyle-pill-group">
                        <span className="lifestyle-pill-group__label">Terrain</span>
                        <div className="lifestyle-pill-row" role="group" aria-label="Terrain filter">
                          {TERRAIN_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`chip-btn chip-btn--subtle ${
                                terrainFilter === opt.value ? 'chip-btn--active' : ''
                              }`}
                              aria-pressed={terrainFilter === opt.value}
                              onClick={() => setTerrainFilter(opt.value)}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Museum-Grade Editorial Cosmic Signature (0.5px Brass Hairlines, Zero Fintech KPI Boxes, Zero Raw "270 Parans" Noise) */}
                {chartSignature && (
                  <section
                    className="signature-editorial"
                    aria-label="Personalized cosmic signature"
                  >
                    <span className="signature-editorial__watermark" aria-hidden="true">
                      {PLANET_GLYPHS[chartSignature.dominantPlanet]}
                    </span>
                    <div className="signature-editorial__top">
                      <div className="signature-editorial__meta">
                        <span
                          className="line-dot"
                          style={{
                            backgroundColor: getPlanetColor(chartSignature.dominantPlanet, theme),
                          }}
                          aria-hidden="true"
                        />
                        <span>
                          {PLANET_GLYPHS[chartSignature.dominantPlanet]}{' '}
                          {formatPlanetName(chartSignature.dominantPlanet)}{' '}
                          {chartSignature.dominantAngle} · {chartSignature.primaryCorridor}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="birthday-shortcut-pill"
                        onClick={() => onOpenBirthdayMap?.()}
                        title="Find where to spend your next Solar Return birthday"
                      >
                        <Sun size={11} aria-hidden="true" />
                        <span>Birthday Map</span>
                      </button>
                    </div>

                    <h2 className="signature-editorial__headline">{chartSignature.headline}</h2>
                    <p className="signature-editorial__subline">{chartSignature.subline}</p>

                    <div className="signature-editorial__summary tabular">
                      <span>
                        <strong>{chartSignature.powerCityCount}</strong> Power{' '}
                        {chartSignature.powerCityCount === 1 ? 'Sanctuary' : 'Sanctuaries'}
                      </span>
                      <span className="signature-editorial__dot" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        <strong>{chartSignature.cautionCityCount}</strong> Crucible{' '}
                        {chartSignature.cautionCityCount === 1 ? 'Zone' : 'Zones'}
                      </span>
                    </div>
                  </section>
                )}

                {/* If user chose "Test a Past City" intent on Arrival, elevate Past City Proof right here */}
                {initialPastCityPrompt && renderPastCityProofCard()}

                {/* Quiet Clickable Birthplace Strip with Mini ScoreRing */}
                {birthplaceScore && (
                  <button
                    type="button"
                    className="birthplace-strip"
                    onClick={() => onSelectPlaceForDeepRead(birthplaceScore.city)}
                  >
                    <div className="birthplace-strip__left">
                      <div className="birthplace-strip__meta">Your Birthplace</div>
                      <div className="birthplace-strip__city">{birthplaceScore.city.name}</div>
                      <div className="birthplace-strip__line">
                        {birthplaceScore.influences[0]
                          ? `${PLANET_GLYPHS[birthplaceScore.influences[0].planet]} ${formatPlanetName(
                              birthplaceScore.influences[0].planet,
                            )} ${birthplaceScore.influences[0].angle} · ${Math.round(
                              birthplaceScore.influences[0].distanceKm,
                            )} km`
                          : birthplaceScore.closestLine
                            ? `${PLANET_GLYPHS[birthplaceScore.closestLine.planet]} ${formatPlanetName(
                                birthplaceScore.closestLine.planet,
                              )} ${birthplaceScore.closestLine.angle} · ${Math.round(
                                birthplaceScore.closestLine.distanceKm,
                              )} km`
                            : 'Open horizon'}
                      </div>
                    </div>
                    <div className="birthplace-strip__right">
                      <ScoreRing
                        score={
                          focusDim === 'Overall'
                            ? birthplaceScore.overallScore
                            : birthplaceScore.scores[focusDim]
                        }
                        size="sm"
                        tone={birthplaceScore.isCrucible ? 'caution' : 'gold'}
                      />
                      <ChevronRight size={15} className="accent-icon" aria-hidden="true" />
                    </div>
                  </button>
                )}

                {/* #01 Lead Sanctuary (Elevated) + #02–#03 (or #01–#20 when unlocked) */}
                {displayedCities.length === 0 ? (
                  <div className="empty-state">
                    <p>No destinations match this combination of region and lifestyle filters.</p>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => {
                        onChangeContinentFilter('All');
                        onChangeFocusDim('Overall');
                        resetLifestyleFilters();
                      }}
                    >
                      Reset all filters
                    </button>
                  </div>
                ) : (
                  <div className="city-ledger">
                    {displayedCities.map((item, idx) => {
                      const isLead = idx === 0;
                      const isSelected = placeTarget?.city.id === item.city.id;
                      const displayScore =
                        focusDim === 'Overall' ? item.overallScore : item.scores[focusDim];

                      // 100% Card-to-Story Line Honesty: strictly show TRUE tightest dominant influence!
                      const leadInf =
                        item.influences.find((inf) => Math.round(inf.orbWeight * 100) > 0) ??
                        item.influences[0] ??
                        null;

                      const lifestyleMicro = getCityLifestyleTags(item.city).slice(0, 3);

                      return (
                        <button
                          key={item.city.id}
                          type="button"
                          className={`city-entry-btn ${isLead ? 'city-entry-btn--lead' : ''} ${
                            isSelected ? 'city-entry-btn--selected' : ''
                          }`}
                          onClick={() => onSelectPlaceForDeepRead(item.city)}
                        >
                          {isLead && (
                            <div className="city-entry__lead-eyebrow">
                              <span className="mono tabular">#01</span>
                              <span>
                                {focusDim === 'Overall'
                                  ? 'Lead Sanctuary'
                                  : `Top ${focusDim} Match`}
                              </span>
                            </div>
                          )}

                          <div className="city-entry__head">
                            <div className="city-entry__main">
                              <div className="city-entry__rank-row">
                                {!isLead && (
                                  <span className="city-entry__rank mono tabular">
                                    #{String(idx + 1).padStart(2, '0')}
                                  </span>
                                )}
                                <span
                                  className={`city-entry__name ${
                                    isLead ? 'city-entry__name--lead' : ''
                                  }`}
                                >
                                  {item.city.name}
                                </span>
                              </div>
                              <div className="city-entry__sub">
                                <span>{item.city.country}</span>
                                {item.city.vibe && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="city-entry__vibe">{item.city.vibe}</span>
                                  </>
                                )}
                              </div>
                              {lifestyleMicro.length > 0 && (
                                <div className="city-entry__lifestyle">
                                  {lifestyleMicro.join(' · ')}
                                </div>
                              )}
                            </div>

                            <ScoreRing
                              score={displayScore}
                              size={isLead ? 'lg' : 'md'}
                              tone={item.isCrucible ? 'caution' : 'gold'}
                              label={focusDim}
                            />
                          </div>

                          {item.city.tagline && (
                            <p
                              className={`city-entry__poetic ${
                                isLead ? 'city-entry__poetic--lead' : ''
                              }`}
                            >
                              {item.city.tagline}
                            </p>
                          )}

                          {leadInf ? (
                            <div className="city-entry__cue">
                              <span
                                className={`planet-pill ${
                                  item.isCrucible ? 'planet-pill--caution' : ''
                                }`}
                                style={
                                  item.isCrucible
                                    ? undefined
                                    : {
                                        borderColor: `${getPlanetColor(leadInf.planet, theme)}44`,
                                      }
                                }
                              >
                                <span
                                  className="line-dot"
                                  style={{
                                    backgroundColor: getPlanetColor(leadInf.planet, theme),
                                  }}
                                  aria-hidden="true"
                                />
                                <span
                                  className="planet-pill__glyph"
                                  style={{ color: getPlanetColor(leadInf.planet, theme) }}
                                  aria-hidden="true"
                                >
                                  {PLANET_GLYPHS[leadInf.planet]}
                                </span>
                                <span>
                                  {formatPlanetName(leadInf.planet)} {leadInf.angle}
                                </span>
                              </span>
                              <span className="mono tabular city-entry__km">
                                {Math.round(leadInf.distanceKm)} km
                              </span>
                              {item.isCrucible && (
                                <span className="crucible-pill">Crucible</span>
                              )}
                            </div>
                          ) : item.closestLine ? (
                            <div className="city-entry__cue">
                              <span className="planet-pill">
                                <span
                                  className="line-dot"
                                  style={{
                                    backgroundColor: getPlanetColor(
                                      item.closestLine.planet,
                                      theme,
                                    ),
                                  }}
                                  aria-hidden="true"
                                />
                                <span>
                                  Nearest {formatPlanetName(item.closestLine.planet)}{' '}
                                  {item.closestLine.angle}
                                </span>
                              </span>
                              <span className="mono tabular city-entry__km">
                                {Math.round(item.closestLine.distanceKm)} km
                              </span>
                            </div>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Flighty "Chapter 1 Free" Prominent Editorial CTA in Destinies */}
                <button
                  type="button"
                  className="chapter-free-btn"
                  onClick={handleOpenChapterOne}
                >
                  <div className="chapter-free-btn__main">
                    <span className="chapter-free-btn__eyebrow">
                      <FileText size={12} className="accent-icon" aria-hidden="true" />
                      <span>{isUnlocked ? 'Unlocked in this browser' : 'First Chapter Free'}</span>
                    </span>
                    <span className="chapter-free-btn__title">
                      {isUnlocked ? 'Read My Monograph · Print or save PDF' : 'Read Chapter 1 Free — Your #1 City Monograph'}
                    </span>
                    {leadSanctuaryCity && (
                      <span className="chapter-free-btn__sub">
                        Experience {leadSanctuaryCity.name} in full 30-page book typography
                      </span>
                    )}
                  </div>
                  <ChevronRight size={15} className="accent-icon" aria-hidden="true" />
                </button>

                {/* Instant "Aha Moment" — AI Personalized 3-City Relocation Dossier Preview */}
                {onOpenAiDossier && displayedCities.length > 0 && (
                  <section
                    className="ai-dossier-studio-card no-print"
                    aria-label="Personalized 3-city relocation dossier preview"
                  >
                    <div className="ai-dossier-studio-card__head">
                      <span className="ai-dossier-studio-card__kicker">
                        <Compass size={13} aria-hidden="true" />
                        <span>3-City Relocation Dossier</span>
                      </span>
                      <span className="ai-dossier-studio-card__badge">Free preview · Zero PII</span>
                    </div>
                    <h3 className="ai-dossier-studio-card__title">
                      Read how your top three cities fit together
                    </h3>
                    <p className="ai-dossier-studio-card__copy">
                      Synthesize Career, Love, and Wealth narratives, warning-line boundaries, and
                      a 12-month relocation timing window in a print-ready editorial layout.
                    </p>
                    <div className="ai-dossier-studio-card__cities">
                      {displayedCities.slice(0, 3).map((item, idx) => (
                        <span key={item.city.id} className="ai-dossier-studio-card__city-chip">
                          #0{idx + 1} {item.city.name}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="btn btn--brass btn--full"
                      onClick={onOpenAiDossier}
                    >
                      <FileText size={13} aria-hidden="true" />
                      <span>Preview 3-City Editorial Dossier</span>
                    </button>
                    <div className="ai-dossier-studio-card__meta">
                      <span>Includes warning lines &amp; 12-month cadence</span>
                      <span>Print / PDF ready</span>
                    </div>
                  </section>
                )}

                {/* Guided Past City Proof Card (Right beneath Top 3 Sanctuaries in normal Destinies flow) */}
                {!initialPastCityPrompt && renderPastCityProofCard()}

                {/* Two Clear Next Steps After Top 3 Sanctuaries: Free Digest vs. 20-City Monograph Preview */}
                <div
                  className="no-print"
                  aria-label="Choose your next step after top three cities"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '6px 12px',
                    fontSize: '12px',
                    color: 'var(--ink-muted)',
                    padding: '2px 2px 0',
                  }}
                >
                  <span>Email your free 3-city digest below</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="inline-action"
                      onClick={handleOpenChapterOne}
                    >
                      Read Chapter 1
                    </button>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      className="inline-action"
                      onClick={onOpenUnlock}
                    >
                      20-city Monograph preview
                    </button>
                  </span>
                </div>

                {/* Compliant First-Party Email Summary Capture (Non-PII highlights only) */}
                <EmailSummaryCard
                  focusDim={focusDim}
                  chartSignature={chartSignature}
                  topCities={filteredRankedCities}
                  visiblePlanets={visiblePlanets}
                  visibleAngles={visibleAngles}
                />

                {/* Tantalizing Frosted #04–#10 Power City Teasers */}
                {!isUnlocked && lockedTeasers.length > 0 && (
                  <section className="teaser-section" aria-label="Locked power city teasers">
                    <div className="section-ledger-head">
                      <h3 className="section-ledger-head__title">Hidden Power Cities · #04–#10</h3>
                      <span className="section-ledger-head__meta">Click any row to unlock</span>
                    </div>

                    <div className="teaser-stack">
                      {lockedTeasers.map(({ item, rank, teaser, silhouette }) => {
                        const displayScore =
                          focusDim === 'Overall' ? item.overallScore : item.scores[focusDim];
                        return (
                          <button
                            key={item.city.id}
                            type="button"
                            className="teaser-card"
                            onClick={onOpenUnlock}
                          >
                            <div className="teaser-card__top">
                              <div className="teaser-card__identity">
                                <div className="teaser-card__name-row">
                                  <span className="city-entry__rank mono tabular">
                                    #{String(rank).padStart(2, '0')}
                                  </span>
                                  <span
                                    className="teaser-card__blurred-name"
                                    aria-hidden="true"
                                  >
                                    {silhouette}
                                  </span>
                                  <span className="sr-only">
                                    Locked rank {rank} destination in {teaser.regionLabel}
                                  </span>
                                  <span className="teaser-card__lock" aria-hidden="true">
                                    <Lock size={11} />
                                  </span>
                                </div>
                                <div className="teaser-card__region">
                                  <span>{teaser.regionLabel}</span>
                                  <span className="teaser-card__reveal-cue">Reveal in Dossier</span>
                                </div>
                              </div>

                              <ScoreRing score={displayScore} size="sm" />
                            </div>

                            {teaser.planetBadges.length > 0 && (
                              <div className="teaser-card__badges">
                                {teaser.planetBadges.slice(0, 3).map((b) => {
                                  const color = getPlanetColor(b.planet, theme);
                                  return (
                                    <span
                                      key={`${b.planet}-${b.angle}`}
                                      className="planet-pill planet-pill--glow"
                                      style={{ borderColor: `${color}48` }}
                                    >
                                      <span
                                        className="planet-pill__glyph"
                                        style={{ color }}
                                        aria-hidden="true"
                                      >
                                        {PLANET_GLYPHS[b.planet]}
                                      </span>
                                      <span>
                                        {formatPlanetName(b.planet)} {b.angle}
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}

                            <p className="teaser-card__hook">{teaser.hook}</p>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Shadow & Caution Zones (1 Free + 2 Locked) */}
                {freeCaution && (
                  <section className="caution-section" aria-label="Shadow and caution zones">
                    <div className="section-ledger-head">
                      <h3 className="section-ledger-head__title">Shadow &amp; Crucible Zones</h3>
                      <span className="section-ledger-head__meta">Saturn · Pluto · Mars</span>
                    </div>

                    {/* Free Revealed Caution City */}
                    <button
                      type="button"
                      className="caution-card caution-card--revealed"
                      onClick={() => onSelectPlaceForDeepRead(freeCaution.city)}
                    >
                      <div className="caution-card__top">
                        <div className="caution-card__main">
                          <div className="caution-card__name-row">
                            <AlertTriangle
                              size={13}
                              className="caution-card__icon"
                              aria-hidden="true"
                            />
                            <span className="caution-card__name">{freeCaution.city.name}</span>
                            <span className="caution-card__country">
                              {freeCaution.city.country}
                            </span>
                          </div>
                          <div className="caution-card__headline">{freeCaution.headline}</div>
                        </div>
                        <ScoreRing
                          score={freeCaution.frictionScore}
                          size="sm"
                          tone="caution"
                          label="Intensity"
                        />
                      </div>

                      <div className="caution-card__badge-row">
                        <span className="planet-pill planet-pill--caution">
                          <span aria-hidden="true">
                            {PLANET_GLYPHS[freeCaution.dominantLine.planet]}
                          </span>
                          <span>
                            {formatPlanetName(freeCaution.dominantLine.planet)}{' '}
                            {freeCaution.dominantLine.angle} ·{' '}
                            <span className="mono tabular">
                              {Math.round(freeCaution.dominantLine.distanceKm)} km
                            </span>
                          </span>
                        </span>
                      </div>

                      <p className="caution-card__note">{freeCaution.cautionNote}</p>
                    </button>

                    {/* 2 Locked Caution Cities (or revealed if unlocked) */}
                    {lockedCautions.length > 0 && (
                      <div className="caution-locked-stack">
                        {lockedCautions.map((item, idx) =>
                          isUnlocked ? (
                            <button
                              key={item.city.id}
                              type="button"
                              className="caution-card caution-card--revealed"
                              onClick={() => onSelectPlaceForDeepRead(item.city)}
                            >
                              <div className="caution-card__top">
                                <div className="caution-card__main">
                                  <div className="caution-card__name-row">
                                    <AlertTriangle
                                      size={13}
                                      className="caution-card__icon"
                                      aria-hidden="true"
                                    />
                                    <span className="caution-card__name">{item.city.name}</span>
                                    <span className="caution-card__country">
                                      {item.city.country}
                                    </span>
                                  </div>
                                  <div className="caution-card__headline">{item.headline}</div>
                                </div>
                                <ScoreRing
                                  score={item.frictionScore}
                                  size="sm"
                                  tone="caution"
                                  label="Intensity"
                                />
                              </div>
                              <p className="caution-card__note">{item.cautionNote}</p>
                            </button>
                          ) : (
                            <button
                              key={item.city.id}
                              type="button"
                              className="caution-card caution-card--locked"
                              onClick={onOpenUnlock}
                            >
                              <div className="caution-card__top">
                                <div className="caution-card__main">
                                  <div className="caution-card__name-row">
                                    <span
                                      className="teaser-card__blurred-name"
                                      aria-hidden="true"
                                    >
                                      {BLUR_SILHOUETTES[(idx + 7) % BLUR_SILHOUETTES.length]}
                                    </span>
                                    <span className="sr-only">
                                      Locked caution city in {item.city.continent || 'your chart'}
                                    </span>
                                    <span className="teaser-card__lock" aria-hidden="true">
                                      <Lock size={11} />
                                    </span>
                                    <span className="caution-card__country">
                                      {item.city.continent || 'Global zone'}
                                    </span>
                                  </div>
                                  <div className="caution-card__headline">{item.headline}</div>
                                </div>
                                <ScoreRing
                                  score={item.frictionScore}
                                  size="sm"
                                  tone="caution"
                                  label="Intensity"
                                />
                              </div>

                              <div className="caution-card__badge-row">
                                <span className="planet-pill planet-pill--caution">
                                  <span aria-hidden="true">
                                    {PLANET_GLYPHS[item.dominantLine.planet]}
                                  </span>
                                  <span>
                                    {formatPlanetName(item.dominantLine.planet)}{' '}
                                    {item.dominantLine.angle} ·{' '}
                                    <span className="mono tabular">
                                      {Math.round(item.dominantLine.distanceKm)} km
                                    </span>
                                  </span>
                                </span>
                              </div>
                            </button>
                          ),
                        )}

                        {!isUnlocked && (
                          <p className="caution-locked-prompt">
                            Where Saturn &amp; Pluto demand twice the effort for half the ease —
                            unlock your full avoidance map.
                          </p>
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* Tactile Personalized Monograph Showcase Card */}
                {!isUnlocked && lockedPreviewCities.length > 0 && (
                  <section
                    className="monograph-folio-card"
                    aria-label="Personalized 30-page monograph dossier"
                  >
                    <div
                      className="monograph-mini-book"
                      onClick={onOpenUnlock}
                      role="presentation"
                    >
                      <div className="monograph-mini-book__frame">
                        <div className="monograph-mini-book__head">
                          <span className="monograph-mini-book__tag">
                            <FileText size={11} aria-hidden="true" />
                            <span>30-Page Illustrated Monograph</span>
                          </span>
                          <ScoreRing score={leadScore} size="sm" />
                        </div>
                        <div className="monograph-mini-book__owner">{primaryLabel}</div>
                        <div className="monograph-mini-book__sub">
                          {chartSignature
                            ? `${chartSignature.powerCityCount} power sanctuaries · ${chartSignature.cautionCityCount} crucible zones · ${chartSignature.primaryCorridor}`
                            : 'Complete #01–#20 ranked destinations & avoidance map'}
                        </div>
                        {leadTiming && (
                          <div className="monograph-mini-book__timing">
                            <CalendarClock size={11} aria-hidden="true" />
                            <span>
                              {leadTiming.quarter}: {PLANET_GLYPHS[leadTiming.planet]}{' '}
                              {formatPlanetName(leadTiming.planet)} in {leadTiming.cityName}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="monograph-folio-card__copy">
                      Reveal ranks #04–#20, your complete Crucible avoidance map, and real
                      2026–2027 personal timing windows for {personalTier.priceDisplay} one-time.
                    </p>

                    <div className="dossier-gate__actions">
                      <button
                        type="button"
                        className="btn btn--brass btn--full"
                        onClick={onOpenUnlock}
                      >
                        <Lock size={13} aria-hidden="true" />
                        <span>Commission Your Monograph ({personalTier.priceDisplay})</span>
                      </button>
                      <div className="monograph-folio-card__foot">
                        <button
                          type="button"
                          className="inline-action"
                          onClick={handleOpenChapterOne}
                        >
                          <FileText size={12} aria-hidden="true" />
                          <span>Read Chapter 1 Free</span>
                        </button>
                        <span className="monograph-folio-card__guarantee">
                          One-time · 14-day refund
                        </span>
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* =================================================================
                TAB 2: MY LIFE MAP
               ================================================================= */}
            {!detailView && activeTab === 'lifemap' && (
              <div className="dossier-view">
                <div>
                  <div className="lifemap-intro__head">
                    <h2 className="dossier-subhead">My Life Map</h2>
                    {lifeMapEntries.length >= 2 && (
                      <button
                        type="button"
                        className="btn btn--sm"
                        onClick={onFrameLifeMapOnGlobe}
                      >
                        <Globe size={12} aria-hidden="true" />
                        <span>Frame Arcs</span>
                      </button>
                    )}
                  </div>
                  <p className="dossier-lead">
                    Your past already proves the map. Log cities you know in your bones, then trace
                    where your next chapter opens. Saved locally in your browser.
                  </p>
                </div>

                <div className="lifemap-stats">
                  <div className="lifemap-stat">
                    <span className="lifemap-stat__num tabular">{lifeMapStats.lived}</span>
                    <span className="lifemap-stat__label">Lived</span>
                  </div>
                  <div className="lifemap-stat">
                    <span className="lifemap-stat__num tabular">{lifeMapStats.visited}</span>
                    <span className="lifemap-stat__label">Visited</span>
                  </div>
                  <div className="lifemap-stat">
                    <span className="lifemap-stat__num tabular">{lifeMapStats.dream}</span>
                    <span className="lifemap-stat__label">Dream</span>
                  </div>
                  <div className="lifemap-stat">
                    <span className="lifemap-stat__num mono tabular">
                      {lifeMapStats.totalKm.toLocaleString()}
                    </span>
                    <span className="lifemap-stat__label">Arc km</span>
                  </div>
                </div>

                <form className="lifemap-form" onSubmit={handleAddLifeMapStop}>
                  <div className="field">
                    <label className="field__label" htmlFor="lifemap-city-filter">
                      Add a city to your journey
                    </label>
                    <input
                      id="lifemap-city-filter"
                      type="text"
                      className="obs-input obs-input--sm"
                      placeholder="Filter destination (e.g. Lisbon, Kyoto)…"
                      value={lmQuery}
                      onChange={(e) => setLmQuery(e.target.value)}
                    />
                    <select
                      className="obs-select"
                      aria-label="Choose city to log"
                      value={lmSelectedCityId || lmCityOptions[0]?.id || ''}
                      onChange={(e) => setLmSelectedCityId(e.target.value)}
                    >
                      {lmCityOptions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}, {c.country}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lifemap-kind-row" role="group" aria-label="Chapter status">
                    {(['lived', 'visited', 'dream'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={`chip-btn ${lmKind === k ? 'chip-btn--active' : ''}`}
                        aria-pressed={lmKind === k}
                        onClick={() => setLmKind(k)}
                      >
                        {k === 'lived' ? 'Lived' : k === 'visited' ? 'Visited' : 'Dream'}
                      </button>
                    ))}
                  </div>

                  <div className="field">
                    <label className="field__label" htmlFor="lifemap-note">
                      Chapter note (optional)
                    </label>
                    <input
                      id="lifemap-note"
                      type="text"
                      className="obs-input"
                      placeholder="e.g. 2021–2023 · Built my first studio"
                      value={lmNote}
                      onChange={(e) => setLmNote(e.target.value)}
                    />
                  </div>

                  <div className="lifemap-form__actions">
                    <button type="submit" className="btn btn--brass btn--sm">
                      <Plus size={13} aria-hidden="true" />
                      <span>Add to Life Map</span>
                    </button>
                    {birthplaceCity &&
                      !lifeMapEntries.some((e) => e.cityId === birthplaceCity.id) && (
                        <button
                          type="button"
                          className="btn btn--sm"
                          onClick={() =>
                            onUpsertLifeMap(birthplaceCity, 'lived', 'Birthplace origin')
                          }
                        >
                          <MapPin size={12} aria-hidden="true" />
                          <span>Add Birthplace</span>
                        </button>
                      )}
                  </div>
                </form>

                {lifeMapEntries.length === 0 ? (
                  <div className="empty-state">
                    <p>
                      Add your birthplace and one city you know in your bones. Watch the arc connect
                      your chapters—and read why each place brought out a different version of you.
                    </p>
                  </div>
                ) : (
                  <div className="lifemap-list">
                    {lifeMapEntries.map((entry) => {
                      const score = lifeMapScoresById.get(entry.id);
                      const topInf =
                        score?.influences.find((i) => Math.round(i.orbWeight * 100) > 0) ?? null;
                      return (
                        <div key={entry.id} className="lifemap-item">
                          <div className="lifemap-item__head">
                            <button
                              type="button"
                              className="lifemap-item__title"
                              onClick={() =>
                                onSelectPlaceForDeepRead({
                                  id: entry.cityId,
                                  name: entry.name,
                                  country: entry.country,
                                  lat: entry.lat,
                                  lon: entry.lon,
                                })
                              }
                            >
                              <span className={`kind-badge kind-badge--${entry.kind}`}>
                                {entry.kind}
                              </span>
                              <span className="lifemap-item__name">{entry.name}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--xs"
                              aria-label={`Remove ${entry.name} from Life Map`}
                              onClick={() => onRemoveLifeMap(entry.id)}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>

                          {entry.note && <p className="lifemap-item__note">{entry.note}</p>}

                          <div className="lifemap-item__proof">
                            {topInf ? (
                              <span className="mono tabular">
                                {formatPlanetName(topInf.planet)} {topInf.angle} ·{' '}
                                {Math.round(topInf.distanceKm)} km
                              </span>
                            ) : score?.closestLine ? (
                              <span className="mono tabular">
                                Nearest {formatPlanetName(score.closestLine.planet)}{' '}
                                {score.closestLine.angle} ·{' '}
                                {Math.round(score.closestLine.distanceKm)} km
                              </span>
                            ) : null}
                            <button
                              type="button"
                              className="inline-action"
                              onClick={() =>
                                onFlyToCity({
                                  id: entry.cityId,
                                  name: entry.name,
                                  country: entry.country,
                                  lat: entry.lat,
                                  lon: entry.lon,
                                })
                              }
                            >
                              Center
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* =================================================================
                TAB 3: COMPARE (Identical 42px Dropdowns + Radial Rings + Constellation Radar)
               ================================================================= */}
            {!detailView && activeTab === 'compare' && (
              <div className="dossier-view">
                <h2 className="print-only">{compareCityA.name} vs. {compareCityB.name}</h2>
                <div className="compare-pickers">
                  <div className="field">
                    <label className="field__label" htmlFor="compare-a">
                      City A
                    </label>
                    <select
                      id="compare-a"
                      className="obs-select compare-select"
                      value={compareCityA.id}
                      onChange={(e) => {
                        const hit = allCities.find((c) => c.id === e.target.value);
                        if (hit) onChangeCompareA(hit);
                      }}
                    >
                      {compareDropdownCities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}, {c.country}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    className="btn compare-swap-btn"
                    onClick={onSwapCompare}
                    aria-label="Swap City A and City B"
                    title="Swap cities"
                  >
                    <ArrowLeftRight size={13} aria-hidden="true" />
                  </button>

                  <div className="field">
                    <label className="field__label" htmlFor="compare-b">
                      City B
                    </label>
                    <select
                      id="compare-b"
                      className="obs-select compare-select"
                      value={compareCityB.id}
                      onChange={(e) => {
                        const hit = allCities.find((c) => c.id === e.target.value);
                        if (hit) onChangeCompareB(hit);
                      }}
                    >
                      {compareDropdownCities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}, {c.country}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="compare-frame-row">
                  <span className="mono tabular compare-dist">
                    Flight arc:{' '}
                    {Math.round(
                      haversineKm(
                        compareCityA.lat,
                        compareCityA.lon,
                        compareCityB.lat,
                        compareCityB.lon,
                      ),
                    ).toLocaleString()}{' '}
                    km
                  </span>
                  <button type="button" className="btn btn--sm" onClick={onFrameCompareOnMap}>
                    <Globe size={12} aria-hidden="true" />
                    <span>Frame Arc</span>
                  </button>
                </div>

                <PrintReadingButton />
                <ConstellationRadar
                  cityAName={compareCityA.name}
                  cityBName={compareCityB.name}
                  scoresA={comparison.cityA.scores}
                  scoresB={comparison.cityB.scores}
                />

                <p className="compare-summary">{formatCompareSummary(comparison.summary)}</p>

                <div className="compare-totals">
                  <div className="compare-total">
                    <ScoreRing score={comparison.cityA.overallScore} size="md" tone="gold" />
                    <div className="compare-total__info">
                      <div className="compare-total__name">{compareCityA.name}</div>
                      {compareRelocated && (
                        <div className="compare-total__reloc mono">
                          ASC {compareRelocated.a.ascSign.slice(0, 3)} · MC{' '}
                          {compareRelocated.a.mcSign.slice(0, 3)}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="compare-total compare-total--b">
                    <ScoreRing score={comparison.cityB.overallScore} size="md" tone="accentB" />
                    <div className="compare-total__info">
                      <div className="compare-total__name">{compareCityB.name}</div>
                      {compareRelocated && (
                        <div className="compare-total__reloc mono">
                          ASC {compareRelocated.b.ascSign.slice(0, 3)} · MC{' '}
                          {compareRelocated.b.mcSign.slice(0, 3)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="compare-dims">
                  {comparison.dimensionDiffs.map((diff) => (
                    <div key={diff.dimension} className="compare-dim-row">
                      <div className="compare-dim-row__head">
                        <span className="compare-dim-row__name">{diff.dimension}</span>
                        <span className="compare-dim-row__delta mono tabular">
                          {diff.winner === 'tie'
                            ? 'Even'
                            : diff.winner === 'A'
                              ? `${compareCityA.name} +${Math.abs(diff.delta)}`
                              : `${compareCityB.name} +${Math.abs(diff.delta)}`}
                        </span>
                      </div>
                      <div className="compare-bars mono tabular">
                        <span>{diff.scoreA}</span>
                        <div className="compare-bar-track compare-bar-track--left">
                          <div
                            className="compare-bar-fill--a"
                            style={{ width: `${diff.scoreA}%` }}
                          />
                        </div>
                        <div className="compare-bar-track">
                          <div
                            className="compare-bar-fill--b"
                            style={{ width: `${diff.scoreB}%` }}
                          />
                        </div>
                        <span>{diff.scoreB}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* =================================================================
                TAB 4: TOGETHER (2-4 Travelers + Full 20-City Unlock + 6-Person Trip Planner)
               ================================================================= */}
            {!detailView && activeTab === 'together' && (
              <div className="dossier-view">
                <div>
                  <h2 className="dossier-subhead">Couples &amp; Group Trips</h2>
                  <p className="dossier-lead">
                    Overlay birth charts to uncover shared destinations where everyone’s horizons
                    harmonize.
                  </p>
                </div>

                {importedSyncNotice && (
                  <div className="sync-banner" role="status">
                    <Sparkles size={14} className="accent-icon" aria-hidden="true" />
                    <span>{importedSyncNotice}</span>
                  </div>
                )}

                <div className="together-toolbar">
                  <button
                    type="button"
                    className={`chip-btn ${showTogetherLines ? 'chip-btn--active' : ''}`}
                    aria-pressed={showTogetherLines}
                    onClick={onToggleTogetherLines}
                  >
                    <Users size={12} aria-hidden="true" />
                    <span>{showTogetherLines ? 'Lines on Earth' : 'Overlay on Earth'}</span>
                  </button>

                  <div className="together-toolbar__right">
                    {companions.length < 3 && (
                      <button type="button" className="btn btn--sm" onClick={onAddCompanion}>
                        <UserPlus size={12} aria-hidden="true" />
                        <span>Add ({companions.length + 1}/4)</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn--brass btn--sm"
                      onClick={() => (onOpenGroupTrip ? onOpenGroupTrip() : onAddCompanion())}
                    >
                      <Globe size={12} aria-hidden="true" />
                      <span>6-Person Trip</span>
                    </button>
                  </div>
                </div>

                <div className="traveler-list">
                  <div className="traveler-row traveler-row--primary">
                    <span className="traveler-row__dot traveler-row__dot--primary" />
                    <div className="traveler-row__info">
                      <span className="traveler-row__name">{primaryLabel}</span>
                      <span className="traveler-row__meta">Primary chart</span>
                    </div>
                  </div>

                  {companions.map((comp, idx) => {
                    const expanded = expandedCompanionId === comp.id;
                    const placeVal: SelectedBirthplace = {
                      name: comp.birthInput.city || 'London',
                      country: comp.birthInput.country || 'United Kingdom',
                      lat: comp.birthInput.lat ?? 51.5074,
                      lon: comp.birthInput.lon ?? -0.1278,
                      tz: comp.birthInput.tz,
                    };
                    return (
                      <div key={comp.id} className="traveler-editor">
                        <div className="traveler-row">
                          <button
                            type="button"
                            className="traveler-row__toggle"
                            onClick={() => setExpandedCompanionId(expanded ? null : comp.id)}
                            aria-expanded={expanded}
                          >
                            <span
                              className={`traveler-row__dot traveler-row__dot--c${idx + 1}`}
                            />
                            <div className="traveler-row__info">
                              <span className="traveler-row__name">{comp.label}</span>
                              <span className="traveler-row__meta mono tabular">
                                {comp.birthInput.birthDate} · {comp.birthInput.city || 'Custom'}
                              </span>
                            </div>
                          </button>
                          <div className="traveler-row__actions">
                            <button
                              type="button"
                              className="inline-action"
                              onClick={() => setExpandedCompanionId(expanded ? null : comp.id)}
                            >
                              {expanded ? 'Done' : 'Edit'}
                            </button>
                            {companions.length > 1 && (
                              <button
                                type="button"
                                className="btn btn--ghost btn--xs"
                                aria-label={`Remove ${comp.label}`}
                                onClick={() => onRemoveCompanion(comp.id)}
                              >
                                <Trash2 size={12} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {expanded && (
                          <div className="traveler-form">
                            <div className="field">
                              <label className="field__label" htmlFor={`comp-name-${comp.id}`}>
                                Display label
                              </label>
                              <input
                                id={`comp-name-${comp.id}`}
                                type="text"
                                className="obs-input"
                                value={comp.label}
                                onChange={(e) =>
                                  onUpdateCompanion(comp.id, { label: e.target.value })
                                }
                              />
                            </div>
                            <div className="field-row">
                              <div className="field">
                                <label className="field__label" htmlFor={`comp-date-${comp.id}`}>
                                  Birth date
                                </label>
                                <input
                                  id={`comp-date-${comp.id}`}
                                  type="date"
                                  className="obs-input mono tabular"
                                  value={comp.birthInput.birthDate}
                                  onChange={(e) =>
                                    onUpdateCompanion(comp.id, {
                                      birthInput: {
                                        ...comp.birthInput,
                                        birthDate: e.target.value,
                                      },
                                    })
                                  }
                                />
                              </div>
                              <div className="field">
                                <label className="field__label" htmlFor={`comp-time-${comp.id}`}>
                                  Birth time
                                </label>
                                <input
                                  id={`comp-time-${comp.id}`}
                                  type="time"
                                  className="obs-input mono tabular"
                                  value={comp.birthInput.birthTime}
                                  onChange={(e) =>
                                    onUpdateCompanion(comp.id, {
                                      birthInput: {
                                        ...comp.birthInput,
                                        birthTime: e.target.value,
                                      },
                                    })
                                  }
                                />
                              </div>
                            </div>

                            <BirthplaceSearch
                              idPrefix={`comp-${comp.id}`}
                              label="Birthplace"
                              value={placeVal}
                              compact
                              showCoordsMeta={false}
                              onSelect={(place) =>
                                onUpdateCompanion(comp.id, {
                                  birthInput: {
                                    ...comp.birthInput,
                                    city: place.name,
                                    country: place.country,
                                    lat: place.lat,
                                    lon: place.lon,
                                    tz: place.tz,
                                  },
                                })
                              }
                            />

                            <div className="traveler-quick-presets">
                              <span>Fill sample:</span>
                              {CELEBRITY_PRESETS.slice(1).map((preset) => (
                                <button
                                  key={preset.id}
                                  type="button"
                                  className="inline-action"
                                  onClick={() =>
                                    onUpdateCompanion(comp.id, {
                                      label: preset.name,
                                      birthInput: {
                                        birthDate: preset.birthDate,
                                        birthTime: preset.birthTime,
                                        tz: preset.tz,
                                        lat: preset.lat,
                                        lon: preset.lon,
                                        city: preset.city,
                                        country: preset.country,
                                      },
                                    })
                                  }
                                >
                                  {preset.id === 'princess-diana'
                                    ? 'Diana'
                                    : preset.name.split(' ')[0]}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="sync-box">
                  <div className="sync-box__head">
                    <Link2 size={13} className="accent-icon" aria-hidden="true" />
                    <span>Privacy-first #sync invite link</span>
                  </div>
                  <p className="sync-box__copy">
                    Encodes charts solely inside your browser URL fragment (
                    <span className="mono">#sync=</span>). Never uploaded to any server.
                  </p>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={initialsOnly}
                      onChange={(e) => setInitialsOnly(e.target.checked)}
                    />
                    <span>Use initials only in shared link</span>
                  </label>
                  <button
                    type="button"
                    className="btn btn--brass btn--sm btn--full"
                    onClick={handleCopySyncLink}
                  >
                    {copiedSync ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        <span>Invite link copied to clipboard</span>
                      </>
                    ) : (
                      <>
                        <Copy size={13} aria-hidden="true" />
                        <span>Copy #sync invite link</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Full 20-city unlock when unlocked (5 free preview when locked) */}
                <section className="place-section">
                  <div className="place-section__head">
                    <h3 className="place-section__title">Shared sweet spots</h3>
                    <span className="section-ledger-head__meta mono tabular">
                      {isUnlocked ? 'Top 20 unlocked' : 'Top 5 of 20'}
                    </span>
                  </div>

                  {companions.length === 1 ? (
                    <div className="city-ledger">
                      {rankedCoupleCities.slice(0, isUnlocked ? 20 : 5).map((item, idx) => (
                        <button
                          key={item.city.id}
                          type="button"
                          className="city-entry-btn"
                          onClick={() => onSelectPlaceForDeepRead(item.city)}
                        >
                          <div className="city-entry__head">
                            <div>
                              <div className="city-entry__rank-row">
                                <span className="city-entry__rank mono tabular">
                                  #{String(idx + 1).padStart(2, '0')}
                                </span>
                                <span className="city-entry__name">{item.city.name}</span>
                              </div>
                              <div className="city-entry__sub">{item.city.country}</div>
                            </div>
                            <ScoreRing
                              score={item.coupleScore}
                              size="sm"
                              label={`Bal ${item.balanceScore}`}
                            />
                          </div>

                          <div className="couple-split mono tabular">
                            <span>
                              A: <strong>{item.scoreA.overallScore}</strong> · B:{' '}
                              <strong>{item.scoreB.overallScore}</strong>
                            </span>
                            {item.echoPlanets.length > 0 && (
                              <span className="couple-split__echo">
                                Echo:{' '}
                                {item.echoPlanets
                                  .slice(0, 2)
                                  .map((p) => formatPlanetName(p))
                                  .join(', ')}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="city-ledger">
                      {rankedGroupCities.slice(0, isUnlocked ? 20 : 5).map((item, idx) => (
                        <button
                          key={item.city.id}
                          type="button"
                          className="city-entry-btn"
                          onClick={() => onSelectPlaceForDeepRead(item.city)}
                        >
                          <div className="city-entry__head">
                            <div>
                              <div className="city-entry__rank-row">
                                <span className="city-entry__rank mono tabular">
                                  #{String(idx + 1).padStart(2, '0')}
                                </span>
                                <span className="city-entry__name">{item.city.name}</span>
                              </div>
                              <div className="city-entry__sub">{item.city.country}</div>
                            </div>
                            <ScoreRing
                              score={item.groupScore}
                              size="sm"
                              label={`Bal ${item.balanceScore}`}
                            />
                          </div>

                          <div className="couple-split couple-split--wrap mono tabular">
                            {item.travelerScores.map((t) => (
                              <span key={t.id}>
                                {t.label.slice(0, 8)}: <strong>{t.overall}</strong>
                              </span>
                            ))}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {!isUnlocked && (
                    <div className="together-unlock-foot">
                      <button
                        type="button"
                        className="btn btn--brass btn--sm btn--full"
                        onClick={onOpenUnlock}
                      >
                        <Lock size={12} aria-hidden="true" />
                        <span>Unlock All 20 Shared Destinations</span>
                      </button>
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
});
