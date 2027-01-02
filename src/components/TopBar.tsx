import {AccountNav} from './AccountNav'
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Download,
  Globe,
  Menu,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { BirthInput, DeltaMinutes } from '../engine/types';
import { CELEBRITY_PRESETS } from '../data/celebrityPresets';

import type { ScenarioRoute } from '../data/scenarioRoutes';

export type AppRoute =
  | import('../data/cityGuides').CityGuide['path']
  | ScenarioRoute['path']
  | '/'
  | '/lines'
  | `/lines/${string}`
  | '/celebrities'
  | `/celebrities/${string}`
  | '/compare-cities'
  | '/compare-cities/lisbon-vs-tokyo'
  | '/compare-cities/tokyo-vs-new-york'
  | '/relocation-chart-calculator'
  | '/birthday-solar-return-map'
  | '/astrocartography-for-love'
  | '/couples-astrocartography'
  | '/best-places-to-live-astrology'
  | '/how-to-read-astrocartography-map'
  | '/astrocartography-angles-explained'
  | '/honeymoon-astrocartography'
  | '/group-astrocartography-trip-planner'
  | '/sample-report'
  | '/vs-astro-com'
  | '/vs-astro-seek'
  | '/methodology'
  | '/help'
  | '/for-digital-nomads';

export type NavRoute = AppRoute;

export type StudioTheme = 'nocturne' | 'parchment';
export type GlobeStyle = 'cosmos' | 'orbit' | 'atelier';
export type AtlasMode = 'arrival' | 'studio';

interface TopBarProps {
  currentRoute: AppRoute | '/lines' | (string & {});
  atlasMode: AtlasMode;
  onNavigate: (route: AppRoute) => void;
  onReturnToArrival: () => void;
  onOpenPoster: () => void;
  theme: StudioTheme;
  onToggleTheme: () => void;
  globeStyle?: GlobeStyle;
  onChangeGlobeStyle?: (style: GlobeStyle) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  activeChartLabel: string;
  birthInput: BirthInput;
  deltaMinutes?: DeltaMinutes;
  editPopoverOpen: boolean;
  onToggleEditPopover: () => void;
}

const NAV_ITEMS: { route: NavRoute; label: string }[] = [
  { route: '/lines', label: 'Lines' },
  { route: '/celebrities', label: 'Archive' },
  { route: '/how-to-read-astrocartography-map', label: 'Guide' },
  { route: '/sample-report', label: 'Sample' },
  { route: '/methodology', label: 'Method' },
  { route: '/help', label: 'Help' },
];

const GLOBE_STYLES: { id: GlobeStyle; label: string }[] = [
  { id: 'cosmos', label: 'Cosmos' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'atelier', label: 'Atelier' },
];

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatEditorialDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
  const [y, m, d] = parts;
  const mon = MONTHS_SHORT[m - 1];
  if (!mon) return isoDate;
  return `${mon} ${d}, ${y}`;
}

function isRouteActive(currentRoute: string, itemRoute: NavRoute): boolean {
  if (currentRoute === itemRoute) return true;
  if (itemRoute === '/lines' && currentRoute.startsWith('/lines/')) return true;
  if (
    itemRoute === '/how-to-read-astrocartography-map' &&
    (currentRoute === '/astrocartography-angles-explained' ||
      currentRoute === '/honeymoon-astrocartography' ||
      currentRoute === '/group-astrocartography-trip-planner')
  ) return true;
  if (itemRoute === '/celebrities' && currentRoute.startsWith('/celebrities/')) return true;
  return false;
}

export function TopBar({
  currentRoute,
  atlasMode,
  onNavigate,
  onReturnToArrival,
  onOpenPoster,
  theme,
  onToggleTheme,
  globeStyle,
  onChangeGlobeStyle,
  audioEnabled,
  onToggleAudio,
  activeChartLabel,
  birthInput,
  deltaMinutes = 0,
  editPopoverOpen,
  onToggleEditPopover,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  );
  const menuRef = useRef<HTMLDivElement>(null);

  const effectiveStyle: GlobeStyle =
    globeStyle ?? (theme === 'parchment' ? 'atelier' : 'cosmos');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setIsCompactViewport(mq.matches);
    sync();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', sync);
      return () => mq.removeEventListener('change', sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [mobileMenuOpen]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, route: NavRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(route as AppRoute);
  };

  const handleBrandClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    if (currentRoute !== '/') {
      onNavigate('/');
    } else if (atlasMode === 'studio') {
      onReturnToArrival();
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const isStudioFloating = currentRoute === '/' && atlasMode === 'studio';
  const isArrivalOverlay = currentRoute === '/' && atlasMode === 'arrival';
  const formattedDate = formatEditorialDate(birthInput.birthDate);

  // Clear chart identity badge: "Your Sky · {City}" for personal charts or "{Preset Name}" for documented skies
  const identityLabel = useMemo(() => {
    const trimmed = activeChartLabel.trim();
    const isPreset = CELEBRITY_PRESETS.some(
      (preset) => preset.name.toLowerCase() === trimmed.toLowerCase(),
    );
    if (isPreset) return trimmed;
    if (trimmed.toLowerCase().startsWith('your sky')) return trimmed;
    const cityShort = (birthInput.city || '').split(',')[0].trim();
    if (cityShort) return `Your Sky · ${cityShort}`;
    return trimmed || 'Your Sky';
  }, [activeChartLabel, birthInput.city]);

  return (
    <header
      ref={menuRef}
      className={`topbar ${isStudioFloating ? 'topbar--floating' : ''} ${
        isArrivalOverlay ? 'topbar--arrival' : ''
      }`}
    >
      <div
        className="topbar__left"
        style={isCompactViewport ? { gap: '8px' } : undefined}
      >
        <a
          href="/"
          className="brand-mark"
          onClick={handleBrandClick}
          aria-label="MapYourStars home"
        >
          <svg
            className="brand-mark__emblem"
            viewBox="0 0 28 28"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            aria-hidden="true"
          >
            <circle cx="14" cy="14" r="11.2" strokeOpacity="0.86" />
            <circle cx="14" cy="14" r="6.8" strokeOpacity="0.45" strokeDasharray="2 2.4" />
            <ellipse
              cx="14"
              cy="14"
              rx="11.2"
              ry="4.2"
              transform="rotate(-24 14 14)"
              strokeOpacity="0.54"
            />
            <path d="M14 1.8v4.2M14 22v4.2M1.8 14h4.2M22 14h4.2" />
            <circle cx="14" cy="14" r="2" fill="currentColor" stroke="none" />
          </svg>
          <span
            className="brand-mark__name"
            style={
              isCompactViewport && isStudioFloating
                ? { fontSize: '15.5px', letterSpacing: '-0.025em' }
                : undefined
            }
          >
            MapYourStars
          </span>
        </a>

        {isStudioFloating && (
          <>
            <span className="topbar__divider" aria-hidden="true" />
            <button
              type="button"
              className={`birth-signature birth-signature--mobile-visible ${
                editPopoverOpen ? 'birth-signature--open' : ''
              }`}
              style={
                isCompactViewport
                  ? {
                      display: 'inline-flex',
                      alignItems: 'center',
                      height: '28px',
                      maxWidth: '124px',
                      padding: '0 8px',
                      border: '1px solid var(--border-brass)',
                      borderRadius: '999px',
                      background: 'var(--bg-surface)',
                      color: 'var(--ink-primary)',
                      minWidth: 0,
                    }
                  : undefined
              }
              onClick={onToggleEditPopover}
              aria-expanded={editPopoverOpen}
              aria-label={`Edit active chart: ${identityLabel}`}
              title="Edit birth date, time, or birthplace"
            >
              <span
                className="birth-signature__name"
                style={
                  isCompactViewport
                    ? { fontSize: '12px', fontFamily: 'var(--font-sans)', fontWeight: 500 }
                    : undefined
                }
              >
                {identityLabel}
              </span>
              {!isCompactViewport && formattedDate && (
                <>
                  <span className="birth-signature__sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="birth-signature__date">{formattedDate}</span>
                </>
              )}
              {deltaMinutes !== 0 && (
                <span
                  className="birth-signature__delta mono tabular"
                  title="Approximate birth-time sensitivity window is active"
                >
                  {deltaMinutes === 'unknown' ? 'Approx' : `±${deltaMinutes}m`}
                </span>
              )}
            </button>
          </>
        )}
      </div>

      <div
        className="topbar__right"
        style={isCompactViewport ? { gap: '8px' } : undefined}
      >
        <nav className="topbar__nav" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = isRouteActive(currentRoute, item.route);
            return (
              <a
                key={item.route}
                href={`${item.route}/`}
                className={`topbar__link ${active ? 'topbar__link--active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, item.route)}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <button
          type="button"
          className={`topbar__icon-btn topbar__audio-btn ${
            audioEnabled ? 'topbar__icon-btn--active' : ''
          }`}
          onClick={onToggleAudio}
          aria-pressed={audioEnabled}
          aria-label={audioEnabled ? 'Mute observatory chimes' : 'Enable subtle observatory chimes'}
          title={audioEnabled ? 'Chimes on' : 'Chimes muted'}
        >
          {audioEnabled ? (
            <Volume2 size={14} aria-hidden="true" />
          ) : (
            <VolumeX size={14} aria-hidden="true" />
          )}
        </button>

        {currentRoute === '/' ? (
          <button
            type="button"
            className="topbar__print-btn"
            aria-label="Share 9:16 sky card"
            onClick={onOpenPoster}
          >
            <Download size={13} aria-hidden="true" />
            <span className="btn__label-desktop">Share Card</span>
            <span className="btn__label-mobile">Share</span>
          </button>
        ) : (
          <button
            type="button"
            className="topbar__print-btn"
            onClick={() => onNavigate('/')}
          >
            <span>Open Atlas</span>
          </button>
        )}

        <AccountNav />
        <button
          type="button"
          className="topbar__menu-btn"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <nav className="mobile-nav-drawer" aria-label="Mobile navigation">
          {isStudioFloating && (
            <button
              type="button"
              className="mobile-nav-drawer__action mobile-nav-drawer__action--accent"
              onClick={() => {
                setMobileMenuOpen(false);
                onToggleEditPopover();
              }}
            >
              <CalendarClock size={15} aria-hidden="true" />
              <span>
                {identityLabel}
                {formattedDate ? ` · ${formattedDate}` : ''}
              </span>
            </button>
          )}

          {NAV_ITEMS.map((item) => {
            const active = isRouteActive(currentRoute, item.route);
            return (
              <a
                key={item.route}
                href={`${item.route}/`}
                className={`topbar__link ${active ? 'topbar__link--active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => handleLinkClick(e, item.route)}
              >
                {item.label}
              </a>
            );
          })}

          {onChangeGlobeStyle ? (
            <div className="mobile-nav-drawer__styles" role="group" aria-label="Globe style">
              <span className="mobile-nav-drawer__styles-label">
                <Globe size={14} aria-hidden="true" />
                <span>Earth Style</span>
              </span>
              <div className="mobile-nav-drawer__styles-pills">
                {GLOBE_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={`chip-btn ${effectiveStyle === st.id ? 'chip-btn--active' : ''}`}
                    aria-pressed={effectiveStyle === st.id}
                    onClick={() => {
                      onChangeGlobeStyle(st.id);
                      setMobileMenuOpen(false);
                    }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="mobile-nav-drawer__action"
              onClick={() => {
                onToggleTheme();
                setMobileMenuOpen(false);
              }}
            >
              <Globe size={15} aria-hidden="true" />
              <span>Atmosphere: {theme === 'nocturne' ? 'Night Cosmos' : 'Atelier Vellum'}</span>
            </button>
          )}

          <button
            type="button"
            className="mobile-nav-drawer__action"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
          >
            {audioEnabled ? (
              <Volume2 size={15} aria-hidden="true" />
            ) : (
              <VolumeX size={15} aria-hidden="true" />
            )}
            <span>Observatory chimes: {audioEnabled ? 'On' : 'Muted'}</span>
          </button>

          {isStudioFloating && (
            <button
              type="button"
              className="mobile-nav-drawer__action"
              onClick={() => {
                setMobileMenuOpen(false);
                onReturnToArrival();
              }}
            >
              Return to arrival story
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
