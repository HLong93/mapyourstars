import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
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
  Sparkles,
  Ticket,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  Angle,
  BirthInput,
  CityComparisonResult,
  CityLocation,
  CityScoreResult,
  CoupleCityScoreResult,
  Dimension,
  ParanCrossing,
  Planet,
  PlanetaryLine,
  RelocatedChartResult,
  TransitActivation,
} from '../engine/types';
import {
  DIMENSIONS,
  computeRelocatedChart,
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
  getCityAnswerSummary,
  getLineInterpretation,
  getParanNarrative,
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
import type { StudioTheme } from './TopBar';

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

interface PlaceDossierProps {
  open: boolean;
  onToggleOpen: () => void;
  theme: StudioTheme;
  activeTab: DossierTab;
  onChangeTab: (tab: DossierTab) => void;
  detailView: FolioDetail | null;
  onCloseDetail: () => void;

  // Destinies filters & list
  continentFilter: ContinentFilter;
  onChangeContinentFilter: (c: ContinentFilter) => void;
  focusDim: FocusDimension;
  onChangeFocusDim: (d: FocusDimension) => void;
  birthplaceScore: CityScoreResult | null;
  rankedCities: CityScoreResult[];
  allCities: CityLocation[];

  // Active Place & Line readings
  activePlaceScore: CityScoreResult | null;
  effectiveUtcDate: Date;
  primaryLines: PlanetaryLine[];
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

const TABS: { id: DossierTab; label: string }[] = [
  { id: 'destinies', label: 'Destinies' },
  { id: 'lifemap', label: 'Life Map' },
  { id: 'compare', label: 'Compare' },
  { id: 'together', label: 'Together' },
];

function getPlanetColor(planet: Planet, theme: StudioTheme): string {
  return theme === 'parchment'
    ? PARCHMENT_PLANET_COLORS[planet]
    : PLANET_COLORS[planet].color;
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

export function PlaceDossier({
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
  birthplaceScore,
  rankedCities,
  allCities,
  activePlaceScore,
  effectiveUtcDate,
  primaryLines,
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
}: PlaceDossierProps) {
  // Local state for Life Map quick-add
  const [lmQuery, setLmQuery] = useState('');
  const [lmSelectedCityId, setLmSelectedCityId] = useState<string>('');
  const [lmKind, setLmKind] = useState<'lived' | 'visited' | 'dream'>('lived');
  const [lmNote, setLmNote] = useState('');

  // Local state for Together privacy invite copy
  const [initialsOnly, setInitialsOnly] = useState(true);
  const [copiedSync, setCopiedSync] = useState(false);
  const [expandedCompanionId, setExpandedCompanionId] = useState<string | null>(null);

  const visibleCount = isUnlocked ? 20 : 3;
  const displayedCities = rankedCities.slice(0, visibleCount);
  const lockedPreviewCities = rankedCities.slice(3, 6);

  const pricing = useMemo(() => {
    const cfg = getCheckoutConfig();
    return getPricingTiers(cfg.priceVariant);
  }, []);
  const personalTier = pricing[0];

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
  const placeTarget = activePlaceScore ?? rankedCities[0] ?? null;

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

  const placeParans: ParanCrossing[] = useMemo(() => {
    if (!placeTarget || detailView?.kind !== 'place') return [];
    return findParansForLatitude(placeTarget.city.lat, parans, 1.5).slice(0, 4);
  }, [placeTarget, parans, detailView]);

  const placeTransits: TransitActivation[] = useMemo(() => {
    if (!placeTarget || detailView?.kind !== 'place') return [];
    return scoreCityTransits(
      transitLines,
      placeTarget.city.lat,
      placeTarget.city.lon,
    ).slice(0, 4);
  }, [placeTarget, transitLines, detailView]);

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

    // Find up to 3 curated cities closest to this line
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

  const activeTabLabel = TABS.find((t) => t.id === activeTab)?.label ?? 'Destinies';
  const backButtonLabel =
    detailView?.kind === 'line' && detailView.returnToPlace && placeTarget
      ? `Back to ${placeTarget.city.name}`
      : `Back to ${activeTabLabel}`;

  const mobilePeekLabel =
    detailView?.kind === 'line' && inspectedLineData
      ? `${inspectedLineData.planet} ${inspectedLineData.angle}`
      : placeTarget
        ? `${placeTarget.city.name} · ${placeTarget.overallScore}`
        : 'Open Atlas Folio';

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

          <div className="dossier-body folio-scroll">
            {/* =================================================================
                UNIFIED DETAIL SURFACE A: PLACE STORY
               ================================================================= */}
            {detailView?.kind === 'place' && placeTarget && placeAnswer && (
              <div className="dossier-view">
                <header className="place-hero">
                  <div className="place-hero__top">
                    <div>
                      <h2 className="place-hero__name">{placeTarget.city.name}</h2>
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
                    </div>
                    <div className="place-hero__score">
                      <span className="place-hero__num tabular">
                        {placeTarget.overallScore}
                      </span>
                      <span className="place-hero__label">Resonance</span>
                    </div>
                  </div>

                  {/* Secondary Actions Live Cleanly Here — Never Crammed on List Rows */}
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

                {/* Plain-English Verdict */}
                <section className="place-section place-verdict">
                  <div className="place-verdict__tag">{placeAnswer.vibeTag}</div>
                  <p className="place-verdict__text">{placeAnswer.verdict}</p>
                  <p className="place-verdict__watch">
                    <strong>Ground note:</strong> {placeAnswer.watchOut}
                  </p>
                </section>

                {/* Active Planetary Lines (strictly filtered so 0% NEVER renders) */}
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
                                  {inf.planet} {inf.angle}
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
                      Quiet sky: no planetary line runs within active orb here. Nearest meridian or
                      horizon curve is{' '}
                      <button
                        type="button"
                        className="inline-action"
                        onClick={() => onInspectLineFromPlace(placeTarget.closestLine!.lineId)}
                      >
                        {placeTarget.closestLine.planet} {placeTarget.closestLine.angle}
                      </button>{' '}
                      at{' '}
                      <span className="mono tabular">
                        {Math.round(placeTarget.closestLine.distanceKm)} km
                      </span>{' '}
                      — often felt as an open, self-directed horizon.
                    </p>
                  ) : null}
                </section>

                {/* Live Relocated Birth Chart Wheel */}
                {placeRelocated && (
                  <section className="place-section">
                    <h3 className="place-section__title">Relocated birth chart</h3>
                    <div className="relocated-wheel-wrap">
                      <RelocatedWheel
                        chart={placeRelocated}
                        cityName={placeTarget.city.name}
                        theme={theme}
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
                    <h3 className="place-section__title">Paran crossings</h3>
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
                      No exact planetary paran crossing sits within 1.5° of{' '}
                      <span className="mono tabular">{formatSignedLat(placeTarget.city.lat)}</span>.
                    </p>
                  )}
                </section>

                {/* 2027 Outer-Planet Transits */}
                <section className="place-section">
                  <div className="place-section__head">
                    <h3 className="place-section__title">2027 outer-planet transits</h3>
                    <button type="button" className="inline-action" onClick={onToggleTransits}>
                      {showTransits ? 'Hide 2027 layer' : 'Show on Earth'}
                    </button>
                  </div>
                  {placeTransits.length > 0 ? (
                    <div className="narrative-list">
                      {placeTransits.map((t) => (
                        <div key={`${t.planet}-${t.angle}`} className="narrative-item">
                          <div className="narrative-item__head">
                            <span className="narrative-item__title">
                              <Orbit size={12} className="accent-icon" aria-hidden="true" />{' '}
                              {t.planet} {t.angle}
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
                      Outer-planet 2027 corridors pass further afield from this coordinate, keeping
                      the natal rhythm front and center.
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
                      {inspectedLineData.isTransit ? '2027 Transit · ' : ''}
                      {inspectedLineData.planet} · {inspectedLineData.angleMeta.label}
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
                    <strong>Ground note:</strong> {inspectedLineData.interp.watchouts}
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
                TAB 1: DESTINIES (ONE Sleek Filter Bar + Gallery-Calm City Entries)
               ================================================================= */}
            {!detailView && activeTab === 'destinies' && (
              <div className="dossier-view">
                {/* ONE sleek horizontal bar: 2 minimal selects (Region & Focus) */}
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

                {/* Quiet Clickable Birthplace Strip */}
                {birthplaceScore && (
                  <button
                    type="button"
                    className="birthplace-strip"
                    onClick={() => onSelectPlaceForDeepRead(birthplaceScore.city)}
                  >
                    <div>
                      <div className="birthplace-strip__meta">Your Birthplace</div>
                      <div className="birthplace-strip__city">{birthplaceScore.city.name}</div>
                      <div className="birthplace-strip__line">
                        {birthplaceScore.closestLine
                          ? `${birthplaceScore.closestLine.planet} ${birthplaceScore.closestLine.angle} · ${Math.round(
                              birthplaceScore.closestLine.distanceKm,
                            )} km`
                          : 'Quiet horizon'}
                      </div>
                    </div>
                    <div className="birthplace-strip__right">
                      <span className="birthplace-strip__score tabular">
                        {focusDim === 'Overall'
                          ? birthplaceScore.overallScore
                          : birthplaceScore.scores[focusDim]}
                      </span>
                      <ChevronRight size={15} className="accent-icon" aria-hidden="true" />
                    </div>
                  </button>
                )}

                {/* Gallery-Calm Ranked Destinies List */}
                {displayedCities.length === 0 ? (
                  <div className="empty-state">
                    <p>No curated destinations match this region.</p>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => {
                        onChangeContinentFilter('All');
                        onChangeFocusDim('Overall');
                      }}
                    >
                      Show all regions
                    </button>
                  </div>
                ) : (
                  <div className="city-ledger">
                    {displayedCities.map((item, idx) => {
                      const isSelected = placeTarget?.city.id === item.city.id;
                      const displayScore =
                        focusDim === 'Overall' ? item.overallScore : item.scores[focusDim];
                      const leadInf = item.influences.find(
                        (inf) => Math.round(inf.orbWeight * 100) > 0,
                      );

                      return (
                        <button
                          key={item.city.id}
                          type="button"
                          className={`city-entry-btn ${isSelected ? 'city-entry-btn--selected' : ''}`}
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
                              <div className="city-entry__sub">
                                <span>{item.city.country}</span>
                                {item.city.vibe && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="city-entry__vibe">{item.city.vibe}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="city-entry__score-col">
                              <div className="city-entry__score tabular">{displayScore}</div>
                              <div className="city-entry__score-sub">{focusDim}</div>
                            </div>
                          </div>

                          {item.city.tagline && (
                            <p className="city-entry__poetic">{item.city.tagline}</p>
                          )}

                          {leadInf ? (
                            <div className="city-entry__cue">
                              <span
                                className="line-dot"
                                style={{
                                  backgroundColor: getPlanetColor(leadInf.planet, theme),
                                }}
                                aria-hidden="true"
                              />
                              <span>
                                {leadInf.planet} {leadInf.angle} ·{' '}
                                <span className="mono tabular">
                                  {Math.round(leadInf.distanceKm)} km
                                </span>
                              </span>
                            </div>
                          ) : item.closestLine ? (
                            <div className="city-entry__cue">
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
                                Nearest {item.closestLine.planet} {item.closestLine.angle} ·{' '}
                                <span className="mono tabular">
                                  {Math.round(item.closestLine.distanceKm)} km
                                </span>
                              </span>
                            </div>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Honest Ranks #4-#20 Dossier Preview Gate */}
                {!isUnlocked && lockedPreviewCities.length > 0 && (
                  <section className="dossier-gate" aria-label="Full 20-city relocation dossier">
                    <div className="dossier-gate__preview">
                      {lockedPreviewCities.map((item, idx) => (
                        <div key={item.city.id} className="dossier-gate__row">
                          <span className="mono tabular">
                            #{String(idx + 4).padStart(2, '0')}
                          </span>
                          <span className="dossier-gate__region">
                            {item.city.continent || item.city.country} destination
                          </span>
                          <span className="mono tabular">
                            {focusDim === 'Overall' ? item.overallScore : item.scores[focusDim]}
                          </span>
                        </div>
                      ))}
                    </div>

                    <h3 className="dossier-gate__title">
                      Ranks #4 to #20 · Full Relocation Dossier
                    </h3>
                    <p className="dossier-gate__copy">
                      Unlock seventeen more ranked destinations, exact line orbs, and your 20-city
                      birth-time stability ledger for {personalTier.priceDisplay} one-time.
                    </p>
                    <div className="dossier-gate__actions">
                      <button
                        type="button"
                        className="btn btn--brass btn--full"
                        onClick={onOpenUnlock}
                      >
                        <Lock size={13} aria-hidden="true" />
                        <span>Unlock Full Dossier ({personalTier.priceDisplay})</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn--full btn--sm"
                        onClick={onOpenSampleReport}
                      >
                        <FileText size={13} aria-hidden="true" />
                        <span>Inspect Sample Report</span>
                      </button>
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
                    Test the atlas against chapters you have actually lived, then trace where you
                    want to go next. Saved only in your browser.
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
                      Log two or more cities to trace luminous Great-Circle arcs across the 3D
                      Earth and see which planetary lines overlapped your real memories.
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
                                {topInf.planet} {topInf.angle} · {Math.round(topInf.distanceKm)} km
                              </span>
                            ) : score?.closestLine ? (
                              <span className="mono tabular">
                                Nearest {score.closestLine.planet} {score.closestLine.angle} ·{' '}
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
                TAB 3: COMPARE (Identical 42px Dropdowns + Constellation Radar)
               ================================================================= */}
            {!detailView && activeTab === 'compare' && (
              <div className="dossier-view">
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

                <ConstellationRadar
                  cityAName={compareCityA.name}
                  cityBName={compareCityB.name}
                  scoresA={comparison.cityA.scores}
                  scoresB={comparison.cityB.scores}
                />

                <p className="compare-summary">{formatCompareSummary(comparison.summary)}</p>

                <div className="compare-totals">
                  <div className="compare-total">
                    <div className="compare-total__name">{compareCityA.name}</div>
                    <div className="compare-total__score tabular">
                      {comparison.cityA.overallScore}
                    </div>
                    {compareRelocated && (
                      <div className="compare-total__reloc mono">
                        ASC {compareRelocated.a.ascSign.slice(0, 3)} · MC{' '}
                        {compareRelocated.a.mcSign.slice(0, 3)}
                      </div>
                    )}
                  </div>
                  <div className="compare-total compare-total--b">
                    <div className="compare-total__name">{compareCityB.name}</div>
                    <div className="compare-total__score tabular">
                      {comparison.cityB.overallScore}
                    </div>
                    {compareRelocated && (
                      <div className="compare-total__reloc mono">
                        ASC {compareRelocated.b.ascSign.slice(0, 3)} · MC{' '}
                        {compareRelocated.b.mcSign.slice(0, 3)}
                      </div>
                    )}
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
                TAB 4: TOGETHER (2-4 Travelers + #sync= + Zero Line Leak)
               ================================================================= */}
            {!detailView && activeTab === 'together' && (
              <div className="dossier-view">
                <div>
                  <h2 className="dossier-subhead">Couples &amp; Group Trips</h2>
                  <p className="dossier-lead">
                    Overlay 2 to 4 birth charts to uncover shared destinations where everyone’s
                    lines harmonize.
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

                  {companions.length < 3 && (
                    <button type="button" className="btn btn--sm" onClick={onAddCompanion}>
                      <UserPlus size={12} aria-hidden="true" />
                      <span>Add traveler ({companions.length + 1}/4)</span>
                    </button>
                  )}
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

                <section className="place-section">
                  <h3 className="place-section__title">Shared sweet spots</h3>
                  {companions.length === 1 ? (
                    <div className="city-ledger">
                      {rankedCoupleCities.slice(0, isUnlocked ? 12 : 5).map((item, idx) => (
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
                            <div className="city-entry__score-col">
                              <div className="city-entry__score tabular">{item.coupleScore}</div>
                              <div className="city-entry__score-sub">Bal {item.balanceScore}</div>
                            </div>
                          </div>

                          <div className="couple-split mono tabular">
                            <span>
                              A: <strong>{item.scoreA.overallScore}</strong> · B:{' '}
                              <strong>{item.scoreB.overallScore}</strong>
                            </span>
                            {item.echoPlanets.length > 0 && (
                              <span className="couple-split__echo">
                                Echo: {item.echoPlanets.slice(0, 2).join(', ')}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="city-ledger">
                      {rankedGroupCities.slice(0, isUnlocked ? 12 : 5).map((item, idx) => (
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
                            <div className="city-entry__score-col">
                              <div className="city-entry__score tabular">{item.groupScore}</div>
                              <div className="city-entry__score-sub">Bal {item.balanceScore}</div>
                            </div>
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
                </section>
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
