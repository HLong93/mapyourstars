import { useMemo, useState } from 'react';
import type {
  Planet,
  RelocatedAspect,
  RelocatedChartResult,
  RelocatedDiffResult,
  RelocatedHouseShift,
  RelocatedPlanetPosition,
  ZodiacSign,
} from '../engine/types';
import { ZODIAC_SIGNS } from '../engine';
import { PLANET_GLYPHS } from '../data/interpretations';
import { ATELIER_PLANET_COLORS, SILK_PLANET_COLORS } from '../data/planetPalettes';

export interface RelocatedWheelProps {
  chart: RelocatedChartResult;
  cityName: string;
  theme: 'nocturne' | 'parchment';
  compact?: boolean;
  diff?: RelocatedDiffResult | null;
}

const ROMAN_HOUSES = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
] as const;

const ANGULAR_HOUSE_SET = new Set([1, 4, 7, 10]);

const ASPECT_GLYPHS: Record<RelocatedAspect['aspect'], string> = {
  conjunction: '☌',
  sextile: '⚹',
  square: '□',
  trine: '△',
  opposition: '☍',
};

const ASPECT_NAMES: Record<RelocatedAspect['aspect'], string> = {
  conjunction: 'Conjunction',
  sextile: 'Sextile',
  square: 'Square',
  trine: 'Trine',
  opposition: 'Opposition',
};

/**
 * Hand-crafted monochrome geometric astrolabe SVG paths for all 12 zodiac signs
 * (normalized to [-6, 6] coordinate box). Guarantees razor-sharp horological linework
 * across Windows, macOS, Linux, and iOS with zero OS color-emoji substitution.
 */
const ZODIAC_SVG_PATHS: Record<ZodiacSign, string> = {
  Aries:
    'M 0 5.6 V -1.0 C 0 -4.8 -5.4 -5.6 -5.4 -1.6 M 0 -1.0 C 0 -4.8 5.4 -5.6 5.4 -1.6',
  Taurus:
    'M 0 5.4 A 3.4 3.4 0 1 0 0 -1.4 A 3.4 3.4 0 1 0 0 5.4 M -4.8 -5.2 C -3.6 -2.1 -1.8 -1.4 0 -1.4 C 1.8 -1.4 3.6 -2.1 4.8 -5.2',
  Gemini:
    'M -4.8 -4.7 Q 0 -3.2 4.8 -4.7 M -4.8 4.7 Q 0 3.2 4.8 4.7 M -2.2 -4.0 V 4.0 M 2.2 -4.0 V 4.0',
  Cancer:
    'M -3.1 -1.3 A 1.9 1.9 0 1 0 -3.1 -5.1 A 1.9 1.9 0 1 0 -3.1 -1.3 M -3.8 -5.0 C 0.3 -5.7 4.2 -3.3 4.8 -0.6 M 3.1 1.3 A 1.9 1.9 0 1 0 3.1 5.1 A 1.9 1.9 0 1 0 3.1 1.3 M 3.8 5.0 C -0.3 5.7 -4.2 3.3 -4.8 0.6',
  Leo:
    'M -3.3 3.7 A 2.1 2.1 0 1 0 -3.3 -0.5 A 2.1 2.1 0 1 0 -3.3 3.7 M -1.8 -0.2 C -1.2 -4.4 2.4 -5.3 3.7 -2.2 C 4.6 0.1 2.3 3.6 4.2 5.0 C 5.1 5.6 5.9 4.9 5.8 3.9',
  Virgo:
    'M -5.2 -3.4 V 4.0 M -5.2 -1.6 C -5.2 -4.2 -2.1 -4.2 -2.1 -1.5 V 4.0 M -2.1 -1.6 C -2.1 -4.2 0.9 -4.2 0.9 -1.5 V 4.0 C 0.9 5.3 2.7 5.0 4.2 3.1 M 0.9 -1.1 C 2.5 -3.6 5.2 -2.4 4.4 0.4 C 3.6 2.7 1.4 4.2 -0.4 5.2',
  Libra:
    'M -5.4 4.0 H 5.4 M -5.4 1.1 H -2.6 A 2.7 2.7 0 1 1 2.6 1.1 H 5.4',
  Scorpio:
    'M -5.3 -3.4 V 3.8 M -5.3 -1.6 C -5.3 -4.2 -2.2 -4.2 -2.2 -1.5 V 3.8 M -2.2 -1.6 C -2.2 -4.2 0.8 -4.2 0.8 -1.5 V 2.8 C 0.8 4.8 3.1 4.8 5.0 2.5 M 2.9 2.3 L 5.2 2.3 L 4.6 4.6',
  Sagittarius:
    'M -4.6 4.6 L 4.6 -4.6 M 0.8 -4.6 H 4.6 V -0.8 M -3.5 0.6 L -0.6 3.5',
  Capricorn:
    'M -5.4 -3.6 L -2.5 3.8 L 0.2 -2.8 C 1.0 -4.6 3.4 -4.4 3.4 -2.1 C 3.4 -0.2 1.3 0.8 1.3 2.9 C 1.3 5.0 4.4 5.2 5.2 3.0 C 5.8 1.5 4.2 0.6 3.1 1.7',
  Aquarius:
    'M -5.4 -1.3 L -3.1 -3.4 L -0.8 -1.3 L 1.5 -3.4 L 3.8 -1.3 L 5.4 -2.6 M -5.4 2.7 L -3.1 0.6 L -0.8 2.7 L 1.5 0.6 L 3.8 2.7 L 5.4 1.4',
  Pisces:
    'M -4.0 -4.8 C -1.4 -2.1 -1.4 2.1 -4.0 4.8 M 4.0 -4.8 C 1.4 -2.1 1.4 2.1 4.0 4.8 M -4.6 0 H 4.6',
};

function getPlanetGlyphSafe(planet: Planet): string {
  const g = PLANET_GLYPHS[planet];
  if (g) return g;
  if (planet === 'Chiron') return '⚷';
  if (planet === 'NorthNode') return '☊';
  return '•';
}

function formatPlanetLabel(planet: Planet): string {
  return planet === 'NorthNode' ? 'North Node' : planet;
}

function ZodiacGlyphInline({
  sign,
  size = 12,
  color,
  strokeWidth = 1.4,
}: {
  sign: ZodiacSign;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-7 -7 14 14"
      fill="none"
      aria-hidden="true"
      style={{ display: 'inline-block', verticalAlign: '-2px', flexShrink: 0 }}
    >
      <path
        d={ZODIAC_SVG_PATHS[sign]}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface PlacedPlanet {
  data: RelocatedPlanetPosition;
  trueAngleDeg: number;
  displayAngleDeg: number;
  tier: 0 | 1;
}

function norm360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function signedAngleDiff(a: number, b: number): number {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
}

/**
 * Maps ecliptic longitude to SVG point where ASC is fixed at 9 o'clock (180°)
 * and ecliptic longitude advances counter-clockwise (House I lower-left -> IV bottom -> VII right -> X top).
 */
function eclipticToXY(
  eclipticLon: number,
  ascLon: number,
  radius: number,
  cx: number,
  cy: number,
): { x: number; y: number; rad: number } {
  const deltaDeg = norm360(eclipticLon - ascLon);
  const rad = Math.PI - (deltaDeg * Math.PI) / 180;
  return {
    x: cx + Math.cos(rad) * radius,
    y: cy + Math.sin(rad) * radius,
    rad,
  };
}

/**
 * Fallback Ptolemaic major-aspect calculator when caller does not supply `diff.aspects`.
 * Ensures the wheel center always renders crisp geometric aspect chords across all 12 bodies.
 */
function computeFallbackAspects(planets: RelocatedPlanetPosition[]): RelocatedAspect[] {
  const rules: {
    aspect: RelocatedAspect['aspect'];
    exact: number;
    maxOrb: number;
    tone: RelocatedAspect['tone'];
  }[] = [
    { aspect: 'conjunction', exact: 0, maxOrb: 6.0, tone: 'nuanced' },
    { aspect: 'sextile', exact: 60, maxOrb: 4.0, tone: 'harmonious' },
    { aspect: 'square', exact: 90, maxOrb: 5.0, tone: 'dynamic' },
    { aspect: 'trine', exact: 120, maxOrb: 6.0, tone: 'harmonious' },
    { aspect: 'opposition', exact: 180, maxOrb: 6.0, tone: 'dynamic' },
  ];

  const found: RelocatedAspect[] = [];
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const sep = Math.abs(signedAngleDiff(planets[i].eclipticLon, planets[j].eclipticLon));
      let best: RelocatedAspect | null = null;
      for (const r of rules) {
        const orb = Math.abs(sep - r.exact);
        if (orb <= r.maxOrb && (!best || orb < best.orbDeg)) {
          best = {
            planetA: planets[i].planet,
            planetB: planets[j].planet,
            aspect: r.aspect,
            orbDeg: Number(orb.toFixed(1)),
            tone: r.tone,
          };
        }
      }
      if (best) found.push(best);
    }
  }
  return found.sort((a, b) => a.orbDeg - b.orbDeg).slice(0, 18);
}

/**
 * Iterative circular repulsion calibrated for all 12 celestial bodies (including Chiron & North Node)
 * so clustered planets never collide visually while retaining radial ticks to exact ecliptic degrees.
 */
function resolvePlanetPositions(planets: RelocatedPlanetPosition[]): PlacedPlanet[] {
  const items = planets.map((p) => ({
    data: p,
    trueAngleDeg: norm360(p.eclipticLon),
    displayAngleDeg: norm360(p.eclipticLon),
    tier: 0 as 0 | 1,
  }));

  const minSep = planets.length > 10 ? 14.2 : 15.5;
  for (let iter = 0; iter < 22; iter++) {
    let moved = false;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const diff = signedAngleDiff(items[j].displayAngleDeg, items[i].displayAngleDeg);
        const absDiff = Math.abs(diff);
        if (absDiff < minSep) {
          const push = (minSep - absDiff) * 0.52;
          const dir = diff >= 0 ? 1 : -1;
          items[i].displayAngleDeg = norm360(items[i].displayAngleDeg - dir * push);
          items[j].displayAngleDeg = norm360(items[j].displayAngleDeg + dir * push);
          moved = true;
        }
      }
    }
    if (!moved) break;
  }

  const sorted = [...items].sort((a, b) => a.displayAngleDeg - b.displayAngleDeg);
  for (let i = 0; i < sorted.length; i++) {
    const prev = sorted[(i - 1 + sorted.length) % sorted.length];
    const gap = Math.abs(signedAngleDiff(sorted[i].displayAngleDeg, prev.displayAngleDeg));
    if (gap < 16.5 && prev.tier === 0) {
      sorted[i].tier = 1;
    }
  }

  return items;
}

function describeAnnularSector(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startRad: number,
  endRad: number,
): string {
  const x1 = cx + Math.cos(startRad) * rOuter;
  const y1 = cy + Math.sin(startRad) * rOuter;
  const x2 = cx + Math.cos(endRad) * rOuter;
  const y2 = cy + Math.sin(endRad) * rOuter;
  const x3 = cx + Math.cos(endRad) * rInner;
  const y3 = cy + Math.sin(endRad) * rInner;
  const x4 = cx + Math.cos(startRad) * rInner;
  const y4 = cy + Math.sin(startRad) * rInner;

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 0 0 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 0 1 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function formatDegMin(deg: number): string {
  const whole = Math.floor(deg);
  const mins = Math.round((deg - whole) * 60);
  const adjWhole = mins === 60 ? whole + 1 : whole;
  const adjMins = mins === 60 ? 0 : mins;
  return `${adjWhole}°${String(adjMins).padStart(2, '0')}'`;
}

export function RelocatedWheel({
  chart,
  cityName,
  theme,
  compact = false,
  diff = null,
}: RelocatedWheelProps) {
  const [pinnedPlanet, setPinnedPlanet] = useState<Planet | null>(null);
  const [hoveredPlanet, setHoveredPlanet] = useState<Planet | null>(null);

  const isParchment = theme === 'parchment';

  const palette = useMemo(
    () =>
      isParchment
        ? {
            bg: '#F4ECE0',
            ringOdd: 'rgba(155, 132, 104, 0.08)',
            ringEven: 'rgba(155, 132, 104, 0.02)',
            innerPlate: '#EFE5D6',
            centerFill: '#F7F0E6',
            brass: '#8F6A2E',
            brassStrong: '#6F4E1C',
            brassSoft: 'rgba(143, 106, 46, 0.34)',
            hairline: 'rgba(122, 99, 72, 0.28)',
            tick: 'rgba(122, 99, 72, 0.42)',
            ink: '#201A14',
            inkMuted: '#5C5043',
            angularGlow: 'rgba(156, 107, 20, 0.24)',
            badgeBg: '#EAE0D0',
            badgeBorder: 'rgba(143, 106, 46, 0.45)',
            nodeBg: '#F8F2E8',
            chordGold: '#9C7228',
            chordTerracotta: '#A84432',
            chordPearl: '#4F6584',
            shiftAccent: '#256B62',
            shiftBg: 'rgba(37, 107, 98, 0.12)',
            shiftBorder: 'rgba(37, 107, 98, 0.36)',
          }
        : {
            bg: '#080E1D',
            ringOdd: 'rgba(207, 166, 91, 0.06)',
            ringEven: 'rgba(17, 26, 46, 0.35)',
            innerPlate: '#0B1325',
            centerFill: '#070C18',
            brass: '#CFA65B',
            brassStrong: '#E7C785',
            brassSoft: 'rgba(207, 166, 91, 0.32)',
            hairline: 'rgba(207, 166, 91, 0.2)',
            tick: 'rgba(207, 166, 91, 0.36)',
            ink: '#F2ECE0',
            inkMuted: '#9AA8C2',
            angularGlow: 'rgba(212, 168, 87, 0.28)',
            badgeBg: '#0E172B',
            badgeBorder: 'rgba(207, 166, 91, 0.46)',
            nodeBg: '#0D1629',
            chordGold: '#E8C67D',
            chordTerracotta: '#DC7E68',
            chordPearl: '#F4EFE6',
            shiftAccent: '#74C7B8',
            shiftBg: 'rgba(116, 199, 184, 0.14)',
            shiftBorder: 'rgba(116, 199, 184, 0.38)',
          },
    [isParchment],
  );

  const placedPlanets = useMemo(() => resolvePlanetPositions(chart.planets), [chart.planets]);

  const planetByName = useMemo(() => {
    const map = new Map<Planet, RelocatedPlanetPosition>();
    for (const p of chart.planets) map.set(p.planet, p);
    return map;
  }, [chart.planets]);

  const shiftByPlanet = useMemo(() => {
    const map = new Map<Planet, RelocatedHouseShift>();
    if (diff?.shifts) {
      for (const s of diff.shifts) map.set(s.planet, s);
    }
    return map;
  }, [diff]);

  const keyShiftSet = useMemo(() => {
    const set = new Set<Planet>();
    if (diff?.keyShifts) {
      for (const s of diff.keyShifts) {
        if (s.shifted) set.add(s.planet);
      }
    }
    return set;
  }, [diff]);

  const featuredShifts = useMemo(() => {
    if (!diff) return [];
    const primary = (diff.keyShifts ?? []).filter((s) => s.shifted);
    if (primary.length > 0) return primary.slice(0, 5);
    return (diff.shifts ?? []).filter((s) => s.shifted).slice(0, 5);
  }, [diff]);

  const aspects = useMemo<RelocatedAspect[]>(() => {
    if (diff?.aspects && diff.aspects.length > 0) return diff.aspects;
    return computeFallbackAspects(chart.planets);
  }, [diff, chart.planets]);

  const activePlanetKey = hoveredPlanet ?? pinnedPlanet;
  const activePlanet = activePlanetKey ? planetByName.get(activePlanetKey) ?? null : null;
  const activeShift = activePlanet ? shiftByPlanet.get(activePlanet.planet) ?? null : null;

  const activePlanetAspects = useMemo(() => {
    if (!activePlanet) return [];
    return aspects
      .filter((a) => a.planetA === activePlanet.planet || a.planetB === activePlanet.planet)
      .slice(0, 4);
  }, [activePlanet, aspects]);

  const cx = 170;
  const cy = 170;
  const rBezel = 158;
  const rZodiacOuter = 153;
  const rZodiacInner = 125;
  const rPlanetRim = 122;
  const rPlanetOuter = 102;
  const rPlanetInner = 84;
  const rHouseLabel = 66;
  const rCenter = 54;
  const rAspectRing = 52;

  const getPlanetColor = (planet: Planet): string =>
    (isParchment ? ATELIER_PLANET_COLORS[planet] : SILK_PLANET_COLORS[planet]) ?? palette.brassStrong;

  const getAspectColor = (aspect: RelocatedAspect['aspect']): string => {
    if (aspect === 'trine' || aspect === 'sextile') return palette.chordGold;
    if (aspect === 'square' || aspect === 'opposition') return palette.chordTerracotta;
    return palette.chordPearl;
  };

  const togglePinPlanet = (planet: Planet) => {
    setPinnedPlanet((curr) => {
      if (curr === planet) {
        setHoveredPlanet(null);
        return null;
      }
      return planet;
    });
  };

  const ascPt = eclipticToXY(chart.ascLon, chart.ascLon, rBezel + 2, cx, cy);
  const dscPt = eclipticToXY(chart.dscLon, chart.ascLon, rBezel + 2, cx, cy);
  const mcPt = eclipticToXY(chart.mcLon, chart.ascLon, rBezel + 2, cx, cy);
  const icPt = eclipticToXY(chart.icLon, chart.ascLon, rBezel + 2, cx, cy);

  const mcLabelPt = eclipticToXY(chart.mcLon, chart.ascLon, rZodiacOuter + 10, cx, cy);
  const icLabelPt = eclipticToXY(chart.icLon, chart.ascLon, rZodiacOuter + 10, cx, cy);

  const ticks = useMemo(() => {
    const out: { x1: number; y1: number; x2: number; y2: number; major: boolean }[] = [];
    for (let deg = 0; deg < 360; deg += 5) {
      const major = deg % 30 === 0;
      const mid = deg % 15 === 0;
      const inner = major ? rZodiacOuter - 4 : mid ? rZodiacOuter - 2 : rZodiacOuter;
      const outer = major ? rBezel : mid ? rBezel - 1 : rBezel - 2;
      const p1 = eclipticToXY(deg, chart.ascLon, inner, cx, cy);
      const p2 = eclipticToXY(deg, chart.ascLon, outer, cx, cy);
      out.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, major });
    }
    return out;
  }, [chart.ascLon]);

  const wheelSize = compact ? 276 : 324;
  const shortCity = cityName.length > 16 ? `${cityName.slice(0, 15)}…` : cityName;
  const glyphScale = compact ? 0.92 : 1.0;

  return (
    <div
      className="relocated-wheel"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: compact ? 8 : 10,
        width: '100%',
      }}
    >
      <svg
        viewBox="0 0 340 340"
        width={wheelSize}
        height={wheelSize}
        role="img"
        aria-label={`Relocated nativity wheel for ${cityName}: ${chart.ascSign} Rising, ${chart.mcSign} Midheaven`}
        style={{
          width: '100%',
          maxWidth: wheelSize,
          height: 'auto',
          display: 'block',
          overflow: 'visible',
          userSelect: 'none',
          touchAction: 'manipulation',
        }}
      >
        <defs>
          <radialGradient id={`rw-plate-${theme}`} cx="50%" cy="46%" r="54%">
            <stop offset="0%" stopColor={palette.innerPlate} stopOpacity="1" />
            <stop offset="100%" stopColor={palette.bg} stopOpacity="1" />
          </radialGradient>
          <radialGradient id={`rw-center-veil-${theme}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={palette.centerFill} stopOpacity="0.82" />
            <stop offset="68%" stopColor={palette.centerFill} stopOpacity="0.54" />
            <stop offset="100%" stopColor={palette.centerFill} stopOpacity="0" />
          </radialGradient>
          <clipPath id={`rw-aspect-clip-${theme}`}>
            <circle cx={cx} cy={cy} r={rAspectRing + 0.5} />
          </clipPath>
          <filter id={`rw-glow-${theme}`} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer circular observatory plate with brushed-gold specular rim */}
        <circle
          cx={cx}
          cy={cy}
          r={rBezel}
          fill={`url(#rw-plate-${theme})`}
          stroke={palette.brass}
          strokeWidth={1.25}
        />
        <circle
          cx={cx}
          cy={cy}
          r={rBezel - 1.5}
          fill="none"
          stroke={isParchment ? 'rgba(255, 250, 240, 0.55)' : 'rgba(255, 244, 218, 0.16)'}
          strokeWidth={0.7}
        />
        <circle
          cx={cx}
          cy={cy}
          r={rZodiacOuter}
          fill="none"
          stroke={palette.hairline}
          strokeWidth={0.8}
        />

        {/* 12 Zodiac Sign Wedges with Crisp Geometric Vector Glyphs (Zero OS Emoji) */}
        {ZODIAC_SIGNS.map((sign: ZodiacSign, idx: number) => {
          const startLon = idx * 30;
          const endLon = startLon + 30;
          const pStart = eclipticToXY(startLon, chart.ascLon, rZodiacOuter, cx, cy);
          const pEnd = eclipticToXY(endLon, chart.ascLon, rZodiacOuter, cx, cy);
          const midPt = eclipticToXY(
            startLon + 15,
            chart.ascLon,
            (rZodiacOuter + rZodiacInner) / 2,
            cx,
            cy,
          );
          const path = describeAnnularSector(
            cx,
            cy,
            rZodiacInner,
            rZodiacOuter,
            pStart.rad,
            pEnd.rad,
          );
          const isAscSign = sign === chart.ascSign;
          const isMcSign = sign === chart.mcSign;
          const strokeColor = isAscSign || isMcSign ? palette.brassStrong : palette.inkMuted;

          return (
            <g key={sign}>
              <path
                d={path}
                fill={idx % 2 === 0 ? palette.ringOdd : palette.ringEven}
                stroke={palette.hairline}
                strokeWidth={0.75}
              />
              <g transform={`translate(${midPt.x.toFixed(2)}, ${midPt.y.toFixed(2)}) scale(${glyphScale})`}>
                <path
                  d={ZODIAC_SVG_PATHS[sign]}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isAscSign || isMcSign ? 1.45 : 1.15}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            </g>
          );
        })}

        {/* Horological 5°/15°/30° rim ticks */}
        <g aria-hidden="true">
          {ticks.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.major ? palette.brass : palette.tick}
              strokeWidth={t.major ? 1 : 0.65}
            />
          ))}
        </g>

        {/* Inner Zodiac Ring */}
        <circle
          cx={cx}
          cy={cy}
          r={rZodiacInner}
          fill="none"
          stroke={palette.brass}
          strokeWidth={0.95}
          strokeOpacity={0.68}
        />

        {/* Whole-Sign 12 House Dividers & Roman Numerals */}
        {chart.houseCusps.map((cuspLon, idx) => {
          const houseNum = idx + 1;
          const isAngular = ANGULAR_HOUSE_SET.has(houseNum);
          const pInner = eclipticToXY(cuspLon, chart.ascLon, rCenter, cx, cy);
          const pOuter = eclipticToXY(cuspLon, chart.ascLon, rZodiacInner, cx, cy);
          const labelPt = eclipticToXY(cuspLon + 15, chart.ascLon, rHouseLabel, cx, cy);

          return (
            <g key={houseNum}>
              <line
                x1={pInner.x}
                y1={pInner.y}
                x2={pOuter.x}
                y2={pOuter.y}
                stroke={isAngular ? palette.brassSoft : palette.hairline}
                strokeWidth={isAngular ? 0.95 : 0.65}
                strokeDasharray={isAngular ? undefined : '2.2 2.8'}
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={compact ? 8.5 : 9}
                fill={isAngular ? palette.brass : palette.inkMuted}
                opacity={isAngular ? 0.95 : 0.72}
                style={{
                  fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                  letterSpacing: '0.03em',
                }}
              >
                {ROMAN_HOUSES[idx]}
              </text>
            </g>
          );
        })}

        {/* Burnished Brass ASC–DSC Horizon & MC–IC Meridian Crosshairs */}
        <g aria-hidden="true">
          <line
            x1={mcPt.x}
            y1={mcPt.y}
            x2={icPt.x}
            y2={icPt.y}
            stroke={palette.brass}
            strokeWidth={1.15}
            strokeOpacity={0.78}
          />
          <line
            x1={ascPt.x}
            y1={ascPt.y}
            x2={dscPt.x}
            y2={dscPt.y}
            stroke={palette.brassStrong}
            strokeWidth={1.45}
            strokeOpacity={0.92}
          />
          <polygon
            points={`${cx - rZodiacInner + 2},${cy} ${cx - rZodiacInner + 9},${cy - 3.5} ${cx - rZodiacInner + 9},${cy + 3.5}`}
            fill={palette.brassStrong}
          />
          {(() => {
            const p = eclipticToXY(chart.mcLon, chart.ascLon, rZodiacInner - 3, cx, cy);
            return <circle cx={p.x} cy={p.y} r={2.8} fill={palette.brassStrong} />;
          })()}
        </g>

        {/* Center Observatory Medallion — Alive with Translucent Aspect Chords */}
        <circle
          cx={cx}
          cy={cy}
          r={rCenter}
          fill={palette.centerFill}
          stroke={palette.brass}
          strokeWidth={1.05}
          onClick={() => {
            if (pinnedPlanet) {
              setPinnedPlanet(null);
              setHoveredPlanet(null);
            }
          }}
          style={{ cursor: pinnedPlanet ? 'pointer' : 'default' }}
        />

        {/* Geometric Aspect Web across the Center (Gold Trine/Sextile, Terracotta Square/Opp, Pearl Conj) */}
        <g clipPath={`url(#rw-aspect-clip-${theme})`} aria-hidden="true" pointerEvents="none">
          <circle
            cx={cx}
            cy={cy}
            r={rAspectRing}
            fill="none"
            stroke={palette.hairline}
            strokeWidth={0.55}
            strokeDasharray="1.8 2.4"
          />

          {aspects.map((asp, idx) => {
            const pA = planetByName.get(asp.planetA);
            const pB = planetByName.get(asp.planetB);
            if (!pA || !pB) return null;

            const ptA = eclipticToXY(pA.eclipticLon, chart.ascLon, rAspectRing, cx, cy);
            const ptB = eclipticToXY(pB.eclipticLon, chart.ascLon, rAspectRing, cx, cy);
            const col = getAspectColor(asp.aspect);
            const isRelated =
              activePlanetKey !== null &&
              (asp.planetA === activePlanetKey || asp.planetB === activePlanetKey);
            const isDimmed = activePlanetKey !== null && !isRelated;

            const tightness = Math.max(0.25, 1 - asp.orbDeg / 7);
            const baseOpacity =
              asp.aspect === 'conjunction'
                ? 0.62
                : asp.aspect === 'trine' || asp.aspect === 'opposition'
                  ? 0.34 + tightness * 0.24
                  : 0.26 + tightness * 0.20;
            const opacity = isRelated ? 0.92 : isDimmed ? 0.09 : baseOpacity;
            const strokeW = isRelated
              ? 1.55
              : asp.aspect === 'trine' || asp.aspect === 'opposition'
                ? 1.0
                : 0.85;
            const dash =
              asp.aspect === 'sextile'
                ? '2.6 2.2'
                : asp.aspect === 'square'
                  ? '3.2 2.2'
                  : undefined;

            if (asp.aspect === 'conjunction') {
              const midAngle = norm360(
                pA.eclipticLon + signedAngleDiff(pB.eclipticLon, pA.eclipticLon) * 0.5,
              );
              const ctrl = eclipticToXY(midAngle, chart.ascLon, rAspectRing - 10, cx, cy);
              const jewel = eclipticToXY(midAngle, chart.ascLon, rAspectRing - 3.5, cx, cy);
              return (
                <g key={`asp-${idx}`}>
                  <path
                    d={`M ${ptA.x.toFixed(2)} ${ptA.y.toFixed(2)} Q ${ctrl.x.toFixed(2)} ${ctrl.y.toFixed(2)} ${ptB.x.toFixed(2)} ${ptB.y.toFixed(2)}`}
                    fill="none"
                    stroke={col}
                    strokeWidth={isRelated ? 1.8 : 1.25}
                    strokeOpacity={opacity}
                  />
                  <circle
                    cx={jewel.x}
                    cy={jewel.y}
                    r={isRelated ? 2.4 : 1.7}
                    fill={col}
                    fillOpacity={opacity}
                  />
                </g>
              );
            }

            return (
              <g key={`asp-${idx}`}>
                <line
                  x1={ptA.x}
                  y1={ptA.y}
                  x2={ptB.x}
                  y2={ptB.y}
                  stroke={col}
                  strokeWidth={strokeW}
                  strokeOpacity={opacity}
                  strokeDasharray={dash}
                />
                {isRelated && (
                  <>
                    <circle cx={ptA.x} cy={ptA.y} r={2.0} fill={col} fillOpacity={0.9} />
                    <circle cx={ptB.x} cy={ptB.y} r={2.0} fill={col} fillOpacity={0.9} />
                  </>
                )}
              </g>
            );
          })}
        </g>

        {/* Soft Translucent Center Scrim keeping City & Angles crisp over Aspect Geometry */}
        <circle
          cx={cx}
          cy={cy}
          r={31}
          fill={`url(#rw-center-veil-${theme})`}
          pointerEvents="none"
        />

        {/* Center Readout: City & Vector Zodiac Angles */}
        <g pointerEvents="none">
          <text
            x={cx}
            y={cy - 12}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={compact ? 10.5 : 11.5}
            fontWeight={600}
            fill={palette.ink}
            style={{ fontFamily: 'var(--font-serif, "EB Garamond", Georgia, serif)' }}
          >
            {shortCity}
          </text>

          {/* Center ASC Row with Vector Zodiac Symbol */}
          <g transform={`translate(${cx}, ${cy + 5})`}>
            <text
              x={-26}
              y={0}
              textAnchor="start"
              dominantBaseline="central"
              fontSize={8.2}
              fill={palette.brassStrong}
              style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
            >
              ASC
            </text>
            <g transform="translate(1, 0) scale(0.76)">
              <path
                d={ZODIAC_SVG_PATHS[chart.ascSign]}
                fill="none"
                stroke={palette.brassStrong}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <text
              x={27}
              y={0}
              textAnchor="end"
              dominantBaseline="central"
              fontSize={8.2}
              fill={palette.brassStrong}
              style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
            >
              {Math.floor(chart.ascDegree)}°
            </text>
          </g>

          {/* Center MC Row with Vector Zodiac Symbol */}
          <g transform={`translate(${cx}, ${cy + 19})`}>
            <text
              x={-26}
              y={0}
              textAnchor="start"
              dominantBaseline="central"
              fontSize={8.2}
              fill={palette.inkMuted}
              style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
            >
              MC
            </text>
            <g transform="translate(1, 0) scale(0.76)">
              <path
                d={ZODIAC_SVG_PATHS[chart.mcSign]}
                fill="none"
                stroke={palette.inkMuted}
                strokeWidth={1.45}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <text
              x={27}
              y={0}
              textAnchor="end"
              dominantBaseline="central"
              fontSize={8.2}
              fill={palette.inkMuted}
              style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
            >
              {Math.floor(chart.mcDegree)}°
            </text>
          </g>
        </g>

        {/* Rim Axis Labels (ASC / DSC / MC / IC) */}
        <g
          style={{
            fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
            fontSize: 8.5,
            fontWeight: 600,
          }}
        >
          <rect
            x={1}
            y={cy - 8}
            width={26}
            height={16}
            rx={2}
            fill={palette.badgeBg}
            stroke={palette.badgeBorder}
            strokeWidth={0.8}
          />
          <text x={14} y={cy} textAnchor="middle" dominantBaseline="central" fill={palette.brassStrong}>
            ASC
          </text>

          <rect
            x={313}
            y={cy - 8}
            width={26}
            height={16}
            rx={2}
            fill={palette.badgeBg}
            stroke={palette.badgeBorder}
            strokeWidth={0.8}
          />
          <text x={326} y={cy} textAnchor="middle" dominantBaseline="central" fill={palette.inkMuted}>
            DSC
          </text>

          <rect
            x={Math.max(24, Math.min(290, mcLabelPt.x - 13))}
            y={Math.max(1, Math.min(322, mcLabelPt.y - 8))}
            width={26}
            height={16}
            rx={2}
            fill={palette.badgeBg}
            stroke={palette.badgeBorder}
            strokeWidth={0.8}
          />
          <text
            x={Math.max(37, Math.min(303, mcLabelPt.x))}
            y={Math.max(9, Math.min(330, mcLabelPt.y))}
            textAnchor="middle"
            dominantBaseline="central"
            fill={palette.brassStrong}
          >
            MC
          </text>

          <rect
            x={Math.max(24, Math.min(290, icLabelPt.x - 12))}
            y={Math.max(1, Math.min(322, icLabelPt.y - 8))}
            width={24}
            height={16}
            rx={2}
            fill={palette.badgeBg}
            stroke={palette.badgeBorder}
            strokeWidth={0.8}
          />
          <text
            x={Math.max(36, Math.min(302, icLabelPt.x))}
            y={Math.max(9, Math.min(330, icLabelPt.y))}
            textAnchor="middle"
            dominantBaseline="central"
            fill={palette.inkMuted}
          >
            IC
          </text>
        </g>

        {/* All 12 Planetary Markers (incl. Chiron & North Node) — Tap/Click & Shift-Highlighted */}
        {placedPlanets.map(({ data, trueAngleDeg, displayAngleDeg, tier }) => {
          const color = getPlanetColor(data.planet);
          const isPinned = pinnedPlanet === data.planet;
          const isSelected = activePlanetKey === data.planet;
          const shift = shiftByPlanet.get(data.planet);
          const isShifted = Boolean(shift?.shifted);
          const isKeyShift = keyShiftSet.has(data.planet);
          const rNode = tier === 0 ? rPlanetOuter : rPlanetInner;
          const rimPt = eclipticToXY(trueAngleDeg, chart.ascLon, rPlanetRim, cx, cy);
          const exactInnerPt = eclipticToXY(trueAngleDeg, chart.ascLon, rPlanetRim - 5, cx, cy);
          const nodePt = eclipticToXY(displayAngleDeg, chart.ascLon, rNode, cx, cy);

          const shiftLabel = shift?.shifted
            ? `, shifted from House ${shift.natalHouse} to House ${shift.relocatedHouse}`
            : '';

          return (
            <g
              key={data.planet}
              tabIndex={0}
              role="button"
              aria-pressed={isPinned}
              aria-label={`${formatPlanetLabel(data.planet)} in ${data.sign} at ${formatDegMin(data.degreeInSign)}, House ${data.house}${data.isAngular ? ' (Angular)' : ''}${shiftLabel}`}
              style={{ cursor: 'pointer', outline: 'none' }}
              onClick={(e) => {
                e.stopPropagation();
                togglePinPlanet(data.planet);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  togglePinPlanet(data.planet);
                } else if (e.key === 'Escape') {
                  setPinnedPlanet(null);
                  setHoveredPlanet(null);
                }
              }}
              onMouseEnter={() => setHoveredPlanet(data.planet)}
              onMouseLeave={() => setHoveredPlanet((curr) => (curr === data.planet ? null : curr))}
              onFocus={() => setHoveredPlanet(data.planet)}
              onBlur={() => setHoveredPlanet((curr) => (curr === data.planet ? null : curr))}
            >
              {/* Generous invisible touch hit area for mobile tap reliability */}
              <circle cx={nodePt.x} cy={nodePt.y} r={14} fill="transparent" />

              <line
                x1={rimPt.x}
                y1={rimPt.y}
                x2={exactInnerPt.x}
                y2={exactInnerPt.y}
                stroke={color}
                strokeWidth={isSelected ? 1.8 : 1.2}
                strokeOpacity={isSelected ? 1 : 0.78}
              />
              <line
                x1={exactInnerPt.x}
                y1={exactInnerPt.y}
                x2={nodePt.x}
                y2={nodePt.y}
                stroke={color}
                strokeWidth={isSelected ? 1.15 : 0.7}
                strokeOpacity={isSelected ? 0.92 : 0.42}
              />

              {data.isAngular && (
                <circle
                  cx={nodePt.x}
                  cy={nodePt.y}
                  r={isSelected ? 13.5 : 11.8}
                  fill={palette.angularGlow}
                  stroke={palette.brassStrong}
                  strokeWidth={0.9}
                  strokeDasharray="2 1.8"
                  filter={`url(#rw-glow-${theme})`}
                />
              )}

              {!data.isAngular && isKeyShift && (
                <circle
                  cx={nodePt.x}
                  cy={nodePt.y}
                  r={isSelected ? 12.6 : 11.2}
                  fill="none"
                  stroke={palette.shiftAccent}
                  strokeWidth={0.9}
                  strokeOpacity={0.78}
                  strokeDasharray="2.2 2"
                />
              )}

              <circle
                cx={nodePt.x}
                cy={nodePt.y}
                r={isSelected ? 10 : 8.8}
                fill={palette.nodeBg}
                stroke={isPinned ? palette.brassStrong : isSelected ? palette.brassStrong : color}
                strokeWidth={isSelected ? 1.75 : data.isAngular ? 1.35 : 1.05}
              />

              <text
                x={nodePt.x}
                y={nodePt.y + 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={isSelected ? 11.8 : 10.6}
                fill={color}
                fontWeight={600}
              >
                {`${getPlanetGlyphSafe(data.planet)}\uFE0E`}
              </text>

              {/* Crisp indicator pip on planets whose house shifted Natal -> Relocated */}
              {isShifted && (
                <circle
                  cx={nodePt.x + 7.2}
                  cy={nodePt.y - 6.8}
                  r={isKeyShift ? 2.6 : 1.9}
                  fill={isKeyShift ? palette.shiftAccent : palette.brass}
                  stroke={palette.nodeBg}
                  strokeWidth={0.9}
                />
              )}
            </g>
          );
        })}
      </svg>

      {/* Interactive Status / Tap Readout Strip (Monochrome Vector Glyphs + House Shift Badge + Aspects) */}
      <div
        role="status"
        aria-live="polite"
        style={{
          width: '100%',
          minHeight: 48,
          padding: '8px 10px',
          borderRadius: 4,
          border: `1px solid ${palette.badgeBorder}`,
          background: palette.badgeBg,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 4,
          fontSize: 12,
          color: palette.ink,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {activePlanet ? (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '2px 6px',
                  fontWeight: 500,
                  minWidth: 0,
                }}
              >
                <span style={{ whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ color: getPlanetColor(activePlanet.planet), fontSize: 14 }}>
                    {`${getPlanetGlyphSafe(activePlanet.planet)}\uFE0E`}
                  </span>
                  <span>{formatPlanetLabel(activePlanet.planet)}</span>
                </span>
                <span
                  style={{
                    color: palette.inkMuted,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <ZodiacGlyphInline sign={activePlanet.sign} size={11.5} color={palette.brassStrong} />
                  <span>
                    {activePlanet.sign} {formatDegMin(activePlanet.degreeInSign)}
                  </span>
                </span>
              </span>

              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  flexShrink: 0,
                }}
              >
                {activeShift?.shifted ? (
                  <span
                    style={{
                      fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                      fontSize: 10.5,
                      fontWeight: 600,
                      padding: '1px 6px',
                      borderRadius: 999,
                      color: palette.shiftAccent,
                      background: palette.shiftBg,
                      border: `1px solid ${palette.shiftBorder}`,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {activeShift.natalHouse} → {activeShift.relocatedHouse}
                  </span>
                ) : (
                  <span
                    style={{
                      fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                      fontSize: 11,
                      color: activePlanet.isAngular ? palette.brassStrong : palette.inkMuted,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    House {ROMAN_HOUSES[activePlanet.house - 1]}
                  </span>
                )}
                {activePlanet.isAngular && (
                  <span
                    style={{
                      fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                      fontSize: 10,
                      color: palette.brassStrong,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Angular
                  </span>
                )}
              </span>
            </div>

            {activeShift?.shifted && activeShift.summary ? (
              <div style={{ fontSize: 11, color: palette.inkMuted, lineHeight: 1.32 }}>
                {activeShift.summary}
              </div>
            ) : (
              <div style={{ fontSize: 10.5, color: palette.inkMuted, lineHeight: 1.25 }}>
                Whole-Sign House {ROMAN_HOUSES[activePlanet.house - 1]} · Relocated ecliptic position
              </div>
            )}

            {activePlanetAspects.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '4px 6px',
                  marginTop: 1,
                }}
              >
                {activePlanetAspects.map((asp, idx) => {
                  const other = asp.planetA === activePlanet.planet ? asp.planetB : asp.planetA;
                  const aspColor = getAspectColor(asp.aspect);
                  return (
                    <span
                      key={`${asp.planetA}-${asp.planetB}-${idx}`}
                      title={`${ASPECT_NAMES[asp.aspect]} ${formatPlanetLabel(other)} (${asp.orbDeg.toFixed(1)}° orb)`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: 10.5,
                        fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                        color: aspColor,
                        padding: '1px 5px',
                        borderRadius: 3,
                        border: `1px solid ${palette.hairline}`,
                      }}
                    >
                      <span>{ASPECT_GLYPHS[asp.aspect]}</span>
                      <span>{`${getPlanetGlyphSafe(other)}\uFE0E`}</span>
                      <span style={{ opacity: 0.78 }}>{asp.orbDeg.toFixed(1)}°</span>
                    </span>
                  );
                })}
                {pinnedPlanet === activePlanet.planet && (
                  <button
                    type="button"
                    onClick={() => {
                      setPinnedPlanet(null);
                      setHoveredPlanet(null);
                    }}
                    style={{
                      marginLeft: 'auto',
                      background: 'transparent',
                      border: 0,
                      padding: '1px 4px',
                      fontSize: 10,
                      color: palette.inkMuted,
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  columnGap: 6,
                  rowGap: 2,
                  minWidth: 0,
                  lineHeight: 1.3,
                  fontSize: 11.5,
                  color: palette.inkMuted,
                }}
              >
                <span
                  style={{
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: palette.ink,
                    fontWeight: 500,
                  }}
                >
                  <ZodiacGlyphInline sign={chart.ascSign} size={11.5} color={palette.brassStrong} />
                  <span>{diff?.risingShiftLabel || `${chart.ascSign} Rising`}</span>
                </span>
                <span aria-hidden="true" style={{ opacity: 0.55 }}>·</span>
                <span
                  style={{
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <ZodiacGlyphInline sign={chart.mcSign} size={11} color={palette.inkMuted} />
                  <span>{chart.mcSign} MC</span>
                </span>
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                  fontSize: 11,
                  color: palette.brassStrong,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {chart.angularPlanets.length} angular
              </span>
            </div>
            <div style={{ fontSize: 10.5, color: palette.inkMuted, lineHeight: 1.25 }}>
              Whole-Sign houses<span className="no-print"> · Tap or hover any planet for house shift &amp; aspects</span>
            </div>
          </>
        )}
      </div>

      {/* Tappable Natal -> Relocated House-Shift Badges (12 -> 10) */}
      {featuredShifts.length > 0 && (
        <div
          aria-label="Key relocated house shifts"
          style={{
            width: '100%',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 5,
            alignItems: 'center',
          }}
        >
          {featuredShifts.map((shift) => {
            const isActive = activePlanetKey === shift.planet;
            const pColor = getPlanetColor(shift.planet);
            return (
              <button
                key={shift.planet}
                type="button"
                aria-pressed={pinnedPlanet === shift.planet}
                onClick={() => togglePinPlanet(shift.planet)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '3px 7px',
                  borderRadius: 999,
                  border: `1px solid ${isActive ? palette.brassStrong : palette.shiftBorder}`,
                  background: isActive ? palette.shiftBg : 'transparent',
                  color: palette.ink,
                  fontSize: 10.5,
                  fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                  cursor: 'pointer',
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ color: pColor, fontSize: 12 }}>
                  {`${getPlanetGlyphSafe(shift.planet)}\uFE0E`}
                </span>
                <span style={{ color: palette.shiftAccent, fontWeight: 600 }}>
                  {shift.natalHouse}→{shift.relocatedHouse}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default RelocatedWheel;
