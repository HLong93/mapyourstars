import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Compass,
  Globe,
  Layers,
  Map as MapIcon,
  Orbit,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { Angle, CityLocation, Planet } from '../engine/types';
import {
  ANGLE_ORDER,
  LIFE_LENS_PRESETS,
  PLANET_COLORS,
  PLANET_ORDER,
  PARCHMENT_PLANET_COLORS,
} from '../data/interpretations';
import type { AtlasProjection } from './AtlasCanvas';
import type { StudioTheme } from './TopBar';

export type LifeLensId = (typeof LIFE_LENS_PRESETS)[number]['id'];

interface StudioHUDProps {
  theme: StudioTheme;
  allCities: CityLocation[];
  onVerifyCity: (city: CityLocation) => void;
  onSpinGlobe: () => void;
  activeLensId: LifeLensId | 'custom';
  onSelectLens: (lensId: LifeLensId) => void;
  visiblePlanets: ReadonlySet<Planet>;
  onTogglePlanet: (planet: Planet) => void;
  visibleAngles: ReadonlySet<Angle>;
  onToggleAngle: (angle: Angle) => void;
  projection: AtlasProjection;
  onToggleProjection: () => void;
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

const LENS_SHORT_LABELS: Record<LifeLensId, string> = {
  highlights: 'Highlights',
  love: 'Love',
  career: 'Career',
  luck: 'Luck',
  peace: 'Peace',
  all: 'All 40',
};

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
  allCities,
  onVerifyCity,
  onSpinGlobe,
  activeLensId,
  onSelectLens,
  visiblePlanets,
  onTogglePlanet,
  visibleAngles,
  onToggleAngle,
  projection,
  onToggleProjection,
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
  const [cityActiveIdx, setCityActiveIdx] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setCityMenuOpen(false);
      }
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFiltersOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCityMenuOpen(false);
        setFiltersOpen(false);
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
  };

  const rangeLimit = sweep24h ? 720 : 30;
  const rangeStep = sweep24h ? 15 : 1;

  return (
    <div
      className={`studio-hud ${dossierOpen ? 'studio-hud--dossier-open' : ''}`}
      aria-label="Observatory studio controls"
    >
      {/* Top Row: Left Verify City + Spin | Center Life Lens Pill Bar */}
      <div className="studio-hud__top">
        {/* Top-Left: Verify Any City + Spin the Globe */}
        <div className="hud-search-group" ref={searchRef}>
          <div className="hud-city-search">
            <Search size={14} className="hud-city-search__icon" aria-hidden="true" />
            <input
              type="text"
              className="hud-city-search__input"
              placeholder="Verify any city..."
              value={cityQuery}
              aria-label="Verify any city on the globe"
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
                }
              }}
            />
            {cityQuery && (
              <button
                type="button"
                className="hud-city-search__clear"
                aria-label="Clear city search"
                onClick={() => setCityQuery('')}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            className="hud-spin-btn"
            onClick={onSpinGlobe}
            title="Spin the globe to discover a surprising high-affinity destination"
          >
            <Orbit size={14} aria-hidden="true" />
            <span>Spin the Globe</span>
          </button>

          {cityMenuOpen && (
            <div className="hud-city-dropdown obs-scroll" role="listbox">
              {cityMatches.length === 0 ? (
                <div className="search-empty">No matching city found. Click anywhere on the globe to inspect coordinates.</div>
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

        {/* Top-Center: Life Lens Pill Bar + Granular Filter Popover */}
        <div className="hud-lens-wrap" ref={filterRef}>
          <div className="hud-lens-bar" role="group" aria-label="Life Lens line presets">
            {LIFE_LENS_PRESETS.map((lens) => {
              const active = activeLensId === lens.id;
              return (
                <button
                  key={lens.id}
                  type="button"
                  className={`lens-pill ${active ? 'lens-pill--active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onSelectLens(lens.id)}
                  title={`${lens.label} — ${lens.subtitle}`}
                >
                  {LENS_SHORT_LABELS[lens.id] ?? lens.label}
                </button>
              );
            })}
            <span className="hud-lens-bar__sep" aria-hidden="true" />
            <button
              type="button"
              className={`lens-pill lens-pill--icon ${
                filtersOpen || activeLensId === 'custom' ? 'lens-pill--active' : ''
              }`}
              aria-expanded={filtersOpen}
              aria-label="Customize visible planets and angles"
              title="Customize planets & angles"
              onClick={() => setFiltersOpen((prev) => !prev)}
            >
              <SlidersHorizontal size={13} aria-hidden="true" />
            </button>
          </div>

          {filtersOpen && (
            <div className="hud-filter-popover" role="dialog" aria-label="Custom planetary lines">
              <div className="hud-filter-popover__head">
                <span>Custom planetary lines</span>
                <span className="mono tabular">
                  {visiblePlanets.size * visibleAngles.size} / 40
                </span>
              </div>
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
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Center: Horological Brass Scrubber & Layer Dock */}
      <div className="hud-bottom-dock">
        <div className="scrubber-bar">
          <div className="scrubber-bar__meta">
            <Clock size={13} className="accent-icon" aria-hidden="true" />
            <span className="scrubber-bar__time mono tabular">{effectiveLocalTimeLabel}</span>
            <span
              className={`scrubber-bar__offset mono tabular ${
                timeOffsetMinutes !== 0 ? 'scrubber-bar__offset--shifted' : ''
              }`}
            >
              {formatSignedMinutes(timeOffsetMinutes)}
            </span>
          </div>

          <div className="scrubber-bar__track-wrap">
            <span className="scrubber-bar__edge mono tabular">
              {sweep24h ? '-12h' : '-30m'}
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
            <span className="scrubber-bar__edge mono tabular">
              {sweep24h ? '+12h' : '+30m'}
            </span>
          </div>

          <div className="scrubber-bar__actions">
            <button
              type="button"
              className={`layer-pill layer-pill--xs ${sweep24h ? 'layer-pill--active' : ''}`}
              aria-pressed={sweep24h}
              onClick={onToggleSweep24h}
              title="Toggle 24-hour full Earth rotation sweep"
            >
              24h
            </button>
            {timeOffsetMinutes !== 0 && (
              <button
                type="button"
                className="layer-pill layer-pill--xs"
                onClick={() => onChangeTimeOffset(0)}
                aria-label="Reset time scrubber to exact birth time"
                title="Reset to exact birth time"
              >
                <RotateCcw size={11} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="layer-dock" role="group" aria-label="Astronomical map layers">
          <button
            type="button"
            className="layer-pill layer-pill--proj"
            onClick={onToggleProjection}
            title={
              projection === 'globe'
                ? 'Switch to flat 2D Engraved Atlas'
                : 'Switch to interactive 3D Celestial Globe'
            }
          >
            {projection === 'globe' ? (
              <Globe size={13} aria-hidden="true" />
            ) : (
              <MapIcon size={13} aria-hidden="true" />
            )}
            <span className="layer-pill__proj-full">
              {projection === 'globe' ? '3D Globe' : '2D Atlas'}
            </span>
            <span className="layer-pill__proj-short">
              {projection === 'globe' ? '3D' : '2D'}
            </span>
          </button>

          <span className="layer-dock__sep" aria-hidden="true" />

          <button
            type="button"
            className={`layer-pill ${showTerminator ? 'layer-pill--active' : ''}`}
            aria-pressed={showTerminator}
            onClick={onToggleTerminator}
            title="Birth-moment Solar Terminator day/night shadow"
          >
            <Sun size={13} aria-hidden="true" />
            <span>Sun</span>
          </button>

          <button
            type="button"
            className={`layer-pill ${showParans ? 'layer-pill--active' : ''}`}
            aria-pressed={showParans}
            onClick={onToggleParans}
            title="Planetary Paran latitude crossing nodes"
          >
            <Sparkles size={13} aria-hidden="true" />
            <span>Parans</span>
          </button>

          <button
            type="button"
            className={`layer-pill ${showLocalSpace ? 'layer-pill--active' : ''}`}
            aria-pressed={showLocalSpace}
            onClick={onToggleLocalSpace}
            title="Local Space horizon azimuth compass rays"
          >
            <Compass size={13} aria-hidden="true" />
            <span>Local</span>
          </button>

          <button
            type="button"
            className={`layer-pill ${showTransits ? 'layer-pill--active' : ''}`}
            aria-pressed={showTransits}
            onClick={onToggleTransits}
            title="2027 outer-planet live transit lines"
          >
            <Orbit size={13} aria-hidden="true" />
            <span>2027</span>
          </button>

          <button
            type="button"
            className={`layer-pill ${showSensitivityBands ? 'layer-pill--active' : ''}`}
            aria-pressed={showSensitivityBands}
            onClick={onToggleSensitivityBands}
            title="Birth-time uncertainty corridor bands (±15m)"
          >
            <Layers size={13} aria-hidden="true" />
            <span>Bands</span>
          </button>
        </div>
      </div>
    </div>
  );
}
