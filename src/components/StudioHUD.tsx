import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Layers,
  Orbit,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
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
import { isAudioEnabled, toggleAudio } from '../lib/observatoryAudio';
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
  audioEnabled?: boolean;
  onToggleAudio?: () => void;
}

const LENS_LABELS: Record<LifeLensId, string> = {
  highlights: 'Best Fit',
  love: 'Love',
  career: 'Career',
  luck: 'Abundance',
  peace: 'Peace',
  healing: 'Healing',
  'soul-path': 'Soul Path',
  all: 'All 48',
};

const PRIMARY_LENS_IDS: readonly LifeLensId[] = [
  'highlights',
  'love',
  'career',
  'luck',
  'peace',
  'all',
];

const SPECIALTY_LENSES: { id: LifeLensId; glyph: string; label: string }[] = [
  { id: 'healing', glyph: '⚷', label: 'Healing' },
  { id: 'soul-path', glyph: '☊', label: 'Soul Path' },
];

const GLOBE_STYLE_OPTIONS: { id: GlobeStyle; label: string; hint: string }[] = [
  { id: 'cosmos', label: 'Cosmos', hint: 'Midnight obsidian Earth with golden city lights' },
  { id: 'orbit', label: 'Orbit', hint: 'Cloud-swirled Blue Marble orbital Earth' },
  { id: 'atelier', label: 'Atelier', hint: 'Engraved archival ivory vellum & antique bronze' },
];

const TOTAL_LINES_COUNT = PLANET_ORDER.length * ANGLE_ORDER.length;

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
  audioEnabled,
  onToggleAudio,
}: StudioHUDProps) {
  const [cityQuery, setCityQuery] = useState('');
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [cityActiveIdx, setCityActiveIdx] = useState(0);
  const [layersOpen, setLayersOpen] = useState(false);
  const [customGridOpen, setCustomGridOpen] = useState(false);
  const [localAudioOn, setLocalAudioOn] = useState<boolean>(() => isAudioEnabled());
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  );
  const [isNarrowPhone, setIsNarrowPhone] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 560 : false,
  );

  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const layersRef = useRef<HTMLDivElement>(null);

  const effectiveAudioOn = audioEnabled !== undefined ? audioEnabled : localAudioOn;

  const handleToggleAudioClick = () => {
    if (onToggleAudio) {
      onToggleAudio();
    } else {
      setLocalAudioOn(toggleAudio());
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mqTablet = window.matchMedia('(max-width: 1023px)');
    const mqPhone = window.matchMedia('(max-width: 560px)');
    const sync = () => {
      setIsMobileViewport(mqTablet.matches);
      setIsNarrowPhone(mqPhone.matches);
    };
    sync();
    if (typeof mqTablet.addEventListener === 'function') {
      mqTablet.addEventListener('change', sync);
      mqPhone.addEventListener('change', sync);
      return () => {
        mqTablet.removeEventListener('change', sync);
        mqPhone.removeEventListener('change', sync);
      };
    }
    mqTablet.addListener(sync);
    mqPhone.addListener(sync);
    return () => {
      mqTablet.removeListener(sync);
      mqPhone.removeListener(sync);
    };
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setCityMenuOpen(false);
      }
      if (layersRef.current && !layersRef.current.contains(e.target as Node)) {
        setLayersOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCityMenuOpen(false);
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

  const primaryLenses = useMemo(
    () =>
      PRIMARY_LENS_IDS.map((id) => LIFE_LENS_PRESETS.find((l) => l.id === id)).filter(
        (l): l is (typeof LIFE_LENS_PRESETS)[number] => Boolean(l),
      ),
    [],
  );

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

  const activeSpecialtyGlyph =
    activeLensId === 'healing' ? '⚷' : activeLensId === 'soul-path' ? '☊' : null;

  const extraOverlayCount =
    (showParans ? 1 : 0) +
    (showLocalSpace ? 1 : 0) +
    (showTransits ? 1 : 0) +
    (showSensitivityBands ? 1 : 0);

  // Mobile 390x844 rescue: hide bottom controls when the mobile dossier sheet is expanded
  const hideBottomForMobileSheet = isMobileViewport && dossierOpen;

  return (
    <div
      className={`studio-hud ${dossierOpen ? 'studio-hud--dossier-open' : ''}`}
      aria-label="Observatory studio controls"
    >
      {/* Top Row: ONE Whisper-Thin Top-Left Glass Capsule + Crisp Compact Top-Center Lens Strip */}
      <div className="studio-hud__top">
        <div className="hud-search-row" ref={searchRef}>
          <div className="hud-search-capsule">
            <div className="hud-search-capsule__field">
              <Search size={14} className="hud-search-capsule__icon" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="text"
                className="hud-search-capsule__input"
                placeholder="Search or test a past city…"
                value={cityQuery}
                aria-label="Search any city or test a past city"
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

          {cityMenuOpen && (
            <div className="hud-city-dropdown folio-scroll" role="listbox">
              <div className="hud-past-banner">
                <span>Test a past city or explore 291 global destinations.</span>
                <button
                  type="button"
                  className="inline-action"
                  onClick={() => {
                    setCityMenuOpen(false);
                    onOpenLifeMap();
                  }}
                >
                  Life Map
                </button>
              </div>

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

        {/* Top-Center Silk Lens Strip (Crisp 6 primary lenses; Healing ⚷ & Soul Path ☊ live cleanly in Layers) */}
        <div className="hud-lens-strip" role="group" aria-label="Planetary line lenses">
          {primaryLenses.map((lens) => {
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

      {/* Bottom Anchor: Sleek Bottom-Left Minimal Globe Style Pill + Horological Scrubber & Layers Rail */}
      <div
        className={`hud-bottom-anchor ${
          dossierOpen ? 'hud-bottom-anchor--sheet-open' : ''
        }`}
        style={
          hideBottomForMobileSheet
            ? { display: 'none', pointerEvents: 'none' }
            : undefined
        }
      >
        <div
          className="hud-bottom-bar"
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: isMobileViewport ? 'column' : 'row',
            alignItems: isMobileViewport ? 'center' : 'flex-end',
            justifyContent: isMobileViewport ? 'flex-end' : 'flex-start',
            gap: isMobileViewport ? '7px' : '12px',
            pointerEvents: 'none',
          }}
        >
          {/* Relocated Bottom-Left Minimal Globe Style (Cosmos · Orbit · Atelier) + 3D / 2D Capsule */}
          <div
            className="hud-stage-dock hud-style-capsule"
            aria-label="Earth visual style and projection"
            style={{
              flexShrink: 0,
              pointerEvents: 'auto',
              height: isMobileViewport ? '30px' : '34px',
            }}
          >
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

          {/* Slim Single-Row Horological Brass Rail + Calm Upward Layers Menu */}
          <div
            className="hud-rail-wrap"
            ref={layersRef}
            style={{ margin: '0 auto', pointerEvents: 'auto' }}
          >
            {layersOpen && (
              <div
                className="hud-layers-menu folio-scroll"
                role="dialog"
                aria-label="Specialty lenses and astronomical layers"
              >
                {/* Specialty 48-Line Lenses: Healing (Chiron ⚷) & Soul Path (North Node ☊) */}
                <div className="layers-group">
                  <span className="layers-group__label">Specialty Lenses</span>
                  <div
                    className="layers-segmented layers-specialty-row"
                    role="group"
                    aria-label="Specialty planetary lenses"
                  >
                    {SPECIALTY_LENSES.map((spec) => {
                      const active = activeLensId === spec.id;
                      const preset = LIFE_LENS_PRESETS.find((l) => l.id === spec.id);
                      return (
                        <button
                          key={spec.id}
                          type="button"
                          className={`layers-seg-btn layers-specialty-btn ${
                            active
                              ? 'layers-seg-btn--active layers-specialty-btn--active'
                              : ''
                          }`}
                          aria-pressed={active}
                          onClick={() => onSelectLens(spec.id)}
                          title={preset?.subtitle}
                        >
                          <span aria-hidden="true">{spec.glyph}</span>
                          <span>{spec.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Astronomical Overlays (Duplicate 3D/2D & Style controls removed for subtractive clarity) */}
                <div className="layers-group">
                  <span className="layers-group__label">Overlays</span>
                  <div className="layers-overlay-list">
                    <button
                      type="button"
                      className={`layers-toggle-row ${
                        showTerminator ? 'layers-toggle-row--on' : ''
                      }`}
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
                        <Sparkles
                          size={14}
                          className="layers-toggle-row__icon"
                          aria-hidden="true"
                        />
                        <span>Paran Crossings</span>
                      </span>
                      <span
                        className={`layers-switch ${showParans ? 'layers-switch--on' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      className={`layers-toggle-row ${
                        showLocalSpace ? 'layers-toggle-row--on' : ''
                      }`}
                      role="switch"
                      aria-checked={showLocalSpace}
                      onClick={onToggleLocalSpace}
                    >
                      <span className="layers-toggle-row__left">
                        <Compass
                          size={14}
                          className="layers-toggle-row__icon"
                          aria-hidden="true"
                        />
                        <span>Local Space</span>
                      </span>
                      <span
                        className={`layers-switch ${
                          showLocalSpace ? 'layers-switch--on' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      className={`layers-toggle-row ${
                        showTransits ? 'layers-toggle-row--on' : ''
                      }`}
                      role="switch"
                      aria-checked={showTransits}
                      onClick={onToggleTransits}
                    >
                      <span className="layers-toggle-row__left">
                        <Orbit size={14} className="layers-toggle-row__icon" aria-hidden="true" />
                        <span>2026–27 Transits</span>
                      </span>
                      <span
                        className={`layers-switch ${showTransits ? 'layers-switch--on' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      className={`layers-toggle-row ${
                        showSensitivityBands ? 'layers-toggle-row--on' : ''
                      }`}
                      role="switch"
                      aria-checked={showSensitivityBands}
                      onClick={onToggleSensitivityBands}
                    >
                      <span className="layers-toggle-row__left">
                        <Layers size={14} className="layers-toggle-row__icon" aria-hidden="true" />
                        <span>Time Bands (±15m)</span>
                      </span>
                      <span
                        className={`layers-switch ${
                          showSensitivityBands ? 'layers-switch--on' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>

                {/* Collapsible Custom 12-Body × 4-Angle Grid (48 Lines) */}
                <div className="layers-group">
                  <button
                    type="button"
                    className="layers-disclosure-btn"
                    aria-expanded={customGridOpen}
                    onClick={() => setCustomGridOpen((prev) => !prev)}
                  >
                    <span>Planets &amp; Angles</span>
                    <span className="layers-disclosure-btn__meta mono tabular">
                      <span>
                        {visiblePlanets.size * visibleAngles.size} / {TOTAL_LINES_COUNT}
                      </span>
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
                          const palette = PLANET_COLORS[planet];
                          const swatch =
                            theme === 'parchment'
                              ? PARCHMENT_PLANET_COLORS[planet]
                              : palette.color;
                          return (
                            <button
                              key={planet}
                              type="button"
                              className={`hud-planet-chip ${
                                active ? 'hud-planet-chip--active' : ''
                              }`}
                              aria-pressed={active}
                              onClick={() => onTogglePlanet(planet)}
                            >
                              <span
                                className="hud-planet-chip__dot"
                                style={{ backgroundColor: swatch }}
                                aria-hidden="true"
                              />
                              <span>{palette.label}</span>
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
                              className={`hud-angle-chip ${
                                active ? 'hud-angle-chip--active' : ''
                              }`}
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

              <div
                className="rail-slider-wrap"
                style={isNarrowPhone ? { minWidth: '52px' } : undefined}
              >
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

              {!isNarrowPhone && <span className="rail-sep" aria-hidden="true" />}

              {/* Whisper-Quiet Swiss Escapement & Brass Harmonic Chimes Toggle */}
              <button
                type="button"
                className={`rail-mini-btn rail-audio-btn ${
                  effectiveAudioOn ? 'rail-mini-btn--active rail-audio-btn--active' : ''
                }`}
                aria-pressed={effectiveAudioOn}
                onClick={handleToggleAudioClick}
                aria-label={
                  effectiveAudioOn
                    ? 'Turn observatory chimes off'
                    : 'Turn observatory chimes on'
                }
                title={
                  effectiveAudioOn
                    ? 'Observatory chimes on — click to mute'
                    : 'Enable subtle Swiss escapement ticks & brass chimes'
                }
                style={{
                  gap: '5px',
                  whiteSpace: 'nowrap',
                  padding: isNarrowPhone ? '0 7px' : '0 9px',
                }}
              >
                {effectiveAudioOn ? (
                  <Volume2 size={12} aria-hidden="true" />
                ) : (
                  <VolumeX size={12} aria-hidden="true" />
                )}
                {!isNarrowPhone && (
                  <span>{effectiveAudioOn ? 'Chimes On' : 'Chimes Off'}</span>
                )}
              </button>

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
                {activeSpecialtyGlyph && (
                  <span className="rail-layers-badge" aria-hidden="true">
                    {activeSpecialtyGlyph}
                  </span>
                )}
                {extraOverlayCount > 0 && (
                  <span className="rail-layers-badge mono tabular">+{extraOverlayCount}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
