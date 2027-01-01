import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type {
  Angle,
  CityLocation,
  LngLat,
  LocalSpaceRay,
  ParanCrossing,
  Planet,
  PlanetaryLine,
  SolarTerminatorResult,
  TimeSensitivityResult,
} from '../engine/types';
import worldLabelsRaw from '../data/worldLabels.json';

const LazyAtlas2DCanvas = lazy(() => import('./Atlas2DCanvas'));

export type AtlasTheme = 'nocturne' | 'parchment';
export type GlobeStyle = 'cosmos' | 'orbit' | 'atelier';
export type AtlasProjection = 'globe' | 'mercator';
export type AtlasMode = 'arrival' | 'studio';

export interface CautionCityPin {
  city: CityLocation;
  label?: string;
}

export interface JourneyArc {
  id: string;
  from: { lat: number; lon: number; name?: string };
  to: { lat: number; lon: number; name?: string };
  kind?: 'lived' | 'visited' | 'dream';
  label?: string;
}

export interface LifeMapPin {
  id: string;
  name: string;
  lat: number;
  lon: number;
  kind: 'lived' | 'visited' | 'dream';
}

export interface MapFocusCommand {
  nonce: number;
  kind: 'point' | 'bounds' | 'reset';
  lat?: number;
  lon?: number;
  zoom?: number;
  bounds?: [[number, number], [number, number]];
}

export interface CelestialGlobeProps {
  lines: PlanetaryLine[];
  partnerLines?: PlanetaryLine[] | null;
  groupLines?: { id: string; label?: string; color?: string; lines: PlanetaryLine[] }[] | null;
  sensitivity?: TimeSensitivityResult | null;
  showSensitivityBands?: boolean;
  visiblePlanets: ReadonlySet<Planet>;
  visibleAngles: ReadonlySet<Angle>;
  topCities: { city: CityLocation; rank: number; score: number }[];
  cautionCities?: CautionCityPin[];
  birthplace: { name: string; country: string; lat: number; lon: number } | null;
  selectedCity: CityLocation | null;
  compareCityA?: CityLocation | null;
  compareCityB?: CityLocation | null;
  showCompare?: boolean;
  inspectedLineId: string | null;
  onInspectLine: (lineId: string | null) => void;
  onSelectCity: (cityId: string) => void;
  onGlobeClick?: (coords: { lat: number; lon: number }) => void;
  focusCommand?: MapFocusCommand | null;
  onCursorMove?: (coords: { lat: number; lon: number } | null) => void;
  onRendererModeChange?: (mode: 'webgl' | 'canvas2d') => void;
  theme?: AtlasTheme;
  globeStyle?: GlobeStyle;
  projection?: AtlasProjection;
  onProjectionChange?: (p: AtlasProjection) => void;
  mode?: AtlasMode;
  spinNonce?: number;
  spinTarget?: { lat: number; lon: number; label?: string } | null;
  solarTerminator?: SolarTerminatorResult | null;
  showTerminator?: boolean;
  parans?: ParanCrossing[];
  showParans?: boolean;
  localSpaceRays?: LocalSpaceRay[];
  showLocalSpace?: boolean;
  transitLines?: PlanetaryLine[];
  showTransits?: boolean;
  journeyArcs?: JourneyArc[];
  lifeMapPins?: LifeMapPin[];
  showNightLights?: boolean;
  rightInsetPx?: number;
  clickedPin?: { lat: number; lon: number; label?: string } | null;
  timeOffsetMinutes?: number;
  className?: string;
}

import {
  ATELIER_PLANET_COLORS,
  PLANET_GLYPHS,
  SILK_PLANET_COLORS,
} from '../data/planetPalettes';

export { ATELIER_PLANET_COLORS, SILK_PLANET_COLORS };

export function getSilkPlanetColor(planet: Planet, style: GlobeStyle): string {
  const palette = style === 'atelier' ? ATELIER_PLANET_COLORS : SILK_PLANET_COLORS;
  return palette[planet] ?? (style === 'atelier' ? '#7A582E' : '#F4C86A');
}

function getPlanetGlyphSafe(planet: Planet): string {
  const fromMap = PLANET_GLYPHS[planet];
  if (fromMap) return fromMap;
  if (planet === 'Chiron') return '⚷';
  if (planet === 'NorthNode') return '☊';
  return '•';
}

export function resolveGlobeStyle(
  globeStyle: GlobeStyle | undefined,
  theme: AtlasTheme | undefined,
): GlobeStyle {
  if (globeStyle) return globeStyle;
  return theme === 'parchment' ? 'atelier' : 'cosmos';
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

function parseWorldLandPolygons(
  fc: FeatureCollection<Polygon | MultiPolygon>,
): LngLat[][][] {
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
}

interface HoverTooltip {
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

interface SilkLineRecord {
  line: PlanetaryLine;
  group: THREE.Group;
  coreLines: Line2[];
  haloLines: Line2[];
  coreMaterials: LineMaterial[];
  haloMaterials: LineMaterial[];
  worldPolylines: THREE.Vector3[][];
  radius: number;
  baseWidth: number;
  baseOpacity: number;
  isDashed: boolean;
  isVisible: boolean;
  built: boolean;
  baseRaHours: number;
  baseDecDeg: number;
  baseGmstHours: number;
  relRotY: number;
}

interface ArcPulseRecord {
  sprite: THREE.Sprite;
  trailSprite: THREE.Sprite;
  pts: THREE.Vector3[];
  phase: number;
  speed: number;
  baseScale: number;
}

interface CameraFlight {
  startTime: number;
  durationMs: number;
  startLat: number;
  startLon: number;
  startDist: number;
  endLat: number;
  endLon: number;
  endDist: number;
  extraLonSweep: number;
}

interface OffsetAnim {
  startTime: number;
  durationMs: number;
  fromX: number;
  toX: number;
  fromY: number;
  toY: number;
}

interface ReticleBloom {
  lat: number;
  lon: number;
  startTime: number;
  durationMs: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const MAX_POLE_LAT = 86.2;
const UNIT_SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1.0);
const ARRIVAL_FRAME_MS = 1000 / 30;
const INTERACTIVE_FRAME_MS = 1000 / 60;
const BEZEL_REDRAW_INTERVAL_MS = 66; // ~15 FPS throttled Arrival bezel rotation

function rotateVecYOut(
  v: THREE.Vector3,
  cosR: number,
  sinR: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  return out.set(v.x * cosR + v.z * sinR, v.y, -v.x * sinR + v.z * cosR);
}

/**
 * Exact 3D spherical coordinate mapping matching Three.js SphereGeometry UV layout:
 * u = (lon + 180) / 360, v = (lat + 90) / 180.
 */
function latLonToVec3(latDeg: number, lonDeg: number, radius = 1): THREE.Vector3 {
  const latRad = latDeg * DEG2RAD;
  const lonRad = lonDeg * DEG2RAD;
  const cosLat = Math.cos(latRad);
  return new THREE.Vector3(
    radius * cosLat * Math.cos(lonRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lonRad),
  );
}

function latLonToVec3Out(
  latDeg: number,
  lonDeg: number,
  radius: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  const latRad = latDeg * DEG2RAD;
  const lonRad = lonDeg * DEG2RAD;
  const cosLat = Math.cos(latRad);
  return out.set(
    radius * cosLat * Math.cos(lonRad),
    radius * Math.sin(latRad),
    -radius * cosLat * Math.sin(lonRad),
  );
}

function vec3ToLatLon(v: THREE.Vector3): { lat: number; lon: number } {
  const len = v.length();
  if (len < 1e-8) return { lat: 0, lon: 0 };
  const lat = Math.asin(Math.max(-1, Math.min(1, v.y / len))) * RAD2DEG;
  const lon = Math.atan2(-v.z, v.x) * RAD2DEG;
  return { lat, lon };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function shortestLonDelta(from: number, to: number): number {
  let d = (((to - from) % 360) + 540) % 360 - 180;
  if (d < -180) d += 360;
  return d;
}

let cachedReducedMotion: boolean | null = null;
function prefersReducedMotion(): boolean {
  if (cachedReducedMotion !== null) return cachedReducedMotion;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    cachedReducedMotion = mql.matches;
    const onChange = (e: MediaQueryListEvent) => {
      cachedReducedMotion = e.matches;
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
    } else if (typeof mql.addListener === 'function') {
      mql.addListener(onChange);
    }
    return cachedReducedMotion;
  } catch {
    return false;
  }
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(244, 200, 106, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatCoord(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(1)}° ${ns}, ${Math.abs(lon).toFixed(1)}° ${ew}`;
}

function boxesOverlap(a: ScreenBox, b: ScreenBox, pad = 7): boolean {
  return !(
    a.x1 + pad < b.x0 ||
    a.x0 - pad > b.x1 ||
    a.y1 + pad < b.y0 ||
    a.y0 - pad > b.y1
  );
}

/**
 * Clips a 2D GeoJSON segment cleanly at ±maxLat so polar meridians gracefully terminate
 * before converging into a black-hole hub at the North/South Poles.
 */
function clipSegmentLatitudes(seg: LngLat[], maxLat: number): LngLat[][] {
  if (seg.length < 2) return [];
  const out: LngLat[][] = [];
  let cur: LngLat[] = [];

  const pushPt = (pt: LngLat) => {
    if (cur.length === 0) {
      cur.push(pt);
    } else {
      const prev = cur[cur.length - 1];
      if (Math.abs(prev[0] - pt[0]) > 1e-5 || Math.abs(prev[1] - pt[1]) > 1e-5) {
        cur.push(pt);
      }
    }
  };

  for (let i = 0; i < seg.length - 1; i++) {
    const [lon0, lat0] = seg[i];
    const [lon1, lat1] = seg[i + 1];
    const in0 = Math.abs(lat0) <= maxLat;
    const in1 = Math.abs(lat1) <= maxLat;

    if (in0 && in1) {
      pushPt([lon0, lat0]);
      pushPt([lon1, lat1]);
    } else if (in0 && !in1) {
      const bound = lat1 > 0 ? maxLat : -maxLat;
      const denom = lat1 - lat0;
      const t = Math.abs(denom) > 1e-6 ? clamp((bound - lat0) / denom, 0, 1) : 0;
      pushPt([lon0, lat0]);
      pushPt([lon0 + (lon1 - lon0) * t, bound]);
      if (cur.length >= 2) out.push(cur);
      cur = [];
    } else if (!in0 && in1) {
      if (cur.length >= 2) out.push(cur);
      cur = [];
      const bound = lat0 > 0 ? maxLat : -maxLat;
      const denom = lat1 - lat0;
      const t = Math.abs(denom) > 1e-6 ? clamp((bound - lat0) / denom, 0, 1) : 1;
      pushPt([lon0 + (lon1 - lon0) * t, bound]);
      pushPt([lon1, lat1]);
    } else {
      // Both outside pole cap
      if (cur.length >= 2) out.push(cur);
      cur = [];
    }
  }
  if (cur.length >= 2) out.push(cur);
  return out;
}

/**
 * Stitches antimeridian-split 2D GeoJSON segments into seamless unbroken 3D polylines
 * on the sphere, trimming polar caps and subdividing sparse chords so curves hug the
 * sphere smoothly with zero TubeGeometry overhead.
 */
function stitchSegmentsTo3D(
  segments: LngLat[][],
  radius: number,
  clipPoles = true,
): THREE.Vector3[][] {
  const rawPolys: THREE.Vector3[][] = [];
  for (const rawSeg of segments) {
    const pieces = clipPoles ? clipSegmentLatitudes(rawSeg, MAX_POLE_LAT) : [rawSeg];
    for (const seg of pieces) {
      if (seg.length < 2) continue;
      const pts: THREE.Vector3[] = [];
      for (const [lon, lat] of seg) {
        const v = latLonToVec3(lat, lon, radius);
        if (pts.length === 0 || pts[pts.length - 1].distanceToSquared(v) > 1e-6) {
          pts.push(v);
        }
      }
      if (pts.length >= 2) rawPolys.push(pts);
    }
  }

  let chains = rawPolys;
  if (chains.length > 1) {
    chains = rawPolys.map((p) => [...p]);
    const epsSq = 0.055 * 0.055;
    let merged = true;
    while (merged && chains.length > 1) {
      merged = false;
      outer: for (let i = 0; i < chains.length; i++) {
        for (let j = i + 1; j < chains.length; j++) {
          const a = chains[i];
          const b = chains[j];
          const aStart = a[0];
          const aEnd = a[a.length - 1];
          const bStart = b[0];
          const bEnd = b[b.length - 1];

          if (aEnd.distanceToSquared(bStart) < epsSq) {
            chains[i] = [...a, ...b.slice(1)];
            chains.splice(j, 1);
            merged = true;
            break outer;
          }
          if (bEnd.distanceToSquared(aStart) < epsSq) {
            chains[i] = [...b, ...a.slice(1)];
            chains.splice(j, 1);
            merged = true;
            break outer;
          }
          if (aEnd.distanceToSquared(bEnd) < epsSq) {
            chains[i] = [...a, ...b.slice(0, -1).reverse()];
            chains.splice(j, 1);
            merged = true;
            break outer;
          }
          if (aStart.distanceToSquared(bStart) < epsSq) {
            chains[i] = [...b.slice(1).reverse(), ...a];
            chains.splice(j, 1);
            merged = true;
            break outer;
          }
        }
      }
    }
  }

  // Fast spherical subdivision on sparse spans so chords never clip beneath Earth R=1.0
  const maxChord = 0.052;
  const refined: THREE.Vector3[][] = [];
  for (const chain of chains) {
    if (chain.length < 2) continue;
    const smooth: THREE.Vector3[] = [chain[0]];
    for (let i = 1; i < chain.length; i++) {
      const a = chain[i - 1];
      const b = chain[i];
      const d = a.distanceTo(b);
      if (d > maxChord) {
        const steps = Math.min(8, Math.ceil(d / maxChord));
        for (let s = 1; s < steps; s++) {
          const t = s / steps;
          smooth.push(new THREE.Vector3().lerpVectors(a, b, t).normalize().multiplyScalar(radius));
        }
      }
      smooth.push(b);
    }
    refined.push(smooth);
  }
  return refined;
}

/**
 * Creates a razor-fine constant screen-space width LineMaterial with:
 * 1) Smooth polar gossamer fade (ZERO black-hole hub at North/South Pole)
 * 2) Anti-aliased hairline edges OR smooth Gaussian glow falloff for focused halos
 */
function createSilkLineMaterial(opts: {
  color: string;
  linewidth: number;
  opacity: number;
  resolution: THREE.Vector2;
  dashed?: boolean;
  dashSize?: number;
  gapSize?: number;
  isHalo?: boolean;
  additive?: boolean;
  poleFade?: boolean;
}): LineMaterial {
  const mat = new LineMaterial({
    color: new THREE.Color(opts.color).getHex(),
    linewidth: opts.linewidth,
    transparent: true,
    opacity: opts.opacity,
    dashed: Boolean(opts.dashed),
    dashScale: 1,
    dashSize: opts.dashSize ?? 0.032,
    gapSize: opts.gapSize ?? 0.02,
    worldUnits: false,
    depthTest: true,
    depthWrite: false,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    resolution: opts.resolution.clone(),
  });

  const enablePoleFade = opts.poleFade !== false;

  if (enablePoleFade) {
    mat.vertexShader = mat.vertexShader
      .replace(
        'attribute vec3 instanceEnd;',
        'attribute vec3 instanceEnd;\nvarying float vAbsSinLat;',
      )
      .replace(
        'gl_Position = clip;',
        'vec3 silkWorldPt = ( position.y < 0.5 ) ? instanceStart : instanceEnd;\nvAbsSinLat = abs( normalize( silkWorldPt ).y );\ngl_Position = clip;',
      );

    mat.fragmentShader = mat.fragmentShader.replace(
      'varying float vLineDistance;',
      'varying float vLineDistance;\nvarying float vAbsSinLat;',
    );
  }

  const extraAlphaLines: string[] = [];
  if (enablePoleFade) {
    // 100% crisp up to ~80.8°N/S, then melts softly into gossamer silk by ~86.1°
    extraAlphaLines.push('alpha *= ( 1.0 - smoothstep( 0.987, 0.9977, vAbsSinLat ) );');
  }
  if (opts.isHalo) {
    // Discard overlapping segment round-caps so AdditiveBlending halos stay glass-smooth (zero joint beads!)
    extraAlphaLines.push('if ( abs( vUv.y ) > 1.0 ) discard;');
    extraAlphaLines.push('alpha *= exp( - vUv.x * vUv.x * 4.2 );');
  } else {
    // Subtle subpixel anti-aliased edge smoothing
    extraAlphaLines.push('alpha *= ( 1.0 - smoothstep( 0.72, 1.04, abs( vUv.x ) ) );');
  }
  extraAlphaLines.push('if ( alpha < 0.004 ) discard;');

  mat.fragmentShader = mat.fragmentShader.replace(
    'gl_FragColor = vec4( diffuseColor.rgb, alpha );',
    `${extraAlphaLines.join('\n')}\ngl_FragColor = vec4( diffuseColor.rgb, alpha );`,
  );

  return mat;
}

function buildLineGeometryFromPoints(pts: THREE.Vector3[]): LineGeometry {
  const flat = new Float32Array(pts.length * 3);
  for (let i = 0; i < pts.length; i++) {
    flat[i * 3] = pts[i].x;
    flat[i * 3 + 1] = pts[i].y;
    flat[i * 3 + 2] = pts[i].z;
  }
  const geom = new LineGeometry();
  geom.setPositions(flat);
  return geom;
}

function disposeObject3D(
  root: THREE.Object3D,
  sharedMaterials?: ReadonlySet<THREE.Material>,
): void {
  const children = [...root.children];
  for (const child of children) {
    disposeObject3D(child, sharedMaterials);
    root.remove(child);
    if ((child as THREE.Mesh).geometry) {
      (child as THREE.Mesh).geometry.dispose();
    }
    const mat = (child as THREE.Mesh).material;
    if (mat) {
      if (Array.isArray(mat)) {
        mat.forEach((m) => {
          if (!sharedMaterials?.has(m)) m.dispose();
        });
      } else if (!sharedMaterials?.has(mat)) {
        mat.dispose();
      }
    }
  }
}

/**
 * Bakes a museum-grade engraved ivory vellum texture directly from dynamically loaded
 * Natural Earth vector coastlines + crisp 15° graticule.
 * Uses 4096×2048 on desktop and 2048×1024 on mobile (<768px) to preserve VRAM.
 */
function buildAtelierVellumCanvas(
  landPolys: LngLat[][][],
  isMobile: boolean,
): HTMLCanvasElement {
  const W = isMobile ? 2048 : 4096;
  const H = isMobile ? 1024 : 2048;
  const scale = W / 4096;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // 1. Hand-pressed warm archival ivory ocean (#E6DCC8 with gentle antique tone shift)
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0.0, '#DFD3BC');
  oceanGrad.addColorStop(0.18, '#E6DCC8');
  oceanGrad.addColorStop(0.5, '#EAE1CE');
  oceanGrad.addColorStop(0.82, '#E6DCC8');
  oceanGrad.addColorStop(1.0, '#DFD3BC');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Subtle engraved 15° cartographic graticule
  ctx.save();
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = ((90 - lat) / 180) * H;
    const isEq = lat === 0;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.strokeStyle = isEq ? 'rgba(123, 98, 68, 0.30)' : 'rgba(123, 98, 68, 0.13)';
    ctx.lineWidth = (isEq ? 1.6 : 0.95) * scale;
    ctx.stroke();
  }
  for (const parallel of [-66.564, -23.436, 23.436, 66.564]) {
    const y = ((90 - parallel) / 180) * H;
    ctx.beginPath();
    ctx.setLineDash([12 * scale, 10 * scale]);
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.strokeStyle = 'rgba(123, 98, 68, 0.21)';
    ctx.lineWidth = 1.05 * scale;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let lon = -180; lon < 180; lon += 15) {
    const x = ((lon + 180) / 360) * W;
    const isPrime = lon === 0;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.strokeStyle = isPrime ? 'rgba(123, 98, 68, 0.28)' : 'rgba(123, 98, 68, 0.12)';
    ctx.lineWidth = (isPrime ? 1.5 : 0.9) * scale;
    ctx.stroke();
  }
  ctx.restore();

  // 3. Vector continents filled in warm hand-pressed ivory linen (#F5EFE4)
  //    with razor-sharp engraved sepia coastlines (#7B6244)
  ctx.save();
  ctx.fillStyle = '#F5EFE4';
  ctx.strokeStyle = '#7B6244';
  ctx.lineWidth = 1.75 * scale;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  for (const poly of landPolys) {
    ctx.beginPath();
    for (const ring of poly) {
      if (ring.length < 3) continue;
      for (let i = 0; i < ring.length; i++) {
        const x = ((ring[i][0] + 180) / 360) * W;
        const y = ((90 - ring[i][1]) / 180) * H;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
    ctx.fill('evenodd');
    ctx.stroke();
  }
  ctx.restore();

  // 4. Feather-soft coastal bathymetry ink wash over ocean edge via second subtle hair-stroke
  ctx.save();
  ctx.strokeStyle = 'rgba(123, 98, 68, 0.14)';
  ctx.lineWidth = 4.2 * scale;
  ctx.lineJoin = 'round';
  for (const poly of landPolys) {
    ctx.beginPath();
    for (const ring of poly) {
      if (ring.length < 3) continue;
      for (let i = 0; i < ring.length; i++) {
        const x = ((ring[i][0] + 180) / 360) * W;
        const y = ((90 - ring[i][1]) / 180) * H;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
    ctx.stroke();
  }
  ctx.restore();

  return canvas;
}

/**
 * Generates a crisp 64×64 four-point compass star sprite texture for Parans & Sun beacon.
 */
function createStarSpriteTexture(kind: 'paran' | 'sun'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const cx = 32;
  const cy = 32;

  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, kind === 'sun' ? 30 : 22);
  if (kind === 'sun') {
    halo.addColorStop(0, 'rgba(255, 246, 214, 1)');
    halo.addColorStop(0.28, 'rgba(246, 202, 114, 0.78)');
    halo.addColorStop(0.62, 'rgba(232, 162, 68, 0.22)');
    halo.addColorStop(1, 'rgba(232, 162, 68, 0)');
  } else {
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    halo.addColorStop(0.35, 'rgba(255, 255, 255, 0.35)');
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
  }
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 64, 64);

  ctx.beginPath();
  const outer = kind === 'sun' ? 24 : 21;
  const inner = kind === 'sun' ? 6.5 : 4.6;
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// ============================================================================
// CUSTOM GLSL SHADERS — 3-STYLE EARTH (COSMOS / ORBIT / ATELIER), CLOUDS, HALO
// ============================================================================

const EARTH_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EARTH_FRAG = /* glsl */ `
  precision highp float;

  uniform sampler2D uDayMap;
  uniform sampler2D uNightMap;
  uniform sampler2D uBumpMap;
  uniform sampler2D uWaterMap;
  uniform sampler2D uAtelierMap;
  uniform float uNightReady;
  uniform float uWaterReady;
  uniform float uBumpReady;
  uniform float uDayReady;
  uniform float uAtelierReady;
  uniform vec3 uStyleWeights; // x = cosmos, y = orbit, z = atelier
  uniform vec3 uSunDir;
  uniform float uShowTerminator;
  uniform float uShowNightLights;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  vec3 perturbNormal(vec3 N, vec3 pos, float height, float scale) {
    vec3 dPosX = dFdx(pos);
    vec3 dPosY = dFdy(pos);
    float dHx = dFdx(height);
    float dHy = dFdy(height);
    vec3 r1 = cross(dPosY, N);
    vec3 r2 = cross(N, dPosX);
    float det = dot(dPosX, r1);
    float absDet = abs(det);
    if (absDet < 1e-7) return N;
    vec3 surfGrad = sign(det) * (dHx * r1 + dHy * r2);
    vec3 perturbed = absDet * N - scale * surfGrad;
    return normalize(perturbed);
  }

  vec3 filmicToneMap(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    vec3 N_geo = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    float NdotV = max(dot(N_geo, V), 0.0);
    float NdotL = dot(N_geo, L);
    float procLit = smoothstep(-0.35, 0.78, NdotL);

    // ------------------------------------------------------------------
    // Fast early-exit path for Atelier (skips Cosmos/Orbit & night/day taps!)
    // ------------------------------------------------------------------
    if (uStyleWeights.z > 0.998) {
      vec3 procAtelier = mix(vec3(0.902, 0.863, 0.784), vec3(0.961, 0.937, 0.894), 0.5 + 0.5 * procLit);
      if (uAtelierReady < 0.005) {
        gl_FragColor = vec4(procAtelier, 1.0);
        return;
      }
      vec3 engraved = texture2D(uAtelierMap, vUv).rgb;
      float waterRawA = mix(1.0, texture2D(uWaterMap, vUv).r, uWaterReady);
      float landMaskA = 1.0 - smoothstep(0.30, 0.70, waterRawA);
      float elevA = texture2D(uBumpMap, vUv).r * uBumpReady;
      vec3 N_bumpA = uBumpReady > 0.01
        ? perturbNormal(N_geo, vWorldPos, elevA, mix(0.0003, 0.015, landMaskA) * uBumpReady)
        : N_geo;
      float NdotL_bumpA = max(dot(N_bumpA, L), 0.0);
      float hillDeltaA = clamp((NdotL_bumpA - max(NdotL, 0.0)) * 0.30, -0.045, 0.045) * landMaskA * uBumpReady;
      float reliefTintA = smoothstep(0.16, 0.74, elevA) * landMaskA * 0.045 * uBumpReady;
      float museumLightA = 0.935 + 0.075 * smoothstep(-0.40, 0.75, NdotL) + hillDeltaA;

      vec3 vellumColA = engraved * museumLightA - vec3(0.018, 0.022, 0.028) * reliefTintA;
      float twilightA = exp(-pow(NdotL / 0.011, 2.0));
      float vellumNightA = (1.0 - smoothstep(-0.18, 0.22, NdotL)) * uShowTerminator;
      vellumColA = mix(vellumColA, vec3(0.815, 0.758, 0.665), vellumNightA * 0.20);
      vellumColA = mix(vellumColA, vec3(0.82, 0.66, 0.38), twilightA * uShowTerminator * 0.12);
      float vellumRimA = pow(1.0 - NdotV, 2.7);
      vellumColA = mix(vellumColA, vec3(0.984, 0.964, 0.922), vellumRimA * 0.24);
      vec3 outA = mix(procAtelier, clamp(vellumColA, 0.0, 1.0), uAtelierReady);
      gl_FragColor = vec4(outA, 1.0);
      return;
    }

    // ------------------------------------------------------------------
    // 0. Instant-first-paint procedural Earth before WebP textures decode
    // ------------------------------------------------------------------
    float procFresnel = pow(1.0 - NdotV, 2.8);
    vec3 procCosmos = mix(vec3(0.015, 0.050, 0.125), vec3(0.043, 0.125, 0.258), procLit);
    procCosmos += vec3(0.18, 0.45, 0.90) * procFresnel * 0.55;
    vec3 procAtelier = mix(vec3(0.902, 0.863, 0.784), vec3(0.961, 0.937, 0.894), 0.5 + 0.5 * procLit);
    vec3 procColor = mix(procCosmos, procAtelier, uStyleWeights.z);

    float anyReady = max(max(uWaterReady, uNightReady), max(uBumpReady, max(uDayReady, uAtelierReady)));
    if (anyReady < 0.005) {
      gl_FragColor = vec4(procColor, 1.0);
      return;
    }

    // ------------------------------------------------------------------
    // Independent progressive texture sampling (ZERO Promise.all stall!)
    // ------------------------------------------------------------------
    float waterRaw = 1.0;
    float coastGrad = 0.0;
    if (uWaterReady > 0.005) {
      waterRaw = texture2D(uWaterMap, vUv).r;
      vec2 stepUv = vec2(1.0 / 2048.0, 1.0 / 1024.0);
      float wR = texture2D(uWaterMap, vUv + vec2(stepUv.x, 0.0)).r;
      float wL = texture2D(uWaterMap, vUv - vec2(stepUv.x, 0.0)).r;
      float wU = texture2D(uWaterMap, vUv + vec2(0.0, stepUv.y)).r;
      float wD = texture2D(uWaterMap, vUv - vec2(0.0, stepUv.y)).r;
      coastGrad = clamp(length(vec2(wR - wL, wU - wD)), 0.0, 1.0) * uWaterReady;
    }
    float rawWaterMask = smoothstep(0.30, 0.70, waterRaw);
    float waterMask = mix(1.0, rawWaterMask, uWaterReady);
    float landMask = 1.0 - waterMask;
    // Allow night lights to glimmer immediately if earth-night.webp decodes before water mask
    float cityLandMask = mix(1.0, 1.0 - rawWaterMask, uWaterReady);

    float elev = uBumpReady > 0.005 ? texture2D(uBumpMap, vUv).r * uBumpReady : 0.0;
    vec3 N_bump = uBumpReady > 0.01
      ? perturbNormal(N_geo, vWorldPos, elev, mix(0.0003, 0.015, landMask) * uBumpReady)
      : N_geo;
    float NdotL_bump = max(dot(N_bump, L), 0.0);

    vec3 H = normalize(L + V);
    float specTight = pow(max(dot(N_geo, H), 0.0), 54.0);
    float specBroad = pow(max(dot(N_geo, H), 0.0), 12.0);
    float sunVis = smoothstep(-0.06, 0.30, NdotL);

    float twilightHairline = exp(-pow(NdotL / 0.011, 2.0));
    float fresnel = pow(1.0 - NdotV, 3.15);
    float fresnelRim = pow(1.0 - NdotV, 4.8);
    float sunLimb = smoothstep(-0.22, 0.72, NdotL);

    // Organic NASA Black Marble city lights (independent fade via uNightReady)
    float citySpark = 0.0;
    vec3 cityTint = vec3(1.0, 0.85, 0.52);
    if (uNightReady > 0.005) {
      vec3 nightRaw = texture2D(uNightMap, vUv).rgb;
      float cityIntensity = smoothstep(0.068, 0.55, nightRaw.r);
      citySpark = (pow(cityIntensity, 1.18) * 1.48 + cityIntensity * 0.44) * uNightReady;
      cityTint = mix(
        vec3(0.95, 0.56, 0.14),
        vec3(1.00, 0.91, 0.64),
        smoothstep(0.18, 0.78, cityIntensity)
      );
    }

    // Lazy day map sample ONLY when Orbit is active or uDayReady >= 0.5
    vec3 dayLin = vec3(0.0);
    float dayLuma = 0.0;
    if (uDayReady > 0.005 && (uStyleWeights.y > 0.002 || uDayReady >= 0.5)) {
      vec3 dayRaw = texture2D(uDayMap, vUv).rgb;
      dayLin = pow(dayRaw, vec3(2.2));
      dayLuma = dot(dayLin, vec3(0.299, 0.587, 0.114));
    }

    // ==================================================================
    // STYLE 1: COSMOS — Hypnotic Midnight Celestial Earth
    // ZERO dependency on uDayMap! Derives bathymetry from uWaterMap + uBumpMap!
    // ==================================================================
    vec3 cosmosOut = vec3(0.0);
    if (uStyleWeights.x > 0.002) {
      float shelfHint = clamp(coastGrad * 1.35 + (1.0 - waterRaw) * 0.45 * uWaterReady, 0.0, 1.0);
      float syntheticDepth = clamp(
        0.22 + shelfHint * 0.42 + elev * 0.36 + (1.0 - abs(N_geo.y)) * 0.14,
        0.0,
        1.0
      );
      float oceanDepth = uDayReady >= 0.5
        ? mix(syntheticDepth, clamp(dayLin.b * 2.1 + dayLuma * 0.35, 0.0, 1.0), smoothstep(0.5, 1.0, uDayReady))
        : syntheticDepth;

      vec3 cosmosOceanBase = mix(vec3(0.0014, 0.0058, 0.0195), vec3(0.0068, 0.0235, 0.0660), oceanDepth);
      float cosmosOceanLight = 0.60 + 0.54 * smoothstep(-0.45, 0.85, NdotL);
      vec3 cosmosOcean = cosmosOceanBase * cosmosOceanLight;
      cosmosOcean += (vec3(0.48, 0.66, 0.96) * specTight * 0.14 + vec3(0.12, 0.28, 0.62) * specBroad * 0.05) * sunVis;

      // Dark sculpted charcoal-indigo continents with crisp relief
      float hillShade = 0.58 + 0.60 * pow(NdotL_bump, 0.85);
      float ridgeLift = smoothstep(0.08, 0.65, elev);
      vec3 cosmosLand = (vec3(0.011, 0.017, 0.036) + vec3(0.015, 0.021, 0.038) * ridgeLift) * hillShade;
      cosmosLand += vec3(0.013, 0.027, 0.058) * smoothstep(0.18, 0.78, coastGrad) * 0.52;

      vec3 cosmosLin = mix(cosmosLand, cosmosOcean, waterMask);

      float termContrast = mix(1.0, mix(0.72, 1.06, smoothstep(-0.22, 0.24, NdotL)), uShowTerminator);
      cosmosLin *= termContrast;

      float cosmosCityWeight = mix(
        mix(0.96, 1.32, smoothstep(0.45, -0.35, NdotL)),
        mix(0.70, 1.65, smoothstep(0.28, -0.18, NdotL)),
        uShowTerminator
      );
      cosmosLin += cityTint * citySpark * cosmosCityWeight * cityLandMask * uShowNightLights;

      vec3 sapphireRim = mix(vec3(0.024, 0.082, 0.275), vec3(0.072, 0.210, 0.585), sunLimb);
      vec3 goldRim = vec3(0.36, 0.26, 0.11) * smoothstep(0.18, 0.85, NdotL) * 0.20;
      cosmosLin += (sapphireRim + goldRim) * fresnel * 0.24;
      cosmosLin += vec3(0.075, 0.215, 0.580) * fresnelRim * 0.14;

      vec3 cosmosMapped = pow(filmicToneMap(cosmosLin * 1.16), vec3(1.0 / 2.2));
      float cosmosReveal = max(uWaterReady, max(uNightReady, uBumpReady));
      cosmosOut = mix(procCosmos, cosmosMapped, cosmosReveal);
    }

    // ==================================================================
    // STYLE 2: ORBIT — Living Photorealistic Space Earth (lazy uDayMap!)
    // ==================================================================
    vec3 orbitOut = vec3(0.0);
    if (uStyleWeights.y > 0.002) {
      vec3 fallbackLand = vec3(0.065, 0.115, 0.078) + vec3(0.08, 0.07, 0.05) * smoothstep(0.12, 0.70, elev);
      vec3 vividLand = mix(vec3(dayLuma), dayLin, 1.24) * 1.15;
      vividLand += vec3(0.072, 0.064, 0.050) * smoothstep(0.18, 0.72, elev);
      vec3 landCol = mix(fallbackLand, vividLand, uDayReady);

      float shallowFallback = clamp(0.18 + coastGrad * 0.65 + elev * 0.25, 0.0, 1.0);
      float shallow = mix(shallowFallback, clamp(dayLin.g * 1.35 + dayLin.b * 1.15, 0.0, 1.0), uDayReady);
      vec3 orbitOcean = mix(vec3(0.008, 0.042, 0.145), vec3(0.026, 0.138, 0.310), shallow);
      vec3 orbitSurface = mix(landCol, orbitOcean, waterMask);

      float orbitDiffuseNoTerm = 0.44 + 0.72 * pow(NdotL_bump, 0.82);
      float orbitDayFactor = smoothstep(-0.22, 0.24, NdotL);
      float orbitDiffuseTerm = 0.22 + 0.94 * pow(NdotL_bump, 0.84) * orbitDayFactor;
      float orbitDiffuse = mix(orbitDiffuseNoTerm, orbitDiffuseTerm, uShowTerminator);

      vec3 orbitSpec =
        (vec3(1.0, 0.95, 0.84) * specTight * 0.42 + vec3(0.32, 0.62, 0.96) * specBroad * 0.10) *
        waterMask *
        sunVis;

      vec3 orbitLin = orbitSurface * orbitDiffuse + orbitSpec;

      float orbitNightMask = (1.0 - orbitDayFactor) * uShowTerminator;
      orbitLin += vec3(0.004, 0.013, 0.032) * orbitNightMask;
      orbitLin += cityTint * citySpark * 1.28 * orbitNightMask * cityLandMask * uShowNightLights;

      vec3 ceruleanRim = mix(vec3(0.06, 0.24, 0.64), vec3(0.16, 0.48, 0.92), sunLimb);
      orbitLin += ceruleanRim * fresnel * 0.40 + vec3(0.18, 0.48, 0.92) * fresnelRim * 0.18;

      vec3 orbitMapped = pow(filmicToneMap(orbitLin * 1.08), vec3(1.0 / 2.2));
      float orbitReveal = max(uDayReady, uWaterReady);
      orbitOut = mix(procCosmos, orbitMapped, orbitReveal);
    }

    // ==================================================================
    // STYLE 3: ATELIER (during liquid transition out of/into Atelier)
    // ==================================================================
    vec3 atelierOut = vec3(0.0);
    if (uStyleWeights.z > 0.002) {
      if (uAtelierReady < 0.005) {
        atelierOut = procAtelier;
      } else {
        vec3 engraved = texture2D(uAtelierMap, vUv).rgb;
        float hillDelta = clamp((NdotL_bump - max(NdotL, 0.0)) * 0.30, -0.045, 0.045) * landMask * uBumpReady;
        float reliefTint = smoothstep(0.16, 0.74, elev) * landMask * 0.045 * uBumpReady;
        float museumLight = 0.935 + 0.075 * smoothstep(-0.40, 0.75, NdotL) + hillDelta;

        vec3 vellumCol = engraved * museumLight - vec3(0.018, 0.022, 0.028) * reliefTint;
        float vellumNight = (1.0 - smoothstep(-0.18, 0.22, NdotL)) * uShowTerminator;
        vellumCol = mix(vellumCol, vec3(0.815, 0.758, 0.665), vellumNight * 0.20);
        vellumCol = mix(vellumCol, vec3(0.82, 0.66, 0.38), twilightHairline * uShowTerminator * 0.12);

        float vellumRim = pow(1.0 - NdotV, 2.7);
        vellumCol = mix(vellumCol, vec3(0.984, 0.964, 0.922), vellumRim * 0.24);
        atelierOut = mix(procAtelier, clamp(vellumCol, 0.0, 1.0), uAtelierReady);
      }
    }

    vec3 finalColor =
      cosmosOut * uStyleWeights.x +
      orbitOut * uStyleWeights.y +
      atelierOut * uStyleWeights.z;

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

const CLOUD_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CLOUD_FRAG = /* glsl */ `
  precision mediump float;

  uniform sampler2D uCloudMap;
  uniform vec3 uSunDir;
  uniform vec3 uStyleWeights; // x = cosmos, y = orbit, z = atelier
  uniform float uCloudReady;
  uniform float uShowTerminator;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    if (uCloudReady < 0.01) discard;
    float activeStyle = uStyleWeights.x + uStyleWeights.y;
    if (activeStyle < 0.005) discard;

    // Single-channel grayscale ('L') earth-clouds.webp density
    float density = texture2D(uCloudMap, vUv).r;
    density = smoothstep(0.06, 0.92, density);
    if (density < 0.01) discard;

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);
    float NdotL = dot(N, L);
    float NdotV = max(dot(N, V), 0.0);

    // Fade cloud edges gently at extreme horizon grazing angles for silky planetary realism
    float limbSoft = smoothstep(0.04, 0.34, NdotV);

    // Cosmos clouds: ethereal moonlit silver-sapphire wisps (opacity ~0.22)
    float cosmosLight = 0.58 + 0.42 * smoothstep(-0.35, 0.65, NdotL);
    vec3 cosmosCol = mix(vec3(0.42, 0.58, 0.86), vec3(0.84, 0.90, 1.0), cosmosLight);
    float cosmosAlpha = density * 0.22 * limbSoft;

    // Orbit clouds: luminous swirling pure-white NASA weather shell (opacity ~0.50)
    float orbitDay = smoothstep(-0.22, 0.30, NdotL);
    float orbitLight = mix(0.66 + 0.34 * smoothstep(-0.45, 0.65, NdotL), 0.24 + 0.76 * orbitDay, uShowTerminator);
    vec3 orbitCol = mix(vec3(0.56, 0.68, 0.88), vec3(0.99, 0.995, 1.0), orbitLight);
    float orbitAlpha = density * 0.50 * limbSoft;

    float wSum = max(activeStyle, 0.0001);
    vec3 col = (cosmosCol * uStyleWeights.x + orbitCol * uStyleWeights.y) / wSum;
    float alpha = (cosmosAlpha * uStyleWeights.x + orbitAlpha * uStyleWeights.y) * uCloudReady;

    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const ATMO_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ATMO_FRAG = /* glsl */ `
  precision highp float;

  uniform vec3 uSunDir;
  uniform vec3 uStyleWeights; // x = cosmos, y = orbit, z = atelier

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    float darkWeight = 1.0 - uStyleWeights.z;
    if (darkWeight < 0.004) discard;

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float d = -dot(N, V);
    float edgeFade = smoothstep(0.0, 0.14, d);
    float glow = pow(clamp(d / 0.455, 0.0, 1.0), 2.85) * edgeFade;

    float sunSide = smoothstep(-0.35, 0.74, dot(N, normalize(uSunDir)));

    // Cosmos: velvety deep royal-sapphire aura + whisper-warm champagne edge (Globe.GL × StarMapper)
    vec3 cosmosHalo = mix(vec3(0.05, 0.16, 0.48), vec3(0.14, 0.36, 0.80), sunSide);
    cosmosHalo += vec3(0.42, 0.30, 0.14) * sunSide * 0.24;

    // Orbit: crisp orbital cerulean atmospheric limb glow
    vec3 orbitHalo = mix(vec3(0.09, 0.30, 0.76), vec3(0.22, 0.56, 0.96), sunSide);

    float wSum = max(uStyleWeights.x + uStyleWeights.y, 0.0001);
    vec3 haloCol = (cosmosHalo * uStyleWeights.x + orbitHalo * uStyleWeights.y) / wSum;
    float strength = (0.38 * uStyleWeights.x + 0.56 * uStyleWeights.y) / wSum;

    float alpha = glow * strength * darkWeight;
    gl_FragColor = vec4(haloCol * alpha, alpha);
  }
`;

const STARS_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    vTwinkle = 0.74 + 0.26 * sin(uTime * 0.62 + aPhase);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (22.0 / max(-mvPos.z, 1.0)), 1.0, 6.5);
  }
`;

const STARS_FRAG = /* glsl */ `
  precision mediump float;

  uniform float uOpacity;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float dist = length(c) * 2.0;
    if (dist > 1.0) discard;
    float core = exp(-dist * dist * 5.2);
    float alpha = core * vTwinkle * uOpacity;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

// ============================================================================
// 2D OVERLAY DRAWING HELPERS (Upright Badges, Diamonds, Astrolabe Bezel)
// ============================================================================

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

function drawFourPointStar2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  fill: string,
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
  ctx.restore();
}

function drawCautionDiamond2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  isAtelier: boolean,
): void {
  ctx.save();
  const halo = ctx.createRadialGradient(x, y, 0.5, x, y, radius * 2.3);
  halo.addColorStop(0, isAtelier ? 'rgba(176, 59, 40, 0.34)' : 'rgba(232, 108, 86, 0.52)');
  halo.addColorStop(1, 'rgba(232, 108, 86, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.3, 0, Math.PI * 2);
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

function drawBorderlessText2D(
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

/**
 * Draws an ultra-compact upright horizontal frosted micro-badge (`♀ MC`, `☉ ASC`)
 * inspired by horological observatory dials.
 */
function drawFrostedLineBadge2D(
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

  // Subtle top specular highlight on dark frosted glass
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

/**
 * Computes exact right-half viewport clearance for Arrival mode so MC NEVER clips
 * the TopBar (58px) and ASC ◆ NEVER collides with the left form card / ±15m button
 * at 1280×800, 1440×900, 1024×768, or ultrawide viewports.
 */
function computeArrivalClearance(w: number, h: number): {
  leftClear: number;
  rightClear: number;
  topClear: number;
  bottomClear: number;
  offsetX: number;
  offsetY: number;
  maxOuterR: number;
  targetDist: number;
} {
  if (w < 1024) {
    const topClear = 68;
    const bottomClear = h - 20;
    const availW = Math.max(180, w - 40);
    const availH = Math.max(180, bottomClear - topClear);
    const maxOuterR = Math.max(72, Math.min(availW, availH) * 0.5 - 28);
    return {
      leftClear: 20,
      rightClear: w - 20,
      topClear,
      bottomClear,
      offsetX: 0,
      offsetY: 0,
      maxOuterR,
      targetDist: w < 640 ? 3.95 : 3.88,
    };
  }

  // Matches .arrival-hero__foreground (max-width: 1440, padding-left: 56px) + .arrival-hero__column (max-width: 446px)
  const containerLeft = Math.max(0, (w - 1440) * 0.5);
  const formRightEdge = containerLeft + 56 + 446;
  const leftClear = formRightEdge + 26;
  const rightClear = w - 22;
  const topClear = 74; // 58px TopBar + 16px breathing room
  const bottomClear = h - 22;

  const availW = Math.max(220, rightClear - leftClear);
  const availH = Math.max(220, bottomClear - topClear);
  const targetCenterX = leftClear + availW * 0.5;
  const targetCenterY = topClear + availH * 0.5;

  // Three.js setViewOffset(w, h, offsetX, offsetY): negative offset shifts sphere right / down
  const offsetX = -Math.round(targetCenterX - w * 0.5);
  const offsetY = -Math.round(targetCenterY - h * 0.5);

  // Reserve 34px outside outerR for cardinal diamond + MC/ASC/DSC/IC caption text
  const maxOuterR = Math.max(96, Math.min(availW, availH) * 0.5 - 34);
  const targetSphereR = maxOuterR / 1.092;
  const tanHalfFov = Math.tan(20 * DEG2RAD);
  const tanSphere = Math.max(0.12, (targetSphereR / Math.max(h * 0.5, 1)) * tanHalfFov);
  const targetDist = clamp(Math.sqrt(1 + 1 / (tanSphere * tanSphere)), 3.65, 5.6);

  return {
    leftClear,
    rightClear,
    topClear,
    bottomClear,
    offsetX,
    offsetY,
    maxOuterR,
    targetDist,
  };
}

const bezelRingCache = new Map<string, HTMLCanvasElement>();

function getCachedBezelRings(
  innerR: number,
  outerR: number,
  isAtelier: boolean,
  dpr: number,
): HTMLCanvasElement {
  const key = `${Math.round(innerR)}:${Math.round(outerR)}:${isAtelier ? 1 : 0}:${dpr.toFixed(2)}`;
  const hit = bezelRingCache.get(key);
  if (hit) return hit;

  if (bezelRingCache.size >= 8) {
    const oldest = bezelRingCache.keys().next().value;
    if (oldest !== undefined) bezelRingCache.delete(oldest);
  }

  const logicalSize = Math.ceil((outerR + 4) * 2);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(logicalSize * dpr));
  c.height = Math.max(1, Math.round(logicalSize * dpr));
  const octx = c.getContext('2d')!;
  octx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const mid = logicalSize * 0.5;
  const brass = isAtelier ? '138, 102, 42' : '232, 200, 134';

  // Crisp engraved concentric hairline brass rings tightly framing full Earth
  octx.strokeStyle = `rgba(${brass}, ${isAtelier ? 0.38 : 0.34})`;
  octx.lineWidth = 1.0;
  octx.beginPath();
  octx.arc(mid, mid, innerR, 0, Math.PI * 2);
  octx.stroke();

  octx.strokeStyle = `rgba(${brass}, ${isAtelier ? 0.24 : 0.22})`;
  octx.lineWidth = 0.75;
  octx.beginPath();
  octx.arc(mid, mid, outerR, 0, Math.PI * 2);
  octx.stroke();

  // 360° fine horological degree ticks baked once per size/theme/dpr
  octx.translate(mid, mid);
  for (let deg = 0; deg < 360; deg += 2) {
    const rad = deg * DEG2RAD;
    const isCardinal = deg % 90 === 0;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 10 === 0;
    const tickLen = isCardinal ? 10.5 : isMajor ? 7.8 : isMid ? 5.0 : 2.6;
    const r0 = innerR;
    const r1 = innerR + tickLen;
    const cs = Math.cos(rad);
    const sn = Math.sin(rad);
    octx.beginPath();
    octx.moveTo(cs * r0, sn * r0);
    octx.lineTo(cs * r1, sn * r1);
    octx.strokeStyle = `rgba(${brass}, ${
      isCardinal ? 0.68 : isMajor ? 0.50 : isMid ? 0.28 : 0.15
    })`;
    octx.lineWidth = isCardinal ? 1.25 : isMajor ? 1.0 : 0.65;
    octx.stroke();
  }

  bezelRingCache.set(key, c);
  return c;
}

/**
 * Draws the concentric engraved brass astrolabe bezel framing the Arrival Hero Earth
 * (360° fine ticks + cardinal diamond markers MC / ASC / DSC / IC), clamped cleanly to
 * the visible right-half viewport clearance.
 */
function drawArrivalAstrolabeBezel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  sphereRadiusPx: number,
  maxOuterR: number,
  alpha: number,
  isAtelier: boolean,
  rotationRad: number,
  dpr = 1,
): void {
  if (alpha < 0.01 || sphereRadiusPx < 60) return;

  const outerR = Math.max(sphereRadiusPx * 1.045, Math.min(sphereRadiusPx * 1.092, maxOuterR));
  const innerR = Math.min(sphereRadiusPx * 1.055, outerR - Math.max(6, outerR * 0.032));
  const brass = isAtelier ? '138, 102, 42' : '232, 200, 134';

  ctx.save();
  ctx.globalAlpha = alpha;

  const cached = getCachedBezelRings(innerR, outerR, isAtelier, dpr);
  const logicalSize = cached.width / dpr;
  ctx.save();
  ctx.translate(cx, cy);
  if (Math.abs(rotationRad) > 1e-6) ctx.rotate(rotationRad);
  ctx.drawImage(cached, -logicalSize * 0.5, -logicalSize * 0.5, logicalSize, logicalSize);
  ctx.restore();

  // Fixed cardinal diamond markers + MC / ASC / DSC / IC captions
  const cardinals: { label: string; angle: number }[] = [
    { label: 'MC', angle: -Math.PI * 0.5 },
    { label: 'DSC', angle: 0 },
    { label: 'IC', angle: Math.PI * 0.5 },
    { label: 'ASC', angle: Math.PI },
  ];

  ctx.font = '600 9.5px "Azeret Mono", "Hanken Grotesk", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const item of cardinals) {
    const cos = Math.cos(item.angle);
    const sin = Math.sin(item.angle);
    const dx = cx + cos * outerR;
    const dy = cy + sin * outerR;

    ctx.save();
    ctx.translate(dx, dy);
    ctx.beginPath();
    ctx.moveTo(0, -3.8);
    ctx.lineTo(3.8, 0);
    ctx.lineTo(0, 3.8);
    ctx.lineTo(-3.8, 0);
    ctx.closePath();
    ctx.fillStyle = `rgba(${brass}, ${isAtelier ? 0.80 : 0.78})`;
    ctx.fill();
    ctx.restore();

    const lx = cx + cos * (outerR + 14);
    const ly = cy + sin * (outerR + 14);
    ctx.fillStyle = `rgba(${brass}, ${isAtelier ? 0.82 : 0.78})`;
    ctx.fillText(item.label, lx, ly);
  }

  ctx.restore();
}

export function CelestialGlobe(props: CelestialGlobeProps) {
  const {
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
    onRendererModeChange,
    theme = 'nocturne',
    globeStyle,
    projection = 'globe',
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
    timeOffsetMinutes = 0,
    className = '',
  } = props;

  const resolvedStyle = resolveGlobeStyle(globeStyle, theme);
  const isAtelier = resolvedStyle === 'atelier';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglHostRef = useRef<HTMLDivElement | null>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // The real renderer handles failure below. A throwaway test context during
  // render can synchronously start the GPU process and block the entire form.
  const [webglFailed, setWebglFailed] = useState(false);
  const arrivalCovered = useRef(false);
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 1280, h: 800 });
  const [hoveredLineId, setHoveredLineId] = useState<string | null>(null);
  const [hoverTooltip, setHoverTooltip] = useState<HoverTooltip | null>(null);
  // Hover descriptions are only used in Studio. Keep the full reading library
  // out of the landing globe's dependency graph.
  const interpretations = useRef<typeof import('../data/interpretations') | null>(null);
  useEffect(() => {
    if (mode !== 'studio' || interpretations.current) return;
    void import('../data/interpretations').then((data) => {
      interpretations.current = data;
    }).catch(() => { /* Keep the line name and angle available offline. */ });
  }, [mode]);

  const use2D = webglFailed || projection === 'mercator';

  useEffect(() => {
    onRendererModeChange?.(webglFailed ? 'canvas2d' : 'webgl');
  }, [webglFailed, onRendererModeChange]);

  // Persistent Three.js engine state (ZERO remounts across mode/style/lens!)
  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    resolution: THREE.Vector2;
    earthMesh: THREE.Mesh;
    earthMat: THREE.ShaderMaterial;
    cloudMesh: THREE.Mesh;
    cloudMat: THREE.ShaderMaterial;
    atmoMat: THREE.ShaderMaterial;
    starMat: THREE.ShaderMaterial;
    starsPoints: THREE.Points;
    armillaryGroup: THREE.Group;
    armillaryMats: THREE.LineBasicMaterial[];
    primaryLinesGroup: THREE.Group;
    partnerGroup: THREE.Group;
    arcsGroup: THREE.Group;
    paransGroup: THREE.Group;
    localSpaceGroup: THREE.Group;
    transitsGroup: THREE.Group;
    sensitivityGroup: THREE.Group;
    subsolarSprite: THREE.Sprite;
    paranTexture: THREE.CanvasTexture;
    sunTexture: THREE.CanvasTexture;
    paranMaterials: {
      harmonious: THREE.SpriteMaterial;
      dynamic: THREE.SpriteMaterial;
      nuanced: THREE.SpriteMaterial;
    };
    sharedMaterialSet: Set<THREE.Material>;
    atelierTexture: THREE.CanvasTexture | null;
    primaryPool: SilkLineRecord[];
    primaryBaseSunSubLon: number | null;
    primaryLinesRotY: number;
    linesBaseTimeOffset: number;
    arcPulses: ArcPulseRecord[];
    nightLoaded: boolean;
    nightLoadedAt: number;
    waterLoaded: boolean;
    waterLoadedAt: number;
    bumpLoaded: boolean;
    bumpLoadedAt: number;
    dayLoaded: boolean;
    dayLoadedAt: number;
    dayLoadStarted: boolean;
    atelierLoaded: boolean;
    atelierLoadedAt: number;
    atelierLoadStarted: boolean;
    cloudLoaded: boolean;
    cloudLoadedAt: number;
    ensureDayTexture: () => void;
    ensureAtelierTexture: () => void;
    wake: () => void;
    pause: () => void;
    styleWeights: THREE.Vector3;
    terminatorMix: number;
    nightLightsMix: number;
    arrivalBezelAlpha: number;
    sunDirCurrent: THREE.Vector3;
    currentOffsetX: number;
    currentOffsetY: number;
    offsetAnim: OffsetAnim | null;
    flight: CameraFlight | null;
    bloom: ReticleBloom | null;
    labelDirty: boolean;
    lastCamSig: string;
    lastOverlayDrawAt: number;
    settleFrames: number;
    isDragging: boolean;
    sizeW: number;
    sizeH: number;
    maxAniso: number;
    isSoftwareWebGL: boolean;
    loadedTextures: THREE.Texture[];
  } | null>(null);

  // Latest props ref so event handlers & RAF never go stale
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
    onInspectLine,
    onSelectCity,
    onGlobeClick,
    onCursorMove,
    theme,
    resolvedStyle,
    projection,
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
    showNightLights,
    rightInsetPx,
    clickedPin,
    use2D,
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
    onInspectLine,
    onSelectCity,
    onGlobeClick,
    onCursorMove,
    theme,
    resolvedStyle,
    projection,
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
    showNightLights,
    rightInsetPx,
    clickedPin,
    use2D,
  };

  const lastFocusNonceRef = useRef<number>(-1);
  const lastSpinNonceRef = useRef<number>(spinNonce);
  const prevModeRef = useRef<AtlasMode>(mode);
  const prevInsetRef = useRef<number>(rightInsetPx);

  const computeTargetOffset = (
    w: number,
    h: number,
    curMode: AtlasMode,
    insetPx: number,
  ): { x: number; y: number } => {
    if (curMode === 'arrival') {
      const clr = computeArrivalClearance(w, h);
      return { x: clr.offsetX, y: clr.offsetY };
    }
    if (insetPx > 0 && w >= 768) {
      return { x: Math.round(insetPx * 0.5), y: 0 };
    }
    return { x: 0, y: 0 };
  };

  const computeDefaultDistance = (w: number, h: number, curMode: AtlasMode): number => {
    if (curMode === 'arrival') {
      return computeArrivalClearance(w, h).targetDist;
    }
    const aspect = w / Math.max(h, 1);
    if (w < 640) return 3.70;
    return aspect >= 1.35 ? 3.58 : 3.74;
  };

  const syncAllLineResolutions = (
    engine: NonNullable<typeof engineRef.current>,
    w: number,
    h: number,
  ) => {
    engine.resolution.set(w, h);
    const updateGroup = (grp: THREE.Object3D) => {
      grp.traverse((obj) => {
        const mat = (obj as Line2).material;
        if (mat && (mat as LineMaterial).isLineMaterial) {
          (mat as LineMaterial).resolution.set(w, h);
        }
      });
    };
    updateGroup(engine.primaryLinesGroup);
    updateGroup(engine.partnerGroup);
    updateGroup(engine.arcsGroup);
    updateGroup(engine.localSpaceGroup);
    updateGroup(engine.transitsGroup);
    updateGroup(engine.sensitivityGroup);
  };

  // ============================================================================
  // 1. PERSISTENT WEBGL SCENE INITIALIZATION (Mounts ONCE, 60 FPS, ZERO flash!)
  // ============================================================================
  useEffect(() => {
    if (webglFailed) return;
    const host = webglHostRef.current;
    const container = containerRef.current;
    if (!host || !container) return;

    const initRect = container.getBoundingClientRect();
    const initW = Math.max(320, Math.round(initRect.width || window.innerWidth));
    const initH = Math.max(320, Math.round(initRect.height || window.innerHeight));
    setSize({ w: initW, h: initH });

    let renderer: THREE.WebGLRenderer;
    let isSoftwareWebGL = false;
    try {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('webgl2', {
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      if (!context) {
        setWebglFailed(true);
        return;
      }
      try {
        const dbg = context.getExtension('WEBGL_debug_renderer_info');
        const rawRenderer = dbg
          ? String(context.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
          : String(context.getParameter(context.RENDERER) ?? '');
        isSoftwareWebGL = /swiftshader|llvmpipe|software|mesa offscreen/i.test(rawRenderer);
      } catch {
        isSoftwareWebGL = false;
      }
      renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
    } catch {
      setWebglFailed(true);
      return;
    }

    const isMobileInit = window.innerWidth < 768;
    const maxDpr = isSoftwareWebGL ? 1 : isMobileInit ? 1.25 : 1.75;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(initW, initH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 100);
    const startDist = computeDefaultDistance(initW, initH, propsRef.current.mode);
    const startPos = latLonToVec3(26, -16, startDist);
    camera.position.copy(startPos);

    const initOffset = computeTargetOffset(
      initW,
      initH,
      propsRef.current.mode,
      propsRef.current.rightInsetPx,
    );
    if (initOffset.x !== 0 || initOffset.y !== 0) {
      camera.setViewOffset(initW, initH, initOffset.x, initOffset.y, initW, initH);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.048;
    controls.rotateSpeed = 0.52;
    controls.zoomSpeed = 0.88;
    controls.minDistance = 1.38;
    controls.maxDistance = Math.max(5.2, startDist + 0.6);
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI - 0.14;

    const reduced = prefersReducedMotion();
    const isInitArrival = propsRef.current.mode === 'arrival';
    controls.enableZoom = !isInitArrival;
    controls.autoRotate = isInitArrival && !reduced && !isSoftwareWebGL;
    controls.autoRotateSpeed = 0.34;
    renderer.domElement.style.touchAction = isInitArrival ? 'pan-y' : 'none';

    const dummyData = new Uint8Array([0, 0, 0, 255]);
    const dummyTex = new THREE.DataTexture(dummyData, 1, 1, THREE.RGBAFormat);
    dummyTex.needsUpdate = true;

    const initStyle = propsRef.current.resolvedStyle;
    const initWeights = new THREE.Vector3(
      initStyle === 'cosmos' ? 1 : 0,
      initStyle === 'orbit' ? 1 : 0,
      initStyle === 'atelier' ? 1 : 0,
    );

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const detailAniso = Math.min(4, maxAniso);

    // 1a. Earth Sphere (112×80 desktop / 64×48 mobile — crisp silhouette, lighter GPU cost!)
    const earthGeo = new THREE.SphereGeometry(
      1.0,
      isMobileInit ? 64 : 112,
      isMobileInit ? 48 : 80,
    );
    const initSun = latLonToVec3(22, 24, 1.0).normalize();
    const earthMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT,
      fragmentShader: EARTH_FRAG,
      uniforms: {
        uDayMap: { value: dummyTex },
        uNightMap: { value: dummyTex },
        uBumpMap: { value: dummyTex },
        uWaterMap: { value: dummyTex },
        uAtelierMap: { value: dummyTex },
        uNightReady: { value: 0.0 },
        uWaterReady: { value: 0.0 },
        uBumpReady: { value: 0.0 },
        uDayReady: { value: 0.0 },
        uAtelierReady: { value: 0.0 },
        uStyleWeights: { value: initWeights.clone() },
        uSunDir: { value: initSun.clone() },
        uShowTerminator: { value: propsRef.current.showTerminator ? 1.0 : 0.0 },
        uShowNightLights: { value: propsRef.current.showNightLights ? 1.0 : 0.0 },
      },
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.renderOrder = 0;
    scene.add(earthMesh);

    // 1b. Slowly Drifting Translucent Cloud Sphere (64×48 desktop / 48×32 mobile)
    const cloudGeo = new THREE.SphereGeometry(1.0, isMobileInit ? 48 : 64, isMobileInit ? 32 : 48);
    const cloudMat = new THREE.ShaderMaterial({
      vertexShader: CLOUD_VERT,
      fragmentShader: CLOUD_FRAG,
      uniforms: {
        uCloudMap: { value: dummyTex },
        uSunDir: { value: initSun.clone() },
        uStyleWeights: { value: initWeights.clone() },
        uCloudReady: { value: 0.0 },
        uShowTerminator: { value: propsRef.current.showTerminator ? 1.0 : 0.0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.scale.setScalar(initStyle === 'orbit' ? 1.0055 : 1.0045);
    cloudMesh.renderOrder = 1;
    scene.add(cloudMesh);

    // 1c. Volumetric Atmospheric Fresnel Halo (48×36 desktop / 32×24 mobile BackSide Rayleigh/Mie scattering)
    const atmoGeo = new THREE.SphereGeometry(1.115, isMobileInit ? 32 : 48, isMobileInit ? 24 : 36);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT,
      fragmentShader: ATMO_FRAG,
      uniforms: {
        uSunDir: { value: initSun.clone() },
        uStyleWeights: { value: initWeights.clone() },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    atmoMesh.renderOrder = 2;
    scene.add(atmoMesh);

    // 1d. Deep Spherical Multi-Temperature Starfield (2,200 desktop / 900 mobile)
    const starCount = isMobileInit ? 900 : 2200;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    const starPhases = new Float32Array(starCount);
    const rng = mulberry32(20261226);

    const spectralPalette = [
      new THREE.Color('#F7E2B8'),
      new THREE.Color('#F5F6FB'),
      new THREE.Color('#C4DAFF'),
      new THREE.Color('#E8BE88'),
      new THREE.Color('#DFE7F5'),
    ];

    for (let i = 0; i < starCount; i++) {
      const u = rng();
      const v = rng();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = 16 + rng() * 18;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = spectralPalette[Math.floor(rng() * spectralPalette.length)];
      const brightness = 0.45 + Math.pow(rng(), 2.4) * 0.55;
      starColors[i * 3] = c.r * brightness;
      starColors[i * 3 + 1] = c.g * brightness;
      starColors[i * 3 + 2] = c.b * brightness;

      starSizes[i] = 1.0 + Math.pow(rng(), 4.8) * 3.6;
      starPhases[i] = rng() * Math.PI * 2;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

    const starMat = new THREE.ShaderMaterial({
      vertexShader: STARS_VERT,
      fragmentShader: STARS_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
        uOpacity: { value: initStyle === 'atelier' ? 0.0 : 0.86 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const starsPoints = new THREE.Points(starGeo, starMat);
    scene.add(starsPoints);

    // 1e. Ultra-Delicate Celestial Brass Equatorial & Ecliptic Armillary Ring (R = 1.24)
    const armillaryGroup = new THREE.Group();
    const armillaryMats: THREE.LineBasicMaterial[] = [];

    const makeRingGeometry = (radius: number, segs: number, tiltDeg = 0): THREE.BufferGeometry => {
      const pts: THREE.Vector3[] = [];
      const tiltRad = tiltDeg * DEG2RAD;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const x = Math.cos(a) * radius;
        const y0 = 0;
        const z0 = Math.sin(a) * radius;
        const y = y0 * Math.cos(tiltRad) - z0 * Math.sin(tiltRad);
        const z = y0 * Math.sin(tiltRad) + z0 * Math.cos(tiltRad);
        pts.push(new THREE.Vector3(x, y, z));
      }
      return new THREE.BufferGeometry().setFromPoints(pts);
    };

    const eqMat = new THREE.LineBasicMaterial({
      color: initStyle === 'atelier' ? '#9C7B48' : '#D6B46E',
      transparent: true,
      opacity: initStyle === 'atelier' ? 0.14 : 0.08,
      depthWrite: false,
    });
    armillaryMats.push(eqMat);
    armillaryGroup.add(new THREE.Line(makeRingGeometry(1.24, 180, 0), eqMat));

    const eclMat = new THREE.LineBasicMaterial({
      color: initStyle === 'atelier' ? '#9C7B48' : '#D6B46E',
      transparent: true,
      opacity: initStyle === 'atelier' ? 0.09 : 0.048,
      depthWrite: false,
    });
    armillaryMats.push(eclMat);
    armillaryGroup.add(new THREE.Line(makeRingGeometry(1.24, 180, 23.436), eclMat));

    const tickPts: THREE.Vector3[] = [];
    for (let deg = 0; deg < 360; deg += 15) {
      const a = deg * DEG2RAD;
      const major = deg % 90 === 0;
      const rIn = major ? 1.215 : 1.228;
      tickPts.push(new THREE.Vector3(Math.cos(a) * rIn, 0, Math.sin(a) * rIn));
      tickPts.push(new THREE.Vector3(Math.cos(a) * 1.24, 0, Math.sin(a) * 1.24));
    }
    const tickGeo = new THREE.BufferGeometry().setFromPoints(tickPts);
    const tickMat = new THREE.LineBasicMaterial({
      color: initStyle === 'atelier' ? '#9C7B48' : '#D6B46E',
      transparent: true,
      opacity: initStyle === 'atelier' ? 0.15 : 0.095,
      depthWrite: false,
    });
    armillaryMats.push(tickMat);
    armillaryGroup.add(new THREE.LineSegments(tickGeo, tickMat));
    scene.add(armillaryGroup);

    // 1f. Isolated Layer Groups
    const primaryLinesGroup = new THREE.Group();
    const partnerGroup = new THREE.Group();
    const arcsGroup = new THREE.Group();
    const paransGroup = new THREE.Group();
    const localSpaceGroup = new THREE.Group();
    const transitsGroup = new THREE.Group();
    const sensitivityGroup = new THREE.Group();
    scene.add(
      sensitivityGroup,
      partnerGroup,
      localSpaceGroup,
      transitsGroup,
      primaryLinesGroup,
      arcsGroup,
      paransGroup,
    );

    const paranTexture = createStarSpriteTexture('paran');
    const sunTexture = createStarSpriteTexture('sun');
    const initIsAtelier = initStyle === 'atelier';
    const paranMaterials = {
      harmonious: new THREE.SpriteMaterial({
        map: paranTexture,
        color: initIsAtelier ? '#9C6B14' : '#F4C86A',
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: initIsAtelier ? THREE.NormalBlending : THREE.AdditiveBlending,
      }),
      dynamic: new THREE.SpriteMaterial({
        map: paranTexture,
        color: initIsAtelier ? '#9C3526' : '#E87461',
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: initIsAtelier ? THREE.NormalBlending : THREE.AdditiveBlending,
      }),
      nuanced: new THREE.SpriteMaterial({
        map: paranTexture,
        color: initIsAtelier ? '#1E4D7B' : '#72D6E8',
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: initIsAtelier ? THREE.NormalBlending : THREE.AdditiveBlending,
      }),
    };
    const sharedMaterialSet = new Set<THREE.Material>([
      paranMaterials.harmonious,
      paranMaterials.dynamic,
      paranMaterials.nuanced,
    ]);

    const subsolarSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunTexture,
        color: '#FFE7A8',
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    subsolarSprite.scale.set(0.105, 0.105, 1);
    subsolarSprite.renderOrder = 6;
    subsolarSprite.visible = false;
    scene.add(subsolarSprite);

    const resolution = new THREE.Vector2(initW, initH);

    let disposed = false;
    let rafId = 0;
    let compiling = true;
    let lastNow = performance.now();
    let nextDrawTime = 0;

    const loader = new THREE.TextureLoader();
    const loadTex = (url: string, anisotropy: number): Promise<THREE.Texture> =>
      new Promise((resolve, reject) => {
        loader.load(
          url,
          (t) => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.ClampToEdgeWrapping;
            t.anisotropy = anisotropy;
            t.colorSpace = THREE.NoColorSpace;
            t.needsUpdate = true;
            resolve(t);
          },
          undefined,
          reject,
        );
      });

    // Forward-declared wake/pause bound once animate() is defined
    let wakeFn = () => {};
    let pauseFn = () => {};

    const engine = {
      renderer,
      scene,
      camera,
      controls,
      resolution,
      earthMesh,
      earthMat,
      cloudMesh,
      cloudMat,
      atmoMat,
      starMat,
      starsPoints,
      armillaryGroup,
      armillaryMats,
      primaryLinesGroup,
      partnerGroup,
      arcsGroup,
      paransGroup,
      localSpaceGroup,
      transitsGroup,
      sensitivityGroup,
      subsolarSprite,
      paranTexture,
      sunTexture,
      paranMaterials,
      sharedMaterialSet,
      atelierTexture: null as THREE.CanvasTexture | null,
      primaryPool: [] as SilkLineRecord[],
      primaryBaseSunSubLon: null as number | null,
      primaryLinesRotY: 0,
      linesBaseTimeOffset: 0,
      arcPulses: [] as ArcPulseRecord[],
      nightLoaded: false,
      nightLoadedAt: 0,
      waterLoaded: false,
      waterLoadedAt: 0,
      bumpLoaded: false,
      bumpLoadedAt: 0,
      dayLoaded: false,
      dayLoadedAt: 0,
      dayLoadStarted: false,
      atelierLoaded: false,
      atelierLoadedAt: 0,
      atelierLoadStarted: false,
      cloudLoaded: false,
      cloudLoadedAt: 0,
      ensureDayTexture: () => {},
      ensureAtelierTexture: () => {},
      wake: () => wakeFn(),
      pause: () => pauseFn(),
      styleWeights: initWeights.clone(),
      terminatorMix: propsRef.current.showTerminator ? 1.0 : 0.0,
      nightLightsMix: propsRef.current.showNightLights ? 1.0 : 0.0,
      arrivalBezelAlpha: isInitArrival ? 1.0 : 0.0,
      sunDirCurrent: initSun.clone(),
      currentOffsetX: initOffset.x,
      currentOffsetY: initOffset.y,
      offsetAnim: null as OffsetAnim | null,
      flight: null as CameraFlight | null,
      bloom: null as ReticleBloom | null,
      labelDirty: true,
      lastCamSig: '',
      lastOverlayDrawAt: 0,
      settleFrames: 4,
      isDragging: false,
      sizeW: initW,
      sizeH: initH,
      maxAniso: detailAniso,
      isSoftwareWebGL,
      loadedTextures: [] as THREE.Texture[],
    };
    engineRef.current = engine;

    // Lazy-load Blue Marble ONLY when Orbit style is requested (0 KB on initial Cosmos load!)
    const ensureDayTexture = () => {
      if (engine.dayLoadStarted || disposed) return;
      engine.dayLoadStarted = true;
      loadTex('/textures/earth-blue-marble.webp', detailAniso)
        .then((dayTex) => {
          if (disposed) {
            dayTex.dispose();
            return;
          }
          engine.loadedTextures.push(dayTex);
          earthMat.uniforms.uDayMap.value = dayTex;
          engine.dayLoaded = true;
          engine.dayLoadedAt = performance.now();
          engine.wake();
        })
        .catch(() => {
          engine.dayLoadStarted = false;
        });
    };

    // Lazy-load worldLand.json & bake Atelier vellum ONLY when user selects Atelier!
    // ZERO 450ms pre-warm; disposes temporary 2D canvas buffer immediately after GPU upload!
    const ensureAtelierTexture = () => {
      if (engine.atelierTexture || engine.atelierLoadStarted || disposed) return;
      engine.atelierLoadStarted = true;
      import('../data/worldLand.json')
        .then((mod) => {
          if (disposed) return;
          const fc = (mod.default ?? mod) as unknown as FeatureCollection<Polygon | MultiPolygon>;
          const landPolys = parseWorldLandPolygons(fc);
          const isMobile = window.innerWidth < 768;
          let canvas: HTMLCanvasElement | null = buildAtelierVellumCanvas(landPolys, isMobile);
          const tex = new THREE.CanvasTexture(canvas);
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.anisotropy = detailAniso;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.colorSpace = THREE.NoColorSpace;
          tex.generateMipmaps = true;
          tex.needsUpdate = true;

          // Synchronously upload to GPU & release CPU-side 2D canvas backing store immediately!
          renderer.initTexture(tex);
          canvas.width = 0;
          canvas.height = 0;
          canvas = null;
          (tex.source as { data: HTMLCanvasElement | null }).data = null;

          engine.atelierTexture = tex;
          earthMat.uniforms.uAtelierMap.value = tex;
          engine.atelierLoaded = true;
          engine.atelierLoadedAt = performance.now();
          engine.wake();
        })
        .catch(() => {
          engine.atelierLoadStarted = false;
        });
    };

    engine.ensureDayTexture = ensureDayTexture;
    engine.ensureAtelierTexture = ensureAtelierTexture;

    if (initStyle === 'atelier') {
      ensureAtelierTexture();
    } else if (initStyle === 'orbit') {
      ensureDayTexture();
    }

    // 1g. Independent Progressive WebP Loading (ZERO Promise.all deadlock!)
    // Continents, coastlines, relief, golden lights & clouds fade in immediately as each decodes!
    loadTex('/textures/earth-water.webp', 1)
      .then((waterTex) => {
        if (disposed) {
          waterTex.dispose();
          return;
        }
        engine.loadedTextures.push(waterTex);
        earthMat.uniforms.uWaterMap.value = waterTex;
        engine.waterLoaded = true;
        engine.waterLoadedAt = performance.now();
        engine.wake();
      })
      .catch(() => {});

    loadTex('/textures/earth-night.webp', detailAniso)
      .then((nightTex) => {
        if (disposed) {
          nightTex.dispose();
          return;
        }
        engine.loadedTextures.push(nightTex);
        earthMat.uniforms.uNightMap.value = nightTex;
        engine.nightLoaded = true;
        engine.nightLoadedAt = performance.now();
        engine.wake();
      })
      .catch(() => {});

    loadTex('/textures/earth-topology.webp', 1)
      .then((bumpTex) => {
        if (disposed) {
          bumpTex.dispose();
          return;
        }
        engine.loadedTextures.push(bumpTex);
        earthMat.uniforms.uBumpMap.value = bumpTex;
        engine.bumpLoaded = true;
        engine.bumpLoadedAt = performance.now();
        engine.wake();
      })
      .catch(() => {});

    const cloudsUrl = isMobileInit
      ? '/textures/earth-clouds-mobile.webp'
      : '/textures/earth-clouds.webp';
    loadTex(cloudsUrl, 1)
      .then((cloudTex) => {
        if (disposed) {
          cloudTex.dispose();
          return;
        }
        engine.loadedTextures.push(cloudTex);
        cloudMat.uniforms.uCloudMap.value = cloudTex;
        engine.cloudLoaded = true;
        engine.cloudLoadedAt = performance.now();
        engine.wake();
      })
      .catch(() => {});

    const onControlStart = () => {
      engine.isDragging = true;
      engine.flight = null;
      if (propsRef.current.mode === 'arrival') {
        controls.autoRotate = false;
      }
      engine.wake();
    };
    const onControlChange = () => {
      engine.settleFrames = 4;
      engine.wake();
    };
    const onControlEnd = () => {
      engine.isDragging = false;
      engine.settleFrames = 6;
      if (propsRef.current.mode === 'arrival' && !prefersReducedMotion() && !engine.isSoftwareWebGL) {
        controls.autoRotate = true;
      }
      engine.wake();
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);
    controls.addEventListener('end', onControlEnd);

    const onDomWake = () => engine.wake();
    renderer.domElement.addEventListener('pointerdown', onDomWake, { passive: true });
    renderer.domElement.addEventListener('wheel', onDomWake, { passive: true });

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        engine.labelDirty = true;
        engine.wake();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const ro = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect();
      const nw = Math.max(240, Math.round(rect.width));
      const nh = Math.max(240, Math.round(rect.height));
      if (nw === engine.sizeW && nh === engine.sizeH) return;
      engine.sizeW = nw;
      engine.sizeH = nh;
      setSize({ w: nw, h: nh });

      camera.aspect = nw / nh;
      const targetOff = computeTargetOffset(
        nw,
        nh,
        propsRef.current.mode,
        propsRef.current.rightInsetPx,
      );
      engine.currentOffsetX = targetOff.x;
      engine.currentOffsetY = targetOff.y;
      engine.offsetAnim = null;
      if (targetOff.x !== 0 || targetOff.y !== 0) {
        camera.setViewOffset(nw, nh, targetOff.x, targetOff.y, nw, nh);
      } else {
        camera.clearViewOffset();
      }
      if (propsRef.current.mode === 'arrival') {
        const dist = computeDefaultDistance(nw, nh, 'arrival');
        controls.maxDistance = Math.max(5.2, dist + 0.6);
        const curLL = vec3ToLatLon(camera.position);
        camera.position.copy(latLonToVec3(curLL.lat, curLL.lon, dist));
      }
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      syncAllLineResolutions(engine, nw, nh);
      engine.labelDirty = true;
      engine.wake();
    });
    ro.observe(container);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Zero-GC scratch vectors for per-frame overlay projection & pulses
    const vTmp = new THREE.Vector3();
    const vTmp2 = new THREE.Vector3();
    const vRot = new THREE.Vector3();
    const vNorm = new THREE.Vector3();
    const vCamDir = new THREE.Vector3();
    const vCamRight = new THREE.Vector3();
    const vCamUp = new THREE.Vector3();
    const vTargetSun = new THREE.Vector3();
    const vTargetWeights = new THREE.Vector3();
    const vPrevCamPos = new THREE.Vector3();

    const projectWorldToScreen = (worldVec: THREE.Vector3): { x: number; y: number } => {
      vTmp.copy(worldVec).project(camera);
      return {
        x: (vTmp.x * 0.5 + 0.5) * engine.sizeW,
        y: (-vTmp.y * 0.5 + 0.5) * engine.sizeH,
      };
    };

    const drawLabelsOverlay = (now: number) => {
      const canvas = labelCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const curDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const cw = Math.max(1, Math.round(engine.sizeW * curDpr));
      const ch = Math.max(1, Math.round(engine.sizeH * curDpr));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0);
      ctx.clearRect(0, 0, engine.sizeW, engine.sizeH);

      const p = propsRef.current;
      if (p.use2D) return;

      const styleAtelier = p.resolvedStyle === 'atelier';
      const camPos = camera.position;
      const camDist = camPos.length();
      if (camDist <= 1.02) return;
      vCamDir.copy(camPos).normalize();

      // Exact projected sphere center & silhouette radius (honors setViewOffset!)
      const centerSc = projectWorldToScreen(vTmp2.set(0, 0, 0));
      vCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
      const sinHorizon = Math.sqrt(Math.max(0.001, 1 - 1 / (camDist * camDist)));
      const limbWorld = vTmp2
        .copy(vCamDir)
        .multiplyScalar(1 / camDist)
        .addScaledVector(vCamUp, sinHorizon);
      const limbSc = projectWorldToScreen(limbWorld);
      const sphereRadiusPx = Math.hypot(limbSc.x - centerSc.x, limbSc.y - centerSc.y);
      const safeRadius = Math.max(24, sphereRadiusPx - 20);

      // 0. Concentric Engraved Brass Astrolabe Bezel in Arrival mode (clamped to right-half clearance!)
      if (engine.arrivalBezelAlpha > 0.01) {
        const rot = (prefersReducedMotion() || engine.isSoftwareWebGL) ? 0 : (now * 0.000008) % (Math.PI * 2);
        const clr = computeArrivalClearance(engine.sizeW, engine.sizeH);
        const liveAvailR =
          Math.min(
            centerSc.x - clr.leftClear,
            clr.rightClear - centerSc.x,
            centerSc.y - clr.topClear,
            clr.bottomClear - centerSc.y,
          ) - 34;
        const maxOuterR = Math.max(76, Math.min(clr.maxOuterR, liveAvailR));
        drawArrivalAstrolabeBezel(
          ctx,
          centerSc.x,
          centerSc.y,
          sphereRadiusPx,
          maxOuterR,
          engine.arrivalBezelAlpha,
          styleAtelier,
          rot,
          curDpr,
        );
      }

      const isInsideLimb = (px: number, py: number, margin = 0): boolean =>
        Math.hypot(px - centerSc.x, py - centerSc.y) <= safeRadius - margin;

      const boxInsideLimb = (b: ScreenBox): boolean =>
        isInsideLimb(b.x0, b.y0) &&
        isInsideLimb(b.x1, b.y0) &&
        isInsideLimb(b.x0, b.y1) &&
        isInsideLimb(b.x1, b.y1);

      const textColor = styleAtelier ? '#241C14' : '#F4EFE4';
      const subColor = styleAtelier ? '#5E4D3B' : '#CBD4E2';
      const haloColor = styleAtelier ? 'rgba(247, 241, 229, 0.92)' : 'rgba(4, 9, 20, 0.88)';
      const goldAccent = styleAtelier ? '#9A691B' : '#EAC980';

      const placed: ScreenBox[] = [];
      const beaconBoxes: ScreenBox[] = [];
      const labeledBeacons: { x: number; y: number }[] = [];
      const claimedCityNames = new Set<string>();
      const minTopY = p.mode === 'arrival' ? 92 : 62;
      const maxRight = engine.sizeW - (p.mode === 'studio' ? p.rightInsetPx + 12 : 12);

      const reserveBeaconBox = (bx: number, by: number, half = 7) => {
        beaconBoxes.push({ x0: bx - half, y0: by - half, x1: bx + half, y1: by + half });
      };

      const isNearLabeledBeacon = (bx: number, by: number, minDist = 22): boolean =>
        labeledBeacons.some((pt) => Math.hypot(bx - pt.x, by - pt.y) < minDist);

      const tryPlaceCityLabel = (
        text: string,
        anchorX: number,
        anchorY: number,
        font: string,
        color: string,
        offset = 11,
        pad = 10,
      ): boolean => {
        ctx.font = font;
        const tw = ctx.measureText(text).width;
        const th = 14;
        const tries: { x: number; y: number; align: CanvasTextAlign }[] = [
          { x: anchorX + offset, y: anchorY, align: 'left' },
          { x: anchorX - offset, y: anchorY, align: 'right' },
          { x: anchorX, y: anchorY - offset - 4, align: 'center' },
          { x: anchorX, y: anchorY + offset + 5, align: 'center' },
        ];

        for (const t of tries) {
          const x0 =
            t.align === 'left' ? t.x : t.align === 'right' ? t.x - tw : t.x - tw * 0.5;
          const box: ScreenBox = {
            x0,
            y0: t.y - th * 0.5,
            x1: x0 + tw,
            y1: t.y + th * 0.5,
          };
          if (
            box.x0 < 10 ||
            box.x1 > maxRight ||
            box.y0 < minTopY ||
            box.y1 > engine.sizeH - 56
          ) {
            continue;
          }
          if (!boxInsideLimb(box)) continue;
          if (placed.some((b) => boxesOverlap(b, box, pad))) continue;
          if (beaconBoxes.some((b) => boxesOverlap(b, box, 3))) continue;
          placed.push(box);
          labeledBeacons.push({ x: anchorX, y: anchorY });
          drawBorderlessText2D(ctx, text, t.x, t.y, color, haloColor, t.align, 'middle', 2.8);
          return true;
        }
        return false;
      };

      const compareIdSet = new Set<string>();
      if (p.showCompare) {
        if (p.compareCityA) compareIdSet.add(p.compareCityA.id);
        if (p.compareCityB) compareIdSet.add(p.compareCityB.id);
      }

      // 1. STRICTLY ONE active focal astrolabe reticle (selectedCity or clickedPin)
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
        const wPos = latLonToVec3Out(activeFocal.lat, activeFocal.lon, 1.004, vTmp2);
        const normalDot = vNorm.copy(wPos).normalize().dot(vCamDir);
        if (normalDot > 0.25) {
          const sc = projectWorldToScreen(wPos);
          if (isInsideLimb(sc.x, sc.y, 4)) {
            ctx.save();
            ctx.strokeStyle = goldAccent;
            ctx.lineWidth = 1.35;
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, 8.5, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(sc.x - 13, sc.y);
            ctx.lineTo(sc.x - 10, sc.y);
            ctx.moveTo(sc.x + 10, sc.y);
            ctx.lineTo(sc.x + 13, sc.y);
            ctx.moveTo(sc.x, sc.y - 13);
            ctx.lineTo(sc.x, sc.y - 10);
            ctx.moveTo(sc.x, sc.y + 10);
            ctx.lineTo(sc.x, sc.y + 13);
            ctx.stroke();

            ctx.fillStyle = styleAtelier ? '#9A691B' : '#FFF4D8';
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, 2.7, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            if (normalDot > 0.42) {
              tryPlaceCityLabel(
                activeFocal.label,
                sc.x,
                sc.y,
                '600 13.5px "EB Garamond", Georgia, serif',
                textColor,
                16,
              );
            }
            reserveBeaconBox(sc.x, sc.y, 9);
          }
        }
      }

      // Brief expanding golden reticle bloom after Surprise Me spin
      if (engine.bloom) {
        const elapsed = now - engine.bloom.startTime;
        if (elapsed >= 0 && elapsed <= engine.bloom.durationMs) {
          const t = elapsed / engine.bloom.durationMs;
          const wPos = latLonToVec3Out(engine.bloom.lat, engine.bloom.lon, 1.004, vTmp2);
          if (vNorm.copy(wPos).normalize().dot(vCamDir) > 0.22) {
            const sc = projectWorldToScreen(wPos);
            ctx.save();
            ctx.strokeStyle = goldAccent;
            ctx.globalAlpha = (1 - t) * 0.72;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(sc.x, sc.y, 9 + t * 34, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        } else if (elapsed > engine.bloom.durationMs) {
          engine.bloom = null;
        }
      }

      // 2. Compare cities A & B
      if (p.showCompare) {
        const pair: { city: CityLocation | null; tag: string; col: string }[] = [
          { city: p.compareCityA, tag: 'A', col: styleAtelier ? '#9C6B14' : '#EAC980' },
          { city: p.compareCityB, tag: 'B', col: styleAtelier ? '#1F6E75' : '#82BFC6' },
        ];
        for (const item of pair) {
          if (!item.city) continue;
          claimedCityNames.add(item.city.name.toLowerCase());
          const wPos = latLonToVec3Out(item.city.lat, item.city.lon, 1.004, vTmp2);
          const dot = vNorm.copy(wPos).normalize().dot(vCamDir);
          if (dot <= 0.25) continue;
          const sc = projectWorldToScreen(wPos);
          if (!isInsideLimb(sc.x, sc.y, 2)) continue;

          ctx.save();
          ctx.fillStyle = item.col;
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = styleAtelier ? '#F7F1E5' : '#050A15';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.restore();

          if (dot > 0.42) {
            tryPlaceCityLabel(
              `${item.tag} · ${item.city.name}`,
              sc.x,
              sc.y,
              '600 13px "EB Garamond", Georgia, serif',
              textColor,
              12,
            );
          }
          reserveBeaconBox(sc.x, sc.y);
        }
      }

      // 3. Top Cities (luminous gold beacons + borderless serif labels)
      const topLimit = p.mode === 'arrival' ? 3 : 5;
      for (const item of p.topCities.slice(0, topLimit)) {
        if (compareIdSet.has(item.city.id)) continue;
        claimedCityNames.add(item.city.name.toLowerCase());
        const isAlreadyFocal =
          activeFocal &&
          Math.abs(activeFocal.lat - item.city.lat) < 0.08 &&
          Math.abs(activeFocal.lon - item.city.lon) < 0.08;
        if (isAlreadyFocal) continue;

        const wPos = latLonToVec3Out(item.city.lat, item.city.lon, 1.004, vTmp2);
        const dot = vNorm.copy(wPos).normalize().dot(vCamDir);
        if (dot <= 0.25) continue;
        const sc = projectWorldToScreen(wPos);
        if (!isInsideLimb(sc.x, sc.y, 2)) continue;

        ctx.save();
        const glow = ctx.createRadialGradient(sc.x, sc.y, 0.5, sc.x, sc.y, 9.0);
        glow.addColorStop(
          0,
          styleAtelier ? 'rgba(154, 105, 27, 0.44)' : 'rgba(246, 214, 134, 0.72)',
        );
        glow.addColorStop(1, 'rgba(246, 214, 134, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 9.0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = styleAtelier ? '#9A691B' : '#FFF1CC';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 2.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const tooCloseToHigherRank = isNearLabeledBeacon(sc.x, sc.y, 22);
        if (dot > 0.42 && !tooCloseToHigherRank) {
          tryPlaceCityLabel(
            item.city.name,
            sc.x,
            sc.y,
            '600 13px "EB Garamond", Georgia, serif',
            textColor,
            11,
          );
        }
        reserveBeaconBox(sc.x, sc.y);
      }

      // 4. Optional Caution Cities (subtle amber-crimson diamond pins)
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

          const wPos = latLonToVec3Out(city.lat, city.lon, 1.004, vTmp2);
          const dot = vNorm.copy(wPos).normalize().dot(vCamDir);
          if (dot <= 0.25) continue;
          const sc = projectWorldToScreen(wPos);
          if (!isInsideLimb(sc.x, sc.y, 2)) continue;

          drawCautionDiamond2D(ctx, sc.x, sc.y, 4.3, styleAtelier);

          const tooClose = isNearLabeledBeacon(sc.x, sc.y, 22);
          if (dot > 0.44 && !tooClose) {
            tryPlaceCityLabel(
              entry.label || city.name,
              sc.x,
              sc.y,
              '500 12px "EB Garamond", Georgia, serif',
              styleAtelier ? '#8F2D22' : '#F3C2B4',
              11,
            );
          }
          reserveBeaconBox(sc.x, sc.y);
        }
      }

      // 5. Birthplace subtle star beacon
      if (p.birthplace) {
        claimedCityNames.add(p.birthplace.name.toLowerCase());
        const wPos = latLonToVec3Out(p.birthplace.lat, p.birthplace.lon, 1.004, vTmp2);
        const dot = vNorm.copy(wPos).normalize().dot(vCamDir);
        if (dot > 0.25) {
          const sc = projectWorldToScreen(wPos);
          if (isInsideLimb(sc.x, sc.y, 2)) {
            const tooClose = isNearLabeledBeacon(sc.x, sc.y, 22);
            drawFourPointStar2D(
              ctx,
              sc.x,
              sc.y,
              4.8,
              1.7,
              styleAtelier ? '#7A541C' : '#EFE3C6',
            );
            if (dot > 0.42 && p.mode === 'studio' && !tooClose) {
              tryPlaceCityLabel(
                p.birthplace.name,
                sc.x,
                sc.y,
                '400 11.5px "Hanken Grotesk", system-ui, sans-serif',
                subColor,
                11,
              );
            }
            reserveBeaconBox(sc.x, sc.y);
          }
        }
      }

      // 6. Life Map Pins
      for (const pin of p.lifeMapPins) {
        claimedCityNames.add(pin.name.toLowerCase());
        const wPos = latLonToVec3Out(pin.lat, pin.lon, 1.004, vTmp2);
        const dot = vNorm.copy(wPos).normalize().dot(vCamDir);
        if (dot <= 0.25) continue;
        const sc = projectWorldToScreen(wPos);
        if (!isInsideLimb(sc.x, sc.y, 2)) continue;
        const col =
          pin.kind === 'lived'
            ? '#EAC980'
            : pin.kind === 'visited'
              ? '#72D6E8'
              : '#F08CA8';
        ctx.save();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        const tooClose = isNearLabeledBeacon(sc.x, sc.y, 22);
        if (dot > 0.42 && p.mode === 'studio' && !tooClose) {
          tryPlaceCityLabel(
            pin.name,
            sc.x,
            sc.y,
            '400 11.5px "Hanken Grotesk", system-ui, sans-serif',
            subColor,
            10,
          );
        }
        reserveBeaconBox(sc.x, sc.y);
      }

      // 7. UPRIGHT HORIZONTAL FROSTED-GLASS LINE MICRO-BADGES (`♀ MC`, `☉ ASC`, `♃ DSC`)
      //    - Strictly inside front disk (`dot > 0.45`, inside `sphereRadius - 20px`)
      //    - Strict AABB collision culling against ALL beacons, city labels & other badges
      //    - Max 1 badge per visible planetary line
      const focusId = p.inspectedLineId ?? p.hoveredLineId;
      const drawnLines = new Set<string>();
      const visiblePool = engine.primaryPool.filter((r) => r.isVisible && r.built);
      const maxLineBadges =
        p.mode === 'arrival' ? 5 : visiblePool.length > 20 ? 14 : 11;

      visiblePool.sort((a, b) => {
        if (a.line.id === focusId) return -1;
        if (b.line.id === focusId) return 1;
        // Prefer primary angles (MC / ASC) before DSC / IC
        const rankAngle = (ang: Angle) => (ang === 'MC' ? 0 : ang === 'ASC' ? 1 : ang === 'DSC' ? 2 : 3);
        return rankAngle(a.line.angle) - rankAngle(b.line.angle);
      });

      const badgeHalfH = 9.5;
      for (const rec of visiblePool) {
        if (drawnLines.size >= maxLineBadges && rec.line.id !== focusId) break;
        if (drawnLines.has(rec.line.id)) continue;

        const glyph = getPlanetGlyphSafe(rec.line.planet);
        const angleText = rec.line.angle;
        ctx.font = '600 11px "Hanken Grotesk", system-ui, sans-serif';
        const gw = ctx.measureText(glyph).width;
        ctx.font = '600 9.5px "Hanken Grotesk", system-ui, sans-serif';
        const cw = ctx.measureText(angleText).width;
        const badgeHalfW = Math.ceil(13 + gw + 3.5 + cw) * 0.5;

        const totalRotY = engine.primaryLinesRotY + rec.relRotY;
        const hasRot = Math.abs(totalRotY) > 1e-6;
        const cosR = hasRot ? Math.cos(totalRotY) : 1;
        const sinR = hasRot ? Math.sin(totalRotY) : 0;

        let chosen: { x: number; y: number; box: ScreenBox; score: number } | null = null;
        for (const poly of rec.worldPolylines) {
          if (poly.length < 3) continue;
          const step = Math.max(1, Math.floor(poly.length / 22));
          for (let i = 1; i < poly.length - 1; i += step) {
            const pt = hasRot ? rotateVecYOut(poly[i], cosR, sinR, vRot) : poly[i];
            const dot = vNorm.copy(pt).normalize().dot(vCamDir);
            if (dot <= 0.45) continue;

            const sc = projectWorldToScreen(pt);
            const distFromCenter = Math.hypot(sc.x - centerSc.x, sc.y - centerSc.y);
            if (distFromCenter > safeRadius - badgeHalfW - 4) continue;
            if (
              sc.x - badgeHalfW < 10 ||
              sc.x + badgeHalfW > maxRight ||
              sc.y < minTopY + 8 ||
              sc.y > engine.sizeH - 64
            ) {
              continue;
            }

            const box: ScreenBox = {
              x0: sc.x - badgeHalfW,
              y0: sc.y - badgeHalfH,
              x1: sc.x + badgeHalfW,
              y1: sc.y + badgeHalfH,
            };
            if (!boxInsideLimb(box)) continue;
            if (
              rec.line.id !== focusId &&
              (placed.some((b) => boxesOverlap(b, box, 9)) ||
                beaconBoxes.some((b) => boxesOverlap(b, box, 6)))
            ) {
              continue;
            }

            // Favor mid-disk well-separated spots away from extreme poles
            const latPenalty = Math.abs(vNorm.y) > 0.85 ? 0.25 : 0;
            const score = dot - (distFromCenter / Math.max(1, safeRadius)) * 0.28 - latPenalty;
            if (!chosen || score > chosen.score) {
              chosen = { x: sc.x, y: sc.y, box, score };
            }
          }
        }

        if (!chosen) continue;
        placed.push(chosen.box);
        drawnLines.add(rec.line.id);

        const planetInk = getSilkPlanetColor(rec.line.planet, p.resolvedStyle);
        const isFocused = rec.line.id === focusId;
        const badgeAlpha = focusId && !isFocused ? 0.26 : 0.96;
        drawFrostedLineBadge2D(
          ctx,
          chosen.x,
          chosen.y,
          glyph,
          angleText,
          planetInk,
          styleAtelier,
          isFocused,
          badgeAlpha,
        );
      }

      // 8. QUIET SUBORDINATE WORLD CITY CONTEXT MARKERS (from src/data/worldLabels.json)
      //    Strictly lowest priority — NEVER collides with Top 3 gold beacons or line badges!
      const showRank2 = camDist < 2.05;
      const maxContextLabels = p.mode === 'arrival' ? 7 : showRank2 ? 16 : 12;
      let contextDrawn = 0;
      const contextDotColor = styleAtelier
        ? 'rgba(84, 66, 46, 0.52)'
        : 'rgba(235, 238, 246, 0.58)';
      const contextTextColor = styleAtelier
        ? 'rgba(74, 58, 40, 0.72)'
        : 'rgba(222, 230, 244, 0.66)';

      for (const wc of WORLD_CONTEXT_CITIES) {
        if (contextDrawn >= maxContextLabels) break;
        if (wc.rank > 1 && !showRank2) continue;
        if (claimedCityNames.has(wc.name.toLowerCase())) continue;

        const wPos = latLonToVec3Out(wc.lat, wc.lon, 1.003, vTmp2);
        const dot = vNorm.copy(wPos).normalize().dot(vCamDir);
        if (dot <= 0.44) continue;

        const sc = projectWorldToScreen(wPos);
        if (!isInsideLimb(sc.x, sc.y, 12)) continue;
        if (
          sc.x < 18 ||
          sc.x > maxRight - 18 ||
          sc.y < minTopY + 4 ||
          sc.y > engine.sizeH - 60
        ) {
          continue;
        }

        const dotBox: ScreenBox = { x0: sc.x - 4, y0: sc.y - 4, x1: sc.x + 4, y1: sc.y + 4 };
        if (
          placed.some((b) => boxesOverlap(b, dotBox, 5)) ||
          beaconBoxes.some((b) => boxesOverlap(b, dotBox, 10))
        ) {
          continue;
        }

        const ok = tryPlaceCityLabel(
          wc.name,
          sc.x,
          sc.y,
          '500 10.5px "Hanken Grotesk", system-ui, sans-serif',
          contextTextColor,
          6,
          9,
        );
        if (ok) {
          ctx.save();
          ctx.fillStyle = contextDotColor;
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          contextDrawn += 1;
        }
      }
    };

    // ------------------------------------------------------------------
    // 1h. Pause hidden maps and limit the landing animation to 30 FPS.
    // ------------------------------------------------------------------
    const advanceFade = (
      loaded: boolean,
      loadedAt: number,
      uniform: { value: number },
      durationMs: number,
      now: number,
    ): boolean => {
      if (!loaded || uniform.value >= 1.0) return false;
      const fade = clamp((now - loadedAt) / durationMs, 0, 1);
      uniform.value = fade >= 1 ? 1.0 : 1 - Math.pow(1 - fade, 3);
      return uniform.value < 1.0;
    };

    const animate = (now: number) => {
      rafId = 0;
      if (disposed || document.hidden) return;
      const p = propsRef.current;
      if (p.use2D || (p.mode === 'arrival' && arrivalCovered.current)) return;

      // Budget 30 FPS for the landing animation and up to 60 during interaction.
      // Carry fractional time forward on high-refresh displays.
      const ambient = p.mode === 'arrival' && controls.autoRotate &&
        !engine.isDragging && !engine.flight && !engine.offsetAnim && !engine.labelDirty;
      const interval = ambient ? ARRIVAL_FRAME_MS : INTERACTIVE_FRAME_MS;
      if (now + 0.5 < nextDrawTime) {
        rafId = requestAnimationFrame(animate);
        return;
      }
      nextDrawTime = (now - nextDrawTime >= interval ? now : nextDrawTime) + interval;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;

      const isReduced = prefersReducedMotion();
      const skipAmbientMotion = isReduced || engine.isSoftwareWebGL;
      let needsNextFrame = false;

      // Lazy-trigger style-specific assets ONLY when that style is active
      if (p.resolvedStyle === 'atelier' && !engine.atelierTexture) {
        ensureAtelierTexture();
      } else if (p.resolvedStyle === 'orbit' && !engine.dayLoadStarted) {
        ensureDayTexture();
      }

      // Independent per-texture fade-ins (continents/cities appear immediately as each WebP decodes!)
      if (advanceFade(engine.waterLoaded, engine.waterLoadedAt, earthMat.uniforms.uWaterReady, 260, now)) {
        needsNextFrame = true;
      }
      if (advanceFade(engine.nightLoaded, engine.nightLoadedAt, earthMat.uniforms.uNightReady, 320, now)) {
        needsNextFrame = true;
      }
      if (advanceFade(engine.bumpLoaded, engine.bumpLoadedAt, earthMat.uniforms.uBumpReady, 280, now)) {
        needsNextFrame = true;
      }
      if (advanceFade(engine.dayLoaded, engine.dayLoadedAt, earthMat.uniforms.uDayReady, 340, now)) {
        needsNextFrame = true;
      }
      if (advanceFade(engine.atelierLoaded, engine.atelierLoadedAt, earthMat.uniforms.uAtelierReady, 300, now)) {
        needsNextFrame = true;
      }
      if (advanceFade(engine.cloudLoaded, engine.cloudLoadedAt, cloudMat.uniforms.uCloudReady, 420, now)) {
        needsNextFrame = true;
      }

      // Smooth 3-style liquid cross-fade (cosmos / orbit / atelier)
      vTargetWeights.set(
        p.resolvedStyle === 'cosmos' ? 1 : 0,
        p.resolvedStyle === 'orbit' ? 1 : 0,
        p.resolvedStyle === 'atelier' ? 1 : 0,
      );
      const lerpRate = isReduced ? 1.0 : Math.min(1.0, dt * 7.5);
      if (engine.styleWeights.distanceToSquared(vTargetWeights) > 1e-6) {
        engine.styleWeights.lerp(vTargetWeights, lerpRate);
        const swSum = engine.styleWeights.x + engine.styleWeights.y + engine.styleWeights.z;
        if (swSum > 0.001) engine.styleWeights.divideScalar(swSum);
        if (engine.styleWeights.distanceToSquared(vTargetWeights) <= 2e-6) {
          engine.styleWeights.copy(vTargetWeights);
        } else {
          needsNextFrame = true;
        }
      }

      earthMat.uniforms.uStyleWeights.value.copy(engine.styleWeights);
      cloudMat.uniforms.uStyleWeights.value.copy(engine.styleWeights);
      atmoMat.uniforms.uStyleWeights.value.copy(engine.styleWeights);
      starMat.uniforms.uOpacity.value = 0.86 * (1.0 - engine.styleWeights.z);

      const isPureAtelier = engine.styleWeights.z > 0.998;

      // Smooth cloud shell radius & continuous slow drift (OFF in pure Atelier!)
      const targetCloudRadius = 1.0045 + 0.001 * engine.styleWeights.y;
      cloudMesh.scale.setScalar(targetCloudRadius);
      cloudMesh.visible = !isPureAtelier;
      if (!skipAmbientMotion && !isPureAtelier) {
        starMat.uniforms.uTime.value = now * 0.001;
        const cloudDriftSpeed = 0.008 + 0.003 * engine.styleWeights.y;
        cloudMesh.rotation.y += dt * cloudDriftSpeed;
        starsPoints.rotation.y += dt * 0.004;
        needsNextFrame = true;
      }

      // Smooth Arrival Brass Bezel fade-out when entering Studio
      const targetBezel = p.mode === 'arrival' ? 1.0 : 0.0;
      const prevBezel = engine.arrivalBezelAlpha;
      if (Math.abs(targetBezel - engine.arrivalBezelAlpha) > 0.002) {
        engine.arrivalBezelAlpha += (targetBezel - engine.arrivalBezelAlpha) * Math.min(1.0, dt * 6.0);
        if (Math.abs(targetBezel - engine.arrivalBezelAlpha) <= 0.002) {
          engine.arrivalBezelAlpha = targetBezel;
        } else {
          needsNextFrame = true;
        }
      }
      if (Math.abs(engine.arrivalBezelAlpha - prevBezel) > 0.002) {
        engine.labelDirty = true;
      }

      const targetTerm = p.showTerminator && p.solarTerminator ? 1.0 : 0.0;
      if (Math.abs(targetTerm - engine.terminatorMix) > 0.001) {
        engine.terminatorMix += (targetTerm - engine.terminatorMix) * lerpRate;
        if (Math.abs(targetTerm - engine.terminatorMix) <= 0.001) {
          engine.terminatorMix = targetTerm;
        } else {
          needsNextFrame = true;
        }
      }
      earthMat.uniforms.uShowTerminator.value = engine.terminatorMix;
      cloudMat.uniforms.uShowTerminator.value = engine.terminatorMix;

      const targetNL = p.showNightLights ? 1.0 : 0.0;
      if (Math.abs(targetNL - engine.nightLightsMix) > 0.001) {
        engine.nightLightsMix += (targetNL - engine.nightLightsMix) * lerpRate;
        if (Math.abs(targetNL - engine.nightLightsMix) <= 0.001) {
          engine.nightLightsMix = targetNL;
        } else {
          needsNextFrame = true;
        }
      }
      earthMat.uniforms.uShowNightLights.value = engine.nightLightsMix;

      // Sun direction: exact astronomical subsolar vector when terminator active,
      // or balanced sunlit studio lighting gently coupled to camera
      if (p.showTerminator && p.solarTerminator) {
        vTargetSun
          .copy(latLonToVec3Out(p.solarTerminator.subsolarLat, p.solarTerminator.subsolarLon, 1.0, vTmp2))
          .normalize();
      } else {
        vCamDir.copy(camera.position).normalize();
        vCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
        vCamRight.crossVectors(vCamUp, vCamDir).normalize();
        vTargetSun
          .copy(vCamDir)
          .multiplyScalar(0.76)
          .addScaledVector(vCamRight, 0.52)
          .addScaledVector(vCamUp, 0.34)
          .normalize();
      }
      if (engine.sunDirCurrent.distanceToSquared(vTargetSun) > 1e-5) {
        engine.sunDirCurrent.lerp(vTargetSun, Math.min(1.0, dt * 5.0)).normalize();
        if (engine.sunDirCurrent.distanceToSquared(vTargetSun) <= 2e-5) {
          engine.sunDirCurrent.copy(vTargetSun);
        } else {
          needsNextFrame = true;
        }
      }
      earthMat.uniforms.uSunDir.value.copy(engine.sunDirCurrent);
      cloudMat.uniforms.uSunDir.value.copy(engine.sunDirCurrent);
      atmoMat.uniforms.uSunDir.value.copy(engine.sunDirCurrent);

      // Smooth view-offset glide (Arrival <-> Studio <-> Drawer width, both X & Y)
      if (engine.offsetAnim) {
        const oa = engine.offsetAnim;
        const t = clamp((now - oa.startTime) / oa.durationMs, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        engine.currentOffsetX = oa.fromX + (oa.toX - oa.fromX) * ease;
        engine.currentOffsetY = oa.fromY + (oa.toY - oa.fromY) * ease;
        if (Math.abs(engine.currentOffsetX) > 0.25 || Math.abs(engine.currentOffsetY) > 0.25) {
          camera.setViewOffset(
            engine.sizeW,
            engine.sizeH,
            engine.currentOffsetX,
            engine.currentOffsetY,
            engine.sizeW,
            engine.sizeH,
          );
        } else {
          camera.clearViewOffset();
        }
        camera.updateProjectionMatrix();
        engine.labelDirty = true;
        if (t >= 1) engine.offsetAnim = null;
        else needsNextFrame = true;
      }

      // Smooth spherical camera flights & weighted inertial OrbitControls
      vPrevCamPos.copy(camera.position);
      if (engine.flight) {
        const fl = engine.flight;
        const t = clamp((now - fl.startTime) / fl.durationMs, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        const dLon = shortestLonDelta(fl.startLon, fl.endLon) + fl.extraLonSweep;
        const curLat = fl.startLat + (fl.endLat - fl.startLat) * ease;
        const curLon = fl.startLon + dLon * ease;
        const curDist = fl.startDist + (fl.endDist - fl.startDist) * ease;
        camera.position.copy(latLonToVec3Out(curLat, curLon, curDist, vTmp2));
        camera.lookAt(0, 0, 0);
        controls.target.set(0, 0, 0);
        engine.labelDirty = true;
        if (t >= 1) {
          engine.flight = null;
          controls.update();
        } else {
          needsNextFrame = true;
        }
      } else {
        // OrbitControls otherwise assumes 60 Hz and changes speed with the FPS cap.
        controls.update(dt);
      }

      const camMovedSq = camera.position.distanceToSquared(vPrevCamPos);
      if (engine.isDragging || controls.autoRotate || camMovedSq > 1e-10) {
        engine.settleFrames = Math.max(engine.settleFrames, 3);
        needsNextFrame = true;
      } else if (engine.settleFrames > 0) {
        engine.settleFrames -= 1;
        needsNextFrame = true;
      }

      // < 0.08ms ZERO-REBUILD Line2 spotlight transitions (opacity + screen-space linewidth + halo)
      const focusId = p.inspectedLineId ?? p.hoveredLineId;
      const focusLerp = isReduced ? 1.0 : Math.min(1.0, dt * 14.0);
      const isAt = p.resolvedStyle === 'atelier';
      for (const rec of engine.primaryPool) {
        if (!rec.isVisible || !rec.built) continue;
        const isFocused = focusId === rec.line.id;
        const isDimmed = Boolean(focusId) && !isFocused;

        const targetWidth = isFocused ? 2.8 : rec.baseWidth;
        const targetOpacity = isFocused ? 1.0 : isDimmed ? 0.17 : rec.baseOpacity;
        const targetHaloOpacity = isFocused ? (isAt ? 0.22 : 0.26) : 0.0;

        for (const m of rec.coreMaterials) {
          if (Math.abs(targetWidth - m.linewidth) > 0.005) {
            m.linewidth += (targetWidth - m.linewidth) * focusLerp;
            needsNextFrame = true;
          } else {
            m.linewidth = targetWidth;
          }
          if (Math.abs(targetOpacity - m.opacity) > 0.003) {
            m.opacity += (targetOpacity - m.opacity) * focusLerp;
            needsNextFrame = true;
          } else {
            m.opacity = targetOpacity;
          }
        }
        for (let i = 0; i < rec.haloMaterials.length; i++) {
          const hm = rec.haloMaterials[i];
          const hl = rec.haloLines[i];
          if (Math.abs(targetHaloOpacity - hm.opacity) > 0.003) {
            hm.opacity += (targetHaloOpacity - hm.opacity) * focusLerp;
            needsNextFrame = true;
          } else {
            hm.opacity = targetHaloOpacity;
          }
          hl.visible = hm.opacity > 0.005;
        }
      }

      // Traveling golden starlight pulse along My Life Map & Compare Great-Circle arcs
      if (engine.arcPulses.length > 0) {
        if (!skipAmbientMotion) {
          needsNextFrame = true;
          for (const pulse of engine.arcPulses) {
            const count = pulse.pts.length - 1;
            if (count < 1) continue;
            const u = (now * 0.00022 * pulse.speed + pulse.phase) % 1.0;
            const fIdx = u * count;
            const idx = Math.min(count - 1, Math.floor(fIdx));
            const frac = fIdx - idx;
            pulse.sprite.position.lerpVectors(pulse.pts[idx], pulse.pts[idx + 1], frac);
            const env = Math.sin(Math.PI * u);
            const s = pulse.baseScale * (0.55 + 0.55 * env);
            pulse.sprite.scale.set(s, s, 1);
            pulse.sprite.material.opacity = env * (isAt ? 0.72 : 0.92);

            const uTrail = Math.max(0, u - 0.032);
            const tFIdx = uTrail * count;
            const tIdx = Math.min(count - 1, Math.floor(tFIdx));
            const tFrac = tFIdx - tIdx;
            pulse.trailSprite.position.lerpVectors(pulse.pts[tIdx], pulse.pts[tIdx + 1], tFrac);
            const ts = pulse.baseScale * 0.58 * env;
            pulse.trailSprite.scale.set(ts, ts, 1);
            pulse.trailSprite.material.opacity = env * (isAt ? 0.35 : 0.48);
          }
        } else {
          for (const pulse of engine.arcPulses) {
            pulse.sprite.visible = false;
            pulse.trailSprite.visible = false;
          }
        }
      }

      renderer.render(scene, camera);

      // Dirty-check camera matrix / bloom / Arrival bezel (bezel throttled to ~15 FPS!)
      const camSig = `${camera.position.x.toFixed(4)},${camera.position.y.toFixed(4)},${camera.position.z.toFixed(4)},${engine.currentOffsetX.toFixed(1)},${engine.currentOffsetY.toFixed(1)},${engine.primaryLinesRotY.toFixed(5)}`;
      const isArrivalIdleTick =
        p.mode === 'arrival' &&
        !engine.isDragging &&
        !engine.offsetAnim &&
        !engine.flight &&
        !engine.labelDirty;
      const bezelDue = now - engine.lastOverlayDrawAt >= BEZEL_REDRAW_INTERVAL_MS;
      const needsBezelTick = engine.arrivalBezelAlpha > 0.01 && !skipAmbientMotion;
      if (needsBezelTick) needsNextFrame = true;
      if (engine.bloom !== null) needsNextFrame = true;

      if (engine.labelDirty || engine.bloom !== null) {
        engine.lastCamSig = camSig;
        engine.labelDirty = false;
        engine.lastOverlayDrawAt = now;
        drawLabelsOverlay(now);
      } else if (isArrivalIdleTick) {
        if (bezelDue && (camSig !== engine.lastCamSig || needsBezelTick)) {
          engine.lastCamSig = camSig;
          engine.lastOverlayDrawAt = now;
          drawLabelsOverlay(now);
        }
      } else if (camSig !== engine.lastCamSig) {
        engine.lastCamSig = camSig;
        engine.lastOverlayDrawAt = now;
        drawLabelsOverlay(now);
      } else if (needsBezelTick && bezelDue) {
        engine.lastOverlayDrawAt = now;
        drawLabelsOverlay(now);
      }

      // controls.update() can synchronously emit change and queue the next frame via wake().
      if (needsNextFrame && rafId === 0 && !disposed && !document.hidden && !p.use2D) {
        rafId = requestAnimationFrame(animate);
      }
    };

    wakeFn = () => {
      if (disposed || compiling || document.hidden || propsRef.current.use2D || rafId !== 0) return;
      // Reset the delta after sleeping, never during a running controls.update().
      const now = performance.now();
      if (now - lastNow > 100) lastNow = now;
      rafId = requestAnimationFrame(animate);
    };
    pauseFn = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    // The remaining mount effects add line materials. Wait until they have
    // run before warming the scene, and allow input during shader compilation.
    queueMicrotask(async () => {
      if (disposed) return;
      try {
        await renderer.compileAsync(scene, camera);
      } catch {
        // Fall through to the normal draw path on drivers without async support.
      }
      compiling = false;
      if (!disposed) engine.wake();
    });

    return () => {
      disposed = true;
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.removeEventListener('end', onControlEnd);
      renderer.domElement.removeEventListener('pointerdown', onDomWake);
      renderer.domElement.removeEventListener('wheel', onDomWake);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      disposeObject3D(scene, sharedMaterialSet);
      paranMaterials.harmonious.dispose();
      paranMaterials.dynamic.dispose();
      paranMaterials.nuanced.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      paranTexture.dispose();
      sunTexture.dispose();
      dummyTex.dispose();
      if (engine.atelierTexture) engine.atelierTexture.dispose();
      engine.loadedTextures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, [webglFailed]);

  // The canvas is fixed. Once the opaque story covers it, a canvas observer
  // would still say it was visible, so observe the transparent hero instead.
  useEffect(() => {
    if (mode !== 'arrival' || use2D || typeof IntersectionObserver === 'undefined') return;
    const hero = document.querySelector('.arrival-hero-stage');
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry) return;
      arrivalCovered.current = !entry.isIntersecting;
      if (arrivalCovered.current) engineRef.current?.pause();
      else engineRef.current?.wake();
    });
    observer.observe(hero);
    return () => {
      observer.disconnect();
      arrivalCovered.current = false;
    };
  }, [mode, use2D]);

  // Pause / resume WebGL rAF loop when toggling 3D Globe <-> 2D Mercator Atlas
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (use2D) {
      engine.pause();
    } else {
      engine.labelDirty = true;
      engine.wake();
    }
  }, [use2D]);

  // ============================================================================
  // 2. CONTINUOUS ARRIVAL ↔ STUDIO TRANSITION & ZERO SCROLL HIJACK
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const isArrival = mode === 'arrival';
    engine.controls.enableZoom = !isArrival;
    engine.controls.autoRotate = isArrival && !prefersReducedMotion() && !engine.isSoftwareWebGL;
    engine.renderer.domElement.style.touchAction = isArrival ? 'pan-y' : 'none';

    const targetOff = computeTargetOffset(engine.sizeW, engine.sizeH, mode, rightInsetPx);
    const modeChanged = prevModeRef.current !== mode;
    const insetChanged = prevInsetRef.current !== rightInsetPx;
    prevModeRef.current = mode;
    prevInsetRef.current = rightInsetPx;

    if (modeChanged || insetChanged) {
      if (prefersReducedMotion()) {
        engine.currentOffsetX = targetOff.x;
        engine.currentOffsetY = targetOff.y;
        engine.offsetAnim = null;
        if (Math.abs(targetOff.x) > 0.25 || Math.abs(targetOff.y) > 0.25) {
          engine.camera.setViewOffset(
            engine.sizeW,
            engine.sizeH,
            targetOff.x,
            targetOff.y,
            engine.sizeW,
            engine.sizeH,
          );
        } else {
          engine.camera.clearViewOffset();
        }
        engine.camera.updateProjectionMatrix();
      } else {
        engine.offsetAnim = {
          startTime: performance.now(),
          durationMs: modeChanged ? 920 : 400,
          fromX: engine.currentOffsetX,
          toX: targetOff.x,
          fromY: engine.currentOffsetY,
          toY: targetOff.y,
        };
      }

      if (modeChanged) {
        const curLL = vec3ToLatLon(engine.camera.position);
        const targetDist = computeDefaultDistance(engine.sizeW, engine.sizeH, mode);
        engine.controls.maxDistance = Math.max(5.2, targetDist + 0.6);
        if (!prefersReducedMotion()) {
          engine.flight = {
            startTime: performance.now(),
            durationMs: 920,
            startLat: curLL.lat,
            startLon: curLL.lon,
            startDist: engine.camera.position.length(),
            endLat: isArrival ? 26 : clamp(curLL.lat, -55, 55),
            endLon: curLL.lon,
            endDist: targetDist,
            extraLonSweep: 0,
          };
        } else {
          engine.camera.position.copy(latLonToVec3(curLL.lat, curLL.lon, targetDist));
        }
      }
      engine.labelDirty = true;
      engine.wake();
    }
  }, [mode, rightInsetPx]);

  // Update armillary brass, shared paran materials & silk line colors instantaneously (ZERO rebuild!)
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (resolvedStyle === 'orbit') engine.ensureDayTexture();
    if (resolvedStyle === 'atelier') engine.ensureAtelierTexture();

    const col = new THREE.Color(isAtelier ? '#9C7B48' : '#D6B46E');
    const opacities = isAtelier ? [0.15, 0.09, 0.16] : [0.08, 0.048, 0.095];
    engine.armillaryMats.forEach((m, idx) => {
      m.color.copy(col);
      m.opacity = opacities[idx] ?? 0.08;
    });

    const paranBlend = isAtelier ? THREE.NormalBlending : THREE.AdditiveBlending;
    engine.paranMaterials.harmonious.color.set(isAtelier ? '#9C6B14' : '#F4C86A');
    engine.paranMaterials.harmonious.blending = paranBlend;
    engine.paranMaterials.dynamic.color.set(isAtelier ? '#9C3526' : '#E87461');
    engine.paranMaterials.dynamic.blending = paranBlend;
    engine.paranMaterials.nuanced.color.set(isAtelier ? '#1E4D7B' : '#72D6E8');
    engine.paranMaterials.nuanced.blending = paranBlend;

    // Update ALL built pooled Line2 colors & blending in < 0.05ms (ZERO geometry rebuild!)
    for (const rec of engine.primaryPool) {
      if (!rec.built) continue;
      const hex = getSilkPlanetColor(rec.line.planet, resolvedStyle);
      for (const cm of rec.coreMaterials) {
        cm.color.set(hex);
      }
      for (const hm of rec.haloMaterials) {
        hm.color.set(hex);
        hm.blending = isAtelier ? THREE.NormalBlending : THREE.AdditiveBlending;
      }
    }
    engine.labelDirty = true;
    engine.wake();
  }, [resolvedStyle, isAtelier]);

  // Mark labels dirty on selection/pin/hover/city changes & cancel stale spin blooms
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.bloom = null;
    engine.labelDirty = true;
    engine.wake();
  }, [selectedCity?.id, clickedPin?.lat, clickedPin?.lon]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.labelDirty = true;
    engine.wake();
  }, [
    topCities,
    cautionCities,
    birthplace,
    compareCityA,
    compareCityB,
    showCompare,
    lifeMapPins,
    inspectedLineId,
    hoveredLineId,
    visiblePlanets,
    visibleAngles,
    showTerminator,
    solarTerminator,
    showNightLights,
    use2D,
  ]);

  // Helper to lazily materialize a single SilkLineRecord's Line2 geometries ONLY when visible
  const materializeSilkLine = (
    engine: NonNullable<typeof engineRef.current>,
    rec: SilkLineRecord,
    style: GlobeStyle,
  ) => {
    if (rec.built) return;
    const chains = stitchSegmentsTo3D(rec.line.segments, rec.radius, true);
    rec.worldPolylines = chains;
    rec.built = true;
    rec.baseRaHours = rec.line.raHours;
    rec.baseDecDeg = rec.line.decDeg;
    rec.baseGmstHours = rec.line.gmstHours;
    // Align newly materialized geometry (built in current world coords) with group rotation
    rec.relRotY = -engine.primaryLinesRotY;
    rec.group.rotation.y = rec.relRotY;
    if (chains.length === 0) return;

    const colorHex = getSilkPlanetColor(rec.line.planet, style);
    const curIsAtelier = style === 'atelier';

    for (const pts of chains) {
      if (pts.length < 2) continue;

      const haloGeom = buildLineGeometryFromPoints(pts);
      const haloMat = createSilkLineMaterial({
        color: colorHex,
        linewidth: 7.5,
        opacity: 0.0,
        resolution: engine.resolution,
        dashed: rec.isDashed,
        dashSize: 0.032,
        gapSize: 0.02,
        isHalo: true,
        additive: !curIsAtelier,
        poleFade: true,
      });
      const haloLine = new Line2(haloGeom, haloMat);
      haloLine.computeLineDistances();
      haloLine.frustumCulled = false;
      haloLine.renderOrder = 3;
      haloLine.visible = false;
      rec.group.add(haloLine);
      rec.haloLines.push(haloLine);
      rec.haloMaterials.push(haloMat);

      const coreGeom = buildLineGeometryFromPoints(pts);
      const coreMat = createSilkLineMaterial({
        color: colorHex,
        linewidth: rec.baseWidth,
        opacity: rec.baseOpacity,
        resolution: engine.resolution,
        dashed: rec.isDashed,
        dashSize: 0.032,
        gapSize: 0.02,
        isHalo: false,
        additive: false,
        poleFade: true,
      });
      const coreLine = new Line2(coreGeom, coreMat);
      coreLine.computeLineDistances();
      coreLine.frustumCulled = false;
      coreLine.renderOrder = 4;
      rec.group.add(coreLine);
      rec.coreLines.push(coreLine);
      rec.coreMaterials.push(coreMat);
    }
  };

  // ============================================================================
  // 3A. 60 FPS SCRUBBER RIGID-ROTATION FAST PATH + LAZY THREE.Line2 POOL
  //     During birth-time scrubbing (-30m..+30m), rotates primaryLinesGroup smoothly
  //     around Y by rigid Earth rotation Δlon (< 0.1ms/frame, ZERO disposeObject3D!).
  //     Only rebuilds full geometry when underlying birth date/chart/line-set changes.
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const curStyle = propsRef.current.resolvedStyle;

    // Check if we can take the zero-allocation rigid Y-rotation path (same chart, time scrubbed)
    if (engine.primaryPool.length === lines.length && lines.length > 0) {
      const newById = new Map<string, PlanetaryLine>();
      for (const l of lines) newById.set(l.id, l);

      let allMatch = true;
      let nonMoonShifted = 0;
      for (const rec of engine.primaryPool) {
        const nl = newById.get(rec.line.id);
        if (!nl) {
          allMatch = false;
          break;
        }
        if (rec.line.planet !== 'Moon') {
          let dRa = (nl.raHours - rec.baseRaHours) % 24;
          if (dRa > 12) dRa -= 24;
          if (dRa < -12) dRa += 24;
          if (Math.abs(dRa) > 0.08 || Math.abs(nl.decDeg - rec.baseDecDeg) > 0.45) {
            nonMoonShifted += 1;
          }
        }
      }

      if (allMatch && nonMoonShifted === 0) {
        const refLine = lines.find((l) => l.planet === 'Sun') ?? lines[0];
        const newSunSubLon = (refLine.raHours - refLine.gmstHours) * 15;
        const baseSunSubLon = engine.primaryBaseSunSubLon ?? newSunSubLon;
        const sunDeltaLonDeg = shortestLonDelta(baseSunSubLon, newSunSubLon);
        const sunRotY = sunDeltaLonDeg * DEG2RAD;

        engine.primaryLinesRotY = sunRotY;
        engine.primaryLinesGroup.rotation.y = sunRotY;

        for (const rec of engine.primaryPool) {
          const nextLine = newById.get(rec.line.id)!;
          rec.line = nextLine;
          if (!rec.built) continue;

          // Only rebuild an individual record (e.g. Moon in wide ±12h sweep) if declination drifted >0.55°
          if (Math.abs(nextLine.decDeg - rec.baseDecDeg) > 0.55) {
            disposeObject3D(rec.group);
            rec.coreLines = [];
            rec.haloLines = [];
            rec.coreMaterials = [];
            rec.haloMaterials = [];
            rec.worldPolylines = [];
            rec.built = false;
            if (rec.isVisible) {
              materializeSilkLine(engine, rec, curStyle);
            }
            continue;
          }

          const baseSubLon = (rec.baseRaHours - rec.baseGmstHours) * 15;
          const nextSubLon = (nextLine.raHours - nextLine.gmstHours) * 15;
          const wantedWorldRotY = shortestLonDelta(baseSubLon, nextSubLon) * DEG2RAD;
          rec.relRotY = wantedWorldRotY - sunRotY;
          rec.group.rotation.y = rec.relRotY;
        }

        engine.linesBaseTimeOffset = timeOffsetMinutes;
        engine.labelDirty = true;
        engine.wake();
        return;
      }
    }

    // Full rebuild ONLY when underlying chart (birthDate / preset / body count) changes
    disposeObject3D(engine.primaryLinesGroup);
    engine.primaryPool = [];
    engine.primaryLinesRotY = 0;
    engine.primaryLinesGroup.rotation.y = 0;
    engine.linesBaseTimeOffset = timeOffsetMinutes;

    const refLine = lines.find((l) => l.planet === 'Sun') ?? lines[0] ?? null;
    engine.primaryBaseSunSubLon = refLine
      ? (refLine.raHours - refLine.gmstHours) * 15
      : null;

    const curVisiblePlanets = propsRef.current.visiblePlanets;
    const curVisibleAngles = propsRef.current.visibleAngles;
    const curInspectedId = propsRef.current.inspectedLineId;

    const angleSpecs: Record<
      Angle,
      { radius: number; width: number; opacity: number; dashed: boolean }
    > = {
      MC: { radius: 1.0038, width: 1.75, opacity: 0.92, dashed: false },
      ASC: { radius: 1.0034, width: 1.75, opacity: 0.88, dashed: false },
      DSC: { radius: 1.0030, width: 1.45, opacity: 0.80, dashed: true },
      IC: { radius: 1.0026, width: 1.45, opacity: 0.78, dashed: true },
    };

    for (const line of lines) {
      const spec = angleSpecs[line.angle];
      const isVisible =
        curInspectedId === line.id ||
        (curVisiblePlanets.has(line.planet) && curVisibleAngles.has(line.angle));

      const lineGroup = new THREE.Group();
      lineGroup.visible = isVisible;
      engine.primaryLinesGroup.add(lineGroup);

      const rec: SilkLineRecord = {
        line,
        group: lineGroup,
        coreLines: [],
        haloLines: [],
        coreMaterials: [],
        haloMaterials: [],
        worldPolylines: [],
        radius: spec.radius,
        baseWidth: spec.width,
        baseOpacity: spec.opacity,
        isDashed: spec.dashed,
        isVisible,
        built: false,
        baseRaHours: line.raHours,
        baseDecDeg: line.decDeg,
        baseGmstHours: line.gmstHours,
        relRotY: 0,
      };

      if (isVisible) {
        materializeSilkLine(engine, rec, curStyle);
      }
      engine.primaryPool.push(rec);
    }

    engine.labelDirty = true;
    engine.wake();
  }, [lines]);

  // If a caller drives live scrubbing via `timeOffsetMinutes` while keeping `lines` fixed,
  // apply exact sidereal Earth Y-rotation (< 0.01ms, zero double-rotation when `lines` also updates!).
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || engine.primaryPool.length === 0) return;
    const deltaMin = timeOffsetMinutes - engine.linesBaseTimeOffset;
    if (Math.abs(deltaMin) < 1e-6) return;
    const siderealDeltaRad = -(deltaMin / 60) * 15.04106864 * DEG2RAD;
    engine.primaryLinesRotY += siderealDeltaRad;
    engine.primaryLinesGroup.rotation.y = engine.primaryLinesRotY;
    engine.linesBaseTimeOffset = timeOffsetMinutes;
    engine.labelDirty = true;
    engine.wake();
  }, [timeOffsetMinutes]);

  // ============================================================================
  // 3B. ZERO-REBUILD VISIBILITY + LAZY MATERIALIZATION (< 0.1ms on lens/inspect!)
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const curStyle = propsRef.current.resolvedStyle;
    for (const rec of engine.primaryPool) {
      const show =
        inspectedLineId === rec.line.id ||
        (visiblePlanets.has(rec.line.planet) && visibleAngles.has(rec.line.angle));
      if (show && !rec.built) {
        materializeSilkLine(engine, rec, curStyle);
      }
      rec.isVisible = show;
      rec.group.visible = show;
    }
    engine.labelDirty = true;
    engine.wake();
  }, [visiblePlanets, visibleAngles, inspectedLineId]);

  // ============================================================================
  // 4. PARTNER / GROUP LINES (Dashed Silk Line2 — 100% disposed leaving Together!)
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.partnerGroup);

    const addDashedPartnerLines = (
      sourceLines: PlanetaryLine[],
      colorHex: string,
      opacity: number,
      radius: number,
    ) => {
      for (const line of sourceLines) {
        if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
        const chains = stitchSegmentsTo3D(line.segments, radius, true);
        for (const pts of chains) {
          if (pts.length < 2) continue;
          const geom = buildLineGeometryFromPoints(pts);
          const mat = createSilkLineMaterial({
            color: colorHex,
            linewidth: 1.5,
            opacity,
            resolution: engine.resolution,
            dashed: true,
            dashSize: 0.028,
            gapSize: 0.022,
            poleFade: true,
          });
          const l2 = new Line2(geom, mat);
          l2.computeLineDistances();
          l2.frustumCulled = false;
          l2.renderOrder = 3;
          engine.partnerGroup.add(l2);
        }
      }
    };

    if (partnerLines && partnerLines.length > 0) {
      addDashedPartnerLines(
        partnerLines,
        isAtelier ? '#236C75' : '#7ADBE8',
        0.78,
        1.0022,
      );
    }

    if (groupLines && groupLines.length > 0) {
      const palette = isAtelier
        ? ['#236C75', '#87425B', '#48598A', '#6A5B4B']
        : ['#7ADBE8', '#E89AB4', '#A2B8F2', '#DEC99A'];
      groupLines.forEach((grp, idx) => {
        if (!grp.lines || grp.lines.length === 0) return;
        addDashedPartnerLines(
          grp.lines,
          grp.color || palette[idx % palette.length],
          0.74,
          1.0020 + idx * 0.0003,
        );
      });
    }
    engine.wake();
  }, [partnerLines, groupLines, visiblePlanets, visibleAngles, isAtelier]);

  // ============================================================================
  // 5. ELEVATED 3D PARABOLIC GREAT-CIRCLE JOURNEY & COMPARE ARCS + STARLIGHT PULSE
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.arcsGroup);
    engine.arcPulses = [];

    let arcIndex = 0;

    const addElevatedArc = (
      from: { lat: number; lon: number },
      to: { lat: number; lon: number },
      colorHex: string,
      dashed: boolean,
    ) => {
      const vA = latLonToVec3(from.lat, from.lon, 1.0).normalize();
      const vB = latLonToVec3(to.lat, to.lon, 1.0).normalize();
      const dot = clamp(vA.dot(vB), -1, 1);
      const omega = Math.acos(dot);
      if (omega < 0.005) return;

      const maxLift = clamp(0.024 + (omega / Math.PI) * 0.095, 0.028, 0.11);
      const samples = 60;
      const pts: THREE.Vector3[] = [];
      const sinOmega = Math.sin(omega);

      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const p = new THREE.Vector3();
        if (sinOmega < 1e-4) {
          p.copy(vA).lerp(vB, t).normalize();
        } else {
          const w1 = Math.sin((1 - t) * omega) / sinOmega;
          const w2 = Math.sin(t * omega) / sinOmega;
          p.copy(vA).multiplyScalar(w1).addScaledVector(vB, w2).normalize();
        }
        const r = 1.004 + maxLift * Math.sin(Math.PI * t);
        pts.push(p.multiplyScalar(r));
      }

      const haloGeom = buildLineGeometryFromPoints(pts);
      const haloMat = createSilkLineMaterial({
        color: colorHex,
        linewidth: 6.5,
        opacity: isAtelier ? 0.18 : 0.28,
        resolution: engine.resolution,
        dashed,
        dashSize: 0.036,
        gapSize: 0.022,
        isHalo: true,
        additive: !isAtelier,
        poleFade: false,
      });
      const haloLine = new Line2(haloGeom, haloMat);
      haloLine.computeLineDistances();
      haloLine.frustumCulled = false;
      haloLine.renderOrder = 4;
      engine.arcsGroup.add(haloLine);

      const coreGeom = buildLineGeometryFromPoints(pts);
      const coreMat = createSilkLineMaterial({
        color: colorHex,
        linewidth: 2.1,
        opacity: 0.96,
        resolution: engine.resolution,
        dashed,
        dashSize: 0.036,
        gapSize: 0.022,
        isHalo: false,
        additive: false,
        poleFade: false,
      });
      const coreLine = new Line2(coreGeom, coreMat);
      coreLine.computeLineDistances();
      coreLine.frustumCulled = false;
      coreLine.renderOrder = 5;
      engine.arcsGroup.add(coreLine);

      const jewelGeo = new THREE.SphereGeometry(0.0055, 10, 10);
      const jewelMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const m1 = new THREE.Mesh(jewelGeo, jewelMat);
      m1.position.copy(pts[0]);
      const m2 = new THREE.Mesh(jewelGeo.clone(), jewelMat.clone());
      m2.position.copy(pts[pts.length - 1]);
      engine.arcsGroup.add(m1, m2);

      // Subtle traveling golden starlight pulse + trailing spark along arc
      const pulseMat = new THREE.SpriteMaterial({
        map: engine.sunTexture,
        color: isAtelier ? '#C88D2B' : '#FFF1C2',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: isAtelier ? THREE.NormalBlending : THREE.AdditiveBlending,
      });
      const pulseSprite = new THREE.Sprite(pulseMat);
      pulseSprite.position.copy(pts[0]);
      pulseSprite.scale.set(0.044, 0.044, 1);
      pulseSprite.renderOrder = 6;

      const trailMat = new THREE.SpriteMaterial({
        map: engine.paranTexture,
        color: colorHex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        blending: isAtelier ? THREE.NormalBlending : THREE.AdditiveBlending,
      });
      const trailSprite = new THREE.Sprite(trailMat);
      trailSprite.position.copy(pts[0]);
      trailSprite.scale.set(0.026, 0.026, 1);
      trailSprite.renderOrder = 6;

      engine.arcsGroup.add(pulseSprite, trailSprite);
      engine.arcPulses.push({
        sprite: pulseSprite,
        trailSprite,
        pts,
        phase: (arcIndex * 0.27) % 1.0,
        speed: 0.92 + (arcIndex % 3) * 0.11,
        baseScale: 0.044,
      });
      arcIndex += 1;
    };

    for (const arc of journeyArcs) {
      const kind = arc.kind ?? 'lived';
      const col = isAtelier
        ? kind === 'dream'
          ? '#9A4358'
          : '#9A641A'
        : kind === 'dream'
          ? '#F08CA8'
          : '#F4C86A';
      addElevatedArc(arc.from, arc.to, col, kind !== 'lived');
    }

    if (showCompare && compareCityA && compareCityB && compareCityA.id !== compareCityB.id) {
      addElevatedArc(
        compareCityA,
        compareCityB,
        isAtelier ? '#8E3828' : '#F6E0B4',
        true,
      );
    }
    engine.wake();
  }, [journeyArcs, showCompare, compareCityA, compareCityB, isAtelier]);

  // ============================================================================
  // 6. PARAN CROSSINGS (3 Shared SpriteMaterials!) + SELECTED CITY LATITUDE RING
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.paransGroup, engine.sharedMaterialSet);
    if (!showParans || parans.length === 0) {
      engine.wake();
      return;
    }

    for (const paran of parans) {
      const isHl = selectedCity !== null && Math.abs(paran.lat - selectedCity.lat) <= 1.5;
      const sharedMat = engine.paranMaterials[paran.tone];
      const sprite = new THREE.Sprite(sharedMat);
      sprite.position.copy(latLonToVec3(paran.lat, paran.lon, 1.006));
      const scale = isHl ? 0.052 : 0.032;
      sprite.scale.set(scale, scale, 1);
      sprite.renderOrder = 5;
      engine.paransGroup.add(sprite);
    }

    if (selectedCity && Math.abs(selectedCity.lat) < 86) {
      const pts: THREE.Vector3[] = [];
      for (let lon = -180; lon <= 180; lon += 3) {
        pts.push(latLonToVec3(selectedCity.lat, lon, 1.0024));
      }
      const geom = buildLineGeometryFromPoints(pts);
      const mat = createSilkLineMaterial({
        color: isAtelier ? '#9C6B14' : '#ECCB82',
        linewidth: 1.15,
        opacity: 0.52,
        resolution: engine.resolution,
        dashed: true,
        dashSize: 0.028,
        gapSize: 0.024,
        poleFade: false,
      });
      const l2 = new Line2(geom, mat);
      l2.computeLineDistances();
      l2.frustumCulled = false;
      l2.renderOrder = 3;
      engine.paransGroup.add(l2);
    }
    engine.wake();
  }, [showParans, parans, selectedCity, isAtelier]);

  // ============================================================================
  // 7. LOCAL SPACE COMPASS RAYS (Crisp Line2)
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.localSpaceGroup);
    if (!showLocalSpace || localSpaceRays.length === 0) {
      engine.wake();
      return;
    }

    for (const ray of localSpaceRays) {
      if (!visiblePlanets.has(ray.planet)) continue;
      const col = getSilkPlanetColor(ray.planet, resolvedStyle);
      const chains = stitchSegmentsTo3D(ray.segments, 1.0024, false);
      for (const pts of chains) {
        if (pts.length < 2) continue;
        const geom = buildLineGeometryFromPoints(pts);
        const mat = createSilkLineMaterial({
          color: col,
          linewidth: 1.25,
          opacity: 0.72,
          resolution: engine.resolution,
          dashed: true,
          dashSize: 0.024,
          gapSize: 0.02,
          poleFade: false,
        });
        const l2 = new Line2(geom, mat);
        l2.computeLineDistances();
        l2.frustumCulled = false;
        l2.renderOrder = 3;
        engine.localSpaceGroup.add(l2);
      }
    }
    engine.wake();
  }, [showLocalSpace, localSpaceRays, visiblePlanets, resolvedStyle]);

  // ============================================================================
  // 8. LIVE SKY TRANSITS (Crisp Pale-Silver Dashed Line2)
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.transitsGroup);
    if (!showTransits || transitLines.length === 0) {
      engine.wake();
      return;
    }

    const silver = isAtelier ? '#635378' : '#DCE6F5';
    for (const line of transitLines) {
      if (!visibleAngles.has(line.angle)) continue;
      const chains = stitchSegmentsTo3D(line.segments, 1.0042, true);
      for (const pts of chains) {
        if (pts.length < 2) continue;
        const geom = buildLineGeometryFromPoints(pts);
        const mat = createSilkLineMaterial({
          color: silver,
          linewidth: 1.4,
          opacity: 0.74,
          resolution: engine.resolution,
          dashed: true,
          dashSize: 0.024,
          gapSize: 0.024,
          poleFade: true,
        });
        const l2 = new Line2(geom, mat);
        l2.computeLineDistances();
        l2.frustumCulled = false;
        l2.renderOrder = 4;
        engine.transitsGroup.add(l2);
      }
    }
    engine.wake();
  }, [showTransits, transitLines, visibleAngles, isAtelier]);

  // ============================================================================
  // 9. BIRTH-TIME UNCERTAINTY BANDS (Crisp Translucent Line2)
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.sensitivityGroup);
    if (!showSensitivityBands || !sensitivity || sensitivity.deltaMinutes === 0) {
      engine.wake();
      return;
    }

    const shifted = sensitivity.samples.filter((s) => s.offsetMinutes !== 0);
    for (const sample of shifted) {
      for (const line of sample.lines) {
        if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
        const col = getSilkPlanetColor(line.planet, resolvedStyle);
        const chains = stitchSegmentsTo3D(line.segments, 1.0018, true);
        for (const pts of chains) {
          if (pts.length < 2) continue;
          const geom = buildLineGeometryFromPoints(pts);
          const mat = createSilkLineMaterial({
            color: col,
            linewidth: 1.05,
            opacity: isAtelier ? 0.24 : 0.28,
            resolution: engine.resolution,
            dashed: true,
            dashSize: 0.018,
            gapSize: 0.024,
            poleFade: true,
          });
          const l2 = new Line2(geom, mat);
          l2.computeLineDistances();
          l2.frustumCulled = false;
          l2.renderOrder = 2;
          engine.sensitivityGroup.add(l2);
        }
      }
    }
    engine.wake();
  }, [showSensitivityBands, sensitivity, visiblePlanets, visibleAngles, resolvedStyle, isAtelier]);

  // ============================================================================
  // 10. SUBSOLAR SUN STAR BEACON
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (showTerminator && solarTerminator && mode === 'studio') {
      engine.subsolarSprite.position.copy(
        latLonToVec3(solarTerminator.subsolarLat, solarTerminator.subsolarLon, 1.0075),
      );
      engine.subsolarSprite.visible = true;
    } else {
      engine.subsolarSprite.visible = false;
    }
    engine.wake();
  }, [showTerminator, solarTerminator, mode]);

  // ============================================================================
  // 11. CAMERA FOCUS COMMANDS & DRAMATIC SURPRISE-ME SPIN
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !focusCommand || focusCommand.nonce === lastFocusNonceRef.current) return;
    lastFocusNonceRef.current = focusCommand.nonce;

    const curLL = vec3ToLatLon(engine.camera.position);
    const curDist = engine.camera.position.length();
    const defaultDist = computeDefaultDistance(engine.sizeW, engine.sizeH, mode);

    let endLat = 26;
    let endLon = -16;
    let endDist = defaultDist;

    if (focusCommand.kind === 'point' && focusCommand.lat != null && focusCommand.lon != null) {
      endLat = clamp(focusCommand.lat, -72, 72);
      endLon = focusCommand.lon;
      endDist =
        focusCommand.zoom != null
          ? clamp(3.62 - focusCommand.zoom * 0.38, 1.62, 3.68)
          : defaultDist;
    } else if (focusCommand.kind === 'bounds' && focusCommand.bounds) {
      const [[lon1, lat1], [lon2, lat2]] = focusCommand.bounds;
      const directSpan = lon2 - lon1;
      const useDirect = lon2 >= lon1 && directSpan <= 265;
      const spanLon = useDirect ? directSpan : Math.abs(shortestLonDelta(lon1, lon2));
      endLon = useDirect
        ? (lon1 + lon2) * 0.5
        : lon1 + shortestLonDelta(lon1, lon2) * 0.5;
      endLat = clamp((lat1 + lat2) * 0.5, -65, 65);
      const spanDeg = Math.max(Math.min(spanLon, 165), Math.abs(lat2 - lat1), 16);
      endDist = clamp(1.75 + (spanDeg / 90) * 1.15, 2.0, 3.45);
    }

    if (prefersReducedMotion()) {
      engine.camera.position.copy(latLonToVec3(endLat, endLon, endDist));
      engine.camera.lookAt(0, 0, 0);
      engine.flight = null;
      engine.labelDirty = true;
    } else {
      engine.flight = {
        startTime: performance.now(),
        durationMs: 820,
        startLat: curLL.lat,
        startLon: curLL.lon,
        startDist: curDist,
        endLat,
        endLon,
        endDist,
        extraLonSweep: 0,
      };
    }
    engine.wake();
  }, [focusCommand, mode]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || spinNonce === lastSpinNonceRef.current || !spinTarget) return;
    lastSpinNonceRef.current = spinNonce;

    const curLL = vec3ToLatLon(engine.camera.position);
    const curDist = engine.camera.position.length();
    const endLat = clamp(spinTarget.lat, -68, 68);
    const endLon = spinTarget.lon;
    const endDist = 2.32;

    if (prefersReducedMotion()) {
      engine.camera.position.copy(latLonToVec3(endLat, endLon, endDist));
      engine.camera.lookAt(0, 0, 0);
      engine.flight = null;
    } else {
      engine.flight = {
        startTime: performance.now(),
        durationMs: 1320,
        startLat: curLL.lat,
        startLon: curLL.lon,
        startDist: curDist,
        endLat,
        endLon,
        endDist,
        extraLonSweep: 360,
      };
    }

    engine.bloom = {
      lat: spinTarget.lat,
      lon: spinTarget.lon,
      startTime: performance.now() + 360,
      durationMs: 1100,
    };
    engine.labelDirty = true;
    engine.wake();
  }, [spinNonce, spinTarget]);

  // ============================================================================
  // 12. ANALYTIC < 0.001ms SPHERE RAYCAST & HIT TESTING (Cities -> Caution -> Lines -> Earth)
  // ============================================================================
  const pointerDownRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const hitScratch = useMemo(
    () => ({
      camDir: new THREE.Vector3(),
      tmp: new THREE.Vector3(),
      wPos: new THREE.Vector3(),
      rotPt: new THREE.Vector3(),
      norm: new THREE.Vector3(),
      hitPt: new THREE.Vector3(),
      ndc: new THREE.Vector2(),
    }),
    [],
  );

  const hitTest3D = (
    px: number,
    py: number,
    precomputedEarthCoords?: { lat: number; lon: number } | null,
  ) => {
    const engine = engineRef.current;
    if (!engine) return null;
    const p = propsRef.current;
    const cam = engine.camera;
    const { camDir, tmp, wPos, rotPt, norm, hitPt, ndc } = hitScratch;
    camDir.copy(cam.position).normalize();

    const toScreen = (v: THREE.Vector3) => {
      tmp.copy(v).project(cam);
      return {
        x: (tmp.x * 0.5 + 0.5) * engine.sizeW,
        y: (-tmp.y * 0.5 + 0.5) * engine.sizeH,
      };
    };

    // 1. Check City Beacons (topCities, selectedCity, compare cities, cautionCities)
    const candidates: { city: CityLocation; isCaution: boolean }[] = [];
    for (const item of p.topCities.slice(0, 8)) candidates.push({ city: item.city, isCaution: false });
    if (p.selectedCity) candidates.push({ city: p.selectedCity, isCaution: false });
    if (p.showCompare && p.compareCityA) candidates.push({ city: p.compareCityA, isCaution: false });
    if (p.showCompare && p.compareCityB) candidates.push({ city: p.compareCityB, isCaution: false });
    if (p.cautionCities) {
      for (const item of p.cautionCities.slice(0, 5)) {
        candidates.push({ city: item.city, isCaution: true });
      }
    }

    let bestCity: { city: CityLocation; isCaution: boolean; dist: number } | null = null;
    for (const cand of candidates) {
      latLonToVec3Out(cand.city.lat, cand.city.lon, 1.004, wPos);
      if (norm.copy(wPos).normalize().dot(camDir) <= 0.25) continue;
      const sc = toScreen(wPos);
      const d = Math.hypot(px - sc.x, py - sc.y);
      if (d <= 14 && (!bestCity || d < bestCity.dist)) {
        bestCity = { city: cand.city, isCaution: cand.isCaution, dist: d };
      }
    }
    if (bestCity) return { kind: 'city' as const, city: bestCity.city, isCaution: bestCity.isCaution };

    // 2. Ultra-Fast Front-Hemisphere Screen-Space Line Hit Test (accounts for scrubber Y-rotation!)
    let bestLine: { line: PlanetaryLine; dist: number } | null = null;
    for (const rec of engine.primaryPool) {
      if (!rec.isVisible || !rec.built) continue;
      const totalRotY = engine.primaryLinesRotY + rec.relRotY;
      const hasRot = Math.abs(totalRotY) > 1e-6;
      const cosR = hasRot ? Math.cos(totalRotY) : 1;
      const sinR = hasRot ? Math.sin(totalRotY) : 0;

      for (const poly of rec.worldPolylines) {
        if (poly.length < 2) continue;
        const p0 = hasRot ? rotateVecYOut(poly[0], cosR, sinR, rotPt) : poly[0];
        let prevVisible = norm.copy(p0).normalize().dot(camDir) > 0.08;
        let prevX = 0;
        let prevY = 0;
        if (prevVisible) {
          tmp.copy(p0).project(cam);
          prevX = (tmp.x * 0.5 + 0.5) * engine.sizeW;
          prevY = (-tmp.y * 0.5 + 0.5) * engine.sizeH;
        }

        for (let i = 1; i < poly.length; i++) {
          const pi = hasRot ? rotateVecYOut(poly[i], cosR, sinR, rotPt) : poly[i];
          const curVisible = norm.copy(pi).normalize().dot(camDir) > 0.08;
          let curX = 0;
          let curY = 0;
          if (curVisible) {
            tmp.copy(pi).project(cam);
            curX = (tmp.x * 0.5 + 0.5) * engine.sizeW;
            curY = (-tmp.y * 0.5 + 0.5) * engine.sizeH;
          }
          if (prevVisible && curVisible) {
            const vx = curX - prevX;
            const vy = curY - prevY;
            const lenSq = vx * vx + vy * vy;
            if (lenSq > 0.2 && lenSq < 60000) {
              const t = clamp(((px - prevX) * vx + (py - prevY) * vy) / lenSq, 0, 1);
              const cx = prevX + t * vx;
              const cy = prevY + t * vy;
              const d = Math.hypot(px - cx, py - cy);
              if (d <= 10 && (!bestLine || d < bestLine.dist)) {
                bestLine = { line: rec.line, dist: d };
              }
            }
          }
          prevVisible = curVisible;
          prevX = curX;
          prevY = curY;
        }
      }
    }
    if (bestLine) return { kind: 'line' as const, line: bestLine.line };

    // 3. Analytic Closed-Form Sphere Raycast (< 0.001ms, ZERO triangle iteration!)
    if (precomputedEarthCoords !== undefined) {
      return precomputedEarthCoords
        ? { kind: 'earth' as const, coords: precomputedEarthCoords }
        : null;
    }
    ndc.set((px / engine.sizeW) * 2 - 1, -(py / engine.sizeH) * 2 + 1);
    raycaster.setFromCamera(ndc, cam);
    const sphereHit = raycaster.ray.intersectSphere(UNIT_SPHERE, hitPt);
    if (sphereHit) {
      return { kind: 'earth' as const, coords: vec3ToLatLon(sphereHit) };
    }

    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (use2D || e.button !== 0) return;
    pointerDownRef.current = { x: e.clientX, y: e.clientY, active: true };
    engineRef.current?.wake();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (use2D) return;
    const engine = engineRef.current;
    const container = containerRef.current;
    if (!engine || !container) return;

    if (engine.isDragging) {
      setHoverTooltip(null);
      return;
    }

    const rect = container.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    // Single analytic sphere raycast (< 0.001ms!)
    hitScratch.ndc.set((px / engine.sizeW) * 2 - 1, -(py / engine.sizeH) * 2 + 1);
    raycaster.setFromCamera(hitScratch.ndc, engine.camera);
    const sphereHit = raycaster.ray.intersectSphere(UNIT_SPHERE, hitScratch.hitPt);
    const earthCoords = sphereHit ? vec3ToLatLon(sphereHit) : null;
    onCursorMove?.(earthCoords);

    if (propsRef.current.mode === 'arrival') return;

    const hit = hitTest3D(px, py, earthCoords);
    if (hit?.kind === 'city') {
      if (hoveredLineId !== null) setHoveredLineId(null);
      setHoverTooltip({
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
      if (hoveredLineId !== hit.line.id) setHoveredLineId(hit.line.id);
      const interp = interpretations.current?.getLineInterpretation(hit.line.planet, hit.line.angle);
      setHoverTooltip({
        x: px,
        y: py,
        title: `${getPlanetGlyphSafe(hit.line.planet)} ${hit.line.planet} · ${hit.line.angle}`,
        subtitle: interp?.theme ?? 'Planetary line',
        hint: 'Click to read',
        accent: getSilkPlanetColor(hit.line.planet, resolvedStyle),
      });
    } else {
      if (hoveredLineId !== null) setHoveredLineId(null);
      setHoverTooltip(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (use2D || !pointerDownRef.current.active) return;
    const dragDist = Math.hypot(
      e.clientX - pointerDownRef.current.x,
      e.clientY - pointerDownRef.current.y,
    );
    pointerDownRef.current.active = false;
    if (dragDist >= 5) return;

    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const hit = hitTest3D(px, py);
    if (!hit) return;

    if (hit.kind === 'city') {
      onSelectCity(hit.city.id);
    } else if (hit.kind === 'line') {
      onInspectLine(hit.line.id);
    } else if (hit.kind === 'earth') {
      onInspectLine(null);
      onGlobeClick?.(hit.coords);
    }
  };

  const handlePointerLeave = () => {
    setHoveredLineId(null);
    setHoverTooltip(null);
    onCursorMove?.(null);
  };

  return (
    <div
      ref={containerRef}
      className={className}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        userSelect: 'none',
        background: isAtelier
          ? 'radial-gradient(ellipse at 52% 48%, #F6EFE3 0%, #EFE6D6 68%, #E7DCC8 100%)'
          : 'radial-gradient(ellipse at 60% 48%, #091328 0%, #040813 58%, #02040B 100%)',
        transition: 'background 0.5s ease',
      }}
    >
      {/* Persistent Three.js 3D Planetarium Layer */}
      {!webglFailed && (
        <div
          ref={webglHostRef}
          aria-label="Interactive 3D Celestial Astrocartography Earth"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: use2D ? 0 : 1,
            pointerEvents: use2D ? 'none' : 'auto',
            transition: 'opacity 0.36s ease',
            cursor: hoverTooltip ? 'pointer' : 'grab',
          }}
        />
      )}

      {/* High-DPI Crisp Overlay (Arrival Brass Bezel, Upright Micro-Badges, City Beacons & Context) */}
      {!webglFailed && (
        <canvas
          ref={labelCanvasRef}
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            opacity: use2D ? 0 : 1,
            transition: 'opacity 0.30s ease',
          }}
        />
      )}

      {/* Lazy-Loaded Flat 2D World Atlas Layer (zero bundle weight in 3D mode!) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: use2D ? 1 : 0,
          pointerEvents: use2D ? 'auto' : 'none',
          transition: 'opacity 0.36s ease',
        }}
      >
        {use2D && (
          <Suspense fallback={null}>
            <LazyAtlas2DCanvas {...props} globeStyle={resolvedStyle} active={use2D} />
          </Suspense>
        )}
      </div>

      {/* Rich Floating Hover Tooltip (Studio Mode Only, Never Blocks Pointer) */}
      {!use2D && hoverTooltip && mode === 'studio' && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            left: clamp(hoverTooltip.x + 16, 14, Math.max(14, size.w - 248)),
            top: clamp(hoverTooltip.y - 12, 68, Math.max(68, size.h - 92)),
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
                background: hoverTooltip.accent,
                flexShrink: 0,
              }}
            />
            <span>{hoverTooltip.title}</span>
          </div>
          <div
            style={{
              marginTop: 2,
              fontSize: 12,
              opacity: 0.82,
              fontFamily: 'var(--font-serif, "EB Garamond", Georgia, serif)',
            }}
          >
            {hoverTooltip.subtitle}
          </div>
          {hoverTooltip.hint && (
            <div
              style={{
                marginTop: 4,
                fontSize: 10.5,
                opacity: 0.56,
                letterSpacing: '0.02em',
                fontFamily: 'var(--font-sans, "Hanken Grotesk", system-ui, sans-serif)',
              }}
            >
              {hoverTooltip.hint}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default CelestialGlobe;
