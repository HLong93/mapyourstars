import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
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
import {
  getLineInterpretation,
  PARCHMENT_PLANET_COLORS,
  PLANET_COLORS,
  PLANET_GLYPHS,
} from '../data/interpretations';
import { Atlas2DCanvas } from './Atlas2DCanvas';

export type AtlasTheme = 'nocturne' | 'parchment';
export type AtlasProjection = 'globe' | 'mercator';
export type AtlasMode = 'arrival' | 'studio';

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
  className?: string;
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

interface PrimaryRibbonRecord {
  line: PlanetaryLine;
  coreMaterials: THREE.ShaderMaterial[];
  glowMaterials: THREE.ShaderMaterial[];
  baseCoreOpacity: number;
  baseGlowOpacity: number;
  worldPolylines: THREE.Vector3[][];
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
}

interface ReticleBloom {
  lat: number;
  lon: number;
  startTime: number;
  durationMs: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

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

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function detectWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    const gl =
      c.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      c.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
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

function getPlanetColor(planet: Planet, theme: AtlasTheme): string {
  return theme === 'parchment'
    ? PARCHMENT_PLANET_COLORS[planet]
    : PLANET_COLORS[planet].color;
}

/**
 * Brightens a mineral hex color toward warm ivory (#FFF7E6) for crisp Nocturne
 * line-label legibility over deep twilight terrain.
 */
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
 * Stitches antimeridian-split 2D GeoJSON segments back into seamless unbroken 3D polylines
 * on the sphere, deduplicating coincident vertices so TubeGeometry stays silky smooth.
 */
function stitchSegmentsTo3D(segments: LngLat[][], radius: number): THREE.Vector3[][] {
  const rawPolys: THREE.Vector3[][] = [];
  for (const seg of segments) {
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
  if (rawPolys.length <= 1) return rawPolys;

  // Greedily join chains whose endpoints meet on the 3D sphere (e.g. across ±180°)
  const chains = rawPolys.map((p) => [...p]);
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
  return chains;
}

function disposeObject3D(root: THREE.Object3D): void {
  const children = [...root.children];
  for (const child of children) {
    disposeObject3D(child);
    root.remove(child);
    if ((child as THREE.Mesh).geometry) {
      (child as THREE.Mesh).geometry.dispose();
    }
    const mat = (child as THREE.Mesh).material;
    if (mat) {
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
    }
  }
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
// CUSTOM GLSL SHADERS — PHOTOREALISTIC CINEMA EARTH, VOLUMETRIC HALO, RIBBONS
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
  uniform float uTextureReady;
  uniform float uThemeMix;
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
    // Narkowicz ACES Filmic: deep obsidian blacks, rich royal sapphires, luminous golden highlights
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    vec3 N_geo = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    float NdotV = max(dot(N_geo, V), 0.0);
    float NdotL = dot(N_geo, L);

    // ------------------------------------------------------------------
    // 0. Instant-first-paint procedural Earth before textures decode
    // ------------------------------------------------------------------
    float procFresnel = pow(1.0 - NdotV, 3.0);
    float procLit = smoothstep(-0.35, 0.75, NdotL);
    vec3 procNocturne = mix(vec3(0.018, 0.036, 0.078), vec3(0.055, 0.118, 0.235), procLit);
    procNocturne += vec3(0.24, 0.48, 0.86) * procFresnel * 0.45;
    vec3 procVellum = mix(vec3(0.895, 0.856, 0.782), vec3(0.952, 0.922, 0.864), 0.5 + 0.5 * procLit);
    vec3 procColor = mix(procNocturne, procVellum, uThemeMix);

    if (uTextureReady < 0.005) {
      gl_FragColor = vec4(procColor, 1.0);
      return;
    }

    // ------------------------------------------------------------------
    // Sample bundled NASA Earth maps
    vec3 dayRaw = texture2D(uDayMap, vUv).rgb;
    vec3 nightRaw = texture2D(uNightMap, vUv).rgb;
    float elev = texture2D(uBumpMap, vUv).r;
    float waterRaw = texture2D(uWaterMap, vUv).r; // 1.0 = ocean, 0.0 = land
    float waterMask = smoothstep(0.32, 0.68, waterRaw);
    float landMask = 1.0 - waterMask;

    // Fine single-texel coastline gradient for soft Vellum edge tint ONLY (zero Nocturne halos!)
    vec2 stepUv = vec2(1.0 / 1600.0, 1.0 / 800.0);
    float wR = texture2D(uWaterMap, vUv + vec2(stepUv.x, 0.0)).r;
    float wL = texture2D(uWaterMap, vUv - vec2(stepUv.x, 0.0)).r;
    float wU = texture2D(uWaterMap, vUv + vec2(0.0, stepUv.y)).r;
    float wD = texture2D(uWaterMap, vUv - vec2(0.0, stepUv.y)).r;
    float coastGrad = length(vec2(wR - wL, wU - wD));
    float coastVellum = smoothstep(0.34, 0.72, coastGrad);

    // Sculpted terrain normal via screen-space derivatives (smooth on ocean, crisp on peaks)
    vec3 N_bump = perturbNormal(N_geo, vWorldPos, elev, mix(0.0004, 0.0155, landMask));
    float NdotL_bump = max(dot(N_bump, L), 0.0);

    // ------------------------------------------------------------------
    // 2. NOCTURNE CELESTIAL SHADER (Luxury Apple TV+ / Awwwards Cinema)
    // ------------------------------------------------------------------
    vec3 dayLin = pow(dayRaw, vec3(2.2));
    float dayLuma = dot(dayLin, vec3(0.299, 0.587, 0.114));

    // Sunlit oceans: deep royal midnight-sapphire with real bathymetry nuance
    float oceanDepth = clamp(dayLin.b * 2.6 + dayLuma * 0.45, 0.0, 1.0);
    vec3 oceanDay = mix(vec3(0.011, 0.034, 0.092), vec3(0.034, 0.105, 0.228), oceanDepth);

    // Continents: desaturated cinema velvet-slate + warm bronze-ochre highlands
    vec3 desatLand = mix(vec3(dayLuma), dayLin, 0.64);
    vec3 landDay = desatLand * vec3(0.58, 0.55, 0.50) + vec3(0.026, 0.036, 0.052);
    // Warm sunlit mountain ridges
    landDay += vec3(0.115, 0.088, 0.052) * smoothstep(0.14, 0.68, elev);

    vec3 surfaceDay = mix(landDay, oceanDay, waterMask);

    // Solar Terminator day/night blend:
    // When uShowTerminator = 1: exact astronomical birth-moment shadow & dramatic twilight
    // When uShowTerminator = 0: balanced sculptural museum lighting with soft shadowed western limb
    float dayFactorTerm = smoothstep(-0.14, 0.22, NdotL);
    float dayFactorMuse = smoothstep(-0.28, 0.44, NdotL);
    float dayFactor = mix(dayFactorMuse, dayFactorTerm, uShowTerminator);

    // Sculpted directional diffuse + gentle hemisphere fill so relief reads at every angle
    float diffuseTerm = 0.14 + 1.24 * pow(NdotL_bump, 0.88);
    float diffuseMuse = 0.30 + 1.08 * pow(NdotL_bump, 0.86);
    float diffuse = mix(diffuseMuse, diffuseTerm, uShowTerminator);

    // Liquid-silk solar ocean specular glint
    vec3 H = normalize(L + V);
    float specTight = pow(max(dot(N_geo, H), 0.0), 46.0);
    float specBroad = pow(max(dot(N_geo, H), 0.0), 11.0);
    float sunVisibility = smoothstep(-0.04, 0.24, NdotL);
    vec3 oceanSpec =
      (vec3(1.0, 0.90, 0.72) * specTight * 0.48 + vec3(0.42, 0.64, 0.94) * specBroad * 0.12) *
      waterMask *
      sunVisibility;

    vec3 litDay = surfaceDay * diffuse + oceanSpec;

    // Night hemisphere: refined obsidian-sapphire base (subtly shaped by continent silhouette)
    vec3 oceanNight = vec3(0.002, 0.006, 0.016);
    vec3 landNight = vec3(0.008, 0.015, 0.030) + vec3(0.008, 0.011, 0.018) * smoothstep(0.10, 0.55, elev);
    vec3 nightBase = mix(landNight, oceanNight, waterMask);

    vec3 nocturneLin = mix(nightBase, litDay, dayFactor);

    // Burnished-gold & twilight-amber dawn/dusk Solar Terminator band
    float twilightBand = exp(-pow((NdotL - 0.015) / 0.115, 2.0));
    float dawnHairline = exp(-pow((NdotL - 0.005) / 0.022, 2.0));
    float termWeight = mix(0.36, 1.0, uShowTerminator);
    nocturneLin += vec3(0.92, 0.48, 0.16) * twilightBand * 0.22 * termWeight;
    nocturneLin += vec3(1.0, 0.84, 0.50) * dawnHairline * 0.16 * uShowTerminator;

    // Luminous warm amber-gold NASA Black Marble city lights (cleanly isolated via R channel!)
    // Unlit Sahara/ocean in earth-night.jpg has R <= 0.06; cities rise brightly in [0.11, 1.0].
    float cityIntensity = smoothstep(0.095, 0.62, nightRaw.r);
    float citySpark = pow(cityIntensity, 1.30) * 1.65 + cityIntensity * 0.52;
    vec3 cityTint = mix(vec3(0.96, 0.54, 0.14), vec3(1.0, 0.88, 0.58), smoothstep(0.20, 0.80, cityIntensity));
    float nightVisibility = mix(
      mix(0.38, 1.25, 1.0 - dayFactor), // Always delicately glowing on shadowed coastlines!
      1.55 * (1.0 - dayFactor * 0.90),  // Brilliant jewel constellations on night hemisphere
      uShowTerminator
    );
    nocturneLin += cityTint * citySpark * nightVisibility * landMask * uShowNightLights;

    // Soft front-face atmospheric Fresnel limb scatter (royal sapphire + sunlit gold kiss)
    float fresnel = pow(1.0 - NdotV, 3.1);
    float sunLimb = smoothstep(-0.22, 0.65, NdotL);
    vec3 atmoRim = mix(vec3(0.08, 0.22, 0.56), vec3(0.28, 0.56, 0.96), sunLimb);
    atmoRim += vec3(0.46, 0.32, 0.14) * smoothstep(0.10, 0.85, NdotL) * 0.44;
    nocturneLin += atmoRim * fresnel * 0.68;

    vec3 nocturneOut = pow(filmicToneMap(nocturneLin * 1.15), vec3(1.0 / 2.2));

    // ------------------------------------------------------------------
    // 3. VELLUM ATLAS SHADER (Hand-Pressed Ivory Linen — ZERO Dark Vignette!)
    // ------------------------------------------------------------------
    // Sunlit warm archival ivory-cream ocean (#E8DEC8) with delicate bathymetry tint
    vec3 vellumOcean = mix(vec3(0.908, 0.869, 0.782), vec3(0.864, 0.818, 0.720), elev * 0.45);
    // Sculpted linen landmasses (#F7F1E5) with soft topographic relief
    vec3 vellumLand = mix(vec3(0.969, 0.945, 0.898), vec3(0.918, 0.870, 0.786), smoothstep(0.10, 0.66, elev));
    vec3 vellumBase = mix(vellumLand, vellumOcean, waterMask);

    // Gentle sculptural museum lighting (high key: 0.91..1.04 — NEVER muddy dark gray!)
    float vellumHill = clamp((NdotL_bump - max(NdotL, 0.0)) * 0.42, -0.07, 0.07) * landMask;
    float vellumLight = 0.92 + 0.09 * smoothstep(-0.35, 0.75, NdotL) + vellumHill;
    vec3 vellumCol = vellumBase * vellumLight;

    // Soft refined archival sepia coastal ink (pressed linen feel, zero thick brown blobs)
    vec3 sepiaInk = vec3(0.505, 0.402, 0.292);
    vellumCol = mix(vellumCol, sepiaInk, coastVellum * 0.28);

    // Optional astronomical Solar Terminator in Vellum (soft archival sepia tint, never muddy!)
    float vellumNightWash = (1.0 - dayFactorTerm) * uShowTerminator;
    vellumCol = mix(vellumCol, vec3(0.755, 0.682, 0.568), vellumNightWash * 0.28);
    vellumCol = mix(vellumCol, vec3(0.835, 0.615, 0.285), twilightBand * uShowTerminator * 0.22);

    // Whisper-soft warm champagne ivory limb lift (ZERO dark gray vignette!)
    float vellumRim = pow(1.0 - NdotV, 2.7);
    vellumCol = mix(vellumCol, vec3(0.984, 0.964, 0.922), vellumRim * 0.26);

    vec3 texturedColor = mix(nocturneOut, clamp(vellumCol, 0.0, 1.0), uThemeMix);
    vec3 finalColor = mix(procColor, texturedColor, uTextureReady);

    gl_FragColor = vec4(finalColor, 1.0);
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
  uniform float uThemeMix;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    // On BackSide outer sphere (R=1.115), outward normal faces away from camera near Earth's limb
    // and is perpendicular at the silhouette edge (d=0), peaking smoothly around d~0.44.
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float d = -dot(N, V);
    float edgeFade = smoothstep(0.0, 0.14, d);
    float glow = pow(clamp(d / 0.455, 0.0, 1.0), 2.9) * edgeFade;

    float sunSide = smoothstep(-0.35, 0.72, dot(N, normalize(uSunDir)));
    vec3 nightHalo = vec3(0.11, 0.26, 0.62);
    vec3 dayHalo = vec3(0.28, 0.56, 0.96) + vec3(0.42, 0.30, 0.12) * sunSide * 0.42;
    vec3 haloCol = mix(nightHalo, dayHalo, sunSide);

    // Fade halo completely away in Vellum Atlas so background remains spotless warm ivory
    float alpha = glow * 0.62 * (1.0 - uThemeMix);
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
    vTwinkle = 0.72 + 0.28 * sin(uTime * 0.65 + aPhase);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = clamp(aSize * uPixelRatio * (22.0 / max(-mvPos.z, 1.0)), 1.0, 7.0);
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

const RIBBON_VERT = /* glsl */ `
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

const RIBBON_FRAG = /* glsl */ `
  precision mediump float;

  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uDashFreq;
  uniform float uDashRatio;
  uniform float uGlowFalloff;
  uniform float uSatinBoost;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    float alpha = uOpacity;
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float viewFacing = abs(dot(N, V));

    // Smooth anti-aliased dashes along curve arc-length (e.g. lunar IC threads)
    if (uDashFreq > 0.5) {
      float cycle = fract(vUv.x * uDashFreq);
      float edge = 0.07;
      float dash = smoothstep(0.0, edge, cycle) * (1.0 - smoothstep(uDashRatio - edge, uDashRatio, cycle));
      alpha *= dash;
    }

    vec3 col = uColor;
    // View-dependent soft radial Fresnel feathering for outer glow tubes (smooth from every angle!)
    if (uGlowFalloff > 0.5) {
      alpha *= pow(clamp(viewFacing, 0.0, 1.0), 1.85);
    } else if (uSatinBoost > 0.01) {
      // Subtle spun-silk luminous core highlight in Nocturne
      col = mix(uColor, vec3(1.0, 0.98, 0.92), pow(clamp(viewFacing, 0.0, 1.0), 2.8) * uSatinBoost);
    }

    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createRibbonMaterial(
  colorHex: string,
  opacity: number,
  dashFreq: number,
  dashRatio: number,
  isGlow: boolean,
  additive: boolean,
  satinBoost = 0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: RIBBON_VERT,
    fragmentShader: RIBBON_FRAG,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uDashFreq: { value: dashFreq },
      uDashRatio: { value: dashRatio },
      uGlowFalloff: { value: isGlow ? 1.0 : 0.0 },
      uSatinBoost: { value: satinBoost },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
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

function drawBorderlessText2D(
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
    className = '',
  } = props;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglHostRef = useRef<HTMLDivElement | null>(null);
  const labelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [webglFailed, setWebglFailed] = useState<boolean>(() => !detectWebGL());
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 1280, h: 800 });
  const [hoveredLineId, setHoveredLineId] = useState<string | null>(null);
  const [hoverTooltip, setHoverTooltip] = useState<HoverTooltip | null>(null);

  const use2D = webglFailed || projection === 'mercator';

  // Report active renderer mode once on mount / change
  useEffect(() => {
    onRendererModeChange?.(webglFailed ? 'canvas2d' : 'webgl');
  }, [webglFailed, onRendererModeChange]);

  // Persistent refs for Three.js engine state (ZERO remounts across mode/theme!)
  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    earthMesh: THREE.Mesh;
    earthMat: THREE.ShaderMaterial;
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
    primaryRibbons: PrimaryRibbonRecord[];
    texturesLoadedAt: number;
    texturesReady: boolean;
    themeMix: number;
    terminatorMix: number;
    nightLightsMix: number;
    sunDirCurrent: THREE.Vector3;
    currentOffsetX: number;
    offsetAnim: OffsetAnim | null;
    flight: CameraFlight | null;
    bloom: ReticleBloom | null;
    labelDirty: boolean;
    lastCamSig: string;
    isDragging: boolean;
    sizeW: number;
    sizeH: number;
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

  // Target view offset (shifts Earth gracefully right in arrival, left of drawer in studio)
  const computeTargetOffsetX = (w: number, curMode: AtlasMode, insetPx: number): number => {
    if (curMode === 'arrival') {
      if (w >= 1120) return -Math.round(w * 0.165); // Earth owns right ~65%+
      if (w >= 860) return -Math.round(w * 0.12);
      return 0;
    }
    if (insetPx > 0 && w >= 768) {
      return Math.round(insetPx * 0.5); // Center inside [0, w - insetPx]
    }
    return 0;
  };

  const computeDefaultDistance = (w: number, h: number, curMode: AtlasMode): number => {
    const aspect = w / Math.max(h, 1);
    if (curMode === 'arrival') {
      if (w < 640) return 3.45;
      return aspect >= 1.35 ? 2.52 : 2.78;
    }
    if (w < 640) return 3.3;
    return aspect >= 1.35 ? 2.86 : 3.08;
  };

  // ============================================================================
  // 1. PERSISTENT WEBGL SCENE INITIALIZATION (Mounts ONCE, never flashes!)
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
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    // Start hero framing facing Atlantic / Europe / Americas with gorgeous continental drama
    const startPos = latLonToVec3(26, -16, startDist);
    camera.position.copy(startPos);

    const initOffsetX = computeTargetOffsetX(
      initW,
      propsRef.current.mode,
      propsRef.current.rightInsetPx,
    );
    if (initOffsetX !== 0) {
      camera.setViewOffset(initW, initH, initOffsetX, 0, initW, initH);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.62;
    controls.zoomSpeed = 0.85;
    controls.minDistance = 1.45;
    controls.maxDistance = 4.2;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI - 0.16;

    const reduced = prefersReducedMotion();
    const isInitArrival = propsRef.current.mode === 'arrival';
    controls.enableZoom = !isInitArrival;
    controls.autoRotate = isInitArrival && !reduced;
    controls.autoRotateSpeed = 0.36;
    renderer.domElement.style.touchAction = isInitArrival ? 'pan-y' : 'none';

    // Placeholder 1×1 black textures so shader compiles & paints procedural globe immediately on frame 0
    const dummyData = new Uint8Array([0, 0, 0, 255]);
    const makeDummyTex = () => {
      const t = new THREE.DataTexture(dummyData, 1, 1, THREE.RGBAFormat);
      t.needsUpdate = true;
      return t;
    };
    const dummyTex = makeDummyTex();

    // 1a. Photorealistic Earth Sphere (128×128 ultra-smooth limb & surface curvature)
    const earthGeo = new THREE.SphereGeometry(1.0, 128, 128);
    const initSun = latLonToVec3(22, 24, 1.0).normalize();
    const earthMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT,
      fragmentShader: EARTH_FRAG,
      uniforms: {
        uDayMap: { value: dummyTex },
        uNightMap: { value: dummyTex },
        uBumpMap: { value: dummyTex },
        uWaterMap: { value: dummyTex },
        uTextureReady: { value: 0.0 },
        uThemeMix: { value: propsRef.current.theme === 'parchment' ? 1.0 : 0.0 },
        uSunDir: { value: initSun.clone() },
        uShowTerminator: { value: propsRef.current.showTerminator ? 1.0 : 0.0 },
        uShowNightLights: { value: propsRef.current.showNightLights ? 1.0 : 0.0 },
      },
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    scene.add(earthMesh);

    // 1b. Volumetric Atmospheric Fresnel Halo (BackSide Rayleigh/Mie scattering)
    const atmoGeo = new THREE.SphereGeometry(1.115, 72, 72);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT,
      fragmentShader: ATMO_FRAG,
      uniforms: {
        uSunDir: { value: initSun.clone() },
        uThemeMix: { value: propsRef.current.theme === 'parchment' ? 1.0 : 0.0 },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    scene.add(atmoMesh);

    // 1c. Deep Spherical Multi-Temperature Starfield (~2,400 stars)
    const starCount = 2400;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    const starPhases = new Float32Array(starCount);
    const rng = mulberry32(20261226);

    const spectralPalette = [
      new THREE.Color('#F7E2B8'), // Warm champagne gold
      new THREE.Color('#F5F6FB'), // Pure ivory white
      new THREE.Color('#C4DAFF'), // Pale sapphire
      new THREE.Color('#E8BE88'), // Amber K-star
      new THREE.Color('#DFE7F5'), // Cool silver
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

      // Power-law star magnitudes: mostly pinprick stars, ~90 luminous navigational jewels
      starSizes[i] = 1.05 + Math.pow(rng(), 4.8) * 3.8;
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
        uOpacity: { value: propsRef.current.theme === 'parchment' ? 0.0 : 0.88 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const starsPoints = new THREE.Points(starGeo, starMat);
    scene.add(starsPoints);

    // 1d. Ultra-Delicate Celestial Brass Equatorial & Ecliptic Armillary Ring (R = 1.24)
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
      color: propsRef.current.theme === 'parchment' ? '#9C7B48' : '#D6B46E',
      transparent: true,
      opacity: propsRef.current.theme === 'parchment' ? 0.14 : 0.095,
      depthWrite: false,
    });
    armillaryMats.push(eqMat);
    armillaryGroup.add(new THREE.Line(makeRingGeometry(1.24, 180, 0), eqMat));

    const eclMat = new THREE.LineBasicMaterial({
      color: propsRef.current.theme === 'parchment' ? '#9C7B48' : '#D6B46E',
      transparent: true,
      opacity: propsRef.current.theme === 'parchment' ? 0.09 : 0.055,
      depthWrite: false,
    });
    armillaryMats.push(eclMat);
    armillaryGroup.add(new THREE.Line(makeRingGeometry(1.24, 180, 23.436), eclMat));

    // Delicate 15° brass degree ticks along equatorial ring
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
      color: propsRef.current.theme === 'parchment' ? '#9C7B48' : '#D6B46E',
      transparent: true,
      opacity: propsRef.current.theme === 'parchment' ? 0.16 : 0.11,
      depthWrite: false,
    });
    armillaryMats.push(tickMat);
    armillaryGroup.add(new THREE.LineSegments(tickGeo, tickMat));
    scene.add(armillaryGroup);

    // 1e. Layer Groups (strictly isolated so toggling any layer disposes cleanly!)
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
    const subsolarSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunTexture,
        color: '#FFE7A8',
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    subsolarSprite.scale.set(0.11, 0.11, 1);
    subsolarSprite.visible = false;
    scene.add(subsolarSprite);

    const engine = {
      renderer,
      scene,
      camera,
      controls,
      earthMesh,
      earthMat,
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
      primaryRibbons: [] as PrimaryRibbonRecord[],
      texturesLoadedAt: 0,
      texturesReady: false,
      themeMix: propsRef.current.theme === 'parchment' ? 1.0 : 0.0,
      terminatorMix: propsRef.current.showTerminator ? 1.0 : 0.0,
      nightLightsMix: propsRef.current.showNightLights ? 1.0 : 0.0,
      sunDirCurrent: initSun.clone(),
      currentOffsetX: initOffsetX,
      offsetAnim: null as OffsetAnim | null,
      flight: null as CameraFlight | null,
      bloom: null as ReticleBloom | null,
      labelDirty: true,
      lastCamSig: '',
      isDragging: false,
      sizeW: initW,
      sizeH: initH,
      loadedTextures: [] as THREE.Texture[],
    };
    engineRef.current = engine;

    // 1f. Load local bundled NASA textures asynchronously & cross-fade smoothly
    let disposed = false;
    const loader = new THREE.TextureLoader();
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const loadTex = (url: string): Promise<THREE.Texture> =>
      new Promise((resolve, reject) => {
        loader.load(
          url,
          (t) => {
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.ClampToEdgeWrapping;
            t.anisotropy = maxAniso;
            t.colorSpace = THREE.NoColorSpace; // Shader handles exact linear/sRGB grading
            t.needsUpdate = true;
            resolve(t);
          },
          undefined,
          reject,
        );
      });

    Promise.all([
      loadTex('/textures/earth-blue-marble.jpg'),
      loadTex('/textures/earth-night.jpg'),
      loadTex('/textures/earth-topology.png'),
      loadTex('/textures/earth-water.png'),
    ])
      .then(([dayTex, nightTex, bumpTex, waterTex]) => {
        if (disposed) {
          dayTex.dispose();
          nightTex.dispose();
          bumpTex.dispose();
          waterTex.dispose();
          return;
        }
        engine.loadedTextures.push(dayTex, nightTex, bumpTex, waterTex);
        earthMat.uniforms.uDayMap.value = dayTex;
        earthMat.uniforms.uNightMap.value = nightTex;
        earthMat.uniforms.uBumpMap.value = bumpTex;
        earthMat.uniforms.uWaterMap.value = waterTex;
        engine.texturesReady = true;
        engine.texturesLoadedAt = performance.now();
        dummyTex.dispose();
      })
      .catch(() => {
        // Keep graceful procedural globe if a texture fails
      });

    // Cancel automatic flights the instant user interacts
    const onControlStart = () => {
      engine.isDragging = true;
      engine.flight = null;
      if (propsRef.current.mode === 'arrival') {
        controls.autoRotate = false;
      }
    };
    const onControlEnd = () => {
      engine.isDragging = false;
      if (propsRef.current.mode === 'arrival' && !prefersReducedMotion()) {
        controls.autoRotate = true;
      }
    };
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // ResizeObserver for crisp viewport syncing
    const ro = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect();
      const nw = Math.max(240, Math.round(rect.width));
      const nh = Math.max(240, Math.round(rect.height));
      if (nw === engine.sizeW && nh === engine.sizeH) return;
      engine.sizeW = nw;
      engine.sizeH = nh;
      setSize({ w: nw, h: nh });

      camera.aspect = nw / nh;
      const targetOff = computeTargetOffsetX(
        nw,
        propsRef.current.mode,
        propsRef.current.rightInsetPx,
      );
      engine.currentOffsetX = targetOff;
      engine.offsetAnim = null;
      if (targetOff !== 0) {
        camera.setViewOffset(nw, nh, targetOff, 0, nw, nh);
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      engine.labelDirty = true;
    });
    ro.observe(container);

    // Handle WebGL context loss gracefully
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // ------------------------------------------------------------------
    // Scratch vectors for zero-GC per-frame projection & typography
    // ------------------------------------------------------------------
    const vTmp = new THREE.Vector3();
    const vTmp2 = new THREE.Vector3();
    const vCamDir = new THREE.Vector3();
    const vCamRight = new THREE.Vector3();
    const vCamUp = new THREE.Vector3();
    const vTargetSun = new THREE.Vector3();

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

      const curDpr = Math.min(window.devicePixelRatio || 1, 2);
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

      const isParchment = p.theme === 'parchment';
      const camPos = camera.position;
      const camDist = camPos.length();
      if (camDist <= 1.02) return;
      vCamDir.copy(camPos).normalize();

      // Exact projected sphere center & exact silhouette radius (works with setViewOffset!)
      const centerSc = projectWorldToScreen(vTmp2.set(0, 0, 0));
      vCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
      const sinHorizon = Math.sqrt(Math.max(0.001, 1 - 1 / (camDist * camDist)));
      const limbWorld = vTmp2
        .copy(vCamDir)
        .multiplyScalar(1 / camDist)
        .addScaledVector(vCamUp, sinHorizon);
      const limbSc = projectWorldToScreen(limbWorld);
      const sphereRadiusPx = Math.hypot(limbSc.x - centerSc.x, limbSc.y - centerSc.y);
      const safeRadius = Math.max(24, sphereRadiusPx - 18);

      const isInsideLimb = (px: number, py: number, margin = 0): boolean =>
        Math.hypot(px - centerSc.x, py - centerSc.y) <= safeRadius - margin;

      const boxInsideLimb = (b: ScreenBox): boolean =>
        isInsideLimb(b.x0, b.y0) &&
        isInsideLimb(b.x1, b.y0) &&
        isInsideLimb(b.x0, b.y1) &&
        isInsideLimb(b.x1, b.y1);

      const textColor = isParchment ? '#241C14' : '#F4EFE4';
      const subColor = isParchment ? '#5E4D3B' : '#CBD4E2';
      const haloColor = isParchment ? 'rgba(247, 241, 229, 0.90)' : 'rgba(4, 9, 20, 0.88)';
      const goldAccent = isParchment ? '#9A691B' : '#EAC980';

      const placed: ScreenBox[] = [];
      const beaconBoxes: ScreenBox[] = [];
      const labeledBeacons: { x: number; y: number }[] = [];
      const minTopY = p.mode === 'arrival' ? 96 : 62;

      const reserveBeaconBox = (bx: number, by: number) => {
        beaconBoxes.push({ x0: bx - 7, y0: by - 7, x1: bx + 7, y1: by + 7 });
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
        const maxRight =
          engine.sizeW - (p.mode === 'studio' ? p.rightInsetPx + 12 : 12);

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
          if (placed.some((b) => boxesOverlap(b, box, 12))) continue;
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

      // 1. STRICTLY ONE active focal astrolabe reticle (ZERO stale double reticles!)
      //    When Compare mode is active and selectedCity is one of the two compared cities,
      //    let the Compare A/B marker represent it so there are zero duplicate labels.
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
        const wPos = latLonToVec3(activeFocal.lat, activeFocal.lon, 1.004);
        const normalDot = wPos.clone().normalize().dot(vCamDir);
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

            ctx.fillStyle = isParchment ? '#9A691B' : '#FFF4D8';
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
            reserveBeaconBox(sc.x, sc.y);
          }
        }
      }

      // Brief expanding golden reticle bloom after Surprise Me spin
      if (engine.bloom) {
        const elapsed = now - engine.bloom.startTime;
        if (elapsed >= 0 && elapsed <= engine.bloom.durationMs) {
          const t = elapsed / engine.bloom.durationMs;
          const wPos = latLonToVec3(engine.bloom.lat, engine.bloom.lon, 1.004);
          if (wPos.clone().normalize().dot(vCamDir) > 0.22) {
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
          { city: p.compareCityA, tag: 'A', col: isParchment ? '#9C6B14' : '#EAC980' },
          { city: p.compareCityB, tag: 'B', col: isParchment ? '#1F6E75' : '#82BFC6' },
        ];
        for (const item of pair) {
          if (!item.city) continue;
          const wPos = latLonToVec3(item.city.lat, item.city.lon, 1.004);
          const dot = wPos.clone().normalize().dot(vCamDir);
          if (dot <= 0.25) continue;
          const sc = projectWorldToScreen(wPos);
          if (!isInsideLimb(sc.x, sc.y, 2)) continue;

          ctx.save();
          ctx.fillStyle = item.col;
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isParchment ? '#F7F1E5' : '#050A15';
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

      // 3. Top Cities (tiny luminous gold jewel beacon + borderless serif text)
      const topLimit = p.mode === 'arrival' ? 3 : 5;
      for (const item of p.topCities.slice(0, topLimit)) {
        if (compareIdSet.has(item.city.id)) continue;
        const isAlreadyFocal =
          activeFocal &&
          Math.abs(activeFocal.lat - item.city.lat) < 0.08 &&
          Math.abs(activeFocal.lon - item.city.lon) < 0.08;
        if (isAlreadyFocal) continue;

        const wPos = latLonToVec3(item.city.lat, item.city.lon, 1.004);
        const dot = wPos.clone().normalize().dot(vCamDir);
        if (dot <= 0.25) continue;
        const sc = projectWorldToScreen(wPos);
        if (!isInsideLimb(sc.x, sc.y, 2)) continue;

        ctx.save();
        const glow = ctx.createRadialGradient(sc.x, sc.y, 0.5, sc.x, sc.y, 8.5);
        glow.addColorStop(
          0,
          isParchment ? 'rgba(154, 105, 27, 0.44)' : 'rgba(242, 206, 126, 0.62)',
        );
        glow.addColorStop(1, 'rgba(242, 206, 126, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 8.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isParchment ? '#9A691B' : '#F8E6BD';
        ctx.beginPath();
        ctx.arc(sc.x, sc.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const tooCloseToHigherRank = isNearLabeledBeacon(sc.x, sc.y, 22);
        if (dot > 0.42 && !tooCloseToHigherRank) {
          tryPlaceCityLabel(
            item.city.name,
            sc.x,
            sc.y,
            '500 13px "EB Garamond", Georgia, serif',
            textColor,
            11,
          );
        }
        reserveBeaconBox(sc.x, sc.y);
      }

      // 4. Birthplace subtle star beacon
      if (p.birthplace) {
        const wPos = latLonToVec3(p.birthplace.lat, p.birthplace.lon, 1.004);
        const dot = wPos.clone().normalize().dot(vCamDir);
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
              isParchment ? '#7A541C' : '#EFE3C6',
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

      // 5. Life Map Pins
      for (const pin of p.lifeMapPins) {
        const wPos = latLonToVec3(pin.lat, pin.lon, 1.004);
        const dot = wPos.clone().normalize().dot(vCamDir);
        if (dot <= 0.25) continue;
        const sc = projectWorldToScreen(wPos);
        if (!isInsideLimb(sc.x, sc.y, 2)) continue;
        const col =
          pin.kind === 'lived'
            ? '#EAC980'
            : pin.kind === 'visited'
              ? '#7FB2B8'
              : '#C98A95';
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

      // 6. Whisper-Quiet Inline Tangent Planetary Line Labels
      //    - ZERO bordered pill boxes
      //    - MAX 1 label per visible curve (ZERO duplicate Sun · MC!)
      //    - STRICTLY inside sphereRadius - 18px (ZERO limb overflow!)
      const focusId = p.inspectedLineId ?? p.hoveredLineId;
      const drawnLines = new Set<string>();
      const maxLineLabels = p.mode === 'arrival' ? 6 : 11;

      const orderedRibbons = [...engine.primaryRibbons].sort((a, b) => {
        if (a.line.id === focusId) return -1;
        if (b.line.id === focusId) return 1;
        return 0;
      });

      for (const rec of orderedRibbons) {
        if (drawnLines.size >= maxLineLabels && rec.line.id !== focusId) break;
        if (drawnLines.has(rec.line.id)) continue;

        let best: { x: number; y: number; angle: number; score: number } | null = null;
        for (const poly of rec.worldPolylines) {
          if (poly.length < 3) continue;
          const step = Math.max(1, Math.floor(poly.length / 18));
          for (let i = 1; i < poly.length - 1; i += step) {
            const pt = poly[i];
            const dot = pt.clone().normalize().dot(vCamDir);
            if (dot <= 0.45) continue; // Strictly interior of front hemisphere!

            const sc = projectWorldToScreen(pt);
            const distFromCenter = Math.hypot(sc.x - centerSc.x, sc.y - centerSc.y);
            if (distFromCenter > safeRadius - 26) continue;
            if (sc.y < 68 || sc.y > engine.sizeH - 68) continue;

            const prevSc = projectWorldToScreen(poly[i - 1]);
            const nextSc = projectWorldToScreen(poly[i + 1]);
            let ang = Math.atan2(nextSc.y - prevSc.y, nextSc.x - prevSc.x);
            if (ang > Math.PI * 0.5) ang -= Math.PI;
            if (ang < -Math.PI * 0.5) ang += Math.PI;

            const score = dot - (distFromCenter / Math.max(1, safeRadius)) * 0.35;
            if (!best || score > best.score) {
              best = { x: sc.x, y: sc.y, angle: ang, score };
            }
          }
        }

        if (!best) continue;
        const label = `${PLANET_GLYPHS[rec.line.planet]} ${rec.line.planet} · ${rec.line.angle}`;
        ctx.font = '600 11px "Hanken Grotesk", system-ui, sans-serif';
        const tw = ctx.measureText(label).width;
        const halfW = tw * 0.5 + 4;
        const halfH = 8;
        const cosA = Math.abs(Math.cos(best.angle));
        const sinA = Math.abs(Math.sin(best.angle));
        const extX = halfW * cosA + halfH * sinA;
        const extY = halfW * sinA + halfH * cosA;
        const box: ScreenBox = {
          x0: best.x - extX,
          y0: best.y - extY,
          x1: best.x + extX,
          y1: best.y + extY,
        };
        if (!boxInsideLimb(box)) continue;
        if (
          rec.line.id !== focusId &&
          (placed.some((b) => boxesOverlap(b, box, 11)) ||
            beaconBoxes.some((b) => boxesOverlap(b, box, 4)))
        ) {
          continue;
        }

        placed.push(box);
        drawnLines.add(rec.line.id);

        const rawInk = getPlanetColor(rec.line.planet, p.theme);
        const labelInk = isParchment ? rawInk : brightenHexTowardIvory(rawInk, 0.45);
        const lineHalo = isParchment
          ? 'rgba(247, 241, 229, 0.96)'
          : 'rgba(4, 8, 18, 0.94)';
        ctx.save();
        ctx.translate(best.x, best.y);
        ctx.rotate(best.angle);
        ctx.globalAlpha = focusId && rec.line.id !== focusId ? 0.24 : 0.96;
        drawBorderlessText2D(
          ctx,
          label,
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
    };

    // ------------------------------------------------------------------
    // 1g. Main 60fps Animation Loop (smooth crossfades, camera flights, dirty-only labels)
    // ------------------------------------------------------------------
    let rafId = 0;
    let lastNow = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;

      const p = propsRef.current;
      if (p.use2D) return; // Pause 3D GPU work cleanly while in 2D Atlas view

      // Smooth texture fade-in (zero flash!)
      if (engine.texturesReady && earthMat.uniforms.uTextureReady.value < 1.0) {
        const fade = clamp((now - engine.texturesLoadedAt) / 420, 0, 1);
        earthMat.uniforms.uTextureReady.value = 1 - Math.pow(1 - fade, 3);
      }

      // Smooth theme, terminator & night-lights shader cross-fades
      const targetTheme = p.theme === 'parchment' ? 1.0 : 0.0;
      const lerpRate = prefersReducedMotion() ? 1.0 : Math.min(1.0, dt * 6.5);
      engine.themeMix += (targetTheme - engine.themeMix) * lerpRate;
      earthMat.uniforms.uThemeMix.value = engine.themeMix;
      atmoMat.uniforms.uThemeMix.value = engine.themeMix;
      starMat.uniforms.uOpacity.value = 0.88 * (1.0 - engine.themeMix);
      starMat.uniforms.uTime.value = now * 0.001;

      // Subtle deep starfield parallax drift in Nocturne
      if (!prefersReducedMotion() && engine.themeMix < 0.99) {
        starsPoints.rotation.y += dt * 0.0045;
      }

      const targetTerm = p.showTerminator && p.solarTerminator ? 1.0 : 0.0;
      engine.terminatorMix += (targetTerm - engine.terminatorMix) * lerpRate;
      earthMat.uniforms.uShowTerminator.value = engine.terminatorMix;

      const targetNL = p.showNightLights ? 1.0 : 0.0;
      engine.nightLightsMix += (targetNL - engine.nightLightsMix) * lerpRate;
      earthMat.uniforms.uShowNightLights.value = engine.nightLightsMix;

      // Compute target Sun direction:
      // Exact astronomical subsolar vector when Solar Terminator is active,
      // OR sculptural golden-hour observatory key light coupled gently to camera view!
      if (p.showTerminator && p.solarTerminator) {
        vTargetSun.copy(
          latLonToVec3(p.solarTerminator.subsolarLat, p.solarTerminator.subsolarLon, 1.0),
        ).normalize();
      } else {
        vCamDir.copy(camera.position).normalize();
        vCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
        vCamRight.crossVectors(vCamUp, vCamDir).normalize();
        // Grazing 42° sunlit key from upper-right -> sculpts relief + reveals golden city lights on left limb!
        vTargetSun
          .copy(vCamDir)
          .multiplyScalar(0.72)
          .addScaledVector(vCamRight, 0.56)
          .addScaledVector(vCamUp, 0.34)
          .normalize();
      }
      engine.sunDirCurrent.lerp(vTargetSun, Math.min(1.0, dt * 5.0)).normalize();
      earthMat.uniforms.uSunDir.value.copy(engine.sunDirCurrent);
      atmoMat.uniforms.uSunDir.value.copy(engine.sunDirCurrent);

      // Smooth continuous framing offset glide (Arrival ↔ Studio ↔ Drawer width)
      if (engine.offsetAnim) {
        const oa = engine.offsetAnim;
        const t = clamp((now - oa.startTime) / oa.durationMs, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        engine.currentOffsetX = oa.fromX + (oa.toX - oa.fromX) * ease;
        if (Math.abs(engine.currentOffsetX) > 0.25) {
          camera.setViewOffset(
            engine.sizeW,
            engine.sizeH,
            engine.currentOffsetX,
            0,
            engine.sizeW,
            engine.sizeH,
          );
        } else {
          camera.clearViewOffset();
        }
        camera.updateProjectionMatrix();
        engine.labelDirty = true;
        if (t >= 1) engine.offsetAnim = null;
      }

      // Smooth spherical camera flights (focusCommand, Arrival->Studio distance, Surprise Me spin!)
      if (engine.flight) {
        const fl = engine.flight;
        const t = clamp((now - fl.startTime) / fl.durationMs, 0, 1);
        const ease = 1 - Math.pow(1 - t, 3);
        const dLon = shortestLonDelta(fl.startLon, fl.endLon) + fl.extraLonSweep;
        const curLat = fl.startLat + (fl.endLat - fl.startLat) * ease;
        const curLon = fl.startLon + dLon * ease;
        const curDist = fl.startDist + (fl.endDist - fl.startDist) * ease;
        camera.position.copy(latLonToVec3(curLat, curLon, curDist));
        camera.lookAt(0, 0, 0);
        controls.target.set(0, 0, 0);
        engine.labelDirty = true;
        if (t >= 1) {
          engine.flight = null;
          controls.update();
        }
      } else {
        controls.update();
      }

      // Smooth focus-spotlight opacity transitions on primary orbital ribbons
      const focusId = p.inspectedLineId ?? p.hoveredLineId;
      for (const rec of engine.primaryRibbons) {
        const isFocused = focusId === rec.line.id;
        const isDimmed = Boolean(focusId) && !isFocused;
        const targetCore = isFocused ? 1.0 : isDimmed ? 0.15 : rec.baseCoreOpacity;
        const targetGlow = isFocused
          ? p.theme === 'parchment'
            ? 0.26
            : 0.44
          : isDimmed
            ? 0.025
            : rec.baseGlowOpacity;

        for (const m of rec.coreMaterials) {
          const cur = m.uniforms.uOpacity.value as number;
          m.uniforms.uOpacity.value = cur + (targetCore - cur) * Math.min(1, dt * 10);
        }
        for (const m of rec.glowMaterials) {
          const cur = m.uniforms.uOpacity.value as number;
          m.uniforms.uOpacity.value = cur + (targetGlow - cur) * Math.min(1, dt * 10);
        }
      }

      renderer.render(scene, camera);

      // Dirty-check camera matrix & bloom before repainting crisp 2D typography overlay
      const camSig = `${camera.position.x.toFixed(4)},${camera.position.y.toFixed(4)},${camera.position.z.toFixed(4)},${engine.currentOffsetX.toFixed(1)}`;
      if (engine.labelDirty || camSig !== engine.lastCamSig || engine.bloom !== null) {
        engine.lastCamSig = camSig;
        engine.labelDirty = false;
        drawLabelsOverlay(now);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      disposeObject3D(scene);
      earthGeo.dispose();
      earthMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      paranTexture.dispose();
      sunTexture.dispose();
      engine.loadedTextures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, [webglFailed]);

  // ============================================================================
  // 2. CONTINUOUS ARRIVAL ↔ STUDIO TRANSITION & ZERO SCROLL HIJACK
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    const isArrival = mode === 'arrival';
    engine.controls.enableZoom = !isArrival;
    engine.controls.autoRotate = isArrival && !prefersReducedMotion();
    engine.renderer.domElement.style.touchAction = isArrival ? 'pan-y' : 'none';

    const targetOff = computeTargetOffsetX(engine.sizeW, mode, rightInsetPx);
    const modeChanged = prevModeRef.current !== mode;
    const insetChanged = prevInsetRef.current !== rightInsetPx;
    prevModeRef.current = mode;
    prevInsetRef.current = rightInsetPx;

    if (modeChanged || insetChanged) {
      if (prefersReducedMotion()) {
        engine.currentOffsetX = targetOff;
        engine.offsetAnim = null;
        if (Math.abs(targetOff) > 0.25) {
          engine.camera.setViewOffset(
            engine.sizeW,
            engine.sizeH,
            targetOff,
            0,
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
          durationMs: modeChanged ? 950 : 420,
          fromX: engine.currentOffsetX,
          toX: targetOff,
        };
      }

      if (modeChanged) {
        const curLL = vec3ToLatLon(engine.camera.position);
        const targetDist = computeDefaultDistance(engine.sizeW, engine.sizeH, mode);
        if (!prefersReducedMotion()) {
          engine.flight = {
            startTime: performance.now(),
            durationMs: 950,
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
    }
  }, [mode, rightInsetPx]);

  // Update armillary brass color softly when theme changes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const isParchment = theme === 'parchment';
    const col = new THREE.Color(isParchment ? '#9C7B48' : '#D6B46E');
    const opacities = isParchment ? [0.15, 0.09, 0.16] : [0.095, 0.055, 0.11];
    engine.armillaryMats.forEach((m, idx) => {
      m.color.copy(col);
      m.opacity = opacities[idx] ?? 0.09;
    });
    engine.labelDirty = true;
  }, [theme]);

  // Mark labels dirty on selection/pin/hover/city changes & cancel stale spin blooms
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.bloom = null;
    engine.labelDirty = true;
  }, [selectedCity?.id, clickedPin?.lat, clickedPin?.lon]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.labelDirty = true;
  }, [
    topCities,
    birthplace,
    compareCityA,
    compareCityB,
    showCompare,
    lifeMapPins,
    inspectedLineId,
    hoveredLineId,
    use2D,
  ]);

  // ============================================================================
  // 3. BUILD PRIMARY 3D SURFACE-HUGGING UNBROKEN ORBITAL RIBBONS (R = 1.0018–1.0036)
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;

    disposeObject3D(engine.primaryLinesGroup);
    engine.primaryRibbons = [];

    const isParchment = theme === 'parchment';
    const angleSpecs: Record<
      Angle,
      {
        radius: number;
        coreTubeR: number;
        glowTubeR: number;
        coreOpacity: number;
        glowOpacity: number;
        dashFreq: number;
        dashRatio: number;
      }
    > = {
      MC: {
        radius: 1.0036,
        coreTubeR: 0.0025,
        glowTubeR: 0.0064,
        coreOpacity: 0.96,
        glowOpacity: isParchment ? 0.12 : 0.24,
        dashFreq: 0,
        dashRatio: 1,
      },
      ASC: {
        radius: 1.0030,
        coreTubeR: 0.0022,
        glowTubeR: 0.0058,
        coreOpacity: 0.90,
        glowOpacity: isParchment ? 0.10 : 0.20,
        dashFreq: 0,
        dashRatio: 1,
      },
      DSC: {
        radius: 1.0024,
        coreTubeR: 0.0020,
        glowTubeR: 0.0052,
        coreOpacity: 0.78,
        glowOpacity: isParchment ? 0.08 : 0.14,
        dashFreq: 0,
        dashRatio: 1,
      },
      IC: {
        radius: 1.0018,
        coreTubeR: 0.0018,
        glowTubeR: 0.0046,
        coreOpacity: 0.80,
        glowOpacity: isParchment ? 0.06 : 0.12,
        dashFreq: 48,
        dashRatio: 0.56,
      },
    };

    for (const line of lines) {
      const isInspected = inspectedLineId === line.id;
      if (!isInspected && (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle))) {
        continue;
      }
      const spec = angleSpecs[line.angle];
      const chains = stitchSegmentsTo3D(line.segments, spec.radius);
      if (chains.length === 0) continue;

      const colorHex = getPlanetColor(line.planet, theme);
      const coreMaterials: THREE.ShaderMaterial[] = [];
      const glowMaterials: THREE.ShaderMaterial[] = [];

      for (const pts of chains) {
        if (pts.length < 2) continue;
        const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.25);
        const tubularSegs = clamp(Math.round(pts.length * 1.4), 24, 160);

        // Soft outer luminous halo tube
        const glowGeo = new THREE.TubeGeometry(curve, tubularSegs, spec.glowTubeR, 5, false);
        const glowMat = createRibbonMaterial(
          colorHex,
          spec.glowOpacity,
          spec.dashFreq,
          spec.dashRatio,
          true,
          !isParchment,
        );
        const glowMesh = new THREE.Mesh(glowGeo, glowMat);
        engine.primaryLinesGroup.add(glowMesh);
        glowMaterials.push(glowMat);

        // Crisp satin core tube
        const coreGeo = new THREE.TubeGeometry(curve, tubularSegs, spec.coreTubeR, 6, false);
        const coreMat = createRibbonMaterial(
          colorHex,
          spec.coreOpacity,
          spec.dashFreq,
          spec.dashRatio,
          false,
          false,
          isParchment ? 0 : 0.22,
        );
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);
        engine.primaryLinesGroup.add(coreMesh);
        coreMaterials.push(coreMat);
      }

      engine.primaryRibbons.push({
        line,
        coreMaterials,
        glowMaterials,
        baseCoreOpacity: spec.coreOpacity,
        baseGlowOpacity: spec.glowOpacity,
        worldPolylines: chains,
      });
    }

    engine.labelDirty = true;
  }, [lines, visiblePlanets, visibleAngles, theme, inspectedLineId]);

  // ============================================================================
  // 4. PARTNER / GROUP LINES (Dashed Silk Tubes, 100% disposed when leaving Together!)
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.partnerGroup);

    const isParchment = theme === 'parchment';
    const addDashedSilkPartnerLines = (
      sourceLines: PlanetaryLine[],
      colorHex: string,
      opacity: number,
      radius: number,
    ) => {
      for (const line of sourceLines) {
        if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
        const chains = stitchSegmentsTo3D(line.segments, radius);
        for (const pts of chains) {
          if (pts.length < 2) continue;
          const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.25);
          const segs = clamp(Math.round(pts.length * 0.7), 16, 64);
          const geo = new THREE.TubeGeometry(curve, segs, 0.0017, 4, false);
          const mat = createRibbonMaterial(
            colorHex,
            opacity,
            48,
            0.52,
            false,
            false,
            isParchment ? 0 : 0.14,
          );
          engine.partnerGroup.add(new THREE.Mesh(geo, mat));
        }
      }
    };

    if (partnerLines && partnerLines.length > 0) {
      addDashedSilkPartnerLines(
        partnerLines,
        isParchment ? '#2A6B74' : '#82D4DF',
        0.78,
        1.0016,
      );
    }

    if (groupLines && groupLines.length > 0) {
      const palette = isParchment
        ? ['#2A6B74', '#7B465A', '#4B5B82', '#6A5B4B']
        : ['#82D4DF', '#DF9CB0', '#A8BAEA', '#D4C8A6'];
      groupLines.forEach((grp, idx) => {
        if (!grp.lines || grp.lines.length === 0) return;
        addDashedSilkPartnerLines(
          grp.lines,
          grp.color || palette[idx % palette.length],
          0.74,
          1.0015 + idx * 0.0003,
        );
      });
    }
  }, [partnerLines, groupLines, visiblePlanets, visibleAngles, theme]);

  // ============================================================================
  // 5. ELEVATED 3D PARABOLIC GREAT-CIRCLE JOURNEY & COMPARE ARCS (R up to 1.13)
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.arcsGroup);

    const isParchment = theme === 'parchment';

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
      const samples = 56;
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
        const r = 1.003 + maxLift * Math.sin(Math.PI * t);
        pts.push(p.multiplyScalar(r));
      }

      const curve = new THREE.CatmullRomCurve3(pts);
      const glowGeo = new THREE.TubeGeometry(curve, 56, 0.0056, 5, false);
      const glowMat = createRibbonMaterial(
        colorHex,
        isParchment ? 0.16 : 0.30,
        dashed ? 22 : 0,
        0.58,
        true,
        !isParchment,
      );
      engine.arcsGroup.add(new THREE.Mesh(glowGeo, glowMat));

      const coreGeo = new THREE.TubeGeometry(curve, 56, 0.0022, 6, false);
      const coreMat = createRibbonMaterial(
        colorHex,
        0.95,
        dashed ? 22 : 0,
        0.58,
        false,
        false,
        isParchment ? 0 : 0.28,
      );
      engine.arcsGroup.add(new THREE.Mesh(coreGeo, coreMat));

      // Luminous jewel anchors at both endpoints
      const jewelGeo = new THREE.SphereGeometry(0.006, 12, 12);
      const jewelMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const m1 = new THREE.Mesh(jewelGeo, jewelMat);
      m1.position.copy(pts[0]);
      const m2 = new THREE.Mesh(jewelGeo.clone(), jewelMat.clone());
      m2.position.copy(pts[pts.length - 1]);
      engine.arcsGroup.add(m1, m2);
    };

    for (const arc of journeyArcs) {
      const kind = arc.kind ?? 'lived';
      const col = isParchment
        ? kind === 'dream'
          ? '#9A4358'
          : '#9A641A'
        : kind === 'dream'
          ? '#E7B482'
          : '#F1CE7E';
      addElevatedArc(arc.from, arc.to, col, kind !== 'lived');
    }

    if (showCompare && compareCityA && compareCityB && compareCityA.id !== compareCityB.id) {
      addElevatedArc(
        compareCityA,
        compareCityB,
        isParchment ? '#8E3828' : '#F3DFB4',
        true,
      );
    }
  }, [journeyArcs, showCompare, compareCityA, compareCityB, theme]);

  // ============================================================================
  // 6. PARAN CROSSINGS + SELECTED CITY LATITUDE RING
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.paransGroup);
    if (!showParans || parans.length === 0) return;

    const isParchment = theme === 'parchment';
    const toneColors = isParchment
      ? { harmonious: '#9C6B14', dynamic: '#9C3526', nuanced: '#1E4D7B' }
      : { harmonious: '#F2CE7E', dynamic: '#E08B7B', nuanced: '#98C4E4' };

    for (const paran of parans) {
      const isHl = selectedCity !== null && Math.abs(paran.lat - selectedCity.lat) <= 1.5;
      const mat = new THREE.SpriteMaterial({
        map: engine.paranTexture,
        color: toneColors[paran.tone],
        transparent: true,
        opacity: isHl ? 0.96 : 0.72,
        depthWrite: false,
        blending: isParchment ? THREE.NormalBlending : THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(latLonToVec3(paran.lat, paran.lon, 1.0055));
      const scale = isHl ? 0.052 : 0.034;
      sprite.scale.set(scale, scale, 1);
      engine.paransGroup.add(sprite);
    }

    // Selected city latitude ring
    if (selectedCity && Math.abs(selectedCity.lat) < 86) {
      const pts: THREE.Vector3[] = [];
      for (let lon = -180; lon <= 180; lon += 3) {
        pts.push(latLonToVec3(selectedCity.lat, lon, 1.002));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: isParchment ? '#9C6B14' : '#ECCB82',
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      });
      engine.paransGroup.add(new THREE.Line(geo, mat));
    }
  }, [showParans, parans, selectedCity, theme]);

  // ============================================================================
  // 7. LOCAL SPACE COMPASS RAYS
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.localSpaceGroup);
    if (!showLocalSpace || localSpaceRays.length === 0) return;

    for (const ray of localSpaceRays) {
      if (!visiblePlanets.has(ray.planet)) continue;
      const col = getPlanetColor(ray.planet, theme);
      const chains = stitchSegmentsTo3D(ray.segments, 1.0022);
      for (const pts of chains) {
        if (pts.length < 2) continue;
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: col,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        engine.localSpaceGroup.add(new THREE.Line(geo, mat));
      }
    }
  }, [showLocalSpace, localSpaceRays, visiblePlanets, theme]);

  // ============================================================================
  // 8. 2027 LIVE SKY TRANSITS (Crisp Pale-Silver Orbital Curves)
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.transitsGroup);
    if (!showTransits || transitLines.length === 0) return;

    const silver = theme === 'parchment' ? '#635378' : '#DCE6F5';
    for (const line of transitLines) {
      if (!visibleAngles.has(line.angle)) continue;
      const chains = stitchSegmentsTo3D(line.segments, 1.0040);
      for (const pts of chains) {
        if (pts.length < 2) continue;
        const curve = new THREE.CatmullRomCurve3(pts);
        const segs = clamp(Math.round(pts.length * 1.2), 20, 120);
        const geo = new THREE.TubeGeometry(curve, segs, 0.0017, 5, false);
        const mat = createRibbonMaterial(silver, 0.76, 36, 0.48, false, false);
        engine.transitsGroup.add(new THREE.Mesh(geo, mat));
      }
    }
  }, [showTransits, transitLines, visibleAngles, theme]);

  // ============================================================================
  // 9. BIRTH-TIME UNCERTAINTY BANDS
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    disposeObject3D(engine.sensitivityGroup);
    if (!showSensitivityBands || !sensitivity || sensitivity.deltaMinutes === 0) return;

    const shifted = sensitivity.samples.filter((s) => s.offsetMinutes !== 0);
    for (const sample of shifted) {
      for (const line of sample.lines) {
        if (!visiblePlanets.has(line.planet) || !visibleAngles.has(line.angle)) continue;
        const col = getPlanetColor(line.planet, theme);
        const chains = stitchSegmentsTo3D(line.segments, 1.0014);
        for (const pts of chains) {
          if (pts.length < 2) continue;
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          const mat = new THREE.LineBasicMaterial({
            color: col,
            transparent: true,
            opacity: theme === 'parchment' ? 0.24 : 0.28,
            depthWrite: false,
          });
          engine.sensitivityGroup.add(new THREE.Line(geo, mat));
        }
      }
    }
  }, [showSensitivityBands, sensitivity, visiblePlanets, visibleAngles, theme]);

  // ============================================================================
  // 10. SUBSOLAR SUN STAR BEACON
  // ============================================================================
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (showTerminator && solarTerminator) {
      engine.subsolarSprite.position.copy(
        latLonToVec3(solarTerminator.subsolarLat, solarTerminator.subsolarLon, 1.0075),
      );
      engine.subsolarSprite.visible = true;
    } else {
      engine.subsolarSprite.visible = false;
    }
  }, [showTerminator, solarTerminator]);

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
      endDist = focusCommand.zoom
        ? clamp(3.35 - focusCommand.zoom * 0.34, 1.68, 3.2)
        : clamp(Math.min(curDist, 2.38), 1.75, 2.45);
    } else if (focusCommand.kind === 'bounds' && focusCommand.bounds) {
      const [[lon1, lat1], [lon2, lat2]] = focusCommand.bounds;
      const directSpan = lon2 - lon1;
      // Preserve prime-meridian / Eurasian continuity (e.g. Reading -76° -> Lisbon -9° -> Kyoto +136°)
      // instead of wrapping backward over the empty Pacific!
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
        durationMs: 850,
        startLat: curLL.lat,
        startLon: curLL.lon,
        startDist: curDist,
        endLat,
        endLon,
        endDist,
        extraLonSweep: 0,
      };
    }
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
        durationMs: 1350,
        startLat: curLL.lat,
        startLon: curLL.lon,
        startDist: curDist,
        endLat,
        endLon,
        endDist,
        extraLonSweep: 360, // Exact full 360° ceremonial orbit landing directly on spinTarget!
      };
    }

    engine.bloom = {
      lat: spinTarget.lat,
      lon: spinTarget.lon,
      startTime: performance.now() + 360,
      durationMs: 1100,
    };
    engine.labelDirty = true;
  }, [spinNonce, spinTarget]);

  // ============================================================================
  // 12. ACCURATE RAYCASTING & POINTER INTERACTION (Cities -> Lines -> Earth)
  // ============================================================================
  const pointerDownRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const raycaster = useMemo(() => new THREE.Raycaster(), []);

  const hitTest3D = (px: number, py: number) => {
    const engine = engineRef.current;
    if (!engine) return null;
    const p = propsRef.current;
    const cam = engine.camera;
    const camDir = cam.position.clone().normalize();
    const tmp = new THREE.Vector3();

    const toScreen = (v: THREE.Vector3) => {
      tmp.copy(v).project(cam);
      return {
        x: (tmp.x * 0.5 + 0.5) * engine.sizeW,
        y: (-tmp.y * 0.5 + 0.5) * engine.sizeH,
      };
    };

    // 1. Check City Beacons (topCities, selectedCity, compare cities)
    const candidates: CityLocation[] = [];
    for (const item of p.topCities.slice(0, 8)) candidates.push(item.city);
    if (p.selectedCity) candidates.push(p.selectedCity);
    if (p.showCompare && p.compareCityA) candidates.push(p.compareCityA);
    if (p.showCompare && p.compareCityB) candidates.push(p.compareCityB);

    let bestCity: { city: CityLocation; dist: number } | null = null;
    for (const city of candidates) {
      const wPos = latLonToVec3(city.lat, city.lon, 1.004);
      if (wPos.clone().normalize().dot(camDir) <= 0.25) continue;
      const sc = toScreen(wPos);
      const d = Math.hypot(px - sc.x, py - sc.y);
      if (d <= 14 && (!bestCity || d < bestCity.dist)) {
        bestCity = { city, dist: d };
      }
    }
    if (bestCity) return { kind: 'city' as const, city: bestCity.city };

    // 2. Analytic Front-Hemisphere Screen-Space Planetary Line Hit Test (10px comfort radius)
    let bestLine: { line: PlanetaryLine; dist: number } | null = null;
    for (const rec of engine.primaryRibbons) {
      for (const poly of rec.worldPolylines) {
        if (poly.length < 2) continue;
        let prevVisible = poly[0].clone().normalize().dot(camDir) > 0.08;
        let prevSc = prevVisible ? toScreen(poly[0]) : { x: 0, y: 0 };

        for (let i = 1; i < poly.length; i++) {
          const curVisible = poly[i].clone().normalize().dot(camDir) > 0.08;
          const curSc = curVisible ? toScreen(poly[i]) : { x: 0, y: 0 };
          if (prevVisible && curVisible) {
            const vx = curSc.x - prevSc.x;
            const vy = curSc.y - prevSc.y;
            const lenSq = vx * vx + vy * vy;
            if (lenSq > 0.2 && lenSq < 60000) {
              const t = clamp(((px - prevSc.x) * vx + (py - prevSc.y) * vy) / lenSq, 0, 1);
              const cx = prevSc.x + t * vx;
              const cy = prevSc.y + t * vy;
              const d = Math.hypot(px - cx, py - cy);
              if (d <= 10 && (!bestLine || d < bestLine.dist)) {
                bestLine = { line: rec.line, dist: d };
              }
            }
          }
          prevVisible = curVisible;
          prevSc = curSc;
        }
      }
    }
    if (bestLine) return { kind: 'line' as const, line: bestLine.line };

    // 3. Raycast Earth Sphere for exact (lat, lon)
    const ndc = new THREE.Vector2(
      (px / engine.sizeW) * 2 - 1,
      -(py / engine.sizeH) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, cam);
    const hits = raycaster.intersectObject(engine.earthMesh, false);
    if (hits.length > 0) {
      const coords = vec3ToLatLon(hits[0].point);
      return { kind: 'earth' as const, coords };
    }

    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (use2D || e.button !== 0) return;
    pointerDownRef.current = { x: e.clientX, y: e.clientY, active: true };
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

    // Report coordinates cleanly on earth hover
    const ndc = new THREE.Vector2(
      (px / engine.sizeW) * 2 - 1,
      -(py / engine.sizeH) * 2 + 1,
    );
    raycaster.setFromCamera(ndc, engine.camera);
    const earthHits = raycaster.intersectObject(engine.earthMesh, false);
    if (earthHits.length > 0) {
      onCursorMove?.(vec3ToLatLon(earthHits[0].point));
    } else {
      onCursorMove?.(null);
    }

    if (propsRef.current.mode === 'arrival') return;

    const hit = hitTest3D(px, py);
    if (hit?.kind === 'city') {
      if (hoveredLineId !== null) setHoveredLineId(null);
      setHoverTooltip({
        x: px,
        y: py,
        title: hit.city.name,
        subtitle: hit.city.country,
        hint: 'Click to open dossier',
        accent: theme === 'parchment' ? '#9A691B' : '#EAC980',
      });
    } else if (hit?.kind === 'line') {
      if (hoveredLineId !== hit.line.id) setHoveredLineId(hit.line.id);
      const interp = getLineInterpretation(hit.line.planet, hit.line.angle);
      setHoverTooltip({
        x: px,
        y: py,
        title: `${PLANET_GLYPHS[hit.line.planet]} ${hit.line.planet} · ${hit.line.angle}`,
        subtitle: interp.theme,
        hint: 'Click to read',
        accent: getPlanetColor(hit.line.planet, theme),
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
    if (dragDist >= 5) return; // Was an orbit drag, NOT a click!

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

  const isParchment = theme === 'parchment';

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
        // Rich deep cosmos in Nocturne; spotless warm museum ivory in Vellum (ZERO white flash!)
        background: isParchment
          ? 'radial-gradient(ellipse at 52% 48%, #F6EFE3 0%, #EFE6D6 68%, #E7DCC8 100%)'
          : 'radial-gradient(ellipse at 62% 48%, #0B152B 0%, #050914 58%, #02050C 100%)',
        transition: 'background 0.55s ease',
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
            transition: 'opacity 0.38s ease',
            cursor: hoverTooltip ? 'pointer' : 'grab',
          }}
        />
      )}

      {/* High-DPI Whisper-Clean Typography Overlay (strictly inside Earth limb!) */}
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
            transition: 'opacity 0.32s ease',
          }}
        />
      )}

      {/* Seamless Flat 2D World Atlas Layer (Cross-fades in for projection='mercator' or WebGL fallback) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          opacity: use2D ? 1 : 0,
          pointerEvents: use2D ? 'auto' : 'none',
          transition: 'opacity 0.38s ease',
        }}
      >
        {use2D && (
          <Atlas2DCanvas
            {...props}
            active={use2D}
          />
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
              opacity: 0.8,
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
