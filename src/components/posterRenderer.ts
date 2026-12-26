import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type {
  Angle,
  BirthInput,
  CityLocation,
  CityScoreResult,
  CoupleCityScoreResult,
  Dimension,
  Planet,
  PlanetaryLine,
  RelocatedChartResult,
  SolarTerminatorResult,
  TimezoneResolution,
} from '../engine/types';
import {
  DIMENSIONS,
  computeRelocatedChart,
  computeSolarTerminator,
} from '../engine';
import {
  ANGLE_STYLES,
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
  PLANET_GLYPHS,
  getCityAnswerSummary,
} from '../data/interpretations';
import worldLandRaw from '../data/worldLand.json';
import nightLightsRaw from '../data/nightLights.json';
import { formatCoordinate } from './BirthplaceSearch';

const worldLand = worldLandRaw as unknown as FeatureCollection<Polygon | MultiPolygon>;
const defaultNightLights = nightLightsRaw as unknown as [number, number, number][];

export type PosterEdition = 'nocturne' | 'parchment' | 'boarding-pass';

export interface PosterRenderOptions {
  edition?: PosterEdition;
  title: string;
  subtitle?: string;
  birthInput: BirthInput;
  timezone: TimezoneResolution;
  lines: PlanetaryLine[];
  visiblePlanets: ReadonlySet<Planet>;
  visibleAngles: ReadonlySet<Angle>;
  useAllLines: boolean;
  topCities: CityScoreResult[];
  couplesMode: boolean;
  partnerInput?: BirthInput;
  partnerLines?: PlanetaryLine[];
  topCoupleCities?: CoupleCityScoreResult[];
  /** Hide birth date & exact time on exported artwork (privacy-first default: true) */
  hideBirthDetails?: boolean;
  /** Target city for Edition III (Destination Boarding Pass) */
  boardingCity?: CityScoreResult | null;
  /** Active visual theme (used to tint Edition III ticket) */
  theme?: 'nocturne' | 'parchment';
  /** Optional precomputed birth-moment Solar Terminator */
  solarTerminator?: SolarTerminatorResult | null;
  /** Optional precomputed Relocated Chart for the boarding pass city */
  relocatedChart?: RelocatedChartResult | null;
  /** Optional offline night-lights clusters [lon, lat, intensity] */
  nightLights?: [number, number, number][];
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

// Authentic Robinson pseudo-cylindrical projection lookup table (0° to 90° in 5° steps)
const ROBINSON_PLEN = [
  1.0, 0.9986, 0.9954, 0.99, 0.9822, 0.973, 0.96, 0.9427, 0.9216, 0.8962,
  0.8679, 0.835, 0.7986, 0.7597, 0.7186, 0.6732, 0.6213, 0.5722, 0.5322,
];
const ROBINSON_PDFE = [
  0.0, 0.062, 0.124, 0.186, 0.248, 0.31, 0.372, 0.434, 0.4958, 0.5571,
  0.6176, 0.6769, 0.7346, 0.7903, 0.8435, 0.8936, 0.9394, 0.9761, 1.0,
];

function projectRobinsonUnit(lon: number, lat: number): [number, number] {
  const clampedLat = Math.max(-90, Math.min(90, lat));
  const absLat = Math.abs(clampedLat);
  const idxFloat = absLat / 5;
  const i0 = Math.min(17, Math.floor(idxFloat));
  const t = idxFloat - i0;
  const plen = ROBINSON_PLEN[i0] + (ROBINSON_PLEN[i0 + 1] - ROBINSON_PLEN[i0]) * t;
  const pdfe = ROBINSON_PDFE[i0] + (ROBINSON_PDFE[i0 + 1] - ROBINSON_PDFE[i0]) * t;
  const x = (lon / 180) * plen; // [-1, 1]
  const y = -Math.sign(clampedLat) * pdfe; // [-1, 1], north is negative y
  return [x, y];
}

function projectRobinson(
  lon: number,
  lat: number,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
): [number, number] {
  const [ux, uy] = projectRobinsonUnit(lon, lat);
  return [cx + ux * halfW, cy + uy * halfH];
}

interface OrthoResult {
  x: number;
  y: number;
  visible: boolean;
  cosC: number;
}

function projectOrtho(
  lon: number,
  lat: number,
  centerLon: number,
  centerLat: number,
  cx: number,
  cy: number,
  r: number,
): OrthoResult {
  const phi = lat * DEG2RAD;
  const phi0 = centerLat * DEG2RAD;
  const dLam = (lon - centerLon) * DEG2RAD;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const sinPhi0 = Math.sin(phi0);
  const cosPhi0 = Math.cos(phi0);
  const cosDLam = Math.cos(dLam);
  const sinDLam = Math.sin(dLam);

  const cosC = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLam;
  const x = cx + r * cosPhi * sinDLam;
  const y = cy - r * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLam);
  return { x, y, visible: cosC >= 0, cosC };
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function normalizePosterTitle(raw: string | undefined, fallback: string): string {
  const cleaned = (raw || fallback).trim().replace(/\s*[—–]\s*/g, ' · ');
  return cleaned || fallback;
}

/**
 * Crisp monochrome Canvas2D vector paths for all 12 zodiac signs so exported
 * posters never render OS color-emoji boxes (Windows/Mac/iOS safe).
 */
function drawZodiacVectorGlyph(
  ctx: CanvasRenderingContext2D,
  sign: string,
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const s = r * 0.78;
  ctx.beginPath();

  switch (sign) {
    case 'Aries':
      ctx.moveTo(0, s * 0.9);
      ctx.lineTo(0, -s * 0.15);
      ctx.moveTo(0, -s * 0.15);
      ctx.bezierCurveTo(-s * 0.05, -s * 1.0, -s * 1.0, -s * 0.95, -s * 0.85, -s * 0.18);
      ctx.moveTo(0, -s * 0.15);
      ctx.bezierCurveTo(s * 0.05, -s * 1.0, s * 1.0, -s * 0.95, s * 0.85, -s * 0.18);
      break;
    case 'Taurus':
      ctx.arc(0, s * 0.25, s * 0.56, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.78, -s * 0.78);
      ctx.quadraticCurveTo(0, -s * 0.15, s * 0.78, -s * 0.78);
      break;
    case 'Gemini':
      ctx.moveTo(-s * 0.72, -s * 0.82);
      ctx.quadraticCurveTo(0, -s * 0.56, s * 0.72, -s * 0.82);
      ctx.moveTo(-s * 0.72, s * 0.82);
      ctx.quadraticCurveTo(0, s * 0.56, s * 0.72, s * 0.82);
      ctx.moveTo(-s * 0.34, -s * 0.68);
      ctx.lineTo(-s * 0.34, s * 0.68);
      ctx.moveTo(s * 0.34, -s * 0.68);
      ctx.lineTo(s * 0.34, s * 0.68);
      break;
    case 'Cancer':
      ctx.arc(-s * 0.42, -s * 0.22, s * 0.28, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.42, -s * 0.5);
      ctx.quadraticCurveTo(s * 0.28, -s * 0.86, s * 0.82, -s * 0.16);
      ctx.moveTo(s * 0.7, s * 0.22);
      ctx.arc(s * 0.42, s * 0.22, s * 0.28, 0, Math.PI * 2);
      ctx.moveTo(s * 0.42, s * 0.5);
      ctx.quadraticCurveTo(-s * 0.28, s * 0.86, -s * 0.82, s * 0.16);
      break;
    case 'Leo':
      ctx.arc(-s * 0.46, s * 0.28, s * 0.3, 0, Math.PI * 2);
      ctx.moveTo(-s * 0.22, s * 0.08);
      ctx.bezierCurveTo(-s * 0.15, -s * 0.9, s * 0.68, -s * 0.88, s * 0.56, -s * 0.02);
      ctx.bezierCurveTo(s * 0.48, s * 0.46, s * 0.3, s * 0.82, s * 0.8, s * 0.68);
      break;
    case 'Virgo':
      ctx.moveTo(-s * 0.72, -s * 0.62);
      ctx.lineTo(-s * 0.72, s * 0.48);
      ctx.moveTo(-s * 0.72, -s * 0.25);
      ctx.quadraticCurveTo(-s * 0.36, -s * 0.82, -s * 0.2, -s * 0.2);
      ctx.lineTo(-s * 0.2, s * 0.48);
      ctx.moveTo(-s * 0.2, -s * 0.25);
      ctx.quadraticCurveTo(s * 0.16, -s * 0.82, s * 0.32, -s * 0.2);
      ctx.lineTo(s * 0.32, s * 0.55);
      ctx.quadraticCurveTo(s * 0.32, s * 0.88, s * 0.78, s * 0.72);
      ctx.moveTo(s * 0.32, -s * 0.18);
      ctx.quadraticCurveTo(s * 0.9, -s * 0.62, s * 0.74, s * 0.1);
      ctx.quadraticCurveTo(s * 0.58, s * 0.56, s * 0.02, s * 0.72);
      break;
    case 'Libra':
      ctx.moveTo(-s * 0.84, s * 0.56);
      ctx.lineTo(s * 0.84, s * 0.56);
      ctx.moveTo(-s * 0.84, s * 0.16);
      ctx.lineTo(-s * 0.38, s * 0.16);
      ctx.arc(0, s * 0.12, s * 0.38, Math.PI, 0, false);
      ctx.lineTo(s * 0.84, s * 0.16);
      break;
    case 'Scorpio':
      ctx.moveTo(-s * 0.76, -s * 0.62);
      ctx.lineTo(-s * 0.76, s * 0.48);
      ctx.moveTo(-s * 0.76, -s * 0.24);
      ctx.quadraticCurveTo(-s * 0.4, -s * 0.82, -s * 0.22, -s * 0.18);
      ctx.lineTo(-s * 0.22, s * 0.48);
      ctx.moveTo(-s * 0.22, -s * 0.24);
      ctx.quadraticCurveTo(s * 0.16, -s * 0.82, s * 0.32, -s * 0.18);
      ctx.lineTo(s * 0.32, s * 0.36);
      ctx.quadraticCurveTo(s * 0.34, s * 0.78, s * 0.82, s * 0.62);
      ctx.moveTo(s * 0.56, s * 0.36);
      ctx.lineTo(s * 0.86, s * 0.62);
      ctx.lineTo(s * 0.58, s * 0.86);
      break;
    case 'Sagittarius':
      ctx.moveTo(-s * 0.72, s * 0.72);
      ctx.lineTo(s * 0.72, -s * 0.72);
      ctx.moveTo(s * 0.18, -s * 0.72);
      ctx.lineTo(s * 0.72, -s * 0.72);
      ctx.lineTo(s * 0.72, -s * 0.18);
      ctx.moveTo(-s * 0.58, -s * 0.04);
      ctx.lineTo(s * 0.04, s * 0.58);
      break;
    case 'Capricorn':
      ctx.moveTo(-s * 0.72, -s * 0.56);
      ctx.lineTo(-s * 0.44, -s * 0.56);
      ctx.lineTo(-s * 0.44, s * 0.46);
      ctx.moveTo(-s * 0.44, -s * 0.2);
      ctx.quadraticCurveTo(-s * 0.06, -s * 0.78, s * 0.12, -s * 0.12);
      ctx.lineTo(s * 0.12, s * 0.58);
      ctx.quadraticCurveTo(s * 0.12, s * 0.88, s * 0.58, s * 0.76);
      ctx.moveTo(s * 0.54, s * 0.16);
      ctx.arc(s * 0.48, s * 0.42, s * 0.28, -Math.PI * 0.5, Math.PI * 1.5, false);
      break;
    case 'Aquarius':
      ctx.moveTo(-s * 0.82, -s * 0.18);
      ctx.lineTo(-s * 0.42, -s * 0.52);
      ctx.lineTo(0, -s * 0.18);
      ctx.lineTo(s * 0.42, -s * 0.52);
      ctx.lineTo(s * 0.82, -s * 0.18);
      ctx.moveTo(-s * 0.82, s * 0.42);
      ctx.lineTo(-s * 0.42, s * 0.08);
      ctx.lineTo(0, s * 0.42);
      ctx.lineTo(s * 0.42, s * 0.08);
      ctx.lineTo(s * 0.82, s * 0.42);
      break;
    case 'Pisces':
      ctx.moveTo(-s * 0.56, -s * 0.78);
      ctx.quadraticCurveTo(-s * 0.1, 0, -s * 0.56, s * 0.78);
      ctx.moveTo(s * 0.56, -s * 0.78);
      ctx.quadraticCurveTo(s * 0.1, 0, s * 0.56, s * 0.78);
      ctx.moveTo(-s * 0.8, 0);
      ctx.lineTo(s * 0.8, 0);
      break;
    default:
      ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.length > 0) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth) {
      let trimmed = last;
      while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
        trimmed = trimmed.slice(0, -1);
      }
      lines[maxLines - 1] = `${trimmed}…`;
    }
  }
  return lines;
}

function pickCuratedTop(cities: CityScoreResult[], count = 3): CityScoreResult[] {
  const curated = cities.filter((c) => c.city.tier !== 'unfiltered');
  return (curated.length >= count ? curated : cities).slice(0, count);
}

function drawCornerTicks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  const corners: [number, number, number, number][] = [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * len, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * len);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

function drawAstrolabeEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  stroke: string,
  accent: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -r * 1.28);
  ctx.lineTo(0, r * 1.28);
  ctx.moveTo(-r * 1.28, 0);
  ctx.lineTo(r * 1.28, 0);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, r * 0.16), 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();
}

function drawCompassStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.3;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawEngravedCompassRose(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  ink: string,
  accent: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const len = i % 2 === 0 ? r * 0.92 : r * 0.62;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.strokeStyle = i === 0 ? accent : ink;
    ctx.lineWidth = i % 2 === 0 ? 1.4 : 0.85;
    ctx.stroke();
  }

  ctx.globalAlpha = 0.8;
  ctx.fillStyle = accent;
  ctx.font = '600 10px "Hanken Grotesk", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -r - 4);
  ctx.restore();
}

/**
 * Projects a GeoJSON polygon ring onto an orthographic sphere, smoothly clamping
 * back-hemisphere vertices to the horizon limb so land shapes never wrap inside-out.
 */
function traceOrthoRing(
  ctx: CanvasRenderingContext2D,
  ring: number[][],
  centerLon: number,
  centerLat: number,
  cx: number,
  cy: number,
  r: number,
) {
  if (ring.length < 3) return;
  let anyVisible = false;
  const pts: OrthoResult[] = [];
  for (let i = 0; i < ring.length; i++) {
    const p = projectOrtho(ring[i][0], ring[i][1], centerLon, centerLat, cx, cy, r);
    if (p.visible) anyVisible = true;
    pts.push(p);
  }
  if (!anyVisible) return;

  for (let i = 0; i < pts.length; i++) {
    let { x, y } = pts[i];
    if (!pts[i].visible) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      x = cx + (dx / dist) * (r + 1.5);
      y = cy + (dy / dist) * (r + 1.5);
    }
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawOrthoGlobePlate(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  centerLon: number,
  centerLat: number,
  options: PosterRenderOptions,
  solarTerminator: SolarTerminatorResult | null,
  markers: { city: CityLocation; rank?: number; score?: number; isOrigin?: boolean }[],
) {
  // Subtle outer atmospheric glow halo
  const halo = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * 1.24);
  halo.addColorStop(0, 'rgba(92, 134, 198, 0.24)');
  halo.addColorStop(0.35, 'rgba(212, 174, 106, 0.14)');
  halo.addColorStop(1, 'rgba(5, 9, 20, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.24, 0, Math.PI * 2);
  ctx.fill();

  // Outer brass armillary bezel ring + degree ticks
  ctx.save();
  ctx.strokeStyle = 'rgba(212, 174, 106, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 20, 0, Math.PI * 2);
  ctx.stroke();

  for (let deg = 0; deg < 360; deg += 5) {
    const a = deg * DEG2RAD;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const rIn = r + (isMajor ? 6 : isMid ? 9 : 13);
    const rOut = r + 20;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.strokeStyle = isMajor ? 'rgba(212, 174, 106, 0.58)' : 'rgba(212, 174, 106, 0.2)';
    ctx.lineWidth = isMajor ? 1.3 : 0.8;
    ctx.stroke();
  }
  ctx.restore();

  // Clip strictly inside the globe circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Deep ocean sphere gradient
  const ocean = ctx.createRadialGradient(
    cx - r * 0.28,
    cy - r * 0.28,
    r * 0.1,
    cx,
    cy,
    r * 1.04,
  );
  ocean.addColorStop(0, '#13213D');
  ocean.addColorStop(0.55, '#091122');
  ocean.addColorStop(1, '#040812');
  ctx.fillStyle = ocean;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Spherical 20° graticule arcs
  ctx.strokeStyle = 'rgba(212, 174, 106, 0.1)';
  ctx.lineWidth = 0.7;
  for (let lon = -180; lon < 180; lon += 20) {
    ctx.beginPath();
    let drawing = false;
    for (let lat = -84; lat <= 84; lat += 4) {
      const p = projectOrtho(lon, lat, centerLon, centerLat, cx, cy, r);
      if (p.visible) {
        if (!drawing) {
          ctx.moveTo(p.x, p.y);
          drawing = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      } else {
        drawing = false;
      }
    }
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 20) {
    ctx.beginPath();
    let drawing = false;
    for (let lon = -180; lon <= 180; lon += 4) {
      const p = projectOrtho(lon, lat, centerLon, centerLat, cx, cy, r);
      if (p.visible) {
        if (!drawing) {
          ctx.moveTo(p.x, p.y);
          drawing = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      } else {
        drawing = false;
      }
    }
    ctx.strokeStyle = lat === 0 ? 'rgba(212, 174, 106, 0.24)' : 'rgba(212, 174, 106, 0.09)';
    ctx.lineWidth = lat === 0 ? 1.05 : 0.7;
    ctx.stroke();
  }

  // Land polygons
  ctx.beginPath();
  for (const feature of worldLand.features) {
    const geom = feature.geometry;
    if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) {
        traceOrthoRing(ctx, ring, centerLon, centerLat, cx, cy, r);
      }
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        for (const ring of poly) {
          traceOrthoRing(ctx, ring, centerLon, centerLat, cx, cy, r);
        }
      }
    }
  }
  ctx.fillStyle = '#142038';
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 174, 106, 0.42)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Offline night-city light stippling (clipped to front hemisphere)
  const lights =
    options.nightLights && options.nightLights.length > 0
      ? options.nightLights
      : defaultNightLights;
  if (lights.length > 0) {
    const subLatRad = (solarTerminator?.subsolarLat ?? 0) * DEG2RAD;
    const subLon = solarTerminator?.subsolarLon ?? 0;
    for (let i = 0; i < lights.length; i++) {
      const [lon, lat, intensity] = lights[i];
      const p = projectOrtho(lon, lat, centerLon, centerLat, cx, cy, r);
      if (!p.visible || p.cosC < 0.04) continue;
      // Check whether dot lies on the night hemisphere relative to subsolar point
      const dotSun =
        Math.sin(lat * DEG2RAD) * Math.sin(subLatRad) +
        Math.cos(lat * DEG2RAD) * Math.cos(subLatRad) * Math.cos((lon - subLon) * DEG2RAD);
      const nightBoost = solarTerminator ? (dotSun < 0.05 ? 1.25 : 0.48) : 0.9;
      const alpha = Math.min(0.88, (0.2 + intensity * 0.65) * nightBoost * Math.min(1, p.cosC * 1.4));
      const dotR = 0.9 + intensity * 1.5;
      ctx.fillStyle = `rgba(244, 211, 142, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Birth-moment Solar Terminator crescent shadow
  if (solarTerminator) {
    const sunVecLat = solarTerminator.subsolarLat * DEG2RAD;
    const sunVecLon = solarTerminator.subsolarLon;
    // Per-pixel-fast shaded hemisphere via subtle spherical shadow mask
    const step = 4;
    ctx.save();
    const imgW = Math.ceil((r * 2) / step);
    const cosPhi0 = Math.cos(centerLat * DEG2RAD);
    const sinPhi0 = Math.sin(centerLat * DEG2RAD);
    for (let gx = 0; gx < imgW; gx++) {
      const x = cx - r + gx * step;
      const nx = (x - cx) / r;
      for (let gy = 0; gy < imgW; gy++) {
        const y = cy - r + gy * step;
        const ny = (cy - y) / r;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1.0) continue;
        const nz = Math.sqrt(1 - r2);
        const latRad = Math.asin(Math.max(-1, Math.min(1, nz * sinPhi0 + ny * cosPhi0)));
        const lon =
          centerLon +
          Math.atan2(nx, nz * cosPhi0 - ny * sinPhi0) * RAD2DEG;
        const dotSun =
          Math.sin(latRad) * Math.sin(sunVecLat) +
          Math.cos(latRad) * Math.cos(sunVecLat) * Math.cos((lon - sunVecLon) * DEG2RAD);
        if (dotSun < 0.08) {
          const depth = Math.max(0, Math.min(1, (0.08 - dotSun) / 0.34));
          ctx.fillStyle = `rgba(3, 6, 14, ${(depth * 0.44).toFixed(3)})`;
          ctx.fillRect(x, y, step + 0.5, step + 0.5);
        }
      }
    }
    ctx.restore();

    // Subtle luminous twilight terminator curve
    for (const seg of solarTerminator.terminatorLine) {
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i < seg.length; i++) {
        const p = projectOrtho(seg[i][0], seg[i][1], centerLon, centerLat, cx, cy, r);
        if (p.visible) {
          if (!drawing) {
            ctx.moveTo(p.x, p.y);
            drawing = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        } else {
          drawing = false;
        }
      }
      ctx.strokeStyle = 'rgba(244, 211, 142, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Draw planetary arcs (partner muted first, then luminous primary lines)
  const drawLines = (lines: PlanetaryLine[], isPartner: boolean) => {
    for (const line of lines) {
      if (
        !options.useAllLines &&
        (!options.visiblePlanets.has(line.planet) || !options.visibleAngles.has(line.angle))
      ) {
        continue;
      }
      const color = isPartner ? '#C4CAD4' : PLANET_COLORS[line.planet].color;
      const style = ANGLE_STYLES[line.angle];
      const dash = isPartner
        ? [3, 5]
        : style.dashArray
          ? style.dashArray.map((n) => n * 2.2)
          : [];

      for (const seg of line.segments) {
        if (seg.length < 2) continue;

        if (!isPartner) {
          ctx.save();
          ctx.beginPath();
          let drawing = false;
          for (let i = 0; i < seg.length; i++) {
            const p = projectOrtho(seg[i][0], seg[i][1], centerLon, centerLat, cx, cy, r);
            if (p.visible) {
              if (!drawing) {
                ctx.moveTo(p.x, p.y);
                drawing = true;
              } else {
                ctx.lineTo(p.x, p.y);
              }
            } else {
              drawing = false;
            }
          }
          ctx.strokeStyle = color;
          ctx.globalAlpha = 0.22;
          ctx.lineWidth = 6 * style.widthScale;
          ctx.setLineDash([]);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.beginPath();
        let drawing = false;
        for (let i = 0; i < seg.length; i++) {
          const p = projectOrtho(seg[i][0], seg[i][1], centerLon, centerLat, cx, cy, r);
          if (p.visible) {
            if (!drawing) {
              ctx.moveTo(p.x, p.y);
              drawing = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            drawing = false;
          }
        }
        ctx.strokeStyle = color;
        ctx.globalAlpha = isPartner ? 0.34 : 0.94;
        ctx.lineWidth = (isPartner ? 1.2 : 1.9) * style.widthScale;
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.restore();
      }
    }
  };

  if (options.couplesMode && options.partnerLines) {
    drawLines(options.partnerLines, true);
  }
  drawLines(options.lines, false);

  // Spherical inner limb highlight for genuine 3D orb depth
  const limb = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, r);
  limb.addColorStop(0, 'rgba(5, 9, 20, 0)');
  limb.addColorStop(0.84, 'rgba(5, 9, 20, 0.22)');
  limb.addColorStop(1, 'rgba(130, 175, 230, 0.28)');
  ctx.fillStyle = limb;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  ctx.restore();

  // Crisp gold rim stroke around sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(212, 174, 106, 0.68)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Plot visible city & origin markers over the sphere with collision avoidance
  const boxes: { x: number; y: number; w: number; h: number }[] = [];
  for (const m of markers) {
    const p = projectOrtho(m.city.lon, m.city.lat, centerLon, centerLat, cx, cy, r);
    if (!p.visible || p.cosC < 0.08) continue;

    if (m.isOrigin) {
      drawCompassStar(ctx, p.x, p.y, 10, '#F5EFE3', '#D4AE6A');
      continue;
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(6, 11, 21, 0.9)';
    ctx.fill();
    ctx.strokeStyle = '#D4AE6A';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.3, 0, Math.PI * 2);
    ctx.fillStyle = '#F5EFE3';
    ctx.fill();

    const label = m.rank ? `#${m.rank} ${m.city.name}` : m.city.name;
    ctx.font = '600 16px "Hanken Grotesk", system-ui, sans-serif';
    const bw = ctx.measureText(label).width + 16;
    const bh = 24;
    let lx = p.x + 14;
    let ly = p.y - 12;
    if (lx + bw > cx + r + 36) lx = p.x - 14 - bw;

    const overlaps = (x: number, y: number) =>
      boxes.some(
        (b) => x < b.x + b.w + 4 && x + bw + 4 > b.x && y < b.y + b.h + 4 && y + bh + 4 > b.y,
      );
    if (overlaps(lx, ly)) {
      const tries: [number, number][] = [
        [lx, p.y + 16],
        [lx, p.y - 40],
        [p.x - 14 - bw, p.y - 12],
        [p.x - 14 - bw, p.y + 16],
      ];
      for (const [tx, ty] of tries) {
        if (!overlaps(tx, ty)) {
          lx = tx;
          ly = ty;
          break;
        }
      }
    }
    boxes.push({ x: lx, y: ly, w: bw, h: bh });

    ctx.fillStyle = 'rgba(6, 11, 21, 0.9)';
    ctx.fillRect(lx, ly, bw, bh);
    ctx.strokeStyle = 'rgba(212, 174, 106, 0.56)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx, ly, bw, bh);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#F5EFE3';
    ctx.fillText(label, lx + 8, ly + 17);
    ctx.restore();
  }
}

function drawAngleLegendStrip(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y: number,
  width: number,
  lineColor: string,
  textColor: string,
) {
  const items: { label: string; dash: number[] }[] = [
    { label: 'MC Meridian', dash: [] },
    { label: 'IC Lower', dash: [3, 4] },
    { label: 'ASC Rising', dash: [10, 5] },
    { label: 'DSC Setting', dash: [12, 4, 3, 4] },
  ];
  const step = width / items.length;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = '500 15px "Hanken Grotesk", system-ui, sans-serif';
  items.forEach((item, idx) => {
    const ix = x0 + idx * step + 12;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ix, y - 5);
    ctx.lineTo(ix + 28, y - 5);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2;
    ctx.setLineDash(item.dash);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = textColor;
    ctx.fillText(item.label, ix + 36, y);
  });
  ctx.restore();
}

function drawDestinationStampRow(
  ctx: CanvasRenderingContext2D,
  x0: number,
  yTop: number,
  width: number,
  rank: number,
  name: string,
  country: string,
  lat: number,
  lon: number,
  score: number,
  scores: Record<Dimension, number>,
  lineSummary: string,
  vibe: string | undefined,
  palette: {
    ink: string;
    muted: string;
    accent: string;
    barTrack: string;
    rule: string;
    stampFill: string;
  },
  subNote?: string,
): number {
  ctx.save();

  // Rank number
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.accent;
  ctx.font = '600 22px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(`0${rank}`, x0, yTop + 30);

  // City Name
  ctx.fillStyle = palette.ink;
  ctx.font = '600 42px "Bodoni Moda", Georgia, serif';
  ctx.fillText(name, x0 + 56, yTop + 32);

  // Country & coordinates (Azeret Mono)
  ctx.fillStyle = palette.muted;
  ctx.font = '400 16px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(
    `${country}   ·   ${formatCoordinate(lat, lon)}`,
    x0 + 56,
    yTop + 60,
  );

  // Optional vibe tag on left below coords
  let infoY = yTop + 90;
  if (vibe) {
    ctx.fillStyle = palette.ink;
    ctx.font = 'italic 20px "EB Garamond", Georgia, serif';
    ctx.fillText(vibe, x0 + 56, yTop + 88);
    infoY = yTop + 114;
  }

  // Score Stamp Medallion (right side)
  const stampCx = x0 + width - 46;
  const stampCy = yTop + 34;
  ctx.beginPath();
  ctx.arc(stampCx, stampCy, 40, 0, Math.PI * 2);
  ctx.fillStyle = palette.stampFill;
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stampCx, stampCy, 34, 0, Math.PI * 2);
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.fillStyle = palette.ink;
  ctx.font = '600 32px "Bodoni Moda", Georgia, serif';
  ctx.fillText(String(score), stampCx, stampCy + 8);
  ctx.fillStyle = palette.muted;
  ctx.font = '500 10px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('INDEX', stampCx, stampCy + 23);

  // Active planetary line summary
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.accent;
  ctx.font = '500 17px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText(lineSummary, x0 + 56, infoY);

  if (subNote) {
    ctx.fillStyle = palette.muted;
    ctx.font = '400 15px "Hanken Grotesk", system-ui, sans-serif';
    ctx.fillText(subNote, x0 + 56, infoY + 24);
  }

  // 5-dimension bar strip
  const barY = infoY + (subNote ? 52 : 30);
  const colW = (width - 56) / 5;
  DIMENSIONS.forEach((dim, dIdx) => {
    const bx = x0 + 56 + dIdx * colW;
    const bw = colW - 22;
    const val = scores[dim];

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.muted;
    ctx.font = '500 14px "Hanken Grotesk", system-ui, sans-serif';
    ctx.fillText(dim, bx, barY);

    ctx.textAlign = 'right';
    ctx.fillStyle = palette.ink;
    ctx.font = '500 14px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(String(val), bx + bw, barY);

    ctx.fillStyle = palette.barTrack;
    ctx.fillRect(bx, barY + 8, bw, 4.5);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(bx, barY + 8, Math.max(4, (bw * val) / 100), 4.5);
  });

  const endY = barY + 34;
  ctx.strokeStyle = palette.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, endY);
  ctx.lineTo(x0 + width, endY);
  ctx.stroke();

  ctx.restore();
  return endY + 20;
}

function buildMetadataLine(options: PosterRenderOptions, hideBirthDetails: boolean): string {
  const originLabel = [options.birthInput.city, options.birthInput.country]
    .filter(Boolean)
    .join(', ');
  if (hideBirthDetails) {
    return originLabel
      ? `Origin: ${originLabel}   ·   Private Edition`
      : 'Natal Locational Atlas   ·   Private Edition';
  }
  return `${options.birthInput.birthDate} at ${options.birthInput.birthTime} local   ·   ${originLabel || options.birthInput.tz}`;
}

function buildSubMetadataLine(options: PosterRenderOptions, hideBirthDetails: boolean): string {
  const gmst = options.lines[0]?.gmstHours ?? 0;
  const gmstH = Math.floor(gmst);
  const gmstM = Math.floor((gmst - gmstH) * 60);
  const coordPart =
    options.birthInput.lat !== undefined && options.birthInput.lon !== undefined
      ? formatCoordinate(options.birthInput.lat, options.birthInput.lon)
      : options.birthInput.tz;
  if (hideBirthDetails) {
    return `GMST ${String(gmstH).padStart(2, '0')}h ${String(gmstM).padStart(2, '0')}m   ·   VSOP87 Celestial Projection`;
  }
  return `UTC ${options.timezone.utcIso.slice(0, 16).replace('T', ' ')}   ·   GMST ${String(gmstH).padStart(2, '0')}h ${String(gmstM).padStart(2, '0')}m   ·   ${coordPart}`;
}

/**
 * EDITION I — Celestial Nocturne (1080×1920)
 */
function renderNocturneEdition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  options: PosterRenderOptions,
) {
  const hideBirth = options.hideBirthDetails !== false;
  const curatedTop = pickCuratedTop(options.topCities, 3);
  const topCouple = options.topCoupleCities?.slice(0, 3) ?? [];

  // 1. Deep cosmos backdrop
  const bg = ctx.createRadialGradient(W / 2, 690, 120, W / 2, 740, 1260);
  bg.addColorStop(0, '#0E1930');
  bg.addColorStop(0.45, '#070C18');
  bg.addColorStop(1, '#03060E');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle deterministic starfield — faded cleanly above the Top 3 ledger so stray dots never collide with numbers
  const rand = seededRand(19891213 + Math.round((options.lines[0]?.gmstHours ?? 0) * 100));
  for (let i = 0; i < 240; i++) {
    const sx = rand() * W;
    const sy = rand() * 1060;
    const sr = 0.45 + Math.pow(rand(), 2.8) * 1.85;
    const fadeBottom = sy > 880 ? Math.max(0, (1060 - sy) / 180) : 1;
    const alpha = (0.14 + rand() * 0.6) * fadeBottom;
    if (alpha < 0.03) continue;
    ctx.fillStyle =
      i % 9 === 0
        ? `rgba(244, 214, 150, ${alpha.toFixed(2)})`
        : `rgba(235, 240, 250, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Calm solid-gradient reading veil behind bottom Top 3 ledger
  const ledgerVeil = ctx.createLinearGradient(0, 990, 0, 1140);
  ledgerVeil.addColorStop(0, 'rgba(6, 11, 22, 0)');
  ledgerVeil.addColorStop(1, 'rgba(5, 9, 19, 0.92)');
  ctx.fillStyle = ledgerVeil;
  ctx.fillRect(42, 990, W - 84, H - 1032);

  // Engraved brass double frame
  ctx.strokeStyle = 'rgba(212, 174, 106, 0.36)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(32, 32, W - 64, H - 64);
  ctx.strokeStyle = 'rgba(212, 174, 106, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  drawCornerTicks(ctx, 32, 32, W - 64, H - 64, 16, '#D4AE6A');

  // 2. Masthead
  drawAstrolabeEmblem(ctx, W / 2, 92, 13, 'rgba(243, 237, 225, 0.55)', '#D4AE6A');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#D4AE6A';
  ctx.font = '500 16px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('MapYourStars · Celestial Nocturne', W / 2, 134);

  ctx.fillStyle = '#F3EDE1';
  ctx.font = '600 58px "Bodoni Moda", Georgia, serif';
  ctx.fillText(normalizePosterTitle(options.title, 'Natal Celestial Globe'), W / 2, 200);

  ctx.fillStyle = '#9BA9C2';
  ctx.font = '400 19px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText(buildMetadataLine(options, hideBirth), W / 2, 238);

  ctx.fillStyle = 'rgba(212, 174, 106, 0.85)';
  ctx.font = '400 15px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(buildSubMetadataLine(options, hideBirth), W / 2, 268);

  // 3. Centerpiece Orthographic 3D Earth Sphere
  const primaryCity =
    options.couplesMode && topCouple.length > 0
      ? topCouple[0].city
      : curatedTop[0]?.city ?? null;
  const centerLon = primaryCity?.lon ?? options.birthInput.lon ?? 10;
  const centerLatRaw = primaryCity?.lat ?? options.birthInput.lat ?? 25;
  const centerLat = Math.max(-28, Math.min(34, centerLatRaw * 0.6));

  let solarTerminator = options.solarTerminator ?? null;
  if (!solarTerminator) {
    try {
      solarTerminator = computeSolarTerminator(options.timezone.utcDate);
    } catch {
      solarTerminator = null;
    }
  }

  const markers: { city: CityLocation; rank?: number; score?: number; isOrigin?: boolean }[] = [];
  if (options.birthInput.lat !== undefined && options.birthInput.lon !== undefined) {
    markers.push({
      city: {
        id: '__origin__',
        name: options.birthInput.city || 'Origin',
        country: options.birthInput.country || '',
        lat: options.birthInput.lat,
        lon: options.birthInput.lon,
      },
      isOrigin: true,
    });
  }
  if (options.couplesMode && topCouple.length > 0) {
    topCouple.forEach((c, idx) =>
      markers.push({ city: c.city, rank: idx + 1, score: c.coupleScore }),
    );
  } else {
    curatedTop.forEach((c, idx) =>
      markers.push({ city: c.city, rank: idx + 1, score: c.overallScore }),
    );
  }

  const globeY = 636;
  const globeR = 308;
  drawOrthoGlobePlate(
    ctx,
    W / 2,
    globeY,
    globeR,
    centerLon,
    centerLat,
    options,
    solarTerminator,
    markers,
  );

  // Angle legend beneath globe bezel
  drawAngleLegendStrip(ctx, 76, 1002, W - 152, '#D4AE6A', '#9BA9C2');

  // 4. Top 3 Curated Destination Stamps Ledger
  let cursorY = 1048;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#D4AE6A';
  ctx.font = 'italic 23px "EB Garamond", Georgia, serif';
  ctx.fillText(
    options.couplesMode
      ? 'Top shared relocation destinations'
      : 'Top curated destinations along your sky',
    76,
    cursorY,
  );
  cursorY += 14;
  ctx.strokeStyle = 'rgba(212, 174, 106, 0.36)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(76, cursorY);
  ctx.lineTo(W - 76, cursorY);
  ctx.stroke();
  cursorY += 20;

  const stampPalette = {
    ink: '#F3EDE1',
    muted: '#9BA9C2',
    accent: '#D4AE6A',
    barTrack: 'rgba(155, 169, 194, 0.2)',
    rule: 'rgba(212, 174, 106, 0.2)',
    stampFill: 'rgba(14, 24, 44, 0.85)',
  };

  if (options.couplesMode && topCouple.length > 0) {
    topCouple.forEach((item, idx) => {
      const topShared = item.sharedLines
        .slice(0, 2)
        .map((l) => `${l.partner}: ${PLANET_GLYPHS[l.planet]} ${l.planet} ${l.angle} (${Math.round(l.distanceKm)} km)`)
        .join('   ·   ');
      cursorY = drawDestinationStampRow(
        ctx,
        76,
        cursorY,
        W - 152,
        idx + 1,
        item.city.name,
        item.city.country,
        item.city.lat,
        item.city.lon,
        item.coupleScore,
        item.scores,
        topShared || 'Balanced regional proximity',
        item.city.vibe,
        stampPalette,
        `Partner A ${item.scoreA.overallScore}  ·  Partner B ${item.scoreB.overallScore}  ·  Balance ${item.balanceScore}%`,
      );
    });
  } else {
    curatedTop.forEach((item, idx) => {
      const summary =
        item.influences.length > 0
          ? item.influences
              .slice(0, 2)
              .map(
                (inf) =>
                  `${PLANET_GLYPHS[inf.planet]} ${inf.planet} ${inf.angle} (${Math.round(inf.distanceKm)} km)`,
              )
              .join('   ·   ')
          : item.closestLine
            ? `Nearest: ${PLANET_GLYPHS[item.closestLine.planet]} ${item.closestLine.planet} ${item.closestLine.angle} (${Math.round(item.closestLine.distanceKm)} km)`
            : 'Calm canvas outside 350 km orb';
      cursorY = drawDestinationStampRow(
        ctx,
        76,
        cursorY,
        W - 152,
        idx + 1,
        item.city.name,
        item.city.country,
        item.city.lat,
        item.city.lon,
        item.overallScore,
        item.scores,
        summary,
        item.city.vibe,
        stampPalette,
      );
    });
  }

  // 5. Brass Colophon Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#D4AE6A';
  ctx.font = '500 16px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('mapyourstars.com   ·   Deterministic VSOP87 Locational Astronomy', W / 2, H - 96);

  ctx.fillStyle = 'rgba(155, 169, 194, 0.78)';
  ctx.font = '400 14px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText(
    'Original visualization for cultural self-reflection and exploration. Not legal, medical, financial, or relocation advice.',
    W / 2,
    H - 66,
  );
}

/**
 * EDITION II — Royal Engraved Atlas (1080×1920 Warm Ivory Vellum)
 */
function renderParchmentEdition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  options: PosterRenderOptions,
) {
  const hideBirth = options.hideBirthDetails !== false;
  const curatedTop = pickCuratedTop(options.topCities, 3);
  const topCouple = options.topCoupleCities?.slice(0, 3) ?? [];

  // 1. Hand-pressed warm ivory vellum paper
  const vellum = ctx.createRadialGradient(W / 2, H * 0.42, 180, W / 2, H * 0.5, 1180);
  vellum.addColorStop(0, '#F7F1E8');
  vellum.addColorStop(0.65, '#F2EAE0');
  vellum.addColorStop(1, '#E3D7C5');
  ctx.fillStyle = vellum;
  ctx.fillRect(0, 0, W, H);

  // Fine engraved double border
  ctx.strokeStyle = 'rgba(116, 84, 34, 0.62)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, W - 64, H - 64);
  ctx.strokeStyle = 'rgba(116, 84, 34, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  drawCornerTicks(ctx, 32, 32, W - 64, H - 64, 18, '#7A5822');

  // 2. Royal Atlas Masthead
  drawAstrolabeEmblem(ctx, W / 2, 92, 13, 'rgba(31, 25, 19, 0.45)', '#7A5822');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7A5822';
  ctx.font = '500 16px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('MapYourStars · Royal Engraved Atlas', W / 2, 134);

  ctx.fillStyle = '#1F1913';
  ctx.font = '600 58px "Bodoni Moda", Georgia, serif';
  ctx.fillText(normalizePosterTitle(options.title, 'Natal Relocation Atlas'), W / 2, 200);

  ctx.fillStyle = '#5A4B3C';
  ctx.font = '400 19px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText(buildMetadataLine(options, hideBirth), W / 2, 238);

  ctx.fillStyle = '#7A5822';
  ctx.font = '400 15px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(buildSubMetadataLine(options, hideBirth), W / 2, 268);

  // 3. Robinson Pseudo-Cylindrical World Engraving Plate
  const plateX = 68;
  const plateY = 316;
  const plateW = W - 136;
  const plateH = 548;
  const rcx = plateX + plateW / 2;
  const rcy = plateY + plateH / 2;
  const halfW = plateW * 0.468;
  const halfH = plateH * 0.455;

  // Rectangular archival mat
  ctx.fillStyle = '#EAE0D2';
  ctx.fillRect(plateX, plateY, plateW, plateH);
  ctx.strokeStyle = 'rgba(116, 84, 34, 0.48)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(plateX, plateY, plateW, plateH);

  // Trace Robinson projection boundary path
  const traceRobinsonOutline = () => {
    ctx.beginPath();
    for (let lat = -90; lat <= 90; lat += 3) {
      const [px, py] = projectRobinson(180, lat, rcx, rcy, halfW, halfH);
      if (lat === -90) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let lon = 180; lon >= -180; lon -= 6) {
      const [px, py] = projectRobinson(lon, 90, rcx, rcy, halfW, halfH);
      ctx.lineTo(px, py);
    }
    for (let lat = 90; lat >= -90; lat -= 3) {
      const [px, py] = projectRobinson(-180, lat, rcx, rcy, halfW, halfH);
      ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // Fill ocean inside Robinson oval
  ctx.save();
  traceRobinsonOutline();
  ctx.fillStyle = '#E4D8C5';
  ctx.fill();
  ctx.clip();

  // Sepia graticule inside Robinson boundary
  for (let lon = -180; lon <= 180; lon += 20) {
    ctx.beginPath();
    for (let lat = -90; lat <= 90; lat += 5) {
      const [px, py] = projectRobinson(lon, lat, rcx, rcy, halfW, halfH);
      if (lat === -90) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = lon === 0 ? 'rgba(122, 88, 34, 0.34)' : 'rgba(122, 88, 34, 0.14)';
    ctx.lineWidth = lon === 0 ? 1.1 : 0.7;
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 20) {
    ctx.beginPath();
    for (let lon = -180; lon <= 180; lon += 6) {
      const [px, py] = projectRobinson(lon, lat, rcx, rcy, halfW, halfH);
      if (lon === -180) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = lat === 0 ? 'rgba(122, 88, 34, 0.38)' : 'rgba(122, 88, 34, 0.14)';
    ctx.lineWidth = lat === 0 ? 1.2 : 0.7;
    ctx.stroke();
  }

  // Engraved landmass polygons
  ctx.beginPath();
  const drawRobRing = (ring: number[][]) => {
    if (ring.length < 2) return;
    for (let i = 0; i < ring.length; i++) {
      const [px, py] = projectRobinson(ring[i][0], ring[i][1], rcx, rcy, halfW, halfH);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  for (const feature of worldLand.features) {
    const geom = feature.geometry;
    if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) drawRobRing(ring);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        for (const ring of poly) drawRobRing(ring);
      }
    }
  }
  ctx.fillStyle = '#D7C9B3';
  ctx.fill();
  ctx.strokeStyle = '#735B40';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Mineral ink planetary curves (PARCHMENT_PLANET_COLORS)
  const drawRobLines = (lines: PlanetaryLine[], isPartner: boolean) => {
    for (const line of lines) {
      if (
        !options.useAllLines &&
        (!options.visiblePlanets.has(line.planet) || !options.visibleAngles.has(line.angle))
      ) {
        continue;
      }
      const ink = isPartner ? '#6F665B' : PARCHMENT_PLANET_COLORS[line.planet];
      const style = ANGLE_STYLES[line.angle];
      const dash = isPartner
        ? [3, 5]
        : style.dashArray
          ? style.dashArray.map((n) => n * 2.1)
          : [];
      for (const seg of line.segments) {
        if (seg.length < 2) continue;
        ctx.save();
        ctx.beginPath();
        seg.forEach(([lon, lat], idx) => {
          const [px, py] = projectRobinson(lon, lat, rcx, rcy, halfW, halfH);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.strokeStyle = ink;
        ctx.globalAlpha = isPartner ? 0.42 : 0.9;
        ctx.lineWidth = (isPartner ? 1.15 : 1.75) * style.widthScale;
        ctx.setLineDash(dash);
        ctx.stroke();
        ctx.restore();
      }
    }
  };
  if (options.couplesMode && options.partnerLines) {
    drawRobLines(options.partnerLines, true);
  }
  drawRobLines(options.lines, false);

  // Subtle compass rose in open South Pacific
  drawEngravedCompassRose(ctx, rcx - halfW * 0.72, rcy + halfH * 0.48, 28, '#5A4B3C', '#8C3526');

  ctx.restore();

  // Outline stroke around Robinson frame
  ctx.save();
  traceRobinsonOutline();
  ctx.strokeStyle = '#7A5822';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Origin compass star & Top 3 vermilion cartographic pins
  if (options.birthInput.lat !== undefined && options.birthInput.lon !== undefined) {
    const [bx, by] = projectRobinson(
      options.birthInput.lon,
      options.birthInput.lat,
      rcx,
      rcy,
      halfW,
      halfH,
    );
    drawCompassStar(ctx, bx, by, 9, '#F7F1E8', '#7A5822');
  }

  const markerSource =
    options.couplesMode && topCouple.length > 0
      ? topCouple.map((c) => ({ city: c.city, score: c.coupleScore }))
      : curatedTop.map((c) => ({ city: c.city, score: c.overallScore }));
  const placed: { x: number; y: number; w: number; h: number }[] = [];

  markerSource.forEach((entry, idx) => {
    const [mx, my] = projectRobinson(entry.city.lon, entry.city.lat, rcx, rcy, halfW, halfH);
    ctx.save();
    ctx.beginPath();
    ctx.arc(mx, my, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = '#F7F1E8';
    ctx.fill();
    ctx.strokeStyle = '#9C3526';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, my, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#9C3526';
    ctx.fill();

    const tag = `#${idx + 1} ${entry.city.name}`;
    ctx.font = '600 15px "Hanken Grotesk", system-ui, sans-serif';
    const bw = ctx.measureText(tag).width + 14;
    const bh = 22;
    let lx = mx + 12 + bw > plateX + plateW - 8 ? mx - 12 - bw : mx + 12;
    let ly = my - 11;
    const hit = (x: number, y: number) =>
      placed.some(
        (b) => x < b.x + b.w + 4 && x + bw + 4 > b.x && y < b.y + b.h + 4 && y + bh + 4 > b.y,
      );
    if (hit(lx, ly)) {
      const tries: [number, number][] = [
        [lx, my + 14],
        [lx, my - 34],
        [mx - 12 - bw, my - 11],
      ];
      for (const [tx, ty] of tries) {
        if (!hit(tx, ty)) {
          lx = tx;
          ly = ty;
          break;
        }
      }
    }
    placed.push({ x: lx, y: ly, w: bw, h: bh });
    ctx.fillStyle = 'rgba(247, 241, 232, 0.94)';
    ctx.fillRect(lx, ly, bw, bh);
    ctx.strokeStyle = 'rgba(122, 88, 34, 0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx, ly, bw, bh);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1F1913';
    ctx.fillText(tag, lx + 7, ly + 16);
    ctx.restore();
  });

  // Angle legend strip beneath map
  drawAngleLegendStrip(ctx, 76, 906, W - 152, '#7A5822', '#5A4B3C');

  // 4. Top 3 Curated City Ledger on Ivory Vellum
  let cursorY = 964;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7A5822';
  ctx.font = 'italic 24px "EB Garamond", Georgia, serif';
  ctx.fillText(
    options.couplesMode
      ? 'Ledger of shared destinations'
      : 'Ledger of top resonance destinations',
    76,
    cursorY,
  );
  cursorY += 14;
  ctx.strokeStyle = 'rgba(122, 88, 34, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(76, cursorY);
  ctx.lineTo(W - 76, cursorY);
  ctx.stroke();
  cursorY += 26;

  const ledgerPalette = {
    ink: '#1F1913',
    muted: '#5A4B3C',
    accent: '#7A5822',
    barTrack: 'rgba(90, 75, 60, 0.16)',
    rule: 'rgba(122, 88, 34, 0.24)',
    stampFill: 'rgba(232, 221, 206, 0.9)',
  };

  if (options.couplesMode && topCouple.length > 0) {
    topCouple.forEach((item, idx) => {
      const topShared = item.sharedLines
        .slice(0, 2)
        .map((l) => `${l.partner}: ${PLANET_GLYPHS[l.planet]} ${l.planet} ${l.angle} (${Math.round(l.distanceKm)} km)`)
        .join('   ·   ');
      cursorY = drawDestinationStampRow(
        ctx,
        76,
        cursorY,
        W - 152,
        idx + 1,
        item.city.name,
        item.city.country,
        item.city.lat,
        item.city.lon,
        item.coupleScore,
        item.scores,
        topShared || 'Balanced regional proximity',
        item.city.vibe,
        ledgerPalette,
        `Partner A ${item.scoreA.overallScore}  ·  Partner B ${item.scoreB.overallScore}  ·  Balance ${item.balanceScore}%`,
      );
    });
  } else {
    curatedTop.forEach((item, idx) => {
      const summary =
        item.influences.length > 0
          ? item.influences
              .slice(0, 2)
              .map(
                (inf) =>
                  `${PLANET_GLYPHS[inf.planet]} ${inf.planet} ${inf.angle} (${Math.round(inf.distanceKm)} km)`,
              )
              .join('   ·   ')
          : item.closestLine
            ? `Nearest: ${PLANET_GLYPHS[item.closestLine.planet]} ${item.closestLine.planet} ${item.closestLine.angle} (${Math.round(item.closestLine.distanceKm)} km)`
            : 'Calm canvas outside 350 km orb';
      cursorY = drawDestinationStampRow(
        ctx,
        76,
        cursorY,
        W - 152,
        idx + 1,
        item.city.name,
        item.city.country,
        item.city.lat,
        item.city.lon,
        item.overallScore,
        item.scores,
        summary,
        item.city.vibe,
        ledgerPalette,
      );
    });
  }

  // 5. Colophon
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7A5822';
  ctx.font = '500 16px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('mapyourstars.com   ·   Deterministic VSOP87 Locational Astronomy', W / 2, H - 96);

  ctx.fillStyle = '#5A4B3C';
  ctx.font = '400 14px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText(
    'Original visualization for cultural self-reflection and exploration. Not legal, medical, financial, or relocation advice.',
    W / 2,
    H - 66,
  );
}

/**
 * EDITION III — Destination Boarding Pass (1080×1920 Vintage-Luxury Celestial Ticket)
 */
function renderBoardingPassEdition(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  options: PosterRenderOptions,
) {
  const isParchment = options.theme === 'parchment';
  const hideBirth = options.hideBirthDetails !== false;
  const curatedTop = pickCuratedTop(options.topCities, 3);
  const target = options.boardingCity ?? curatedTop[0] ?? options.topCities[0];
  if (!target) return;

  const bgOuter = isParchment ? '#E3D7C5' : '#04070F';
  const cardBg = isParchment ? '#F7F1E7' : '#0B1222';
  const stubBg = isParchment ? '#EFE6D7' : '#080E1B';
  const ink = isParchment ? '#1F1913' : '#F3EDE1';
  const muted = isParchment ? '#5A4B3C' : '#9BA9C2';
  const accent = isParchment ? '#7A5822' : '#D4AE6A';
  const rule = isParchment ? 'rgba(122, 88, 34, 0.28)' : 'rgba(212, 174, 106, 0.28)';
  const ruleStrong = isParchment ? 'rgba(122, 88, 34, 0.62)' : 'rgba(212, 174, 106, 0.56)';
  const planetPalette = (p: Planet) =>
    isParchment ? PARCHMENT_PLANET_COLORS[p] : PLANET_COLORS[p].color;

  // Outer mat
  ctx.fillStyle = bgOuter;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative border outside ticket
  if (!isParchment) {
    const rand = seededRand(4242 + Math.round(target.city.lon * 10));
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = `rgba(243, 237, 225, ${(0.1 + rand() * 0.35).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(rand() * W, rand() * H, 0.6 + rand() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ticket silhouette with semicircular perforation punch-outs
  const tx = 64;
  const ty = 64;
  const tw = W - 128;
  const th = H - 128;
  const perfY = 1438;
  const notchR = 26;

  const traceTicket = () => {
    ctx.beginPath();
    ctx.moveTo(tx + 24, ty);
    ctx.lineTo(tx + tw - 24, ty);
    ctx.arcTo(tx + tw, ty, tx + tw, ty + 24, 24);
    ctx.lineTo(tx + tw, perfY - notchR);
    ctx.arc(tx + tw, perfY, notchR, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(tx + tw, ty + th - 24);
    ctx.arcTo(tx + tw, ty + th, tx + tw - 24, ty + th, 24);
    ctx.lineTo(tx + 24, ty + th);
    ctx.arcTo(tx, ty + th, tx, ty + th - 24, 24);
    ctx.lineTo(tx, perfY + notchR);
    ctx.arc(tx, perfY, notchR, Math.PI / 2, -Math.PI / 2, true);
    ctx.lineTo(tx, ty + 24);
    ctx.arcTo(tx, ty, tx + 24, ty, 24);
    ctx.closePath();
  };

  // Ticket drop shadow + surface
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 16;
  traceTicket();
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.restore();

  // Stub shaded background clipped inside ticket
  ctx.save();
  traceTicket();
  ctx.clip();
  ctx.fillStyle = stubBg;
  ctx.fillRect(tx, perfY, tw, ty + th - perfY);
  ctx.restore();

  // Double engraved frame inside ticket
  ctx.save();
  traceTicket();
  ctx.strokeStyle = ruleStrong;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.strokeRect(tx + 22, ty + 22, tw - 44, perfY - ty - 48);

  // Header strip
  const code = target.city.name
    .replace(/[^A-Za-z]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');
  const hashNum = Math.abs(Math.round(target.city.lat * 17 + target.city.lon * 13)) % 900 + 100;
  const serial = `MYS-${code}-${hashNum}`;

  drawAstrolabeEmblem(ctx, tx + 68, ty + 76, 15, muted, accent);
  ctx.textAlign = 'left';
  ctx.fillStyle = ink;
  ctx.font = '600 22px "Bodoni Moda", Georgia, serif';
  ctx.fillText('MapYourStars', tx + 102, ty + 73);
  ctx.fillStyle = accent;
  ctx.font = '500 13px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('Celestial Destination Boarding Pass', tx + 102, ty + 94);

  ctx.textAlign = 'right';
  ctx.fillStyle = muted;
  ctx.font = '400 15px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(serial, tx + tw - 54, ty + 82);

  // Divider below header
  ctx.strokeStyle = rule;
  ctx.beginPath();
  ctx.moveTo(tx + 44, ty + 126);
  ctx.lineTo(tx + tw - 44, ty + 126);
  ctx.stroke();

  // Origin → Destination Route Line
  const originCity = options.birthInput.city || 'Origin';
  ctx.textAlign = 'center';
  ctx.fillStyle = muted;
  ctx.font = '400 16px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(
    `${originCity.toUpperCase()}   ──────  ✦  ──────   ${code}`,
    W / 2,
    ty + 178,
  );

  // Huge Editorial City Name (auto-scaled to never overflow)
  const cityText = target.city.name;
  let cityFontSize = 104;
  ctx.font = `600 ${cityFontSize}px "Bodoni Moda", Georgia, serif`;
  while (ctx.measureText(cityText).width > tw - 110 && cityFontSize > 48) {
    cityFontSize -= 4;
    ctx.font = `600 ${cityFontSize}px "Bodoni Moda", Georgia, serif`;
  }
  ctx.fillStyle = ink;
  ctx.fillText(cityText, W / 2, ty + 292);

  // Country & Coordinates
  ctx.fillStyle = accent;
  ctx.font = '500 22px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText(
    target.city.region
      ? `${target.city.country}   ·   ${target.city.region}`
      : target.city.country,
    W / 2,
    ty + 338,
  );

  ctx.fillStyle = muted;
  ctx.font = '400 18px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(formatCoordinate(target.city.lat, target.city.lon), W / 2, ty + 372);

  // Vibe / Tagline
  const answer = getCityAnswerSummary(target);
  ctx.fillStyle = ink;
  ctx.font = 'italic 26px "EB Garamond", Georgia, serif';
  ctx.fillText(target.city.vibe || answer.vibeTag, W / 2, ty + 422);

  if (target.city.tagline) {
    ctx.fillStyle = muted;
    ctx.font = 'italic 20px "EB Garamond", Georgia, serif';
    const tLines = wrapTextLines(ctx, target.city.tagline, tw - 140, 2);
    tLines.forEach((ln, i) => {
      ctx.fillText(ln, W / 2, ty + 458 + i * 28);
    });
  }

  // Centerpiece Mini Orthographic Globe focused DIRECTLY on destination city!
  const miniR = 222;
  const miniCy = ty + 738;
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2, miniCy, miniR + 12, 0, Math.PI * 2);
  ctx.strokeStyle = rule;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, miniCy, miniR, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = isParchment ? '#E4D8C5' : '#091122';
  ctx.fillRect(W / 2 - miniR, miniCy - miniR, miniR * 2, miniR * 2);

  // Light spherical graticule
  ctx.strokeStyle = isParchment ? 'rgba(122, 88, 34, 0.16)' : 'rgba(212, 174, 106, 0.12)';
  ctx.lineWidth = 0.7;
  for (let lon = -180; lon < 180; lon += 30) {
    ctx.beginPath();
    let d = false;
    for (let lat = -84; lat <= 84; lat += 6) {
      const p = projectOrtho(lon, lat, target.city.lon, target.city.lat, W / 2, miniCy, miniR);
      if (p.visible) {
        if (!d) {
          ctx.moveTo(p.x, p.y);
          d = true;
        } else ctx.lineTo(p.x, p.y);
      } else d = false;
    }
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    ctx.beginPath();
    let d = false;
    for (let lon = -180; lon <= 180; lon += 6) {
      const p = projectOrtho(lon, lat, target.city.lon, target.city.lat, W / 2, miniCy, miniR);
      if (p.visible) {
        if (!d) {
          ctx.moveTo(p.x, p.y);
          d = true;
        } else ctx.lineTo(p.x, p.y);
      } else d = false;
    }
    ctx.stroke();
  }

  // Land polygons
  ctx.beginPath();
  for (const feature of worldLand.features) {
    const geom = feature.geometry;
    if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) {
        traceOrthoRing(ctx, ring, target.city.lon, target.city.lat, W / 2, miniCy, miniR);
      }
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        for (const ring of poly) {
          traceOrthoRing(ctx, ring, target.city.lon, target.city.lat, W / 2, miniCy, miniR);
        }
      }
    }
  }
  ctx.fillStyle = isParchment ? '#D3C3AB' : '#162440';
  ctx.fill();
  ctx.strokeStyle = isParchment ? '#735B40' : 'rgba(212, 174, 106, 0.42)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Planetary lines running through destination hemisphere
  for (const line of options.lines) {
    if (
      !options.useAllLines &&
      (!options.visiblePlanets.has(line.planet) || !options.visibleAngles.has(line.angle))
    ) {
      continue;
    }
    const style = ANGLE_STYLES[line.angle];
    ctx.save();
    ctx.strokeStyle = planetPalette(line.planet);
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1.9 * style.widthScale;
    ctx.setLineDash(style.dashArray ? style.dashArray.map((n) => n * 2) : []);
    for (const seg of line.segments) {
      ctx.beginPath();
      let d = false;
      for (let i = 0; i < seg.length; i++) {
        const p = projectOrtho(
          seg[i][0],
          seg[i][1],
          target.city.lon,
          target.city.lat,
          W / 2,
          miniCy,
          miniR,
        );
        if (p.visible) {
          if (!d) {
            ctx.moveTo(p.x, p.y);
            d = true;
          } else ctx.lineTo(p.x, p.y);
        } else d = false;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Crosshair reticle centered on destination
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(W / 2, miniCy, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, miniCy, 5, 0, Math.PI * 2);
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = ruleStrong;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(W / 2, miniCy, miniR, 0, Math.PI * 2);
  ctx.stroke();

  // Telemetry Row: Closest Active Line & Relocated Chart Seal
  const rowY = ty + 1004;
  ctx.strokeStyle = rule;
  ctx.beginPath();
  ctx.moveTo(tx + 54, rowY);
  ctx.lineTo(tx + tw - 54, rowY);
  ctx.stroke();

  const closest = target.influences[0] ?? target.closestLine;
  ctx.textAlign = 'left';
  ctx.fillStyle = muted;
  ctx.font = '500 14px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('Closest planetary line', tx + 54, rowY + 34);

  if (closest) {
    const color = planetPalette(closest.planet);
    // Bright mineral accent dot + crisp ivory/ink title so muted planets like Saturn stay vivid
    ctx.beginPath();
    ctx.arc(tx + 63, rowY + 66, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.font = '600 32px "Bodoni Moda", Georgia, serif';
    ctx.fillText(`${closest.planet} ${closest.angle}`, tx + 82, rowY + 76);

    ctx.fillStyle = muted;
    ctx.font = '400 16px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(`${Math.round(closest.distanceKm)} km from city center`, tx + 54, rowY + 108);
  } else {
    ctx.fillStyle = ink;
    ctx.font = '500 26px "EB Garamond", Georgia, serif';
    ctx.fillText('Neutral horizon zone', tx + 54, rowY + 76);
  }

  // Relocated Chart Seal (computed cleanly if not precomputed, rendered with crisp vector zodiac glyphs!)
  let reloc: RelocatedChartResult | null = options.relocatedChart ?? null;
  if (!reloc) {
    try {
      reloc = computeRelocatedChart(options.timezone.utcDate, target.city.lat, target.city.lon);
    } catch {
      reloc = null;
    }
  }

  const sealX = tx + tw - 210;
  ctx.textAlign = 'left';
  ctx.fillStyle = muted;
  ctx.font = '500 14px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('Relocated chart seal', sealX - 110, rowY + 34);

  if (reloc) {
    const ascPrefix = 'ASC';
    ctx.fillStyle = ink;
    ctx.font = '600 28px "Bodoni Moda", Georgia, serif';
    ctx.fillText(ascPrefix, sealX - 110, rowY + 74);
    const ascPrefixW = ctx.measureText(ascPrefix).width;
    drawZodiacVectorGlyph(ctx, reloc.ascSign, sealX - 110 + ascPrefixW + 22, rowY + 65, 13, accent);
    ctx.fillText(reloc.ascSign, sealX - 110 + ascPrefixW + 42, rowY + 74);

    const mcPrefix = 'Midheaven';
    ctx.fillStyle = accent;
    ctx.font = '500 23px "EB Garamond", Georgia, serif';
    ctx.fillText(mcPrefix, sealX - 110, rowY + 108);
    const mcPrefixW = ctx.measureText(mcPrefix).width;
    drawZodiacVectorGlyph(ctx, reloc.mcSign, sealX - 110 + mcPrefixW + 19, rowY + 100, 11.5, accent);
    ctx.fillText(reloc.mcSign, sealX - 110 + mcPrefixW + 36, rowY + 108);
  }

  // 5-Dimension Bar Strip + Composite Index
  const dimY = rowY + 158;
  ctx.strokeStyle = rule;
  ctx.beginPath();
  ctx.moveTo(tx + 54, dimY);
  ctx.lineTo(tx + tw - 54, dimY);
  ctx.stroke();

  const barAreaW = tw - 240;
  const colW = barAreaW / 5;
  DIMENSIONS.forEach((dim, i) => {
    const bx = tx + 54 + i * colW;
    const bw = colW - 20;
    const val = target.scores[dim];
    ctx.textAlign = 'left';
    ctx.fillStyle = muted;
    ctx.font = '500 14px "Hanken Grotesk", system-ui, sans-serif';
    ctx.fillText(dim, bx, dimY + 42);
    ctx.textAlign = 'right';
    ctx.fillStyle = ink;
    ctx.font = '500 15px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(String(val), bx + bw, dimY + 42);
    ctx.fillStyle = isParchment ? 'rgba(90, 75, 60, 0.16)' : 'rgba(155, 169, 194, 0.2)';
    ctx.fillRect(bx, dimY + 52, bw, 6);
    ctx.fillStyle = accent;
    ctx.fillRect(bx, dimY + 52, Math.max(4, (bw * val) / 100), 6);
  });

  // Composite Score Stamp right of bars
  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.font = '600 62px "Bodoni Moda", Georgia, serif';
  ctx.fillText(String(target.overallScore), tx + tw - 54, dimY + 62);
  ctx.fillStyle = muted;
  ctx.font = '500 12px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('RESONANCE INDEX', tx + tw - 54, dimY + 84);

  // Subtle horizontal perforated tear line
  ctx.save();
  ctx.strokeStyle = ruleStrong;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([10, 9]);
  ctx.beginPath();
  ctx.moveTo(tx + notchR + 10, perfY);
  ctx.lineTo(tx + tw - notchR - 10, perfY);
  ctx.stroke();
  ctx.restore();

  // Lower Stub — Editorial Reading + Subject + Meridian Barcode
  const stubY = perfY + 56;
  ctx.textAlign = 'left';
  ctx.fillStyle = muted;
  ctx.font = '500 13px "Hanken Grotesk", system-ui, sans-serif';
  ctx.fillText('Traveler & chart note', tx + 54, stubY);

  ctx.fillStyle = ink;
  ctx.font = '600 28px "Bodoni Moda", Georgia, serif';
  ctx.fillText(normalizePosterTitle(options.title, 'Personal Transit Pass'), tx + 54, stubY + 38);

  if (!hideBirth) {
    ctx.fillStyle = accent;
    ctx.font = '400 15px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText(
      `${options.birthInput.birthDate} · ${options.birthInput.birthTime} (${options.birthInput.tz})`,
      tx + 54,
      stubY + 66,
    );
  } else {
    ctx.fillStyle = muted;
    ctx.font = '400 14px "Azeret Mono", ui-monospace, monospace';
    ctx.fillText('Private Edition · Birth date & time concealed', tx + 54, stubY + 66);
  }

  // Concise verdict note inside stub
  ctx.fillStyle = muted;
  ctx.font = 'italic 20px "EB Garamond", Georgia, serif';
  const verdictLines = wrapTextLines(ctx, answer.verdict, tw - 110, 2);
  verdictLines.forEach((ln, i) => {
    ctx.fillText(ln, tx + 54, stubY + 104 + i * 26);
  });

  // Artistic Meridian-Tick Barcode across bottom of stub
  const bcX = tx + 54;
  const bcY = stubY + 178;
  const bcW = tw - 108;
  const bcH = 72;
  const randBar = seededRand(
    Math.abs(Math.round((target.city.lat + 90) * 97 + (target.city.lon + 180) * 41)) +
      Math.round((options.lines[0]?.gmstHours ?? 1) * 31),
  );
  let bxCursor = bcX;
  while (bxCursor < bcX + bcW - 4) {
    const barW = randBar() > 0.65 ? 5 : randBar() > 0.3 ? 3 : 1.5;
    const isTall = randBar() > 0.16;
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.25 + randBar() * 0.62;
    ctx.fillRect(bxCursor, bcY, barW, isTall ? bcH : bcH * 0.68);
    bxCursor += barW + (randBar() > 0.5 ? 5 : 3);
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = 'center';
  ctx.fillStyle = muted;
  ctx.font = '400 13px "Azeret Mono", ui-monospace, monospace';
  ctx.fillText(
    `${serial}   ·   mapyourstars.com   ·   VSOP87 LOCATIONAL PASS`,
    W / 2,
    bcY + bcH + 28,
  );
}

/**
 * Pure client-side HTML5 Canvas renderer producing 3 collectible 1080×1920 (9:16)
 * print editions with zero external network assets or CORS taint.
 */
export function renderObservatoryPoster(
  canvas: HTMLCanvasElement,
  options: PosterRenderOptions,
): void {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const edition = options.edition ?? 'nocturne';
  if (edition === 'parchment') {
    renderParchmentEdition(ctx, W, H, options);
  } else if (edition === 'boarding-pass') {
    renderBoardingPassEdition(ctx, W, H, options);
  } else {
    renderNocturneEdition(ctx, W, H, options);
  }
}
