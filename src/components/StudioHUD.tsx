import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Globe,
  Layers,
  Map as MapIcon,
  MapPin,
  Orbit,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { Angle, CityLocation, Planet } from '../engine/types';
import {
  ANGLE_ORDER,
  LIFE_LENS_PRESETS,
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
  PLANET_ORDER,
} from '../data/interpretations';
import type { AtlasProjection } from './CelestialGlobe';
import type { GlobeStyle, StudioTheme } from './TopBar';

export type LifeLensId = (typeof LIFE_LENS_PRESETS)[number]['id'];

interface StudioHUDProps {
  theme: StudioTheme;
  globeStyle: GlobeStyle;
  onChangeGlobeStyle: (style: GlobeStyle) => void;
  allCities: CityLocation[];
  onVerifyCity: (city: CityLocation) => void;
  onOpenLifeMap: () => void;
  onSpinGlobe: () => void;
  activeLensId: LifeLensId | 'custom';
  onSelectLens: (lensId: LifeLensId) => void;
  visiblePlanets: ReadonlySet<Planet>;
  onTogglePlanet: (planet: Planet) => void;
  visibleAngles: ReadonlySet<Angle>;
  onToggleAngle: (angle: Angle) => void;
  projection: AtlasProjection;
  onChangeProjection: (projection: AtlasProjection) => void;
  showTerminator: boolean;
  onToggleTerminator: () => void;
  showParans: boolean;
  onToggleParans: () => void;
  showLocalSpace: boolean;
  onToggleLocalSpace: () => void;
  showTransits: boolean;
  onToggleTransits: () => void;
  showSensitivityBands: boolean;
  onToggleSensitivityBands: () => void;
  timeOffsetMinutes: number;
  onChangeTimeOffset: (minutes: number) => void;
  sweep24h: boolean;
  onToggleSweep24h: () => void;
  effectiveLocalTimeLabel: string;
  dossierOpen: boolean;
}

const LENS_LABELS: Record<LifeLensId, string> = {
  highlights: 'Best Fit',
  love: 'Love',
  career: 'Career',
  luck: 'Abundance',
  peace: 'Peace',
  all: 'All 40',
};

const GLOBE_STYLE_OPTIONS: { id: GlobeStyle; label: string; hint: string }[] = [
  { id: 'cosmos', label: 'Cosmos', hint: 'Midnight obsidian Earth with golden city lights' },
  { id: 'orbit', label: 'Orbit', hint: 'Cloud-swirled Blue Marble orbital Earth' },
  { id: 'atelier', label: 'Atelier', hint: 'Engraved archival ivory vellum & antique bronze' },
];

function formatSignedMinutes(offset: number): string {
  if (offset === 0) return 'Exact';
  const sign = offset > 0 ? '+' : '−';
  const abs = Math.abs(offset);
  if (abs < 60) return `${sign}${abs}m`;
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `${sign}${h}h` : `${sign}${h}h ${m}m`;
}

export function StudioHUD({
  theme,
  globeStyle,
  onChangeGlobeStyle,
  allCities,
  onVerifyCity,
  onOpenLifeMap,
  onSpinGlobe,
  activeLensId,
  onSelectLens,
  visiblePlanets,
  onTogglePlanet,
  visibleAngles,
  onToggleAngle,
  projection,
  onChangeProjection,
  showTerminator,
  onToggleTerminator,
  showParans,
  onToggleParans,
  showLocalSpace,
  onToggleLocalSpace,
  showTransits,
  onToggleTransits,
  showSensitivityBands,
  onToggleSensitivityBands,
  timeOffsetMinutes,
  onChangeTimeOffset,
  sweep24h,
  onToggleSweep24h,
  effectiveLocalTimeLabel,
  dossierOpen,
}: StudioHUDProps) {
  const [cityQuery, setCityQuery] = useState('');
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [pastCityMode, setPastCityMode] = useState(false);
  const [cityActiveIdx, setCityActiveIdx] = useState(0);
  const [layersOpen, setLayersOpen] = useState(false);
  const [customGridOpen, setCustomGridOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const layersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setCityMenuOpen(false);
        setPastCityMode(false);
      }
      if (layersRef.current && !layersRef.current.contains(e.target as Node)) {
        setLayersOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCityMenuOpen(false);
        setPastCityMode(false);
        setLayersOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const cityMatches = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    const curatedFirst = allCities.filter((c) => c.tier !== 'unfiltered');
    const pool = q ? allCities : curatedFirst;
    if (!q) return pool.slice(0, 7);
    const prefix: CityLocation[] = [];
    const contains: CityLocation[] = [];
    for (const c of pool) {
      const nameL = c.name.toLowerCase();
      const full = `${nameL} ${c.country.toLowerCase()}`;
      if (nameL.startsWith(q)) prefix.push(c);
      else if (full.includes(q)) contains.push(c);
      if (prefix.length >= 8) break;
    }
    return [...prefix, ...contains].slice(0, 8);
  }, [allCities, cityQuery]);

  const handleChooseCity = (city: CityLocation) => {
    onVerifyCity(city);
    setCityQuery('');
    setCityMenuOpen(false);
    setPastCityMode(false);
  };

  const handlePastCityClick = () => {
    setPastCityMode(true);
    setCityMenuOpen(true);
    setCityActiveIdx(0);
    searchInputRef.current?.focus();
  };

  const rangeLimit = sweep24h ? 720 : 30;
  const rangeStep = sweep24h ? 15 : 1;

  const extraOverlayCount =
    (showParans ? 1 : 0) +
    (showLocalSpace ? 1 : 0) +
    (showTransits ? 1 : 0) +
    (showSensitivityBands ? 1 : 0);

  return (
    <div
      className={`studio-hud ${dossierOpen ? 'studio-hud--dossier-open' : ''}`}
      aria-label="Observatory studio controls"
    >
      {/* Top Row: Left Stack (Search + Past City + Floating Earth Style/Projection Dock) & Center Silk Lens Strip */}
      <div className="studio-hud__top">
        <div className="hud-left-stack">
          <div className="hud-search-row" ref={searchRef}>
            <div className={`hud-search-capsule ${pastCityMode ? 'hud-search-capsule--past' : ''}`}>
              <div className="hud-search-capsule__field">
                <Search size={14} className="hud-search-capsule__icon" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="text"
                  className="hud-search-capsule__input"
                  placeholder={pastCityMode ? 'City you lived in…' : 'Search any city…'}
                  value={cityQuery}
                  aria-label="Search any city on the globe"
                  aria-expanded={cityMenuOpen}
                  onFocus={() => {
                    setCityMenuOpen(true);
                    setCityActiveIdx(0);
                  }}
                  onChange={(e) => {
                    setCityQuery(e.target.value);
                    setCityMenuOpen(true);
                    setCityActiveIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (!cityMenuOpen) return;
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setCityActiveIdx((prev) =>
                        Math.min(prev + 1, Math.max(0, cityMatches.length - 1)),
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setCityActiveIdx((prev) => Math.max(0, prev - 1));
                    } else if (e.key === 'Enter' && cityMatches[cityActiveIdx]) {
                      e.preventDefault();
                      handleChooseCity(cityMatches[cityActiveIdx]);
                    } else if (e.key === 'Escape') {
                      setCityMenuOpen(false);
                      setPastCityMode(false);
                    }
                  }}
                />
                {cityQuery && (
                  <button
                    type="button"
                    className="hud-search-capsule__clear"
                    aria-label="Clear city search"
                    onClick={() => setCityQuery('')}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>

              <span className="hud-search-capsule__sep" aria-hidden="true" />

              <button
                type="button"
                className="hud-surprise-btn"
                onClick={onSpinGlobe}
                aria-label="Surprise Me — Spin the Globe"
                title="Surprise Me — Spin the Globe to a resonant city"
              >
                <Compass size={14} aria-hidden="true" />
                <span className="hud-surprise-btn__text">Surprise</span>
              </button>
            </div>

            <button
              type="button"
              className={`hud-past-city-chip ${pastCityMode ? 'hud-past-city-chip--active' : ''}`}
              onClick={handlePastCityClick}
              title="Test a city you lived in"
              aria-label="Past City — Test a city you lived in"
            >
              <MapPin size={13} aria-hidden="true" />
              <span>Past City</span>
            </button>

            {cityMenuOpen && (
              <div className="hud-city-dropdown folio-scroll" role="listbox">
                {pastCityMode && (
                  <div className="hud-past-banner">
                    <span>Test a city you lived in — verify what lines shaped your story.</span>
                    <button
                      type="button"
                      className="inline-action"
                      onClick={() => {
                        setCityMenuOpen(false);
                        setPastCityMode(false);
                        onOpenLifeMap();
                      }}
                    >
                      Open Life Map
                    </button>
                  </div>
                )}

                {cityMatches.length === 0 ? (
                  <div className="search-empty">
                    No matching city found. Click anywhere on the Earth to inspect coordinates.
                  </div>
                ) : (
                  cityMatches.map((city, idx) => (
                    <button
                      key={city.id}
                      type="button"
                      role="option"
                      aria-selected={idx === cityActiveIdx}
                      className={`search-option ${idx === cityActiveIdx ? 'search-option--active' : ''}`}
                      onMouseEnter={() => setCityActiveIdx(idx)}
                      onClick={() => handleChooseCity(city)}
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

          {/* Whisper-Refined Floating Globe Style (Cosmos | Orbit | Atelier) + 3D | 2D Dock */}
          <div className="hud-stage-dock" aria-label="Earth visual style and projection">
            <div className="stage-seg-group" role="group" aria-label="Globe style">
              {GLOBE_STYLE_OPTIONS.map((opt) => {
                const active = globeStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`stage-seg-btn ${active ? 'stage-seg-btn--active' : ''}`}
                    aria-pressed={active}
                    onClick={() => onChangeGlobeStyle(opt.id)}
                    title={opt.hint}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <span className="stage-dock-sep" aria-hidden="true" />

            <div className="stage-seg-group" role="group" aria-label="Map projection">
              <button
                type="button"
                className={`stage-seg-btn stage-seg-btn--proj mono ${
                  projection === 'globe' ? 'stage-seg-btn--active' : ''
                }`}
                aria-pressed={projection === 'globe'}
                onClick={() => onChangeProjection('globe')}
                title="Photorealistic 3D Earth"
              >
                3D
              </button>
              <button
                type="button"
                className={`stage-seg-btn stage-seg-btn--proj mono ${
                  projection === 'mercator' ? 'stage-seg-btn--active' : ''
                }`}
                aria-pressed={projection === 'mercator'}
                onClick={() => onChangeProjection('mercator')}
                title="2D World Atlas"
              >
                2D
              </button>
            </div>
          </div>
        </div>

        {/* Top-Center Silk Lens Strip (Resonant Life Goals with Gold Underline) */}
        <div className="hud-lens-strip" role="group" aria-label="Planetary line lenses">
          {LIFE_LENS_PRESETS.map((lens) => {
            const active = activeLensId === lens.id;
            return (
              <button
                key={lens.id}
                type="button"
                className={`silk-lens-btn ${active ? 'silk-lens-btn--active' : ''}`}
                aria-pressed={active}
                onClick={() => onSelectLens(lens.id)}
                title={`${LENS_LABELS[lens.id]} — ${lens.subtitle}`}
              >
                {LENS_LABELS[lens.id] ?? lens.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom-Center Slim Single-Row Horological Brass Rail + Calm Upward Layers Menu */}
      <div className="hud-bottom-anchor">
        <div className="hud-rail-wrap" ref={layersRef}>
          {layersOpen && (
            <div
              className="hud-layers-menu folio-scroll"
              role="dialog"
              aria-label="Atlas view, earth style, and astronomical layers"
            >
              {/* View: 3D Earth / 2D Atlas */}
              <div className="layers-group">
                <span className="layers-group__label">View</span>
                <div className="layers-segmented" role="group" aria-label="Map view">
                  <button
                    type="button"
                    className={`layers-seg-btn ${projection === 'globe' ? 'layers-seg-btn--active' : ''}`}
                    aria-pressed={projection === 'globe'}
                    onClick={() => onChangeProjection('globe')}
                  >
                    <Globe size={13} aria-hidden="true" />
                    <span>3D Earth</span>
                  </button>
                  <button
                    type="button"
                    className={`layers-seg-btn ${projection === 'mercator' ? 'layers-seg-btn--active' : ''}`}
                    aria-pressed={projection === 'mercator'}
                    onClick={() => onChangeProjection('mercator')}
                  >
                    <MapIcon size={13} aria-hidden="true" />
                    <span>2D Atlas</span>
                  </button>
                </div>
              </div>

              {/* Earth Style: Cosmos / Orbit / Atelier */}
              <div className="layers-group">
                <span className="layers-group__label">Earth Style</span>
                <div className="layers-segmented layers-segmented--three" role="group" aria-label="Earth visual style">
                  {GLOBE_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`layers-seg-btn ${globeStyle === opt.id ? 'layers-seg-btn--active' : ''}`}
                      aria-pressed={globeStyle === opt.id}
                      onClick={() => onChangeGlobeStyle(opt.id)}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Astronomical Overlays */}
              <div className="layers-group">
                <span className="layers-group__label">Overlays</span>
                <div className="layers-overlay-list">
                  <button
                    type="button"
                    className={`layers-toggle-row ${showTerminator ? 'layers-toggle-row--on' : ''}`}
                    role="switch"
                    aria-checked={showTerminator}
                    onClick={onToggleTerminator}
                  >
                    <span className="layers-toggle-row__left">
                      <Sun size={14} className="layers-toggle-row__icon" aria-hidden="true" />
                      <span>Solar Moment</span>
                    </span>
                    <span
                      className={`layers-switch ${showTerminator ? 'layers-switch--on' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    className={`layers-toggle-row ${showParans ? 'layers-toggle-row--on' : ''}`}
                    role="switch"
                    aria-checked={showParans}
                    onClick={onToggleParans}
                  >
                    <span className="layers-toggle-row__left">
                      <Sparkles size={14} className="layers-toggle-row__icon" aria-hidden="true" />
                      <span>Paran Crossings</span>
                    </span>
                    <span
                      className={`layers-switch ${showParans ? 'layers-switch--on' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    className={`layers-toggle-row ${showLocalSpace ? 'layers-toggle-row--on' : ''}`}
                    role="switch"
                    aria-checked={showLocalSpace}
                    onClick={onToggleLocalSpace}
                  >
                    <span className="layers-toggle-row__left">
                      <Compass size={14} className="layers-toggle-row__icon" aria-hidden="true" />
                      <span>Local Space</span>
                    </span>
                    <span
                      className={`layers-switch ${showLocalSpace ? 'layers-switch--on' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    className={`layers-toggle-row ${showTransits ? 'layers-toggle-row--on' : ''}`}
                    role="switch"
                    aria-checked={showTransits}
                    onClick={onToggleTransits}
                  >
                    <span className="layers-toggle-row__left">
                      <Orbit size={14} className="layers-toggle-row__icon" aria-hidden="true" />
                      <span>2027 Transits</span>
                    </span>
                    <span
                      className={`layers-switch ${showTransits ? 'layers-switch--on' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    className={`layers-toggle-row ${showSensitivityBands ? 'layers-toggle-row--on' : ''}`}
                    role="switch"
                    aria-checked={showSensitivityBands}
                    onClick={onToggleSensitivityBands}
                  >
                    <span className="layers-toggle-row__left">
                      <Layers size={14} className="layers-toggle-row__icon" aria-hidden="true" />
                      <span>Time Bands (±15m)</span>
                    </span>
                    <span
                      className={`layers-switch ${showSensitivityBands ? 'layers-switch--on' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>

              {/* Collapsible Custom Planets & Angles Grid */}
              <div className="layers-group">
                <button
                  type="button"
                  className="layers-disclosure-btn"
                  aria-expanded={customGridOpen}
                  onClick={() => setCustomGridOpen((prev) => !prev)}
                >
                  <span>Planets &amp; Angles</span>
                  <span className="layers-disclosure-btn__meta mono tabular">
                    <span>{visiblePlanets.size * visibleAngles.size} / 40</span>
                    {customGridOpen ? (
                      <ChevronUp size={14} aria-hidden="true" />
                    ) : (
                      <ChevronDown size={14} aria-hidden="true" />
                    )}
                  </span>
                </button>

                {customGridOpen && (
                  <>
                    <div className="hud-planet-grid">
                      {PLANET_ORDER.map((planet) => {
                        const active = visiblePlanets.has(planet);
                        const swatch =
                          theme === 'parchment'
                            ? PARCHMENT_PLANET_COLORS[planet]
                            : PLANET_COLORS[planet].color;
                        return (
                          <button
                            key={planet}
                            type="button"
                            className={`hud-planet-chip ${active ? 'hud-planet-chip--active' : ''}`}
                            aria-pressed={active}
                            onClick={() => onTogglePlanet(planet)}
                          >
                            <span
                              className="hud-planet-chip__dot"
                              style={{ backgroundColor: swatch }}
                              aria-hidden="true"
                            />
                            <span>{planet}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="hud-angle-row">
                      {ANGLE_ORDER.map((angle) => {
                        const active = visibleAngles.has(angle);
                        return (
                          <button
                            key={angle}
                            type="button"
                            className={`hud-angle-chip ${active ? 'hud-angle-chip--active' : ''}`}
                            aria-pressed={active}
                            onClick={() => onToggleAngle(angle)}
                          >
                            <span className="mono">{angle}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Slim Single-Row Instrument Rail */}
          <div className="hud-instrument-rail">
            <div className="rail-time">
              <Clock size={13} className="accent-icon" aria-hidden="true" />
              <span className="rail-time__clock mono tabular">{effectiveLocalTimeLabel}</span>
              <span
                className={`rail-time__offset mono tabular ${
                  timeOffsetMinutes !== 0 ? 'rail-time__offset--shifted' : ''
                }`}
              >
                {formatSignedMinutes(timeOffsetMinutes)}
              </span>
            </div>

            <div className="rail-slider-wrap">
              <span className="rail-slider-edge mono tabular">
                {sweep24h ? '−12h' : '−30m'}
              </span>
              <input
                type="range"
                className="brass-slider"
                aria-label="Live birth time horological scrubber"
                min={-rangeLimit}
                max={rangeLimit}
                step={rangeStep}
                value={Math.max(-rangeLimit, Math.min(rangeLimit, timeOffsetMinutes))}
                onChange={(e) => onChangeTimeOffset(Number(e.target.value))}
              />
              <span className="rail-slider-edge mono tabular">
                {sweep24h ? '+12h' : '+30m'}
              </span>
            </div>

            <button
              type="button"
              className={`rail-mini-btn mono ${sweep24h ? 'rail-mini-btn--active' : ''}`}
              aria-pressed={sweep24h}
              onClick={onToggleSweep24h}
              title="Toggle 24-hour full Earth rotation sweep"
            >
              24h
            </button>

            {timeOffsetMinutes !== 0 && (
              <button
                type="button"
                className="rail-mini-btn"
                onClick={() => onChangeTimeOffset(0)}
                aria-label="Reset time scrubber to exact birth time"
                title="Reset to exact birth time"
              >
                <RotateCcw size={12} aria-hidden="true" />
              </button>
            )}

            <span className="rail-sep" aria-hidden="true" />

            <button
              type="button"
              className={`rail-layers-btn ${layersOpen ? 'rail-layers-btn--open' : ''}`}
              aria-expanded={layersOpen}
              aria-haspopup="dialog"
              onClick={() => setLayersOpen((prev) => !prev)}
            >
              <Layers size={14} className="accent-icon" aria-hidden="true" />
              <span>Layers</span>
              {extraOverlayCount > 0 && (
                <span className="rail-layers-badge mono tabular">+{extraOverlayCount}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
