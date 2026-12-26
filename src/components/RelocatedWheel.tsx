import { useMemo, useState } from 'react';
import type { RelocatedChartResult, RelocatedPlanetPosition, ZodiacSign } from '../engine/types';
import { ZODIAC_SIGNS } from '../engine';
import {
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
  PLANET_GLYPHS,
  ZODIAC_GLYPHS,
} from '../data/interpretations';

export interface RelocatedWheelProps {
  chart: RelocatedChartResult;
  cityName: string;
  theme: 'nocturne' | 'parchment';
  compact?: boolean;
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

/**
 * Signed minimal angular difference a - b in (-180, 180].
 */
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
 * Iterative circular repulsion so clustered planets never collide visually,
 * while retaining radial leader ticks to their exact astronomical ecliptic degrees.
 */
function resolvePlanetPositions(planets: RelocatedPlanetPosition[]): PlacedPlanet[] {
  const items = planets.map((p) => ({
    data: p,
    trueAngleDeg: norm360(p.eclipticLon),
    displayAngleDeg: norm360(p.eclipticLon),
    tier: 0 as 0 | 1,
  }));

  const minSep = 15.5;
  for (let iter = 0; iter < 18; iter++) {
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

  // Softly alternate radial tier only if two adjacent bodies had to nudge far from true longitude
  const sorted = [...items].sort((a, b) => a.displayAngleDeg - b.displayAngleDeg);
  for (let i = 0; i < sorted.length; i++) {
    const prev = sorted[(i - 1 + sorted.length) % sorted.length];
    const gap = Math.abs(signedAngleDiff(sorted[i].displayAngleDeg, prev.displayAngleDeg));
    if (gap < 17 && prev.tier === 0) {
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
  // Note: startRad > endRad because ecliptic advances counter-clockwise (decreasing SVG angle)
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
}: RelocatedWheelProps) {
  const [activePlanet, setActivePlanet] = useState<RelocatedPlanetPosition | null>(null);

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
          },
    [isParchment],
  );

  const placedPlanets = useMemo(() => resolvePlanetPositions(chart.planets), [chart.planets]);

  const cx = 170;
  const cy = 170;
  const rBezel = 158;
  const rZodiacOuter = 153;
  const rZodiacInner = 125;
  const rPlanetRim = 122;
  const rPlanetOuter = 101;
  const rPlanetInner = 84;
  const rHouseLabel = 66;
  const rCenter = 51;

  const getPlanetColor = (planet: RelocatedPlanetPosition['planet']): string =>
    isParchment ? PARCHMENT_PLANET_COLORS[planet] : PLANET_COLORS[planet].color;

  // Axis endpoints
  const ascPt = eclipticToXY(chart.ascLon, chart.ascLon, rBezel + 2, cx, cy);
  const dscPt = eclipticToXY(chart.dscLon, chart.ascLon, rBezel + 2, cx, cy);
  const mcPt = eclipticToXY(chart.mcLon, chart.ascLon, rBezel + 2, cx, cy);
  const icPt = eclipticToXY(chart.icLon, chart.ascLon, rBezel + 2, cx, cy);

  const mcLabelPt = eclipticToXY(chart.mcLon, chart.ascLon, rZodiacOuter + 10, cx, cy);
  const icLabelPt = eclipticToXY(chart.icLon, chart.ascLon, rZodiacOuter + 10, cx, cy);

  // Degree ticks every 5° around outer bezel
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
        }}
      >
        <defs>
          <radialGradient id={`rw-plate-${theme}`} cx="50%" cy="46%" r="54%">
            <stop offset="0%" stopColor={palette.innerPlate} stopOpacity="1" />
            <stop offset="100%" stopColor={palette.bg} stopOpacity="1" />
          </radialGradient>
          <filter id={`rw-glow-${theme}`} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Outer circular observatory plate */}
        <circle
          cx={cx}
          cy={cy}
          r={rBezel}
          fill={`url(#rw-plate-${theme})`}
          stroke={palette.brass}
          strokeWidth={1.2}
        />
        <circle
          cx={cx}
          cy={cy}
          r={rZodiacOuter}
          fill="none"
          stroke={palette.hairline}
          strokeWidth={0.8}
        />

        {/* 12 Zodiac Sign Wedges */}
        {ZODIAC_SIGNS.map((sign: ZodiacSign, idx: number) => {
          const startLon = idx * 30;
          const endLon = startLon + 30;
          const pStart = eclipticToXY(startLon, chart.ascLon, rZodiacOuter, cx, cy);
          const pEnd = eclipticToXY(endLon, chart.ascLon, rZodiacOuter, cx, cy);
          const midPt = eclipticToXY(startLon + 15, chart.ascLon, (rZodiacOuter + rZodiacInner) / 2, cx, cy);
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
          return (
            <g key={sign}>
              <path
                d={path}
                fill={idx % 2 === 0 ? palette.ringOdd : palette.ringEven}
                stroke={palette.hairline}
                strokeWidth={0.75}
              />
              <text
                x={midPt.x}
                y={midPt.y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={compact ? 12.5 : 13.5}
                fill={isAscSign || isMcSign ? palette.brassStrong : palette.inkMuted}
                fontWeight={isAscSign || isMcSign ? 600 : 400}
                style={{ fontFamily: 'var(--font-serif, "EB Garamond", Georgia, serif)' }}
              >
                {ZODIAC_GLYPHS[sign]}
              </text>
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

        {/* Subtle Inner Track Circle */}
        <circle
          cx={cx}
          cy={cy}
          r={rHouseLabel - 10}
          fill="none"
          stroke={palette.hairline}
          strokeWidth={0.6}
        />

        {/* Burnished Brass ASC–DSC Horizon & MC–IC Meridian Crosshairs */}
        <g aria-hidden="true">
          {/* MC–IC Meridian */}
          <line
            x1={mcPt.x}
            y1={mcPt.y}
            x2={icPt.x}
            y2={icPt.y}
            stroke={palette.brass}
            strokeWidth={1.15}
            strokeOpacity={0.78}
          />
          {/* ASC–DSC Horizon */}
          <line
            x1={ascPt.x}
            y1={ascPt.y}
            x2={dscPt.x}
            y2={dscPt.y}
            stroke={palette.brassStrong}
            strokeWidth={1.45}
            strokeOpacity={0.92}
          />
          {/* Miniature ASC pointer arrowhead at 9 o'clock */}
          <polygon
            points={`${cx - rZodiacInner + 2},${cy} ${cx - rZodiacInner + 9},${cy - 3.5} ${cx - rZodiacInner + 9},${cy + 3.5}`}
            fill={palette.brassStrong}
          />
          {/* Miniature MC diamond */}
          {(() => {
            const p = eclipticToXY(chart.mcLon, chart.ascLon, rZodiacInner - 3, cx, cy);
            return (
              <circle
                cx={p.x}
                cy={p.y}
                r={2.8}
                fill={palette.brassStrong}
              />
            );
          })()}
        </g>

        {/* Center Observatory Medallion */}
        <circle
          cx={cx}
          cy={cy}
          r={rCenter}
          fill={palette.centerFill}
          stroke={palette.brass}
          strokeWidth={1.05}
        />
        <circle
          cx={cx}
          cy={cy}
          r={rCenter - 4}
          fill="none"
          stroke={palette.hairline}
          strokeWidth={0.6}
          strokeDasharray="1.8 2.4"
        />

        {/* Center Readout: City & Angles */}
        <text
          x={cx}
          y={cy - 10}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={compact ? 10 : 11}
          fontWeight={600}
          fill={palette.ink}
          style={{ fontFamily: 'var(--font-serif, "EB Garamond", Georgia, serif)' }}
        >
          {shortCity}
        </text>
        <text
          x={cx}
          y={cy + 6}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={8.5}
          fill={palette.brassStrong}
          style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
        >
          ASC {ZODIAC_GLYPHS[chart.ascSign]} {Math.floor(chart.ascDegree)}°
        </text>
        <text
          x={cx}
          y={cy + 19}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={8.5}
          fill={palette.inkMuted}
          style={{ fontFamily: 'var(--font-mono, "Azeret Mono", monospace)' }}
        >
          MC {ZODIAC_GLYPHS[chart.mcSign]} {Math.floor(chart.mcDegree)}°
        </text>

        {/* Rim Axis Labels (ASC / DSC / MC / IC) */}
        <g
          style={{
            fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
            fontSize: 8.5,
            fontWeight: 600,
          }}
        >
          {/* ASC badge at left */}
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

          {/* DSC badge at right */}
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

          {/* MC badge */}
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

          {/* IC badge */}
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

        {/* 10 Planetary Markers with Leader Ticks & Angular Halos */}
        {placedPlanets.map(({ data, trueAngleDeg, displayAngleDeg, tier }) => {
          const color = getPlanetColor(data.planet);
          const isSelected = activePlanet?.planet === data.planet;
          const rNode = tier === 0 ? rPlanetOuter : rPlanetInner;
          const rimPt = eclipticToXY(trueAngleDeg, chart.ascLon, rPlanetRim, cx, cy);
          const exactInnerPt = eclipticToXY(trueAngleDeg, chart.ascLon, rPlanetRim - 5, cx, cy);
          const nodePt = eclipticToXY(displayAngleDeg, chart.ascLon, rNode, cx, cy);

          return (
            <g
              key={data.planet}
              tabIndex={0}
              role="button"
              aria-label={`${data.planet} in ${data.sign} at ${formatDegMin(data.degreeInSign)}, House ${data.house}${data.isAngular ? ' (Angular)' : ''}`}
              style={{ cursor: 'pointer', outline: 'none' }}
              onMouseEnter={() => setActivePlanet(data)}
              onMouseLeave={() => setActivePlanet((curr) => (curr?.planet === data.planet ? null : curr))}
              onFocus={() => setActivePlanet(data)}
              onBlur={() => setActivePlanet((curr) => (curr?.planet === data.planet ? null : curr))}
            >
              {/* Exact ecliptic degree tick & leader line */}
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
                strokeWidth={isSelected ? 1.1 : 0.7}
                strokeOpacity={isSelected ? 0.9 : 0.4}
              />

              {/* Golden highlight aura for angular-house planets (Houses 1, 4, 7, 10) */}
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

              {/* Planet medallion */}
              <circle
                cx={nodePt.x}
                cy={nodePt.y}
                r={isSelected ? 10 : 8.8}
                fill={palette.nodeBg}
                stroke={isSelected ? palette.brassStrong : color}
                strokeWidth={isSelected ? 1.65 : data.isAngular ? 1.35 : 1.05}
              />
              <text
                x={nodePt.x}
                y={nodePt.y + 0.5}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={isSelected ? 12 : 11}
                fill={color}
                fontWeight={600}
              >
                {PLANET_GLYPHS[data.planet]}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Interactive Status / Hover Readout Strip (Zero Layout Shift) */}
      <div
        role="status"
        aria-live="polite"
        style={{
          width: '100%',
          minHeight: 34,
          padding: '6px 10px',
          borderRadius: 3,
          border: `1px solid ${palette.badgeBorder}`,
          background: palette.badgeBg,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: 12,
          color: palette.ink,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {activePlanet ? (
          <>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 500 }}>
              <span style={{ color: getPlanetColor(activePlanet.planet), fontSize: 14 }}>
                {PLANET_GLYPHS[activePlanet.planet]}
              </span>
              <span>{activePlanet.planet}</span>
              <span style={{ color: palette.inkMuted }}>
                {ZODIAC_GLYPHS[activePlanet.sign]} {activePlanet.sign} {formatDegMin(activePlanet.degreeInSign)}
              </span>
            </span>
            <span
              style={{
                fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                fontSize: 11,
                color: activePlanet.isAngular ? palette.brassStrong : palette.inkMuted,
                whiteSpace: 'nowrap',
              }}
            >
              House {ROMAN_HOUSES[activePlanet.house - 1]}
              {activePlanet.isAngular ? ' · Angular' : ''}
            </span>
          </>
        ) : (
          <>
            <span style={{ color: palette.inkMuted }}>
              Whole-Sign ·{' '}
              <strong style={{ color: palette.ink, fontWeight: 500 }}>
                {chart.ascSign} Rising
              </strong>
              , {chart.mcSign} MC
            </span>
            <span
              style={{
                fontFamily: 'var(--font-mono, "Azeret Mono", monospace)',
                fontSize: 11,
                color: palette.brassStrong,
                whiteSpace: 'nowrap',
              }}
            >
              {chart.angularPlanets.length} angular
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export default RelocatedWheel;
