import type { GlobeStyle } from './TopBar';

interface ArrivalGlobeBackdropProps {
  globeStyle: GlobeStyle;
  className?: string;
}

/**
 * Zero-WebGL, zero-rAF, zero-network celestial backdrop shown immediately on Arrival
 * while mobile visitors keep the main thread completely unblocked and while desktop
 * visitors wait for the lazy Three.js planetarium chunk.
 */
export function ArrivalGlobeBackdrop({
  globeStyle,
  className = '',
}: ArrivalGlobeBackdropProps) {
  const isAtelier = globeStyle === 'atelier';
  const brass = isAtelier ? '#8A662A' : '#E8C886';
  const rimStart = isAtelier ? '#9C7B48' : '#3B78D6';
  const rimEnd = isAtelier ? '#D5C3A5' : '#09152E';
  const oceanFill = isAtelier
    ? 'radial-gradient(circle at 38% 32%, #F7F1E6 0%, #EBE1CE 58%, #DCD0B8 100%)'
    : globeStyle === 'orbit'
      ? 'radial-gradient(circle at 35% 30%, #1B4E8A 0%, #0A2145 55%, #040C1E 100%)'
      : 'radial-gradient(circle at 36% 28%, #0E2754 0%, #050E24 58%, #020612 100%)';

  return (
    <div
      className={`arrival-globe-backdrop arrival-globe-backdrop--${globeStyle} ${className}`}
      aria-hidden="true"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: isAtelier
          ? 'radial-gradient(ellipse at 52% 48%, #F6EFE3 0%, #EFE6D6 68%, #E7DCC8 100%)'
          : 'radial-gradient(ellipse at 60% 48%, #091328 0%, #040813 58%, #02040B 100%)',
      }}
    >
      {/* Subtle atmospheric ambient halo behind the globe silhouette */}
      <div
        className="arrival-globe-backdrop__orb"
        style={{
          background: oceanFill,
          border: isAtelier
            ? '1px solid rgba(138, 102, 42, 0.28)'
            : '1px solid rgba(124, 174, 245, 0.24)',
        }}
      >
        <svg
          className="arrival-globe-backdrop__svg"
          viewBox="0 0 400 400"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="mys-limb-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={rimStart} stopOpacity={isAtelier ? 0.42 : 0.65} />
              <stop offset="55%" stopColor={brass} stopOpacity={isAtelier ? 0.22 : 0.32} />
              <stop offset="100%" stopColor={rimEnd} stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Concentric astrolabe bezel rings */}
          <circle cx="200" cy="200" r="192" stroke={brass} strokeOpacity="0.22" strokeWidth="1" />
          <circle cx="200" cy="200" r="178" stroke={brass} strokeOpacity="0.34" strokeWidth="0.9" />
          <circle cx="200" cy="200" r="168" stroke="url(#mys-limb-grad)" strokeWidth="1.6" />

          {/* Subtle meridian & parallel graticule arcs */}
          <ellipse cx="200" cy="200" rx="168" ry="52" stroke={brass} strokeOpacity="0.16" strokeWidth="0.75" />
          <ellipse cx="200" cy="200" rx="168" ry="110" stroke={brass} strokeOpacity="0.12" strokeWidth="0.75" />
          <ellipse cx="200" cy="200" rx="68" ry="168" stroke={brass} strokeOpacity="0.15" strokeWidth="0.75" />
          <ellipse cx="200" cy="200" rx="126" ry="168" stroke={brass} strokeOpacity="0.12" strokeWidth="0.75" />

          {/* Three gossamer planetary line arcs (Sun, Venus, Mercury) */}
          <path
            d="M 118 54 C 152 132, 162 246, 134 348"
            stroke={isAtelier ? '#9A630A' : '#F4C86A'}
            strokeOpacity={isAtelier ? 0.56 : 0.72}
            strokeWidth="1.35"
          />
          <path
            d="M 64 114 C 146 122, 232 198, 286 336"
            stroke={isAtelier ? '#A83A5A' : '#F08CA8'}
            strokeOpacity={isAtelier ? 0.48 : 0.62}
            strokeWidth="1.15"
            strokeDasharray="6 4"
          />
          <path
            d="M 278 52 C 254 146, 258 240, 294 334"
            stroke={isAtelier ? '#196D7C' : '#72D6E8'}
            strokeOpacity={isAtelier ? 0.44 : 0.58}
            strokeWidth="1.05"
          />

          {/* Subtle cardinal diamonds */}
          <polygon points="200,3 204,8 200,13 196,8" fill={brass} fillOpacity="0.78" />
          <polygon points="200,387 204,392 200,397 196,392" fill={brass} fillOpacity="0.56" />
          <polygon points="3,200 8,196 13,200 8,204" fill={brass} fillOpacity="0.62" />
          <polygon points="387,200 392,196 397,200 392,204" fill={brass} fillOpacity="0.62" />

          {/* Luminous beacon hints */}
          <circle cx="151" cy="146" r="3" fill={isAtelier ? '#9A630A' : '#FFF1CC'} fillOpacity="0.88" />
          <circle cx="264" cy="176" r="2.6" fill={isAtelier ? '#196D7C' : '#72D6E8'} fillOpacity="0.82" />
        </svg>
      </div>
    </div>
  );
}
