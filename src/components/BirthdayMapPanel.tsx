import { useEffect, useMemo } from 'react';
import {
  Clock,
  Compass,
  FileText,
  Globe,
  MapPin,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type {
  BirthdayCityResult,
  CityLocation,
  SolarReturnResult,
  ZodiacSign,
} from '../engine/types';
import {
  ZODIAC_SIGNS,
  computeBirthdayCities,
  computeSolarReturnUtc,
  formatUtcInTimeZone,
} from '../engine';
import { PLANET_COLORS, PLANET_GLYPHS } from '../data/interpretations';

export type BirthdayFocusMode = 'overall' | 'love' | 'career' | 'abundance' | 'peace';

export interface BirthdayMapPanelProps {
  open: boolean;
  onClose: () => void;
  natalUtc: Date;
  chartLabel: string;
  cities: CityLocation[];
  selectedYear: number;
  onChangeYear: (year: number) => void;
  focus: BirthdayFocusMode;
  onChangeFocus: (focus: BirthdayFocusMode) => void;
  solarReturn: SolarReturnResult | null;
  birthdayCities: BirthdayCityResult[];
  showingSolarLinesOnGlobe: boolean;
  onToggleSolarLinesOnGlobe: () => void;
  onSelectBirthdayCity: (city: CityLocation) => void;
  onOpenMonographBirthday?: () => void;
}

const YEAR_OPTIONS = [2026, 2027, 2028] as const;

const FOCUS_OPTIONS: readonly { id: BirthdayFocusMode; label: string }[] = [
  { id: 'overall', label: 'Overall' },
  { id: 'love', label: 'Love' },
  { id: 'career', label: 'Career' },
  { id: 'abundance', label: 'Abundance' },
  { id: 'peace', label: 'Peace' },
] as const;

const ZODIAC_GLYPHS: Record<ZodiacSign, string> = {
  Aries: '♈',
  Taurus: '♉',
  Gemini: '♊',
  Cancer: '♋',
  Leo: '♌',
  Virgo: '♍',
  Libra: '♎',
  Scorpio: '♏',
  Sagittarius: '♐',
  Capricorn: '♑',
  Aquarius: '♒',
  Pisces: '♓',
};

function formatUtcTimestamp(date: Date): string {
  const y = date.getUTCFullYear();
  const mo = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const h = String(date.getUTCHours()).padStart(2, '0');
  const m = String(date.getUTCMinutes()).padStart(2, '0');
  return `${y}-${mo}-${d} ${h}:${m} UTC`;
}

function formatSunZodiacPosition(lonDeg: number): string {
  const norm = ((lonDeg % 360) + 360) % 360;
  const signIdx = Math.floor(norm / 30) % 12;
  const degFloat = norm - signIdx * 30;
  const deg = Math.floor(degFloat);
  const min = Math.floor((degFloat - deg) * 60);
  const sign = ZODIAC_SIGNS[signIdx] ?? 'Aries';
  return `${deg}°${String(min).padStart(2, '0')}' ${sign} ${ZODIAC_GLYPHS[sign]}`;
}

function formatCityLifestyleBrief(city: CityLocation): string | null {
  const parts: string[] = [];
  if (city.climateGroup === 'warm') parts.push('Warm');
  else if (city.climateGroup === 'cool') parts.push('Cool');
  else if (city.climateGroup === 'four-seasons') parts.push('4 Seasons');

  if (city.terrain === 'coastal') parts.push('Coastal');
  else if (city.terrain === 'mountain') parts.push('Mountain');
  else if (city.terrain === 'sanctuary') parts.push('Sanctuary');
  else if (city.terrain === 'metropolis') parts.push('Metropolis');

  if (city.walkableSafe) parts.push('Walkable');
  return parts.length > 0 ? parts.join(' · ') : null;
}

const BIRTHDAY_PANEL_STYLES = `
.mys-bday-layer {
  position: fixed;
  top: calc(var(--topbar-height) + 12px);
  right: 16px;
  bottom: 16px;
  width: min(452px, calc(100vw - 32px));
  z-index: 62;
  display: flex;
  pointer-events: auto;
}

.mys-bday-card {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--bg-panel-solid);
  background-image: var(--surface-sheen);
  border: 1px solid var(--border-brass-strong);
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-modal), var(--glass-specular-strong);
  overflow: hidden;
}

.mys-bday-head {
  flex-shrink: 0;
  padding: 15px 18px 13px;
  border-bottom: 0.5px solid var(--border-brass);
  background: var(--monograph-cover-bg);
  color: #f7f1e6;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.mys-bday-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #e4c17a;
}

.mys-bday-title {
  margin: 5px 0 0;
  font-family: var(--font-display);
  font-size: 20.5px;
  font-weight: 500;
  line-height: 1.15;
  color: #f7f1e6;
}

.mys-bday-sub {
  margin: 5px 0 0;
  font-family: var(--font-serif);
  font-style: italic;
  font-size: 13.5px;
  line-height: 1.4;
  color: rgba(247, 241, 230, 0.8);
}

.mys-bday-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 18px 18px;
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.mys-bday-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.mys-bday-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.mys-bday-label {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-muted);
}

.mys-bday-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.mys-bday-pill {
  height: 29px;
  padding: 0 11px;
  border-radius: var(--radius-pill);
  border: 0.5px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--ink-secondary);
  font-size: 11.8px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease;
}

.mys-bday-pill:hover {
  border-color: var(--border-brass-strong);
  color: var(--ink-primary);
}

.mys-bday-pill--active {
  border-color: var(--brass);
  background: var(--bg-active);
  color: var(--brass);
}

.mys-bday-instant {
  padding: 11px 13px;
  border-radius: var(--radius-sm);
  background: var(--bg-surface-luxe);
  border: 0.5px solid var(--border-brass-hairline);
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.mys-bday-instant__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.mys-bday-instant__tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--brass);
}

.mys-bday-instant__utc {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-primary);
}

.mys-bday-instant__deg {
  font-size: 11.2px;
  color: var(--ink-muted);
}

.mys-bday-instant__hint {
  margin: 0;
  font-size: 11.2px;
  line-height: 1.4;
  color: var(--ink-muted);
}

.mys-bday-overlay-btn {
  width: 100%;
  justify-content: center;
  gap: 8px;
}

.mys-bday-list-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-top: 2px;
}

.mys-bday-list-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 17.5px;
  font-weight: 500;
  color: var(--ink-primary);
}

.mys-bday-list-hint {
  font-size: 11px;
  color: var(--ink-muted);
}

.mys-bday-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.mys-bday-city {
  width: 100%;
  text-align: left;
  padding: 12px 13px;
  border-radius: var(--radius-sm);
  border: 0.5px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--ink-primary);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: border-color 160ms var(--ease-luxury), background-color 160ms var(--ease-luxury),
    transform 160ms var(--ease-luxury);
}

.mys-bday-city:hover {
  border-color: var(--brass);
  background: var(--bg-hover);
  transform: translateY(-1px);
}

.mys-bday-city--lead {
  background: var(--lead-card-bg);
  border-color: var(--border-brass-strong);
}

.mys-bday-city__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.mys-bday-city__rank-name {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.mys-bday-city__rank {
  font-size: 11px;
  color: var(--brass);
  font-weight: 600;
}

.mys-bday-city__name {
  font-family: var(--font-serif);
  font-size: 17.5px;
  font-weight: 500;
  color: var(--ink-primary);
  line-height: 1.15;
}

.mys-bday-city__country {
  font-size: 11.5px;
  color: var(--ink-muted);
}

.mys-bday-city__score {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex-shrink: 0;
}

.mys-bday-city__num {
  font-family: var(--font-display);
  font-size: 21px;
  font-weight: 500;
  line-height: 1;
  color: var(--brass);
}

.mys-bday-city__score-lbl {
  font-size: 9.5px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--ink-muted);
}

.mys-bday-city__badges {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.mys-bday-city__clock {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 7px 10px;
  border-radius: var(--radius-xs);
  border: 0.5px solid var(--border-brass-hairline);
  background: var(--bg-panel-solid);
}

.mys-bday-city__clock-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.mys-bday-city__clock-dt {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.2px;
  font-weight: 600;
  color: var(--ink-primary);
}

.mys-bday-city__day-shift {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: var(--radius-pill);
  border: 0.5px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--ink-muted);
  font-size: 10.2px;
  line-height: 1.35;
}

.mys-bday-city__day-shift--cross {
  border-color: var(--border-brass-strong);
  background: var(--tone-medium-bg);
  color: var(--tone-medium);
  font-weight: 600;
}

.mys-bday-city__clock-tz {
  font-size: 10.8px;
  line-height: 1.35;
  color: var(--ink-muted);
  word-break: break-word;
}

.mys-bday-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  border: 0.5px solid var(--border-brass);
  background: var(--bg-panel-solid);
  font-size: 11px;
  color: var(--ink-primary);
}

.mys-bday-city__headline {
  font-family: var(--font-serif);
  font-size: 14.5px;
  font-weight: 500;
  color: var(--ink-primary);
  line-height: 1.3;
}

.mys-bday-city__theme {
  margin: 0;
  font-size: 12px;
  line-height: 1.46;
  color: var(--ink-secondary);
}

.mys-bday-city__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--ink-muted);
  padding-top: 3px;
}

.mys-bday-city__fly {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--brass);
  font-weight: 500;
}

.mys-bday-foot {
  flex-shrink: 0;
  padding: 11px 18px 12px;
  border-top: 0.5px solid var(--border-hairline);
  background: var(--bg-panel-solid);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mys-bday-foot__note {
  margin: 0;
  font-size: 10.8px;
  line-height: 1.42;
  color: var(--ink-muted);
}

@media (max-width: 1023px) {
  .mys-bday-layer {
    inset: 0;
    top: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    padding: 12px;
    background: var(--bg-backdrop);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    align-items: flex-end;
    justify-content: center;
    z-index: var(--z-modal);
  }

  .mys-bday-card {
    max-width: 560px;
    height: auto;
    max-height: 88dvh;
  }
}

@media (max-width: 560px) {
  .mys-bday-layer {
    padding: 8px;
  }

  .mys-bday-head {
    padding: 12px 14px 11px;
  }

  .mys-bday-title {
    font-size: 18px;
  }

  .mys-bday-body {
    padding: 11px 14px 14px;
  }

  .mys-bday-foot {
    padding: 10px 14px;
  }
}
`;

export function BirthdayMapPanel({
  open,
  onClose,
  natalUtc,
  chartLabel,
  cities,
  selectedYear,
  onChangeYear,
  focus,
  onChangeFocus,
  solarReturn,
  birthdayCities,
  showingSolarLinesOnGlobe,
  onToggleSolarLinesOnGlobe,
  onSelectBirthdayCity,
  onOpenMonographBirthday,
}: BirthdayMapPanelProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const fallbackSolarReturn = useMemo(() => {
    if (!open || solarReturn) return null;
    try {
      return computeSolarReturnUtc(natalUtc, selectedYear);
    } catch {
      return null;
    }
  }, [open, solarReturn, natalUtc, selectedYear]);

  const effectiveSolarReturn = solarReturn ?? fallbackSolarReturn;

  const effectiveBirthdayCities = useMemo(() => {
    if (!open) return [];
    if (birthdayCities.length > 0) return birthdayCities;
    if (!effectiveSolarReturn || cities.length === 0) return [];
    return computeBirthdayCities(effectiveSolarReturn, cities, focus);
  }, [open, birthdayCities, effectiveSolarReturn, cities, focus]);

  if (!open) return null;

  const topFive = effectiveBirthdayCities.slice(0, 5);
  const yearChoices = YEAR_OPTIONS.includes(selectedYear as (typeof YEAR_OPTIONS)[number])
    ? [...YEAR_OPTIONS]
    : [...YEAR_OPTIONS, selectedYear].sort((a, b) => a - b);

  return (
    <div
      className="mys-bday-layer"
      role="dialog"
      aria-modal="false"
      aria-labelledby="birthday-map-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <style>{BIRTHDAY_PANEL_STYLES}</style>
      <aside className="mys-bday-card">
        {/* Van Cleef "Lucky Day" Inspired Observatory Header */}
        <header className="mys-bday-head">
          <div style={{ minWidth: 0 }}>
            <div className="mys-bday-eyebrow mono">
              <Sun size={11} aria-hidden="true" />
              <span>Relocated Solar Return · {chartLabel || 'Your Sky'}</span>
            </div>
            <h2 id="birthday-map-title" className="mys-bday-title">
              Where Should You Spend Your Next Birthday?
            </h2>
            <p className="mys-bday-sub">
              Align Earth under the exact minute your Sun returns—resetting the tone of your next
              twelve months.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            style={{ color: '#f7f1e6' }}
            aria-label="Close Birthday Map panel"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Controls & Top 5 Birthday Destinations */}
        <div className="mys-bday-body obs-scroll">
          <div className="mys-bday-controls">
            {/* Year Selector */}
            <div className="mys-bday-row">
              <span className="mys-bday-label mono">Solar Return Year</span>
              <div className="mys-bday-pills" role="group" aria-label="Choose birthday year">
                {yearChoices.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    className={`mys-bday-pill mono tabular ${
                      selectedYear === yr ? 'mys-bday-pill--active' : ''
                    }`}
                    aria-pressed={selectedYear === yr}
                    onClick={() => onChangeYear(yr)}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>

            {/* 5 Focus Pills */}
            <div className="mys-bday-row">
              <span className="mys-bday-label mono">Year Intention</span>
              <div className="mys-bday-pills" role="group" aria-label="Choose birthday focus">
                {FOCUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`mys-bday-pill ${focus === opt.id ? 'mys-bday-pill--active' : ''}`}
                    aria-pressed={focus === opt.id}
                    onClick={() => onChangeFocus(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Exact Solar Return UTC Moment & 3D Globe Overlay Toggle */}
          <section className="mys-bday-instant" aria-label="Exact Solar Return UTC moment">
            <div className="mys-bday-instant__top">
              <span className="mys-bday-instant__tag mono">
                <Sparkles size={11} aria-hidden="true" />
                <span>Exact Solar Return Moment</span>
              </span>
              {effectiveSolarReturn && (
                <span className="mys-bday-instant__deg mono tabular">
                  ☉ {formatSunZodiacPosition(effectiveSolarReturn.natalSunLon)}
                </span>
              )}
            </div>

            <div className="mys-bday-instant__utc mono tabular">
              {effectiveSolarReturn
                ? formatUtcTimestamp(effectiveSolarReturn.returnUtc)
                : 'Computing exact solar degree…'}
            </div>

            <p className="mys-bday-instant__hint">
              Each city card converts this same UTC instant into its local IANA time zone (24-hour
              clock) and flags any calendar-day shift vs. UTC.
            </p>

            <button
              type="button"
              className={`btn btn--sm mys-bday-overlay-btn ${
                showingSolarLinesOnGlobe ? 'btn--brass' : ''
              }`}
              aria-pressed={showingSolarLinesOnGlobe}
              onClick={onToggleSolarLinesOnGlobe}
            >
              <Globe size={14} aria-hidden="true" />
              <span>
                {showingSolarLinesOnGlobe
                  ? 'Solar Return Lines Active on 3D Earth'
                  : 'Overlay Solar Return Lines on 3D Earth'}
              </span>
            </button>
          </section>

          {/* Top 5 Ranked Birthday Cities */}
          <div className="mys-bday-list-head">
            <h3 className="mys-bday-list-title">Top 5 Birthday Destinations ({selectedYear})</h3>
            <span className="mys-bday-list-hint mono tabular">
              of {cities.length} curated cities
            </span>
          </div>

          <div className="mys-bday-list">
            {topFive.map((item, idx) => {
              const dom = item.dominantLine;
              const palette = dom ? PLANET_COLORS[dom.planet] : null;
              const lifestyle = formatCityLifestyleBrief(item.city);
              const localReturn = effectiveSolarReturn
                ? formatUtcInTimeZone(effectiveSolarReturn.returnUtc, item.city.tz)
                : null;
              return (
                <button
                  key={item.city.id}
                  type="button"
                  className={`mys-bday-city ${idx === 0 ? 'mys-bday-city--lead' : ''}`}
                  onClick={() => onSelectBirthdayCity(item.city)}
                >
                  <div className="mys-bday-city__top">
                    <div className="mys-bday-city__rank-name">
                      <span className="mys-bday-city__rank mono tabular">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div>
                        <div className="mys-bday-city__name">{item.city.name}</div>
                        <div className="mys-bday-city__country">{item.city.country}</div>
                      </div>
                    </div>
                    <div className="mys-bday-city__score">
                      <span className="mys-bday-city__num tabular">{item.birthdayScore}</span>
                      <span className="mys-bday-city__score-lbl mono">Solar Score</span>
                    </div>
                  </div>

                  {localReturn && (
                    <div className="mys-bday-city__clock">
                      <div className="mys-bday-city__clock-row">
                        <span className="mys-bday-city__clock-dt mono tabular">
                          <Clock size={11} aria-hidden="true" />
                          <span>
                            {localReturn.hasValidTimeZone
                              ? localReturn.localDateTime
                              : localReturn.utcDateTime}
                          </span>
                        </span>
                        <span
                          className={`mys-bday-city__day-shift mono ${
                            localReturn.hasValidTimeZone && localReturn.dayOffsetFromUtc !== 0
                              ? 'mys-bday-city__day-shift--cross'
                              : ''
                          }`}
                        >
                          {localReturn.hasValidTimeZone
                            ? localReturn.dayShiftLabel
                            : 'UTC only'}
                        </span>
                      </div>
                      {localReturn.hasValidTimeZone && (
                        <div className="mys-bday-city__clock-tz mono tabular">
                          {localReturn.timeZone}{' '}
                          <span style={{ whiteSpace: 'nowrap' }}>({localReturn.offsetLabel})</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mys-bday-city__badges">
                    <span className="mys-bday-badge">
                      <Compass size={11} className="accent-icon" aria-hidden="true" />
                      <span>
                        {ZODIAC_GLYPHS[item.relocatedAscSign]} {item.relocatedAscSign} Rising Year
                      </span>
                    </span>
                    {dom && palette && (
                      <span
                        className="mys-bday-badge mono tabular"
                        style={{ borderColor: palette.color }}
                      >
                        <span style={{ color: palette.color }}>{PLANET_GLYPHS[dom.planet]}</span>
                        <span>
                          {palette.label} {dom.angle} · {Math.round(dom.distanceKm)} km
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="mys-bday-city__headline">{item.headline}</div>
                  <p className="mys-bday-city__theme">{item.theme}</p>

                  <div className="mys-bday-city__foot">
                    <span>{lifestyle ?? item.city.continent ?? 'Relocated solar year'}</span>
                    <span className="mys-bday-city__fly">
                      <MapPin size={11} aria-hidden="true" />
                      <span>Fly to {item.city.name}</span>
                    </span>
                  </div>
                </button>
              );
            })}

            {topFive.length === 0 && (
              <div className="empty-state">
                <p>No cities loaded yet to score your {selectedYear} Solar Return.</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer & Monograph Chapter VI Link */}
        <footer className="mys-bday-foot">
          {onOpenMonographBirthday && (
            <button
              type="button"
              className="btn btn--brass btn--sm btn--full"
              onClick={onOpenMonographBirthday}
            >
              <FileText size={13} aria-hidden="true" />
              <span>Read Chapter VI — Birthday Solar Return in Monograph</span>
            </button>
          )}
          <p className="mys-bday-foot__note">
            Computed and formatted privately in your browser using 40-step VSOP87 solar ecliptic
            longitude convergence (&lt; 0.001°) and each city’s IANA time zone. For symbolic
            self-reflection only.
          </p>
        </footer>
      </aside>
    </div>
  );
}

export default BirthdayMapPanel;
