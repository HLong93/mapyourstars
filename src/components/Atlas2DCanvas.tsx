import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type {
  CityLocation,
  LngLat,
  Planet,
  PlanetaryLine,
} from '../engine/types';
import { computeGreatCircleArc } from '../engine';
import {
  getLineInterpretation,
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
  PLANET_GLYPHS,
} from '../data/interpretations';
import worldLandRaw from '../data/worldLand.json';
import type {
  AtlasTheme,
  CelestialGlobeProps,
} from './CelestialGlobe';

const WORLD_LAND_RINGS: LngLat[][] = (() => {
  const fc = worldLandRaw as unknown as FeatureCollection<Polygon | MultiPolygon>;
  const rings: LngLat[][] = [];
  for (const feat of fc.features) {
    const geom = feat.geometry;
    if (!geom) continue;
    const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    for (const poly of polys) {
      for (const ring of poly) {
        if (ring.length >= 3) rings.push(ring as LngLat[]);
      }
    }
  }
  return rings;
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
  /** Scale factor: 1.0 fits full 360° width comfortably in available viewport */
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
  day: '/textures/earth-blue-marble.jpg',
  night: '/textures/earth-night.jpg',
  topo: '/textures/earth-topology.png',
  water: '/textures/earth-water.png',
} as const;

let sharedBundlePromise: Promise<TextureBundle> | null = null;
let sharedBundleCache: TextureBundle | null = null;
const gradedPlateCache = new Map<string, HTMLCanvasElement>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function getSharedTextures(): Promise<TextureBundle> {
  if (sharedBundleCache) return Promise.resolve(sharedBundleCache);
  if (!sharedBundlePromise) {
    sharedBundlePromise = Promise.all([
      loadImage(TEXTURE_URLS.day),
      loadImage(TEXTURE_URLS.night),
      loadImage(TEXTURE_URLS.topo),
      loadImage(TEXTURE_URLS.water),
    ]).then(([day, night, topo, water]) => {
      const bundle: TextureBundle = {
        day,
        night,
        topo,
        water,
        ready: Boolean(day && water),
      };
      sharedBundleCache = bundle;
      return bundle;
    });
  }
  return sharedBundlePromise;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function wrapLon(lon: number): number {
  const m = ((((lon + 180) % 360) + 360) % 360) - 180;
  return m === -180 ? 180 : m;
}

function shortestLonDelta(from: number, to: number): number {
  let d = ((to - from) % 360 + 540) % 360 - 180;
  if (d < -180) d += 360;
  return d;
}

function getPlanetInk(planet: Planet, theme: AtlasTheme): string {
  return theme === 'parchment'
    ? PARCHMENT_PLANET_COLORS[planet]
    : PLANET_COLORS[planet].color;
}

function brightenHexTowardIvory(hex: string, mixAmt = 0.45): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const nr = Math.round(r + (255 - r) * mixAmt);
  const ng = Math.round(g + (247 - g) * mixAmt);
  const nb = Math.round(b + (230 - b) * mixAmt);
  return `rgb(${nr}, ${ng}, ${nb})`;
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
 * Builds and caches an art-directed 1600×800 equirectangular plate from the bundled
 * NASA Blue Marble, Black Marble, Topology, and Water masks so 2D panning & zooming
 * runs at a locked 60fps with zero external network calls.
 */
function buildGradedPlate(
  bundle: TextureBundle,
  theme: AtlasTheme,
  showNightLights: boolean,
): HTMLCanvasElement | null {
  if (!bundle.ready || !bundle.day || !bundle.water) return null;
  const key = `${theme}:${showNightLights ? 'nl1' : 'nl0'}`;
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
    return g.getImageData(0, 0, W, H).data;
  };

  const dayPx = sampleData(bundle.day);
  const nightPx = sampleData(bundle.night);
  const topoPx = sampleData(bundle.topo);
  const waterPx = sampleData(bundle.water);
  if (!dayPx || !waterPx) return null;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = W;
  outCanvas.height = H;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return null;

  const outImg = outCtx.createImageData(W, H);
  const dst = outImg.data;
  const isParchment = theme === 'parchment';

  for (let y = 0; y < H; y++) {
    const rowOff = y * W;
    const yUp = Math.max(0, y - 1) * W;
    const yDn = Math.min(H - 1, y + 1) * W;
    // Subtle latitudinal paper/ocean warmth gradient
    const latNorm = Math.abs(y / (H - 1) - 0.5) * 2;

    for (let x = 0; x < W; x++) {
      const idx = (rowOff + x) * 4;
      const wVal = waterPx[idx] / 255; // 1 = ocean, 0 = land
      const land = 1 - wVal;

      const xL = (x === 0 ? W - 1 : x - 1);
      const xR = (x === W - 1 ? 0 : x + 1);

      const elev = topoPx ? topoPx[idx] / 255 : 0.12;
      // Gentle northwest hillshade from topology
      let shade = 0;
      if (topoPx) {
        const eL = topoPx[(rowOff + xL) * 4] / 255;
        const eR = topoPx[(rowOff + xR) * 4] / 255;
        const eU = topoPx[(yUp + x) * 4] / 255;
        const eD = topoPx[(yDn + x) * 4] / 255;
        shade = clamp((eL - eR) * 2.1 + (eU - eD) * 2.1, -0.35, 0.35);
      }

      if (isParchment) {
        // Warm archival vellum: #E8DEC8 sunlit ocean, #F7F1E5 sculpted linen land
        // (Crisp vector Natural Earth sepia coastlines are stroked live on canvas!)
        const oceanBath = 1 - elev * 0.12 - latNorm * 0.03;
        const ocR = 231 * oceanBath;
        const ocG = 221 * oceanBath;
        const ocB = 200 * oceanBath;

        // Subtle linen terrain relief on warm ivory
        const relief = clamp(elev * 0.42, 0, 0.32);
        const lR = 247 - relief * 26 + shade * 18;
        const lG = 241 - relief * 30 + shade * 16;
        const lB = 229 - relief * 38 + shade * 13;

        const r = ocR * wVal + lR * land;
        const g = ocG * wVal + lG * land;
        const b = ocB * wVal + lB * land;

        dst[idx] = clamp(r, 0, 255);
        dst[idx + 1] = clamp(g, 0, 255);
        dst[idx + 2] = clamp(b, 0, 255);
        dst[idx + 3] = 255;
      } else {
        // Nocturne Celestial: deep royal midnight-sapphire ocean + sculpted velvet-slate & bronze land
        const dr = dayPx[idx] / 255;
        const dg = dayPx[idx + 1] / 255;
        const db = dayPx[idx + 2] / 255;
        const luma = dr * 0.299 + dg * 0.587 + db * 0.114;

        // Ocean: deep midnight sapphire with faint bathymetry nuance
        const ocLum = clamp(db * 0.55 + luma * 0.25, 0, 1);
        const ocR = 7 + ocLum * 14;
        const ocG = 16 + ocLum * 27;
        const ocB = 34 + ocLum * 48;

        // Continents: luxury cinema desaturated velvet-slate & warm bronze highlands
        const desatR = dr * 0.52 + luma * 0.48;
        const desatG = dg * 0.48 + luma * 0.52;
        const desatB = db * 0.46 + luma * 0.54;
        const reliefBoost = 0.88 + elev * 0.42 + shade * 0.55;
        const lR = (20 + desatR * 52) * reliefBoost;
        const lG = (28 + desatG * 48) * reliefBoost;
        const lB = (44 + desatB * 46) * reliefBoost;

        let r = ocR * wVal + lR * land;
        let g = ocG * wVal + lG * land;
        let b = ocB * wVal + lB * land;

        // Luminous warm amber-gold NASA Black Marble city lights (isolated cleanly from R channel!)
        if (showNightLights && nightPx) {
          const nr = nightPx[idx] / 255;
          if (nr > 0.11) {
            const cityGlow = clamp((nr - 0.11) / 0.58, 0, 1);
            const boost = cityGlow * cityGlow * 0.85 + cityGlow * 0.35;
            r += boost * 228;
            g += boost * 176;
            b += boost * 92;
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
  gradedPlateCache.set(key, outCanvas);
  return outCanvas;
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

function drawBorderlessText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  haloColor: string,
  align: CanvasTextAlign = 'left',
  baseline: CanvasTextBaseline = 'middle',
  haloWidth = 3.0,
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

export function Atlas2DCanvas({
  lines,
  partnerLines = null,
  groupLines = null,
  sensitivity = null,
  showSensitivityBands = false,
  visiblePlanets,
  visibleAngles,
  topCities,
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [bundle, setBundle] = useState<TextureBundle | null>(sharedBundleCache);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 1280, h: 800 });
  const [hoveredLineId, setHoveredLineId] = useState<string | null>(null);
  const [hoverCard, setHoverCard] = useState<HoverCard | null>(null);

  const camRef = useRef<Camera2D>({ centerLon: 8, centerLat: 16, zoom: 1.05 });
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
  const renderTickRef = useRef<number>(0);

  // Load shared local NASA textures once
  useEffect(() => {
    let mounted = true;
    getSharedTextures().then((b) => {
      if (mounted) setBundle(b);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Build cached graded plate whenever theme or night-lights toggles
  const plateCanvas = useMemo(() => {
    if (!bundle) return null;
    return buildGradedPlate(bundle, theme, showNightLights);
  }, [bundle, theme, showNightLights]);

  // Measure container cleanly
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

  // Cancel stale spin bloom when selection changes
  useEffect(() => {
    bloomRef.current = null;
  }, [selectedCity?.id, clickedPin?.lat, clickedPin?.lon]);

  // Projection helpers matching equirectangular 2:1 aspect ratio
  const getMetrics = useCallback(
    (cam: Camera2D) => {
      const usableW = Math.max(240, size.w - (mode === 'studio' ? rightInsetPx : 0));
      const baseWorldW = Math.max(usableW * 0.96, size.h * 1.9);
      const worldW = baseWorldW * cam.zoom;
      const worldH = worldW * 0.5;
      const originX =
        mode === 'arrival' && size.w >= 1024
          ? size.w * 0.62
          : usableW * 0.5;
      const originY = size.h * 0.5;
      return { worldW, worldH, originX, originY, usableW };
    },
    [size.w, size.h, rightInsetPx, mode],
  );

  const project2D = useCallback(
    (lon: number, lat: number, cam: Camera2D, wrapOffset = 0): { x: number; y: number } => {
      const { worldW, worldH, originX, originY } = getMetrics(cam);
      const dLon = lon - cam.centerLon + wrapOffset * 360;
      const x = originX + (dLon / 360) * worldW;
      const y = originY - ((lat - cam.centerLat) / 180) * worldH;
      return { x, y };
    },
    [getMetrics],
  );

  const unproject2D = useCallback(
    (px: number, py: number, cam: Camera2D): { lat: number; lon: number } | null => {
      const { worldW, worldH, originX, originY } = getMetrics(cam);
      const lon = wrapLon(cam.centerLon + ((px - originX) / worldW) * 360);
      const lat = cam.centerLat - ((py - originY) / worldH) * 180;
      if (lat < -89 || lat > 89) return null;
      return { lat, lon };
    },
    [getMetrics],
  );

  // Smooth camera animation trigger for focusCommand
  useEffect(() => {
    if (!focusCommand || focusCommand.nonce === lastFocusNonceRef.current) return;
    lastFocusNonceRef.current = focusCommand.nonce;
    const from = { ...camRef.current };
    let to: Camera2D = { centerLon: 8, centerLat: 16, zoom: 1.05 };

    if (focusCommand.kind === 'point' && focusCommand.lat != null && focusCommand.lon != null) {
      const targetZoom = focusCommand.zoom
        ? clamp(0.85 + focusCommand.zoom * 0.42, 1.2, 4.2)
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
        zoom: clamp(230 / span, 1.05, 3.6),
      };
    }

    if (prefersReducedMotion()) {
      camRef.current = to;
      animRef.current = null;
    } else {
      animRef.current = {
        startTime: performance.now(),
        durationMs: 780,
        from,
        to,
      };
    }
    renderTickRef.current += 1;
  }, [focusCommand]);

  // Smooth fly for Surprise Me spinTarget
  useEffect(() => {
    if (spinNonce === lastSpinNonceRef.current || !spinTarget) return;
    lastSpinNonceRef.current = spinNonce;
    const from = { ...camRef.current };
    const to: Camera2D = {
      centerLon: wrapLon(spinTarget.lon),
      centerLat: clamp(spinTarget.lat, -65, 65),
      zoom: 2.25,
    };
    if (prefersReducedMotion()) {
      camRef.current = to;
      animRef.current = null;
    } else {
      animRef.current = {
        startTime: performance.now(),
        durationMs: 1100,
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

  // Keep latest render props in a ref for clean RAF drawing
  const propsRef = useRef({
    lines,
    partnerLines,
    groupLines,
    sensitivity,
    showSensitivityBands,
    visiblePlanets,
    visibleAngles,
    topCities,
    birthplace,
    selectedCity,
    compareCityA,
    compareCityB,
    showCompare,
    inspectedLineId,
    hoveredLineId,
    theme,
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
    birthplace,
    selectedCity,
    compareCityA,
    compareCityB,
    showCompare,
    inspectedLineId,
    hoveredLineId,
    theme,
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

  // Precomputed great circle arcs for journey & compare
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

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(size.w * dpr));
      const targetH = Math.max(1, Math.round(size.h * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const p = propsRef.current;
      const cam = camRef.current;
      const isParchment = p.theme === 'parchment';
      const { worldW, worldH, originX, originY } = getMetrics(cam);

      // 1. Backdrop fill
      ctx.fillStyle = isParchment ? '#EFE6D7' : '#050A15';
      ctx.fillRect(0, 0, size.w, size.h);

      // Map top/bottom pixel bounds
      const mapTop = originY - ((90 - cam.centerLat) / 180) * worldH;
      const mapLeftCenter = originX - ((cam.centerLon + 180) / 360) * worldW;

      // Determine horizontal wrap copies visible inside viewport
      const wraps = [-2, -1, 0, 1, 2];

      // 2. Textured NASA World Atlas Plate (or graceful procedural ocean while decoding)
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
        if (isParchment) {
          grad.addColorStop(0, '#E4D8C1');
          grad.addColorStop(0.5, '#EAE0CC');
          grad.addColorStop(1, '#E4D8C1');
        } else {
          grad.addColorStop(0, '#071225');
          grad.addColorStop(0.5, '#0C1E3B');
          grad.addColorStop(1, '#071225');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, Math.max(0, mapTop), size.w, Math.min(size.h, worldH));
      }

      // 3. Subtle Museum Graticule & Crisp Vector Natural Earth Coastlines (Vellum only)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, Math.max(0, mapTop), size.w, Math.min(size.h, mapTop + worldH) - Math.max(0, mapTop));
      ctx.clip();

      if (isParchment) {
        ctx.save();
        ctx.strokeStyle = 'rgba(138, 110, 78, 0.72)';
        ctx.lineWidth = 0.75;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        for (const wOff of wraps) {
          const baseX = mapLeftCenter + wOff * worldW;
          if (baseX + worldW < -20 || baseX > size.w + 20) continue;
          ctx.beginPath();
          for (const ring of WORLD_LAND_RINGS) {
            let prevLon = ring[0][0];
            const first = project2D(ring[0][0], ring[0][1], cam, wOff);
            ctx.moveTo(first.x, first.y);
            for (let i = 1; i < ring.length; i++) {
              const [lon, lat] = ring[i];
              const pt = project2D(lon, lat, cam, wOff);
              if (Math.abs(lon - prevLon) > 180) {
                ctx.moveTo(pt.x, pt.y);
              } else {
                ctx.lineTo(pt.x, pt.y);
              }
              prevLon = lon;
            }
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      for (let lat = -60; lat <= 60; lat += 30) {
        const py = originY - ((lat - cam.centerLat) / 180) * worldH;
        if (py < -2 || py > size.h + 2) continue;
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(size.w, py);
        const isEq = lat === 0;
        ctx.strokeStyle = isParchment
          ? isEq
            ? 'rgba(117, 90, 59, 0.28)'
            : 'rgba(130, 106, 77, 0.13)'
          : isEq
            ? 'rgba(212, 174, 106, 0.17)'
            : 'rgba(212, 174, 106, 0.065)';
        ctx.lineWidth = isEq ? 0.9 : 0.6;
        ctx.stroke();
      }
      for (const tropic of [-23.436, 23.436]) {
        const py = originY - ((tropic - cam.centerLat) / 180) * worldH;
        ctx.beginPath();
        ctx.setLineDash([4, 5]);
        ctx.moveTo(0, py);
        ctx.lineTo(size.w, py);
        ctx.strokeStyle = isParchment
          ? 'rgba(130, 106, 77, 0.18)'
          : 'rgba(212, 174, 106, 0.09)';
        ctx.lineWidth = 0.65;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const wOff of wraps) {
        for (let lon = -180; lon < 180; lon += 30) {
          const px = originX + ((lon - cam.centerLon + wOff * 360) / 360) * worldW;
          if (px < -2 || px > size.w + 2) continue;
          ctx.beginPath();
          ctx.moveTo(px, Math.max(0, mapTop));
          ctx.lineTo(px, Math.min(size.h, mapTop + worldH));
          const isPrime = lon === 0;
          ctx.strokeStyle = isParchment
            ? isPrime
              ? 'rgba(117, 90, 59, 0.26)'
              : 'rgba(130, 106, 77, 0.12)'
            : isPrime
              ? 'rgba(212, 174, 106, 0.16)'
              : 'rgba(212, 174, 106, 0.06)';
          ctx.lineWidth = isPrime ? 0.9 : 0.55;
          ctx.stroke();
        }
      }

      // Helper to stroke multi-segment geo curves cleanly across wraps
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

      // 4. Solar Terminator Shadow & Dawn/Dusk Ribbon
      if (p.showTerminator && p.solarTerminator) {
        const rings = p.solarTerminator.nightPolygon;
        if (rings.length > 0) {
          ctx.save();
          ctx.fillStyle = isParchment
            ? 'rgba(122, 92, 54, 0.14)'
            : 'rgba(2, 5, 14, 0.42)';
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
          isParchment ? '#9E6E22' : '#F0BE6E',
          1.15,
          isParchment ? 0.56 : 0.72,
          [4, 4],
          6.5,
          isParchment ? 0.14 : 0.22,
        );
      }

      // 5. Birth-Time Uncertainty Bands (only when enabled)
      if (p.showSensitivityBands && p.sensitivity && p.sensitivity.deltaMinutes !== 0) {
        const shifted = p.sensitivity.samples.filter((s) => s.offsetMinutes !== 0);
        for (const sample of shifted) {
          for (const line of sample.lines) {
            if (!p.visiblePlanets.has(line.planet) || !p.visibleAngles.has(line.angle)) continue;
            const ink = getPlanetInk(line.planet, p.theme);
            strokeSegments(line.segments, ink, 1.0, isParchment ? 0.22 : 0.28, [2, 3]);
          }
        }
      }

      // 6. Paran Latitude Band (only when Parans enabled + city selected)
      if (p.showParans && p.selectedCity) {
        const py = originY - ((p.selectedCity.lat - cam.centerLat) / 180) * worldH;
        ctx.save();
        ctx.strokeStyle = isParchment
          ? 'rgba(156, 107, 20, 0.48)'
          : 'rgba(232, 198, 128, 0.48)';
        ctx.lineWidth = 1.1;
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
          const ink = getPlanetInk(ray.planet, p.theme);
          strokeSegments(ray.segments, ink, 1.15, 0.72, [3, 3], 4, 0.14);
        }
      }

      // 8. 2027 Live Sky Transits
      if (p.showTransits && p.transitLines.length > 0) {
        const silver = isParchment ? '#635378' : '#DCE6F5';
        for (const line of p.transitLines) {
          if (!p.visibleAngles.has(line.angle)) continue;
          strokeSegments(line.segments, silver, 1.25, isParchment ? 0.65 : 0.76, [2.5, 4], 4.5, 0.16);
        }
      }

      // 9. Partner / Group Lines (strictly cleared when null/empty!)
      if (p.partnerLines && p.partnerLines.length > 0) {
        const pColor = isParchment ? '#2A6B74' : '#82D4DF';
        for (const line of p.partnerLines) {
          if (!p.visiblePlanets.has(line.planet) || !p.visibleAngles.has(line.angle)) continue;
          strokeSegments(line.segments, pColor, 1.5, 0.78, [5, 4]);
        }
      }
      if (p.groupLines && p.groupLines.length > 0) {
        const fallbackGroup = isParchment
          ? ['#2A6B74', '#7B465A', '#4B5B82', '#6A5B4B']
          : ['#82D4DF', '#DF9CB0', '#A8BAEA', '#D4C8A6'];
        p.groupLines.forEach((grp, idx) => {
          const gColor = grp.color || fallbackGroup[idx % fallbackGroup.length];
          for (const line of grp.lines) {
            if (!p.visiblePlanets.has(line.planet) || !p.visibleAngles.has(line.angle)) continue;
            strokeSegments(line.segments, gColor, 1.4, 0.74, [5, 4]);
          }
        });
      }

      // 10. Primary Planetary Lines with Focus Spotlight (always include inspectedLineId!)
      const focusId = p.inspectedLineId ?? p.hoveredLineId;
      for (const line of p.lines) {
        const isInspected = p.inspectedLineId === line.id;
        if (!isInspected && (!p.visiblePlanets.has(line.planet) || !p.visibleAngles.has(line.angle))) {
          continue;
        }
        const ink = getPlanetInk(line.planet, p.theme);
        const isFocused = focusId === line.id;
        const isDimmed = Boolean(focusId) && !isFocused;

        const baseWidth =
          line.angle === 'MC'
            ? 2.1
            : line.angle === 'ASC'
              ? 1.75
              : line.angle === 'DSC'
                ? 1.45
                : 1.3;
        const dash =
          line.angle === 'IC'
            ? [3, 3.5]
            : line.angle === 'DSC'
              ? [7, 3]
              : undefined;
        const alpha = isFocused
          ? 1.0
          : isDimmed
            ? 0.16
            : line.angle === 'MC'
              ? 0.94
              : line.angle === 'ASC'
                ? 0.88
                : line.angle === 'DSC'
                  ? 0.78
                  : 0.72;
        const glowW = isFocused ? 9.5 : 5.5;
        const glowA = isFocused
          ? isParchment
            ? 0.28
            : 0.42
          : isDimmed
            ? 0.03
            : isParchment
              ? 0.1
              : 0.19;

        strokeSegments(
          line.segments,
          ink,
          isFocused ? baseWidth * 1.45 : baseWidth,
          alpha,
          dash,
          glowW,
          glowA,
        );
      }

      // 11. Great-Circle Journey Arcs & Compare Arc
      for (const item of computedJourneyArcs) {
        const kind = item.arc.kind ?? 'lived';
        const color = isParchment
          ? kind === 'dream'
            ? '#9A4358'
            : '#9B651A'
          : kind === 'dream'
            ? '#E7B482'
            : '#F1CE7E';
        const dash = kind === 'visited' ? [5, 3] : kind === 'dream' ? [2.5, 3] : undefined;
        strokeSegments(item.segments, color, 2.0, 0.92, dash, 6.2, isParchment ? 0.18 : 0.3);
      }
      if (computedCompareSegments.length > 0) {
        strokeSegments(
          computedCompareSegments,
          isParchment ? '#8E3828' : '#F3DFB4',
          1.75,
          0.86,
          [5, 3.5],
          5.8,
          isParchment ? 0.16 : 0.28,
        );
      }

      // 12. Paran 4-Point Star Markers
      if (p.showParans && p.parans.length > 0) {
        for (const paran of p.parans) {
          const isHl =
            p.selectedCity !== null && Math.abs(paran.lat - p.selectedCity.lat) <= 1.5;
          const color =
            paran.tone === 'harmonious'
              ? isParchment
                ? '#9C6B14'
                : '#F1CE7E'
              : paran.tone === 'dynamic'
                ? isParchment
                  ? '#9C3526'
                  : '#DF8B7B'
                : isParchment
                  ? '#1E4D7B'
                  : '#98C4E4';
          for (const wOff of wraps) {
            const pt = project2D(paran.lon, paran.lat, cam, wOff);
            if (pt.x < -12 || pt.x > size.w + 12 || pt.y < -12 || pt.y > size.h + 12) continue;
            drawFourPointStar(ctx, pt.x, pt.y, isHl ? 6.2 : 4.2, isHl ? 2.1 : 1.4, color);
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
          const rad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 16);
          rad.addColorStop(0, 'rgba(255, 224, 146, 0.92)');
          rad.addColorStop(0.45, 'rgba(235, 178, 84, 0.34)');
          rad.addColorStop(1, 'rgba(235, 178, 84, 0)');
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 16, 0, Math.PI * 2);
          ctx.fill();
          drawFourPointStar(ctx, pt.x, pt.y, 6.5, 2.3, '#FFF2C8', '#C68C2E');
        }
      }

      ctx.restore();

      // 14. Whisper-Clean Borderless Labels & Jewel Beacons (ZERO pill boxes, ZERO collisions!)
      const placed: ScreenBox[] = [];
      const beaconBoxes: ScreenBox[] = [];
      const labeledBeacons: { x: number; y: number }[] = [];
      const textColor = isParchment ? '#241C14' : '#F4EFE4';
      const subTextColor = isParchment ? '#5E4D3B' : '#C9D2E0';
      const haloColor = isParchment ? 'rgba(247, 241, 229, 0.94)' : 'rgba(5, 10, 22, 0.90)';
      const goldAccent = isParchment ? '#9A691B' : '#E8C57B';
      const minTopY = p.mode === 'arrival' ? 96 : 62;

      const reserveBeaconBox = (bx: number, by: number) => {
        beaconBoxes.push({ x0: bx - 7, y0: by - 7, x1: bx + 7, y1: by + 7 });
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
        offsetY = 0,
      ): boolean => {
        ctx.font = font;
        const w = ctx.measureText(text).width;
        const h = 14;
        const candidates: { x: number; y: number; align: CanvasTextAlign }[] = [
          { x: anchorX + offsetX, y: anchorY + offsetY, align: 'left' },
          { x: anchorX - offsetX, y: anchorY + offsetY, align: 'right' },
          { x: anchorX, y: anchorY - 14, align: 'center' },
          { x: anchorX, y: anchorY + 15, align: 'center' },
        ];
        const maxRight = size.w - (p.mode === 'studio' ? p.rightInsetPx + 14 : 14);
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
          if (placed.some((b) => boxesOverlap(b, box, 12))) continue;
          if (beaconBoxes.some((b) => boxesOverlap(b, box, 3))) continue;
          placed.push(box);
          labeledBeacons.push({ x: anchorX, y: anchorY });
          drawBorderlessText(ctx, text, c.x, c.y, color, haloColor, c.align, 'middle', 2.8);
          return true;
        }
        return false;
      };

      const projectBestVisible = (lon: number, lat: number): { x: number; y: number } | null => {
        const usableCenter = (size.w - (p.mode === 'studio' ? p.rightInsetPx : 0)) * 0.5;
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

      // Strictly ONE active focal astrolabe reticle (clickedPin takes priority over selectedCity)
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
        const pt = projectBestVisible(activeFocal.lon, activeFocal.lat);
        if (pt) {
          // Single delicate golden astrolabe ring reticle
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

          ctx.fillStyle = isParchment ? '#9A691B' : '#FFF4D8';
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
          reserveBeaconBox(pt.x, pt.y);
        }
      }

      // Expanding golden spin reticle bloom (brief & single)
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
          { city: p.compareCityA, tag: 'A', color: isParchment ? '#9C6B14' : '#E8C57B' },
          { city: p.compareCityB, tag: 'B', color: isParchment ? '#1F6E75' : '#82BFC6' },
        ];
        for (const entry of pair) {
          if (!entry.city) continue;
          const pt = projectBestVisible(entry.city.lon, entry.city.lat);
          if (!pt) continue;
          ctx.save();
          ctx.fillStyle = entry.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isParchment ? '#F7F1E5' : '#050A15';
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

      // Top Cities (jewel beacon + whisper-clean borderless label)
      const cityLimit = p.mode === 'arrival' ? 3 : 5;
      for (const item of p.topCities.slice(0, cityLimit)) {
        if (compareIdSet.has(item.city.id)) continue;
        const isAlreadyFocal =
          activeFocal &&
          Math.abs(activeFocal.lat - item.city.lat) < 0.08 &&
          Math.abs(activeFocal.lon - item.city.lon) < 0.08;
        const pt = projectBestVisible(item.city.lon, item.city.lat);
        if (!pt) continue;

        if (!isAlreadyFocal) {
          ctx.save();
          const glow = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, 8);
          glow.addColorStop(0, isParchment ? 'rgba(154,105,27,0.42)' : 'rgba(241,206,126,0.55)');
          glow.addColorStop(1, 'rgba(241,206,126,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isParchment ? '#9A691B' : '#F4E3B6';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          const tooClose = isNearLabeledBeacon(pt.x, pt.y, 22);
          if (!tooClose) {
            tryPlaceLabel(
              item.city.name,
              pt.x,
              pt.y,
              '500 13px "EB Garamond", Georgia, serif',
              textColor,
              11,
            );
          }
          reserveBeaconBox(pt.x, pt.y);
        }
      }

      // Birthplace subtle diamond
      if (p.birthplace) {
        const pt = projectBestVisible(p.birthplace.lon, p.birthplace.lat);
        if (pt) {
          const tooClose = isNearLabeledBeacon(pt.x, pt.y, 22);
          drawFourPointStar(
            ctx,
            pt.x,
            pt.y,
            5,
            1.8,
            isParchment ? '#7A541C' : '#E8DFC8',
          );
          if (!tooClose) {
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
        const pt = projectBestVisible(pin.lon, pin.lat);
        if (!pt) continue;
        const pinCol =
          pin.kind === 'lived'
            ? '#E8C57B'
            : pin.kind === 'visited'
              ? '#7FB2B8'
              : '#C98A95';
        ctx.save();
        ctx.fillStyle = pinCol;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        const tooClose = isNearLabeledBeacon(pt.x, pt.y, 22);
        if (!tooClose) {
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

      // Quiet inline borderless planetary line labels (STRICTLY max 1 per curve!)
      const usableW = Math.max(240, size.w - (p.mode === 'studio' ? p.rightInsetPx : 0));
      const drawnLineLabels = new Set<string>();
      const visibleLines = p.lines.filter(
        (l) =>
          l.id === p.inspectedLineId ||
          (p.visiblePlanets.has(l.planet) && p.visibleAngles.has(l.angle)),
      );
      // Prioritize focused line first
      visibleLines.sort((a, b) => {
        if (a.id === focusId) return -1;
        if (b.id === focusId) return 1;
        return 0;
      });
      const maxLineLabels = 12;

      for (const line of visibleLines) {
        if (drawnLineLabels.size >= maxLineLabels && line.id !== focusId) break;
        if (drawnLineLabels.has(line.id)) continue;

        let bestCand: { x: number; y: number; angleRad: number; score: number } | null = null;
        for (const wOff of wraps) {
          for (const seg of line.segments) {
            if (seg.length < 3) continue;
            const step = Math.max(1, Math.floor(seg.length / 8));
            for (let i = 1; i < seg.length - 1; i += step) {
              const [lon, lat] = seg[i];
              if (Math.abs(lat) > 68) continue;
              const pt = project2D(lon, lat, cam, wOff);
              if (
                pt.x < 48 ||
                pt.x > usableW - 48 ||
                pt.y < 86 ||
                pt.y > size.h - 86
              ) {
                continue;
              }
              const prev = project2D(seg[i - 1][0], seg[i - 1][1], cam, wOff);
              const next = project2D(seg[i + 1][0], seg[i + 1][1], cam, wOff);
              let ang = Math.atan2(next.y - prev.y, next.x - prev.x);
              if (ang > Math.PI * 0.5) ang -= Math.PI;
              if (ang < -Math.PI * 0.5) ang += Math.PI;
              const centerDist = Math.hypot(
                (pt.x - usableW * 0.5) / usableW,
                (pt.y - size.h * 0.5) / size.h,
              );
              const score = 1 - centerDist;
              if (!bestCand || score > bestCand.score) {
                bestCand = { x: pt.x, y: pt.y, angleRad: ang, score };
              }
            }
          }
        }

        if (!bestCand) continue;
        const labelText = `${PLANET_GLYPHS[line.planet]} ${line.planet} · ${line.angle}`;
        ctx.font = '600 11px "Hanken Grotesk", system-ui, sans-serif';
        const tw = ctx.measureText(labelText).width;
        const halfW = tw * 0.5 + 4;
        const halfH = 8;
        const cosA = Math.abs(Math.cos(bestCand.angleRad));
        const sinA = Math.abs(Math.sin(bestCand.angleRad));
        const extX = halfW * cosA + halfH * sinA;
        const extY = halfW * sinA + halfH * cosA;
        const box: ScreenBox = {
          x0: bestCand.x - extX,
          y0: bestCand.y - extY,
          x1: bestCand.x + extX,
          y1: bestCand.y + extY,
        };
        if (
          line.id !== focusId &&
          (placed.some((b) => boxesOverlap(b, box, 11)) ||
            beaconBoxes.some((b) => boxesOverlap(b, box, 4)))
        ) {
          continue;
        }
        placed.push(box);
        drawnLineLabels.add(line.id);

        const rawInk = getPlanetInk(line.planet, p.theme);
        const labelInk = isParchment ? rawInk : brightenHexTowardIvory(rawInk, 0.45);
        const lineHalo = isParchment
          ? 'rgba(247, 241, 229, 0.96)'
          : 'rgba(4, 8, 18, 0.94)';
        ctx.save();
        ctx.translate(bestCand.x, bestCand.y);
        ctx.rotate(bestCand.angleRad);
        ctx.globalAlpha = focusId && line.id !== focusId ? 0.24 : 0.96;
        drawBorderlessText(
          ctx,
          labelText,
          0,
          -7,
          labelInk,
          lineHalo,
          'center',
          'bottom',
          isParchment ? 2.4 : 2.6,
        );
        ctx.restore();
      }
    },
    [size.w, size.h, getMetrics, project2D, computedJourneyArcs, computedCompareSegments],
  );

  // Main render loop (runs smoothly during animations, idles cleanly when static)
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
    birthplace,
    selectedCity,
    compareCityA,
    compareCityB,
    showCompare,
    inspectedLineId,
    hoveredLineId,
    theme,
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

  // Hit-testing helper for cities & planetary lines
  const hitTestAt = useCallback(
    (px: number, py: number) => {
      const p = propsRef.current;
      const cam = camRef.current;
      const wraps = [-1, 0, 1];

      // 1. Check top cities + compare cities + selected city
      const candidateCities: CityLocation[] = [];
      for (const item of p.topCities.slice(0, 8)) candidateCities.push(item.city);
      if (p.selectedCity) candidateCities.push(p.selectedCity);
      if (p.showCompare && p.compareCityA) candidateCities.push(p.compareCityA);
      if (p.showCompare && p.compareCityB) candidateCities.push(p.compareCityB);

      let hitCity: { city: CityLocation; dist: number } | null = null;
      for (const city of candidateCities) {
        for (const wOff of wraps) {
          const pt = project2D(city.lon, city.lat, cam, wOff);
          const d = Math.hypot(px - pt.x, py - pt.y);
          if (d <= 12 && (!hitCity || d < hitCity.dist)) {
            hitCity = { city, dist: d };
          }
        }
      }
      if (hitCity) return { kind: 'city' as const, city: hitCity.city };

      // 2. Check visible planetary lines (point-to-segment distance <= 9px)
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

  // Wheel zoom in Studio mode ONLY (NEVER hijacks page scroll in Arrival mode!)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !active) return;

    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.mode === 'arrival') return; // Let page scroll naturally!
      e.preventDefault();
      animRef.current = null;
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const before = unproject2D(px, py, camRef.current);
      const factor = Math.exp(-e.deltaY * 0.0014);
      const nextZoom = clamp(camRef.current.zoom * factor, 0.9, 5.5);
      camRef.current = { ...camRef.current, zoom: nextZoom };
      if (before) {
        const after = unproject2D(px, py, camRef.current);
        if (after) {
          camRef.current = {
            ...camRef.current,
            centerLon: wrapLon(camRef.current.centerLon + (before.lon - after.lon)),
            centerLat: clamp(camRef.current.centerLat + (before.lat - after.lat), -65, 65),
          };
        }
      }
      drawScene(performance.now());
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [active, unproject2D, drawScene]);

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

      const { worldW, worldH } = getMetrics(camRef.current);
      camRef.current = {
        ...camRef.current,
        centerLon: wrapLon(camRef.current.centerLon - (dx / worldW) * 360),
        centerLat: clamp(camRef.current.centerLat + (dy / worldH) * 180, -68, 68),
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
        subtitle: hit.city.country,
        hint: 'Click to open dossier',
        accent: theme === 'parchment' ? '#9A691B' : '#E8C57B',
      });
    } else if (hit?.kind === 'line') {
      setHoveredLineId(hit.line.id);
      const interp = getLineInterpretation(hit.line.planet, hit.line.angle);
      setHoverCard({
        x: px,
        y: py,
        title: `${PLANET_GLYPHS[hit.line.planet]} ${hit.line.planet} · ${hit.line.angle}`,
        subtitle: interp.theme,
        hint: 'Click to read',
        accent: getPlanetInk(hit.line.planet, theme),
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

  const isParchment = theme === 'parchment';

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
            background: isParchment
              ? 'rgba(248, 242, 232, 0.94)'
              : 'rgba(8, 13, 26, 0.88)',
            border: isParchment
              ? '1px solid rgba(138, 107, 65, 0.28)'
              : '1px solid rgba(218, 184, 116, 0.24)',
            boxShadow: isParchment
              ? '0 10px 28px rgba(45, 32, 16, 0.12)'
              : '0 12px 32px rgba(0, 0, 0, 0.45)',
            color: isParchment ? '#221A12' : '#F3EEE3',
            maxWidth: 230,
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
              opacity: 0.78,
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
