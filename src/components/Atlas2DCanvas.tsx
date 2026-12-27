import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type {
  Angle,
  CityLocation,
  LngLat,
  Planet,
  PlanetaryLine,
} from '../engine/types';
import { computeGreatCircleArc } from '../engine';
import {
  getLineInterpretation,
  PLANET_GLYPHS,
} from '../data/interpretations';
import worldLandRaw from '../data/worldLand.json';
import worldLabelsRaw from '../data/worldLabels.json';
import {
  getSilkPlanetColor,
  resolveGlobeStyle,
  type CelestialGlobeProps,
  type GlobeStyle,
} from './CelestialGlobe';

function getPlanetGlyphSafe(planet: Planet): string {
  const fromMap = PLANET_GLYPHS[planet];
  if (fromMap) return fromMap;
  if (planet === 'Chiron') return '⚷';
  if (planet === 'NorthNode') return '☊';
  return '•';
}

interface WorldLabelCity {
  name: string;
  country: string;
  lat: number;
  lon: number;
  rank: number;
}

const WORLD_CONTEXT_CITIES: WorldLabelCity[] = (() => {
  const raw = worldLabelsRaw as unknown as { cities?: WorldLabelCity[] };
  return (raw.cities ?? []).filter((c) => c.rank <= 2);
})();

const WORLD_LAND_POLYGONS: LngLat[][][] = (() => {
  const fc = worldLandRaw as unknown as FeatureCollection<Polygon | MultiPolygon>;
  const polys: LngLat[][][] = [];
  for (const feat of fc.features) {
    const geom = feat.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      polys.push(geom.coordinates as LngLat[][]);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        polys.push(poly as LngLat[][]);
      }
    }
  }
  return polys;
})();

export interface Atlas2DCanvasProps
  extends Omit<CelestialGlobeProps, 'projection' | 'onProjectionChange'> {
  /** Optional external visibility flag so animations pause cleanly when hidden */
  active?: boolean;
}

interface TextureBundle {
  day: HTMLImageElement | null;
  night: HTMLImageElement | null;
  topo: HTMLImageElement | null;
  water: HTMLImageElement | null;
  clouds: HTMLImageElement | null;
  ready: boolean;
}

interface HoverCard {
  x: number;
  y: number;
  title: string;
  subtitle: string;
  hint?: string;
  accent: string;
}

interface ScreenBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface Camera2D {
  centerLon: number;
  centerLat: number;
  zoom: number;
}

interface Anim2D {
  startTime: number;
  durationMs: number;
  from: Camera2D;
  to: Camera2D;
}

interface ReticleBloom2D {
  lat: number;
  lon: number;
  startTime: number;
  durationMs: number;
}

const TEXTURE_URLS = {
  day: '/textures/earth-blue-marble.webp',
  night: '/textures/earth-night.webp',
  topo: '/textures/earth-topology.webp',
  water: '/textures/earth-water.webp',
  clouds: '/textures/earth-clouds.webp',
} as const;

let sharedBundlePromise: Promise<TextureBundle> | null = null;
let sharedBundleCache: TextureBundle | null = null;
let dayImagePromise: Promise<HTMLImageElement | null> | null = null;
const gradedPlateCache = new Map<string, HTMLCanvasElement>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    // Match the homepage hints and the shared Three.js texture requests.
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getSharedTextures(needDay: boolean): Promise<TextureBundle> {
  const basePromise = sharedBundleCache
    ? Promise.resolve(sharedBundleCache)
    : (sharedBundlePromise ??= Promise.all([
        loadImage(TEXTURE_URLS.night),
        loadImage(TEXTURE_URLS.topo),
        loadImage(TEXTURE_URLS.water),
        loadImage(
          typeof window !== 'undefined' && window.innerWidth < 768
            ? '/textures/earth-clouds-mobile.webp'
            : TEXTURE_URLS.clouds,
        ),
      ]).then(([night, topo, water, clouds]) => {
        const bundle: TextureBundle = {
          day: null,
          night,
          topo,
          water,
          clouds,
          ready: Boolean(water),
        };
        sharedBundleCache = bundle;
        return bundle;
      }));

  if (!needDay) return basePromise;

  return basePromise.then(async (bundle) => {
    if (bundle.day) return bundle;
    if (!dayImagePromise) {
      dayImagePromise = loadImage(TEXTURE_URLS.day);
    }
    const day = await dayImagePromise;
    const updated: TextureBundle = { ...bundle, day, ready: Boolean(bundle.water) };
    sharedBundleCache = updated;
    return updated;
  });
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function wrapLon(lon: number): number {
  const m = ((((lon + 180) % 360) + 360) % 360) - 180;
  return m === -180 ? 180 : m;
}

function shortestLonDelta(from: number, to: number): number {
  let d = (((to - from) % 360) + 540) % 360 - 180;
  if (d < -180) d += 360;
  return d;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(244, 200, 106, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function boxesOverlap(a: ScreenBox, b: ScreenBox, pad = 6): boolean {
  return !(
    a.x1 + pad < b.x0 ||
    a.x0 - pad > b.x1 ||
    a.y1 + pad < b.y0 ||
    a.y0 - pad > b.y1
  );
}

function formatCoord(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(1)}° ${ns}, ${Math.abs(lon).toFixed(1)}° ${ew}`;
}

/**
 * Builds and caches an art-directed 1600×800 equirectangular plate matching
 * all 3 V4 globe styles (`cosmos`, `orbit`, `atelier`) with zero external network calls.
 */
function buildGradedPlate(
  bundle: TextureBundle,
  style: GlobeStyle,
  showNightLights: boolean,
): HTMLCanvasElement | null {
  if (!bundle.water) return null;
  if (style === 'orbit' && !bundle.day) return null;
  const key = `v5:${style}:${showNightLights ? 'nl1' : 'nl0'}:${bundle.clouds ? 'c1' : 'c0'}:${bundle.day ? 'd1' : 'd0'}`;
  const cached = gradedPlateCache.get(key);
  if (cached) return cached;

  const W = 1600;
  const H = 800;

  const sampleData = (img: HTMLImageElement | null): Uint8ClampedArray | null => {
    if (!img) return null;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(img, 0, 0, W, H);
    const data = g.getImageData(0, 0, W, H).data;
    c.width = 0;
    c.height = 0;
    return data;
  };

  const dayPx = style === 'orbit' ? sampleData(bundle.day) : null;
  const nightPx = style === 'cosmos' && showNightLights ? sampleData(bundle.night) : null;
  const topoPx = sampleData(bundle.topo);
  const waterPx = sampleData(bundle.water);
  if (!waterPx || (style === 'orbit' && !dayPx)) return null;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = W;
  outCanvas.height = H;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  const outImg = outCtx.createImageData(W, H);
  const dst = outImg.data;

  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    const yUp = Math.max(0, y - 1) * W;
    const yDn = Math.min(H - 1, y + 1) * W;
    const latNorm = Math.abs(y / (H - 1) - 0.5) * 2;

    for (let x = 0; x < W; x++) {
      const idx = (rowOff + x) * 4;
      const wVal = waterPx[idx] / 255;
      const land = 1 - wVal;

      const xL = x === 0 ? W - 1 : x - 1;
      const xR = x === W - 1 ? 0 : x + 1;

      const elev = topoPx ? topoPx[idx] / 255 : 0.12;
      let shade = 0;
      if (topoPx) {
        const eL = topoPx[(rowOff + xL) * 4] / 255;
        const eR = topoPx[(rowOff + xR) * 4] / 255;
        const eU = topoPx[(yUp + x) * 4] / 255;
        const eD = topoPx[(yDn + x) * 4] / 255;
        shade = clamp((eL - eR) * 2.2 + (eU - eD) * 2.2, -0.35, 0.35);
      }

      if (style === 'atelier') {
        // Warm hand-pressed ivory linen: #E6DCC8 ocean, #F5EFE4 land (vector coastlines drawn live!)
        const oceanTone = 1 - latNorm * 0.035;
        const ocR = 230 * oceanTone;
        const ocG = 220 * oceanTone;
        const ocB = 200 * oceanTone;

        const relief = clamp(elev * 0.34, 0, 0.24);
        const lR = 245 - relief * 20 + shade * 14;
        const lG = 239 - relief * 23 + shade * 12;
        const lB = 228 - relief * 30 + shade * 10;

        dst[idx] = clamp(ocR * wVal + lR * land, 0, 255);
        dst[idx + 1] = clamp(ocG * wVal + lG * land, 0, 255);
        dst[idx + 2] = clamp(ocB * wVal + lB * land, 0, 255);
        dst[idx + 3] = 255;
      } else if (style === 'orbit' && dayPx) {
        // Living vivid NASA Blue Marble (emerald/cobalt/ochre + relief)
        const dr = dayPx[idx] / 255;
        const dg = dayPx[idx + 1] / 255;
        const db = dayPx[idx + 2] / 255;
        const luma = dr * 0.299 + dg * 0.587 + db * 0.114;

        const satR = clamp(luma + (dr - luma) * 1.24, 0, 1);
        const satG = clamp(luma + (dg - luma) * 1.24, 0, 1);
        const satB = clamp(luma + (db - luma) * 1.24, 0, 1);
        const reliefBoost = 0.94 + elev * 0.26 + shade * 0.34;
        const lR = satR * 250 * reliefBoost;
        const lG = satG * 250 * reliefBoost;
        const lB = satB * 246 * reliefBoost;

        const shallow = clamp(dg * 1.15 + db * 0.95, 0, 1);
        const ocR = 14 + shallow * 26;
        const ocG = 46 + shallow * 64;
        const ocB = 104 + shallow * 82;

        dst[idx] = clamp(ocR * wVal + lR * land, 0, 255);
        dst[idx + 1] = clamp(ocG * wVal + lG * land, 0, 255);
        dst[idx + 2] = clamp(ocB * wVal + lB * land, 0, 255);
        dst[idx + 3] = 255;
      } else {
        // Cosmos: velvety midnight-sapphire ocean (#040D20 -> #0B2042) + dark charcoal-indigo land
        // Derived directly from water + topography (ZERO blue-marble dependency!)
        const ocDepth = clamp(0.22 + (1 - wVal) * 0.45 + elev * 0.35 + (1 - latNorm) * 0.14, 0, 1);
        const ocR = 4 + ocDepth * 7;
        const ocG = 13 + ocDepth * 19;
        const ocB = 32 + ocDepth * 34;

        const reliefBoost = 0.85 + elev * 0.45 + shade * 0.50;
        const lR = (18 + elev * 16) * reliefBoost;
        const lG = (24 + elev * 20) * reliefBoost;
        const lB = (44 + elev * 28) * reliefBoost;

        let r = ocR * wVal + lR * land;
        let g = ocG * wVal + lG * land;
        let b = ocB * wVal + lB * land;

        if (showNightLights && nightPx) {
          const nr = nightPx[idx] / 255;
          if (nr > 0.08) {
            const cityGlow = clamp((nr - 0.08) / 0.54, 0, 1);
            const spark = cityGlow * cityGlow * 0.92 + cityGlow * 0.42;
            r += spark * 242 * land;
            g += spark * 188 * land;
            b += spark * 96 * land;
          }
        }

        dst[idx] = clamp(r, 0, 255);
        dst[idx + 1] = clamp(g, 0, 255);
        dst[idx + 2] = clamp(b, 0, 255);
        dst[idx + 3] = 255;
      }
    }
  }

  outCtx.putImageData(outImg, 0, 0);

  // Screen-blend single-channel grayscale earth-clouds.webp over Cosmos (18%) and Orbit (42%) plates
  if (bundle.clouds && style !== 'atelier') {
    outCtx.save();
    outCtx.globalCompositeOperation = 'screen';
    outCtx.globalAlpha = style === 'orbit' ? 0.42 : 0.16;
    outCtx.drawImage(bundle.clouds, 0, 0, W, H);
    outCtx.restore();
  }

  gradedPlateCache.set(key, outCanvas);
  return outCanvas;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  fill: string,
  stroke?: string,
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCautionDiamond(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  isAtelier: boolean,
): void {
  ctx.save();
  const halo = ctx.createRadialGradient(x, y, 0.5, x, y, radius * 2.2);
  halo.addColorStop(0, isAtelier ? 'rgba(176, 59, 40, 0.34)' : 'rgba(232, 108, 86, 0.52)');
  halo.addColorStop(1, 'rgba(232, 108, 86, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x + radius * 0.88, y);
  ctx.lineTo(x, y + radius);
  ctx.lineTo(x - radius * 0.88, y);
  ctx.closePath();
  ctx.fillStyle = isAtelier ? '#A83226' : '#E56D58';
  ctx.fill();
  ctx.strokeStyle = isAtelier ? '#FAF4E8' : '#FFE0C4';
  ctx.lineWidth = 1.05;
  ctx.stroke();

  ctx.fillStyle = isAtelier ? '#FFF6EC' : '#FFF1DF';
  ctx.beginPath();
  ctx.arc(x, y, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBorderlessText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  haloColor: string,
  align: CanvasTextAlign = 'left',
  baseline: CanvasTextBaseline = 'middle',
  haloWidth = 2.8,
): void {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.lineJoin = 'round';
  ctx.lineWidth = haloWidth;
  ctx.strokeStyle = haloColor;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawFrostedLineBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  glyph: string,
  angleText: string,
  planetColor: string,
  isAtelier: boolean,
  isFocused: boolean,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  const glyphFont = '600 11px "Hanken Grotesk", system-ui, sans-serif';
  const codeFont = '600 9.5px "Hanken Grotesk", system-ui, sans-serif';
  ctx.font = glyphFont;
  const gw = ctx.measureText(glyph).width;
  ctx.font = codeFont;
  const cw = ctx.measureText(angleText).width;

  const padX = 6.5;
  const gap = 3.5;
  const w = Math.ceil(padX * 2 + gw + gap + cw);
  const h = 18;
  const bx = Math.round(x - w * 0.5) + 0.5;
  const by = Math.round(y - h * 0.5) + 0.5;

  drawRoundedRectPath(ctx, bx, by, w, h, 9);
  ctx.fillStyle = isAtelier
    ? isFocused
      ? 'rgba(252, 247, 238, 0.97)'
      : 'rgba(248, 242, 232, 0.90)'
    : isFocused
      ? 'rgba(10, 17, 34, 0.94)'
      : 'rgba(6, 12, 26, 0.80)';
  ctx.fill();

  ctx.strokeStyle = isFocused
    ? planetColor
    : hexToRgba(planetColor, isAtelier ? 0.48 : 0.54);
  ctx.lineWidth = isFocused ? 1.25 : 0.85;
  ctx.stroke();

  if (!isAtelier) {
    ctx.beginPath();
    ctx.moveTo(bx + 7, by + 1);
    ctx.lineTo(bx + w - 7, by + 1);
    ctx.strokeStyle = 'rgba(255, 248, 232, 0.14)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = glyphFont;
  ctx.fillStyle = planetColor;
  ctx.fillText(glyph, bx + padX, y + 0.3);

  ctx.font = codeFont;
  ctx.fillStyle = isAtelier ? '#231B12' : '#F6F1E7';
  ctx.fillText(angleText, bx + padX + gw + gap, y + 0.4);
  ctx.restore();
}

export function Atlas2DCanvas({
  lines,
  partnerLines = null,
  groupLines = null,
  sensitivity = null,
  showSensitivityBands = false,
  visiblePlanets,
  visibleAngles,
  topCities,
  cautionCities = [],
  birthplace,
  selectedCity,
  compareCityA = null,
  compareCityB = null,
  showCompare = false,
  inspectedLineId,
  onInspectLine,
  onSelectCity,
  onGlobeClick,
  focusCommand = null,
  onCursorMove,
  theme = 'nocturne',
  globeStyle,
  mode = 'studio',
  spinNonce = 0,
  spinTarget = null,
  solarTerminator = null,
  showTerminator = false,
  parans = [],
  showParans = false,
  localSpaceRays = [],
  showLocalSpace = false,
  transitLines = [],
  showTransits = false,
  journeyArcs = [],
  lifeMapPins = [],
  showNightLights = true,
  rightInsetPx = 0,
  clickedPin = null,
  active = true,
  className = '',
}: Atlas2DCanvasProps) {
  const resolvedStyle = resolveGlobeStyle(globeStyle, theme);
  const isAtelier = resolvedStyle === 'atelier';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [bundle, setBundle] = useState<TextureBundle | null>(sharedBundleCache);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 1280, h: 800 });
  const [hoveredLineId, setHoveredLineId] = useState<string | null>(null);
  const [hoverCard, setHoverCard] = useState<HoverCard | null>(null);

  const camRef = useRef<Camera2D>({ centerLon: 8, centerLat: 12, zoom: 1.18 });
  const animRef = useRef<Anim2D | null>(null);
  const bloomRef = useRef<ReticleBloom2D | null>(null);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: number;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: 0,
  });

  const lastFocusNonceRef = useRef<number>(-1);
  const lastSpinNonceRef = useRef<number>(spinNonce);

  useEffect(() => {
    let mounted = true;
    getSharedTextures(resolvedStyle === 'orbit').then((b) => {
      if (mounted) setBundle(b);
    });
    return () => {
      mounted = false;
    };
  }, [resolvedStyle]);

  const plateCanvas = useMemo(() => {
    if (!bundle) return null;
    return buildGradedPlate(bundle, resolvedStyle, showNightLights);
  }, [bundle, resolvedStyle, showNightLights]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    bloomRef.current = null;
  }, [selectedCity?.id, clickedPin?.lat, clickedPin?.lon]);

  // Guarantees worldH >= size.h and clamps centerLat so mapTop <= 0 && mapBottom >= size.h
  // ALWAYS — eliminating any top/bottom beige or dark void cutoff seam behind the HUD!
  const getMetrics = useCallback(
    (cam: Camera2D) => {
      const usableW = Math.max(240, size.w - (mode === 'studio' ? rightInsetPx : 0));
      const effectiveZoom = Math.max(1.0, cam.zoom);
      const baseWorldW = Math.max(usableW * 1.02, size.h * 2.04);
      const worldW = baseWorldW * effectiveZoom;
      const worldH = worldW * 0.5;
      const originX =
        mode === 'arrival' && size.w >= 1024
          ? size.w * 0.62
          : usableW * 0.5;
      const originY = size.h * 0.5;
      const maxCenterLat = Math.max(0, 90 - 90 * (size.h / Math.max(worldH, size.h)));
      const clampedCenterLat = clamp(cam.centerLat, -maxCenterLat, maxCenterLat);
      return { worldW, worldH, originX, originY, usableW, clampedCenterLat, maxCenterLat };
    },
    [size.w, size.h, rightInsetPx, mode],
  );

  const project2D = useCallback(
    (lon: number, lat: number, cam: Camera2D, wrapOffset = 0): { x: number; y: number } => {
      const { worldW, worldH, originX, originY, clampedCenterLat } = getMetrics(cam);
      const dLon = lon - cam.centerLon + wrapOffset * 360;
      const x = originX + (dLon / 360) * worldW;
      const y = originY - ((lat - clampedCenterLat) / 180) * worldH;
      return { x, y };
    },
    [getMetrics],
  );

  const unproject2D = useCallback(
    (px: number, py: number, cam: Camera2D): { lat: number; lon: number } | null => {
      const { worldW, worldH, originX, originY, clampedCenterLat } = getMetrics(cam);
      const lon = wrapLon(cam.centerLon + ((px - originX) / worldW) * 360);
      const lat = clampedCenterLat - ((py - originY) / worldH) * 180;
      if (lat < -89 || lat > 89) return null;
      return { lat, lon };
    },
    [getMetrics],
  );

  useEffect(() => {
    if (!focusCommand || focusCommand.nonce === lastFocusNonceRef.current) return;
    lastFocusNonceRef.current = focusCommand.nonce;
    const from = { ...camRef.current };
    let to: Camera2D = { centerLon: 8, centerLat: 12, zoom: 1.18 };

    if (focusCommand.kind === 'point' && focusCommand.lat != null && focusCommand.lon != null) {
      const targetZoom = focusCommand.zoom
        ? clamp(0.85 + focusCommand.zoom * 0.42, 1.25, 4.2)
        : Math.max(camRef.current.zoom, 2.0);
      to = {
        centerLon: wrapLon(focusCommand.lon),
        centerLat: clamp(focusCommand.lat, -65, 65),
        zoom: targetZoom,
      };
    } else if (focusCommand.kind === 'bounds' && focusCommand.bounds) {
      const [[lon1, lat1], [lon2, lat2]] = focusCommand.bounds;
      const directSpan = lon2 - lon1;
      const useDirect = lon2 >= lon1 && directSpan <= 265;
      const midLon = useDirect
        ? wrapLon((lon1 + lon2) * 0.5)
        : wrapLon(lon1 + shortestLonDelta(lon1, lon2) * 0.5);
      const midLat = clamp((lat1 + lat2) * 0.5, -62, 62);
      const lonSpan = useDirect ? directSpan : Math.abs(shortestLonDelta(lon1, lon2));
      const span = Math.max(Math.min(lonSpan, 220), Math.abs(lat2 - lat1) * 1.8, 22);
      to = {
        centerLon: midLon,
        centerLat: midLat,
        zoom: clamp(230 / span, 1.12, 3.6),
      };
    }

    const { maxCenterLat } = getMetrics(to);
    to.centerLat = clamp(to.centerLat, -maxCenterLat, maxCenterLat);

    if (prefersReducedMotion()) {
      camRef.current = to;
      animRef.current = null;
    } else {
      animRef.current = {
        startTime: performance.now(),
        durationMs: 760,
        from,
        to,
      };
    }
  }, [focusCommand, getMetrics]);

  useEffect(() => {
    if (spinNonce === lastSpinNonceRef.current || !spinTarget) return;
    lastSpinNonceRef.current = spinNonce;
    const from = { ...camRef.current };
    const to: Camera2D = {
      centerLon: wrapLon(spinTarget.lon),
      centerLat: clamp(spinTarget.lat, -65, 65),
      zoom: 2.25,
    };
    const { maxCenterLat } = getMetrics(to);
    to.centerLat = clamp(to.centerLat, -maxCenterLat, maxCenterLat);
    if (prefersReducedMotion()) {
      camRef.current = to;
      animRef.current = null;
    } else {
      animRef.current = {
        startTime: performance.now(),
        durationMs: 1080,
        from,
        to,
      };
    }
    bloomRef.current = {
      lat: spinTarget.lat,
      lon: spinTarget.lon,
      startTime: performance.now() + 260,
      durationMs: 1050,
    };
  }, [spinNonce, spinTarget]);

  const propsRef = useRef({
    lines,
    partnerLines,
    groupLines,
    sensitivity,
    showSensitivityBands,
    visiblePlanets,
    visibleAngles,
    topCities,
    cautionCities,
    birthplace,
    selectedCity,
    compareCityA,
    compareCityB,
    showCompare,
    inspectedLineId,
    hoveredLineId,
    resolvedStyle,
    mode,
    solarTerminator,
    showTerminator,
    parans,
    showParans,
    localSpaceRays,
    showLocalSpace,
    transitLines,
    showTransits,
    journeyArcs,
    lifeMapPins,
    rightInsetPx,
    clickedPin,
    plateCanvas,
  });

  propsRef.current = {
    lines,
    partnerLines,
    groupLines,
    sensitivity,
    showSensitivityBands,
    visiblePlanets,
    visibleAngles,
    topCities,
    cautionCities,
    birthplace,
    selectedCity,
    compareCityA,
    compareCityB,
    showCompare,
    inspectedLineId,
    hoveredLineId,
    resolvedStyle,
    mode,
    solarTerminator,
    showTerminator,
    parans,
    showParans,
    localSpaceRays,
    showLocalSpace,
    transitLines,
    showTransits,
    journeyArcs,
    lifeMapPins,
    rightInsetPx,
    clickedPin,
    plateCanvas,
  };

  const computedJourneyArcs = useMemo(() => {
    return (journeyArcs ?? []).map((arc) => ({
      arc,
      segments: computeGreatCircleArc([arc.from.lon, arc.from.lat], [arc.to.lon, arc.to.lat], 52),
    }));
  }, [journeyArcs]);

  const computedCompareSegments = useMemo(() => {
    if (!showCompare || !compareCityA || !compareCityB || compareCityA.id === compareCityB.id) {
      return [];
    }
    return computeGreatCircleArc(
      [compareCityA.lon, compareCityA.lat],
      [compareCityB.lon, compareCityB.lat],
      56,
    );
  }, [showCompare, compareCityA, compareCityB]);

  const drawScene = useCallback(
    (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const targetW = Math.max(1, Math.round(size.w * dpr));
      const targetH = Math.max(1, Math.round(size.h * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const p = propsRef.current;
      const cam = camRef.current;
      const styleAtelier = p.resolvedStyle === 'atelier';
      const styleCosmos = p.resolvedStyle === 'cosmos';
      const { worldW, worldH, originX, originY, usableW, clampedCenterLat } = getMetrics(cam);

      // Keep camera ref cleanly synced with clamped vertical bounds
      if (Math.abs(cam.centerLat - clampedCenterLat) > 1e-4) {
        cam.centerLat = clampedCenterLat;
      }

      // 1. Seamless full-bleed backdrop fill (matching ocean polar edge)
      ctx.fillStyle = styleAtelier ? '#E2D6BF' : '#040916';
      ctx.fillRect(0, 0, size.w, size.h);

      const mapTop = originY - ((90 - clampedCenterLat) / 180) * worldH;
      const mapLeftCenter = originX - ((cam.centerLon + 180) / 360) * worldW;
      const wraps = [-2, -1, 0, 1, 2];

      // 2. Art-directed 3-style World Atlas Plate (full-bleed: mapTop <= 0 && mapTop + worldH >= size.h)
      if (p.plateCanvas) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        for (const wOff of wraps) {
          const drawX = mapLeftCenter + wOff * worldW;
          if (drawX + worldW < -20 || drawX > size.w + 20) continue;
          ctx.drawImage(p.plateCanvas, drawX, mapTop, worldW, worldH);
        }
      } else {
        const grad = ctx.createLinearGradient(0, mapTop, 0, mapTop + worldH);
        if (styleAtelier) {
          grad.addColorStop(0, '#E2D6BF');
          grad.addColorStop(0.5, '#EAE0CC');
          grad.addColorStop(1, '#E2D6BF');
        } else {
          grad.addColorStop(0, '#040D20');
          grad.addColorStop(0.5, '#0B2042');
          grad.addColorStop(1, '#040D20');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size.w, size.h);
      }

      // 3. Crisp Vector Natural Earth Coastlines & Subtle Graticule
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size.w, size.h);
      ctx.clip();

      // Vector coastlines: razor-sharp sepia in Atelier, whisper-delicate indigo-slate in Cosmos
      if (styleAtelier || styleCosmos) {
        ctx.save();
        ctx.strokeStyle = styleAtelier
          ? 'rgba(123, 98, 68, 0.85)'
          : 'rgba(128, 162, 224, 0.22)';
        ctx.lineWidth = styleAtelier ? 0.85 : 0.65;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        for (const wOff of wraps) {
          const baseX = mapLeftCenter + wOff * worldW;
          if (baseX + worldW < -20 || baseX > size.w + 20) continue;
          ctx.beginPath();
          for (const poly of WORLD_LAND_POLYGONS) {
            for (const ring of poly) {
              if (ring.length < 3) continue;
              const first = project2D(ring[0][0], ring[0][1], cam, wOff);
              ctx.moveTo(first.x, first.y);
              for (let i = 1; i < ring.length; i++) {
                const pt = project2D(ring[i][0], ring[i][1], cam, wOff);
                ctx.lineTo(pt.x, pt.y);
              }
              ctx.closePath();
            }
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Subtle 15°/30° graticule
      const latStep = styleAtelier ? 15 : 30;
      for (let lat = -75; lat <= 75; lat += latStep) {
        const py = originY - ((lat - clampedCenterLat) / 180) * worldH;
        if (py < -2 || py > size.h + 2) continue;
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(size.w, py);
        const isEq = lat === 0;
        ctx.strokeStyle = styleAtelier
          ? isEq
            ? 'rgba(123, 98, 68, 0.28)'
            : 'rgba(123, 98, 68, 0.11)'
          : isEq
            ? 'rgba(218, 186, 122, 0.16)'
            : 'rgba(218, 186, 122, 0.06)';
        ctx.lineWidth = isEq ? 0.85 : 0.55;
        ctx.stroke();
      }
      for (const tropic of [-23.436, 23.436]) {
        const py = originY - ((tropic - clampedCenterLat) / 180) * worldH;
        ctx.beginPath();
        ctx.setLineDash([4, 5]);
        ctx.moveTo(0, py);
        ctx.lineTo(size.w, py);
        ctx.strokeStyle = styleAtelier
          ? 'rgba(123, 98, 68, 0.17)'
          : 'rgba(218, 186, 122, 0.08)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const lonStep = styleAtelier ? 15 : 30;
      for (const wOff of wraps) {
        for (let lon = -180; lon < 180; lon += lonStep) {
          const px = originX + ((lon - cam.centerLon + wOff * 360) / 360) * worldW;
          if (px < -2 || px > size.w + 2) continue;
          ctx.beginPath();
          ctx.moveTo(px, Math.max(0, mapTop));
          ctx.lineTo(px, Math.min(size.h, mapTop + worldH));
          const isPrime = lon === 0;
          ctx.strokeStyle = styleAtelier
            ? isPrime
              ? 'rgba(123, 98, 68, 0.26)'
              : 'rgba(123, 98, 68, 0.10)'
            : isPrime
              ? 'rgba(218, 186, 122, 0.15)'
              : 'rgba(218, 186, 122, 0.055)';
          ctx.lineWidth = isPrime ? 0.85 : 0.5;
          ctx.stroke();
        }
      }

      const strokeSegments = (
        segments: LngLat[][],
        color: string,
        lineWidth: number,
        alpha: number,
        dash?: number[],
        glowWidth?: number,
        glowAlpha?: number,
      ) => {
        if (segments.length === 0 || alpha <= 0.005) return;
        for (const wOff of wraps) {
          const baseX = mapLeftCenter + wOff * worldW;
          if (baseX + worldW < -40 || baseX > size.w + 40) continue;

          if (glowWidth && glowAlpha) {
            ctx.save();
            ctx.globalAlpha = glowAlpha;
            ctx.strokeStyle = color;
            ctx.lineWidth = glowWidth;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            if (dash && dash.length > 0) ctx.setLineDash(dash);
            ctx.beginPath();
            for (const seg of segments) {
              if (seg.length < 2) continue;
              for (let i = 0; i < seg.length; i++) {
                const pt = project2D(seg[i][0], seg[i][1], cam, wOff);
                if (i === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
              }
            }
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = color;
          ctx.lineWidth = lineWidth;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          if (dash && dash.length > 0) ctx.setLineDash(dash);
          ctx.beginPath();
          for (const seg of segments) {
            if (seg.length < 2) continue;
            for (let i = 0; i < seg.length; i++) {
              const pt = project2D(seg[i][0], seg[i][1], cam, wOff);
              if (i === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            }
          }
          ctx.stroke();
          ctx.restore();
        }
      };

      // 4. Whisper-thin Pearlescent-Gold Hairline Solar Terminator (ZERO muddy orange band!)
      if (p.showTerminator && p.solarTerminator) {
        const rings = p.solarTerminator.nightPolygon;
        if (rings.length > 0) {
          ctx.save();
          ctx.fillStyle = styleAtelier
            ? 'rgba(116, 90, 56, 0.11)'
            : 'rgba(2, 6, 16, 0.24)';
          for (const wOff of wraps) {
            const baseX = mapLeftCenter + wOff * worldW;
            if (baseX + worldW < -40 || baseX > size.w + 40) continue;
            ctx.beginPath();
            for (const ring of rings) {
              if (ring.length < 3) continue;
              for (let i = 0; i < ring.length; i++) {
                const pt = project2D(ring[i][0], ring[i][1], cam, wOff);
                if (i === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
              }
              ctx.closePath();
            }
            ctx.fill();
          }
          ctx.restore();
        }
        strokeSegments(
          p.solarTerminator.terminatorLine,
          styleAtelier ? '#9E7834' : '#E8D5A6',
          0.85,
          styleAtelier ? 0.28 : 0.24,
        );
      }

      // 5. Birth-Time Uncertainty Bands
      if (p.showSensitivityBands && p.sensitivity && p.sensitivity.deltaMinutes !== 0) {
        const shifted = p.sensitivity.samples.filter((s) => s.offsetMinutes !== 0);
        for (const sample of shifted) {
          for (const line of sample.lines) {
            if (!p.visiblePlanets.has(line.planet) || !p.visibleAngles.has(line.angle)) continue;
            const ink = getSilkPlanetColor(line.planet, p.resolvedStyle);
            strokeSegments(line.segments, ink, 0.95, styleAtelier ? 0.22 : 0.28, [2, 3]);
          }
        }
      }

      // 6. Paran Latitude Band
      if (p.showParans && p.selectedCity) {
        const py = originY - ((p.selectedCity.lat - clampedCenterLat) / 180) * worldH;
        ctx.save();
        ctx.strokeStyle = styleAtelier
          ? 'rgba(156, 107, 20, 0.48)'
          : 'rgba(232, 198, 128, 0.48)';
        ctx.lineWidth = 1.05;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(size.w, py);
        ctx.stroke();
        ctx.restore();
      }

      // 7. Local Space Rays
      if (p.showLocalSpace && p.localSpaceRays.length > 0) {
        for (const ray of p.localSpaceRays) {
          if (!p.visiblePlanets.has(ray.planet)) continue;
          const ink = getSilkPlanetColor(ray.planet, p.resolvedStyle);
          strokeSegments(ray.segments, ink, 1.1, 0.72, [3, 3]);
        }
      }

      // 8. Live Sky Transits
      if (p.showTransits && p.transitLines.length > 0) {
        const silver = styleAtelier ? '#635378' : '#DCE6F5';
        for (const line of p.transitLines) {
          if (!p.visibleAngles.has(line.angle)) continue;
          strokeSegments(line.segments, silver, 1.2, styleAtelier ? 0.65 : 0.74, [3, 4]);
        }
      }

      // 9. Partner / Group Lines
      if (p.partnerLines && p.partnerLines.length > 0) {
        const pColor = styleAtelier ? '#236C75' : '#7ADBE8';
        for (const line of p.partnerLines) {
          if (!p.visiblePlanets.has(line.planet) || !p.visibleAngles.has(line.angle)) continue;
          strokeSegments(line.segments, pColor, 1.35, 0.78, [5, 4]);
        }
      }
      if (p.groupLines && p.groupLines.length > 0) {
        const fallbackGroup = styleAtelier
          ? ['#236C75', '#87425B', '#48598A', '#6A5B4B']
          : ['#7ADBE8', '#E89AB4', '#A2B8F2', '#DEC99A'];
        p.groupLines.forEach((grp, idx) => {
          const gColor = grp.color || fallbackGroup[idx % fallbackGroup.length];
          for (const line of grp.lines) {
            if (!p.visiblePlanets.has(line.planet) || !p.visibleAngles.has(line.angle)) continue;
            strokeSegments(line.segments, gColor, 1.3, 0.74, [5, 4]);
          }
        });
      }

      // 10. Primary Razor-Fine 1.5px Silk Planetary Lines
      const focusId = p.inspectedLineId ?? p.hoveredLineId;
      for (const line of p.lines) {
        const isInspected = p.inspectedLineId === line.id;
        if (!isInspected && (!p.visiblePlanets.has(line.planet) || !p.visibleAngles.has(line.angle))) {
          continue;
        }
        const ink = getSilkPlanetColor(line.planet, p.resolvedStyle);
        const isFocused = focusId === line.id;
        const isDimmed = Boolean(focusId) && !isFocused;

        const isDashed = line.angle === 'DSC' || line.angle === 'IC';
        const baseWidth = isDashed ? 1.35 : 1.65;
        const dash = isDashed ? [5.5, 3.8] : undefined;
        const alpha = isFocused
          ? 1.0
          : isDimmed
            ? 0.17
            : line.angle === 'MC'
              ? 0.92
              : line.angle === 'ASC'
                ? 0.88
                : 0.79;

        strokeSegments(
          line.segments,
          ink,
          isFocused ? 2.65 : baseWidth,
          alpha,
          dash,
          isFocused ? 7.5 : undefined,
          isFocused ? (styleAtelier ? 0.22 : 0.28) : undefined,
        );
      }

      // 11. Great-Circle Journey & Compare Arcs
      for (const item of computedJourneyArcs) {
        const kind = item.arc.kind ?? 'lived';
        const color = styleAtelier
          ? kind === 'dream'
            ? '#9A4358'
            : '#9B651A'
          : kind === 'dream'
            ? '#F08CA8'
            : '#F4C86A';
        const dash = kind === 'visited' ? [5, 3] : kind === 'dream' ? [2.5, 3] : undefined;
        strokeSegments(item.segments, color, 1.85, 0.92, dash, 5.5, styleAtelier ? 0.16 : 0.26);
      }
      if (computedCompareSegments.length > 0) {
        strokeSegments(
          computedCompareSegments,
          styleAtelier ? '#8E3828' : '#F6E0B4',
          1.65,
          0.88,
          [5, 3.5],
          5.2,
          styleAtelier ? 0.15 : 0.24,
        );
      }

      // 12. Paran 4-Point Star Markers
      if (p.showParans && p.parans.length > 0) {
        for (const paran of p.parans) {
          const isHl =
            p.selectedCity !== null && Math.abs(paran.lat - p.selectedCity.lat) <= 1.5;
          const color =
            paran.tone === 'harmonious'
              ? styleAtelier
                ? '#9C6B14'
                : '#F4C86A'
              : paran.tone === 'dynamic'
                ? styleAtelier
                  ? '#9C3526'
                  : '#E87461'
                : styleAtelier
                  ? '#1E4D7B'
                  : '#72D6E8';
          for (const wOff of wraps) {
            const pt = project2D(paran.lon, paran.lat, cam, wOff);
            if (pt.x < -12 || pt.x > size.w + 12 || pt.y < -12 || pt.y > size.h + 12) continue;
            drawFourPointStar(ctx, pt.x, pt.y, isHl ? 6.0 : 4.0, isHl ? 2.0 : 1.35, color);
          }
        }
      }

      // 13. Subsolar Sun Star
      if (p.showTerminator && p.solarTerminator) {
        for (const wOff of wraps) {
          const pt = project2D(
            p.solarTerminator.subsolarLon,
            p.solarTerminator.subsolarLat,
            cam,
            wOff,
          );
          if (pt.x < -20 || pt.x > size.w + 20) continue;
          const rad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 15);
          rad.addColorStop(0, 'rgba(255, 228, 154, 0.90)');
          rad.addColorStop(0.45, 'rgba(235, 178, 84, 0.30)');
          rad.addColorStop(1, 'rgba(235, 178, 84, 0)');
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 15, 0, Math.PI * 2);
          ctx.fill();
          drawFourPointStar(ctx, pt.x, pt.y, 6.2, 2.2, '#FFF2C8', '#C68C2E');
        }
      }

      ctx.restore();

      // 14. Beacons, Upright Frosted Micro-Badges & Geographic Context Labels
      const placed: ScreenBox[] = [];
      const beaconBoxes: ScreenBox[] = [];
      const labeledBeacons: { x: number; y: number }[] = [];
      const claimedCityNames = new Set<string>();
      const textColor = styleAtelier ? '#241C14' : '#F4EFE4';
      const subTextColor = styleAtelier ? '#5E4D3B' : '#C9D2E0';
      const haloColor = styleAtelier ? 'rgba(247, 241, 229, 0.94)' : 'rgba(5, 10, 22, 0.90)';
      const goldAccent = styleAtelier ? '#9A691B' : '#EAC980';
      const minTopY = p.mode === 'arrival' ? 92 : 62;
      const maxRight = size.w - (p.mode === 'studio' ? p.rightInsetPx + 14 : 14);

      const reserveBeaconBox = (bx: number, by: number, half = 7) => {
        beaconBoxes.push({ x0: bx - half, y0: by - half, x1: bx + half, y1: by + half });
      };

      const isNearLabeledBeacon = (bx: number, by: number, minDist = 22): boolean =>
        labeledBeacons.some((pt) => Math.hypot(bx - pt.x, by - pt.y) < minDist);

      const tryPlaceLabel = (
        text: string,
        anchorX: number,
        anchorY: number,
        font: string,
        color: string,
        offsetX = 11,
        pad = 10,
      ): boolean => {
        ctx.font = font;
        const w = ctx.measureText(text).width;
        const h = 14;
        const candidates: { x: number; y: number; align: CanvasTextAlign }[] = [
          { x: anchorX + offsetX, y: anchorY, align: 'left' },
          { x: anchorX - offsetX, y: anchorY, align: 'right' },
          { x: anchorX, y: anchorY - 14, align: 'center' },
          { x: anchorX, y: anchorY + 15, align: 'center' },
        ];
        for (const c of candidates) {
          const x0 =
            c.align === 'left' ? c.x : c.align === 'right' ? c.x - w : c.x - w * 0.5;
          const box: ScreenBox = {
            x0,
            y0: c.y - h * 0.5,
            x1: x0 + w,
            y1: c.y + h * 0.5,
          };
          if (box.x0 < 12 || box.x1 > maxRight || box.y0 < minTopY || box.y1 > size.h - 62) {
            continue;
          }
          if (placed.some((b) => boxesOverlap(b, box, pad))) continue;
          if (beaconBoxes.some((b) => boxesOverlap(b, box, 3))) continue;
          placed.push(box);
          labeledBeacons.push({ x: anchorX, y: anchorY });
          drawBorderlessText(ctx, text, c.x, c.y, color, haloColor, c.align, 'middle', 2.8);
          return true;
        }
        return false;
      };

      const projectBestVisible = (lon: number, lat: number): { x: number; y: number } | null => {
        const usableCenter = usableW * 0.5;
        let best: { x: number; y: number; dist: number } | null = null;
        for (const wOff of wraps) {
          const pt = project2D(lon, lat, cam, wOff);
          if (pt.x < -10 || pt.x > size.w + 10 || pt.y < 10 || pt.y > size.h - 10) continue;
          const dist = Math.abs(pt.x - usableCenter);
          if (!best || dist < best.dist) best = { x: pt.x, y: pt.y, dist };
        }
        return best ? { x: best.x, y: best.y } : null;
      };

      const compareIdSet = new Set<string>();
      if (p.showCompare) {
        if (p.compareCityA) compareIdSet.add(p.compareCityA.id);
        if (p.compareCityB) compareIdSet.add(p.compareCityB.id);
      }

      // Strictly ONE active focal astrolabe reticle
      const activeFocal = p.clickedPin
        ? {
            lat: p.clickedPin.lat,
            lon: p.clickedPin.lon,
            label: p.clickedPin.label ?? formatCoord(p.clickedPin.lat, p.clickedPin.lon),
          }
        : p.selectedCity && !compareIdSet.has(p.selectedCity.id)
          ? {
              lat: p.selectedCity.lat,
              lon: p.selectedCity.lon,
              label: p.selectedCity.name,
            }
          : null;

      if (activeFocal) {
        claimedCityNames.add(activeFocal.label.toLowerCase());
        const pt = projectBestVisible(activeFocal.lon, activeFocal.lat);
        if (pt) {
          ctx.save();
          ctx.strokeStyle = goldAccent;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 8.5, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(pt.x - 13, pt.y);
          ctx.lineTo(pt.x - 10, pt.y);
          ctx.moveTo(pt.x + 10, pt.y);
          ctx.lineTo(pt.x + 13, pt.y);
          ctx.moveTo(pt.x, pt.y - 13);
          ctx.lineTo(pt.x, pt.y - 10);
          ctx.moveTo(pt.x, pt.y + 10);
          ctx.lineTo(pt.x, pt.y + 13);
          ctx.stroke();

          ctx.fillStyle = styleAtelier ? '#9A691B' : '#FFF4D8';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.7, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          tryPlaceLabel(
            activeFocal.label,
            pt.x,
            pt.y,
            '600 13.5px "EB Garamond", Georgia, serif',
            textColor,
            16,
          );
          reserveBeaconBox(pt.x, pt.y, 9);
        }
      }

      if (bloomRef.current) {
        const elapsed = now - bloomRef.current.startTime;
        if (elapsed >= 0 && elapsed <= bloomRef.current.durationMs) {
          const t = elapsed / bloomRef.current.durationMs;
          const pt = projectBestVisible(bloomRef.current.lon, bloomRef.current.lat);
          if (pt) {
            ctx.save();
            ctx.strokeStyle = goldAccent;
            ctx.globalAlpha = (1 - t) * 0.72;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 9 + t * 34, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        } else if (elapsed > bloomRef.current.durationMs) {
          bloomRef.current = null;
        }
      }

      // Compare cities A & B
      if (p.showCompare) {
        const pair: { city: CityLocation | null; tag: string; color: string }[] = [
          { city: p.compareCityA, tag: 'A', color: styleAtelier ? '#9C6B14' : '#EAC980' },
          { city: p.compareCityB, tag: 'B', color: styleAtelier ? '#1F6E75' : '#82BFC6' },
        ];
        for (const entry of pair) {
          if (!entry.city) continue;
          claimedCityNames.add(entry.city.name.toLowerCase());
          const pt = projectBestVisible(entry.city.lon, entry.city.lat);
          if (!pt) continue;
          ctx.save();
          ctx.fillStyle = entry.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = styleAtelier ? '#F7F1E5' : '#050A15';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.restore();
          tryPlaceLabel(
            `${entry.tag} · ${entry.city.name}`,
            pt.x,
            pt.y,
            '600 13px "EB Garamond", Georgia, serif',
            textColor,
            12,
          );
          reserveBeaconBox(pt.x, pt.y);
        }
      }

      // Top Cities
      const cityLimit = p.mode === 'arrival' ? 3 : 5;
      for (const item of p.topCities.slice(0, cityLimit)) {
        if (compareIdSet.has(item.city.id)) continue;
        claimedCityNames.add(item.city.name.toLowerCase());
        const isAlreadyFocal =
          activeFocal &&
          Math.abs(activeFocal.lat - item.city.lat) < 0.08 &&
          Math.abs(activeFocal.lon - item.city.lon) < 0.08;
        const pt = projectBestVisible(item.city.lon, item.city.lat);
        if (!pt || isAlreadyFocal) continue;

        ctx.save();
        const glow = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, 8.5);
        glow.addColorStop(
          0,
          styleAtelier ? 'rgba(154,105,27,0.44)' : 'rgba(246,214,134,0.68)',
        );
        glow.addColorStop(1, 'rgba(246,214,134,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 8.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = styleAtelier ? '#9A691B' : '#FFF1CC';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (!isNearLabeledBeacon(pt.x, pt.y, 22)) {
          tryPlaceLabel(
            item.city.name,
            pt.x,
            pt.y,
            '600 13px "EB Garamond", Georgia, serif',
            textColor,
            11,
          );
        }
        reserveBeaconBox(pt.x, pt.y);
      }

      // Optional Caution Cities (amber-crimson diamond pins)
      if (p.mode === 'studio' && p.cautionCities && p.cautionCities.length > 0) {
        for (const entry of p.cautionCities.slice(0, 5)) {
          const city = entry.city;
          if (!city || compareIdSet.has(city.id)) continue;
          claimedCityNames.add(city.name.toLowerCase());
          const isAlreadyFocal =
            activeFocal &&
            Math.abs(activeFocal.lat - city.lat) < 0.08 &&
            Math.abs(activeFocal.lon - city.lon) < 0.08;
          if (isAlreadyFocal) continue;
          const pt = projectBestVisible(city.lon, city.lat);
          if (!pt) continue;

          drawCautionDiamond(ctx, pt.x, pt.y, 4.3, styleAtelier);
          if (!isNearLabeledBeacon(pt.x, pt.y, 22)) {
            tryPlaceLabel(
              entry.label || city.name,
              pt.x,
              pt.y,
              '500 12px "EB Garamond", Georgia, serif',
              styleAtelier ? '#8F2D22' : '#F3C2B4',
              11,
            );
          }
          reserveBeaconBox(pt.x, pt.y);
        }
      }

      // Birthplace star
      if (p.birthplace) {
        claimedCityNames.add(p.birthplace.name.toLowerCase());
        const pt = projectBestVisible(p.birthplace.lon, p.birthplace.lat);
        if (pt) {
          drawFourPointStar(
            ctx,
            pt.x,
            pt.y,
            4.8,
            1.7,
            styleAtelier ? '#7A541C' : '#EFE3C6',
          );
          if (!isNearLabeledBeacon(pt.x, pt.y, 22)) {
            tryPlaceLabel(
              p.birthplace.name,
              pt.x,
              pt.y,
              '400 11.5px "Hanken Grotesk", system-ui, sans-serif',
              subTextColor,
              11,
            );
          }
          reserveBeaconBox(pt.x, pt.y);
        }
      }

      // Life Map pins
      for (const pin of p.lifeMapPins) {
        claimedCityNames.add(pin.name.toLowerCase());
        const pt = projectBestVisible(pin.lon, pin.lat);
        if (!pt) continue;
        const pinCol =
          pin.kind === 'lived'
            ? '#EAC980'
            : pin.kind === 'visited'
              ? '#72D6E8'
              : '#F08CA8';
        ctx.save();
        ctx.fillStyle = pinCol;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (!isNearLabeledBeacon(pt.x, pt.y, 22)) {
          tryPlaceLabel(
            pin.name,
            pt.x,
            pt.y,
            '400 11.5px "Hanken Grotesk", system-ui, sans-serif',
            subTextColor,
            10,
          );
        }
        reserveBeaconBox(pt.x, pt.y);
      }

      // UPRIGHT HORIZONTAL FROSTED-GLASS LINE MICRO-BADGES (max 1 per visible curve!)
      const drawnLineLabels = new Set<string>();
      const visibleLines = p.lines.filter(
        (l) =>
          l.id === p.inspectedLineId ||
          (p.visiblePlanets.has(l.planet) && p.visibleAngles.has(l.angle)),
      );
      visibleLines.sort((a, b) => {
        if (a.id === focusId) return -1;
        if (b.id === focusId) return 1;
        const rankAngle = (ang: Angle) => (ang === 'MC' ? 0 : ang === 'ASC' ? 1 : ang === 'DSC' ? 2 : 3);
        return rankAngle(a.angle) - rankAngle(b.angle);
      });
      const maxLineBadges = visibleLines.length > 20 ? 15 : 12;
      const badgeHalfH = 9.5;

      for (const line of visibleLines) {
        if (drawnLineLabels.size >= maxLineBadges && line.id !== focusId) break;
        if (drawnLineLabels.has(line.id)) continue;

        const glyph = getPlanetGlyphSafe(line.planet);
        const angleText = line.angle;
        ctx.font = '600 11px "Hanken Grotesk", system-ui, sans-serif';
        const gw = ctx.measureText(glyph).width;
        ctx.font = '600 9.5px "Hanken Grotesk", system-ui, sans-serif';
        const cw = ctx.measureText(angleText).width;
        const badgeHalfW = Math.ceil(13 + gw + 3.5 + cw) * 0.5;

        let chosen: { x: number; y: number; box: ScreenBox; score: number } | null = null;
        for (const wOff of wraps) {
          for (const seg of line.segments) {
            if (seg.length < 3) continue;
            const step = Math.max(1, Math.floor(seg.length / 10));
            for (let i = 1; i < seg.length - 1; i += step) {
              const [lon, lat] = seg[i];
              if (Math.abs(lat) > 68) continue;
              const pt = project2D(lon, lat, cam, wOff);
              if (
                pt.x - badgeHalfW < 18 ||
                pt.x + badgeHalfW > maxRight - 10 ||
                pt.y < minTopY + 12 ||
                pt.y > size.h - 72
              ) {
                continue;
              }
              const box: ScreenBox = {
                x0: pt.x - badgeHalfW,
                y0: pt.y - badgeHalfH,
                x1: pt.x + badgeHalfW,
                y1: pt.y + badgeHalfH,
              };
              if (
                line.id !== focusId &&
                (placed.some((b) => boxesOverlap(b, box, 9)) ||
                  beaconBoxes.some((b) => boxesOverlap(b, box, 6)))
              ) {
                continue;
              }
              const centerDist = Math.hypot(
                (pt.x - usableW * 0.5) / usableW,
                (pt.y - size.h * 0.5) / size.h,
              );
              const score = 1 - centerDist;
              if (!chosen || score > chosen.score) {
                chosen = { x: pt.x, y: pt.y, box, score };
              }
            }
          }
        }

        if (!chosen) continue;
        placed.push(chosen.box);
        drawnLineLabels.add(line.id);

        const ink = getSilkPlanetColor(line.planet, p.resolvedStyle);
        const isFocused = line.id === focusId;
        drawFrostedLineBadge(
          ctx,
          chosen.x,
          chosen.y,
          glyph,
          angleText,
          ink,
          styleAtelier,
          isFocused,
          focusId && !isFocused ? 0.26 : 0.96,
        );
      }

      // Quiet subordinate world city context markers (lowest priority)
      const showRank2 = cam.zoom >= 1.8;
      const maxContext = showRank2 ? 20 : 14;
      let contextDrawn = 0;
      const contextDotColor = styleAtelier
        ? 'rgba(84, 66, 46, 0.52)'
        : 'rgba(235, 238, 246, 0.58)';
      const contextTextColor = styleAtelier
        ? 'rgba(74, 58, 40, 0.72)'
        : 'rgba(222, 230, 244, 0.66)';

      for (const wc of WORLD_CONTEXT_CITIES) {
        if (contextDrawn >= maxContext) break;
        if (wc.rank > 1 && !showRank2) continue;
        if (claimedCityNames.has(wc.name.toLowerCase())) continue;

        const pt = projectBestVisible(wc.lon, wc.lat);
        if (!pt) continue;
        if (pt.x < 18 || pt.x > maxRight - 18 || pt.y < minTopY + 4 || pt.y > size.h - 62) {
          continue;
        }
        const dotBox: ScreenBox = { x0: pt.x - 4, y0: pt.y - 4, x1: pt.x + 4, y1: pt.y + 4 };
        if (
          placed.some((b) => boxesOverlap(b, dotBox, 5)) ||
          beaconBoxes.some((b) => boxesOverlap(b, dotBox, 10))
        ) {
          continue;
        }
        const ok = tryPlaceLabel(
          wc.name,
          pt.x,
          pt.y,
          '500 10.5px "Hanken Grotesk", system-ui, sans-serif',
          contextTextColor,
          6,
          9,
        );
        if (ok) {
          ctx.save();
          ctx.fillStyle = contextDotColor;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          contextDrawn += 1;
        }
      }
    },
    [size.w, size.h, getMetrics, project2D, computedJourneyArcs, computedCompareSegments],
  );

  useEffect(() => {
    if (!active) return;
    let rafId = 0;

    const frame = (now: number) => {
      let needsMore = false;
      if (animRef.current) {
        const a = animRef.current;
        const t = clamp((now - a.startTime) / a.durationMs, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        const dLon = shortestLonDelta(a.from.centerLon, a.to.centerLon);
        camRef.current = {
          centerLon: wrapLon(a.from.centerLon + dLon * ease),
          centerLat: a.from.centerLat + (a.to.centerLat - a.from.centerLat) * ease,
          zoom: a.from.zoom + (a.to.zoom - a.from.zoom) * ease,
        };
        if (t >= 1) animRef.current = null;
        else needsMore = true;
      }

      if (bloomRef.current) {
        if (now <= bloomRef.current.startTime + bloomRef.current.durationMs) {
          needsMore = true;
        }
      }

      drawScene(now);
      if (needsMore) {
        rafId = requestAnimationFrame(frame);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [
    active,
    drawScene,
    lines,
    partnerLines,
    groupLines,
    sensitivity,
    showSensitivityBands,
    visiblePlanets,
    visibleAngles,
    topCities,
    cautionCities,
    birthplace,
    selectedCity,
    compareCityA,
    compareCityB,
    showCompare,
    inspectedLineId,
    hoveredLineId,
    resolvedStyle,
    mode,
    solarTerminator,
    showTerminator,
    parans,
    showParans,
    localSpaceRays,
    showLocalSpace,
    transitLines,
    showTransits,
    journeyArcs,
    lifeMapPins,
    rightInsetPx,
    clickedPin,
    plateCanvas,
    focusCommand,
    spinNonce,
  ]);

  const hitTestAt = useCallback(
    (px: number, py: number) => {
      const p = propsRef.current;
      const cam = camRef.current;
      const wraps = [-1, 0, 1];

      const candidateCities: { city: CityLocation; isCaution: boolean }[] = [];
      for (const item of p.topCities.slice(0, 8)) candidateCities.push({ city: item.city, isCaution: false });
      if (p.selectedCity) candidateCities.push({ city: p.selectedCity, isCaution: false });
      if (p.showCompare && p.compareCityA) candidateCities.push({ city: p.compareCityA, isCaution: false });
      if (p.showCompare && p.compareCityB) candidateCities.push({ city: p.compareCityB, isCaution: false });
      if (p.cautionCities) {
        for (const item of p.cautionCities.slice(0, 5)) {
          candidateCities.push({ city: item.city, isCaution: true });
        }
      }

      let hitCity: { city: CityLocation; isCaution: boolean; dist: number } | null = null;
      for (const cand of candidateCities) {
        for (const wOff of wraps) {
          const pt = project2D(cand.city.lon, cand.city.lat, cam, wOff);
          const d = Math.hypot(px - pt.x, py - pt.y);
          if (d <= 12 && (!hitCity || d < hitCity.dist)) {
            hitCity = { city: cand.city, isCaution: cand.isCaution, dist: d };
          }
        }
      }
      if (hitCity) return { kind: 'city' as const, city: hitCity.city, isCaution: hitCity.isCaution };

      let hitLine: { line: PlanetaryLine; dist: number } | null = null;
      for (const line of p.lines) {
        if (
          line.id !== p.inspectedLineId &&
          (!p.visiblePlanets.has(line.planet) || !p.visibleAngles.has(line.angle))
        ) {
          continue;
        }
        for (const wOff of wraps) {
          for (const seg of line.segments) {
            if (seg.length < 2) continue;
            let prev = project2D(seg[0][0], seg[0][1], cam, wOff);
            for (let i = 1; i < seg.length; i++) {
              const cur = project2D(seg[i][0], seg[i][1], cam, wOff);
              const vx = cur.x - prev.x;
              const vy = cur.y - prev.y;
              const lenSq = vx * vx + vy * vy;
              if (lenSq > 0.25 && lenSq < 90000) {
                const t = clamp(((px - prev.x) * vx + (py - prev.y) * vy) / lenSq, 0, 1);
                const cx = prev.x + t * vx;
                const cy = prev.y + t * vy;
                const d = Math.hypot(px - cx, py - cy);
                if (d <= 9 && (!hitLine || d < hitLine.dist)) {
                  hitLine = { line, dist: d };
                }
              }
              prev = cur;
            }
          }
        }
      }
      if (hitLine) return { kind: 'line' as const, line: hitLine.line };

      return null;
    },
    [project2D],
  );

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !active) return;

    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.mode === 'arrival') return;
      e.preventDefault();
      animRef.current = null;
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const before = unproject2D(px, py, camRef.current);
      const factor = Math.exp(-e.deltaY * 0.0014);
      const nextZoom = clamp(camRef.current.zoom * factor, 1.0, 5.5);
      const nextCam: Camera2D = { ...camRef.current, zoom: nextZoom };
      if (before) {
        const after = unproject2D(px, py, nextCam);
        if (after) {
          nextCam.centerLon = wrapLon(nextCam.centerLon + (before.lon - after.lon));
          nextCam.centerLat = nextCam.centerLat + (before.lat - after.lat);
        }
      }
      const { maxCenterLat } = getMetrics(nextCam);
      nextCam.centerLat = clamp(nextCam.centerLat, -maxCenterLat, maxCenterLat);
      camRef.current = nextCam;
      drawScene(performance.now());
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [active, getMetrics, unproject2D, drawScene]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    animRef.current = null;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.moved += Math.hypot(dx, dy);

      const { worldW, worldH, maxCenterLat } = getMetrics(camRef.current);
      camRef.current = {
        ...camRef.current,
        centerLon: wrapLon(camRef.current.centerLon - (dx / worldW) * 360),
        centerLat: clamp(
          camRef.current.centerLat + (dy / worldH) * 180,
          -maxCenterLat,
          maxCenterLat,
        ),
      };
      setHoverCard(null);
      drawScene(performance.now());
      return;
    }

    const coords = unproject2D(px, py, camRef.current);
    onCursorMove?.(coords);

    if (propsRef.current.mode === 'arrival') return;

    const hit = hitTestAt(px, py);
    if (hit?.kind === 'city') {
      setHoveredLineId(null);
      setHoverCard({
        x: px,
        y: py,
        title: hit.city.name,
        subtitle: hit.isCaution ? `${hit.city.country} · High-intensity zone` : hit.city.country,
        hint: 'Click to open dossier',
        accent: hit.isCaution
          ? isAtelier
            ? '#A83226'
            : '#E87461'
          : isAtelier
            ? '#9A691B'
            : '#F4C86A',
      });
    } else if (hit?.kind === 'line') {
      setHoveredLineId(hit.line.id);
      const interp = getLineInterpretation(hit.line.planet, hit.line.angle);
      setHoverCard({
        x: px,
        y: py,
        title: `${getPlanetGlyphSafe(hit.line.planet)} ${hit.line.planet} · ${hit.line.angle}`,
        subtitle: interp.theme,
        hint: 'Click to read',
        accent: getSilkPlanetColor(hit.line.planet, resolvedStyle),
      });
    } else {
      setHoveredLineId(null);
      setHoverCard(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasDragging = dragRef.current.active;
    const moved = dragRef.current.moved;
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!wasDragging || moved >= 5) return;
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const hit = hitTestAt(px, py);
    if (hit?.kind === 'city') {
      onSelectCity(hit.city.id);
      return;
    }
    if (hit?.kind === 'line') {
      onInspectLine(hit.line.id);
      return;
    }
    const coords = unproject2D(px, py, camRef.current);
    if (coords) {
      onInspectLine(null);
      onGlobeClick?.(coords);
    }
  };

  const handlePointerLeave = () => {
    setHoveredLineId(null);
    setHoverCard(null);
    onCursorMove?.(null);
  };

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        userSelect: 'none',
        touchAction: mode === 'arrival' ? 'pan-y' : 'none',
      }}
    >
      <canvas
        ref={canvasRef}
        aria-label="Interactive 2D World Astrocartography Atlas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          cursor: dragRef.current.active
            ? 'grabbing'
            : hoverCard
              ? 'pointer'
              : 'grab',
        }}
      />

      {hoverCard && mode === 'studio' && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            left: clamp(hoverCard.x + 16, 14, Math.max(14, size.w - 248)),
            top: clamp(hoverCard.y - 12, 68, Math.max(68, size.h - 92)),
            pointerEvents: 'none',
            padding: '8px 12px',
            borderRadius: 6,
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            background: isAtelier
              ? 'rgba(248, 242, 232, 0.94)'
              : 'rgba(8, 13, 26, 0.90)',
            border: isAtelier
              ? '1px solid rgba(138, 107, 65, 0.28)'
              : '1px solid rgba(218, 184, 116, 0.26)',
            boxShadow: isAtelier
              ? '0 10px 28px rgba(45, 32, 16, 0.12)'
              : '0 12px 32px rgba(0, 0, 0, 0.48)',
            color: isAtelier ? '#221A12' : '#F3EEE3',
            maxWidth: 232,
            zIndex: 12,
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              fontWeight: 600,
              letterSpacing: '0.01em',
              fontFamily: 'var(--font-sans, "Hanken Grotesk", system-ui, sans-serif)',
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: hoverCard.accent,
                flexShrink: 0,
              }}
            />
            <span>{hoverCard.title}</span>
          </div>
          <div
            style={{
              marginTop: 2,
              fontSize: 12,
              opacity: 0.82,
              fontFamily: 'var(--font-serif, "EB Garamond", Georgia, serif)',
            }}
          >
            {hoverCard.subtitle}
          </div>
          {hoverCard.hint && (
            <div
              style={{
                marginTop: 4,
                fontSize: 10.5,
                opacity: 0.56,
                letterSpacing: '0.02em',
                fontFamily: 'var(--font-sans, "Hanken Grotesk", system-ui, sans-serif)',
              }}
            >
              {hoverCard.hint}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default Atlas2DCanvas;
