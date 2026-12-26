import { useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  Download,
  Menu,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { BirthInput } from '../engine/types';

export type AppRoute =
  | '/'
  | '/how-to-read-astrocartography-map'
  | '/sample-report'
  | '/methodology';

export type StudioTheme = 'nocturne' | 'parchment';
export type AtlasMode = 'arrival' | 'studio';

interface TopBarProps {
  currentRoute: AppRoute;
  atlasMode: AtlasMode;
  onNavigate: (route: AppRoute) => void;
  onReturnToArrival: () => void;
  onOpenPoster: () => void;
  theme: StudioTheme;
  onToggleTheme: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  activeChartLabel: string;
  birthInput: BirthInput;
  editPopoverOpen: boolean;
  onToggleEditPopover: () => void;
}

const NAV_ITEMS: { route: AppRoute; label: string }[] = [
  { route: '/', label: 'Atlas' },
  { route: '/how-to-read-astrocartography-map', label: 'How to Read' },
  { route: '/sample-report', label: 'Sample Report' },
  { route: '/methodology', label: 'Methodology' },
];

export function TopBar({
  currentRoute,
  atlasMode,
  onNavigate,
  onReturnToArrival,
  onOpenPoster,
  theme,
  onToggleTheme,
  audioEnabled,
  onToggleAudio,
  activeChartLabel,
  birthInput,
  editPopoverOpen,
  onToggleEditPopover,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, route: AppRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(route);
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

  return (
    <header
      ref={menuRef}
      className={`topbar ${isStudioFloating ? 'topbar--floating' : ''} ${
        isArrivalOverlay ? 'topbar--arrival' : ''
      }`}
    >
      <div className="topbar__left">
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
            strokeWidth="1.25"
            aria-hidden="true"
          >
            <circle cx="14" cy="14" r="11.2" strokeOpacity="0.82" />
            <circle cx="14" cy="14" r="6.8" strokeOpacity="0.45" strokeDasharray="2 2.4" />
            <ellipse cx="14" cy="14" rx="11.2" ry="4.4" transform="rotate(-24 14 14)" strokeOpacity="0.55" />
            <path d="M14 1.8v4.2M14 22v4.2M1.8 14h4.2M22 14h4.2" />
            <circle cx="14" cy="14" r="2.1" fill="currentColor" stroke="none" />
          </svg>
          <span className="brand-mark__name">MapYourStars</span>
        </a>

        {isStudioFloating && (
          <button
            type="button"
            className={`birth-pill ${editPopoverOpen ? 'birth-pill--open' : ''}`}
            onClick={onToggleEditPopover}
            aria-expanded={editPopoverOpen}
            aria-label="Edit active birth chart"
            title="Edit birth date, time, or birthplace"
          >
            <CalendarClock size={14} className="birth-pill__icon" aria-hidden="true" />
            <span className="birth-pill__primary">{activeChartLabel}</span>
            <span className="birth-pill__sep" aria-hidden="true">·</span>
            <span className="birth-pill__meta mono tabular">
              {birthInput.birthDate} {birthInput.birthTime}
            </span>
          </button>
        )}

        <nav className="topbar__nav" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.route}
              href={item.route}
              className={`topbar__link ${currentRoute === item.route ? 'topbar__link--active' : ''}`}
              aria-current={currentRoute === item.route ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, item.route)}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>

      <div className="topbar__right">
        <button
          type="button"
          className="icon-pill"
          onClick={onToggleTheme}
          aria-label={
            theme === 'nocturne'
              ? 'Switch to Parchment engraved atlas theme'
              : 'Switch to Nocturne celestial observatory theme'
          }
          title={theme === 'nocturne' ? 'Parchment theme' : 'Nocturne theme'}
        >
          {theme === 'nocturne' ? <Sun size={14} aria-hidden="true" /> : <Moon size={14} aria-hidden="true" />}
          <span className="icon-pill__text">{theme === 'nocturne' ? 'Parchment' : 'Nocturne'}</span>
        </button>

        <button
          type="button"
          className={`icon-pill icon-pill--square topbar__audio-btn ${audioEnabled ? 'icon-pill--active' : ''}`}
          onClick={onToggleAudio}
          aria-pressed={audioEnabled}
          aria-label={audioEnabled ? 'Mute observatory chimes' : 'Enable subtle observatory chimes'}
          title={audioEnabled ? 'Chimes on' : 'Chimes muted'}
        >
          {audioEnabled ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
        </button>

        {currentRoute === '/' ? (
          <button type="button" className="btn btn--brass btn--sm" onClick={onOpenPoster}>
            <Download size={13} aria-hidden="true" />
            <span className="btn__label-desktop">Export Poster</span>
            <span className="btn__label-mobile">Poster</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--brass btn--sm"
            onClick={() => onNavigate('/')}
          >
            Open 3D Globe
          </button>
        )}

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
              className="mobile-nav-drawer__chart"
              onClick={() => {
                setMobileMenuOpen(false);
                onToggleEditPopover();
              }}
            >
              <CalendarClock size={15} aria-hidden="true" />
              <span>
                Edit chart: {activeChartLabel} ({birthInput.birthDate})
              </span>
            </button>
          )}
          {NAV_ITEMS.map((item) => (
            <a
              key={item.route}
              href={item.route}
              className={`topbar__link ${currentRoute === item.route ? 'topbar__link--active' : ''}`}
              aria-current={currentRoute === item.route ? 'page' : undefined}
              onClick={(e) => handleLinkClick(e, item.route)}
            >
              {item.label}
            </a>
          ))}
          <button
            type="button"
            className="mobile-nav-drawer__audio"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
          >
            {audioEnabled ? <Volume2 size={15} aria-hidden="true" /> : <VolumeX size={15} aria-hidden="true" />}
            <span>Observatory chimes: {audioEnabled ? 'On' : 'Muted'}</span>
          </button>
          {isStudioFloating && (
            <button
              type="button"
              className="mobile-nav-drawer__return"
              onClick={() => {
                setMobileMenuOpen(false);
                onReturnToArrival();
              }}
            >
              Back to welcome story
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
