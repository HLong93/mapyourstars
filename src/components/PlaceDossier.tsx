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
  findParansForLatitude,
  haversineKm,
  scoreCity,
  scoreCityTransits,
} from '../engine';
import {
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
import { formatCoordinate } from './mapUtils';
import { RelocatedWheel } from './RelocatedWheel';
import { BirthplaceSearch, type SelectedBirthplace } from './BirthplaceSearch';
import type { StudioTheme } from './TopBar';

export type DossierTab = 'cities' | 'place' | 'lifemap' | 'compare' | 'together';
export type FocusDimension = 'Overall' | Dimension;
export type ContinentFilter =
  | 'All'
  | 'Europe'
  | 'North America'
  | 'Asia'
  | 'Latin America'
  | 'Oceania'
  | 'Africa & Middle East';
export type TierFilter = 'curated' | 'iconic' | 'creative' | 'sanctuary' | 'hidden-gem' | 'all';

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

  // Filters & Cities
  continentFilter: ContinentFilter;
  onChangeContinentFilter: (c: ContinentFilter) => void;
  tierFilter: TierFilter;
  onChangeTierFilter: (t: TierFilter) => void;
  focusDim: FocusDimension;
  onChangeFocusDim: (d: FocusDimension) => void;
  birthplaceScore: CityScoreResult | null;
  rankedCities: CityScoreResult[];
  allCities: CityLocation[];

  // Active Place deep-read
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
  onInspectLine: (lineId: string) => void;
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
  { value: 'All', label: 'All' },
  { value: 'Europe', label: 'Europe' },
  { value: 'North America', label: 'N. America' },
  { value: 'Asia', label: 'Asia' },
  { value: 'Latin America', label: 'LatAm' },
  { value: 'Oceania', label: 'Oceania' },
  { value: 'Africa & Middle East', label: 'Africa/ME' },
];

const TIER_OPTIONS: { value: TierFilter; label: string }[] = [
  { value: 'curated', label: 'Curated' },
  { value: 'iconic', label: 'Iconic' },
  { value: 'creative', label: 'Creative' },
  { value: 'sanctuary', label: 'Sanctuary' },
  { value: 'hidden-gem', label: 'Hidden Gems' },
];

const FOCUS_OPTIONS: FocusDimension[] = ['Overall', ...DIMENSIONS];

const TABS: { id: DossierTab; label: string }[] = [
  { id: 'cities', label: 'Cities' },
  { id: 'place', label: 'Place' },
  { id: 'lifemap', label: 'Life Map' },
  { id: 'compare', label: 'Compare' },
  { id: 'together', label: 'Together' },
];

function getPlanetColor(planet: Planet, theme: StudioTheme): string {
  return theme === 'parchment'
    ? PARCHMENT_PLANET_COLORS[planet]
    : PLANET_COLORS[planet].color;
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

  const labelPosFor = (idx: number): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } => {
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
    <figure className="radar-figure" aria-label={`5-axis constellation comparison of ${cityAName} and ${cityBName}`}>
      <svg viewBox="-18 0 336 256" className="radar-svg" role="img">
        {/* Engraved concentric pentagons */}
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

        {/* Radial spokes & axis labels */}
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
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor={lbl.anchor}
                className="radar-svg__label"
              >
                {dim}
              </text>
            </g>
          );
        })}

        {/* City B polygon (Celadon Slate) */}
        <polygon
          points={polyB}
          fill="var(--tone-accent-b)"
          fillOpacity="0.16"
          stroke="var(--tone-accent-b)"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />

        {/* City A polygon (Burnished Brass) */}
        <polygon
          points={polyA}
          fill="var(--brass)"
          fillOpacity="0.2"
          stroke="var(--brass)"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Constellation vertex stars */}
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

function CityPicker({
  id,
  label,
  selected,
  cities,
  onSelect,
}: {
  id: string;
  label: string;
  selected: CityLocation;
  cities: CityLocation[];
  onSelect: (city: CityLocation) => void;
}) {
  const [filterText, setFilterText] = useState('');

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const list = q
      ? cities.filter(
          (c) =>
            c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q),
        )
      : cities.filter((c) => c.tier !== 'unfiltered');
    const sliced = list.slice(0, 80);
    if (!sliced.some((c) => c.id === selected.id)) {
      return [selected, ...sliced];
    }
    return sliced;
  }, [cities, filterText, selected]);

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input
        type="text"
        className="obs-input obs-input--sm"
        placeholder="Filter city..."
        value={filterText}
        onChange={(e) => setFilterText(e.target.value)}
        aria-label={`Filter options for ${label}`}
      />
      <select
        id={id}
        className="obs-select"
        value={selected.id}
        onChange={(e) => {
          const hit = cities.find((c) => c.id === e.target.value);
          if (hit) onSelect(hit);
        }}
      >
        {filtered.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}, {c.country}
          </option>
        ))}
      </select>
    </div>
  );
}

export function PlaceDossier({
  open,
  onToggleOpen,
  theme,
  activeTab,
  onChangeTab,
  continentFilter,
  onChangeContinentFilter,
  tierFilter,
  onChangeTierFilter,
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
  onInspectLine,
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

  // Place Deep-Read computations (only when Place tab or activePlaceScore present)
  const placeTarget = activePlaceScore ?? rankedCities[0] ?? null;

  const placeAnswer = useMemo(
    () => (placeTarget ? getCityAnswerSummary(placeTarget) : null),
    [placeTarget],
  );

  const placeRelocated: RelocatedChartResult | null = useMemo(() => {
    if (!placeTarget) return null;
    try {
      return computeRelocatedChart(
        effectiveUtcDate,
        placeTarget.city.lat,
        placeTarget.city.lon,
      );
    } catch {
      return null;
    }
  }, [effectiveUtcDate, placeTarget]);

  const placeParans: ParanCrossing[] = useMemo(() => {
    if (!placeTarget) return [];
    return findParansForLatitude(placeTarget.city.lat, parans, 1.5).slice(0, 4);
  }, [placeTarget, parans]);

  const placeTransits: TransitActivation[] = useMemo(() => {
    if (!placeTarget) return [];
    return scoreCityTransits(
      transitLines,
      placeTarget.city.lat,
      placeTarget.city.lon,
    ).slice(0, 4);
  }, [placeTarget, transitLines]);

  const existingPlaceLifeMap = useMemo(() => {
    if (!placeTarget) return null;
    return lifeMapEntries.find((e) => e.cityId === placeTarget.city.id) ?? null;
  }, [lifeMapEntries, placeTarget]);

  // Compare Relocated charts (computed only when Compare tab is active)
  const compareRelocated = useMemo(() => {
    if (activeTab !== 'compare') return null;
    try {
      return {
        a: computeRelocatedChart(effectiveUtcDate, compareCityA.lat, compareCityA.lon),
        b: computeRelocatedChart(effectiveUtcDate, compareCityB.lat, compareCityB.lon),
      };
    } catch {
      return null;
    }
  }, [activeTab, effectiveUtcDate, compareCityA, compareCityB]);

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
    if (activeTab !== 'lifemap') return new Map<string, CityScoreResult>();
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
  }, [activeTab, lifeMapEntries, primaryLines]);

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
      // Fallback: update hash directly so user can copy from address bar
      if (typeof window !== 'undefined') {
        const hashIdx = url.indexOf('#');
        if (hashIdx >= 0) window.location.hash = url.slice(hashIdx + 1);
      }
      setCopiedSync(true);
      setTimeout(() => setCopiedSync(false), 2600);
    }
  };

  const mobilePeekLabel = placeTarget
    ? `${placeTarget.city.name} · ${placeTarget.overallScore}`
    : 'Explore Atlas Dossier';

  return (
    <div className={`dossier-wrap ${open ? 'dossier-wrap--open' : 'dossier-wrap--collapsed'}`}>
      {/* Desktop collapsed vertical brass handle */}
      {!open && (
        <button
          type="button"
          className="dossier-reopen-desktop"
          onClick={onToggleOpen}
          aria-label="Open Place Dossier panel"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          <span>Place Dossier</span>
        </button>
      )}

      {/* Mobile collapsed peek bar (bottom sheet collapsed state) */}
      {!open && (
        <div className="dossier-mobile-peek">
          <button
            type="button"
            className="dossier-mobile-peek__trigger"
            onClick={onToggleOpen}
            aria-label="Expand Place Dossier sheet"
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

      {/* Main Collapsible Dossier Panel (Desktop Right Folio / Mobile Expandable Sheet) */}
      {open && (
        <aside className="dossier-panel" aria-label="Place Dossier and Observatory Analysis">
          {/* Mobile tactile drag-handle bar */}
          <button
            type="button"
            className="dossier-mobile-bar"
            onClick={onToggleOpen}
            aria-label="Collapse Place Dossier sheet"
          >
            <span className="dossier-mobile-peek__handle" aria-hidden="true" />
          </button>

          {/* Top Navigation Tab Strip + Collapse Chevron */}
          <div className="dossier-head">
            <div className="dossier-tabs" role="tablist" aria-label="Dossier views">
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
            <button
              type="button"
              className="dossier-collapse-btn"
              onClick={onToggleOpen}
              aria-label="Collapse Place Dossier"
              title="Collapse panel"
            >
              <ChevronRight size={16} className="dossier-collapse-btn__desktop" aria-hidden="true" />
              <ChevronDown size={16} className="dossier-collapse-btn__mobile" aria-hidden="true" />
            </button>
          </div>

          <div className="dossier-body obs-scroll">
            {/* =================================================================
                TAB 1: CITIES (Filtered Curated Rankings + Birthplace + Unlock)
               ================================================================= */}
            {activeTab === 'cities' && (
              <div className="dossier-view">
                {/* Continent Filter Strip */}
                <div className="filter-strip obs-scroll" role="group" aria-label="Filter by continent">
                  {CONTINENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`chip-btn ${continentFilter === opt.value ? 'chip-btn--active' : ''}`}
                      aria-pressed={continentFilter === opt.value}
                      onClick={() => onChangeContinentFilter(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Curated Tier Strip */}
                <div className="filter-strip filter-strip--sub obs-scroll" role="group" aria-label="Filter by city archetype">
                  {TIER_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`tier-pill ${tierFilter === opt.value ? 'tier-pill--active' : ''}`}
                      aria-pressed={tierFilter === opt.value}
                      onClick={() => onChangeTierFilter(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Focus Dimension Sort Strip */}
                <div className="focus-strip" role="group" aria-label="Sort cities by life focus">
                  {FOCUS_OPTIONS.map((dim) => (
                    <button
                      key={dim}
                      type="button"
                      className={`focus-pill ${focusDim === dim ? 'focus-pill--active' : ''}`}
                      aria-pressed={focusDim === dim}
                      onClick={() => onChangeFocusDim(dim)}
                    >
                      {dim}
                    </button>
                  ))}
                </div>

                {/* Free Birthplace Reading Band */}
                {birthplaceScore && (
                  <div className="birthplace-band">
                    <div className="birthplace-band__top">
                      <div>
                        <div className="birthplace-band__label">Your Birthplace Reading</div>
                        <div className="birthplace-band__city">{birthplaceScore.city.name}</div>
                      </div>
                      <div className="birthplace-band__score tabular">
                        {focusDim === 'Overall'
                          ? birthplaceScore.overallScore
                          : birthplaceScore.scores[focusDim]}
                      </div>
                    </div>
                    <div className="birthplace-band__foot">
                      <span className="birthplace-band__line">
                        {birthplaceScore.closestLine
                          ? `${birthplaceScore.closestLine.planet} ${birthplaceScore.closestLine.angle} · ${Math.round(
                              birthplaceScore.closestLine.distanceKm,
                            )} km`
                          : 'Quiet horizon'}
                      </span>
                      <button
                        type="button"
                        className="inline-action"
                        onClick={() => onSelectPlaceForDeepRead(birthplaceScore.city)}
                      >
                        Read full chart
                      </button>
                    </div>
                  </div>
                )}

                {/* Ranked Top Cities List */}
                {displayedCities.length === 0 ? (
                  <div className="empty-state">
                    <p>No cities match this continent and style combination.</p>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => {
                        onChangeContinentFilter('All');
                        onChangeTierFilter('curated');
                      }}
                    >
                      Reset city filters
                    </button>
                  </div>
                ) : (
                  <div className="city-ledger">
                    {displayedCities.map((item, idx) => {
                      const isSelected = placeTarget?.city.id === item.city.id;
                      const displayScore =
                        focusDim === 'Overall' ? item.overallScore : item.scores[focusDim];
                      const activeLines = item.influences.slice(0, 3);

                      return (
                        <article
                          key={item.city.id}
                          className={`city-entry ${isSelected ? 'city-entry--selected' : ''}`}
                        >
                          <div className="city-entry__head">
                            <button
                              type="button"
                              className="city-entry__title-btn"
                              onClick={() => onSelectPlaceForDeepRead(item.city)}
                            >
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
                            </button>

                            <div className="city-entry__score-col">
                              <div className="city-entry__score tabular">{displayScore}</div>
                              <div className="city-entry__score-sub">{focusDim}</div>
                            </div>
                          </div>

                          {item.city.tagline && (
                            <p className="city-entry__tagline">{item.city.tagline}</p>
                          )}

                          {/* 5-Dimension Hairline Meter Strip */}
                          <div className="dim-meters">
                            {DIMENSIONS.map((dim) => (
                              <div key={dim} className="dim-meter">
                                <div className="dim-meter__label">
                                  <span>{dim.slice(0, 3)}</span>
                                  <span className="dim-meter__val tabular">
                                    {item.scores[dim]}
                                  </span>
                                </div>
                                <div className="dim-meter__track">
                                  <div
                                    className="dim-meter__fill"
                                    style={{ width: `${item.scores[dim]}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Active Planetary Line Pills */}
                          <div className="line-pills">
                            {activeLines.length > 0 ? (
                              activeLines.map((inf) => (
                                <button
                                  key={inf.lineId}
                                  type="button"
                                  className="line-pill"
                                  onClick={() => onInspectLine(inf.lineId)}
                                >
                                  <span
                                    className="line-pill__dot"
                                    style={{ backgroundColor: getPlanetColor(inf.planet, theme) }}
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {inf.planet} {inf.angle}
                                  </span>
                                  <span className="line-pill__km mono tabular">
                                    {Math.round(inf.distanceKm)}km
                                  </span>
                                </button>
                              ))
                            ) : item.closestLine ? (
                              <button
                                type="button"
                                className="line-pill"
                                onClick={() => onInspectLine(item.closestLine!.lineId)}
                              >
                                <span
                                  className="line-pill__dot"
                                  style={{
                                    backgroundColor: getPlanetColor(
                                      item.closestLine.planet,
                                      theme,
                                    ),
                                  }}
                                  aria-hidden="true"
                                />
                                <span>
                                  Nearest {item.closestLine.planet} {item.closestLine.angle}
                                </span>
                                <span className="line-pill__km mono tabular">
                                  {Math.round(item.closestLine.distanceKm)}km
                                </span>
                              </button>
                            ) : null}
                          </div>

                          {/* Clean 4-Action Row */}
                          <div className="city-entry__actions">
                            <button
                              type="button"
                              className="inline-action-icon"
                              onClick={() => onFlyToCity(item.city)}
                            >
                              <Crosshair size={12} aria-hidden="true" />
                              <span>Fly</span>
                            </button>
                            <button
                              type="button"
                              className="inline-action-icon"
                              onClick={() => onSelectPlaceForDeepRead(item.city)}
                            >
                              <Compass size={12} aria-hidden="true" />
                              <span>Deep Read</span>
                            </button>
                            <button
                              type="button"
                              className="inline-action-icon"
                              onClick={() => onCompareWithCity(item.city)}
                            >
                              <ArrowLeftRight size={12} aria-hidden="true" />
                              <span>Compare</span>
                            </button>
                            <button
                              type="button"
                              className="inline-action-icon"
                              onClick={() => onOpenBoardingPass(item.city)}
                            >
                              <Ticket size={12} aria-hidden="true" />
                              <span>Pass</span>
                            </button>
                          </div>
                        </article>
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
                          <span className="mono tabular">#{String(idx + 4).padStart(2, '0')}</span>
                          <span className="dossier-gate__region">
                            {item.city.continent || item.city.country} destination
                          </span>
                          <span className="dossier-gate__score mono tabular">
                            Score {focusDim === 'Overall' ? item.overallScore : item.scores[focusDim]}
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
                TAB 2: PLACE DEEP-READ (Start with the Answer + Relocated Wheel + Parans + 2027)
               ================================================================= */}
            {activeTab === 'place' && placeTarget && placeAnswer && (
              <div className="dossier-view">
                <header className="place-hero">
                  <div className="place-hero__top">
                    <div>
                      <h2 className="place-hero__name">{placeTarget.city.name}</h2>
                      <div className="place-hero__meta">
                        <span>{placeTarget.city.country}</span>
                        <span aria-hidden="true">·</span>
                        <span className="mono tabular">
                          {formatCoordinate(placeTarget.city.lat, placeTarget.city.lon)}
                        </span>
                      </div>
                    </div>
                    <div className="place-hero__score">
                      <span className="place-hero__num tabular">{placeTarget.overallScore}</span>
                      <span className="place-hero__label">Resonance</span>
                    </div>
                  </div>

                  {/* Quick Actions: Fly, Boarding Pass, Compare */}
                  <div className="place-hero__actions">
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => onFlyToCity(placeTarget.city)}
                    >
                      <Crosshair size={12} aria-hidden="true" />
                      <span>Fly</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn--brass btn--sm"
                      onClick={() => onOpenBoardingPass(placeTarget.city)}
                    >
                      <Ticket size={12} aria-hidden="true" />
                      <span>Boarding Pass</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => onCompareWithCity(placeTarget.city)}
                    >
                      <ArrowLeftRight size={12} aria-hidden="true" />
                      <span>Compare</span>
                    </button>
                  </div>

                  {/* One-click Log to Life Map */}
                  <div className="lifemap-quick-row">
                    <span className="lifemap-quick-row__label">
                      <Bookmark size={12} aria-hidden="true" />
                      <span>Log to Life Map:</span>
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

                {/* Start with the Answer — Plain-English Verdict */}
                <section className="place-section place-verdict">
                  <div className="place-verdict__tag">{placeAnswer.vibeTag}</div>
                  <p className="place-verdict__text">{placeAnswer.verdict}</p>
                  <p className="place-verdict__watch">
                    <strong>Ground note:</strong> {placeAnswer.watchOut}
                  </p>
                </section>

                {/* Active Planetary Lines & Orb Bars */}
                <section className="place-section">
                  <h3 className="place-section__title">Active planetary lines</h3>
                  {placeTarget.influences.length > 0 ? (
                    <div className="orb-list">
                      {placeTarget.influences.slice(0, 5).map((inf) => {
                        const interp = getLineInterpretation(inf.planet, inf.angle);
                        const pct = Math.round(inf.orbWeight * 100);
                        return (
                          <div key={inf.lineId} className="orb-item">
                            <div className="orb-item__head">
                              <button
                                type="button"
                                className="orb-item__link"
                                onClick={() => onInspectLine(inf.lineId)}
                              >
                                <span
                                  className="line-pill__dot"
                                  style={{ backgroundColor: getPlanetColor(inf.planet, theme) }}
                                  aria-hidden="true"
                                />
                                <span className="orb-item__name">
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
                            {interp && (
                              <p className="orb-item__theme">{interp.theme}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : placeTarget.closestLine ? (
                    <p className="place-quiet">
                      Quiet sky: no planetary line runs within 350 km. Nearest meridian or horizon
                      curve is{' '}
                      <button
                        type="button"
                        className="inline-action"
                        onClick={() => onInspectLine(placeTarget.closestLine!.lineId)}
                      >
                        {placeTarget.closestLine.planet} {placeTarget.closestLine.angle}
                      </button>{' '}
                      at{' '}
                      <span className="mono tabular">
                        {Math.round(placeTarget.closestLine.distanceKm)} km
                      </span>
                      —often felt as an open, self-directed canvas.
                    </p>
                  ) : null}
                </section>

                {/* Live Relocated Birth Chart Wheel & ASC/MC Shifts */}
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
                    <h3 className="place-section__title">Paran latitude crossings</h3>
                    <button
                      type="button"
                      className="inline-action"
                      onClick={onToggleParans}
                    >
                      {showParans ? 'Hide on globe' : 'Show on globe'}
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
                                {p.lat.toFixed(1)}°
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
                      <span className="mono tabular">{placeTarget.city.lat.toFixed(1)}°</span>{' '}
                      latitude.
                    </p>
                  )}
                </section>

                {/* 2027 Outer-Planet Transits */}
                <section className="place-section">
                  <div className="place-section__head">
                    <h3 className="place-section__title">2027 outer-planet transits</h3>
                    <button
                      type="button"
                      className="inline-action"
                      onClick={onToggleTransits}
                    >
                      {showTransits ? 'Hide 2027 layer' : 'Show on globe'}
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
                TAB 3: MY LIFE MAP (Personal Proof & Journey Arcs)
               ================================================================= */}
            {activeTab === 'lifemap' && (
              <div className="dossier-view">
                <div className="lifemap-intro">
                  <div className="lifemap-intro__head">
                    <h2 className="dossier-subhead">My Life Map</h2>
                    {lifeMapEntries.length >= 2 && (
                      <button
                        type="button"
                        className="btn btn--sm"
                        onClick={onFrameLifeMapOnGlobe}
                      >
                        <Globe size={12} aria-hidden="true" />
                        <span>Frame Journey</span>
                      </button>
                    )}
                  </div>
                  <p className="dossier-lead">
                    Verify astrocartography against chapters you have actually lived, then trace
                    where you want to go next. Saved only in your browser.
                  </p>
                </div>

                {/* Stats Summary Bar */}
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

                {/* Add Chapter Stop Form */}
                <form className="lifemap-form" onSubmit={handleAddLifeMapStop}>
                  <div className="field">
                    <label className="field__label" htmlFor="lifemap-city-filter">
                      Add a city to your journey
                    </label>
                    <input
                      id="lifemap-city-filter"
                      type="text"
                      className="obs-input obs-input--sm"
                      placeholder="Filter destination (e.g. Lisbon, Kyoto)..."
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

                {/* Logged Stops Timeline */}
                {lifeMapEntries.length === 0 ? (
                  <div className="empty-state">
                    <p>
                      Log two or more cities to trace golden Great-Circle arcs across your 3D
                      globe and check which planetary lines overlapped your real memories.
                    </p>
                  </div>
                ) : (
                  <div className="lifemap-list">
                    {lifeMapEntries.map((entry) => {
                      const score = lifeMapScoresById.get(entry.id);
                      const topInf = score?.influences[0] ?? null;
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
                              Fly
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
                TAB 4: COMPARE (2-City Duel + SVG Constellation Radar + Relocated Shift)
               ================================================================= */}
            {activeTab === 'compare' && (
              <div className="dossier-view">
                <div className="compare-pickers">
                  <CityPicker
                    id="compare-a"
                    label="City A"
                    selected={compareCityA}
                    cities={allCities}
                    onSelect={onChangeCompareA}
                  />
                  <button
                    type="button"
                    className="btn btn--sm compare-swap-btn"
                    onClick={onSwapCompare}
                    aria-label="Swap City A and City B"
                    title="Swap cities"
                  >
                    <ArrowLeftRight size={13} aria-hidden="true" />
                  </button>
                  <CityPicker
                    id="compare-b"
                    label="City B"
                    selected={compareCityB}
                    cities={allCities}
                    onSelect={onChangeCompareB}
                  />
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
                    <span>Frame Arc on Globe</span>
                  </button>
                </div>

                {/* Authored SVG 5-Axis Constellation Radar */}
                <ConstellationRadar
                  cityAName={compareCityA.name}
                  cityBName={compareCityB.name}
                  scoresA={comparison.cityA.scores}
                  scoresB={comparison.cityB.scores}
                />

                <p className="compare-summary">{comparison.summary}</p>

                {/* Overall Score & Relocated Rising/Midheaven Side-by-Side */}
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

                {/* 5-Dimension Opposing Bar Breakdown */}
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
                TAB 5: TOGETHER (2-4 Travelers Couples & Group Planner + #sync=)
               ================================================================= */}
            {activeTab === 'together' && (
              <div className="dossier-view">
                <div className="together-head">
                  <div>
                    <h2 className="dossier-subhead">Couples &amp; Group Trips</h2>
                    <p className="dossier-lead">
                      Overlay 2 to 4 birth charts to uncover shared destinations where everyone’s
                      lines harmonize.
                    </p>
                  </div>
                </div>

                {importedSyncNotice && (
                  <div className="sync-banner" role="status">
                    <Sparkles size={14} className="accent-icon" aria-hidden="true" />
                    <span>{importedSyncNotice}</span>
                  </div>
                )}

                {/* Globe Overlay Toggle & Add Traveler */}
                <div className="together-toolbar">
                  <button
                    type="button"
                    className={`chip-btn ${showTogetherLines ? 'chip-btn--active' : ''}`}
                    aria-pressed={showTogetherLines}
                    onClick={onToggleTogetherLines}
                  >
                    <Users size={12} aria-hidden="true" />
                    <span>{showTogetherLines ? 'Lines on globe' : 'Overlay on globe'}</span>
                  </button>

                  {companions.length < 3 && (
                    <button
                      type="button"
                      className="btn btn--sm"
                      onClick={() => {
                        onAddCompanion();
                      }}
                    >
                      <UserPlus size={12} aria-hidden="true" />
                      <span>Add traveler ({companions.length + 1}/4)</span>
                    </button>
                  )}
                </div>

                {/* Traveler List (Primary + 1 to 3 Companions) */}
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
                            onClick={() =>
                              setExpandedCompanionId(expanded ? null : comp.id)
                            }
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
                              onClick={() =>
                                setExpandedCompanionId(expanded ? null : comp.id)
                              }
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

                {/* Privacy-First #sync=... Invite Link Box */}
                <div className="sync-box">
                  <div className="sync-box__head">
                    <Link2 size={13} className="accent-icon" aria-hidden="true" />
                    <span>Privacy-first #sync invite link</span>
                  </div>
                  <p className="sync-box__copy">
                    Encodes charts solely inside your browser URL fragment (<span className="mono">#sync=</span>).
                    Never uploaded to any server.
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

                {/* Shared Sweet Spots Ranking */}
                <section className="place-section">
                  <h3 className="place-section__title">Shared sweet spots</h3>
                  {companions.length === 1 ? (
                    <div className="city-ledger">
                      {rankedCoupleCities.slice(0, isUnlocked ? 12 : 5).map((item, idx) => (
                        <article key={item.city.id} className="city-entry">
                          <div className="city-entry__head">
                            <button
                              type="button"
                              className="city-entry__title-btn"
                              onClick={() => onSelectPlaceForDeepRead(item.city)}
                            >
                              <div className="city-entry__rank-row">
                                <span className="city-entry__rank mono tabular">
                                  #{String(idx + 1).padStart(2, '0')}
                                </span>
                                <span className="city-entry__name">{item.city.name}</span>
                              </div>
                              <div className="city-entry__sub">{item.city.country}</div>
                            </button>
                            <div className="city-entry__score-col">
                              <div className="city-entry__score tabular">{item.coupleScore}</div>
                              <div className="city-entry__score-sub">
                                Bal {item.balanceScore}
                              </div>
                            </div>
                          </div>

                          <div className="couple-split mono tabular">
                            <span>
                              A: <strong>{item.scoreA.overallScore}</strong>
                            </span>
                            <span>
                              B: <strong>{item.scoreB.overallScore}</strong>
                            </span>
                            {item.echoPlanets.length > 0 && (
                              <span className="couple-split__echo">
                                Echo: {item.echoPlanets.slice(0, 2).join(', ')}
                              </span>
                            )}
                          </div>

                          <div className="city-entry__actions">
                            <button
                              type="button"
                              className="inline-action-icon"
                              onClick={() => onFlyToCity(item.city)}
                            >
                              <Crosshair size={12} aria-hidden="true" />
                              <span>Fly</span>
                            </button>
                            <button
                              type="button"
                              className="inline-action-icon"
                              onClick={() => onSelectPlaceForDeepRead(item.city)}
                            >
                              <Compass size={12} aria-hidden="true" />
                              <span>Deep Read</span>
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="city-ledger">
                      {rankedGroupCities.slice(0, isUnlocked ? 12 : 5).map((item, idx) => (
                        <article key={item.city.id} className="city-entry">
                          <div className="city-entry__head">
                            <button
                              type="button"
                              className="city-entry__title-btn"
                              onClick={() => onSelectPlaceForDeepRead(item.city)}
                            >
                              <div className="city-entry__rank-row">
                                <span className="city-entry__rank mono tabular">
                                  #{String(idx + 1).padStart(2, '0')}
                                </span>
                                <span className="city-entry__name">{item.city.name}</span>
                              </div>
                              <div className="city-entry__sub">{item.city.country}</div>
                            </button>
                            <div className="city-entry__score-col">
                              <div className="city-entry__score tabular">{item.groupScore}</div>
                              <div className="city-entry__score-sub">
                                Bal {item.balanceScore}
                              </div>
                            </div>
                          </div>

                          <div className="couple-split couple-split--wrap mono tabular">
                            {item.travelerScores.map((t) => (
                              <span key={t.id}>
                                {t.label.slice(0, 8)}: <strong>{t.overall}</strong>
                              </span>
                            ))}
                          </div>

                          <div className="city-entry__actions">
                            <button
                              type="button"
                              className="inline-action-icon"
                              onClick={() => onFlyToCity(item.city)}
                            >
                              <Crosshair size={12} aria-hidden="true" />
                              <span>Fly</span>
                            </button>
                            <button
                              type="button"
                              className="inline-action-icon"
                              onClick={() => onSelectPlaceForDeepRead(item.city)}
                            >
                              <Compass size={12} aria-hidden="true" />
                              <span>Deep Read</span>
                            </button>
                          </div>
                        </article>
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
